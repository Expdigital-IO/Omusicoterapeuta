"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PixQr } from "@/components/pix-qr";
import { api, ApiError, brl, DEMO, fmtDate, INTERVAL, type SubView } from "@/lib/api";
import { track, trackOnce } from "@/lib/track";

export default function CheckoutPage() {
  const { plan } = useParams<{ plan: string }>();
  const router = useRouter();
  const [view, setView] = useState<SubView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    api<SubView>("/subscriptions/checkout", { method: "POST", json: { planSlug: plan } })
      .then((v) => { setView(v); if (v.subscription) track("InitiateCheckout", { value: v.subscription.priceCents / 100, currency: "BRL", content_name: v.subscription.plan?.name }); })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) router.replace(`/cadastro?next=/assinar/${plan}`);
        else if (e instanceof ApiError && e.code === "already_subscribed") router.replace("/minha-conta");
        else setError(e.message);
      });
  }, [plan, router]);

  // Polling enquanto aguarda o QR e o pagamento
  const subId = view?.subscription?.id;
  const status = view?.subscription?.status;
  useEffect(() => {
    if (!subId || status !== "PENDING") return;
    const t = setInterval(() => api<SubView>(`/subscriptions/${subId}/status`).then(setView).catch(() => undefined), 4000);
    return () => clearInterval(t);
  }, [subId, status]);

  if (error) return <Box><p className="text-red-400">{error}</p><Link href="/#planos" className="btn-ghost mt-6">Voltar aos planos</Link></Box>;
  if (!view?.subscription) return <Box><p className="animate-pulse">Gerando seu Pix...</p></Box>;

  const s = view.subscription;
  if (s.status === "ACTIVE") {
    trackOnce(`purchase:${s.id}`, "Purchase", { value: s.priceCents / 100, currency: "BRL", content_name: s.plan?.name });
    return (
      <Box>
        <p className="text-5xl">🎶</p>
        <h1 className="mt-4 font-display text-3xl">Assinatura ativa!</h1>
        <p className="mt-2 text-ink/70">Seu acesso está liberado até {fmtDate(s.currentPeriodEnd)}. A renovação acontece automaticamente.</p>
        <Link href="/aulas" className="btn-primary mt-8">Ir para as aulas</Link>
      </Box>
    );
  }
  if (s.status !== "PENDING") {
    return <Box><p>Este checkout expirou ou foi recusado.</p><Link href="/#planos" className="btn-primary mt-6">Tentar de novo</Link></Box>;
  }

  const automatic = s.billingMode === "pix_automatico";
  return (
    <Box>
      <p className="text-sm uppercase tracking-widest text-sage">{s.plan?.name}</p>
      <h1 className="mt-2 font-display text-3xl">{brl(s.priceCents)} <span className="text-lg text-ink/50">{INTERVAL[s.interval]?.per}</span></h1>
      <div className="mt-8">
        {s.checkout?.brcode ? <PixQr brcode={s.checkout.brcode} /> : <p className="animate-pulse py-24">Preparando o QR Code no banco...</p>}
      </div>
      <ol className="mt-8 space-y-2 text-left text-sm text-ink/70">
        <li>1. Abra o app do seu banco e escolha <b>Pix › Ler QR Code</b> (ou copia e cola).</li>
        {automatic ? (
          <>
            <li>2. Confira e <b>autorize o Pix Automático</b> de {brl(s.priceCents)} {INTERVAL[s.interval]?.label.toLowerCase()}.</li>
            <li>3. Você paga o 1º ciclo agora. A próxima cobrança será em {fmtDate(s.startsOn)}.</li>
          </>
        ) : (
          <li>2. Pague {brl(s.priceCents)}. Enviaremos o Pix das próximas renovações por e-mail.</li>
        )}
      </ol>
      {DEMO && (
        <button className="btn-ghost mt-6 w-full" onClick={() => api<SubView>("/demo/approve", { method: "POST" }).then(setView)}>
          Simular pagamento (demo)
        </button>
      )}
      <p className="mt-6 text-xs text-ink/50">Esta página atualiza sozinha quando o pagamento for confirmado. QR válido até {fmtDate(s.checkout?.expiresAt)}.</p>
    </Box>
  );
}

function Box({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-md py-16"><div className="card flex flex-col items-center p-8 text-center">{children}</div></div>;
}
