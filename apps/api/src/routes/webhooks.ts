import type { FastifyPluginAsync } from "fastify";
import { verifyBipaSignature } from "../bipa/signature.js";
import type { BipaEvent } from "../bipa/types.js";

/**
 * POST /webhooks/bipa
 * Regras da Bipa: verificar assinatura no corpo cru, responder 2xx em < 10s, ignorar ids repetidos,
 * e reler o recurso (o corpo nao traz status). Guardamos e respondemos; processamos logo depois.
 */
export const webhookRoutes: FastifyPluginAsync = async (app) => {
  app.addContentTypeParser("application/json", { parseAs: "buffer" }, (_req, body, done) => done(null, body));

  app.post("/bipa", { config: { rateLimit: { max: 1000, timeWindow: "1 minute" } } }, async (req, reply) => {
    const { billing, config } = app.deps;
    const raw = req.body as Buffer;
    const sig = req.headers["bipa-signature"];
    if (!verifyBipaSignature(config.bipa().webhookSecret, typeof sig === "string" ? sig : undefined, raw)) {
      req.log.warn("webhook da Bipa com assinatura invalida");
      return reply.status(401).send({ error: "invalid_signature" });
    }
    let event: BipaEvent;
    try { event = JSON.parse(raw.toString("utf8")) as BipaEvent; } catch { return reply.status(400).send({ error: "invalid_json" }); }
    if (!event?.id || !event.type) return reply.status(400).send({ error: "invalid_event" });

    const isNew = await billing.recordEvent(event, "webhook");
    reply.status(200).send({ received: true });
    if (isNew) {
      setImmediate(() => billing.processEvent(event.id).catch((err) => req.log.warn({ err: String(err), id: event.id }, "processamento adiado para o worker")));
    }
    return reply;
  });
};
