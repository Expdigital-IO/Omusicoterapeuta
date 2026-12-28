import { brl } from "./api";

export type OptionKind = "INTAKE" | "TRIAL" | "SINGLE" | "MONTHLY" | "QUARTERLY" | "SEMIANNUAL";
export type PriceUnit = "PER_SESSION" | "PER_HOUR" | "PER_PERSON" | "PER_GROUP";
/** Produto como o site recebe: valor escondido chega como null ("Solicitar proposta"). */
export type PublicProduct = {
  slug: string; service: string; name: string; format: string;
  options: { kind: OptionKind; sessions: number | null; priceCents: number | null; unit: PriceUnit | null }[];
};
export type ProductOption = { kind: OptionKind; priceCents: number | null; unit: PriceUnit | null; sessions: number | null; showPrice: boolean };
export type AdminProduct = { id: string; slug: string; service: string; name: string; format: string; active: boolean; sortOrder: number; options: ProductOption[] };

export const OPTION_LABEL: Record<OptionKind, string> = {
  INTAKE: "Anamnese", TRIAL: "Aula experimental", SINGLE: "Avulsa", MONTHLY: "Mensal", QUARTERLY: "Trimestral", SEMIANNUAL: "Semestral",
};
export const OPTION_KINDS = Object.keys(OPTION_LABEL) as OptionKind[];
export const UNIT_LABEL: Record<PriceUnit, string> = {
  PER_SESSION: "por sessão", PER_HOUR: "por hora", PER_PERSON: "por pessoa", PER_GROUP: "pelo grupo",
};
export const CONTRACT_MONTHS: Partial<Record<OptionKind, number>> = { MONTHLY: 1, QUARTERLY: 3, SEMIANNUAL: 6 };

/** Sessoes de cada contrato: 4 por mes. */
export const CONTRACT_SESSIONS: Partial<Record<OptionKind, number>> = { MONTHLY: 4, QUARTERLY: 12, SEMIANNUAL: 24 };

export const priceLabel = (o: { priceCents: number; unit: PriceUnit | null }) => `${brl(o.priceCents)}${o.unit ? ` ${UNIT_LABEL[o.unit]}` : ""}`;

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
