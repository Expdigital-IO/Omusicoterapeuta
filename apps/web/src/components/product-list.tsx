"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, DEMO } from "@/lib/api";
import { OPTION_LABEL, priceLabel, type PublicProduct } from "@/lib/products";

/** Formatos de um servico, com o preco quando o Guilherme escolheu mostrar. */
export function ProductList({ service, initial }: { service: string; initial: PublicProduct[] }) {
  const [products, setProducts] = useState(initial);
  // Na demonstracao a pagina e estatica: busca de novo para refletir o que foi mudado no painel.
  useEffect(() => {
    if (DEMO) void api<{ products: PublicProduct[] }>("/products").then((r) => setProducts(r.products));
  }, []);
  const list = products.filter((p) => p.service === service);
  if (!list.length) return <Link href={`/atendimentos?servico=${service}#contato`} className="btn-primary">Pedir atendimento</Link>;

  return (
    <ul className="divide-y divide-ink/10 rounded-2xl border border-ink/10 bg-surface">
      {list.map((p) => (
        <li key={p.slug} className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-medium">{p.name}</p>
              {p.format && <p className="mt-0.5 text-sm text-ink/65">{p.format}</p>}
            </div>
            <Link href={`/atendimentos?servico=${service}&produto=${p.slug}#contato`} aria-label={`Pedir ${p.name}`} className="btn-ghost flex-none !px-4 !py-2 text-sm">
              {p.options.some((o) => o.priceCents !== null) ? "Agendar" : "Solicitar proposta"}
            </Link>
          </div>
          <ul className="mt-4 flex flex-wrap gap-2 text-sm">
            {p.options.map((o) => (
              <li key={o.kind} className={`rounded-full border px-3 py-1 ${o.priceCents !== null ? "border-sage/40 bg-sage/10 text-ink" : "border-ink/15 text-ink/70"}`}>
                {OPTION_LABEL[o.kind]}
                {o.priceCents !== null && <b className="ml-1.5 font-medium text-sage">{priceLabel({ priceCents: o.priceCents, unit: o.unit })}</b>}
                {o.sessions !== null && <span className="ml-1.5 text-ink/65">{o.sessions} {o.sessions === 1 ? "sessão" : "sessões"}</span>}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
