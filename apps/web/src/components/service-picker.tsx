"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { LeadForm } from "@/components/lead-form";
import { ServiceIcon } from "@/components/service-icon";
import { api, brl, DEMO } from "@/lib/api";
import { CONTRACT_MONTHS, CONTRACT_PER, contractDiscount, contractPerSession, OPTION_LABEL, shortNames, UNIT_LABEL, type PublicProduct } from "@/lib/products";
import { CHOIR_AT_WORK, SERVICES, UNSURE } from "@/lib/services";

type Priced = PublicProduct["options"][number] & { priceCents: number };
const priced = (p: PublicProduct) => p.options.filter((o): o is Priced => o.priceCents !== null);
const steps = ["Escolha o formato", "Pague por Pix", "Combine o horário no WhatsApp"];

/** Le o servico escolhido na URL (?servico=), para os cards da pagina principal abrirem o certo. */
export function ServicePickerFromUrl({ products }: { products: PublicProduct[] }) {
  const key = useSearchParams().get("servico");
  return <ServicePicker products={products} service={key === UNSURE.key || SERVICES.some((s) => s.key === key) ? key! : SERVICES[0].key} />;
}

export function ServicePicker({ products: initial, service }: { products: PublicProduct[]; service: string }) {
  const [products, setProducts] = useState(initial);
  // Na demonstracao a pagina e estatica: busca de novo para refletir o que foi mudado no painel.
  useEffect(() => { if (DEMO) void api<{ products: PublicProduct[] }>("/products").then((r) => setProducts(r.products)); }, []);
  const select = (key: string) => window.history.replaceState(null, "", `?servico=${key}`);
  const forSale = products.filter((p) => p.service === service && priced(p).length > 0);

  return (
    <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-16 lg:gap-y-9">
      <div className="anim-fadeup relative z-10">
        <p className="text-sm text-ink/70">Atendimentos com <span className="text-ink">Guilherme Camargo</span></p>
        <h1 className="mt-5 font-display text-4xl leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]">Escolha o cuidado que faz sentido para você</h1>
        <div role="group" aria-label="Escolha o serviço" className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {SERVICES.map((s) => {
            const on = s.key === service;
            return (
              <button key={s.key} aria-pressed={on} onClick={() => select(s.key)}
                className={`group flex min-h-16 flex-col items-start gap-2.5 rounded-2xl border p-3.5 text-left text-sm leading-snug font-medium transition duration-300 sm:p-4 ${on ? "border-sage/60 bg-mint/45 text-ink" : "border-ink/10 bg-surface/60 text-ink/80 hover:-translate-y-0.5 hover:border-sage/35 hover:text-ink"}`}>
                <span className={`transition [&_svg]:h-6 [&_svg]:w-6 ${on ? "text-sage" : "text-ink/70 group-hover:text-sage"}`}><ServiceIcon name={s.key} /></span>
                {s.title}
              </button>
            );
          })}
        </div>
      </div>

      <div id="contratar" className="anim-fadeup scroll-mt-24 lg:row-span-2 lg:pt-6" style={{ animationDelay: ".15s" }}>
        <Card key={service} service={service} products={forSale} />
      </div>

      <div className="anim-fadeup relative z-10" style={{ animationDelay: ".25s" }}>
        {SERVICES.map((s) => (
          <div key={s.key} hidden={s.key !== service}>
            <h2 className="font-display text-2xl">{s.title}</h2>
            <p className="mt-1 text-sm text-sage">{s.tag}</p>
            <div className="mt-4 max-w-prose space-y-3 text-ink/75">{s.text.map((t) => <p key={t}>{t}</p>)}</div>
            {s.highlight && <p className="mt-4 border-l border-sage/40 pl-4 text-ink">{s.highlight}</p>}
            {s.key === "coro-terapeutico" && (
              <ul className="mt-7 grid gap-x-6 gap-y-5 sm:grid-cols-2">
                {CHOIR_AT_WORK.map((b) => <li key={b.t} className="border-l border-sage/40 pl-4"><p className="font-medium">{b.t}</p><p className="mt-1 text-sm text-ink/70">{b.d}</p></li>)}
              </ul>
            )}
          </div>
        ))}
        <p hidden={service !== UNSURE.key} className="max-w-prose text-ink/75">Conte em poucas palavras o que você, sua família ou sua empresa procura. O Guilherme indica o melhor caminho.</p>
        {forSale.length > 0 && (
          <ol className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-ink/75">
            {steps.map((s, i) => (
              <li key={s} className="flex items-center gap-3">
                <span className="grid h-7 w-7 place-items-center rounded-full border border-sage/40 text-xs text-sage">{i + 1}</span>{s}
                {i < steps.length - 1 && <span aria-hidden className="hidden h-px w-6 bg-ink/15 sm:block" />}
              </li>
            ))}
          </ol>
        )}
        <p className="mt-8 max-w-prose text-xs text-ink/70">A musicoterapia soma ao acompanhamento médico e psicológico. Ela não substitui consultas nem tratamentos em andamento.</p>
      </div>
    </div>
  );
}

