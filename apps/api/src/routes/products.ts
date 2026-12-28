import type { FastifyPluginAsync } from "fastify";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { DB } from "../db/client.js";
import { products } from "../db/schema.js";
import { OPTION_KINDS, PRICE_UNITS, SERVICE_KEYS } from "../domain/products.js";
import { requireAdmin } from "../lib/auth.js";
import { AppError } from "../lib/errors.js";
import { listProducts, publicProduct, replaceOptions } from "../services/products.js";

const optionSchema = z.object({
  kind: z.enum(OPTION_KINDS),
  priceCents: z.number().int().positive().max(10_000_000).nullable().default(null),
  unit: z.enum(PRICE_UNITS).nullable().default(null),
  sessions: z.number().int().positive().max(500).nullable().default(null),
  showPrice: z.boolean().default(false),
});
const productSchema = z.object({
  service: z.enum(SERVICE_KEYS),
  name: z.string().trim().min(2).max(140),
  format: z.string().trim().max(140).default(""),
  active: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
  options: z.array(optionSchema).max(OPTION_KINDS.length),
});

function checkOptions(options: z.infer<typeof optionSchema>[]) {
  if (new Set(options.map((o) => o.kind)).size !== options.length) throw new AppError(400, "duplicated_option", "Cada modalidade só pode aparecer uma vez por produto");
  if (options.some((o) => o.showPrice && o.priceCents === null)) throw new AppError(400, "missing_price", "Cadastre o valor antes de mostrar o preço no site");
}

const slugify = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const productRoutes: FastifyPluginAsync = async (app) => {
  app.get("/", async () => ({ products: (await listProducts(app.deps.db, true)).map((p) => publicProduct(p, app.deps.config.bipa().billingMode)) }));
};

export const adminProductRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("preHandler", async (req) => { await requireAdmin(req); });
  const { db } = app.deps;
  const params = z.object({ id: z.uuid() });
  const one = async (id: string) => (await listProducts(db)).find((p) => p.id === id);

  app.get("/", async () => ({ products: await listProducts(db) }));

  app.post("/", async (req) => {
    const { options, ...body } = productSchema.parse(req.body);
    checkOptions(options);
    const base = slugify(body.name) || "produto";
    const taken = new Set((await db.select({ slug: products.slug }).from(products)).map((p) => p.slug));
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    const id = await db.transaction(async (tx) => {
      const [p] = await tx.insert(products).values({ ...body, slug }).returning();
      await replaceOptions(tx as unknown as DB, p!.id, options);
      return p!.id;
    });
    return { product: await one(id) };
  });

  app.put("/:id", async (req) => {
    const { id } = params.parse(req.params);
    const { options, ...body } = productSchema.parse(req.body);
    checkOptions(options);
    await db.transaction(async (tx) => {
      const [p] = await tx.update(products).set(body).where(eq(products.id, id)).returning();
      if (!p) throw new AppError(404, "not_found", "Produto não encontrado");
      await replaceOptions(tx as unknown as DB, id, options);
    });
    return { product: await one(id) };
  });

  app.delete("/:id", async (req) => {
    const { id } = params.parse(req.params);
    const gone = await db.delete(products).where(eq(products.id, id)).returning({ id: products.id });
    if (!gone.length) throw new AppError(404, "not_found", "Produto não encontrado");
    return { ok: true };
  });
};
