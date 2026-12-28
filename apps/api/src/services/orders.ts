import { and, desc, eq, gt, inArray, ne, or } from "drizzle-orm";
import { createHmac, timingSafeEqual } from "node:crypto";
import { BipaApiError, type BipaClient, type PixRecurrence, type PixRecurrenceCharge } from "../bipa/types.js";
import type { DB } from "../db/client.js";
import { orderRenewals, orders, users, type Order, type OrderRenewal } from "../db/schema.js";
import {
  centsToMinUnits, chargeStatusToPayment, deriveFromRecurrence, firstAutomaticDueDate, nextAutomaticDueDate,
} from "../domain/billing.js";
import { todayBrasilia } from "../domain/dates.js";
import { orderTitle, renews, type BillingMode, type OptionKind } from "../domain/products.js";
import { orderEmails, templates } from "../lib/emails.js";
import { AppError } from "../lib/errors.js";
import { uuidv7 } from "../lib/uuid.js";
import type { Notifier } from "./notifier.js";
import { listProducts } from "./products.js";

type Logger = { warn: (o: unknown, m?: string) => void; error: (o: unknown, m?: string) => void };
export type OrderInput = {
  product: string; kind: OptionKind; quantity: number; name: string; phone: string; email: string; message: string;
  /** so no mensal: a Bipa exige o CPF/CNPJ de quem autoriza o Pix Automatico. Vai para a Bipa e nao fica no pedido. */
  taxId?: string;
};
export type OrderDeps = {
  db: DB; bipa: BipaClient; notifier: Notifier; log?: Logger; now?: () => Date;
  /** assina o link de cancelamento que o cliente recebe */
  secret: string;
  billingMode: () => BillingMode;
};

export const MAX_ORDER_CENTS = 1_500_000;
const EXPIRES_IN_SECONDS = 86_400;
const LIVE = ["ACTIVE", "PAST_DUE"] as const;
const isLive = (o: Order) => o.renewalStatus === "ACTIVE" || o.renewalStatus === "PAST_DUE";

/**
 * Compra online dos atendimentos, sem conta no site.
 *  - mensal: renova sozinho pelo Pix Automatico (1o mes pago na hora, junto com a autorizacao no banco);
 *  - todo o resto, e o mensal quando a conta nao tem Pix Automatico: um Pix unico.
 */
export class OrderService {
  private readonly db: DB;
  private readonly bipa: BipaClient;
  private readonly notifier: Notifier;
  private readonly log: Logger;
  private readonly now: () => Date;

  constructor(private readonly deps: OrderDeps) {
    this.db = deps.db;
    this.bipa = deps.bipa;
    this.notifier = deps.notifier;
    this.log = deps.log ?? (console as unknown as Logger);
    this.now = deps.now ?? (() => new Date());
  }

  private today() { return todayBrasilia(this.now()); }

  // ------------------------------------------------------------------ compra

