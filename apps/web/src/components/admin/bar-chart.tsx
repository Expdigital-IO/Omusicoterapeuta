import { brl } from "@/lib/api";

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]}/${ym.slice(2, 4)}`;

export function RevenueBars({ series, height = 200 }: { series: { month: string; totalCents: number; count: number }[]; height?: number }) {
  const max = Math.max(1, ...series.map((s) => s.totalCents));
  return (
    <div>
      <div className="flex items-end gap-1.5 sm:gap-2" style={{ height }}>
        {series.map((s, i) => {
          const pct = (s.totalCents / max) * 100;
          const last = i === series.length - 1;
          return (
            <div key={s.month} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
              <div className={`w-full rounded-t-md transition-all ${last ? "bg-sage" : "bg-sage/35 group-hover:bg-sage/60"}`} style={{ height: `${Math.max(pct, s.totalCents ? 2 : 0.5)}%` }} />
              <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-sand-dark px-2 py-1 text-xs ring-1 ring-ink/10 group-hover:block">
                {brl(s.totalCents)} · {s.count} pag.
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1.5 sm:gap-2">
        {series.map((s) => <span key={s.month} className="min-w-0 flex-1 truncate text-center text-[11px] text-ink/45">{monthLabel(s.month)}</span>)}
      </div>
    </div>
  );
}
