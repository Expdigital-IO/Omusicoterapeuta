"use client";
import Link from "next/link";
import { useState } from "react";
import { whatsappLink } from "@/components/whatsapp";
import { api, DEMO } from "@/lib/api";
import type { PublicProduct } from "@/lib/products";
import { SERVICES } from "@/lib/services";
import { track } from "@/lib/track";

/** Conversa com o Guilherme: usada nos servicos sem compra online e por quem quer falar antes de contratar. */
export function LeadForm({ service, product, onBack }: { service: string; product?: PublicProduct; onBack?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const subject = product?.name ?? SERVICES.find((s) => s.key === service)?.title;
  const wa = whatsappLink(`Olá, Guilherme! Vim pelo site e quero falar sobre ${subject ?? "os atendimentos"}.`);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (f.phone.replace(/\D/g, "").length < 10) { setError("Confira o WhatsApp: ele precisa ter o DDD."); return; }
    setBusy(true);
    setError(null);
    try {
      await api("/leads", { method: "POST", json: {
        name: f.name, phone: f.phone, message: f.message, website: f.website, service,
        consent: f.consent === "on", ...(product ? { product: product.slug } : {}),
      } });
      track("Lead", { content_name: subject ?? service });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível enviar. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="flex min-h-80 flex-col items-center justify-center text-center" role="status">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-sage text-sand">
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </span>
        <p className="mt-6 font-display text-3xl">Mensagem recebida</p>
        <p className="mt-3 max-w-sm text-ink/80">O Guilherme vai responder pelo WhatsApp que você informou.</p>
        {DEMO && <p className="mt-6 rounded-xl bg-mint/45 p-3 text-sm text-ink/80">Demonstração: nada foi enviado de verdade. A mensagem aparece no painel do Guilherme, em Contatos, só neste navegador.</p>}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="anim-fadeup space-y-4">
      <div>
        <h2 className="font-display text-2xl">Fale com o Guilherme</h2>
        <p className="mt-1 text-sm text-ink/70">{subject ? <>Sobre <span className="text-sage">{subject}</span>. Ele responde pelo WhatsApp.</> : "Conte o que você procura. Ele responde pelo WhatsApp."}</p>
      </div>
      <div><label className="label" htmlFor="name">Seu nome</label><input className="input" id="name" name="name" required minLength={2} maxLength={140} autoComplete="name" /></div>
      <div><label className="label" htmlFor="phone">WhatsApp</label><input className="input" id="phone" name="phone" required type="tel" inputMode="tel" maxLength={20} placeholder="(62) 99999-9999" autoComplete="tel" /></div>
      <div>
        <label className="label" htmlFor="message">Mensagem (opcional)</label>
        <textarea className="input min-h-24" id="message" name="message" maxLength={1000} placeholder={service === "coro-terapeutico" || service === "consultoria" ? "Nome da empresa ou instituição, cidade e tamanho do grupo..." : "Para quem é, cidade ou bairro, melhor horário..."} />
        <p className="mt-1 text-xs text-ink/70">Não envie laudos nem detalhes de saúde por aqui.</p>
      </div>
      {/* armadilha para robos: pessoas nao veem este campo */}
      <div aria-hidden className="absolute -left-[9999px]"><label>Site<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label className="flex gap-3 text-sm text-ink/80">
        <input type="checkbox" name="consent" required className="mt-1" />
        <span>Aceito que meus dados sejam usados para responder esta mensagem, conforme a <Link href="/privacidade" target="_blank" className="text-sage underline">política de privacidade</Link>.</span>
      </label>
      {error && <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm text-red-700">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? "Enviando..." : "Enviar mensagem"}</button>
      {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn-ghost w-full">Chamar no WhatsApp</a>}
      {onBack && <p className="text-center"><button type="button" onClick={onBack} className="min-h-10 text-sm text-ink/80 underline decoration-sage/50 underline-offset-4 hover:text-ink">Voltar aos preços</button></p>}
    </form>
  );
}
