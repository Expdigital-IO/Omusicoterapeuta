"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, brl, fmtDate } from "@/lib/api";

type Dash = { active: number; pastDue: number; pending: number; canceled: number; mrrCents: number; revenueLast30dCents: number; unprocessedEvents: number; bipaMode: string; billingMode: string };
type Row = { id: string; status: string; plan: string; priceCents: number; interval: string; currentPeriodEnd: string | null; createdAt: string; bipaStatus: string | null; student: { name: string; email: string; phone: string | null } };
type Lesson = { id: string; slug: string; title: string; module: string; published: boolean; isFree: boolean; videoUrl: string | null; summary: string; body: string; sortOrder: number };
type Ev = { id: string; type: string; source: string; receivedAt: string; processedAt: string | null; lastError: string | null };

const STATUS_PT: Record<string, string> = { ACTIVE: "Ativa", PAST_DUE: "Inadimplente", PENDING: "Aguardando Pix", CANCELED: "Cancelada", EXPIRED: "Encerrada" };

export default function Admin() {
  const router = useRouter();
  const [tab, setTab] = useState<"assinantes" | "aulas" | "eventos">("assinantes");
  const [dash, setDash] = useState<Dash | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [events, setEvents] = useState<Ev[]>([]);

  const load = useCallback(async () => {
    try {
      const [d, s, l, e] = await Promise.all([
        api<Dash>("/admin/dashboard"), api<{ subscriptions: Row[] }>("/admin/subscriptions"),
        api<{ lessons: Lesson[] }>("/admin/lessons"), api<{ events: Ev[] }>("/admin/events"),
      ]);
      setDash(d); setRows(s.subscriptions); setLessons(l.lessons); setEvents(e.events);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) router.replace("/entrar?next=/admin");
    }
  }, [router]);
  useEffect(() => { void load(); }, [load]);

  if (!dash) return <p className="py-16 animate-pulse">Carregando...</p>;
  const mock = dash.bipaMode === "mock";

  return (
    <div className="py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-4xl">Painel</h1>
        <span className={`rounded-full px-3 py-1 text-xs ${mock ? "bg-amber-500/15 text-amber-300" : "bg-emerald-500/15 text-emerald-300"}`}>
          Bipa: {mock ? "SIMULAÇÃO (sem dinheiro real)" : "produção"} · {dash.billingMode === "pix_automatico" ? "Pix Automático" : "Pix por ciclo"}
        </span>
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="MRR" value={brl(dash.mrrCents)} />
        <Stat label="Receita 30 dias" value={brl(dash.revenueLast30dCents)} />
        <Stat label="Ativas" value={dash.active} />
        <Stat label="Inadimplentes" value={dash.pastDue} />
        <Stat label="Aguardando Pix" value={dash.pending} />
        <Stat label="Eventos pendentes" value={dash.unprocessedEvents} />
      </div>

      <div className="mt-10 flex gap-2">
        {(["assinantes", "aulas", "eventos"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-full px-4 py-2 text-sm capitalize ${tab === t ? "bg-ink text-sand" : "bg-surface"}`}>{t}</button>
        ))}
      </div>

      {tab === "assinantes" && (
        <div className="card mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-ink/50"><tr><th className="py-2">Aluno</th><th>Plano</th><th>Status</th><th>Acesso até</th><th>Bipa</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-ink/5 align-top">
                  <td className="py-3"><div className="font-medium">{r.student.name}</div><div className="text-ink/50">{r.student.email}{r.student.phone && ` · ${r.student.phone}`}</div></td>
                  <td>{r.plan}<div className="text-ink/50">{brl(r.priceCents)}</div></td>
                  <td>{STATUS_PT[r.status] ?? r.status}</td>
                  <td>{fmtDate(r.currentPeriodEnd)}</td>
                  <td className="text-xs text-ink/50">{r.bipaStatus}</td>
                  <td className="space-x-2 whitespace-nowrap text-xs">
                    <Act onClick={async () => { await api(`/admin/subscriptions/${r.id}/sync`, { method: "POST" }); await load(); }}>sincronizar</Act>
                    {mock && <MockActions id={r.id} onDone={load} />}
                  </td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={6} className="py-4 text-ink/50">Nenhuma assinatura ainda.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {tab === "aulas" && <LessonsAdmin lessons={lessons} onChange={load} />}

      {tab === "eventos" && (
        <div className="card mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-ink/50"><tr><th className="py-2">Recebido</th><th>Tipo</th><th>Origem</th><th>Processado</th><th>Erro</th></tr></thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id} className="border-t border-ink/5"><td className="py-2">{new Date(e.receivedAt).toLocaleString("pt-BR")}</td><td className="font-mono text-xs">{e.type}</td><td>{e.source}</td><td>{e.processedAt ? "✓" : "…"}</td><td className="text-xs text-red-400">{e.lastError}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="card !p-4"><p className="text-xs text-ink/50">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p></div>;
}
function Act({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className="rounded-full bg-sand px-2 py-1 hover:bg-sand-dark">{children}</button>;
}
function MockActions({ id, onDone }: { id: string; onDone: () => void }) {
  const run = async (a: string) => { await api(`/admin/mock/${id}/${a}`, { method: "POST" }).catch((e) => alert(e.message)); onDone(); };
  return (
    <>
      <Act onClick={() => run("authorize")}>sim: autorizou</Act>
      <Act onClick={() => run("pay-charge")}>sim: pagou cobrança</Act>
      <Act onClick={() => run("charge-settled")}>sim: renovou</Act>
      <Act onClick={() => run("charge-failed")}>sim: falhou</Act>
    </>
  );
}

function LessonsAdmin({ lessons, onChange }: { lessons: Lesson[]; onChange: () => void }) {
  const [editing, setEditing] = useState<Partial<Lesson> | null>(null);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const payload = {
      slug: String(f.get("slug")), title: String(f.get("title")), module: String(f.get("module")),
      summary: String(f.get("summary")), body: String(f.get("body")), videoUrl: String(f.get("videoUrl")) || null,
      sortOrder: Number(f.get("sortOrder") || 0), isFree: f.get("isFree") === "on", published: f.get("published") === "on",
    };
    try {
      if (editing?.id) await api(`/admin/lessons/${editing.id}`, { method: "PUT", json: payload });
      else await api("/admin/lessons", { method: "POST", json: payload });
      setEditing(null); onChange();
    } catch (err) { alert(err instanceof Error ? err.message : "Erro"); }
  }
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      <div className="card">
        <div className="flex items-center justify-between"><h2 className="font-semibold">Aulas</h2><button className="btn-ghost !py-1 text-sm" onClick={() => setEditing({})}>Nova aula</button></div>
        <ul className="mt-4 divide-y divide-ink/5 text-sm">
          {lessons.map((l) => (
            <li key={l.id} className="flex items-center justify-between py-2">
              <span><span className="text-ink/50">{l.module} · </span>{l.title} {!l.published && <em className="text-ink/40">(rascunho)</em>}</span>
              <button className="text-sage underline" onClick={() => setEditing(l)}>editar</button>
            </li>
          ))}
        </ul>
      </div>
      {editing && (
        <form key={editing.id ?? "new"} onSubmit={save} className="card space-y-3 text-sm">
          <input className="input" name="title" placeholder="Título" defaultValue={editing.title} required />
          <input className="input" name="slug" placeholder="slug-da-aula" defaultValue={editing.slug} required pattern="[a-z0-9-]+" />
          <input className="input" name="module" placeholder="Módulo" defaultValue={editing.module ?? "Geral"} />
          <input className="input" name="videoUrl" placeholder="URL do video (YouTube não listado, Vimeo, Panda...)" defaultValue={editing.videoUrl ?? ""} />
          <input className="input" name="summary" placeholder="Resumo" defaultValue={editing.summary} />
          <textarea className="input min-h-32" name="body" placeholder="Texto / material de apoio" defaultValue={editing.body} />
          <input className="input" name="sortOrder" type="number" placeholder="Ordem" defaultValue={editing.sortOrder ?? 0} />
          <label className="flex gap-2"><input type="checkbox" name="isFree" defaultChecked={editing.isFree} /> Aula gratuita (degustação)</label>
          <label className="flex gap-2"><input type="checkbox" name="published" defaultChecked={editing.published} /> Publicada</label>
          <div className="flex gap-2"><button className="btn-primary">Salvar</button><button type="button" className="btn-ghost" onClick={() => setEditing(null)}>Cancelar</button></div>
        </form>
      )}
    </div>
  );
}
