"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { LESSONS } from "@/lib/features";
import { api, ApiError, brl, DEMO, fmtDate } from "@/lib/api";
import { contractToken } from "@/lib/contract";

type Renewal = { id: string; status: string; amountCents: number; dueOn: string; paidAt: string | null };
type Contract = {
  order: {
    productName: string; sessions: number | null; quantity: number; amountCents: number; code: string; status: string; paidAt: string | null;
    renewalStatus: string; nextChargeOn: string | null; paidUntil: string | null; canceledAt: string | null;
  };
  renewals: Renewal[];
};

const STATE: Record<string, { label: string; cls: string }> = {
  ACTIVE: { label: "Renova todo mês", cls: "bg-emerald-500/15 text-emerald-800" },
  PAST_DUE: { label: "Última renovação não paga", cls: "bg-amber-500/15 text-amber-800" },
  PENDING: { label: "Aguardando o primeiro Pix", cls: "bg-sky-500/15 text-sky-800" },
  CANCELED: { label: "Renovação cancelada", cls: "bg-ink/10 text-ink/80" },
  EXPIRED: { label: "Sem renovação", cls: "bg-ink/10 text-ink/80" },
};
const RENEWAL: Record<string, string> = { PAID: "Pago", PENDING: "Agendado", SCHEDULED: "Agendado", FAILED: "Não pago", EXPIRED: "Não pago", CANCELED: "Cancelado" };

