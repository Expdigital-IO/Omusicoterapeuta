import type { FastifyPluginAsync } from "fastify";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { payments, plans } from "../db/schema.js";
import { hasAccess } from "../domain/billing.js";
import { todayBrasilia } from "../domain/dates.js";
import { requireUser } from "../lib/auth.js";
import { AppError } from "../lib/errors.js";

export const subscriptionRoutes: FastifyPluginAsync = async (app) => {
  const view = async (subId: string | null) => {
    const { db, billing, env } = app.deps;
    if (!subId) return { subscription: null, access: false, payments: [] };
    const s = (await billing.getSub(subId))!;
    const [plan] = await db.select().from(plans).where(eq(plans.id, s.planId));
    const ps = await db.select().from(payments).where(eq(payments.subscriptionId, s.id)).orderBy(desc(payments.createdAt)).limit(24);
    return {
      subscription: {
        id: s.id, status: s.status, billingMode: s.billingMode, interval: s.interval, priceCents: s.priceCents,
        plan: plan ? { slug: plan.slug, name: plan.name } : null,
        startsOn: s.startsOn, currentPeriodEnd: s.currentPeriodEnd, canceledAt: s.canceledAt,
        checkout: s.status === "PENDING" ? { brcode: s.brcode, expiresAt: s.brcodeExpiresAt } : null,
      },
      access: hasAccess(s, todayBrasilia(app.deps.now?.() ?? new Date()), env.GRACE_DAYS),
      payments: ps.map((p) => ({
        id: p.id, kind: p.kind, status: p.status, amountCents: p.amountCents, dueOn: p.dueOn, paidAt: p.paidAt,
        periodStart: p.periodStart, periodEnd: p.periodEnd,
        brcode: p.status === "PENDING" ? p.brcode : null, expiresAt: p.expiresAt,
      })),
    };
  };

  app.get("/me", async (req) => {
    const user = await requireUser(req);
    const s = await app.deps.billing.currentSubscription(user.id);
    return view(s?.id ?? null);
  });

  app.post("/checkout", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (req) => {
    const user = await requireUser(req);
    const { planSlug } = z.object({ planSlug: z.string().min(1) }).parse(req.body);
    const sub = await app.deps.billing.startCheckout(user, planSlug);
    return view(sub.id);
  });

  /** O front chama em loop durante o checkout. Se ainda pendente, rele na Bipa (QR pode demorar uns segundos). */
  app.get("/:id/status", { config: { rateLimit: { max: 60, timeWindow: "1 minute" } } }, async (req) => {
    const user = await requireUser(req);
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const s = await app.deps.billing.getSub(id);
    if (!s || s.userId !== user.id) throw new AppError(404, "not_found", "Assinatura não encontrada");
    if (s.status === "PENDING") {
      try {
        if (s.bipaRecurrenceId) await app.deps.billing.syncRecurrence(s.bipaRecurrenceId);
      } catch (err) { req.log.warn({ err: String(err) }, "sync no polling"); }
    }
    return view(id);
  });

  app.post("/me/cancel", async (req) => {
    const user = await requireUser(req);
    const s = await app.deps.billing.currentSubscription(user.id);
    if (!s) throw new AppError(404, "not_found", "Nenhuma assinatura");
    const c = await app.deps.billing.cancel(s);
    return view(c.id);
  });
};