  /** `fresh` = pedido criado agora (e nao um Pix ainda aberto da mesma pessoa). */
  async create(input: OrderInput): Promise<{ order: Order; fresh: boolean }> {
    const product = (await listProducts(this.db, true)).find((p) => p.slug === input.product);
    if (!product) throw new AppError(404, "product_not_found", "Atendimento não encontrado");
    const option = product.options.find((o) => o.kind === input.kind);
    // O valor vem sempre do banco, nunca do navegador. Sem preco visivel nao ha compra online.
    if (!option?.showPrice || option.priceCents === null) {
      throw new AppError(409, "not_for_sale", "Este atendimento não está à venda pelo site. Fale com o Guilherme.");
    }
    const quantity = option.unit === "PER_PERSON" ? input.quantity : 1;
    const amountCents = option.priceCents * quantity;
    if (amountCents > MAX_ORDER_CENTS) throw new AppError(400, "amount_too_high", "Para esse número de pessoas, fale com o Guilherme.");
    const autoRenew = renews(option.kind, this.deps.billingMode());
    // O site so pede o CPF quando mostra as condicoes da renovacao: sem ele, a pessoa nao viu que renova.
    if (autoRenew && !input.taxId) throw new AppError(400, "tax_id_required", "Informe o CPF ou CNPJ de quem vai pagar. Se o campo não apareceu, atualize a página.");

    const open = await this.db.select().from(orders).where(and(
      eq(orders.status, "PENDING"), eq(orders.email, input.email), eq(orders.productId, product.id), eq(orders.kind, option.kind),
      gt(orders.expiresAt, this.now()),
    )).orderBy(desc(orders.createdAt));
    const same = open.find((o) => !autoRenew && !o.autoRenew && o.brcode && o.phone === input.phone && o.quantity === quantity && o.amountCents === amountCents);
    // A Bipa limita quantos QR Codes sem pagamento a conta gera por mes: o Pix ainda aberto serve.
    if (same) return { order: same, fresh: false };
    // Mensal refeito (ex.: CPF digitado errado): o QR antigo sai do ar, para ninguem autorizar duas renovacoes.
    for (const o of open) if (o.autoRenew && autoRenew) await this.expire(o).catch((err) => this.log.warn({ order: o.id, err: String(err) }, "encerrar QR antigo"));

    const id = uuidv7();
    // o fim do UUIDv7 e aleatorio; o comeco e a data
    const code = `AT-${id.slice(-8).toUpperCase()}`;
    const deadline = new Date(this.now().getTime() + EXPIRES_IN_SECONDS * 1000);
    const [order] = await this.db.insert(orders).values({
      id, code, productId: product.id, service: product.service, productName: product.name, kind: option.kind, unit: option.unit,
      sessions: option.sessions, quantity, amountCents, name: input.name, phone: input.phone, email: input.email,
      message: input.message, consentAt: this.now(), expiresAt: deadline, autoRenew, renewalStatus: autoRenew ? "PENDING" : null,
    }).returning();

    try {
      return { order: autoRenew ? await this.createRecurrence(order!, input.taxId!) : await this.createCharge(order!), fresh: true };
    } catch (err) {
      await this.db.update(orders).set({ status: "CANCELED", renewalStatus: autoRenew ? "EXPIRED" : null }).where(eq(orders.id, id));
      if (err instanceof BipaApiError) {
        this.log.error({ err: err.message, code: err.code }, "bipa recusou a cobranca do atendimento");
        if (err.code === "pix_recurrence_company_too_new" || err.code === "pix_recurrence_blocked") {
          throw new AppError(503, "renewal_unavailable", "O plano mensal está fora do ar no momento. Fale com o Guilherme para contratar.");
        }
        throw new AppError(502, "payment_provider_error", "Não foi possível gerar o Pix agora. Tente novamente em instantes.");
      }
      throw err;
    }
  }

  private async createCharge(o: Order): Promise<Order> {
    const charge = await this.bipa.createPixCharge({
      idempotency_key: o.id,
      amount_brl_min_units: centsToMinUnits(o.amountCents),
      expires_in_seconds: EXPIRES_IN_SECONDS,
      description: orderTitle(o).slice(0, 80),
      reference: o.code,
      contact_name: o.name.slice(0, 140),
      settle_asset: "BRL",
    });
    return this.set(o.id, { bipaId: charge.pix_charge_id, brcode: charge.brcode, expiresAt: new Date(charge.expires_at) });
  }

  private async createRecurrence(o: Order, taxId: string): Promise<Order> {
    const startsOn = firstAutomaticDueDate(this.today(), "MONTHLY");
    const rec = await this.bipa.createPixRecurrence({
      idempotency_key: o.id,
      reference: o.code,
      description: o.productName.slice(0, 35).trim(),
      amount_brl_min_units: centsToMinUnits(o.amountCents),
      interval: "MONTHLY",
      starts_on: startsOn,
      qr_code: {
        debtor_tax_id: taxId,
        debtor_name: o.name.slice(0, 140),
        immediate_amount_brl_min_units: centsToMinUnits(o.amountCents),
      },
    });
    // O QR pode chegar depois (status REQUESTED): a pagina do pedido espera por ele.
    return this.set(o.id, { bipaRecurrenceId: rec.pix_recurrence_id, brcode: rec.qr_code?.brcode ?? null, nextChargeOn: startsOn });
  }

  private async set(id: string, values: Partial<typeof orders.$inferInsert>): Promise<Order> {
    const [o] = await this.db.update(orders).set(values).where(eq(orders.id, id)).returning();
    return o!;
  }

  async get(id: string): Promise<Order | null> {
    const [o] = await this.db.select().from(orders).where(eq(orders.id, id));
    return o ?? null;
  }

