export type OptionKind = "INTAKE" | "TRIAL" | "SINGLE" | "MONTHLY" | "QUARTERLY" | "SEMIANNUAL";
export type PriceUnit = "PER_SESSION" | "PER_HOUR" | "PER_PERSON" | "PER_GROUP";
/** Produto como o site recebe: valor escondido chega como null (sem compra online, "Falar com o Guilherme"). */
export type PublicProduct = {
  slug: string; service: string; name: string; format: string;
  /** renews: cobra de novo todo mes, pelo Pix Automatico, ate a pessoa cancelar */
  options: { kind: OptionKind; sessions: number | null; priceCents: number | null; unit: PriceUnit | null; renews: boolean }[];
};
export type ProductOption = { kind: OptionKind; priceCents: number | null; unit: PriceUnit | null; sessions: number | null; showPrice: boolean };
export type AdminProduct = { id: string; slug: string; service: string; name: string; format: string; active: boolean; sortOrder: number; options: ProductOption[] };

export const OPTION_LABEL: Record<OptionKind, string> = {
  INTAKE: "Anamnese", TRIAL: "Aula experimental", SINGLE: "Sessão avulsa", MONTHLY: "Mensal", QUARTERLY: "Trimestral", SEMIANNUAL: "Semestral",
};
export const OPTION_KINDS = Object.keys(OPTION_LABEL) as OptionKind[];
export const UNIT_LABEL: Record<PriceUnit, string> = {
  PER_SESSION: "por sessão", PER_HOUR: "por hora", PER_PERSON: "por pessoa", PER_GROUP: "pelo grupo",
};
export const CONTRACT_MONTHS: Partial<Record<OptionKind, number>> = { MONTHLY: 1, QUARTERLY: 3, SEMIANNUAL: 6 };

/** Sessoes de cada contrato: 4 por mes. */
export const CONTRACT_SESSIONS: Partial<Record<OptionKind, number>> = { MONTHLY: 4, QUARTERLY: 12, SEMIANNUAL: 24 };

export const CONTRACT_PER: Partial<Record<OptionKind, string>> = { MONTHLY: "por 1 mês", QUARTERLY: "por 3 meses", SEMIANNUAL: "por 6 meses" };

/** Hoje no fuso de Brasilia, que e o da Bipa. */
export const todayBrasilia = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
/** Mesmo dia daqui a n meses, ou o ultimo dia do mes quando ele nao existe (regra da Bipa e da API). */
export function addMonths(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}

/** ["Musicoterapia individual", "Musicoterapia em grupo"] -> ["Individual", "Em grupo"] */
export function shortNames(names: string[]): string[] {
  const words = names.map((n) => n.split(" "));
  let i = 0;
  while (names.length > 1 && words.every((w) => i < w.length - 1 && w[i] === words[0][i])) i++;
  return words.map((w) => { const s = w.slice(i).join(" "); return s[0].toUpperCase() + s.slice(1); });
}

/** Desconto do contrato em relacao a pagar o mensal o mesmo numero de meses. */
export function contractDiscount(options: { kind: OptionKind; priceCents: number | null }[], kind: OptionKind): number | null {
  const months = CONTRACT_MONTHS[kind] ?? 1;
  const monthly = options.find((o) => o.kind === "MONTHLY")?.priceCents;
  const price = options.find((o) => o.kind === kind)?.priceCents;
  if (months === 1 || !monthly || !price) return null;
  return Math.round((1 - price / (monthly * months)) * 100);
}

/** Quanto o contrato da por sessao, e se ficou mais caro que a sessao avulsa. */
export function contractPerSession(options: { kind: OptionKind; priceCents: number | null; sessions: number | null }[], kind: OptionKind) {
  const o = options.find((x) => x.kind === kind);
  if (!CONTRACT_MONTHS[kind] || !o?.priceCents || !o.sessions) return null;
  const cents = Math.round(o.priceCents / o.sessions);
  const single = options.find((x) => x.kind === "SINGLE")?.priceCents;
  return { cents, aboveSingle: Boolean(single && cents > single) };
}

/** "1.234,50" -> 123450; vazio -> null; invalido -> NaN */
export function parsePrice(raw: string): number | null {
  const s = raw.replace(/[R$\s]/g, "");
  if (!s) return null;
  return /^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(s) ? Math.round(Number(s.replace(/\./g, "").replace(",", ".")) * 100) : NaN;
}
