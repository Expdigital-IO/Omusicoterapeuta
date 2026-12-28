import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { leads, products } from "../src/db/schema.js";
import { DEFAULT_PRODUCTS } from "../src/domain/products.js";
import { importPrices, listProducts, seedProducts } from "../src/services/products.js";
import { makeAdmin, setup } from "./helpers.js";

type Opt = { kind: string; priceCents: number | null; showPrice: boolean };

describe("produtos (atendimentos)", () => {
  it("cria os 8 produtos da planilha uma vez so e preserva o que o admin mudou", async () => {
    const { db } = await setup();
    await seedProducts(db);
    await db.update(products).set({ name: "Nome novo" }).where(eq(products.slug, "consultoria"));
    await seedProducts(db);
    const all = await listProducts(db);
    expect(all).toHaveLength(8);
    expect(all.find((p) => p.slug === "consultoria")!.name).toBe("Nome novo");
    expect(all[0]!.options.map((o) => o.kind)).toEqual(["INTAKE", "MONTHLY", "QUARTERLY", "SEMIANNUAL"]);
    for (const p of all) {
      const sessions = p.options.filter((o) => ["MONTHLY", "QUARTERLY", "SEMIANNUAL"].includes(o.kind)).map((o) => o.sessions);
      expect(sessions, p.slug).toEqual([4, 12, 24]);
    }
    const units = (slug: string) => all.find((p) => p.slug === slug)!.options.map((o) => o.unit);
    expect(units("musicoterapia-grupo")).toEqual(Array(4).fill("PER_GROUP"));
    expect(units("iniciacao-musical-grupo")).toEqual(Array(4).fill("PER_PERSON"));
  });

  it("API publica nunca devolve valor escondido nem produto desativado", async () => {
    const { app, db } = await setup();
    await seedProducts(db);
    await importPrices(db, { "coro-terapeutico-organizacional": { MONTHLY: 1234.5 }, consultoria: { SINGLE: 777 } });
    await db.update(products).set({ active: false }).where(eq(products.slug, "supervisao-virtual"));
    const r = await app.inject({ url: "/api/products" });
    const list = r.json().products as { slug: string; options: Opt[] }[];
    expect(list).toHaveLength(7);
    expect(r.body).not.toContain("123450");
    expect(r.body).not.toContain("77700");
    expect(r.body).not.toContain("showPrice");
    const shown = list.filter((p) => p.options.some((o) => o.priceCents !== null)).map((p) => p.slug);
    expect(shown).toEqual(["musicoterapia-individual", "musicoterapia-grupo", "iniciacao-musical-individual", "iniciacao-musical-grupo", "supervisao-presencial"]);
    expect(list.find((p) => p.slug === "supervisao-presencial")!.options.map((o) => o.priceCents)).toEqual([45000, 160000, 432000, 777600]);
  });

  it("o codigo publico nao traz valores do coro para empresas nem da consultoria", () => {
    for (const p of DEFAULT_PRODUCTS.filter((x) => ["coro-terapeutico", "consultoria"].includes(x.service))) {
      for (const o of p.options) expect(o.priceCents === undefined && !o.showPrice, `${p.slug} ${o.kind}`).toBe(true);
    }
  });

  it("admin liga e desliga o preco, troca modalidades, cria e exclui", async () => {
    const ctx = await setup();
    const { app, db } = ctx;
    await seedProducts(db);
    const { cookie } = await makeAdmin(ctx);
    const headers = { cookie };
    const get = async (slug: string) => (await app.inject({ url: "/api/products" })).json().products.find((p: { slug: string }) => p.slug === slug);
    const p = (await listProducts(db)).find((x) => x.slug === "consultoria")!;
    const body = { service: p.service, name: p.name, format: p.format, active: true, sortOrder: p.sortOrder };

    const put = (options: unknown[]) => app.inject({ method: "PUT", url: `/api/admin/products/${p.id}`, headers, payload: { ...body, options } });
    expect((await put([{ kind: "SINGLE", priceCents: null, showPrice: true }])).json().error.code).toBe("missing_price");
    expect((await put([{ kind: "SINGLE" }, { kind: "SINGLE" }])).json().error.code).toBe("duplicated_option");
    expect((await put([{ kind: "SINGLE", priceCents: 50000, unit: "PER_HOUR", showPrice: true }, { kind: "MONTHLY", priceCents: 66600, sessions: 4 }])).statusCode).toBe(200);
    expect((await get("consultoria")).options).toEqual([
      { kind: "SINGLE", sessions: null, priceCents: 50000, unit: "PER_HOUR", renews: false },
      { kind: "MONTHLY", sessions: 4, priceCents: null, unit: null, renews: false },
    ]);
    await put([{ kind: "SINGLE", priceCents: 50000, unit: "PER_HOUR", showPrice: false }]);
    expect((await get("consultoria")).options).toEqual([{ kind: "SINGLE", sessions: null, priceCents: null, unit: null, renews: false }]);

    const novo = await app.inject({ method: "POST", url: "/api/admin/products", headers, payload: { service: "aba", name: "Consultoria", options: [] } });
    expect(novo.json().product.slug).toBe("consultoria-2");
    expect((await app.inject({ method: "DELETE", url: `/api/admin/products/${novo.json().product.id}`, headers })).statusCode).toBe(200);
    expect(await get("consultoria-2")).toBeUndefined();
    expect((await app.inject({ url: "/api/admin/products" })).statusCode).toBe(401);
  });

  it("importacao recusa produto, modalidade ou valor desconhecido sem gravar nada", async () => {
    const { db } = await setup();
    await seedProducts(db);
    const tables: Record<string, Record<string, number>>[] = [{ nada: { SINGLE: 1 } }, { consultoria: { MONTHLY: 10, TRIAL: 1 } }, { consultoria: { MONTHLY: 10, SINGLE: -1 } }];
    for (const bad of tables) {
      await expect(importPrices(db, bad)).rejects.toThrow();
    }
    expect((await listProducts(db)).find((p) => p.slug === "consultoria")!.options.every((o) => o.priceCents === null)).toBe(true);
  });

  it("pedido guarda o nome do produto escolhido", async () => {
    const { app, db } = await setup();
    await seedProducts(db);
    const base = { name: "Rui", phone: "62999991234", service: "musicoterapia", consent: true };
    await app.inject({ method: "POST", url: "/api/leads", payload: { ...base, product: "musicoterapia-grupo" } });
    await app.inject({ method: "POST", url: "/api/leads", payload: { ...base, product: "inventado" } });
    expect((await db.select().from(leads)).map((l) => l.product).sort()).toEqual(["Musicoterapia em grupo", null].sort());
  });
});
