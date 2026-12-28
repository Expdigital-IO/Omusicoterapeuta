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
/** Ordem de exibicao das modalidades. */
export const OPTION_KINDS: [OptionKind, ...OptionKind[]] = ["INTAKE", "TRIAL", "SINGLE", "MONTHLY", "QUARTERLY", "SEMIANNUAL"];
export const PRICE_UNITS: [PriceUnit, ...PriceUnit[]] = ["PER_SESSION", "PER_HOUR", "PER_PERSON", "PER_GROUP"];

type Seed = {
  slug: string; service: ServiceKey; name: string; format: string;
  options: { kind: OptionKind; unit?: PriceUnit; priceCents?: number; sessions?: number; showPrice?: boolean }[];
};
/** Todo contrato tem 4 sessoes por mes. */
const contract = (unit?: PriceUnit): Seed["options"] => [
  { kind: "MONTHLY", sessions: 4, unit }, { kind: "QUARTERLY", sessions: 12, unit }, { kind: "SEMIANNUAL", sessions: 24, unit },
];

/**
 * Estrutura inicial dos atendimentos. O repositorio e publico: aqui so entram os valores que aparecem no site.
 * Os demais sao cadastrados em /admin/produtos ou com `npm run products:import` a partir de um arquivo fora do repositorio.
 */
export const DEFAULT_PRODUCTS: Seed[] = [
  { slug: "musicoterapia-individual", service: "musicoterapia", name: "Musicoterapia individual", format: "Sessão individual domiciliar",
    options: [{ kind: "INTAKE", priceCents: 10000, showPrice: true }, ...contract()] },
  { slug: "musicoterapia-grupo", service: "musicoterapia", name: "Musicoterapia em grupo", format: "A partir de 4 participantes · valor por sessão para o grupo",
    options: [{ kind: "SINGLE", unit: "PER_SESSION" }, ...contract("PER_GROUP")] },
  { slug: "iniciacao-musical-individual", service: "iniciacao-musical", name: "Iniciação musical individual", format: "Aula individual domiciliar",
    options: [{ kind: "TRIAL", priceCents: 8000, showPrice: true }, ...contract()] },
  { slug: "iniciacao-musical-grupo", service: "iniciacao-musical", name: "Iniciação musical em grupo", format: "A partir de 4 participantes · valor por pessoa",
    options: [{ kind: "TRIAL", unit: "PER_PERSON", priceCents: 4000, showPrice: true }, ...contract("PER_PERSON")] },
  { slug: "coro-terapeutico-organizacional", service: "coro-terapeutico", name: "Coro terapêutico organizacional", format: "Para empresas e instituições · valor por sessão para o grupo",
    options: contract("PER_GROUP") },
  { slug: "supervisao-virtual", service: "supervisao", name: "Supervisão clínica virtual", format: "Online",
    options: [{ kind: "SINGLE", unit: "PER_HOUR" }, ...contract()] },
  { slug: "supervisao-presencial", service: "supervisao", name: "Supervisão clínica presencial", format: "Presencial",
    options: [{ kind: "SINGLE", unit: "PER_HOUR" }, ...contract()] },
  { slug: "consultoria", service: "consultoria", name: "Consultoria", format: "Setores público e privado",
    options: [{ kind: "SINGLE", unit: "PER_HOUR" }, ...contract()] },
];
