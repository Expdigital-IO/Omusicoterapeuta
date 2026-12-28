"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { RevenueBars } from "@/components/admin/bar-chart";
import { Badge, Notice, PAY_KIND, PAY_STATUS, PageTitle, Stat, useAdmin } from "@/components/admin/shell";
import { api, brl, fmtDate } from "@/lib/api";
import { LESSONS } from "@/lib/features";
import type { BipaView, Dash, Finance, PaymentRow } from "@/lib/admin-types";

export default function Overview() {
  const me = useAdmin();
  const [dash, setDash] = useState<Dash | null>(null);
  const [fin, setFin] = useState<Finance | null>(null);
  const [pays, setPays] = useState<PaymentRow[]>([]);
  const [bipa, setBipa] = useState<BipaView | null>(null);
  useEffect(() => {
    api<Dash>("/admin/dashboard").then(setDash);
    api<Finance>("/admin/finance/summary?months=6").then(setFin);
    api<{ payments: PaymentRow[] }>("/admin/finance/payments?limit=8").then((r) => setPays(r.payments));
    api<{ bipa: BipaView }>("/admin/integrations/bipa").then((r) => setBipa(r.bipa));
  }, []);
  if (!dash || !fin) return <p className="animate-pulse text-ink/60">Carregando...</p>;

  const setup = [
    { ok: bipa?.activeMode === "live", label: "Conectar a conta Bipa em modo produção", href: "/admin/integracoes" },
    { ok: Boolean(bipa?.webhook.configured), label: "Configurar o webhook da Bipa", href: "/admin/integracoes" },
    { ok: bipa?.lastTest?.ok === true, label: "Testar a conexão com a Bipa", href: "/admin/integracoes" },
  ];
  const pending = setup.filter((s) => !s.ok);

  return (
    <>
      <PageTitle title={`Olá, ${me?.name.split(" ")[0] ?? ""}`} sub={`Resumo de hoje, ${fmtDate(fin.today)}`} />
      {pending.length > 0 && (
        <div className="mb-6">
          <Notice tone="warn">
            <p className="font-medium">Para receber pagamentos reais, falta:</p>
            <ul className="mt-2 space-y-1">{pending.map((s) => <li key={s.label}>· <Link className="underline" href={s.href}>{s.label}</Link></li>)}</ul>
          </Notice>
        </div>
      )}
      {dash.monthlyPastDue > 0 && (
        <Link href="/admin/pedidos" className="mb-4 flex items-center justify-between gap-4 rounded-2xl border border-red-400/40 bg-red-500/10 p-4 text-sm hover:border-red-400/70">
          <span><b className="font-medium">{dash.monthlyPastDue} {dash.monthlyPastDue === 1 ? "atendimento mensal" : "atendimentos mensais"}</b> com a renovação não paga</span>
          <span className="flex-none text-red-300">Ver pedidos →</span>
        </Link>
      )}
      {dash.ordersToSchedule > 0 && (
        <Link href="/admin/pedidos" className="mb-4 flex items-center justify-between gap-4 rounded-2xl border border-sage/50 bg-sage/15 p-4 text-sm hover:border-sage">
          <span><b className="font-medium">{dash.ordersToSchedule} {dash.ordersToSchedule === 1 ? "atendimento pago" : "atendimentos pagos"}</b> esperando você marcar o horário</span>
          <span className="flex-none text-sage">Ver pedidos →</span>
        </Link>
      )}
      {dash.newLeads > 0 && (
        <Link href="/admin/contatos" className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-sage/30 bg-sage/10 p-4 text-sm hover:border-sage/60">
          <span><b className="font-medium">{dash.newLeads} {dash.newLeads === 1 ? "contato novo" : "contatos novos"}</b> esperando resposta</span>
          <span className="flex-none text-sage">Ver contatos →</span>
        </Link>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Receita recorrente mensal" value={brl(fin.mrrCents)} hint={LESSONS ? `${fin.activeCount} ${fin.activeCount === 1 ? "pagamento recorrente" : "pagamentos recorrentes"}` : `${fin.activeCount} ${fin.activeCount === 1 ? "contrato mensal" : "contratos mensais"}`} />
        <Stat label="Recebido este mês" value={brl(fin.currentMonthCents)}
          hint={fin.growthPercent === null ? "primeiro mês" : `${fin.growthPercent >= 0 ? "+" : ""}${fin.growthPercent}% vs mês anterior`}
          tone={fin.growthPercent === null ? undefined : fin.growthPercent >= 0 ? "good" : "bad"} />
        <Stat label="Previsto próximos 30 dias" value={brl(fin.forecast30Cents)} hint="renovações automáticas" />
        <Stat label={LESSONS ? "Inadimplentes" : "Renovações não pagas"} value={fin.pastDue.count} hint={fin.pastDue.count ? `${brl(fin.pastDue.mrrAtRiskCents)}/mês em risco` : "tudo em dia"} tone={fin.pastDue.count ? "bad" : "good"} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="card">
          <div className="mb-6 flex items-center justify-between"><h2 className="font-medium">Receita dos últimos 6 meses</h2><Link href="/admin/financeiro" className="text-sm text-sage">Ver financeiro →</Link></div>
          <RevenueBars series={fin.series} height={180} />
        </div>
        <div className="card">
          <div className="mb-4 flex items-center justify-between"><h2 className="font-medium">Últimos pagamentos</h2><Link href="/admin/financeiro#pagamentos" className="text-sm text-sage">Todos →</Link></div>
          <ul className="divide-y divide-ink/5 text-sm">
            {pays.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0"><Link href={p.student.id ? `/admin/alunos/${p.student.id}` : "/admin/pedidos"} className="block truncate hover:text-sage">{p.student.name}</Link><p className="text-xs text-ink/45">{PAY_KIND[p.kind]} · {fmtDate(p.paidAt ?? p.createdAt)}</p></div>
                <div className="text-right"><p>{brl(p.amountCents)}</p><Badge map={PAY_STATUS} value={p.status} /></div>
              </li>
            ))}
            {!pays.length && <li className="py-6 text-center text-ink/45">Nenhum pagamento ainda.</li>}
          </ul>
        </div>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={LESSONS ? "Novas assinaturas no mês" : "Novos contratos mensais no mês"} value={fin.thisMonth.newSubscriptions} />
        <Stat label="Cancelamentos no mês" value={fin.thisMonth.cancellations} />
        <Stat label="Aguardando Pix" value={dash.pending} hint="checkouts abertos" />
        <Stat label="Conversão do checkout" value={fin.checkoutConversionPercent === null ? "-" : `${fin.checkoutConversionPercent}%`} hint="QR gerado → pago" />
      </div>
    </>
  );
}
