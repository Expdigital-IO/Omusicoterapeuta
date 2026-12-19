"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const rawNext = params.get("next") ?? "/minha-conta";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/minha-conta";
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try {
      await api(mode === "login" ? "/auth/login" : "/auth/signup", { method: "POST", json: f });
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
              <p className="mt-1 text-xs text-ink/50">Exigido pelo Pix Automático: o banco mostra a autorização no nome do titular.</p>
            </div>
            <div><label className="label" htmlFor="phone">WhatsApp</label><input className="input" id="phone" name="phone" inputMode="tel" placeholder="(11) 99999-9999" autoComplete="tel" /></div>
          </>
        )}
        <div><label className="label" htmlFor="email">E-mail</label><input className="input" id="email" name="email" type="email" required autoComplete="email" /></div>
        <div><label className="label" htmlFor="password">Senha</label><input className="input" id="password" name="password" type="password" required minLength={mode === "signup" ? 8 : 1} autoComplete={mode === "login" ? "current-password" : "new-password"} /></div>
        {error && <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-400">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Aguarde..." : mode === "login" ? "Entrar" : "Criar conta"}</button>
      </form>
      <p className="mt-6 text-center text-sm text-ink/60">
        {mode === "login" ? "Ainda não tem conta? " : "Já tem conta? "}
        <Link className="text-sage underline" href={`${other}?next=${encodeURIComponent(next)}`}>{mode === "login" ? "Criar conta" : "Entrar"}</Link>
      </p>
    </div>
  );
}
