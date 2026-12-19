"use client";
import { useEffect, useState } from "react";
import { PageTitle } from "@/components/admin/shell";
import { api } from "@/lib/api";

type Lesson = { id: string; slug: string; title: string; module: string; published: boolean; isFree: boolean; videoUrl: string | null; summary: string; body: string; sortOrder: number };
const slugify = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default function Lessons() {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [editing, setEditing] = useState<Partial<Lesson> | null>(null);
  const load = () => api<{ lessons: Lesson[] }>("/admin/lessons").then((r) => setLessons(r.lessons));
  useEffect(() => { void load(); }, []);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const title = String(f.get("title"));
    const payload = {
      slug: String(f.get("slug")) || slugify(title), title, module: String(f.get("module")) || "Geral",
      summary: String(f.get("summary")), body: String(f.get("body")), videoUrl: String(f.get("videoUrl")) || null,
      sortOrder: Number(f.get("sortOrder") || 0), isFree: f.get("isFree") === "on", published: f.get("published") === "on",
    };
    try {
      if (editing?.id) await api(`/admin/lessons/${editing.id}`, { method: "PUT", json: payload });
      else await api("/admin/lessons", { method: "POST", json: payload });
      setEditing(null); await load();
    } catch (err) { alert(err instanceof Error ? err.message : "Erro"); }
  }

  const modules = [...new Set(lessons.map((l) => l.module))];
  return (
    <>
      <PageTitle title="Aulas" sub={`${lessons.filter((l) => l.published).length} publicadas · ${lessons.length} no total`} actions={<button className="btn-primary !py-2 text-sm" onClick={() => setEditing({})}>Nova aula</button>} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {modules.map((m) => (
            <div key={m} className="card">
              <h2 className="mb-2 text-xs uppercase tracking-wide text-sage">{m}</h2>
              <ul className="divide-y divide-ink/5 text-sm">
                {lessons.filter((l) => l.module === m).map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0 truncate">{l.title} {l.isFree && <span className="text-xs text-sage">grátis</span>} {!l.published && <em className="text-xs text-ink/40">rascunho</em>}</span>
                    <span className="flex flex-none gap-3">
                      <button className="text-sage" onClick={() => setEditing(l)}>editar</button>
                      <button className="text-ink/40 hover:text-red-300" onClick={async () => { if (confirm(`Excluir "${l.title}"?`)) { await api(`/admin/lessons/${l.id}`, { method: "DELETE" }); await load(); } }}>excluir</button>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {!lessons.length && <p className="text-ink/45">Nenhuma aula ainda.</p>}
        </div>
        {editing && (
          <form key={editing.id ?? "new"} onSubmit={save} className="card space-y-3 self-start text-sm xl:sticky xl:top-6">
            <h2 className="font-medium">{editing.id ? "Editar aula" : "Nova aula"}</h2>
            <label className="block"><span className="label">Título</span><input className="input" name="title" defaultValue={editing.title} required /></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block"><span className="label">Módulo</span><input className="input" name="module" defaultValue={editing.module ?? "Geral"} list="modules" /></label>
              <label className="block"><span className="label">Ordem</span><input className="input" name="sortOrder" type="number" defaultValue={editing.sortOrder ?? 0} /></label>
            </div>
            <datalist id="modules">{modules.map((m) => <option key={m} value={m} />)}</datalist>
            <label className="block"><span className="label">Link do vídeo</span><input className="input" name="videoUrl" placeholder="Panda Video, Bunny, Vimeo ou YouTube" defaultValue={editing.videoUrl ?? ""} /></label>
            <label className="block"><span className="label">Resumo</span><input className="input" name="summary" defaultValue={editing.summary} /></label>
            <label className="block"><span className="label">Texto e material de apoio</span><textarea className="input min-h-40" name="body" defaultValue={editing.body} /></label>
            <label className="block"><span className="label">Endereço (slug)</span><input className="input" name="slug" placeholder="gerado pelo título" defaultValue={editing.slug} pattern="[a-z0-9-]*" /></label>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="isFree" defaultChecked={editing.isFree} /> Aula gratuita (degustação)</label>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="published" defaultChecked={editing.published ?? true} /> Publicada</label>
            <div className="flex gap-2"><button className="btn-primary">Salvar</button><button type="button" className="btn-ghost" onClick={() => setEditing(null)}>Cancelar</button></div>
          </form>
        )}
      </div>
    </>
  );
}