/** Seletor da pagina principal: servico, formato e contrato no mesmo card. So entra o que esta a venda. */
export function HomePicker({ products: initial }: { products: PublicProduct[] }) {
  const [products, setProducts] = useState(initial);
  useEffect(() => { if (DEMO) void api<{ products: PublicProduct[] }>("/products").then((r) => setProducts(r.products)); }, []);
  const services = SERVICES.filter((s) => products.some((p) => p.service === s.key && priced(p).length > 0));
  const [chosen, setChosen] = useState<string>();
  const service = services.find((s) => s.key === chosen)?.key ?? services[0]?.key ?? UNSURE.key;
  return (
    <Card key={service} service={service} products={products.filter((p) => p.service === service && priced(p).length > 0)}>
      {services.length > 1 && (
        <div role="group" aria-label="Escolha o serviço" className="mb-6 grid gap-2" style={{ gridTemplateColumns: `repeat(${services.length}, minmax(0, 1fr))` }}>
          {services.map((s) => {
            const on = s.key === service;
            return (
              <button key={s.key} aria-pressed={on} onClick={() => setChosen(s.key)}
                className={`group flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-2xl border px-1 py-2.5 text-center text-xs leading-tight font-medium transition duration-300 sm:text-[13px] ${on ? "border-sage/60 bg-mint/45 text-ink" : "border-ink/10 text-ink/75 hover:-translate-y-0.5 hover:border-sage/35 hover:text-ink"}`}>
                <span className={`transition [&_svg]:h-5 [&_svg]:w-5 ${on ? "text-sage" : "text-ink/70 group-hover:text-sage"}`}><ServiceIcon name={s.key} /></span>
                {s.tab ?? s.title}
              </button>
            );
          })}
        </div>
      )}
    </Card>
  );
}

/** Mesmo desenho do seletor de planos. Sem preco no site, o card vira a conversa com o Guilherme. */
function Card({ service, products, children }: { service: string; products: PublicProduct[]; children?: React.ReactNode }) {
  const [talk, setTalk] = useState(false);
  const [slug, setSlug] = useState<string>();
  const [kind, setKind] = useState<string>("MONTHLY");
  const product = products.find((p) => p.slug === slug) ?? products[0];
  const buying = product && !talk;

  return (
    <div className="relative">
      <div aria-hidden className="absolute -inset-x-4 -inset-y-6 -z-10 rounded-[3rem] bg-mint blur-3xl sm:-inset-6" style={{ animation: "glow 6s ease-in-out infinite" }} />
      <div className="rounded-[2rem] border border-ink/10 bg-surface/90 p-6 shadow-[0_30px_70px_-45px_rgba(110,84,52,.55)] backdrop-blur-xl sm:p-8">
        {children}
        {buying
          ? <Buy products={products} product={product} kind={kind} onProduct={setSlug} onKind={setKind} onTalk={() => setTalk(true)} />
          : <LeadForm service={service} product={product} onBack={product ? () => setTalk(false) : undefined} />}
      </div>
    </div>
  );
}

