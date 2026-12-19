export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  const res = await fetch(`/api${path}`, {
    ...rest,
    credentials: "include",
    headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...rest.headers },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? "error", data?.error?.message ?? "Algo deu errado");
  return data as T;
}

export const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const fmtDate = (d?: string | null) => (d ? new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString("pt-BR") : "-");
export const INTERVAL: Record<string, { label: string; per: string }> = {
  MONTHLY: { label: "Mensal", per: "/mês" },
  QUARTERLY: { label: "Trimestral", per: "/trimestre" },
  ANNUAL: { label: "Anual", per: "/ano" },
};

export type Plan = {
  slug: string; name: string; description: string; interval: string; priceCents: number; features: string[];
  highlighted: boolean; monthlyEquivalentCents: number; savingsPercent: number;
};
export type User = { id: string; name: string; email: string; phone?: string | null; role: "STUDENT" | "ADMIN" };
export type SubView = {
  subscription: null | {
    id: string; status: "PENDING" | "ACTIVE" | "PAST_DUE" | "CANCELED" | "EXPIRED"; billingMode: string; interval: string;
    priceCents: number; plan: { slug: string; name: string } | null; startsOn: string | null; currentPeriodEnd: string | null;
    canceledAt: string | null; checkout: { brcode: string | null; expiresAt: string | null } | null;
  };
  access: boolean;
  payments: { id: string; kind: string; status: string; amountCents: number; dueOn: string | null; paidAt: string | null; brcode: string | null; expiresAt: string | null }[];
};
