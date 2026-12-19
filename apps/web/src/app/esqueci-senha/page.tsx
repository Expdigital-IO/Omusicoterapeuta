"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";

export default function Forgot() {
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="mx-auto max-w-md py-16">
      <h1 className="font-display text-4xl">Esqueci minha senha</h1>
      {sent ? (
        <div className="card mt-8"><p>{sent}</p><Link href="/entrar" className="btn-ghost mt-6">Voltar para entrar</Link></div>
      ) : (
        <form className="card mt-8 space-y-4" onSubmit={async (e) => {
          e.preventDefault(); setBusy(true);
          const email = String(new FormData(e.currentTarget).get("email"));
          try { const r = await api<{ message: string }>("/account/password/forgot", { method: "POST", json: { email } }); setSent(r.message); }
          catch (err) { setSent(err instanceof Error ? err.message : "Erro"); }
          finally { setBusy(false); }
        }}>
          <p className="text-sm text-ink/60">Informe o e-mail da sua conta. Enviaremos um link para criar uma nova senha.</p>
          <div><label className="label" htmlFor="email">E-mail</label><input className="input" id="email" name="email" type="email" required autoComplete="email" /></div>
          <button className="btn-primary w-full" disabled={busy}>{busy ? "Enviando..." : "Enviar link"}</button>
        </form>
      )}
    </div>
  );
}
