"use client";
import { useEffect, useState } from "react";
import { api, BASE, downloadHref, type User } from "@/lib/api";
import { LESSONS } from "@/lib/features";

export function AccountSettings() {
  const [user, setUser] = useState<(User & { phone?: string | null }) | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { api<{ user: User }>("/auth/me").then((r) => setUser(r.user)); }, []);
  if (!user) return null;
  const say = (ok: boolean, text: string) => setMsg({ ok, text });

  return (
    <div className="mt-10 grid gap-6 md:grid-cols-2">
      {msg && <p className={`md:col-span-2 rounded-xl p-3 text-sm ${msg.ok ? "bg-emerald-500/10 text-emerald-200" : "bg-red-500/10 text-red-300"}`}>{msg.text}</p>}
      <form className="card space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        try { await api("/account/profile", { method: "PUT", json: { name: f.get("name"), phone: f.get("phone") } }); say(true, "Dados atualizados."); }
        catch (err) { say(false, err instanceof Error ? err.message : "Erro"); }
      }}>
        <h2 className="text-lg font-semibold">Meus dados</h2>
        <div><label className="label" htmlFor="pname">Nome</label><input className="input" id="pname" name="name" defaultValue={user.name} minLength={3} /></div>
        <div><label className="label" htmlFor="pphone">WhatsApp</label><input className="input" id="pphone" name="phone" defaultValue={user.phone ?? ""} inputMode="tel" /></div>
        <p className="text-xs text-ink/45">E-mail: {user.email}</p>
        <button className="btn-ghost">Salvar</button>
      </form>
      <form className="card space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        try { await api("/account/password/change", { method: "POST", json: { current: f.get("current"), password: f.get("password") } }); form.reset(); say(true, "Senha alterada."); }
        catch (err) { say(false, err instanceof Error ? err.message : "Erro"); }
      }}>
        <h2 className="text-lg font-semibold">Trocar senha</h2>
        <div><label className="label" htmlFor="cur">Senha atual</label><input className="input" id="cur" name="current" type="password" required autoComplete="current-password" /></div>
        <div><label className="label" htmlFor="npw">Nova senha</label><input className="input" id="npw" name="password" type="password" minLength={8} required autoComplete="new-password" /></div>
        <button className="btn-ghost">Alterar senha</button>
      </form>
      <div className="card md:col-span-2">
        <h2 className="text-lg font-semibold">Privacidade</h2>
        <p className="mt-1 text-sm text-ink/60">Seus direitos pela LGPD. Veja a <a href={`${BASE}/privacidade`} className="text-sage underline">política de privacidade</a>.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a className="btn-ghost" href={downloadHref("/api/account/export")}>Baixar meus dados</a>
          {/* a conta de administrador nao pode ser excluida por aqui */}
          {LESSONS && <button className="btn-ghost text-red-300" onClick={async () => {
            const pw = prompt("Isto cancela sua assinatura e apaga seus dados pessoais. Não dá para desfazer.\n\nDigite sua senha para confirmar:");
            if (!pw) return;
            try { await api("/account/delete", { method: "POST", json: { password: pw } }); location.href = `${BASE}/`; }
            catch (err) { say(false, err instanceof Error ? err.message : "Erro"); }
          }}>Excluir minha conta</button>}
        </div>
      </div>
    </div>
  );
}
