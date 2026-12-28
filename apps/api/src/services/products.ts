import { and, asc, eq, inArray, notInArray, sql } from "drizzle-orm";
import type { DB } from "../db/client.js";
import { productOptions, products, type Product, type ProductOption } from "../db/schema.js";
import { DEFAULT_PRODUCTS, OPTION_KINDS, renews, type BillingMode, type OptionKind, type PriceUnit } from "../domain/products.js";

export type OptionInput = { kind: OptionKind; priceCents: number | null; unit: PriceUnit | null; sessions: number | null; showPrice: boolean };
export type ProductWithOptions = Product & { options: ProductOption[] };

const byKind = (a: { kind: OptionKind }, b: { kind: OptionKind }) => OPTION_KINDS.indexOf(a.kind) - OPTION_KINDS.indexOf(b.kind);

export async function listProducts(db: DB, onlyActive = false): Promise<ProductWithOptions[]> {
  const rows = await db.select().from(products).where(onlyActive ? eq(products.active, true) : undefined)
    .orderBy(asc(products.sortOrder), asc(products.name));
  if (!rows.length) return [];
  const opts = await db.select().from(productOptions).where(inArray(productOptions.productId, rows.map((r) => r.id)));
  return rows.map((p) => ({ ...p, options: opts.filter((o) => o.productId === p.id).sort(byKind) }));
}

/** O que o site pode ver: valor escondido nunca sai da API, so vira "Falar com o Guilherme". */
export function publicProduct(p: ProductWithOptions, mode: BillingMode) {
  return {
    slug: p.slug, service: p.service, name: p.name, format: p.format,
    options: p.options.map((o) => (o.showPrice && o.priceCents !== null
      ? { kind: o.kind, sessions: o.sessions, priceCents: o.priceCents, unit: o.unit, renews: renews(o.kind, mode) }
      : { kind: o.kind, sessions: o.sessions, priceCents: null, unit: null, renews: false })),
  };
}

/** Deixa as modalidades do produto exatamente iguais a lista recebida. */
export async function replaceOptions(db: DB, productId: string, options: OptionInput[]) {
  const kinds = options.map((o) => o.kind);
  await db.delete(productOptions).where(and(eq(productOptions.productId, productId), kinds.length ? notInArray(productOptions.kind, kinds) : undefined));
  if (!kinds.length) return;
  await db.insert(productOptions).values(options.map((o) => ({ ...o, productId }))).onConflictDoUpdate({
    target: [productOptions.productId, productOptions.kind],
    set: {
      priceCents: sql`excluded.price_cents`, unit: sql`excluded.unit`, sessions: sql`excluded.sessions`, showPrice: sql`excluded.show_price`,
    },
  });
}

/** Cria os produtos padrao que ainda nao existem. Nao mexe nos que ja estao cadastrados. */
export async function seedProducts(db: DB) {
  for (const [i, { options, ...p }] of DEFAULT_PRODUCTS.entries()) {
    const [created] = await db.insert(products).values({ ...p, sortOrder: i + 1 }).onConflictDoNothing().returning();
    if (created) await replaceOptions(db, created.id, options.map((o) => ({ priceCents: null, unit: null, showPrice: false, sessions: null, ...o })));
  }
}

/**
 * Preenche os valores a partir de { "<slug do produto>": { "<modalidade>": reais } }.
 * So altera o valor: o que aparece ou nao no site continua como estava.
 */
export async function importPrices(db: DB, table: Record<string, Record<string, number>>) {
  const all = await listProducts(db);
  const changes: { optionId: string; priceCents: number }[] = [];
  for (const [slug, prices] of Object.entries(table)) {
    const product = all.find((p) => p.slug === slug);
    if (!product) throw new Error(`Produto não encontrado: ${slug}`);
    for (const [kind, reais] of Object.entries(prices)) {
      const option = product.options.find((o) => o.kind === kind);
      if (!option) throw new Error(`${slug} não tem a modalidade ${kind}`);
      if (typeof reais !== "number" || !(reais > 0)) throw new Error(`Valor inválido em ${slug} / ${kind}`);
      changes.push({ optionId: option.id, priceCents: Math.round(reais * 100) });
    }
  }
  await db.transaction(async (tx) => {
    for (const c of changes) await tx.update(productOptions).set({ priceCents: c.priceCents }).where(eq(productOptions.id, c.optionId));
  });
  return changes.length;
}