function Buy({ products, product, kind, onProduct, onKind, onTalk }: {
  products: PublicProduct[]; product: PublicProduct; kind: string; onProduct: (s: string) => void; onKind: (k: string) => void; onTalk: () => void;
}) {
  const all = priced(product);
  const contracts = all.filter((o) => CONTRACT_MONTHS[o.kind]);
  const main = contracts.length ? contracts : all;
  const entry = contracts.length ? all.filter((o) => !CONTRACT_MONTHS[o.kind]) : [];
  const option = main.find((o) => o.kind === kind) ?? main[0];
  const names = shortNames(products.map((p) => p.name));
  const off = contractDiscount(all, option.kind);
  const per = contractPerSession(all, option.kind);
  const href = (k: string) => `/comprar/${product.slug}?opcao=${k.toLowerCase()}`;
  const unit = option.unit ? UNIT_LABEL[option.unit] : "";
  const checks = [
    option.sessions ? `${option.sessions} ${option.sessions === 1 ? "sessão" : "sessões"}${CONTRACT_MONTHS[option.kind]! > 1 ? ", 4 por mês" : ""}` : OPTION_LABEL[option.kind],
    "Dia e horário combinados pelo WhatsApp",
    option.renews ? "Renova todo mês pelo Pix Automático. Cancele quando quiser, sem multa" : "Pagamento único, sem renovação automática",
  ];

  return (
    <>
      {products.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-x-6 gap-y-1 border-b border-ink/10" role="tablist" aria-label="Formato">
          {products.map((p, i) => (
            <button key={p.slug} role="tab" aria-selected={p.slug === product.slug} onClick={() => onProduct(p.slug)}
              className={`-mb-px min-h-11 border-b-2 text-sm font-medium transition ${p.slug === product.slug ? "border-sage text-ink" : "border-transparent text-ink/70 hover:text-ink/80"}`}>{names[i]}</button>
          ))}
        </div>
      )}
      {main.length > 1 && (
        <div role="tablist" aria-label="Escolha o contrato" className="relative grid rounded-full bg-sand-dark p-1 text-sm" style={{ gridTemplateColumns: `repeat(${main.length}, minmax(0, 1fr))` }}>
          <span aria-hidden className="absolute inset-y-1 rounded-full bg-surface shadow-sm ring-1 ring-ink/10 transition-all duration-300"
            style={{ width: `calc((100% - .5rem) / ${main.length})`, left: `calc(.25rem + ${main.indexOf(option)} * (100% - .5rem) / ${main.length})` }} />
          {main.map((o) => {
            const d = contractDiscount(all, o.kind);
            return (
              <button key={o.kind} role="tab" aria-selected={o === option} onClick={() => onKind(o.kind)}
                className={`relative z-10 min-h-11 rounded-full px-1 font-medium transition ${o === option ? "text-ink" : "text-ink/70 hover:text-ink/80"}`}>
                {OPTION_LABEL[o.kind]}{d !== null && d > 0 && <span className="ml-1 hidden text-xs text-sage sm:inline">-{d}%</span>}
              </button>
            );
          })}
        </div>
      )}

      <div key={`${product.slug}-${option.kind}`} className="anim-fadeup mt-7">
        <h2 className="font-display text-2xl">{product.name}</h2>
        {product.format && <p className="mt-1 text-sm text-ink/70">{product.format}</p>}
        <p className="mt-6 flex flex-wrap items-baseline gap-x-2">
          <span className="font-display text-5xl tracking-tight sm:text-6xl">{brl(option.priceCents)}</span>
          <span className="text-ink/70">{[option.renews ? "por mês" : CONTRACT_PER[option.kind], unit].filter(Boolean).join(", ")}</span>
        </p>
        <p className="mt-2 min-h-5 text-sm text-sage">{[per && `${brl(per.cents)} por sessão`, off !== null && off > 0 && `você economiza ${off}%`].filter(Boolean).join(" · ")}</p>
        <ul className="mt-6 space-y-3 text-sm">
          {checks.map((c) => (
            <li key={c} className="flex items-start gap-3">
              <svg viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 flex-none text-sage" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="m4 10 4 4 8-8" /></svg>
              <span className="text-ink/85">{c}</span>
            </li>
          ))}
        </ul>
      </div>

      <Link href={href(option.kind)} className="btn-primary mt-8 w-full text-base">Contratar agora</Link>
      {entry.map((o) => (
        <Link key={o.kind} href={href(o.kind)} className="btn-ghost mt-3 w-full gap-1.5 !px-3 text-sm">
          {OPTION_LABEL[o.kind]} <b className="font-medium text-sage">{brl(o.priceCents)}</b>{o.unit && <span className="text-ink/70">{UNIT_LABEL[o.unit]}</span>}
        </Link>
      ))}
      <p className="mt-4 text-center text-xs text-ink/70">Pix pela Bipa · sem cartão ·{" "}
        <button className="min-h-8 text-ink/80 underline decoration-sage/50 underline-offset-4 hover:text-ink" onClick={onTalk}>prefiro conversar antes</button>
      </p>
    </>
  );
}
