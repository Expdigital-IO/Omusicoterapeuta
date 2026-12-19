import Link from "next/link";
import { brl, INTERVAL, type Plan } from "@/lib/api";

export function PlanCards({ plans }: { plans: Plan[] }) {
  if (!plans.length) return <p className="text-ink/60">Planos indisponíveis no momento.</p>;
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {plans.map((p) => (
        <div key={p.slug} className={`card flex flex-col ${p.highlighted ? "ring-2 ring-sage" : ""}`}>
          {p.highlighted && <span className="mb-3 w-fit rounded-full bg-sage px-3 py-1 text-xs font-medium text-white">Mais escolhido</span>}
          <h3 className="font-display text-2xl">{p.name}</h3>
          <p className="mt-1 text-sm text-ink/60">{p.description}</p>
          <p className="mt-6 text-4xl font-semibold">{brl(p.priceCents)}<span className="text-base font-normal text-ink/50">{INTERVAL[p.interval]?.per}</span></p>
          {p.interval !== "MONTHLY" && (
            <p className="mt-1 text-sm text-sage-dark">
              {brl(p.monthlyEquivalentCents)}/mês{p.savingsPercent > 0 && ` · economize ${p.savingsPercent}%`}
            </p>
          )}
          <ul className="mt-6 flex-1 space-y-2 text-sm">
            {p.features.map((f) => <li key={f} className="flex gap-2"><span className="text-sage">✓</span>{f}</li>)}
          </ul>
          <Link href={`/assinar/${p.slug}`} className={`mt-8 ${p.highlighted ? "btn-primary" : "btn-ghost"}`}>Assinar {INTERVAL[p.interval]?.label.toLowerCase()}</Link>
        </div>
      ))}
    </div>
  );
}
