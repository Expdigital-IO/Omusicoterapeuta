import type { OptionKind } from "./products";

export type Finance = {
  today: string; mrrCents: number; arrCents: number; activeCount: number; currentMonthCents: number; previousMonthCents: number;
  growthPercent: number | null; averageTicketCents: number; forecast30Cents: number; forecast90Cents: number;
  pastDue: { count: number; mrrAtRiskCents: number }; thisMonth: { newSubscriptions: number; cancellations: number };
  checkoutConversionPercent: number | null;
  byPlan: { plan: string; interval: string; count: number; mrrCents: number }[];
  orders: { monthCents: number; monthCount: number };
  series: { month: string; totalCents: number; count: number }[];
};
export type PaymentRow = {
  id: string; kind: string; status: string; amountCents: number; dueOn: string | null; paidAt: string | null; createdAt: string;
  periodStart: string | null; periodEnd: string | null; endToEndId: string | null; bipaId: string;
  student: { id: string | null; name: string; email: string }; plan: string;
};
export type Dash = { newLeads: number; ordersToSchedule: number; monthlyActive: number; monthlyPastDue: number; active: number; pastDue: number; pending: number; canceled: number; mrrCents: number; revenueLast30dCents: number; unprocessedEvents: number; bipaMode: string; billingMode: string };
export type BipaView = {
  mode: "mock" | "live"; activeMode: "mock" | "live"; billingMode: "pix_automatico" | "pix_cobranca"; accountId: string;
  apiKeyMasked: string | null; apiKeySource: "admin" | "env" | "none";
  webhook: { url: string; configured: boolean; source: string; endpointId: string | null };
  lastTest: { ok: boolean; at: string; message: string } | null; docs: string; requiredPermissions: string[];
};
export type OrderRow = {
  id: string; code: string; service: string; productName: string; kind: OptionKind; sessions: number | null; quantity: number; amountCents: number;
  name: string; phone: string; email: string; message: string; status: string; paidAt: string | null; scheduledAt: string | null; note: string; createdAt: string;
  /** contrato mensal: renova sozinho pelo Pix Automatico */
  autoRenew?: boolean; renewalStatus?: string | null; nextChargeOn?: string | null; paidUntil?: string | null; canceledAt?: string | null; canceledBy?: string | null;
  manageUrl?: string | null; renewals?: { id: string; status: string; amountCents: number; dueOn: string; paidAt: string | null }[];
};
export type LeadStatus = "NEW" | "IN_PROGRESS" | "WON" | "LOST";
export type Lead = { id: string; name: string; phone: string; email: string | null; service: string; product: string | null; message: string; status: LeadStatus; note: string; createdAt: string };
