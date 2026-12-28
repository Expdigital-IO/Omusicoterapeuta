"use client";
import { useCallback, useEffect, useState } from "react";
import { Badge, Notice, ORDER_STATUS, PageTitle, orderStatus } from "@/components/admin/shell";
import type { OrderRow } from "@/lib/admin-types";
import { api, brl } from "@/lib/api";
import { OPTION_LABEL } from "@/lib/products";

const FILTERS = ["TO_SCHEDULE", "SCHEDULED", "PENDING"] as const;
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
  const count = (s: string) => (rows ?? []).filter((o) => orderStatus(o) === s).length;
  const list = (rows ?? []).filter((o) => !filter || orderStatus(o) === filter);

  return (
    <>
      <PageTitle title="Pedidos" sub="Atendimentos comprados no site, por Pix" />
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      <div className="mb-5 flex flex-wrap gap-2 text-sm">
        <Chip on={!filter} onClick={() => setFilter("")}>Todos ({rows?.length ?? 0})</Chip>
        {FILTERS.map((s) => <Chip key={s} on={filter === s} onClick={() => setFilter(s)}>{ORDER_STATUS[s].label} ({count(s)})</Chip>)}
      </div>
      {!rows && !error && <p className="animate-pulse text-ink/60">Carregando...</p>}
      <ul className="space-y-4">
        {list.map((o) => {
          const paid = o.status === "PAID";
          const what = `${o.productName}, ${OPTION_LABEL[o.kind].toLowerCase()}`;
          const wa = `https://wa.me/${o.phone.length <= 11 ? `55${o.phone}` : o.phone}?text=${encodeURIComponent(`Olá, ${o.name.split(" ")[0]}! Aqui é o Guilherme Camargo. Recebi seu ${paid ? "pagamento" : "pedido"} de ${what}. ${paid ? "Vamos combinar o dia e o horário?" : "Posso ajudar em algo?"}`)}`;
          return (
            <li key={o.id} className="card grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3"><p className="text-lg font-medium">{o.name}</p><Badge map={ORDER_STATUS} value={orderStatus(o)} /></div>
                <p className="mt-1 text-sm text-sage">{what}{o.sessions && ` · ${o.sessions} sessões`}{o.quantity > 1 && ` · ${o.quantity} pessoas`}</p>
                <p className="mt-3 font-display text-3xl">{brl(o.amountCents)}</p>
                {o.message && <p className="mt-3 break-words whitespace-pre-wrap text-ink/75">{o.message}</p>}
                <p className="mt-3 text-sm break-words text-ink/60">{[o.phone, o.email, paid && o.paidAt ? `pago em ${when(o.paidAt)}` : when(o.createdAt), o.code].filter(Boolean).join(" · ")}</p>
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                  {o.phone && <a className={`${paid && !o.scheduledAt ? "btn-primary" : "btn-ghost"} !px-5 !py-2.5 text-sm`} href={wa} target="_blank" rel="noreferrer">Chamar no WhatsApp</a>}
                  {paid && <button className="btn-ghost !px-5 !py-2.5 text-sm" onClick={() => run(`/admin/orders/${o.id}`, { method: "PATCH", json: { scheduled: !o.scheduledAt } })}>{o.scheduledAt ? "Voltar para “A agendar”" : "Marcar como agendado"}</button>}
                  {canSimulate && o.status === "PENDING" && <button className="btn-ghost !px-5 !py-2.5 text-sm" onClick={() => run(`/admin/orders/${o.id}/simulate-paid`, { method: "POST" })}>Simular pagamento</button>}
                  {(o.phone || !paid) && <button className="min-h-11 text-sm text-ink/55 hover:text-red-300" onClick={() => remove(o)}>{paid ? "Apagar dados" : "Excluir"}</button>}
                </div>
              </div>
              <label className="block text-sm"><span className="label">Anotação interna</span>
                <textarea className="input min-h-28" defaultValue={o.note} maxLength={2000} placeholder="Dia, horário, endereço... Salva quando você sai do campo" onBlur={(e) => { if (e.target.value.trim() !== o.note) void run(`/admin/orders/${o.id}`, { method: "PATCH", json: { note: e.target.value } }); }} />
              </label>
            </li>
          );
        })}
      </ul>
      {rows && !list.length && <p className="card py-12 text-center text-ink/60">{rows.length ? "Nenhum pedido nesta situação." : "Nenhuma venda ainda. As compras da página Atendimentos aparecem aqui."}</p>}
    </>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button aria-pressed={on} onClick={onClick} className={`min-h-10 rounded-full border px-4 transition ${on ? "border-sage/50 bg-sage/10 text-ink" : "border-ink/15 text-ink/65 hover:text-ink"}`}>{children}</button>;
}
