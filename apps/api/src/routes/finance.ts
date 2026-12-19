import type { FastifyPluginAsync } from "fastify";
import { and, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { payments, plans, subscriptions, users } from "../db/schema.js";
import { INTERVAL_MONTHS } from "../domain/billing.js";
import { addDays, todayBrasilia } from "../domain/dates.js";
import { requireAdmin } from "../lib/auth.js";

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : v instanceof Date ? v.toISOString() : String(v);
  // evita injecao de formula no Excel
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",;\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
const toCsv = (rows: Record<string, unknown>[]) =>
  rows.length ? "\uFEFF" + [Object.keys(rows[0]!).join(";"), ...rows.map((r) => Object.values(r).map(csvCell).join(";"))].join("\n") : "\uFEFF";

const KIND: Record<string, string> = { FIRST_PIX: "1º pagamento", RECURRENCE_CHARGE: "Renovação automática", PIX_CHARGE: "Cobrança Pix" };
const STATUS: Record<string, string> = { PAID: "Pago", PENDING: "Aguardando", SCHEDULED: "Agendado", FAILED: "Falhou", CANCELED: "Cancelado", EXPIRED: "Expirado" };

export const financeRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("preHandler", async (req) => { await requireAdmin(req); });
  const { db } = app.deps;
  const today = () => todayBrasilia(app.deps.now?.() ?? new Date());

  /** Resumo financeiro: receita por mes, MRR/ARR, previsao, inadimplencia, churn, por plano. */
  app.get("/summary", async (req) => {
    const { months } = z.object({ months: z.coerce.number().int().min(1).max(36).default(12) }).parse(req.query);
    const t = today();

    // receita por mes (fuso de Brasilia)
    const monthly = await db.execute<{ month: string; total: number; count: number }>(sql`
      select to_char(${payments.paidAt} at time zone 'America/Sao_Paulo', 'YYYY-MM') as month,
             coalesce(sum(${payments.amountCents}),0)::int as total, count(*)::int as count
      from ${payments}
      where ${payments.status} = 'PAID'
        and ${payments.paidAt} >= date_trunc('month', now() at time zone 'America/Sao_Paulo') - make_interval(months => ${months - 1})
      group by 1 order by 1`);
    const rows = (Array.isArray(monthly) ? monthly : (monthly as { rows: unknown[] }).rows) as { month: string; total: number; count: number }[];
    const series: { month: string; totalCents: number; count: number }[] = [];
    const [y, m] = t.split("-").map(Number) as [number, number];
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(y, m - 1 - i, 1));
      const key = d.toISOString().slice(0, 7);
      const r = rows.find((x) => x.month === key);
      series.push({ month: key, totalCents: Number(r?.total ?? 0), count: Number(r?.count ?? 0) });
    }

    const subs = await db.select({ s: subscriptions, planName: plans.name }).from(subscriptions).innerJoin(plans, eq(plans.id, subscriptions.planId));
    const live = subs.filter(({ s }) => s.status === "ACTIVE" || s.status === "PAST_DUE");
    const mrr = live.reduce((acc, { s }) => acc + s.priceCents / INTERVAL_MONTHS[s.interval], 0);

    // previsao: renovacoes que vencem nos proximos 30/90 dias (assinaturas ativas e nao canceladas)
    const forecast = (days: number) => live
      .filter(({ s }) => s.status === "ACTIVE" && s.currentPeriodEnd && s.currentPeriodEnd >= t && s.currentPeriodEnd <= addDays(t, days))
      .reduce((acc, { s }) => acc + s.priceCents, 0);

    const pastDue = subs.filter(({ s }) => s.status === "PAST_DUE");
    const monthStart = `${t.slice(0, 7)}-01`;
    const canceledThisMonth = subs.filter(({ s }) => s.canceledAt && s.canceledAt.toISOString().slice(0, 10) >= monthStart).length;
    const newThisMonth = subs.filter(({ s }) => s.status !== "PENDING" && s.status !== "EXPIRED" && s.createdAt.toISOString().slice(0, 10) >= monthStart).length;
    const abandoned = subs.filter(({ s }) => s.status === "EXPIRED" && !s.currentPeriodEnd).length;
    const converted = subs.filter(({ s }) => s.currentPeriodEnd).length;

    const byPlan = Object.values(live.reduce<Record<string, { plan: string; interval: string; count: number; mrrCents: number }>>((acc, { s, planName }) => {
      const k = planName;
      acc[k] ??= { plan: planName, interval: s.interval, count: 0, mrrCents: 0 };
      acc[k].count++;
      acc[k].mrrCents += s.priceCents / INTERVAL_MONTHS[s.interval];
      return acc;
    }, {})).map((p) => ({ ...p, mrrCents: Math.round(p.mrrCents) }));

    const currentMonth = series.at(-1)?.totalCents ?? 0;
    const previousMonth = series.at(-2)?.totalCents ?? 0;
    const totalPaid = series.reduce((a, x) => a + x.totalCents, 0);
    const paidCount = series.reduce((a, x) => a + x.count, 0);

    return {
      today: t,
      mrrCents: Math.round(mrr),
      arrCents: Math.round(mrr * 12),
      activeCount: live.length,
      currentMonthCents: currentMonth,
      previousMonthCents: previousMonth,
      growthPercent: previousMonth ? Math.round(((currentMonth - previousMonth) / previousMonth) * 100) : null,
      averageTicketCents: paidCount ? Math.round(totalPaid / paidCount) : 0,
      forecast30Cents: forecast(30),
      forecast90Cents: forecast(90),
      pastDue: { count: pastDue.length, mrrAtRiskCents: Math.round(pastDue.reduce((a, { s }) => a + s.priceCents / INTERVAL_MONTHS[s.interval], 0)) },
      thisMonth: { newSubscriptions: newThisMonth, cancellations: canceledThisMonth },
      checkoutConversionPercent: converted + abandoned ? Math.round((converted / (converted + abandoned)) * 100) : null,
      byPlan,
      series,
    };
  });

  const paymentQuery = z.object({
    status: z.enum(["PAID", "PENDING", "SCHEDULED", "FAILED", "CANCELED", "EXPIRED"]).optional(),
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    limit: z.coerce.number().int().min(1).max(5000).default(200),
  });

  async function listPayments(q: z.infer<typeof paymentQuery>) {
    const conds = [
      q.status ? eq(payments.status, q.status) : undefined,
      q.from ? gte(payments.createdAt, new Date(`${q.from}T03:00:00Z`)) : undefined,
      q.to ? lte(payments.createdAt, new Date(`${addDays(q.to, 1)}T02:59:59Z`)) : undefined,
    ].filter(Boolean);
    return db.select({ p: payments, student: { id: users.id, name: users.name, email: users.email }, plan: plans.name })
      .from(payments)
      .innerJoin(subscriptions, eq(subscriptions.id, payments.subscriptionId))
      .innerJoin(users, eq(users.id, subscriptions.userId))
      .innerJoin(plans, eq(plans.id, subscriptions.planId))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(payments.createdAt)).limit(q.limit);
  }

  app.get("/payments", async (req) => {
    const rows = await listPayments(paymentQuery.parse(req.query));
    return {
      payments: rows.map(({ p, student, plan }) => ({
        id: p.id, kind: p.kind, status: p.status, amountCents: p.amountCents, dueOn: p.dueOn, paidAt: p.paidAt,
        createdAt: p.createdAt, periodStart: p.periodStart, periodEnd: p.periodEnd, endToEndId: p.endToEndId, bipaId: p.bipaId,
        student, plan,
      })),
    };
  });

  app.get("/payments.csv", async (req, reply) => {
    const rows = await listPayments({ ...paymentQuery.parse(req.query), limit: 5000 });
    const csv = toCsv(rows.map(({ p, student, plan }) => ({
      data: (p.paidAt ?? p.createdAt).toISOString().slice(0, 10),
      aluno: student.name, email: student.email, plano: plan,
      tipo: KIND[p.kind] ?? p.kind, status: STATUS[p.status] ?? p.status,
      valor: (p.amountCents / 100).toFixed(2).replace(".", ","),
      vencimento: p.dueOn ?? "", periodo_inicio: p.periodStart ?? "", periodo_fim: p.periodEnd ?? "",
      id_pix: p.endToEndId ?? "", id_bipa: p.bipaId,
    })));
    reply.header("Content-Type", "text/csv; charset=utf-8").header("Content-Disposition", `attachment; filename="pagamentos-${today()}.csv"`);
    return csv;
  });

  app.get("/subscribers.csv", async (_req, reply) => {
    const rows = await db.select({ s: subscriptions, u: users, plan: plans.name }).from(subscriptions)
      .innerJoin(users, eq(users.id, subscriptions.userId)).innerJoin(plans, eq(plans.id, subscriptions.planId))
      .where(inArray(subscriptions.status, ["ACTIVE", "PAST_DUE", "CANCELED"])).orderBy(desc(subscriptions.createdAt));
    const csv = toCsv(rows.map(({ s, u, plan }) => ({
      aluno: u.name, email: u.email, whatsapp: u.phone ?? "", plano: plan, status: s.status,
      valor: (s.priceCents / 100).toFixed(2).replace(".", ","), acesso_ate: s.currentPeriodEnd ?? "",
      assinou_em: s.createdAt.toISOString().slice(0, 10), cancelado_em: s.canceledAt?.toISOString().slice(0, 10) ?? "",
    })));
    reply.header("Content-Type", "text/csv; charset=utf-8").header("Content-Disposition", `attachment; filename="assinantes-${today()}.csv"`);
    return csv;
  });
};
