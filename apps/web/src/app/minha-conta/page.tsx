"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LESSONS } from "@/lib/features";
import { PixQr } from "@/components/pix-qr";
import { AccountSettings } from "@/components/account-settings";
import { api, ApiError, brl, fmtDate, INTERVAL, type SubView } from "@/lib/api";

const STATUS: Record<string, { label: string; cls: string }> = {
  ACTIVE: { label: "Ativa", cls: "bg-emerald-500/15 text-emerald-800" },
  PAST_DUE: { label: "Pagamento pendente", cls: "bg-amber-500/15 text-amber-800" },
  PENDING: { label: "Aguardando pagamento", cls: "bg-sky-500/15 text-sky-800" },
  CANCELED: { label: "Cancelada", cls: "bg-ink/10 text-ink/80" },
  EXPIRED: { label: "Encerrada", cls: "bg-ink/10 text-ink/80" },
};
const PAY: Record<string, string> = { PAID: "Pago", PENDING: "Aguardando", SCHEDULED: "Agendado", FAILED: "Falhou", CANCELED: "Cancelado", EXPIRED: "Expirado" };

/** Sem as aulas online, a conta e so do Guilherme: dados, senha e privacidade. */
export default function Account() {
  if (!LESSONS) return <div className="py-12"><h1 className="font-display text-4xl">Minha conta</h1><AccountSettings /></div>;
  return <StudentAccount />;
}

function StudentAccount() {
  const router = useRouter();
  const [v, setV] = useState<SubView | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api<SubView>("/subscriptions/me").then(setV).catch((e) => { if (e instanceof ApiError && e.status === 401) router.replace("/entrar?next=/minha-conta"); });
  }, [router]);
  if (!v) return <p className="py-16 animate-pulse">Carregando...</p>;
  const s = v.subscription;
  const openCharge = v.payments.find((p) => p.status === "PENDING" && p.brcode);

  return (
    <div className="py-12">
      <h1 className="font-display text-4xl">Minha conta</h1>
      {!s || s.status === "EXPIRED" ? (
        <div className="card mt-8"><p>Você ainda não tem uma assinatura ativa.</p><Link href="/#planos" className="btn-primary mt-4">Ver planos</Link></div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="card">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">{s.plan?.name}</h2>
              <span className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS[s.status]?.cls}`}>{STATUS[s.status]?.label}</span>
            </div>
            <p className="mt-2 text-ink/80">{brl(s.priceCents)} {INTERVAL[s.interval]?.per} · {s.billingMode === "pix_automatico" ? "Pix Automático" : "Pix por e-mail"}</p>
            <dl className="mt-6 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-ink/75">Acesso até</dt><dd>{fmtDate(s.currentPeriodEnd)}</dd></div>
              {s.status === "ACTIVE" && <div className="flex justify-between"><dt className="text-ink/75">Próxima renovação</dt><dd>{fmtDate(s.currentPeriodEnd)}</dd></div>}
            </dl>
            {s.status === "PENDING" && <Link href={`/assinar/${s.plan?.slug}`} className="btn-primary mt-6">Concluir pagamento</Link>}
            {s.status === "PAST_DUE" && <p className="mt-6 rounded-xl bg-amber-500/12 p-3 text-sm text-amber-800">Seu banco não pagou a última cobrança. Verifique o saldo e a autorização do Pix Automático no app do banco.</p>}
            {(s.status === "ACTIVE" || s.status === "PAST_DUE") && (
              <button className="mt-6 text-sm text-red-700 underline" disabled={busy} onClick={async () => {
                if (!confirm("Cancelar a assinatura? Você mantem o acesso até o fim do período pago.")) return;
                setBusy(true);
                setV(await api<SubView>("/subscriptions/me/cancel", { method: "POST" }));
                setBusy(false);
              }}>Cancelar assinatura</button>
            )}
            {s.status === "CANCELED" && <p className="mt-6 text-sm text-ink/75">Cancelada. Você pode assinar de novo quando quiser.</p>}
          </div>
          {openCharge?.brcode && (
            <div className="card"><h2 className="mb-4 text-lg font-semibold">Pix da renovação: {brl(openCharge.amountCents)}</h2><PixQr brcode={openCharge.brcode} /></div>
          )}
          <div className="card md:col-span-2">
            <h2 className="text-lg font-semibold">Pagamentos</h2>
            <table className="mt-4 w-full text-left text-sm">
              <thead className="text-ink/70"><tr><th className="py-2">Vencimento</th><th>Valor</th><th>Status</th><th>Pago em</th></tr></thead>
              <tbody>
                {v.payments.map((p) => (
                  <tr key={p.id} className="border-t border-ink/5"><td className="py-2">{fmtDate(p.dueOn ?? p.paidAt)}</td><td>{brl(p.amountCents)}</td><td>{PAY[p.status] ?? p.status}</td><td>{fmtDate(p.paidAt)}</td></tr>
                ))}
                {!v.payments.length && <tr><td className="py-2 text-ink/70" colSpan={4}>Nenhum pagamento ainda.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <AccountSettings />
    </div>
  );
}
