"use client";
import { useEffect, useState } from "react";
import { PageTitle } from "@/components/admin/shell";
import { api } from "@/lib/api";

type Ev = { id: string; type: string; source: string; receivedAt: string; processedAt: string | null; lastError: string | null; attempts: number; data: Record<string, unknown> };

export default function Events() {
  const [events, setEvents] = useState<Ev[]>([]);
  useEffect(() => { api<{ events: Ev[] }>("/admin/events").then((r) => setEvents(r.events)); }, []);
  return (
    <>
      <PageTitle title="Eventos da Bipa" sub="Tudo que a Bipa avisou (webhook) ou que recuperamos por consulta. Útil para auditoria e suporte." />
      <div className="card overflow-x-auto !p-0">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-ink/45"><tr><th className="px-5 py-3 font-normal">Recebido</th><th className="font-normal">Tipo</th><th className="font-normal">Origem</th><th className="font-normal">Processado</th><th className="pr-5 font-normal">Erro</th></tr></thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id} className="border-t border-ink/5 align-top">
                <td className="px-5 py-2.5 whitespace-nowrap">{new Date(e.receivedAt).toLocaleString("pt-BR")}</td>
                <td className="font-mono text-xs">{e.type}</td>
                <td className="text-ink/60">{e.source === "webhook" ? "webhook" : "consulta"}</td>
                <td>{e.processedAt ? <span className="text-sage">✓</span> : <span className="text-amber-300">pendente ({e.attempts})</span>}</td>
                <td className="pr-5 text-xs text-red-300">{e.lastError}</td>
              </tr>
            ))}
            {!events.length && <tr><td colSpan={5} className="py-10 text-center text-ink/45">Nenhum evento ainda.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