  async renewals(orderId: string): Promise<OrderRenewal[]> {
    return this.db.select().from(orderRenewals).where(eq(orderRenewals.orderId, orderId)).orderBy(desc(orderRenewals.dueOn));
  }

  // ------------------------------------------------------------------ sincronizacao com a Bipa

  /** Rele o pedido na Bipa (fonte da verdade), seja Pix unico ou renovacao. */
  async refresh(o: Order): Promise<void> {
    if (o.bipaRecurrenceId) await this.syncRenewal(o.bipaRecurrenceId);
    else if (o.bipaId) await this.sync(o.bipaId);
  }

  /** Pix unico. Devolve false se a cobranca nao e de um atendimento (pode ser de uma assinatura). */
  async sync(bipaId: string): Promise<boolean> {
    const [o] = await this.db.select().from(orders).where(eq(orders.bipaId, bipaId));
    if (!o) return false;
    if (o.status === "PAID") return true;
    const c = await this.bipa.getPixCharge(bipaId);
    if (c.paid) await this.markPaid(o, new Date(c.paid.paid_at), { endToEndId: c.paid.end_to_end_id });
    else {
      const status = c.canceled ? "CANCELED" : new Date(c.expires_at) < this.now() ? "EXPIRED" : "PENDING";
      if (status !== o.status) await this.db.update(orders).set({ status }).where(and(eq(orders.id, o.id), ne(orders.status, "PAID")));
    }
    return true;
  }

  /** Mensal. Devolve false se a recorrencia nao e de um atendimento. Pode rodar quantas vezes for: cada aviso sai uma vez. */
  async syncRenewal(bipaRecurrenceId: string): Promise<boolean> {
    const [o] = await this.db.select().from(orders).where(eq(orders.bipaRecurrenceId, bipaRecurrenceId));
    if (!o) return false;
    const { pix_recurrence: rec, charges } = await this.bipa.getPixRecurrence(bipaRecurrenceId);
    const waiting = rec.status === "REQUESTED" || rec.status === "AWAITING_PAYER";
    if (waiting && !rec.qr_code?.immediate_pix_credited_at && o.expiresAt && o.expiresAt < this.now()) {
      // A Bipa deixaria este QR aberto por semanas, com a 2a cobranca marcada para um mes depois do pedido:
      // quem pagasse tarde seria cobrado de novo em poucos dias.
      return this.applyRecurrence(o, await this.bipa.cancelPixRecurrence(bipaRecurrenceId), []);
    }
    return this.applyRecurrence(o, rec, charges);
  }

  private async applyRecurrence(o: Order, rec: PixRecurrence, charges: PixRecurrenceCharge[]): Promise<true> {
    const derived = deriveFromRecurrence({ rec, charges, interval: "MONTHLY", previousPeriodEnd: o.paidUntil, today: this.today() });
    const paidAt = rec.activated_at ?? rec.qr_code?.immediate_pix_credited_at;
    // O cancelamento e definitivo: uma leitura atrasada da Bipa nao reativa o contrato.
    const renewalStatus = o.renewalStatus === "CANCELED" ? "CANCELED" as const : derived.status;
    const neverActive = renewalStatus === "EXPIRED" && !rec.activated_at;
    const refunded = neverActive && Boolean(rec.qr_code?.immediate_pix_returned_at);
    const paid = Boolean(rec.activated_at) || (neverActive && Boolean(paidAt) && !refunded);
    // Pagou, mas a autorizacao nao saiu: o mes pago vale, so nao renova.
    const paidUntil = paid && neverActive ? rec.starts_on : derived.currentPeriodEnd;

    const values = {
      paidUntil,
      nextChargeOn: ["PENDING", "ACTIVE", "PAST_DUE"].includes(renewalStatus) ? nextAutomaticDueDate(rec.starts_on, charges, "MONTHLY") : null,
      brcode: rec.qr_code?.brcode ?? o.brcode,
    };
    await this.db.update(orders).set(values).where(eq(orders.id, o.id));

    // Cada mudanca so e avisada por quem a gravou: webhook, polling e worker podem chegar juntos.
    const [moved] = await this.db.update(orders).set({
      renewalStatus,
      ...(renewalStatus === "CANCELED" ? {
        canceledAt: o.canceledAt ?? new Date(rec.cancelled?.cancelled_at ?? rec.cancel_requested_at ?? this.now()),
        canceledBy: o.canceledBy ?? (rec.cancelled?.by === "PAYER" ? "PAYER_BANK" as const : "BUSINESS" as const),
      } : {}),
    }).where(and(eq(orders.id, o.id), ne(orders.renewalStatus, renewalStatus))).returning();

    if (paid) await this.markPaid(o, new Date(paidAt!), {});
    else if (neverActive) {
      await this.db.update(orders).set({ status: refunded ? "CANCELED" : "EXPIRED" })
        .where(and(eq(orders.id, o.id), refunded ? undefined : ne(orders.status, "PAID")));
    }
    for (const c of charges) await this.saveRenewal(o.id, rec, c);
    if (moved?.renewalStatus === "CANCELED") {
      await this.notify(moved, "monthlyCanceled");
    }
    return true;
  }

