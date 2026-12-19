import type { FastifyPluginAsync } from "fastify";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { MockBipaClient } from "../bipa/mock-client.js";
import { lessons, payments, plans, subscriptions, users, webhookEvents } from "../db/schema.js";
import { INTERVAL_MONTHS } from "../domain/billing.js";
import { requireAdmin } from "../lib/auth.js";
import { AppError } from "../lib/errors.js";

const planSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(2),
  description: z.string().default(""),
  interval: z.enum(["MONTHLY", "QUARTERLY", "ANNUAL"]),
  priceCents: z.number().int().positive().max(1_500_000),
  features: z.array(z.string()).default([]),
  highlighted: z.boolean().default(false),
  active: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});
const lessonSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(2),
  summary: z.string().default(""),
  videoUrl: z.string().url().nullable().optional(),
  body: z.string().default(""),
  module: z.string().default("Geral"),
  sortOrder: z.number().int().default(0),
  isFree: z.boolean().default(false),
  published: z.boolean().default(false),
});

export const adminRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("preHandler", async (req) => { await requireAdmin(req); });
  const { db } = app.deps;

  app.get("/dashboard", async () => {
    const live = await db.select({ status: subscriptions.status, interval: subscriptions.interval, priceCents: subscriptions.priceCents })
      .from(subscriptions);
    const count = (s: string) => live.filter((x) => x.status === s).length;
    const mrrCents = live.filter((x) => x.status === "ACTIVE" || x.status === "PAST_DUE")
      .reduce((acc, x) => acc + x.priceCents / INTERVAL_MONTHS[x.interval], 0);
    const since = new Date(Date.now() - 30 * 864e5);
    const [rev] = await db.select({ total: sql<number>`coalesce(sum(${payments.amountCents}),0)::int` }).from(payments)
      .where(and(eq(payments.status, "PAID"), gte(payments.paidAt, since)));
    const [pendingEvents] = await db.select({ n: sql<number>`count(*)::int` }).from(webhookEvents).where(sql`${webhookEvents.processedAt} is null`);
    return {
      active: count("ACTIVE"), pastDue: count("PAST_DUE"), pending: count("PENDING"), canceled: count("CANCELED"),
      mrrCents: Math.round(mrrCents), revenueLast30dCents: rev?.total ?? 0, unprocessedEvents: pendingEvents?.n ?? 0,
      bipaMode: app.deps.env.BIPA_MODE, billingMode: app.deps.env.BILLING_MODE,
    };
  });

  app.get("/subscriptions", async (req) => {
    const { status } = z.object({ status: z.string().optional() }).parse(req.query);
    const rows = await db.select({ s: subscriptions, u: { name: users.name, email: users.email, phone: users.phone }, p: { name: plans.name } })
      .from(subscriptions).innerJoin(users, eq(users.id, subscriptions.userId)).innerJoin(plans, eq(plans.id, subscriptions.planId))
      .where(status ? eq(subscriptions.status, status as never) : undefined).orderBy(desc(subscriptions.createdAt)).limit(500);
    return {
      subscriptions: rows.map(({ s, u, p }) => ({
        id: s.id, status: s.status, plan: p.name, priceCents: s.priceCents, interval: s.interval, billingMode: s.billingMode,
        currentPeriodEnd: s.currentPeriodEnd, createdAt: s.createdAt, bipaStatus: s.bipaStatus, bipaRecurrenceId: s.bipaRecurrenceId,
        student: u,
      })),
    };
  });

  app.post("/subscriptions/:id/sync", async (req) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const s = await app.deps.billing.getSub(id);
    if (!s) throw new AppError(404, "not_found", "Assinatura não encontrada");
    if (s.bipaRecurrenceId) await app.deps.billing.syncRecurrence(s.bipaRecurrenceId);
    return { subscription: await app.deps.billing.getSub(id) };
  });

  app.post("/subscriptions/:id/cancel", async (req) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const s = await app.deps.billing.getSub(id);
    if (!s) throw new AppError(404, "not_found", "Assinatura não encontrada");
    return { subscription: await app.deps.billing.cancel(s) };
  });

  // ---- planos
  app.get("/plans", async () => ({ plans: await db.select().from(plans).orderBy(plans.sortOrder) }));
  app.post("/plans", async (req) => ({ plan: (await db.insert(plans).values(planSchema.parse(req.body)).returning())[0] }));
  app.put("/plans/:id", async (req) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const [p] = await db.update(plans).set(planSchema.partial().parse(req.body)).where(eq(plans.id, id)).returning();
    if (!p) throw new AppError(404, "not_found", "Plano não encontrado");
    return { plan: p };
  });

  // ---- aulas
  app.get("/lessons", async () => ({ lessons: await db.select().from(lessons).orderBy(lessons.module, lessons.sortOrder) }));
  app.post("/lessons", async (req) => ({ lesson: (await db.insert(lessons).values(lessonSchema.parse(req.body)).returning())[0] }));
  app.put("/lessons/:id", async (req) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const [l] = await db.update(lessons).set(lessonSchema.partial().parse(req.body)).where(eq(lessons.id, id)).returning();
    if (!l) throw new AppError(404, "not_found", "Aula não encontrada");
    return { lesson: l };
  });
  app.delete("/lessons/:id", async (req) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    await db.delete(lessons).where(eq(lessons.id, id));
    return { ok: true };
  });

  // ---- eventos da Bipa (auditoria)
  app.get("/events", async () => ({
    events: await db.select().from(webhookEvents).orderBy(desc(webhookEvents.receivedAt)).limit(200),
  }));

  // ---- simulador (somente BIPA_MODE=mock)
  app.post("/mock/:subscriptionId/:action", async (req) => {
    const bipa = app.deps.bipa;
    if (!(bipa instanceof MockBipaClient)) throw new AppError(404, "not_found", "Simulador só existe em BIPA_MODE=mock");
    const { subscriptionId, action } = z.object({
      subscriptionId: z.string().uuid(),
      action: z.enum(["authorize", "refuse", "charge-settled", "charge-failed", "payer-cancel", "pay-charge"]),
    }).parse(req.params);
    const s = await app.deps.billing.getSub(subscriptionId);
    if (!s) throw new AppError(404, "not_found", "Assinatura não encontrada");
    const rid = s.bipaRecurrenceId;
    switch (action) {
      case "authorize": await bipa.simulateAuthorize(rid!); break;
      case "refuse": await bipa.simulateRefuse(rid!); break;
      case "charge-settled": await bipa.simulateCharge(rid!, "SETTLED"); break;
      case "charge-failed": await bipa.simulateCharge(rid!, "FAILED"); break;
      case "payer-cancel": await bipa.simulatePayerCancel(rid!); break;
      case "pay-charge": {
        const [p] = await db.select().from(payments).where(and(eq(payments.subscriptionId, s.id), eq(payments.status, "PENDING")));
        if (!p) throw new AppError(404, "not_found", "Nenhuma cobrança pendente");
        await bipa.simulatePixChargePaid(p.bipaId);
        break;
      }
    }
    return { subscription: await app.deps.billing.getSub(subscriptionId) };
  });
};
