"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Badge, Notice, PAY_KIND, PAY_STATUS, PageTitle, SUB_STATUS } from "@/components/admin/shell";
import { api, brl, fmtDate, INTERVAL } from "@/lib/api";

type Detail = {
  student: { id: string; name: string; email: string; phone: string | null; createdAt: string; acceptedTermsAt: string | null; marketingOptIn: boolean };
  subscriptions: { id: string; plan: string; status: string; billingMode: string; priceCents: number; interval: string; currentPeriodEnd: string | null; createdAt: string; canceledAt: string | null; canceledBy: string | null; bipaRecurrenceId: string | null; bipaStatus: string | null; reference: string }[];
  payments: { id: string; kind: string; status: string; amountCents: number; dueOn: string | null; paidAt: string | null; endToEndId: string | null }[];
};

export default function StudentDetail() {
  const { id } = useParams<{ id: string }>();
  const [d, setD] = useState<Detail | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [mock, setMock] = useState(false);
  const load = useCallback(() => api<Detail>(`/admin/students/${id}`).then(setD), [id]);
  useEffect(() => { void load(); api<{ bipaMode: string }>("/admin/dashboard").then((x) => setMock(x.bipaMode === "mock")); }, [load]);

  const act = async (label: string, fn: () => Promise<unknown>) => {
    try { await fn(); setMsg({ tone: "ok", text: label }); await load(); }
    catch (e) { setMsg({ tone: "error", text: e instanceof Error ? e.message : "Erro" }); }
  };
  if (!d) return <p className="animate-pulse text-ink/60">Carregando...</p>;
  const s = d.student;

  return (
    <>
      <Link href="/admin/alunos" className="text-sm text-sage">← Alunos</Link>
      <PageTitle title={s.name} sub={`${s.email}${s.phone ? ` · ${s.phone}` : ""} · cadastro em ${fmtDate(s.createdAt)}`}
        actions={s.phone ? <a className="btn-ghost !py-2 text-sm" href={`https://wa.me/55${s.phone.replace(/^55/, "")}`} target="_blank" rel="noreferrer">Chamar no WhatsApp</a> : undefined} />
      {msg && <div className="mb-4"><Notice tone={msg.tone}>{msg.text}</Notice></div>}

      <h2 className="mb-3 font-medium">Assinaturas</h2>
      <div className="space-y-4">
        {d.subscriptions.map((x) => (
          <div key={x.id} className="card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-medium">{x.plan} <span className="text-ink/45">· {brl(x.priceCents)} {INTERVAL[x.interval]?.per}</span></p>
                <p className="mt-1 text-sm text-ink/55">Desde {fmtDate(x.createdAt)} · acesso até <b className="text-ink">{fmtDate(x.currentPeriodEnd)}</b> · {x.billingMode === "pix_automatico" ? "Pix Automático" : "Pix por ciclo"}</p>
                {x.canceledAt && <p className="text-sm text-ink/55">Cancelada em {fmtDate(x.canceledAt)} por {({ STUDENT: "aluno", ADMIN: "admin", PAYER_BANK: "banco do aluno", BUSINESS: "conta Bipa" } as Record<string, string>)[x.canceledBy ?? ""] ?? x.canceledBy}</p>}
                <p className="mt-1 font-mono text-xs text-ink/35">{x.reference}{x.bipaStatus && ` · Bipa: ${x.bipaStatus}`}</p>
              </div>
              <Badge map={SUB_STATUS} value={x.status} />
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <Btn onClick={() => act("Sincronizado com a Bipa", () => api(`/admin/subscriptions/${x.id}/sync`, { method: "POST" }))}>Sincronizar com a Bipa</Btn>
              <Btn onClick={() => { const v = prompt("Estender o acesso por quantos dias? (cortesia)", "7"); if (v) void act(`Acesso estendido em ${v} dias`, () => api(`/admin/subscriptions/${x.id}/extend`, { method: "POST", json: { days: Number(v) } })); }}>Estender acesso</Btn>
              {["ACTIVE", "PAST_DUE", "PENDING"].includes(x.status) && (
                <Btn danger onClick={() => { if (confirm("Cancelar esta assinatura? A Bipa para as cobranças e o aluno mantém o acesso até o fim do período pago.")) void act("Assinatura cancelada", () => api(`/admin/subscriptions/${x.id}/cancel`, { method: "POST" })); }}>Cancelar assinatura</Btn>
              )}
              {mock && <>
                <span className="self-center text-ink/30">simular:</span>
                {[["authorize", "autorizou"], ["pay-charge", "pagou cobrança"], ["charge-settled", "renovou"], ["charge-failed", "falhou"], ["payer-cancel", "banco cancelou"]].map(([a, l]) => (
                  <Btn key={a} onClick={() => act(`Simulado: ${l}`, () => api(`/admin/mock/${x.id}/${a}`, { method: "POST" }))}>{l}</Btn>
                ))}
              </>}
            </div>
          </div>
        ))}
        {!d.subscriptions.length && <p className="text-sm text-ink/45">Nunca assinou.</p>}
      </div>

      <h2 className="mb-3 mt-8 font-medium">Pagamentos</h2>
      <div className="card overflow-x-auto !p-0">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="text-ink/45"><tr><th className="px-5 py-3 font-normal">Data</th><th className="font-normal">Tipo</th><th className="font-normal">Status</th><th className="font-normal">ID Pix</th><th className="pr-5 text-right font-normal">Valor</th></tr></thead>
          <tbody>
            {d.payments.map((p) => (
              <tr key={p.id} className="border-t border-ink/5">
                <td className="px-5 py-2.5">{fmtDate(p.paidAt ?? p.dueOn)}</td><td>{PAY_KIND[p.kind]}</td><td><Badge map={PAY_STATUS} value={p.status} /></td>
                <td className="font-mono text-xs text-ink/40">{p.endToEndId ?? "-"}</td><td className="pr-5 text-right">{brl(p.amountCents)}</td>
              </tr>
            ))}
            {!d.payments.length && <tr><td colSpan={5} className="py-8 text-center text-ink/45">Nenhum pagamento.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-6 text-xs text-ink/40">Aceitou os termos em {fmtDate(s.acceptedTermsAt)} · {s.marketingOptIn ? "aceita" : "não aceita"} receber novidades.</p>
    </>
  );
}

function Btn({ children, onClick, danger }: { children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return <button onClick={onClick} className={`min-h-9 rounded-full px-3 ring-1 transition ${danger ? "text-red-300 ring-red-400/30 hover:bg-red-500/10" : "ring-ink/15 hover:bg-ink/5"}`}>{children}</button>;
}
