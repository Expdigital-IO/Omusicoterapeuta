"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Notice, PageTitle } from "@/components/admin/shell";
import { api, brl, DEMO } from "@/lib/api";
import { CONTRACT_MONTHS, CONTRACT_SESSIONS, contractDiscount, contractPerSession, OPTION_KINDS, OPTION_LABEL, parsePrice, UNIT_LABEL, type AdminProduct, type OptionKind, type PriceUnit } from "@/lib/products";
import { SERVICES } from "@/lib/services";
import { LESSONS } from "@/lib/features";

type Row = { kind: OptionKind; price: string; unit: PriceUnit | ""; sessions: string; showPrice: boolean };
const toRows = (p: AdminProduct): Row[] => p.options.map((o) => ({
  kind: o.kind, unit: o.unit ?? "", sessions: o.sessions?.toString() ?? "", showPrice: o.showPrice,
  price: o.priceCents === null ? "" : (o.priceCents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 }),
}));

export default function Products() {
  const [products, setProducts] = useState<AdminProduct[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => api<{ products: AdminProduct[] }>("/admin/products").then((r) => setProducts(r.products)).catch((e) => setError(e.message)), []);
  useEffect(() => { void load(); }, [load]);

  async function create(service: string) {
    setError(null);
    const title = SERVICES.find((s) => s.key === service)!.title;
    try {
      await api("/admin/products", { method: "POST", json: {
        service, name: `${title} (novo)`, active: false, sortOrder: Math.max(0, ...(products ?? []).map((p) => p.sortOrder)) + 1,
        options: [{ kind: "SINGLE" }, { kind: "MONTHLY", sessions: 4 }],
      } });
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível criar"); }
  }

  const missing = (products ?? []).filter((p) => p.active && p.options.some((o) => o.priceCents === null)).length;
  return (
    <>
      <PageTitle title="Produtos" sub={LESSONS ? "Atendimentos do Guilherme, separados dos planos de aula online" : "Os atendimentos do Guilherme, com o preço e o que está à venda no site"} />
      <div className="mb-6 space-y-3">
        <Notice>Com “À venda no site” ligado, o preço aparece e a pessoa paga por Pix na hora. Desligado, o site leva para “Fale com o Guilherme” e o valor não sai do painel.</Notice>
        {DEMO && <Notice>Este link é público, então os valores do coro para empresas e da consultoria ficaram de fora da demonstração. Os números que você digitar aqui ficam só no seu navegador.</Notice>}
        {missing > 0 && !DEMO && <Notice tone="warn">{missing === 1 ? "1 produto ainda tem" : `${missing} produtos ainda têm`} modalidade sem valor cadastrado.</Notice>}
        {error && <Notice tone="error">{error}</Notice>}
      </div>
      {!products && !error && <p className="animate-pulse text-ink/60">Carregando...</p>}
      <div className="space-y-12">
        {products && SERVICES.map((s) => {
          const list = products.filter((p) => p.service === s.key);
          return (
            <section key={s.key}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl">{s.title}</h2>
                <button className="min-h-11 text-sm text-sage hover:underline" onClick={() => create(s.key)}>+ Novo produto</button>
              </div>
              {list.length
                ? <div className="space-y-4">{list.map((p) => <ProductForm key={p.id} product={p} onChange={load} />)}</div>
                : <p className="rounded-2xl border border-dashed border-ink/15 p-5 text-sm text-ink/60">Nenhum produto. No site, este serviço leva para “Fale com o Guilherme”.</p>}
            </section>
          );
        })}
      </div>
    </>
  );
}

function ProductForm({ product: p, onChange }: { product: AdminProduct; onChange: () => Promise<unknown> }) {
  const [name, setName] = useState(p.name);
  const [format, setFormat] = useState(p.format);
  const [active, setActive] = useState(p.active);
  const [rows, setRows] = useState<Row[]>(() => toRows(p));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const change = (kind: OptionKind, c: Partial<Row>) => { setMsg(null); setRows((r) => r.map((x) => (x.kind === kind ? { ...x, ...c } : x))); };
  const parsed = rows.map((r) => ({ kind: r.kind, priceCents: parsePrice(r.price), sessions: Number(r.sessions) || null }));
  const free = OPTION_KINDS.filter((k) => !rows.some((r) => r.kind === k));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const bad = parsed.find((r) => Number.isNaN(r.priceCents) || r.priceCents === 0);
    if (bad) { setMsg({ ok: false, text: `Valor inválido em ${OPTION_LABEL[bad.kind]}. Use, por exemplo, 1.200,00.` }); return; }
    setBusy(true);
    try {
      await api(`/admin/products/${p.id}`, { method: "PUT", json: {
        service: p.service, name, format, active, sortOrder: p.sortOrder,
        options: rows.map((r, i) => ({ kind: r.kind, priceCents: parsed[i].priceCents, unit: r.unit || null, sessions: r.sessions ? Number(r.sessions) : null, showPrice: r.showPrice })),
      } });
      await onChange();
      setMsg({ ok: true, text: "Salvo." });
    } catch (err) { setMsg({ ok: false, text: err instanceof Error ? err.message : "Não foi possível salvar" }); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!confirm(`Excluir "${p.name}"? Não dá para desfazer. Para só tirar do site, desmarque "Aparece no site".`)) return;
    try { await api(`/admin/products/${p.id}`, { method: "DELETE" }); await onChange(); }
    catch (err) { setMsg({ ok: false, text: err instanceof Error ? err.message : "Não foi possível excluir" }); }
  }

  return (
    <form onSubmit={save} className={`card text-sm ${active ? "" : "opacity-75"}`}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">Nome</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={140} /></label>
        <label className="block"><span className="label">Formato</span><input className="input" value={format} onChange={(e) => setFormat(e.target.value)} maxLength={140} /></label>
      </div>
      <ul className="mt-5 divide-y divide-ink/10 border-y border-ink/10">
        {rows.map((r) => {
          const off = contractDiscount(parsed, r.kind);
          const per = contractPerSession(parsed, r.kind);
          const label = OPTION_LABEL[r.kind];
          return (
            <li key={r.kind} className="grid grid-cols-2 items-end gap-3 py-4 lg:grid-cols-[7.5rem_minmax(0,1fr)_minmax(0,1fr)_5.5rem_auto_auto] lg:items-center">
              <p className="col-span-2 font-medium lg:col-span-1">{label}{off !== null && <span className="ml-2 text-xs font-normal text-ink/60 lg:ml-0 lg:block">{off > 0 ? `${off}% de desconto` : off < 0 ? `${-off}% mais caro` : "sem desconto"}</span>}
                {per && <span className={`ml-2 text-xs font-normal lg:ml-0 lg:block ${per.aboveSingle ? "text-clay" : "text-ink/60"}`}>{brl(per.cents)} por sessão{per.aboveSingle && ", acima da avulsa"}</span>}</p>
              <label><span className="mb-1 block text-xs text-ink/60">Valor (R$)</span><input className="input !py-2.5" inputMode="decimal" value={r.price} placeholder="não cadastrado" aria-label={`Valor de ${label}`}
                onChange={(e) => change(r.kind, { price: e.target.value, ...(e.target.value.trim() ? {} : { showPrice: false }) })} /></label>
              <label><span className="mb-1 block text-xs text-ink/60">Cobrado</span>
                <select className="input !py-2.5" value={r.unit} onChange={(e) => change(r.kind, { unit: e.target.value as PriceUnit | "" })} aria-label={`Como ${label} é cobrado`}>
                  <option value="">{CONTRACT_MONTHS[r.kind] ? "pelo contrato" : "valor único"}</option>
                  {Object.entries(UNIT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select></label>
              <label><span className="mb-1 block text-xs text-ink/60">Sessões</span><input className="input !py-2.5" type="number" min={1} max={500} value={r.sessions} onChange={(e) => change(r.kind, { sessions: e.target.value })} aria-label={`Sessões em ${label}`} /></label>
              <Switch on={r.showPrice} disabled={!r.price.trim()} label="À venda no site" onChange={(v) => change(r.kind, { showPrice: v })} />
              <button type="button" className="col-span-2 min-h-11 justify-self-start px-2 text-ink/55 hover:text-red-300 lg:col-span-1" aria-label={`Remover ${label}`} onClick={() => { setMsg(null); setRows((x) => x.filter((y) => y.kind !== r.kind)); }}>Remover</button>
            </li>
          );
        })}
      </ul>
      {free.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-ink/60">
          <span>Adicionar:</span>
          {free.map((k) => <button key={k} type="button" className="min-h-9 rounded-full border border-ink/15 px-3 hover:border-sage/50 hover:text-ink"
            onClick={() => setRows((r) => [...r, { kind: k, price: "", unit: "" as const, sessions: CONTRACT_SESSIONS[k]?.toString() ?? "", showPrice: false }].sort((a, b) => OPTION_KINDS.indexOf(a.kind) - OPTION_KINDS.indexOf(b.kind)))}>{OPTION_LABEL[k]}</button>)}
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button className="btn-primary !py-2.5" disabled={busy}>{busy ? "Salvando..." : "Salvar"}</button>
        <Switch on={active} label="Aparece no site" onChange={(v) => { setMsg(null); setActive(v); }} />
        <span role="status" className={msg?.ok ? "text-sage" : "text-red-300"}>{msg?.text}</span>
        <span className="ml-auto flex items-center gap-5">
          {p.active && <Link className="flex min-h-11 items-center text-sage hover:underline" href={`/atendimentos?servico=${p.service}`}>Ver no site</Link>}
          <button type="button" className="min-h-11 text-ink/55 hover:text-red-300" onClick={remove}>Excluir</button>
        </span>
      </div>
    </form>
  );
}

function Switch({ on, label, disabled, onChange }: { on: boolean; label: string; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)} className="flex min-h-11 items-center gap-2.5 whitespace-nowrap disabled:opacity-45">
      <span aria-hidden className={`relative h-6 w-10 flex-none rounded-full transition ${on ? "bg-sage" : "bg-ink/20"}`}><span className={`absolute top-1 h-4 w-4 rounded-full bg-sand transition-all ${on ? "left-5" : "left-1"}`} /></span>
      {label}
    </button>
  );
}
