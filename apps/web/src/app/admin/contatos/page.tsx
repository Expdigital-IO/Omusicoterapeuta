"use client";
import { useEffect, useState } from "react";
import { Badge, LEAD_STATUS, Notice, PageTitle } from "@/components/admin/shell";
import type { Lead, LeadStatus } from "@/lib/admin-types";
import { api } from "@/lib/api";
import { serviceTitle } from "@/lib/services";

const STATUSES = Object.keys(LEAD_STATUS) as LeadStatus[];

export default function Leads() {
  const [rows, setRows] = useState<Lead[] | null>(null);
  const [filter, setFilter] = useState<LeadStatus | "">("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api<{ leads: Lead[] }>("/admin/leads").then((r) => setRows(r.leads)).catch((e) => setError(e.message)); }, []);

  async function patch(l: Lead, change: Partial<Pick<Lead, "status" | "note">>) {
    setError(null);
    try {
      const { lead } = await api<{ lead: Lead }>(`/admin/leads/${l.id}`, { method: "PATCH", json: change });
      setRows((r) => r?.map((x) => (x.id === lead.id ? lead : x)) ?? null);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar"); }
  }
  async function remove(l: Lead) {
    if (!confirm(`Apagar o contato de ${l.name}? Não dá para desfazer.`)) return;
    try {
      await api(`/admin/leads/${l.id}`, { method: "DELETE" });
      setRows((r) => r?.filter((x) => x.id !== l.id) ?? null);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível apagar"); }
  }

  const count = (s: LeadStatus) => rows?.filter((r) => r.status === s).length ?? 0;
  const list = (rows ?? []).filter((r) => !filter || r.status === filter);

  return (
    <>
      <PageTitle title="Contatos" sub="Quem quer conversar antes de contratar, e empresas" />
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      <div className="mb-5 flex flex-wrap gap-2 text-sm">
        <Chip on={!filter} onClick={() => setFilter("")}>Todos ({rows?.length ?? 0})</Chip>
        {STATUSES.map((s) => <Chip key={s} on={filter === s} onClick={() => setFilter(s)}>{LEAD_STATUS[s].label} ({count(s)})</Chip>)}
      </div>
      {!rows && !error && <p className="animate-pulse text-ink/60">Carregando...</p>}
      <ul className="space-y-4">
        {list.map((l) => {
          const first = l.name.split(" ")[0];
          const wa = `https://wa.me/${l.phone.length <= 11 ? `55${l.phone}` : l.phone}?text=${encodeURIComponent(`Olá, ${first}! Aqui é o Guilherme Camargo. Recebi sua mensagem pelo site sobre ${l.product ?? serviceTitle(l.service)}.`)}`;
          return (
            <li key={l.id} className="card grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3"><p className="text-lg font-medium">{l.name}</p><Badge map={LEAD_STATUS} value={l.status} /></div>
                <p className="mt-1 text-sm text-sage">{l.product ?? serviceTitle(l.service)}</p>
                {l.message && <p className="mt-3 break-words whitespace-pre-wrap text-ink/75">{l.message}</p>}
                <p className="mt-3 text-sm break-words text-ink/60">{l.phone}{l.email && ` · ${l.email}`} · {new Date(l.createdAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</p>
                <div className="mt-4 flex flex-wrap items-center gap-4">
                  <a className="btn-primary !px-5 !py-2.5 text-sm" href={wa} target="_blank" rel="noreferrer" onClick={() => { if (l.status === "NEW") void patch(l, { status: "IN_PROGRESS" }); }}>Responder no WhatsApp</a>
                  <button className="min-h-11 text-sm text-ink/55 hover:text-red-300" onClick={() => remove(l)}>Apagar</button>
                </div>
              </div>
              <div className="space-y-3 text-sm">
                <label className="block"><span className="label">Situação</span>
                  <select className="input" value={l.status} onChange={(e) => patch(l, { status: e.target.value as LeadStatus })}>
                    {STATUSES.map((s) => <option key={s} value={s}>{LEAD_STATUS[s].label}</option>)}
                  </select>
                </label>
                <label className="block"><span className="label">Anotação interna</span>
                  <textarea className="input min-h-20" defaultValue={l.note} maxLength={2000} placeholder="Salva quando você sai do campo" onBlur={(e) => { if (e.target.value.trim() !== l.note) void patch(l, { note: e.target.value }); }} />
                </label>
              </div>
            </li>
          );
        })}
      </ul>
      {rows && !list.length && <p className="card py-12 text-center text-ink/60">{rows.length ? "Nenhum contato nesta situação." : "Nenhum contato ainda. Eles chegam pelo formulário da página Atendimentos."}</p>}
    </>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button aria-pressed={on} onClick={onClick} className={`min-h-10 rounded-full border px-4 transition ${on ? "border-sage/50 bg-sage/10 text-ink" : "border-ink/15 text-ink/65 hover:text-ink"}`}>{children}</button>;
}
