"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, DEMO } from "@/lib/api";
import type { PublicProduct } from "@/lib/products";
import { SERVICES, UNSURE } from "@/lib/services";
import { track } from "@/lib/track";

export function LeadForm({ products }: { products: PublicProduct[] }) {
  const params = useSearchParams();
  const fromUrl = params.get("servico") ?? "";
  const productFromUrl = params.get("produto");
  const [service, setService] = useState("");
  const [product, setProduct] = useState<PublicProduct | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!SERVICES.some((s) => s.key === fromUrl)) return;
    setService(fromUrl);
    setProduct(products.find((p) => p.slug === productFromUrl && p.service === fromUrl) ?? null);
    setSent(false);
  }, [fromUrl, productFromUrl, products]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (f.phone.replace(/\D/g, "").length < 10) { setError("Confira o WhatsApp: ele precisa ter o DDD."); return; }
    setBusy(true);
    setError(null);
    try {
      await api("/leads", { method: "POST", json: {
        name: f.name, phone: f.phone, email: f.email, message: f.message, service: f.service, website: f.website,
        consent: f.consent === "on", ...(product ? { product: product.slug } : {}),
      } });
      track("Lead", { content_name: product?.name ?? f.service });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível enviar. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="card flex min-h-80 flex-col items-center justify-center !p-10 text-center" role="status">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-sage text-sand">
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </span>
        <p className="mt-6 font-display text-3xl">Pedido recebido</p>
        <p className="mt-3 max-w-sm text-ink/70">O Guilherme vai responder pelo WhatsApp que você informou.</p>
        {DEMO && <p className="mt-6 rounded-xl bg-sage/10 p-3 text-sm text-ink/75">Demonstração: nada foi enviado de verdade. O pedido aparece no painel do Guilherme, em Contatos, só neste navegador.</p>}
        <button className="mt-6 text-sm text-sage underline underline-offset-4" onClick={() => setSent(false)}>Enviar outro pedido</button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-4 sm:!p-8">
      <div>
        <label className="label" htmlFor="service">O que você procura?</label>
        <select className="input" id="service" name="service" required value={service} onChange={(e) => { setService(e.target.value); setProduct(null); }}>
          <option value="" disabled>Escolha um serviço</option>
          {SERVICES.map((s) => <option key={s.key} value={s.key}>{s.title}</option>)}
          <option value={UNSURE.key}>{UNSURE.title}</option>
        </select>
        {product && (
          <p className="mt-2 inline-flex items-center gap-2 rounded-full border border-sage/40 bg-sage/10 py-1 pr-1.5 pl-3 text-sm">
            {product.name}
            <button type="button" className="grid h-6 w-6 place-items-center rounded-full text-ink/60 hover:bg-ink/10 hover:text-ink" aria-label={`Remover ${product.name}`} onClick={() => setProduct(null)}>✕</button>
          </p>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="name">Seu nome</label><input className="input" id="name" name="name" required minLength={2} maxLength={140} autoComplete="name" /></div>
        <div><label className="label" htmlFor="phone">WhatsApp</label><input className="input" id="phone" name="phone" required type="tel" inputMode="tel" maxLength={20} placeholder="(62) 99999-9999" autoComplete="tel" /></div>
      </div>
      <div><label className="label" htmlFor="email">E-mail (opcional)</label><input className="input" id="email" name="email" type="email" maxLength={200} autoComplete="email" /></div>
      <div>
        <label className="label" htmlFor="message">Mensagem (opcional)</label>
        <textarea className="input min-h-28" id="message" name="message" maxLength={1000} placeholder="Para quem é, cidade ou bairro, melhor horário..." />
        <p className="mt-1 text-xs text-ink/60">Não envie laudos nem detalhes de saúde por aqui. Isso fica para a conversa com o Guilherme.</p>
      </div>
      {/* armadilha para robos: pessoas nao veem este campo */}
      <div aria-hidden className="absolute -left-[9999px]"><label>Site<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label className="flex gap-3 text-sm text-ink/70">
        <input type="checkbox" name="consent" required className="mt-1" />
        <span>Aceito que meus dados sejam usados para responder este pedido, conforme a <Link href="/privacidade" target="_blank" className="text-sage underline">política de privacidade</Link>.</span>
      </label>
      {error && <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? "Enviando..." : "Enviar pedido"}</button>
    </form>
  );
}
