"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { PixQr } from "@/components/pix-qr";
import { api, brl, DEMO } from "@/lib/api";
import { CONTRACT_PER, OPTION_LABEL, UNIT_LABEL, type OptionKind, type PriceUnit, type PublicProduct } from "@/lib/products";
import { track, trackOnce } from "@/lib/track";

type Order = {
  id: string; code: string; service: string; productName: string; kind: OptionKind; unit: PriceUnit | null; sessions: number | null;
  quantity: number; amountCents: number; status: string; brcode: string | null; expiresAt: string | null;
};

export default function BuyPage() {
  const { produto } = useParams<{ produto: string }>();
  const params = useSearchParams();
  const orderId = params.get("pedido");
  const kind = params.get("opcao")?.toUpperCase();
  const [product, setProduct] = useState<PublicProduct | null>();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (orderId) return;
    api<{ products: PublicProduct[] }>("/products").then((r) => setProduct(r.products.find((p) => p.slug === produto) ?? null)).catch((e) => setError(e.message));
  }, [produto, orderId]);

  const refresh = useCallback(() => api<{ order: Order }>(`/orders/${orderId}`).then((r) => setOrder(r.order)), [orderId]);
  useEffect(() => { if (orderId) refresh().catch((e) => setError(e.message)); }, [orderId, refresh]);
  // Confere o pagamento enquanto o Pix esta aberto
  const pending = order?.status === "PENDING";
  useEffect(() => {
    if (!pending || !orderId) return;
    const t = setInterval(() => refresh().catch(() => undefined), 4000);
    return () => clearInterval(t);
  }, [pending, orderId, refresh]);

  const back = <Link href="/atendimentos" className="btn-ghost mt-6">Ver os atendimentos</Link>;
  if (error) return <Box><p className="text-red-300">{error}</p>{back}</Box>;
  if (orderId) return order ? <Payment order={order} slug={produto} onPaid={refresh} /> : <Box><p className="animate-pulse">Carregando seu pedido...</p></Box>;
  if (product === undefined) return <Box><p className="animate-pulse">Carregando...</p></Box>;
  const option = product?.options.find((o) => o.kind === kind && o.priceCents !== null) ?? product?.options.find((o) => o.priceCents !== null);
  if (!product || !option) return <Box><p>Este atendimento não está à venda pelo site.</p><Link href={`/atendimentos?servico=${product?.service ?? "nao-sei"}`} className="btn-primary mt-6">Falar com o Guilherme</Link></Box>;
  return <OrderForm product={product} option={{ ...option, priceCents: option.priceCents! }} />;
}

function OrderForm({ product, option: o }: { product: PublicProduct; option: PublicProduct["options"][number] & { priceCents: number } }) {
  const perPerson = o.unit === "PER_PERSON";
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (f.phone.replace(/\D/g, "").length < 10) { setError("Confira o WhatsApp: ele precisa ter o DDD."); return; }
    setBusy(true);
    setError(null);
    try {
      const { order } = await api<{ order: Order }>("/orders", { method: "POST", json: {
        product: product.slug, kind: o.kind, quantity, name: f.name, phone: f.phone, email: f.email, message: f.message, consent: f.consent === "on",
      } });
      track("InitiateCheckout", { value: order.amountCents / 100, currency: "BRL", content_name: product.name });
      // O pedido fica no endereco: recarregar a pagina ou voltar depois mostra o mesmo Pix.
      window.history.replaceState(null, "", `?pedido=${order.id}`);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível gerar o Pix. Tente de novo.");
      setBusy(false);
    }
  }

  const step = (n: number) => setQuantity((q) => Math.min(50, Math.max(1, q + n)));
  return (
    <div className="mx-auto max-w-md py-12 sm:py-16">
      <form onSubmit={onSubmit} className="card space-y-5 sm:!p-8">
        <div className="text-center">
          <p className="text-sm uppercase tracking-widest text-sage">{product.name}</p>
          <h1 className="mt-2 font-display text-4xl">{brl(o.priceCents * quantity)}</h1>
          <p className="mt-2 text-sm text-ink/60">
            {[OPTION_LABEL[o.kind], o.sessions && `${o.sessions} sessões`, CONTRACT_PER[o.kind] && "pagamento único", o.unit && !perPerson && UNIT_LABEL[o.unit]].filter(Boolean).join(" · ")}
          </p>
        </div>
        {perPerson && (
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-ink/10 p-4">
            <div><p className="font-medium">Quantas pessoas?</p><p className="text-sm text-ink/55">{brl(o.priceCents)} por pessoa</p></div>
            <div className="flex items-center gap-1">
              <button type="button" className="grid h-11 w-11 place-items-center rounded-full border border-ink/15 text-lg disabled:opacity-40" disabled={quantity <= 1} onClick={() => step(-1)} aria-label="Uma pessoa a menos">−</button>
              <output className="w-9 text-center text-lg" aria-live="polite">{quantity}</output>
              <button type="button" className="grid h-11 w-11 place-items-center rounded-full border border-ink/15 text-lg" onClick={() => step(1)} aria-label="Mais uma pessoa">+</button>
            </div>
          </div>
        )}
        <div><label className="label" htmlFor="name">Seu nome</label><input className="input" id="name" name="name" required minLength={2} maxLength={140} autoComplete="name" /></div>
        <div>
          <label className="label" htmlFor="phone">WhatsApp</label>
          <input className="input" id="phone" name="phone" required type="tel" inputMode="tel" maxLength={20} placeholder="(62) 99999-9999" autoComplete="tel" />
          <p className="mt-1 text-xs text-ink/50">É por aqui que o Guilherme combina o dia e o horário.</p>
        </div>
        <div><label className="label" htmlFor="email">E-mail</label><input className="input" id="email" name="email" type="email" required maxLength={200} autoComplete="email" /></div>
        <div>
          <label className="label" htmlFor="message">Algum recado? (opcional)</label>
          <textarea className="input min-h-20" id="message" name="message" maxLength={500} placeholder="Cidade, bairro, melhor horário..." />
        </div>
        <label className="flex gap-3 text-sm text-ink/70">
          <input type="checkbox" name="consent" required className="mt-1" />
          <span>Li e aceito os <Link href="/termos" target="_blank" className="text-sage underline">termos de uso</Link> e a <Link href="/privacidade" target="_blank" className="text-sage underline">política de privacidade</Link>.</span>
        </label>
        {error && <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        <button className="btn-primary w-full text-base" disabled={busy}>{busy ? "Gerando seu Pix..." : `Pagar ${brl(o.priceCents * quantity)} com Pix`}</button>
        <p className="text-center text-xs text-ink/45">Pix pela Bipa · sem renovação automática</p>
      </form>
      <p className="mt-6 text-center text-sm"><Link href={`/atendimentos?servico=${product.service}`} className="text-ink/60 underline underline-offset-4 hover:text-ink">Voltar aos atendimentos</Link></p>
    </div>
  );
}

