"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { RevenueBars } from "@/components/admin/bar-chart";
import { Badge, PAY_KIND, PAY_STATUS, PageTitle, Stat } from "@/components/admin/shell";
import { api, downloadHref, brl, fmtDate, INTERVAL } from "@/lib/api";
import { LESSONS } from "@/lib/features";
import type { Finance, PaymentRow } from "@/lib/admin-types";

export default function FinancePage() {
  const [fin, setFin] = useState<Finance | null>(null);
  const [months, setMonths] = useState(12);
  const [pays, setPays] = useState<PaymentRow[]>([]);
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => { api<Finance>(`/admin/finance/summary?months=${months}`).then(setFin); }, [months]);
  const qs = useCallback(() => new URLSearchParams(Object.entries({ status, from, to }).filter(([, v]) => v)).toString(), [status, from, to]);
  useEffect(() => { api<{ payments: PaymentRow[] }>(`/admin/finance/payments?limit=500&${qs()}`).then((r) => setPays(r.payments)); }, [qs]);

  if (!fin) return <p className="animate-pulse text-ink/75">Carregando...</p>;
  const filteredTotal = pays.filter((p) => p.status === "PAID").reduce((a, p) => a + p.amountCents, 0);

  return (
    <>
      <PageTitle title="Financeiro" sub="Valores brutos recebidos via Pix (antes de tarifas da Bipa)"
        actions={<>
          <a className="btn-ghost !py-2 text-sm" href={downloadHref(`/api/admin/finance/payments.csv?${qs()}`)} download="pagamentos.csv">Exportar pagamentos (CSV)</a>
          {LESSONS && <a className="btn-ghost !py-2 text-sm" href={downloadHref("/api/admin/finance/subscribers.csv")} download="assinantes.csv">Exportar assinantes (CSV)</a>}
        </>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Receita recorrente mensal (MRR)" value={brl(fin.mrrCents)} hint={`Anualizada: ${brl(fin.arrCents)}`} />
        <Stat label="Recebido este mês" value={brl(fin.currentMonthCents)} hint={LESSONS && fin.orders.monthCount ? `${brl(fin.orders.monthCents)} de atendimentos` : `Mês anterior: ${brl(fin.previousMonthCents)}`} />
        <Stat label="Previsão 30 / 90 dias" value={brl(fin.forecast30Cents)} hint={`90 dias: ${brl(fin.forecast90Cents)}`} />
        <Stat label="Ticket médio" value={brl(fin.averageTicketCents)} hint={`no período de ${months} meses`} />
      </div>

      <div className="card mt-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-medium">Receita por mês</h2>
          <div className="flex gap-1 rounded-full bg-sand-dark p-1 text-xs">
            {[6, 12, 24].map((m) => <button key={m} onClick={() => setMonths(m)} className={`min-h-9 rounded-full px-3 ${months === m ? "bg-surface text-ink shadow-sm" : "text-ink/70"}`}>{m} meses</button>)}
          </div>
        </div>
        <RevenueBars series={fin.series} height={240} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-4 font-medium">{LESSONS ? "Receita por plano" : "Contratos mensais por atendimento"}</h2>
          {fin.byPlan.length ? (
            <ul className="space-y-4">
              {fin.byPlan.map((p) => {
                const pct = fin.mrrCents ? (p.mrrCents / fin.mrrCents) * 100 : 0;
                return (
                  <li key={p.plan}>
                    <div className="flex justify-between text-sm"><span>{p.plan} <span className="text-ink/70">· {p.count} {p.count === 1 ? "cliente" : "clientes"}</span></span><span>{brl(p.mrrCents)}/mês</span></div>
                    <div className="mt-1.5 h-2 rounded-full bg-sand"><div className="h-2 rounded-full bg-sage" style={{ width: `${pct}%` }} /></div>
                  </li>
                );
              })}
            </ul>
          ) : <p className="text-sm text-ink/70">Nada recorrente ativo ainda.</p>}
        </div>
        <div className="card">
          <h2 className="mb-4 font-medium">{LESSONS ? "Saúde da base" : "Contratos mensais"}</h2>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-ink/70">{LESSONS ? "Ativas" : "Ativos"}</dt><dd className="font-display text-2xl">{fin.activeCount}</dd></div>
            <div><dt className="text-ink/70">{LESSONS ? "Inadimplentes" : "Renovação não paga"}</dt><dd className="font-display text-2xl text-clay">{fin.pastDue.count}</dd></div>
            <div><dt className="text-ink/70">{LESSONS ? "Novas no mês" : "Novos no mês"}</dt><dd className="font-display text-2xl">{fin.thisMonth.newSubscriptions}</dd></div>
            <div><dt className="text-ink/70">Cancelamentos no mês</dt><dd className="font-display text-2xl">{fin.thisMonth.cancellations}</dd></div>
            <div className="col-span-2"><dt className="text-ink/70">Receita em risco{LESSONS && " (inadimplentes)"}</dt><dd className="font-display text-2xl">{brl(fin.pastDue.mrrAtRiskCents)}/mês</dd></div>
          </dl>
        </div>
      </div>

      <div id="pagamentos" className="card mt-6 scroll-mt-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-medium">Pagamentos <span className="text-sm font-normal text-ink/70">· {pays.length} registros · {brl(filteredTotal)} pagos</span></h2>
          <div className="flex flex-wrap gap-2 text-sm">
            <select aria-label="Status" className="input !w-auto !py-2" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Todos os status</option>
              {Object.entries(PAY_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
            <input aria-label="De" type="date" className="input !w-auto !py-2" value={from} onChange={(e) => setFrom(e.target.value)} />
            <input aria-label="Até" type="date" className="input !w-auto !py-2" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="text-ink/70"><tr><th className="py-2 font-normal">Data</th><th className="font-normal">Cliente</th><th className="font-normal">{LESSONS ? "Plano ou atendimento" : "Atendimento"}</th><th className="font-normal">Tipo</th><th className="font-normal">Status</th><th className="text-right font-normal">Valor</th></tr></thead>
            <tbody>
              {pays.map((p) => (
                <tr key={p.id} className="border-t border-ink/5">
                  <td className="whitespace-nowrap py-2.5 pr-4">{fmtDate(p.paidAt ?? p.dueOn ?? p.createdAt)}</td>
                  <td><Link className="hover:text-sage" href={p.student.id ? `/admin/alunos/${p.student.id}` : "/admin/pedidos"}>{p.student.name}</Link></td>
                  <td className="text-ink/80">{p.plan}</td>
                  <td className="text-ink/80">{PAY_KIND[p.kind] ?? p.kind}</td>
                  <td className="pr-3"><Badge map={PAY_STATUS} value={p.status} /></td>
                  <td className="text-right tabular-nums">{brl(p.amountCents)}</td>
                </tr>
              ))}
              {!pays.length && <tr><td colSpan={6} className="py-8 text-center text-ink/70">Nenhum pagamento no filtro.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      <p className="mt-4 text-xs text-ink/70">{LESSONS ? `Intervalos: ${Object.values(INTERVAL).map((i) => i.label).join(", ")}. A previsão soma as renovações automáticas das aulas e dos atendimentos mensais que vencem no período.` : "A receita recorrente e a previsão contam só os contratos mensais, que renovam sozinhos. Trimestral, semestral e encontros avulsos entram quando são pagos."}</p>
    </>
  );
}
