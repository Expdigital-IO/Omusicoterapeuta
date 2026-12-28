// Tipos da Bipa Business API v1 que esta plataforma usa.
// Referencia: https://docs.bipa.tech/business-api/overview

export type Money = { min_units: string; decimal_scale: number; asset?: string };
export type BipaInterval = "WEEKLY" | "MONTHLY" | "QUARTERLY" | "SEMIANNUAL" | "ANNUAL";

export type PixRecurrenceStatus =
  | "REQUESTED" | "AWAITING_PAYER" | "ACTIVE" | "REFUSED" | "FAILED" | "EXPIRED" | "CANCELLED";

export type PixRecurrenceChargeStatus =
  | "PENDING" | "SENT" | "SCHEDULED" | "SETTLED" | "DENIED" | "FAILED" | "CANCELLED" | "EXPIRED" | "MISSED";

export interface PixRecurrence {
  pix_recurrence_id: string;
  reference: string;
  description?: string;
  amount: Money;
  interval: BipaInterval;
  starts_on: string;
  ends_on?: string;
  status: PixRecurrenceStatus;
  journey?: "PUSH" | "QR_CODE" | "QR_CODE_AND_PAYMENT";
  activated_at?: string;
  cancel_requested_at?: string;
  cancelled?: { by: "BUSINESS" | "PAYER" | string; cancelled_at?: string };
  created_at?: string;
  qr_code?: {
    debtor_tax_id: string;
    debtor_name: string;
    brcode?: string;
    expires_at?: string;
    immediate_amount?: Money;
    /** 1o Pix creditado. Com a recorrencia encerrada sem `activated_at`, a pessoa pagou sem autorizar a renovacao. */
    immediate_pix_credited_at?: string;
    immediate_pix_returned_at?: string;
  };
}

export interface PixRecurrenceCharge {
  pix_recurrence_charge_id: string;
  amount: Money;
  due_on: string;
  status: PixRecurrenceChargeStatus;
  settled_at?: string;
  end_to_end_id?: string;
}

export interface CreatePixRecurrenceInput {
  idempotency_key: string;
  reference: string;
  description?: string;
  amount_brl_min_units: string;
  interval: BipaInterval;
  starts_on: string;
  ends_on?: string;
  qr_code: { debtor_tax_id: string; debtor_name: string; immediate_amount_brl_min_units?: string };
}

export interface PixCharge {
  pix_charge_id: string;
  reference?: string;
  description?: string;
  amount: Money;
  created_at: string;
  expires_at: string;
  brcode: string;
  payment_id?: string;
  paid?: { paid_at: string; end_to_end_id: string };
  canceled?: { canceled_at: string };
}

export interface CreatePixChargeInput {
  idempotency_key: string;
  amount_brl_min_units: string;
  expires_in_seconds?: number;
  description?: string;
  reference?: string;
  payer?: { name: string; tax_id: string };
  contact_name?: string;
  settle_asset?: "BRL";
}

export interface BipaEvent {
  id: string;
  type: string;
  created_at: string;
  business_account_id?: string;
  data: Record<string, unknown>;
}

export interface BipaClient {
  createPixRecurrence(input: CreatePixRecurrenceInput): Promise<PixRecurrence>;
  getPixRecurrence(id: string): Promise<{ pix_recurrence: PixRecurrence; charges: PixRecurrenceCharge[] }>;
  cancelPixRecurrence(id: string): Promise<PixRecurrence>;
  createPixCharge(input: CreatePixChargeInput): Promise<PixCharge>;
  getPixCharge(id: string): Promise<PixCharge>;
  sendPixCharge(id: string, to: { email?: string; sms_phone?: string }, idempotencyKey: string): Promise<void>;
  cancelPixCharge(id: string): Promise<PixCharge>;
  listEvents(createdAfter: string, cursor?: string): Promise<{ events: BipaEvent[]; next_cursor?: string | null }>;
  createWebhookEndpoint(url: string, idempotencyKey: string): Promise<{ webhook_endpoint_id: string; secret: string }>;
  sendTestEvent(webhookEndpointId: string, idempotencyKey: string): Promise<{ event_id: string }>;
}

export class BipaApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly param?: string,
  ) {
    super(`Bipa ${status} ${code}: ${message}`);
  }
}
