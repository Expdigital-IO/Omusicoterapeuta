"use client";
import { useCallback, useEffect, useState } from "react";
import { Badge, Notice, ORDER_STATUS, PAY_STATUS, PageTitle, RENEWAL_STATUS, orderStatus } from "@/components/admin/shell";
import type { OrderRow } from "@/lib/admin-types";
import { api, brl, fmtDate } from "@/lib/api";
import { OPTION_LABEL } from "@/lib/products";

const FILTERS = ["TO_SCHEDULE", "SCHEDULED", "PENDING"] as const;
const RENEWALS = ["ACTIVE", "PAST_DUE"] as const;
const isLive = (o: OrderRow) => o.renewalStatus === "ACTIVE" || o.renewalStatus === "PAST_DUE";
const CANCELED_BY: Record<string, string> = { CLIENT: "pelo cliente, no site", ADMIN: "por você", PAYER_BANK: "pelo cliente, no banco", BUSINESS: "na Bipa" };
const when = (d: string) => new Date(d).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

export default function Orders() {
  const [rows, setRows] = useState<OrderRow[] | null>(null);
  const [canSimulate, setCanSimulate] = useState(false);
  const [filter, setFilter] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => api<{ orders: OrderRow[]; canSimulate: boolean }>("/admin/orders")
    .then((r) => { setRows(r.orders); setCanSimulate(r.canSimulate); }).catch((e) => setError(e.message)), []);
  useEffect(() => { void load(); }, [load]);

  async function run(path: string, init: { method: string; json?: unknown }) {
    setError(null);
    try { await api(path, init); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar"); }
  }
  const remove = (o: OrderRow) => {
    const text = o.status === "PAID"
      ? `Apagar nome, WhatsApp e e-mail de ${o.name}? O registro do pagamento continua no financeiro. Não dá para desfazer.`
      : `Excluir o pedido ${o.code}, de ${o.name}? O Pix deixa de valer. Não dá para desfazer.`;
    if (confirm(text)) void run(`/admin/orders/${o.id}`, { method: "DELETE" });
  };
  const cancelRenewal = (o: OrderRow) => {
    if (confirm(`Cancelar a renovação de ${o.name}? Nenhuma nova cobrança será criada, e o cliente recebe um aviso por e-mail. Não dá para desfazer.`)) void run(`/admin/orders/${o.id}/cancel-renewal`, { method: "POST" });
  };
  const simulate = (o: OrderRow, action: string) => run(`/admin/orders/${o.id}/simulate/${action}`, { method: "POST" });
  const matches = (o: OrderRow, s: string) => orderStatus(o) === s || (o.status === "PAID" && o.renewalStatus === s);
  const count = (s: string) => (rows ?? []).filter((o) => matches(o, s)).length;
  const list = (rows ?? []).filter((o) => !filter || matches(o, filter));

  return (
    <>
      <PageTitle title="Pedidos" sub="Atendimentos comprados no site, por Pix" />
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      <div className="mb-5 flex flex-wrap gap-2 text-sm">
        <Chip on={!filter} onClick={() => setFilter("")}>Todos ({rows?.length ?? 0})</Chip>
        {FILTERS.map((s) => <Chip key={s} on={filter === s} onClick={() => setFilter(s)}>{ORDER_STATUS[s].label} ({count(s)})</Chip>)}
        {RENEWALS.map((s) => <Chip key={s} on={filter === s} onClick={() => setFilter(s)}>{RENEWAL_STATUS[s].label} ({count(s)})</Chip>)}
      </div>
      {!rows && !error && <p className="animate-pulse text-ink/75">Carregando...</p>}
      <ul className="space-y-4">
        {list.map((o) => {
          const paid = o.status === "PAID", overdue = o.renewalStatus === "PAST_DUE";
          const what = `${o.productName}, ${OPTION_LABEL[o.kind].toLowerCase()}`;
          const wa = `https://wa.me/${o.phone.length <= 11 ? `55${o.phone}` : o.phone}?text=${encodeURIComponent(`Olá, ${o.name.split(" ")[0]}! Aqui é o Guilherme Camargo. ${overdue ? `O Pix da renovação de ${what} não foi concluído pelo seu banco. Vamos acertar este mês?` : `Recebi seu ${paid ? "pagamento" : "pedido"} de ${what}. ${paid ? "Vamos combinar o dia e o horário?" : "Posso ajudar em algo?"}`}`)}`;
          return (
            <li key={o.id} className="card grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3"><p className="text-lg font-medium">{o.name}</p><Badge map={ORDER_STATUS} value={orderStatus(o)} />{paid && o.autoRenew && o.renewalStatus && <Badge map={RENEWAL_STATUS} value={o.renewalStatus} />}</div>
                <p className="mt-1 text-sm text-sage">{what}{o.sessions && ` · ${o.sessions} sessões`}{o.quantity > 1 && ` · ${o.quantity} pessoas`}</p>
                <p className="mt-3 font-display text-3xl">{brl(o.amountCents)}{o.autoRenew && <span className="text-base text-ink/70"> por mês</span>}</p>
                {paid && o.autoRenew && <Renewal order={o} />}
                {o.message && <p className="mt-3 break-words whitespace-pre-wrap text-ink/80">{o.message}</p>}
                <p className="mt-3 text-sm break-words text-ink/75">{[o.phone, o.email, paid && o.paidAt ? `pago em ${when(o.paidAt)}` : when(o.createdAt), o.code].filter(Boolean).join(" · ")}</p>
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                  {o.phone && <a className={`${(paid && !o.scheduledAt) || overdue ? "btn-primary" : "btn-ghost"} !px-5 !py-2.5 text-sm`} href={wa} target="_blank" rel="noreferrer">Chamar no WhatsApp</a>}
                  {paid && <button className="btn-ghost !px-5 !py-2.5 text-sm" onClick={() => run(`/admin/orders/${o.id}`, { method: "PATCH", json: { scheduled: !o.scheduledAt } })}>{o.scheduledAt ? "Voltar para “A agendar”" : "Marcar como agendado"}</button>}
                  {canSimulate && o.status === "PENDING" && <button className="btn-ghost !px-5 !py-2.5 text-sm" onClick={() => simulate(o, "pay")}>Simular pagamento</button>}
                  {isLive(o) && o.manageUrl && <CopyLink url={o.manageUrl} />}
                  {isLive(o) && <button className="min-h-11 text-sm text-ink/70 hover:text-red-700" onClick={() => cancelRenewal(o)}>Cancelar renovação</button>}
                  {(o.phone || !paid) && !isLive(o) && <button className="min-h-11 text-sm text-ink/70 hover:text-red-700" onClick={() => remove(o)}>{paid ? "Apagar dados" : "Excluir"}</button>}
                </div>
                {canSimulate && isLive(o) && (
                  <p className="mt-3 flex flex-wrap items-center gap-x-4 text-xs text-ink/70">Simular:
                    {[["renew", "renovou"], ["renew-failed", "renovação falhou"], ["payer-cancel", "cancelou no banco"]].map(([a, label]) => <button key={a} className="min-h-10 underline decoration-ink/25 underline-offset-4 hover:text-ink" onClick={() => simulate(o, a)}>{label}</button>)}
                  </p>
                )}
              </div>
              <label className="block text-sm"><span className="label">Anotação interna</span>
                <textarea className="input min-h-28" defaultValue={o.note} maxLength={2000} placeholder="Dia, horário, endereço... Salva quando você sai do campo" onBlur={(e) => { if (e.target.value.trim() !== o.note) void run(`/admin/orders/${o.id}`, { method: "PATCH", json: { note: e.target.value } }); }} />
              </label>
            </li>
          );
        })}
      </ul>
      {rows && !list.length && <p className="card py-12 text-center text-ink/75">{rows.length ? "Nenhum pedido nesta situação." : "Nenhuma venda ainda. As compras da página Atendimentos aparecem aqui."}</p>}
    </>
  );
}

