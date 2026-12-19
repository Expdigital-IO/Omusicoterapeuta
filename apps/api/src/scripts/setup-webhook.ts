import { randomUUID } from "node:crypto";
import { SwitchableBipaClient } from "../bipa/switchable.js";
import { createDb } from "../db/client.js";
import { loadEnv } from "../env.js";
import { BIPA_KEYS, RuntimeConfig } from "../services/runtime-config.js";

/**
 * Alternativa por linha de comando ao botao "Configurar webhook" do painel (/admin/integracoes).
 * Uso: WEBHOOK_URL=https://seudominio.com.br/webhooks/bipa node dist/scripts/setup-webhook.js
 * O segredo e salvo criptografado no banco; nao precisa colar no .env.
 */
const env = loadEnv();
const url = process.env.WEBHOOK_URL ?? `${env.APP_URL}/webhooks/bipa`;
const { db, close } = createDb(env.DATABASE_URL);
const config = await new RuntimeConfig(db, env).load();
const bipa = new SwitchableBipaClient();
bipa.configure(config.bipa());
if (bipa.mode !== "live") throw new Error("Configure a chave e a conta da Bipa (modo producao) antes");
const ep = await bipa.createWebhookEndpoint(url, randomUUID());
await config.set({ [BIPA_KEYS.webhookSecret]: ep.secret, [BIPA_KEYS.webhookEndpointId]: ep.webhook_endpoint_id });
const t = await bipa.sendTestEvent(ep.webhook_endpoint_id, randomUUID());
console.log(`Webhook ${ep.webhook_endpoint_id} criado para ${url}. Segredo salvo. Evento de teste: ${t.event_id}`);
await close();
