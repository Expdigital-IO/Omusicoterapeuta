import type { FastifyPluginAsync } from "fastify";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { BipaApiError } from "../bipa/types.js";
import { SwitchableBipaClient } from "../bipa/switchable.js";
import { HttpBipaClient } from "../bipa/http-client.js";
import { requireAdmin } from "../lib/auth.js";
import { maskSecret } from "../lib/crypto.js";
import { AppError } from "../lib/errors.js";
import { BIPA_KEYS } from "../services/runtime-config.js";

/**
 * Tela "Integracoes" do admin: conectar a conta Bipa sem mexer no servidor.
 * A chave fica criptografada no banco e nunca volta inteira para o navegador.
 */
export const integrationRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("preHandler", async (req) => { await requireAdmin(req); });
  const { config, env } = app.deps;

  const view = () => {
    const b = config.bipa();
    let lastTest: unknown = null;
    try { lastTest = JSON.parse(config.get(BIPA_KEYS.lastTest) || "null"); } catch { /* */ }
    return {
      bipa: {
        mode: b.mode,
        activeMode: app.deps.bipa instanceof SwitchableBipaClient ? app.deps.bipa.mode : b.mode,
        billingMode: b.billingMode,
        accountId: b.accountId,
        apiKeyMasked: b.apiKey ? maskSecret(b.apiKey) : null,
        apiKeySource: b.source.apiKey,
        webhook: {
          url: `${env.APP_URL}/webhooks/bipa`,
          configured: Boolean(b.webhookSecret),
          source: b.source.webhookSecret,
          endpointId: b.webhookEndpointId || null,
        },
        lastTest,
        docs: "https://docs.bipa.tech/business-api/overview",
        requiredPermissions: ["receiving:manage", "financial:read", "webhooks:manage"],
      },
    };
  };

  const apply = () => { if (app.deps.bipa instanceof SwitchableBipaClient) app.deps.bipa.configure(config.bipa()); };

  app.get("/bipa", async () => view());

  app.put("/bipa", async (req) => {
    const body = z.object({
      mode: z.enum(["mock", "live"]).optional(),
      apiKey: z.string().trim().optional(),
      accountId: z.string().trim().optional(),
      billingMode: z.enum(["pix_automatico", "pix_cobranca"]).optional(),
    }).parse(req.body);
    if (body.apiKey && !body.apiKey.startsWith("bipa_bk_")) {
      throw new AppError(400, "invalid_api_key", "A chave da Business API começa com bipa_bk_prod_");
    }
    const next = { ...config.bipa(), ...Object.fromEntries(Object.entries(body).filter(([, v]) => v)) } as ReturnType<typeof config.bipa>;
    if (body.mode === "live" && (!next.apiKey || !next.accountId)) {
      throw new AppError(400, "missing_credentials", "Informe a chave de API e o ID da conta antes de ativar o modo produção");
    }
    const values: Record<string, string> = {};
    if (body.mode) values[BIPA_KEYS.mode] = body.mode;
    if (body.apiKey) values[BIPA_KEYS.apiKey] = body.apiKey;
    if (body.accountId) values[BIPA_KEYS.accountId] = body.accountId;
    if (body.billingMode) values[BIPA_KEYS.billingMode] = body.billingMode;
    await config.set(values, req.user.sub);
    apply();
    req.log.warn({ by: req.user.sub, mode: body.mode, keyChanged: Boolean(body.apiKey) }, "configuracao da Bipa alterada");
    return view();
  });

  app.post("/bipa/test", async () => {
    const b = config.bipa();
    let result: { ok: boolean; at: string; message: string };
    if (!b.apiKey || !b.accountId) {
      result = { ok: false, at: new Date().toISOString(), message: "Chave de API ou ID da conta não informados" };
    } else {
      try {
        await new HttpBipaClient({ baseUrl: b.baseUrl, apiKey: b.apiKey, accountId: b.accountId }).ping();
        result = { ok: true, at: new Date().toISOString(), message: "Conexão com a Bipa funcionando" };
      } catch (err) {
        const msg = err instanceof BipaApiError
          ? ({ invalid_api_key: "Chave inválida ou expirada", missing_api_key: "Chave ausente", permission_denied: "A chave não tem acesso a esta conta ou falta a permissão financial:read", ip_not_allowed: "A chave não aceita chamadas do IP deste servidor" } as Record<string, string>)[err.code] ?? err.message
          : `Sem resposta da Bipa: ${String(err)}`;
        result = { ok: false, at: new Date().toISOString(), message: msg };
      }
    }
    await config.set({ [BIPA_KEYS.lastTest]: JSON.stringify(result) });
    return view();
  });

  app.post("/bipa/webhook", async (req) => {
    const b = config.bipa();
    if (!b.apiKey || !b.accountId) throw new AppError(400, "missing_credentials", "Conecte a conta Bipa primeiro");
    const url = `${env.APP_URL}/webhooks/bipa`;
    if (!url.startsWith("https://")) throw new AppError(400, "webhook_needs_https", "O webhook exige o site no ar com HTTPS (APP_URL https://...)");
    const client = new HttpBipaClient({ baseUrl: b.baseUrl, apiKey: b.apiKey, accountId: b.accountId });
    try {
      const ep = await client.createWebhookEndpoint(url, randomUUID());
      await config.set({ [BIPA_KEYS.webhookSecret]: ep.secret, [BIPA_KEYS.webhookEndpointId]: ep.webhook_endpoint_id }, req.user.sub);
      await client.sendTestEvent(ep.webhook_endpoint_id, randomUUID()).catch(() => undefined);
    } catch (err) {
      if (err instanceof BipaApiError) {
        const msg = ({ webhook_url_not_public: "O domínio ainda não aponta para um IP público", webhook_endpoint_limit_reached: "A conta já tem 5 webhooks. Desative um no painel da Bipa", permission_denied: "Falta a permissão webhooks:manage na chave" } as Record<string, string>)[err.code] ?? err.message;
        throw new AppError(400, err.code, msg);
      }
      throw err;
    }
    return view();
  });

  app.delete("/bipa", async () => {
    await config.clear(Object.values(BIPA_KEYS));
    apply();
    return view();
  });
};
