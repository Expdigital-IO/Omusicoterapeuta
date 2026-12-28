"use client";
import { useEffect, useState } from "react";
import { Notice, PageTitle } from "@/components/admin/shell";
import { api, brl, INTERVAL } from "@/lib/api";

type Plan = { id: string; slug: string; name: string; description: string; interval: string; priceCents: number; features: string[]; highlighted: boolean; active: boolean; sortOrder: number };

export default function Plans() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const load = () => api<{ plans: Plan[] }>("/admin/plans").then((r) => setPlans(r.plans));
  useEffect(() => { void load(); }, []);

  async function save(p: Plan, e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const price = Math.round(Number(String(f.get("price")).replace(/\./g, "").replace(",", ".")) * 100);
    if (!price || price < 100) { setMsg("Preço inválido"); return; }
    await api(`/admin/plans/${p.id}`, { method: "PUT", json: {
      name: String(f.get("name")), description: String(f.get("description")), priceCents: price,
      features: String(f.get("features")).split("\n").map((x) => x.trim()).filter(Boolean),
      highlighted: f.get("highlighted") === "on", active: f.get("active") === "on", sortOrder: Number(f.get("sortOrder") || 0),
    } });
    setMsg(`${f.get("name")} salvo.`);
    await load();
  }

  return (
    <>
      <PageTitle title="Planos das aulas" sub="Assinaturas que aparecem na página de vendas" />
      <div className="mb-6"><Notice>Mudar o preço vale só para novas assinaturas. Quem já assina continua pagando o valor que autorizou no banco (o Pix Automático tem valor fixo).</Notice></div>
      {msg && <div className="mb-4"><Notice tone="ok">{msg}</Notice></div>}
      <div className="grid gap-6 xl:grid-cols-3">
        {plans.map((p) => (
          <form key={p.id} onSubmit={(e) => save(p, e)} className="card space-y-3 text-sm">
            <div className="flex items-center justify-between"><span className="text-xs uppercase tracking-wide text-sage">{INTERVAL[p.interval]?.label}</span><span className="text-ink/45">atual: {brl(p.priceCents)}</span></div>
            <label className="block"><span className="label">Nome</span><input className="input" name="name" defaultValue={p.name} required /></label>
            <label className="block"><span className="label">Preço (R$)</span><input className="input" name="price" inputMode="decimal" defaultValue={(p.priceCents / 100).toFixed(2).replace(".", ",")} required /></label>
            <label className="block"><span className="label">Descrição curta</span><input className="input" name="description" defaultValue={p.description} /></label>
            <label className="block"><span className="label">Benefícios (um por linha)</span><textarea className="input min-h-28" name="features" defaultValue={p.features.join("\n")} /></label>
            <label className="block"><span className="label">Ordem</span><input className="input" name="sortOrder" type="number" defaultValue={p.sortOrder} /></label>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="highlighted" defaultChecked={p.highlighted} /> Destacar como “Mais escolhido”</label>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="active" defaultChecked={p.active} /> Disponível para venda</label>
            <button className="btn-primary w-full">Salvar</button>
          </form>
        ))}
      </div>
    </>
  );
}
