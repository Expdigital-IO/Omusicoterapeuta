export type Finance = {
  today: string; mrrCents: number; arrCents: number; activeCount: number; currentMonthCents: number; previousMonthCents: number;
  growthPercent: number | null; averageTicketCents: number; forecast30Cents: number; forecast90Cents: number;
  pastDue: { count: number; mrrAtRiskCents: number }; thisMonth: { newSubscriptions: number; cancellations: number };
  checkoutConversionPercent: number | null;
  byPlan: { plan: string; interval: string; count: number; mrrCents: number }[];
  series: { month: string; totalCents: number; count: number }[];
};
export type PaymentRow = {
  id: string; kind: string; status: string; amountCents: number; dueOn: string | null; paidAt: string | null; createdAt: string;
  periodStart: string | null; periodEnd: string | null; endToEndId: string | null; bipaId: string;
  student: { id: string; name: string; email: string }; plan: string;
};
export type Dash = { newLeads: number; active: number; pastDue: number; pending: number; canceled: number; mrrCents: number; revenueLast30dCents: number; unprocessedEvents: number; bipaMode: string; billingMode: string };
export type BipaView = {
  mode: "mock" | "live"; activeMode: "mock" | "live"; billingMode: "pix_automatico" | "pix_cobranca"; accountId: string;
  apiKeyMasked: string | null; apiKeySource: "admin" | "env" | "none";
  webhook: { url: string; configured: boolean; source: string; endpointId: string | null };
  lastTest: { ok: boolean; at: string; message: string } | null; docs: string; requiredPermissions: string[];
};
export type LeadStatus = "NEW" | "IN_PROGRESS" | "WON" | "LOST";
export type Lead = { id: string; name: string; phone: string; email: string | null; service: string; product: string | null; message: string; status: LeadStatus; note: string; createdAt: string };
