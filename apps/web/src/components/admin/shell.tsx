"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { api, ApiError, type User } from "@/lib/api";
import { LESSONS } from "@/lib/features";

const NAV: { href: string; label: string; icon: string; lessons?: boolean }[] = [
  { href: "/admin", label: "Visão geral", icon: "M3 12h4l3-8 4 16 3-8h4" },
  { href: "/admin/financeiro", label: "Financeiro", icon: "M4 19V5m0 14h16M8 15v-4m4 4V8m4 7v-6" },
  { href: "/admin/alunos", lessons: true, label: "Alunos", icon: "M16 19v-1a4 4 0 0 0-8 0v1m4-8a3 3 0 1 0 0-6 3 3 0 0 0 0 6" },
  { href: "/admin/pedidos", label: "Pedidos", icon: "M6 8h12l-1 12H7zM9 8V7a3 3 0 0 1 6 0v1" },
  { href: "/admin/contatos", label: "Contatos", icon: "M4 5.5h16v10H11l-4.5 4v-4H4z" },
  { href: "/admin/produtos", label: "Produtos", icon: "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8" },
  { href: "/admin/planos", lessons: true, label: "Planos das aulas", icon: "M4 7h16M4 12h16M4 17h10" },
  { href: "/admin/aulas", lessons: true, label: "Aulas", icon: "M5 4v16l14-8z" },
  { href: "/admin/integracoes", label: "Integrações · Bipa", icon: "M9 7H7a5 5 0 0 0 0 10h2m6-10h2a5 5 0 0 1 0 10h-2M8 12h8" },
  { href: "/admin/eventos", label: "Eventos", icon: "M12 8v4l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18" },
].filter((n) => LESSONS || !n.lessons);

const AdminCtx = createContext<User | null>(null);
export const useAdmin = () => useContext(AdminCtx);

