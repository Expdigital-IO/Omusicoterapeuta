import Fastify, { type FastifyInstance } from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import jwt from "@fastify/jwt";
import rateLimit from "@fastify/rate-limit";
import { ZodError } from "zod";
import type { BipaClient } from "./bipa/types.js";
import type { DB } from "./db/client.js";
import type { Env } from "./env.js";
import { AppError } from "./lib/errors.js";
import { BillingService } from "./services/billing.js";
import { authRoutes } from "./routes/auth.js";
import { planRoutes } from "./routes/plans.js";
import { subscriptionRoutes } from "./routes/subscriptions.js";
import { webhookRoutes } from "./routes/webhooks.js";
import { lessonRoutes } from "./routes/lessons.js";
import { adminRoutes } from "./routes/admin.js";

export interface AppDeps {
  env: Env;
  db: DB;
  bipa: BipaClient;
  now?: () => Date;
}

declare module "fastify" {
  interface FastifyInstance {
    deps: AppDeps & { billing: BillingService };
  }
}
declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { sub: string; role: "STUDENT" | "ADMIN" };
    user: { sub: string; role: "STUDENT" | "ADMIN" };
  }
}

export const SESSION_COOKIE = "omt_session";

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const app = Fastify({
    logger: deps.env.NODE_ENV === "test" ? false : { redact: ["req.headers.cookie", "req.headers.authorization"] },
    trustProxy: true,
    bodyLimit: 256 * 1024,
  });
  const billing = new BillingService(deps.db, deps.bipa, deps.env, app.log, deps.now);
  app.decorate("deps", { ...deps, billing });

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, { origin: [deps.env.APP_URL], credentials: true });
  await app.register(rateLimit, { max: 300, timeWindow: "1 minute" });
  await app.register(cookie);
  await app.register(jwt, {
    secret: deps.env.JWT_SECRET,
    cookie: { cookieName: SESSION_COOKIE, signed: false },
    sign: { expiresIn: "30d" },
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof AppError) return reply.status(err.statusCode).send({ error: { code: err.code, message: err.message } });
    if (err instanceof ZodError) {
      return reply.status(400).send({ error: { code: "invalid_request", message: "Dados invalidos", issues: err.issues } });
    }
    const e = err as { statusCode?: number; message?: string };
    if (e.statusCode && e.statusCode < 500) return reply.status(e.statusCode).send({ error: { code: "request_error", message: e.message } });
    req.log.error(err);
    return reply.status(500).send({ error: { code: "internal_error", message: "Erro interno" } });
  });

  app.get("/health", async () => ({ ok: true, bipaMode: deps.env.BIPA_MODE, billingMode: deps.env.BILLING_MODE }));

  await app.register(webhookRoutes, { prefix: "/webhooks" });
  await app.register(async (api) => {
    await api.register(authRoutes, { prefix: "/auth" });
    await api.register(planRoutes, { prefix: "/plans" });
    await api.register(subscriptionRoutes, { prefix: "/subscriptions" });
    await api.register(lessonRoutes, { prefix: "/lessons" });
    await api.register(adminRoutes, { prefix: "/admin" });
  }, { prefix: "/api" });

  return app;
}