  private async saveRenewal(orderId: string, rec: PixRecurrence, c: PixRecurrenceCharge) {
    const status = chargeStatusToPayment(c.status);
    await this.db.insert(orderRenewals).values({
      orderId, bipaId: c.pix_recurrence_charge_id, amountCents: Number(c.amount.min_units), dueOn: c.due_on,
    }).onConflictDoNothing();
    const [changed] = await this.db.update(orderRenewals).set({
      status, paidAt: c.settled_at ? new Date(c.settled_at) : null, endToEndId: c.end_to_end_id ?? null,
    }).where(and(eq(orderRenewals.bipaId, c.pix_recurrence_charge_id), ne(orderRenewals.status, status))).returning();
    if (!changed) return;
    // Com o contrato encerrado, a cobranca que caiu junto nao e uma falta de pagamento.
    const unpaid = ["FAILED", "EXPIRED", "CANCELED"].includes(status) && rec.status === "ACTIVE" && !rec.cancel_requested_at;
    if (status === "PAID" || unpaid) await this.notify((await this.get(orderId))!, unpaid ? "monthlyFailed" : "monthlyRenewed");
  }

  // ------------------------------------------------------------------ avisos

  private mailData(o: Order) {
    return { ...o, title: orderTitle(o), renewing: isLive(o), manageUrl: this.manageUrl(o) };
  }

  private async markPaid(o: Order, paidAt: Date, extra: { endToEndId?: string }) {
    // So quem muda o status para PAID avisa.
    const [paid] = await this.db.update(orders).set({ status: "PAID", paidAt, ...extra })
      .where(and(eq(orders.id, o.id), ne(orders.status, "PAID"))).returning();
    if (paid) await this.notify(paid, "orderPaid");
  }

  /** Cada aviso vai para o cliente e para o Guilherme, com textos diferentes. */
  private async notify(o: Order, event: keyof typeof orderEmails) {
    const [forClient, forAdmin] = orderEmails[event];
    const data = this.mailData(o), url = this.notifier.appUrl;
    const admins = await this.db.select({ email: users.email }).from(users).where(eq(users.role, "ADMIN"));
    await Promise.all([
      ...(o.email ? [this.notifier.direct(o.email, forClient(url, data))] : []),
      ...admins.map((a) => this.notifier.direct(a.email, forAdmin(url, data))),
    ]);
  }

  // ------------------------------------------------------------------ link do cliente e cancelamento

  private signature(id: string) {
    return createHmac("sha256", this.deps.secret).update(`contrato:${id}`).digest("base64url");
  }
  manageToken(o: Pick<Order, "id">) { return `${o.id}.${this.signature(o.id)}`; }
  /** O codigo vai depois do #: o navegador nao manda essa parte para o servidor, entao ela nao fica em logs. */
  manageUrl(o: Pick<Order, "id">) { return `${this.notifier.appUrl}/contrato#${this.manageToken(o)}`; }

  async byToken(token: string): Promise<Order> {
    const [id = "", sig = ""] = token.split(".");
    const a = Buffer.from(sig), b = Buffer.from(this.signature(id));
    const o = a.length === b.length && timingSafeEqual(a, b) ? await this.get(id) : null;
    if (!o?.autoRenew) throw new AppError(404, "invalid_link", "Este link não vale mais. Peça um novo com o e-mail da compra.");
    return o;
  }

  /** Manda por e-mail os links dos contratos vivos. Quem chama nunca fica sabendo se o e-mail existe. */
  async sendManageLinks(email: string): Promise<void> {
    const list = await this.db.select().from(orders).where(and(eq(orders.email, email), inArray(orders.renewalStatus, [...LIVE])));
    if (!list.length) return;
    await this.notifier.direct(email, templates.manageLinks(this.notifier.appUrl, list.map((o) => this.mailData(o))));
  }