export function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    api<{ user: User }>("/auth/me")
      .then((r) => (r.user.role === "ADMIN" ? setUser(r.user) : router.replace("/")))
      .catch((e) => { if (e instanceof ApiError) router.replace("/entrar?next=/admin"); });
  }, [router]);
  if (!user) return <p className="py-16 animate-pulse text-ink/60">Carregando painel...</p>;

  return (
    <AdminCtx.Provider value={user}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 py-8 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="min-w-0 lg:sticky lg:top-6 lg:self-start">
          <p className="mb-4 hidden text-xs uppercase tracking-widest text-ink/40 lg:block">Painel de controle</p>
          <nav className="-mx-5 flex gap-1 overflow-x-auto px-5 pb-2 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
            {NAV.map((n) => {
              const active = n.href === "/admin" ? path === "/admin" : path.startsWith(n.href);
              return (
                <Link key={n.href} href={n.href}
                  className={`flex min-h-11 flex-none items-center gap-3 rounded-xl px-3 text-sm transition ${active ? "bg-surface text-ink ring-1 ring-ink/10" : "text-ink/60 hover:bg-surface/60 hover:text-ink"}`}>
                  <svg viewBox="0 0 24 24" className={`h-4 w-4 flex-none ${active ? "text-sage" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={n.icon} /></svg>
                  {n.label}
                </Link>
              );
            })}
          </nav>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </AdminCtx.Provider>
  );
}

export function PageTitle({ title, sub, actions }: { title: string; sub?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="font-display text-4xl">{title}</h1>{sub && <p className="mt-1 text-ink/55">{sub}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "good" | "bad" }) {
  return (
    <div className="card !p-5">
      <p className="text-xs text-ink/50">{label}</p>
      <p className="mt-1 font-display text-3xl">{value}</p>
      {hint && <p className={`mt-1 text-xs ${tone === "good" ? "text-sage" : tone === "bad" ? "text-clay" : "text-ink/45"}`}>{hint}</p>}
    </div>
  );
}

export const SUB_STATUS: Record<string, { label: string; cls: string }> = {
  ACTIVE: { label: "Ativa", cls: "bg-emerald-500/15 text-emerald-300" },
  PAST_DUE: { label: "Inadimplente", cls: "bg-amber-500/15 text-amber-300" },
  PENDING: { label: "Aguardando Pix", cls: "bg-sky-500/15 text-sky-300" },
  CANCELED: { label: "Cancelada", cls: "bg-ink/10 text-ink/60" },
  EXPIRED: { label: "Encerrada", cls: "bg-ink/10 text-ink/50" },
};
export const PAY_STATUS: Record<string, { label: string; cls: string }> = {
  PAID: { label: "Pago", cls: "bg-emerald-500/15 text-emerald-300" },
  PENDING: { label: "Aguardando", cls: "bg-sky-500/15 text-sky-300" },
  SCHEDULED: { label: "Agendado", cls: "bg-sky-500/15 text-sky-300" },
  FAILED: { label: "Falhou", cls: "bg-red-500/15 text-red-300" },
  CANCELED: { label: "Cancelado", cls: "bg-ink/10 text-ink/60" },
  EXPIRED: { label: "Expirado", cls: "bg-ink/10 text-ink/60" },
};
export const PAY_KIND: Record<string, string> = { FIRST_PIX: "1º pagamento", RECURRENCE_CHARGE: "Renovação automática", PIX_CHARGE: "Cobrança Pix", ORDER: "Atendimento", ORDER_RENEWAL: "Renovação de atendimento" };

export const ORDER_STATUS: typeof PAY_STATUS = {
  TO_SCHEDULE: { label: "A agendar", cls: "bg-amber-500/15 text-amber-300" },
  SCHEDULED: { label: "Agendado", cls: "bg-emerald-500/15 text-emerald-300" },
  PENDING: { label: "Aguardando Pix", cls: "bg-sky-500/15 text-sky-300" },
  CANCELED: { label: "Cancelado", cls: "bg-ink/10 text-ink/60" },
  EXPIRED: { label: "Pix vencido", cls: "bg-ink/10 text-ink/60" },
};
/** Renovacao do atendimento mensal */
export const RENEWAL_STATUS: typeof PAY_STATUS = {
  ACTIVE: { label: "Renova todo mês", cls: "bg-sage/15 text-sage" },
  PAST_DUE: { label: "Renovação não paga", cls: "bg-red-500/15 text-red-300" },
  CANCELED: { label: "Renovação cancelada", cls: "bg-ink/10 text-ink/60" },
  EXPIRED: { label: "Pago sem renovação", cls: "bg-amber-500/15 text-amber-300" },
};
/** Pedido pago ainda precisa de dia e horario: no painel isso vale mais que "pago". */
export const orderStatus = (o: { status: string; scheduledAt: string | null }) => (o.status === "PAID" ? (o.scheduledAt ? "SCHEDULED" : "TO_SCHEDULE") : o.status);

export const LEAD_STATUS: Record<string, { label: string; cls: string }> = {
  NEW: { label: "Novo", cls: "bg-sky-500/15 text-sky-300" },
  IN_PROGRESS: { label: "Em conversa", cls: "bg-amber-500/15 text-amber-300" },
  WON: { label: "Fechado", cls: "bg-emerald-500/15 text-emerald-300" },
  LOST: { label: "Não seguiu", cls: "bg-ink/10 text-ink/60" },
};

export function Badge({ map, value }: { map: Record<string, { label: string; cls: string }>; value: string }) {
  const m = map[value];
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs ${m?.cls ?? "bg-ink/10"}`}>{m?.label ?? value}</span>;
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "ok" | "error"; children: React.ReactNode }) {
  const cls = { info: "bg-sky-500/10 text-sky-200", warn: "bg-amber-500/10 text-amber-200", ok: "bg-emerald-500/10 text-emerald-200", error: "bg-red-500/10 text-red-300" }[tone];
  return <div className={`rounded-2xl p-4 text-sm ${cls}`}>{children}</div>;
}
