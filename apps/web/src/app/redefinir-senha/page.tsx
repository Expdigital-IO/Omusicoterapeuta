"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api } from "@/lib/api";

function Reset() {
  const token = useSearchParams().get("token") ?? "";
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (done) return <div className="card mt-8"><p>Senha alterada. Já pode entrar com a nova senha.</p><Link href="/entrar" className="btn-primary mt-6">Entrar</Link></div>;
  return (
    <form className="card mt-8 space-y-4" onSubmit={async (e) => {
      e.preventDefault(); setError(null);
      const f = new FormData(e.currentTarget);
      if (f.get("password") !== f.get("confirm")) { setError("As senhas não conferem"); return; }
      try { await api("/account/password/reset", { method: "POST", json: { token, password: f.get("password") } }); setDone(true); }
      catch (err) { setError(err instanceof Error ? err.message : "Erro"); }
    }}>
      <div><label className="label" htmlFor="password">Nova senha</label><input className="input" id="password" name="password" type="password" minLength={8} required autoComplete="new-password" /></div>
      <div><label className="label" htmlFor="confirm">Repita a senha</label><input className="input" id="confirm" name="confirm" type="password" minLength={8} required autoComplete="new-password" /></div>
      {error && <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-400">{error} {error.includes("expirado") && <Link className="underline" href="/esqueci-senha">Pedir novo link</Link>}</p>}
      <button className="btn-primary w-full">Salvar nova senha</button>
    </form>
  );
}

export default function Page() {
  return <div className="mx-auto max-w-md py-16"><h1 className="font-display text-4xl">Nova senha</h1><Suspense><Reset /></Suspense></div>;
}
