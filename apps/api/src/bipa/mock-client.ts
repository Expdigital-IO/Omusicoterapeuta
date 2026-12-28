import { randomUUID } from "node:crypto";
import { addMonths } from "../domain/dates.js";
import type {
  BipaClient, BipaEvent, CreatePixChargeInput, CreatePixRecurrenceInput, PixCharge, PixRecurrence, PixRecurrenceCharge,
} from "./types.js";

/**
 * Bipa em memoria para desenvolvimento e testes. A Business API da Bipa nao tem sandbox:
 * toda chave e de producao. Com BIPA_MODE=mock o checkout inteiro funciona sem dinheiro real,
 * e o admin pode simular "aluno autorizou", "cobranca paga" etc. em /admin.
 */
export class MockBipaClient implements BipaClient {
  recurrences = new Map<string, { rec: PixRecurrence; charges: PixRecurrenceCharge[] }>();
  charges = new Map<string, PixCharge>();
  events: BipaEvent[] = [];
  /** chamado a cada evento gerado (o app injeta para processar como se fosse webhook) */
  onEvent?: (e: BipaEvent) => void | Promise<void>;

  constructor(private readonly clock: () => Date = () => new Date()) {}

  private async emit(type: string, data: Record<string, unknown>) {
    const e: BipaEvent = { id: randomUUID(), type, created_at: this.clock().toISOString(), data };
    this.events.push(e);
    await this.onEvent?.(e);
  }

  async createPixRecurrence(input: CreatePixRecurrenceInput) {
    const id = randomUUID();
    const rec: PixRecurrence = {
      pix_recurrence_id: id,
      reference: input.reference,
      description: input.description,
      amount: { min_units: input.amount_brl_min_units, decimal_scale: 2 },
      interval: input.interval,
      starts_on: input.starts_on,
      status: "AWAITING_PAYER",
      journey: input.qr_code.immediate_amount_brl_min_units ? "QR_CODE_AND_PAYMENT" : "QR_CODE",
      created_at: this.clock().toISOString(),
      qr_code: {
        debtor_tax_id: "***",
        debtor_name: input.qr_code.debtor_name,
        brcode: fakeBrcode(id),
        expires_at: new Date(this.clock().getTime() + 7 * 864e5).toISOString(),
        immediate_amount: input.qr_code.immediate_amount_brl_min_units
          ? { min_units: input.qr_code.immediate_amount_brl_min_units, decimal_scale: 2 }
          : undefined,
      },
    };
    this.recurrences.set(id, { rec, charges: [] });
    return structuredClone(rec);
  }

  async getPixRecurrence(id: string) {
    const r = this.recurrences.get(id);
    if (!r) throw new Error(`mock: recorrencia ${id} nao existe`);
    return structuredClone({ pix_recurrence: r.rec, charges: [...r.charges].reverse() });
  }

  async cancelPixRecurrence(id: string) {
    const r = this.recurrences.get(id);
    if (!r) throw new Error(`mock: recorrencia ${id} nao existe`);
    if (!["REFUSED", "FAILED", "EXPIRED", "CANCELLED"].includes(r.rec.status)) {
      r.rec.status = "CANCELLED";
      r.rec.cancel_requested_at = this.clock().toISOString();
      r.rec.cancelled = { by: "BUSINESS", at: this.clock().toISOString() };
      await this.emit("PIX_RECURRENCE_CANCELLED", { pix_recurrence_id: id });
    }
    return structuredClone(r.rec);
  }

