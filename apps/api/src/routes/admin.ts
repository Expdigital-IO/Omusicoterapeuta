import type { FastifyPluginAsync } from "fastify";
import { and, desc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { leads, lessons, orderRenewals, orders, payments, plans, subscriptions, users, webhookEvents } from "../db/schema.js";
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
    const monthly = await db.select({ status: orders.renewalStatus, cents: orders.amountCents }).from(orders).where(inArray(orders.renewalStatus, ["ACTIVE", "PAST_DUE"]));
    const mrrCents = live.filter((x) => x.status === "ACTIVE" || x.status === "PAST_DUE")
      .reduce((acc, x) => acc + x.priceCents / INTERVAL_MONTHS[x.interval], 0) + monthly.reduce((acc, o) => acc + o.cents, 0);
    const since = new Date(Date.now() - 30 * 864e5);
    const [rev] = await db.select({ total: sql<number>`coalesce(sum(${payments.amountCents}),0)::int` }).from(payments)
      .where(and(eq(payments.status, "PAID"), gte(payments.paidAt, since)));
    const [renewed] = await db.select({ total: sql<number>`coalesce(sum(${orderRenewals.amountCents}),0)::int` }).from(orderRenewals)
      .where(and(eq(orderRenewals.status, "PAID"), gte(orderRenewals.paidAt, since)));
    const [pendingEvents] = await db.select({ n: sql<number>`count(*)::int` }).from(webhookEvents).where(sql`${webhookEvents.processedAt} is null`);
    const [newLeads] = await db.select({ n: sql<number>`count(*)::int` }).from(leads).where(eq(leads.status, "NEW"));
    const [ord] = await db.select({
      total: sql<number>`coalesce(sum(${orders.amountCents}) filter (where ${gte(orders.paidAt, since)}),0)::int`,
      toSchedule: sql<number>`count(*) filter (where ${isNull(orders.scheduledAt)})::int`,
    }).from(orders).where(eq(orders.status, "PAID"));
    const [waiting] = await db.select({ n: sql<number>`count(*)::int` }).from(orders).where(eq(orders.status, "PENDING"));
    return {
      newLeads: newLeads?.n ?? 0, ordersToSchedule: ord?.toSchedule ?? 0,
      monthlyActive: monthly.length, monthlyPastDue: monthly.filter((o) => o.status === "PAST_DUE").length,
      active: count("ACTIVE"), pastDue: count("PAST_DUE"), pending: count("PENDING") + (waiting?.n ?? 0), canceled: count("CANCELED"),
      mrrCents: Math.round(mrrCents), revenueLast30dCents: (rev?.total ?? 0) + (ord?.total ?? 0) + (renewed?.total ?? 0), unprocessedEvents: pendingEvents?.n ?? 0,
      bipaMode: app.deps.config.bipa().mode, billingMode: app.deps.config.bipa().billingMode,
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
    return { subscription: await app.deps.billing.cancel(s, "ADMIN") };
  });

  // ---- alunos
  app.get("/students", async (req) => {
    const { q } = z.object({ q: z.string().trim().optional() }).parse(req.query);
    const where = q ? sql`(${users.name} ilike ${"%" + q + "%"} or ${users.email} ilike ${"%" + q + "%"})` : undefined;
    const rows = await db.select().from(users).where(where).orderBy(desc(users.createdAt)).limit(300);
    const subs = await db.select({ s: subscriptions, planName: plans.name }).from(subscriptions).innerJoin(plans, eq(plans.id, subscriptions.planId))
      .orderBy(desc(subscriptions.createdAt));
    return {
      students: rows.filter((u) => !u.email.endsWith("@removido.invalid")).map((u) => {
        const latest = subs.find((x) => x.s.userId === u.id);
        return {
          id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, createdAt: u.createdAt, marketingOptIn: u.marketingOptIn,
          subscription: latest ? { id: latest.s.id, status: latest.s.status, plan: latest.planName, currentPeriodEnd: latest.s.currentPeriodEnd } : null,
        };
      }),
    };
  });

  app.get("/students/:id", async (req) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const [u] = await db.select().from(users).where(eq(users.id, id));
    if (!u) throw new AppError(404, "not_found", "Aluno não encontrado");
    const subs = await db.select({ s: subscriptions, planName: plans.name }).from(subscriptions).innerJoin(plans, eq(plans.id, subscriptions.planId))
      .where(eq(subscriptions.userId, id)).orderBy(desc(subscriptions.createdAt));
    const pays = subs.length ? await db.select().from(payments).where(inArray(payments.subscriptionId, subs.map((x) => x.s.id))).orderBy(desc(payments.createdAt)) : [];
    return {
      student: { id: u.id, name: u.name, email: u.email, phone: u.phone, createdAt: u.createdAt, acceptedTermsAt: u.acceptedTermsAt, marketingOptIn: u.marketingOptIn },
      subscriptions: subs.map(({ s, planName }) => ({
        id: s.id, plan: planName, status: s.status, billingMode: s.billingMode, priceCents: s.priceCents, interval: s.interval,
        currentPeriodEnd: s.currentPeriodEnd, createdAt: s.createdAt, canceledAt: s.canceledAt, canceledBy: s.canceledBy,
        bipaRecurrenceId: s.bipaRecurrenceId, bipaStatus: s.bipaStatus, reference: s.reference,
      })),
      payments: pays.map((p) => ({ id: p.id, kind: p.kind, status: p.status, amountCents: p.amountCents, dueOn: p.dueOn, paidAt: p.paidAt, endToEndId: p.endToEndId })),
    };
  });

  app.post("/subscriptions/:id/extend", async (req) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const { days } = z.object({ days: z.number().int().min(1).max(366) }).parse(req.body);
    const s = await app.deps.billing.getSub(id);
    if (!s) throw new AppError(404, "not_found", "Assinatura não encontrada");
    req.log.warn({ by: req.user.sub, sub: id, days }, "acesso estendido manualmente");
    return { subscription: await app.deps.billing.extend(s, days) };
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
    const bipa = app.deps.mockBipa();
    if (!bipa) throw new AppError(404, "not_found", "Simulador só existe no modo simulação");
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