function Payment({ order: o, slug, onPaid }: { order: Order; slug: string; onPaid: () => Promise<unknown> }) {
  if (o.status === "PAID") {
    trackOnce(`order:${o.id}`, "Purchase", { value: o.amountCents / 100, currency: "BRL", content_name: o.productName });
    return (
      <Box>
        <span className="grid h-16 w-16 place-items-center rounded-full bg-sage text-sand">
          <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </span>
        <h1 className="mt-6 font-display text-3xl">Pagamento confirmado</h1>
        <p className="mt-3 text-ink/70">O Guilherme vai chamar você no WhatsApp para combinar o dia e o horário.</p>
        <dl className="mt-6 w-full space-y-2 border-t border-ink/10 pt-5 text-left text-sm">
          <Line t="Atendimento" d={`${o.productName}, ${OPTION_LABEL[o.kind].toLowerCase()}`} />
          {o.quantity > 1 && <Line t="Pessoas" d={String(o.quantity)} />}
          <Line t="Valor pago" d={brl(o.amountCents)} />
          <Line t="Pedido" d={o.code} />
        </dl>
        {DEMO && <p className="mt-6 rounded-xl bg-sage/10 p-3 text-sm text-ink/75">Demonstração: nada foi cobrado. A venda aparece no painel do Guilherme, em Pedidos, só neste navegador.</p>}
      </Box>
    );
  }
  if (o.status !== "PENDING") {
    return <Box><p>Este Pix venceu ou foi cancelado. Nada foi cobrado.</p><Link href={`/comprar/${slug}?opcao=${o.kind.toLowerCase()}`} className="btn-primary mt-6">Gerar um novo Pix</Link></Box>;
  }
  return (
    <Box>
      <p className="text-sm uppercase tracking-widest text-sage">{o.productName}</p>
      <h1 className="mt-2 font-display text-4xl">{brl(o.amountCents)}</h1>
      <p className="mt-2 text-sm text-ink/60">{[OPTION_LABEL[o.kind], o.sessions && `${o.sessions} sessões`, o.quantity > 1 && `${o.quantity} pessoas`].filter(Boolean).join(" · ")}</p>
      <div className="mt-8">{o.brcode && <PixQr brcode={o.brcode} />}</div>
      <ol className="mt-8 space-y-2 text-left text-sm text-ink/70">
        <li>1. Abra o app do seu banco e escolha <b>Pix › Ler QR Code</b> (ou copia e cola).</li>
        <li>2. Confira o valor e pague. É uma cobrança só, sem renovação.</li>
        <li>3. O Guilherme chama você no WhatsApp para marcar.</li>
      </ol>
      {DEMO && <button className="btn-ghost mt-6 w-full" onClick={() => void api("/demo/approve", { method: "POST", json: { order: o.id } }).then(onPaid)}>Simular pagamento (demo)</button>}
      <p className="mt-6 text-xs text-ink/50">Esta página atualiza sozinha quando o pagamento for confirmado.{o.expiresAt && ` QR Code válido até ${new Date(o.expiresAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}.`} Pedido {o.code}.</p>
    </Box>
  );
}

const Line = ({ t, d }: { t: string; d: string }) => <div className="flex justify-between gap-4"><dt className="flex-none text-ink/50">{t}</dt><dd className="text-right">{d}</dd></div>;

function Box({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-md py-12 sm:py-16"><div className="card flex flex-col items-center p-8 text-center">{children}</div></div>;
}