  async cancelRenewal(o: Order, by: "CLIENT" | "ADMIN"): Promise<Order> {
    if (!o.bipaRecurrenceId || !isLive(o)) return o;
    // Grava quem pediu antes de chamar a Bipa: o webhook do cancelamento pode chegar primeiro.
    const marked = await this.set(o.id, { canceledBy: by });
    let rec: PixRecurrence;
    try {
      rec = await this.bipa.cancelPixRecurrence(o.bipaRecurrenceId);
    } catch (err) {
      this.log.error({ order: o.id, err: String(err) }, "cancelar renovacao");
      await this.db.update(orders).set({ canceledBy: null }).where(and(eq(orders.id, o.id), ne(orders.renewalStatus, "CANCELED")));
      // Pode ter falhado porque a pessoa ja tinha cancelado no banco.
      await this.refresh(o).catch(() => undefined);
      const current = (await this.get(o.id))!;
      if (!isLive(current)) return current;
      throw new AppError(502, "cancel_failed", "Não deu para cancelar agora. Tente de novo em alguns minutos ou cancele o Pix Automático no app do seu banco.");
    }
    await this.applyRecurrence(marked, rec.cancel_requested_at || rec.status !== "ACTIVE" ? rec : { ...rec, cancel_requested_at: this.now().toISOString() }, []);
    return (await this.get(o.id))!;
  }

  private async expire(o: Order): Promise<void> {
    if (!o.bipaRecurrenceId) return;
    // Pode ter sido pago agora ha pouco: nesse caso o contrato vale e nao se mexe nele.
    await this.syncRenewal(o.bipaRecurrenceId);
    if ((await this.get(o.id))!.status !== "PENDING") return;
    await this.applyRecurrence(o, await this.bipa.cancelPixRecurrence(o.bipaRecurrenceId), []);
  }

  // ------------------------------------------------------------------ worker e LGPD

  private async refreshAll(list: Order[]) {
    for (const o of list) {
      try { await this.refresh(o); } catch (err) { this.log.warn({ order: o.id, err: String(err) }, "refresh pedido"); }
    }
  }

  /** Confere os Pix abertos (rede de seguranca do webhook) e encerra os abandonados. */
  async refreshPending(): Promise<void> {
    await this.refreshAll(await this.db.select().from(orders).where(eq(orders.status, "PENDING")));
  }

  /** Rele os mensais vivos e os que foram pagos sem autorizacao no ultimo mes (podem ter sido devolvidos). */
  async reconcile(): Promise<void> {
    const recent = new Date(this.now().getTime() - 30 * 864e5);
    await this.refreshAll(await this.db.select().from(orders).where(and(eq(orders.autoRenew, true), or(
      inArray(orders.renewalStatus, [...LIVE]),
      and(eq(orders.renewalStatus, "EXPIRED"), eq(orders.status, "PAID"), gt(orders.paidAt, recent)),
    ))));
  }

  /** LGPD: pedido nao pago some; pedido pago fica sem os dados da pessoa (o registro do pagamento e obrigacao fiscal). */
  async remove(o: Order): Promise<void> {
    if (isLive(o)) throw new AppError(409, "renewal_active", "Este contrato ainda renova todo mês. Cancele a renovação antes de apagar os dados.");
    if (o.status === "PAID") {
      await this.set(o.id, { name: "Dados removidos", phone: "", email: "", message: "", note: "" });
      return;
    }
    if (o.status === "PENDING" && (o.bipaId || o.bipaRecurrenceId)) {
      // Sem cancelar o Pix, alguem ainda poderia pagar um pedido que ja nao existe.
      try {
        if (o.bipaRecurrenceId) await this.bipa.cancelPixRecurrence(o.bipaRecurrenceId);
        else await this.bipa.cancelPixCharge(o.bipaId!);
      } catch (err) {
        this.log.warn({ order: o.id, err: String(err) }, "cancelar pix do pedido");
        await this.refresh(o).catch(() => undefined);
        throw new AppError(409, "cannot_cancel", "Não deu para cancelar o Pix deste pedido. Atualize a página e tente de novo.");
      }
    }
    await this.db.delete(orders).where(eq(orders.id, o.id));
  }
}
