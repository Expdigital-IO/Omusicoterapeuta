"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api, DEMO } from "@/lib/api";
import { track } from "@/lib/track";
import { LESSONS } from "@/lib/features";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const home = LESSONS ? "/minha-conta" : "/admin";
  const rawNext = params.get("next") ?? home;
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : home;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try {
      const payload: Record<string, unknown> = { ...f };
      if (mode === "signup") { payload.acceptTerms = f.acceptTerms === "on"; payload.marketingOptIn = f.marketingOptIn === "on"; if (!f.phone) delete payload.phone; }
      await api(mode === "login" ? "/auth/login" : "/auth/signup", { method: "POST", json: payload });
      if (mode === "signup") track("CompleteRegistration");
      router.push(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro");
    } finally {
      setBusy(false);
    }
  }

  const other = mode === "login" ? "/cadastro" : "/entrar";
  return (
    <div className="mx-auto max-w-md py-16">
      <h1 className="font-display text-4xl">{mode === "login" ? "Entrar" : "Criar conta"}</h1>
      <form onSubmit={onSubmit} className="card mt-8 space-y-4">
        {mode === "signup" && (
          <>
            <div><label className="label" htmlFor="name">Nome completo</label><input className="input" id="name" name="name" required minLength={3} autoComplete="name" /></div>
            <div>
              <label className="label" htmlFor="taxId">CPF</label>
              <input className="input" id="taxId" name="taxId" required inputMode="numeric" placeholder="000.000.000-00" />
              <p className="mt-1 text-xs text-ink/70">Exigido pelo Pix Automático: o banco mostra a autorização no nome do titular.</p>
            </div>
            <div><label className="label" htmlFor="phone">WhatsApp</label><input className="input" id="phone" name="phone" inputMode="tel" placeholder="(11) 99999-9999" autoComplete="tel" /></div>
          </>
        )}
        <div><label className="label" htmlFor="email">E-mail</label><input className="input" id="email" name="email" type="email" required autoComplete="email" /></div>
        <div><label className="label" htmlFor="password">Senha</label><input className="input" id="password" name="password" type="password" required minLength={mode === "signup" ? 8 : 1} autoComplete={mode === "login" ? "current-password" : "new-password"} /></div>
        {mode === "signup" && (
          <div className="space-y-2 text-sm text-ink/80">
            <label className="flex gap-3"><input type="checkbox" name="acceptTerms" required className="mt-1" />
              <span>Li e aceito os <Link href="/termos" target="_blank" className="text-sage underline">termos de uso</Link> e a <Link href="/privacidade" target="_blank" className="text-sage underline">política de privacidade</Link>.</span></label>
            <label className="flex gap-3"><input type="checkbox" name="marketingOptIn" className="mt-1" /><span>Quero receber novidades e conteúdos por e-mail.</span></label>
          </div>
        )}
        {DEMO && <p className="rounded-xl bg-mint/45 p-3 text-sm text-ink/80">{LESSONS ? "Demonstração: qualquer e-mail e senha funcionam. Use um e-mail com \"admin\" para ver o painel." : "Demonstração: use qualquer senha e um e-mail com \"admin\" para ver o painel."}</p>}
        {mode === "login" && <p className="text-right text-sm"><Link href="/esqueci-senha" className="text-ink/75 hover:text-sage">Esqueci minha senha</Link></p>}
        {error && <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-700">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Aguarde..." : mode === "login" ? "Entrar" : "Criar conta"}</button>
      </form>
      {LESSONS ? (
        <p className="mt-6 text-center text-sm text-ink/75">
          {mode === "login" ? "Ainda não tem conta? " : "Já tem conta? "}
          <Link className="text-sage underline" href={`${other}?next=${encodeURIComponent(next)}`}>{mode === "login" ? "Criar conta" : "Entrar"}</Link>
        </p>
      ) : (
        <p className="mt-6 text-center text-sm text-ink/75">
          Área do Guilherme. Comprou um atendimento mensal? Veja em <Link className="text-sage underline" href="/contrato">Meu contrato mensal</Link>.
        </p>
      )}
    </div>
  );
}
