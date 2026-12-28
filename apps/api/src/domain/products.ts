import type { ProductOption } from "../db/schema.js";

/** Mesmas chaves de apps/web/src/lib/services.ts. */
export const SERVICES = {
  musicoterapia: "Musicoterapia",
  "iniciacao-musical": "Iniciação musical",
  aba: "Musicoterapia orientada a ABA",
  "coro-terapeutico": "Coro terapêutico",
  supervisao: "Supervisão em Musicoterapia",
  consultoria: "Consultoria",
} as const;
export type ServiceKey = keyof typeof SERVICES;
export const SERVICE_KEYS = Object.keys(SERVICES) as [ServiceKey, ...ServiceKey[]];

export type OptionKind = ProductOption["kind"];
export type PriceUnit = NonNullable<ProductOption["unit"]>;
export type BillingMode = "pix_automatico" | "pix_cobranca";
/** So o mensal renova sozinho, e so quando a conta da Bipa usa Pix Automatico (CNPJ com 6 meses ou mais). */
export const renews = (kind: OptionKind, mode: BillingMode) => kind === "MONTHLY" && mode === "pix_automatico";
/** Ordem de exibicao das modalidades. */
export const OPTION_KINDS: [OptionKind, ...OptionKind[]] = ["INTAKE", "TRIAL", "SINGLE", "MONTHLY", "QUARTERLY", "SEMIANNUAL"];
export const PRICE_UNITS: [PriceUnit, ...PriceUnit[]] = ["PER_SESSION", "PER_HOUR", "PER_PERSON", "PER_GROUP"];

type Seed = {
  slug: string; service: ServiceKey; name: string; format: string;
  options: { kind: OptionKind; unit?: PriceUnit; priceCents?: number; sessions?: number; showPrice?: boolean }[];
};
/** Contratos de 1, 3 e 6 meses, sempre com 4 sessoes por mes. Com valores (em reais), ficam a venda no site. */
const contract = (unit?: PriceUnit, prices?: [number, number, number]): Seed["options"] =>
  (["MONTHLY", "QUARTERLY", "SEMIANNUAL"] as const).map((kind, i) => ({ kind, unit, sessions: [4, 12, 24][i], ...sale(prices?.[i]) }));
const sale = (reais?: number) => (reais ? { priceCents: reais * 100, showPrice: true } : {});

/**
 * Estrutura inicial dos atendimentos. O repositorio e publico: aqui so entram os valores que aparecem no site.
 * Coro para empresas e consultoria sao negociados com o Guilherme: os valores deles entram em /admin/produtos
 * ou com `npm run products:import`, a partir de um arquivo fora do repositorio.
 */
export const DEFAULT_PRODUCTS: Seed[] = [
  { slug: "musicoterapia-individual", service: "musicoterapia", name: "Musicoterapia individual", format: "Sessão individual, na sua casa",
    options: [{ kind: "INTAKE", ...sale(100) }, ...contract(undefined, [1000, 2700, 4860])] },
  { slug: "musicoterapia-grupo", service: "musicoterapia", name: "Musicoterapia em grupo", format: "A partir de 4 participantes · valor para o grupo todo",
    options: [{ kind: "SINGLE", unit: "PER_GROUP", ...sale(600) }, ...contract("PER_GROUP", [1600, 4320, 7776])] },
  { slug: "iniciacao-musical-individual", service: "iniciacao-musical", name: "Iniciação musical individual", format: "Aula individual, na sua casa",
    options: [{ kind: "TRIAL", ...sale(80) }, ...contract(undefined, [400, 1080, 1944])] },
  { slug: "iniciacao-musical-grupo", service: "iniciacao-musical", name: "Iniciação musical em grupo", format: "Turmas a partir de 4 participantes · valor por pessoa",
    options: [{ kind: "TRIAL", unit: "PER_PERSON", ...sale(40) }, ...contract("PER_PERSON", [340, 900, 1620])] },
  { slug: "coro-terapeutico-organizacional", service: "coro-terapeutico", name: "Coro terapêutico organizacional", format: "Para empresas e instituições · valor para o grupo todo",
    options: contract("PER_GROUP") },
  { slug: "supervisao-virtual", service: "supervisao", name: "Supervisão clínica virtual", format: "Encontros online",
    options: [{ kind: "SINGLE", unit: "PER_HOUR", ...sale(300) }, ...contract(undefined, [1000, 2700, 4860])] },
  { slug: "supervisao-presencial", service: "supervisao", name: "Supervisão clínica presencial", format: "Encontros presenciais",
    options: [{ kind: "SINGLE", unit: "PER_HOUR", ...sale(450) }, ...contract(undefined, [1600, 4320, 7776])] },
  { slug: "consultoria", service: "consultoria", name: "Consultoria", format: "Setores público e privado",
    options: [{ kind: "SINGLE", unit: "PER_HOUR" }, ...contract()] },
];

export const OPTION_LABEL: Record<OptionKind, string> = {
  INTAKE: "Anamnese", TRIAL: "Aula experimental", SINGLE: "Sessão avulsa", MONTHLY: "Mensal", QUARTERLY: "Trimestral", SEMIANNUAL: "Semestral",
};
/** "Musicoterapia individual, mensal (4 sessões)" */
export function orderTitle(o: { productName: string; kind: OptionKind; sessions: number | null; quantity: number }) {
  const extra = [o.sessions ? `${o.sessions} sessões` : "", o.quantity > 1 ? `${o.quantity} pessoas` : ""].filter(Boolean).join(", ");
  return `${o.productName}, ${OPTION_LABEL[o.kind].toLowerCase()}${extra ? ` (${extra})` : ""}`;
}
