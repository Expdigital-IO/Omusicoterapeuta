import Fastify, { type FastifyInstance } from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import jwt from "@fastify/jwt";
import rateLimit from "@fastify/rate-limit";
import { ZodError } from "zod";
import { sql } from "drizzle-orm";
import type { BipaClient } from "./bipa/types.js";
import type { DB } from "./db/client.js";
import type { Env } from "./env.js";
import { AppError } from "./lib/errors.js";
import { BillingService } from "./services/billing.js";
import { Notifier } from "./services/notifier.js";
import { OrderService } from "./services/orders.js";
import { RuntimeConfig } from "./services/runtime-config.js";
import { MemoryMailer, ResendMailer, type Mailer } from "./lib/mailer.js";
import { SwitchableBipaClient } from "./bipa/switchable.js";
import { MockBipaClient } from "./bipa/mock-client.js";
import { financeRoutes } from "./routes/finance.js";
import { integrationRoutes } from "./routes/integrations.js";
import { accountRoutes } from "./routes/account.js";
import { authRoutes } from "./routes/auth.js";
import { planRoutes } from "./routes/plans.js";
import { subscriptionRoutes } from "./routes/subscriptions.js";
import { webhookRoutes } from "./routes/webhooks.js";
import { lessonRoutes } from "./routes/lessons.js";
import { adminRoutes } from "./routes/admin.js";
import { adminProductRoutes, productRoutes } from "./routes/products.js";
import { adminLeadRoutes, leadRoutes } from "./routes/leads.js";
import { adminOrderRoutes, orderRoutes } from "./routes/orders.js";

export interface AppDeps {
  env: Env;
  db: DB;
  bipa: BipaClient;
  now?: () => Date;
  mailer?: Mailer;
  config?: RuntimeConfig;
}

declare module "fastify" {
  interface FastifyInstance {
    deps: AppDeps & { billing: BillingService; orders: OrderService; notifier: Notifier; config: RuntimeConfig; mockBipa: () => MockBipaClient | null };
  }
}

export function createMailer(env: Env): Mailer {
  return env.RESEND_API_KEY ? new ResendMailer(env.RESEND_API_KEY, env.EMAIL_FROM, env.EMAIL_REPLY_TO || undefined) : new MemoryMailer(env.NODE_ENV !== "test");
}

export function makeOrders(deps: { db: DB; bipa: BipaClient; env: Env; config: RuntimeConfig; notifier: Notifier; now?: () => Date }, log?: unknown) {
  return new OrderService({
    db: deps.db, bipa: deps.bipa, notifier: deps.notifier, now: deps.now, log: log as never,
    secret: deps.env.JWT_SECRET, billingMode: () => deps.config.bipa().billingMode,
  });
}

/** Monta o objeto de cobranca com leitura "ao vivo" da configuracao (admin pode trocar o modo sem reiniciar). */
export function makeBilling(deps: { db: DB; bipa: BipaClient; env: Env; config: RuntimeConfig; notifier?: Notifier; now?: () => Date; orders?: OrderService }, log?: unknown) {
  const live = {
    get BILLING_MODE() { return deps.config.bipa().billingMode; },
    get GRACE_DAYS() { return deps.env.GRACE_DAYS; },
  };
  return new BillingService(deps.db, deps.bipa, live, log as never, deps.now, deps.notifier, deps.orders);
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
  const config = deps.config ?? (await new RuntimeConfig(deps.db, deps.env).load());
  if (deps.bipa instanceof SwitchableBipaClient) deps.bipa.configure(config.bipa());
  const notifier = new Notifier(deps.db, deps.mailer ?? createMailer(deps.env), deps.env.APP_URL, app.log);
  const orders = makeOrders({ ...deps, config, notifier }, app.log);
  const billing = makeBilling({ ...deps, config, notifier, orders }, app.log);
  const mockBipa = () =>
    deps.bipa instanceof SwitchableBipaClient ? (deps.bipa.mode === "mock" ? deps.bipa.mock : null)
      : deps.bipa instanceof MockBipaClient ? deps.bipa : null;
  app.decorate("deps", { ...deps, billing, orders, notifier, config, mockBipa });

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

  app.get("/health", async () => {
    await deps.db.execute(sql`select 1`);
    const b = config.bipa();
    return { ok: true, bipaMode: b.mode, billingMode: b.billingMode };
  });

  await app.register(webhookRoutes, { prefix: "/webhooks" });
  await app.register(async (api) => {
    await api.register(authRoutes, { prefix: "/auth" });
    // Sem as aulas nao ha planos, assinatura nem area de aulas. O painel e a cobranca de quem ja assinou continuam.
    if (deps.env.LESSONS) {
      await api.register(planRoutes, { prefix: "/plans" });
      await api.register(subscriptionRoutes, { prefix: "/subscriptions" });
      await api.register(lessonRoutes, { prefix: "/lessons" });
    }
    await api.register(accountRoutes, { prefix: "/account" });
    await api.register(productRoutes, { prefix: "/products" });
    await api.register(leadRoutes, { prefix: "/leads" });
    await api.register(orderRoutes, { prefix: "/orders" });
    await api.register(adminRoutes, { prefix: "/admin" });
    await api.register(adminProductRoutes, { prefix: "/admin/products" });
    await api.register(adminLeadRoutes, { prefix: "/admin/leads" });
    await api.register(adminOrderRoutes, { prefix: "/admin/orders" });
    await api.register(financeRoutes, { prefix: "/admin/finance" });
    await api.register(integrationRoutes, { prefix: "/admin/integrations" });
  }, { prefix: "/api" });

  return app;
}
