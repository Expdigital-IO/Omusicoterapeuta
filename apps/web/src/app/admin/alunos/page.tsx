"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, PageTitle, SUB_STATUS } from "@/components/admin/shell";
import { api, fmtDate } from "@/lib/api";

type S = { id: string; name: string; email: string; phone: string | null; role: string; createdAt: string; subscription: { id: string; status: string; plan: string; currentPeriodEnd: string | null } | null };

export default function Students() {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("");
  const [rows, setRows] = useState<S[] | null>(null);
  useEffect(() => {
    const t = setTimeout(() => api<{ students: S[] }>(`/admin/students${q ? `?q=${encodeURIComponent(q)}` : ""}`).then((r) => setRows(r.students)), 250);
    return () => clearTimeout(t);
  }, [q]);
  const list = (rows ?? []).filter((r) => r.role !== "ADMIN" && (!filter || (filter === "NONE" ? !r.subscription : r.subscription?.status === filter)));

  return (
    <>
      <PageTitle title="Alunos" sub={rows ? `${list.length} de ${rows.filter((r) => r.role !== "ADMIN").length}` : undefined} />
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="input max-w-sm" placeholder="Buscar por nome ou e-mail" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" />
        <select className="input !w-auto" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Status">
          <option value="">Todos</option>
          {Object.entries(SUB_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          <option value="NONE">Sem assinatura</option>
        </select>
      </div>
      <div className="card overflow-x-auto !p-0">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-ink/45"><tr><th className="px-5 py-3 font-normal">Aluno</th><th className="font-normal">WhatsApp</th><th className="font-normal">Plano</th><th className="font-normal">Status</th><th className="font-normal">Acesso até</th><th className="font-normal">Cadastro</th></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id} className="border-t border-ink/5 hover:bg-ink/[.03]">
                <td className="px-5 py-3"><Link href={`/admin/alunos/${r.id}`} className="font-medium hover:text-sage">{r.name}</Link><p className="text-xs text-ink/45">{r.email}</p></td>
                <td>{r.phone ? <a className="text-sage" href={`https://wa.me/55${r.phone.replace(/^55/, "")}`} target="_blank" rel="noreferrer">{r.phone}</a> : <span className="text-ink/30">-</span>}</td>
                <td className="text-ink/70">{r.subscription?.plan ?? "-"}</td>
                <td>{r.subscription ? <Badge map={SUB_STATUS} value={r.subscription.status} /> : <span className="text-ink/30">-</span>}</td>
                <td>{fmtDate(r.subscription?.currentPeriodEnd)}</td>
                <td className="text-ink/60">{fmtDate(r.createdAt)}</td>
              </tr>
            ))}
            {rows && !list.length && <tr><td colSpan={6} className="py-10 text-center text-ink/45">Nenhum aluno encontrado.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
