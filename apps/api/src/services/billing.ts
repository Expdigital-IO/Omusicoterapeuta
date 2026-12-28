import { and, desc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { BipaApiError, type BipaClient, type BipaEvent } from "../bipa/types.js";
import type { DB } from "../db/client.js";
import { payments, plans, subscriptions, users, webhookEvents, type Plan, type Subscription, type User } from "../db/schema.js";
import {
  addInterval, centsToMinUnits, chargeStatusToPayment, deriveFromRecurrence, firstAutomaticDueDate, INTERVAL_LABEL,
  makeReference,
} from "../domain/billing.js";
import { addDays, diffDays, maxDay, todayBrasilia } from "../domain/dates.js";
import type { Env } from "../env.js";
import { AppError } from "../lib/errors.js";
import { templates } from "../lib/emails.js";
import { stableUuidv7, uuidv7 } from "../lib/uuid.js";
import type { Notifier } from "./notifier.js";
import type { OrderService } from "./orders.js";

/** O QR do 1o Pix vale um dia: a 2a cobranca ja esta marcada para um ciclo depois do pedido, entao pagar tarde encurtaria o ciclo. */
const CHECKOUT_MS = 86_400_000;
const CYCLE_DAYS_BEFORE = 5;

type Logger = { info: (o: unknown, m?: string) => void; warn: (o: unknown, m?: string) => void; error: (o: unknown, m?: string) => void };

export class BillingService {
  constructor(
    private readonly db: DB,
    private readonly bipa: BipaClient,
    private readonly env: Pick<Env, "BILLING_MODE" | "GRACE_DAYS">,
    private readonly log: Logger = console as unknown as Logger,
    private readonly now: () => Date = () => new Date(),
    private readonly notifier?: Notifier,
    /** compras de atendimento: usam a mesma cobranca Pix da Bipa */
    private readonly orders?: OrderService,
  ) {}

  /** Avisos por e-mail quando o status muda. Nunca lanca erro. */
  private async notifyTransition(before: Subscription, after: Subscription) {
    const n = this.notifier;
    if (!n) return;
    const [plan] = await this.db.select().from(plans).where(eq(plans.id, after.planId));
    const url = n.appUrl;
    if (before.status === "PENDING" && after.status === "ACTIVE") {
      await n.once(`sub:${after.id}:active`, after.userId, "subscriptionActive", (u) =>
        templates.subscriptionActive(url, u.name, plan?.name ?? "plano", after.currentPeriodEnd, after.billingMode === "pix_automatico"));
    } else if (before.status !== "PENDING" && after.currentPeriodEnd && before.currentPeriodEnd && after.currentPeriodEnd > before.currentPeriodEnd) {
      await n.once(`sub:${after.id}:renewed:${after.currentPeriodEnd}`, after.userId, "renewalPaid", (u) =>
        templates.renewalPaid(url, u.name, after.priceCents, after.currentPeriodEnd));
    }
    if (before.status !== "PAST_DUE" && after.status === "PAST_DUE") {
      await n.once(`sub:${after.id}:past_due:${after.currentPeriodEnd}`, after.userId, "paymentFailed", (u) =>
        templates.paymentFailed(url, u.name, after.currentPeriodEnd ? addDays(after.currentPeriodEnd, this.env.GRACE_DAYS) : null));
    }
    if (before.status !== "CANCELED" && after.status === "CANCELED") {
      await n.once(`sub:${after.id}:canceled`, after.userId, "canceled", (u) => templates.canceled(url, u.name, after.currentPeriodEnd));
    }
  }

  private today() { return todayBrasilia(this.now()); }

  // ------------------------------------------------------------------ checkout

  /**
   * Inicia a assinatura. Reaproveita um checkout PENDING do mesmo plano (o aluno pode recarregar a pagina).
   * pix_automatico: cria recorrencia com QR + 1o Pix imediato.
   * pix_cobranca:   cria uma cobranca Pix do 1o ciclo.
   */
  async startCheckout(user: User, planSlug: string): Promise<Subscription> {
    const [plan] = await this.db.select().from(plans).where(and(eq(plans.slug, planSlug), eq(plans.active, true)));
    if (!plan) throw new AppError(404, "plan_not_found", "Plano não encontrado");

    const live = await this.db.select().from(subscriptions).where(and(
      eq(subscriptions.userId, user.id),
      inArray(subscriptions.status, ["PENDING", "ACTIVE", "PAST_DUE"]),
    ));
    if (live.some((s) => s.status !== "PENDING")) {
      throw new AppError(409, "already_subscribed", "Você já tem uma assinatura ativa. Cancele-a antes de trocar de plano.");
    }
    const reusable = live.find((s) => s.planId === plan.id && (s.brcode || s.bipaRecurrenceId) && (!s.brcodeExpiresAt || s.brcodeExpiresAt > this.now()));
    if (reusable) return reusable;
    // checkout pendente de outro plano: abandona
    for (const s of live) await this.abandonPending(s);

    const id = uuidv7();
    const mode = this.env.BILLING_MODE;
    const [sub] = await this.db.insert(subscriptions).values({
      id,
      userId: user.id,
      planId: plan.id,
      billingMode: mode,
      priceCents: plan.priceCents,
      interval: plan.interval,
      reference: makeReference(plan.slug, id),
      status: "PENDING",
    }).returning();
    if (!sub) throw new Error("falha ao criar assinatura");

    try {
      return mode === "pix_automatico"
        ? await this.createRecurrence(sub, plan, user)
        : await this.createCycleCharge(sub, user, this.today(), { sendEmail: false });
    } catch (err) {
      await this.db.update(subscriptions).set({ status: "EXPIRED", bipaStatus: "CREATE_FAILED" }).where(eq(subscriptions.id, sub.id));
      if (err instanceof BipaApiError) {
        this.log.error({ err: err.message, code: err.code }, "bipa recusou o checkout");
        if (err.code === "pix_recurrence_company_too_new") {
          throw new AppError(503, "billing_unavailable", "Pix Automático indisponível para esta conta. Configure BILLING_MODE=pix_cobranca.");
        }
        throw new AppError(502, "payment_provider_error", "Não foi possível gerar o Pix agora. Tente novamente em instantes.");
      }
      throw err;
    }
  }

  private async createRecurrence(sub: Subscription, plan: Plan, user: User): Promise<Subscription> {
    const startsOn = firstAutomaticDueDate(this.today(), plan.interval);
    const rec = await this.bipa.createPixRecurrence({
      idempotency_key: sub.id,
      reference: sub.reference,
      description: `${plan.name}`.slice(0, 35),
      amount_brl_min_units: centsToMinUnits(sub.priceCents),
      interval: plan.interval,
      starts_on: startsOn,
      qr_code: {
        debtor_tax_id: user.taxId,
        debtor_name: user.name.slice(0, 140),
        immediate_amount_brl_min_units: centsToMinUnits(sub.priceCents),
      },
    });
    const [updated] = await this.db.update(subscriptions).set({
      bipaRecurrenceId: rec.pix_recurrence_id,
      bipaStatus: rec.status,
      startsOn,
      brcode: rec.qr_code?.brcode ?? null,
      brcodeExpiresAt: new Date(this.now().getTime() + CHECKOUT_MS),
    }).where(eq(subscriptions.id, sub.id)).returning();
    return updated!;
  }

  /** Cobranca Pix avulsa de 1 ciclo (modo pix_cobranca, ou para recuperar um ciclo que falhou). */
  async createCycleCharge(sub: Subscription, user: User, periodStart: string, opts: { sendEmail: boolean }): Promise<Subscription> {
    const periodEnd = addInterval(periodStart, sub.interval);
    const label = INTERVAL_LABEL[sub.interval];
    // Uma segunda cobranca do mesmo ciclo (a primeira venceu) precisa de chave e referencia novas.
    const attempt = (await this.db.select({ id: payments.id }).from(payments)
      .where(and(eq(payments.subscriptionId, sub.id), eq(payments.periodStart, periodStart)))).length;
    const charge = await this.bipa.createPixCharge({
      idempotency_key: stableUuidv7(`${sub.id}:${periodStart}:${attempt}`, Date.parse(`${addDays(periodStart, -CYCLE_DAYS_BEFORE)}T00:00:00Z`)),
      amount_brl_min_units: centsToMinUnits(sub.priceCents),
      expires_in_seconds: opts.sendEmail ? 7 * 86400 : 86400,
      description: `Assinatura ${label} - O Musico Terapeuta`.slice(0, 80),
      reference: `${sub.reference.slice(0, 24)}-${periodStart.replace(/-/g, "")}${attempt ? `-${attempt + 1}` : ""}`,
      payer: { name: user.name.slice(0, 140), tax_id: user.taxId },
      contact_name: user.name.slice(0, 140),
      settle_asset: "BRL",
    });
    await this.db.insert(payments).values({
      subscriptionId: sub.id,
      kind: "PIX_CHARGE",
      bipaId: charge.pix_charge_id,
      amountCents: sub.priceCents,
      status: "PENDING",
      dueOn: periodStart,
      periodStart,
      periodEnd,
      brcode: charge.brcode,
      expiresAt: new Date(charge.expires_at),
    }).onConflictDoNothing();
    if (opts.sendEmail) {
      await this.bipa.sendPixCharge(charge.pix_charge_id, { email: user.email }, uuidv7()).catch((e) =>
        this.log.warn({ err: String(e) }, "falha ao enviar cobranca por e-mail"));
    }
    const isFirst = sub.status === "PENDING";
    const [updated] = await this.db.update(subscriptions).set(isFirst ? {
      brcode: charge.brcode,
      brcodeExpiresAt: new Date(charge.expires_at),
    } : {}).where(eq(subscriptions.id, sub.id)).returning();
    return updated!;
  }

  private async abandonPending(sub: Subscription) {
    if (sub.bipaRecurrenceId) {
      await this.bipa.cancelPixRecurrence(sub.bipaRecurrenceId).catch((e) => this.log.warn({ err: String(e) }, "cancelar pendente"));
    }
    const open = await this.db.select().from(payments).where(and(eq(payments.subscriptionId, sub.id), eq(payments.status, "PENDING")));
    for (const p of open) {
      await this.bipa.cancelPixCharge(p.bipaId).catch(() => undefined);
      await this.db.update(payments).set({ status: "CANCELED" }).where(eq(payments.id, p.id));
    }
    await this.db.update(subscriptions).set({ status: "EXPIRED", bipaStatus: "ABANDONED" }).where(eq(subscriptions.id, sub.id));
  }

  // ------------------------------------------------------------------ cancelamento

  async cancel(sub: Subscription, by: "STUDENT" | "ADMIN" = "STUDENT"): Promise<Subscription> {
    if (!["ACTIVE", "PAST_DUE", "PENDING"].includes(sub.status)) return sub;
    if (sub.status === "PENDING") { await this.abandonPending(sub); return (await this.getSub(sub.id))!; }
    if (sub.bipaRecurrenceId) await this.bipa.cancelPixRecurrence(sub.bipaRecurrenceId);
    const open = await this.db.select().from(payments).where(and(eq(payments.subscriptionId, sub.id), eq(payments.status, "PENDING"), eq(payments.kind, "PIX_CHARGE")));
    for (const p of open) {
      await this.bipa.cancelPixCharge(p.bipaId).catch(() => undefined);
      await this.db.update(payments).set({ status: "CANCELED" }).where(eq(payments.id, p.id));
    }
    const [u] = await this.db.update(subscriptions).set({
      status: "CANCELED", cancelRequestedAt: this.now(), canceledAt: this.now(), canceledBy: by,
    }).where(eq(subscriptions.id, sub.id)).returning();
    await this.notifyTransition(sub, u!);
    return u!;
  }

  // ------------------------------------------------------------------ sincronizacao

  /** Rele a recorrencia na Bipa e atualiza assinatura + cobrancas. Idempotente. */
  async syncRecurrence(bipaRecurrenceId: string): Promise<Subscription | null> {
    const [sub] = await this.db.select().from(subscriptions).where(eq(subscriptions.bipaRecurrenceId, bipaRecurrenceId));
    if (!sub) { this.log.warn({ bipaRecurrenceId }, "recorrencia desconhecida"); return null; }
    const { pix_recurrence: rec, charges } = await this.bipa.getPixRecurrence(bipaRecurrenceId);

    for (const c of charges) {
      const amountCents = Number(c.amount.min_units);
      const values = {
        status: chargeStatusToPayment(c.status),
        bipaStatus: c.status,
        paidAt: c.settled_at ? new Date(c.settled_at) : null,
        endToEndId: c.end_to_end_id ?? null,
      };
      await this.db.insert(payments).values({
        subscriptionId: sub.id, kind: "RECURRENCE_CHARGE", bipaId: c.pix_recurrence_charge_id, amountCents,
        dueOn: c.due_on, periodStart: c.due_on, periodEnd: addInterval(c.due_on, sub.interval), ...values,
      }).onConflictDoUpdate({ target: payments.bipaId, set: values });
    }
    // 1o Pix (pago junto com a autorizacao) vira um registro de pagamento para o historico
    if (rec.status === "ACTIVE" && rec.journey === "QR_CODE_AND_PAYMENT") {
      await this.db.insert(payments).values({
        subscriptionId: sub.id, kind: "FIRST_PIX", bipaId: `first:${rec.pix_recurrence_id}`, amountCents: sub.priceCents,
        status: "PAID", bipaStatus: "SETTLED", paidAt: rec.activated_at ? new Date(rec.activated_at) : this.now(),
        periodStart: rec.activated_at?.slice(0, 10) ?? this.today(), periodEnd: rec.starts_on,
      }).onConflictDoNothing();
    }

    const derived = deriveFromRecurrence({
      rec, charges, interval: sub.interval, previousPeriodEnd: sub.currentPeriodEnd, today: this.today(),
    });
    const [updated] = await this.db.update(subscriptions).set({
      status: derived.status,
      currentPeriodEnd: derived.currentPeriodEnd,
      bipaStatus: rec.status,
      startsOn: rec.starts_on,
      brcode: rec.qr_code?.brcode ?? sub.brcode,
      ...(rec.status === "CANCELLED" ? {
        canceledAt: sub.canceledAt ?? this.now(),
        canceledBy: sub.canceledBy ?? (rec.cancelled?.by === "PAYER" ? "PAYER_BANK" : "BUSINESS"),
      } : {}),
    }).where(eq(subscriptions.id, sub.id)).returning();
    await this.notifyTransition(sub, updated!);
    return updated!;
  }

  /** Rele uma cobranca Pix avulsa e, se paga, estende o acesso. */
  async syncPixCharge(pixChargeId: string): Promise<void> {
    const [p] = await this.db.select().from(payments).where(eq(payments.bipaId, pixChargeId));
    if (!p) { this.log.warn({ pixChargeId }, "cobranca desconhecida"); return; }
    const c = await this.bipa.getPixCharge(pixChargeId);
    const expired = !c.paid && !c.canceled && new Date(c.expires_at) < this.now();
    const status = c.paid ? "PAID" : c.canceled ? "CANCELED" : expired ? "EXPIRED" : "PENDING";
    await this.db.update(payments).set({
      status, bipaStatus: status, paidAt: c.paid ? new Date(c.paid.paid_at) : null, endToEndId: c.paid?.end_to_end_id ?? null,
    }).where(eq(payments.id, p.id));

    const sub = await this.getSub(p.subscriptionId);
    if (!sub) return;
    if (status === "PAID") {
      // pagou em atraso: o novo ciclo comeca no pagamento, nao no vencimento (nao cobra dias sem acesso)
      const paidDay = c.paid!.paid_at.slice(0, 10);
      const start = p.periodStart && diffDays(paidDay, addDays(p.periodStart, this.env.GRACE_DAYS)) > 0 ? paidDay : p.periodStart ?? paidDay;
      const end = addInterval(start, sub.interval);
      const newEnd = maxDay(sub.currentPeriodEnd, end);
      if (start !== p.periodStart) await this.db.update(payments).set({ periodStart: start, periodEnd: end }).where(eq(payments.id, p.id));
      // o ciclo pago pode ser de uma assinatura cancelada (pagou depois): reativa so se nao foi cancelada pelo aluno
      const status = sub.status === "CANCELED" ? "CANCELED" : "ACTIVE";
      const [after] = await this.db.update(subscriptions).set({ status, currentPeriodEnd: newEnd, brcode: null, brcodeExpiresAt: null })
        .where(eq(subscriptions.id, sub.id)).returning();
      await this.notifyTransition(sub, after!);
    } else if (sub.status === "PENDING" && (status === "EXPIRED" || status === "CANCELED")) {
      await this.db.update(subscriptions).set({ status: "EXPIRED" }).where(eq(subscriptions.id, sub.id));
    }
  }

  // ------------------------------------------------------------------ eventos (webhook + polling)

  /** Guarda o evento. Retorna false se ja existia (entrega duplicada). */
  async recordEvent(e: BipaEvent, source: "webhook" | "poll"): Promise<boolean> {
    const r = await this.db.insert(webhookEvents).values({ id: e.id, type: e.type, data: e.data, source })
      .onConflictDoNothing().returning({ id: webhookEvents.id });
    return r.length > 0;
  }

  async processEvent(id: string): Promise<void> {
    const [ev] = await this.db.select().from(webhookEvents).where(eq(webhookEvents.id, id));
    if (!ev || ev.processedAt) return;
    try {
      const d = ev.data as Record<string, string | undefined>;
      if (ev.type.startsWith("PIX_RECURRENCE_") && d.pix_recurrence_id) {
        if (!(await this.orders?.syncRenewal(d.pix_recurrence_id))) {
          const sub = await this.syncRecurrence(d.pix_recurrence_id);
          if (sub && ev.type === "PIX_RECURRENCE_PAID_WITHOUT_AUTHORIZATION") await this.warnPaidWithoutAuthorization(sub);
        }
      } else if (ev.type.startsWith("PIX_CHARGE_") && d.pix_charge_id) {
        if (!(await this.orders?.sync(d.pix_charge_id))) await this.syncPixCharge(d.pix_charge_id);
      }
      // WEBHOOK_TEST e tipos desconhecidos: so registra
      await this.db.update(webhookEvents).set({ processedAt: this.now(), attempts: sql`${webhookEvents.attempts} + 1`, lastError: null })
        .where(eq(webhookEvents.id, id));
    } catch (err) {
      await this.db.update(webhookEvents).set({ attempts: sql`${webhookEvents.attempts} + 1`, lastError: String(err) })
        .where(eq(webhookEvents.id, id));
      throw err;
    }
  }

  /** A API da Bipa nao devolve o Pix: alguem precisa resolver no painel dela. */
  private async warnPaidWithoutAuthorization(sub: Subscription) {
    this.log.error({ sub: sub.id }, "ATENCAO: Pix recebido sem autorizacao. Devolver ao aluno ou estender o acesso.");
    const [u] = await this.db.select().from(users).where(eq(users.id, sub.userId));
    const admins = await this.db.select({ email: users.email }).from(users).where(eq(users.role, "ADMIN"));
    for (const a of admins) await this.notifier?.direct(a.email, templates.paidWithoutAuthorization(this.notifier.appUrl, u?.name ?? "Aluno", sub.priceCents, sub.userId));
  }

  async processPendingEvents(limit = 50): Promise<number> {
    const pending = await this.db.select({ id: webhookEvents.id }).from(webhookEvents)
      .where(and(isNull(webhookEvents.processedAt), lt(webhookEvents.attempts, 20)))
      .orderBy(webhookEvents.receivedAt).limit(limit);
    let ok = 0;
    for (const p of pending) {
      try { await this.processEvent(p.id); ok++; } catch (err) { this.log.warn({ id: p.id, err: String(err) }, "evento falhou; tenta de novo depois"); }
    }
    return ok;
  }

  // ------------------------------------------------------------------ rotinas do worker

  /** Checkouts pendentes: busca o QR quando a Bipa terminar de gerar, e expira os abandonados. */
  async refreshPendingCheckouts(): Promise<void> {
    const pending = await this.db.select().from(subscriptions).where(eq(subscriptions.status, "PENDING"));
    for (const s of pending) {
      try {
        if (s.bipaRecurrenceId) {
          const after = await this.syncRecurrence(s.bipaRecurrenceId);
          if (after?.status === "PENDING" && after.brcodeExpiresAt && after.brcodeExpiresAt < this.now()) await this.abandonPending(after);
        } else {
          const ps = await this.db.select().from(payments).where(and(eq(payments.subscriptionId, s.id), eq(payments.status, "PENDING")));
          for (const p of ps) await this.syncPixCharge(p.bipaId);
        }
      } catch (err) { this.log.warn({ sub: s.id, err: String(err) }, "refresh checkout"); }
    }
  }

  /** Reconciliacao diaria: rele todas as assinaturas vivas (rede de seguranca se um webhook se perder). */
  async reconcileAll(): Promise<void> {
    const live = await this.db.select().from(subscriptions).where(inArray(subscriptions.status, ["ACTIVE", "PAST_DUE"]));
    for (const s of live) {
      try {
        if (s.bipaRecurrenceId) await this.syncRecurrence(s.bipaRecurrenceId);
      } catch (err) { this.log.warn({ sub: s.id, err: String(err) }, "reconcile"); }
    }
    await this.runPixChargeCycle();
  }

  /** Modo pix_cobranca: gera a cobranca do proximo ciclo 5 dias antes e marca atrasos. */
  async runPixChargeCycle(daysBefore = CYCLE_DAYS_BEFORE): Promise<void> {
    const today = this.today();
    const subs = await this.db.select().from(subscriptions).where(and(
      eq(subscriptions.billingMode, "pix_cobranca"), inArray(subscriptions.status, ["ACTIVE", "PAST_DUE"]),
    ));
    for (const s of subs) {
      if (!s.currentPeriodEnd) continue;
      const [user] = await this.db.select().from(users).where(eq(users.id, s.userId));
      if (!user) continue;
      if (diffDays(s.currentPeriodEnd, today) <= daysBefore) {
        const existing = await this.db.select().from(payments).where(and(
          eq(payments.subscriptionId, s.id), eq(payments.periodStart, s.currentPeriodEnd),
          or(eq(payments.status, "PENDING"), eq(payments.status, "PAID")),
        ));
        if (existing.length === 0) {
          try { await this.createCycleCharge(s, user, s.currentPeriodEnd, { sendEmail: true }); }
          catch (err) { this.log.error({ sub: s.id, err: String(err) }, "falha ao gerar cobranca do ciclo"); }
        }
      }
      if (today > s.currentPeriodEnd && s.status === "ACTIVE") {
        const [after] = await this.db.update(subscriptions).set({ status: "PAST_DUE" }).where(eq(subscriptions.id, s.id)).returning();
        await this.notifyTransition(s, after!);
      }
      if (diffDays(today, s.currentPeriodEnd) > 30) {
        await this.db.update(subscriptions).set({ status: "EXPIRED" }).where(eq(subscriptions.id, s.id));
      }
    }
  }

  /** Admin: estende o acesso (cortesia, compensacao). */
  async extend(sub: Subscription, days: number) {
    const base = sub.currentPeriodEnd && sub.currentPeriodEnd > this.today() ? sub.currentPeriodEnd : this.today();
    const [u] = await this.db.update(subscriptions).set({
      currentPeriodEnd: addDays(base, days),
      status: sub.status === "PENDING" || sub.status === "EXPIRED" || sub.status === "PAST_DUE" ? "ACTIVE" : sub.status,
    }).where(eq(subscriptions.id, sub.id)).returning();
    return u!;
  }

  async getSub(id: string) {
    const [s] = await this.db.select().from(subscriptions).where(eq(subscriptions.id, id));
    return s ?? null;
  }

  async currentSubscription(userId: string) {
    const rows = await this.db.select().from(subscriptions).where(eq(subscriptions.userId, userId))
      .orderBy(desc(subscriptions.createdAt)).limit(5);
    // prioriza a que da acesso; senao a mais recente
    return rows.find((s) => ["ACTIVE", "PAST_DUE"].includes(s.status))
      ?? rows.find((s) => s.status === "CANCELED" && s.currentPeriodEnd && s.currentPeriodEnd > this.today())
      ?? rows[0] ?? null;
  }
}
