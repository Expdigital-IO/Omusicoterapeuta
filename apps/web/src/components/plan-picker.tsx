"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { brl, type Plan } from "@/lib/api";

const TAB: Record<string, string> = { MONTHLY: "Mensal", QUARTERLY: "Trimestral", ANNUAL: "Anual" };
const PER: Record<string, string> = { MONTHLY: "por mês", QUARTERLY: "por trimestre", ANNUAL: "por ano" };

export function PlanPicker({ plans }: { plans: Plan[] }) {
  const initial = useMemo(() => plans.find((p) => p.highlighted)?.slug ?? plans[0]?.slug, [plans]);
  const [slug, setSlug] = useState(initial);
  const plan = plans.find((p) => p.slug === slug);
  if (!plan) return <div className="card text-ink/75">Planos indisponíveis no momento.</div>;
  const idx = plans.findIndex((p) => p.slug === slug);

  return (
    <div className="relative">
      <div aria-hidden className="absolute -inset-x-4 -inset-y-6 -z-10 sm:-inset-6 rounded-[3rem] bg-mint blur-3xl" style={{ animation: "glow 6s ease-in-out infinite" }} />
      <div className="rounded-[2rem] border border-ink/10 bg-surface/90 p-6 shadow-[0_30px_70px_-45px_rgba(110,84,52,.55)] backdrop-blur-xl sm:p-8">
        <div role="tablist" aria-label="Escolha o plano" className="relative grid grid-cols-3 rounded-full bg-sand-dark p-1 text-sm">
          <span
            aria-hidden
            className="absolute inset-y-1 rounded-full bg-surface shadow-sm ring-1 ring-ink/10 transition-all duration-300"
            style={{ width: `calc((100% - .5rem) / ${plans.length})`, left: `calc(.25rem + ${idx} * (100% - .5rem) / ${plans.length})` }}
          />
          {plans.map((p) => (
            <button
              key={p.slug} role="tab" aria-selected={p.slug === slug} onClick={() => setSlug(p.slug)}
              className={`relative z-10 min-h-11 rounded-full px-2 font-medium transition ${p.slug === slug ? "text-ink" : "text-ink/70 hover:text-ink/80"}`}
            >
              {TAB[p.interval] ?? p.name}
              {p.savingsPercent > 0 && <span className="ml-1 hidden text-xs text-sage sm:inline">-{p.savingsPercent}%</span>}
            </button>
          ))}
        </div>

        <div key={plan.slug} className="anim-fadeup mt-8">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-2xl">{plan.name}</h2>
            {plan.highlighted && <span className="whitespace-nowrap rounded-full bg-mint/60 px-3 py-1 text-xs text-sage">Mais escolhido</span>}
          </div>
          <p className="mt-1 text-sm text-ink/70">{plan.description}</p>
          <p className="mt-6 flex items-baseline gap-2">
            <span className="font-display text-5xl tracking-tight sm:text-6xl">{brl(plan.priceCents)}</span>
            <span className="text-ink/70">{PER[plan.interval]}</span>
          </p>
          <p className="mt-2 h-5 text-sm text-sage">
            {plan.interval !== "MONTHLY" && <>equivale a {brl(plan.monthlyEquivalentCents)}/mês{plan.savingsPercent > 0 && ` · você economiza ${plan.savingsPercent}%`}</>}
          </p>
          <ul className="mt-6 space-y-3 text-sm">
            {plan.features.map((f) => (
              <li key={f} className="flex items-start gap-3">
                <svg viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 flex-none text-sage" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="m4 10 4 4 8-8" /></svg>
                <span className="text-ink/85">{f}</span>
              </li>
            ))}
          </ul>
        </div>

        <Link href={`/assinar/${plan.slug}`} className="btn-primary mt-8 w-full text-base">Começar agora</Link>
        <p className="mt-4 text-center text-xs text-ink/70">Pix Automático · acesso imediato · cancele quando quiser</p>
      </div>
    </div>
  );
}