  async createPixCharge(input: CreatePixChargeInput) {
    const id = randomUUID();
    const c: PixCharge = {
      pix_charge_id: id,
      reference: input.reference,
      description: input.description,
      amount: { min_units: input.amount_brl_min_units, decimal_scale: 2 },
      created_at: this.clock().toISOString(),
      expires_at: new Date(this.clock().getTime() + (input.expires_in_seconds ?? 86400) * 1000).toISOString(),
      brcode: fakeBrcode(id),
    };
    this.charges.set(id, c);
    return structuredClone(c);
  }
  async getPixCharge(id: string) {
    const c = this.charges.get(id);
    if (!c) throw new Error(`mock: cobranca ${id} nao existe`);
    return structuredClone(c);
  }
  async sendPixCharge() {}
  async cancelPixCharge(id: string) {
    const c = this.charges.get(id);
    if (!c) throw new Error(`mock: cobranca ${id} nao existe`);
    c.canceled = { canceled_at: this.clock().toISOString() };
    return structuredClone(c);
  }
  async listEvents(createdAfter: string) {
    return { events: this.events.filter((e) => e.created_at > createdAfter), next_cursor: null };
  }
  async createWebhookEndpoint() {
    return { webhook_endpoint_id: randomUUID(), secret: "bipa_whsec_mock" };
  }
  async sendTestEvent() {
    return { event_id: randomUUID() };
  }

  // ---------- Simuladores (usados pelo admin em modo mock e pelos testes) ----------

  /** O aluno leu o QR no banco, autorizou e pagou o primeiro Pix. */
  async simulateAuthorize(id: string) {
    const r = this.mustGet(id);
    r.rec.status = "ACTIVE";
    r.rec.activated_at = this.clock().toISOString();
    await this.emit("PIX_RECURRENCE_ACTIVE", {
      pix_recurrence_id: id,
      ...(r.rec.qr_code?.immediate_amount ? { amount: { asset: "BRL", ...r.rec.qr_code.immediate_amount } } : {}),
    });
  }
  async simulateRefuse(id: string) {
    this.mustGet(id).rec.status = "REFUSED";
    await this.emit("PIX_RECURRENCE_REFUSED", { pix_recurrence_id: id });
  }
  /** Gera a proxima cobranca do ciclo e a liquida (SETTLED) ou falha (FAILED). */
  async simulateCharge(id: string, outcome: "SETTLED" | "FAILED" | "DENIED" | "MISSED", dueOn?: string) {
    const r = this.mustGet(id);
    const due = dueOn ?? nextDue(r.rec.starts_on, r.rec.interval, r.charges.length);
    const ch: PixRecurrenceCharge = {
      pix_recurrence_charge_id: randomUUID(),
      amount: r.rec.amount,
      due_on: due,
      status: outcome,
      ...(outcome === "SETTLED" ? { settled_at: this.clock().toISOString(), end_to_end_id: `E${Date.now()}` } : {}),
    };
    r.charges.push(ch);
    await this.emit(`PIX_RECURRENCE_CHARGE_${outcome}`, {
      pix_recurrence_id: id,
      pix_recurrence_charge_id: ch.pix_recurrence_charge_id,
      ...(outcome === "SETTLED" ? { amount: { asset: "BRL", ...r.rec.amount } } : {}),
    });
    return ch;
  }
  async simulatePayerCancel(id: string) {
    const r = this.mustGet(id);
    r.rec.status = "CANCELLED";
    r.rec.cancelled = { by: "PAYER", at: this.clock().toISOString() };
    await this.emit("PIX_RECURRENCE_CANCELLED", { pix_recurrence_id: id });
  }
  async simulatePixChargePaid(id: string) {
    const c = this.charges.get(id);
    if (!c) throw new Error(`mock: cobranca ${id} nao existe`);
    c.payment_id = randomUUID();
    c.paid = { paid_at: this.clock().toISOString(), end_to_end_id: `E${Date.now()}` };
    await this.emit("PIX_CHARGE_PAID", { pix_charge_id: id, payment_id: c.payment_id, amount: { asset: "BRL", ...c.amount } });
  }

  private mustGet(id: string) {
    const r = this.recurrences.get(id);
    if (!r) throw new Error(`mock: recorrencia ${id} nao existe`);
    return r;
  }
}

function fakeBrcode(id: string) {
  return `00020101021226900014br.gov.bcb.pix2568mock.omusicoterapeuta/${id.slice(0, 8)}5204000053039865802BR5925O MUSICO TERAPEUTA MOCK6009SAO PAULO62070503***6304MOCK`;
}

function nextDue(startsOn: string, interval: string, n: number) {
  const months = interval === "ANNUAL" ? 12 : interval === "QUARTERLY" ? 3 : interval === "SEMIANNUAL" ? 6 : 1;
  return addMonths(startsOn, months * n);
}