/** Ver e cancelar o atendimento mensal sem conta. */
export default function ContractPage() {
  const [contract, setContract] = useState<Contract | null>();
  const [error, setError] = useState<string | null>(null);

  const open = useCallback(() => {
    const fromLink = window.location.hash.slice(1);
    if (fromLink) {
      contractToken.save(fromLink);
      // O codigo sai do endereco assim que e lido: um print ou um link copiado daqui nao entrega o contrato.
      window.history.replaceState(null, "", window.location.pathname);
    }
    const token = fromLink || contractToken.read();
    if (!token) { setContract(null); return; }
    api<Contract>("/orders/manage", { method: "POST", json: { token } }).then((c) => { setContract(c); setError(null); }).catch((e) => {
      if (e instanceof ApiError && e.status === 404) contractToken.clear();
      setError(e.message);
      setContract(null);
    });
  }, []);
  useEffect(() => {
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [open]);

  if (contract === undefined) return <Box><p className="animate-pulse py-10 text-center">Carregando seu contrato...</p></Box>;
  return contract ? <Details contract={contract} onChange={setContract} /> : <AskLink error={error} />;
}

function Details({ contract: { order: o, renewals }, onChange }: { contract: Contract; onChange: (c: Contract) => void }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const live = o.renewalStatus === "ACTIVE" || o.renewalStatus === "PAST_DUE";
  const state = STATE[o.renewalStatus] ?? STATE.EXPIRED;

  async function cancel() {
    setBusy(true);
    setError(null);
    try {
      onChange(await api<Contract>("/orders/manage/cancel", { method: "POST", json: { token: contractToken.read() } }));
      setAsking(false);
    } catch (e) { setError(e instanceof Error ? e.message : "Não deu para cancelar agora. Tente de novo."); }
    setBusy(false);
  }

  return (
    <Box>
      <p className="text-sm text-ink/70">Meu contrato mensal</p>
      <h1 className="mt-2 font-display text-3xl">{o.productName}</h1>
      <p className="mt-1 text-sm text-ink/75">{[o.sessions && `${o.sessions} sessões por mês`, o.quantity > 1 && `${o.quantity} pessoas`].filter(Boolean).join(" · ")}</p>
      <p className="mt-4"><span className={`inline-flex rounded-full px-3 py-1 text-xs ${state.cls}`}>{state.label}</span></p>

      <dl className="mt-6 space-y-3 border-t border-ink/10 pt-5 text-sm">
        <Line t="Valor" d={`${brl(o.amountCents)} por mês`} />
        {live && <Line t="Próxima cobrança" d={fmtDate(o.nextChargeOn)} />}
        {o.paidUntil && <Line t="Pago até" d={fmtDate(o.paidUntil)} />}
        {o.canceledAt && <Line t="Cancelado em" d={fmtDate(o.canceledAt)} />}
        <Line t="Pedido" d={o.code} />
      </dl>

      {o.renewalStatus === "PAST_DUE" && <p className="mt-5 rounded-xl bg-amber-500/12 p-3 text-sm text-amber-800">O seu banco não concluiu o último Pix. O Guilherme vai falar com você para acertar este mês.</p>}
      {o.renewalStatus === "CANCELED" && <p className="mt-5 rounded-xl bg-mint/45 p-3 text-sm text-ink/80">Pronto, nenhuma nova cobrança será criada.{o.paidUntil && ` As sessões já pagas valem até ${fmtDate(o.paidUntil)}.`} Mandamos a confirmação por e-mail.</p>}
      {error && <p role="alert" className="mt-5 rounded-xl bg-red-500/10 p-3 text-sm text-red-700">{error}</p>}

      {live && !asking && <button className="btn-ghost mt-6 w-full" onClick={() => setAsking(true)}>Cancelar renovação</button>}
      {live && asking && (
        <div className="mt-6 rounded-2xl border border-ink/15 p-4 text-sm">
          <p className="font-medium">Cancelar a renovação?</p>
          <p className="mt-2 text-ink/75">Não há multa.{o.paidUntil && ` O que você já pagou vale até ${fmtDate(o.paidUntil)}.`} Se a próxima cobrança é amanhã e já passou das 22h, o banco ainda pode debitar esse último valor.</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <button className="btn-primary !px-4 text-sm" disabled={busy} onClick={cancel}>{busy ? "Cancelando..." : "Sim, cancelar"}</button>
            <button className="btn-ghost !px-4 text-sm" disabled={busy} onClick={() => setAsking(false)}>Continuar com o contrato</button>
          </div>
        </div>
      )}

      <h2 className="mt-8 text-sm font-medium">Pagamentos</h2>
      <ul className="mt-3 divide-y divide-ink/10 text-sm">
        {renewals.map((r) => <Pay key={r.id} day={r.paidAt ?? r.dueOn} label={RENEWAL[r.status] ?? r.status} cents={r.amountCents} />)}
        {o.paidAt && <Pay day={o.paidAt} label="Pago, primeiro mês" cents={o.amountCents} />}
      </ul>
      {!live && <Link href="/atendimentos" className="btn-ghost mt-6 w-full">Ver os atendimentos</Link>}
    </Box>
  );
}

function AskLink({ error }: { error: string | null }) {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    setBusy(true);
    setFailed(null);
    try { await api("/orders/manage/link", { method: "POST", json: { email } }); setSent(true); }
    catch (err) { setFailed(err instanceof Error ? err.message : "Não deu para enviar. Tente de novo."); }
    setBusy(false);
  }
  return (
    <Box>
      <h1 className="font-display text-3xl">Meu contrato mensal</h1>
      {error && <p role="alert" className="mt-4 rounded-xl bg-amber-500/12 p-3 text-sm text-amber-800">{error}</p>}
      {sent ? (
        <p className="mt-4 rounded-xl bg-mint/45 p-3 text-sm text-ink/85" role="status">Se houver um contrato mensal ativo nesse e-mail, o link chega em alguns minutos. Confira também o spam.{DEMO && " Na demonstração nenhum e-mail é enviado."}</p>
      ) : (
        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <p className="text-ink/80">Para ver as cobranças ou cancelar a renovação, abra o link do e-mail da compra. Não achou? Mandamos de novo.</p>
          <div><label className="label" htmlFor="email">E-mail usado na compra</label><input className="input" id="email" name="email" type="email" required maxLength={200} autoComplete="email" /></div>
          {failed && <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm text-red-700">{failed}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? "Enviando..." : "Receber o link"}</button>
        </form>
      )}
      <p className="mt-6 text-sm text-ink/70">Você também pode cancelar o Pix Automático no app do seu banco.{LESSONS && <> A assinatura das aulas fica em <Link href="/minha-conta" className="text-sage underline">Minha conta</Link>.</>}</p>
    </Box>
  );
}

const Line = ({ t, d }: { t: string; d: string }) => <div className="flex justify-between gap-4"><dt className="flex-none text-ink/70">{t}</dt><dd className="text-right">{d}</dd></div>;
const Pay = ({ day, label, cents }: { day: string; label: string; cents: number }) => (
  <li className="flex justify-between gap-4 py-2.5"><span>{fmtDate(day)} <span className="text-ink/70">· {label}</span></span><span className="tabular-nums">{brl(cents)}</span></li>
);

function Box({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-md py-12 sm:py-16"><div className="card sm:!p-8">{children}</div></div>;
}