/** Proxima cobranca e o historico das renovacoes. */
function Renewal({ order: o }: { order: OrderRow }) {
  const line = isLive(o)
    ? `Próxima cobrança em ${fmtDate(o.nextChargeOn)} · pago até ${fmtDate(o.paidUntil)}`
    : o.renewalStatus === "CANCELED"
      ? `Cancelada em ${fmtDate(o.canceledAt)}${CANCELED_BY[o.canceledBy ?? ""] ? `, ${CANCELED_BY[o.canceledBy ?? ""]}` : ""} · pago até ${fmtDate(o.paidUntil)}`
      : `O primeiro mês foi pago, mas a renovação não ficou ativa · pago até ${fmtDate(o.paidUntil)}`;
  return (
    <div className="mt-2 text-sm text-ink/75">
      <p>{line}</p>
      {o.renewals && o.renewals.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {o.renewals.slice(0, 6).map((r) => <li key={r.id} className={`rounded-full px-2.5 py-1 text-xs ${PAY_STATUS[r.status]?.cls ?? "bg-ink/10"}`}>{fmtDate(r.dueOn)} · {PAY_STATUS[r.status]?.label ?? r.status}</li>)}
        </ul>
      )}
    </div>
  );
}

function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return <button className="min-h-11 text-sm text-ink/70 hover:text-ink" title="O link que o cliente usa para ver e cancelar a renovação" onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); }}>{copied ? "Copiado!" : "Copiar link do contrato"}</button>;
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button aria-pressed={on} onClick={onClick} className={`min-h-10 rounded-full border px-4 transition ${on ? "border-sage/50 bg-mint/45 text-ink" : "border-ink/15 text-ink/75 hover:text-ink"}`}>{children}</button>;
}
