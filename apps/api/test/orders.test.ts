import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { orders, productOptions, products } from "../src/db/schema.js";
import { importPrices, listProducts, seedProducts } from "../src/services/products.js";
import { makeAdmin, setup, signup } from "./helpers.js";

const buyer = { name: "Joana Prado", phone: "(62) 99999-1234", email: "Joana@Example.com", message: "Prefiro <b>manhã</b>", consent: true };
const base = { ...buyer, product: "musicoterapia-individual", kind: "QUARTERLY" };

async function shop(now?: () => Date) {
  const ctx = await setup({}, now);
  await seedProducts(ctx.db);
  const buy = (payload: Record<string, unknown> = {}) => ctx.app.inject({ method: "POST", url: "/api/orders", payload: { ...base, ...payload } });
  const status = async (id: string) => (await ctx.app.inject({ url: `/api/orders/${id}` })).json().order;
  return { ...ctx, buy, status };
}

describe("compra de atendimento por Pix", () => {
  it("gera o Pix com o preco do banco, confirma pelo webhook e avisa cliente e admin uma vez", async () => {
    const ctx = await shop();
    const { bipa, buy, status, mailer, db } = ctx;
    const { cookie } = await makeAdmin(ctx);
    mailer.sent.length = 0;

    const r = await buy({ amountCents: 1, priceCents: 1 });
    expect(r.statusCode).toBe(201);
    const o = r.json().order;
    expect(o).toMatchObject({ productName: "Musicoterapia individual", kind: "QUARTERLY", sessions: 12, quantity: 1, amountCents: 270000, status: "PENDING", autoRenew: false, renewalStatus: null });
    expect(r.json().manageToken).toBeNull();
    expect(o.brcode).toMatch(/^000201/);
    expect(o.code).toMatch(/^AT-[0-9A-F]{8}$/);
    const [chargeId, charge] = [...bipa.charges.entries()][0]!;
    expect(charge.amount.min_units).toBe("270000");

    await bipa.simulatePixChargePaid(chargeId);
    await ctx.app.deps.billing.syncPixCharge(chargeId); // chamada repetida nao faz nada
    await ctx.app.deps.orders.sync(chargeId);
    expect(await status(o.id)).toMatchObject({ status: "PAID", brcode: null });
    expect(mailer.sent.map((m) => m.to).sort()).toEqual(["admin@example.com", "joana@example.com"]);
    expect(mailer.sent.map((m) => m.html).join()).toContain("trimestral (12 sessões)");
    expect(mailer.sent.map((m) => m.html).join()).not.toContain("<b>manhã</b>");

    const get = async (url: string) => (await ctx.app.inject({ url: `/api/admin${url}`, headers: { cookie } })).json();
    expect(await get("/dashboard")).toMatchObject({ ordersToSchedule: 1, revenueLast30dCents: 270000 });
    const fin = await get("/finance/summary?months=6");
    expect(fin).toMatchObject({ currentMonthCents: 270000, orders: { monthCents: 270000, monthCount: 1 }, mrrCents: 0 });
    expect((await get("/finance/payments?status=PAID")).payments[0]).toMatchObject({ kind: "ORDER", amountCents: 270000, student: { id: null, name: "Joana Prado" } });
    expect((await ctx.app.inject({ url: "/api/admin/finance/payments.csv", headers: { cookie } })).body).toContain("Atendimento");

    const [row] = (await get("/orders")).orders;
    expect(row).toMatchObject({ name: "Joana Prado", phone: "62999991234", status: "PAID", scheduledAt: null });
    const patch = await ctx.app.inject({ method: "PATCH", url: `/api/admin/orders/${row.id}`, headers: { cookie }, payload: { scheduled: true, note: "Terças, 9h" } });
    expect(patch.json().order).toMatchObject({ note: "Terças, 9h", scheduledAt: expect.any(String) });
    expect((await get("/dashboard")).ordersToSchedule).toBe(0);

    // excluir um pedido pago apaga os dados da pessoa e mantem o registro do pagamento
    await ctx.app.inject({ method: "DELETE", url: `/api/admin/orders/${row.id}`, headers: { cookie } });
    const [kept] = await db.select().from(orders);
    expect(kept).toMatchObject({ status: "PAID", amountCents: 270000, name: "Dados removidos", phone: "", email: "", message: "" });
  });

  it("cobra por pessoa so onde o preco e por pessoa", async () => {
    const { buy } = await shop();
    expect((await buy({ product: "iniciacao-musical-grupo", quantity: 3 })).json().order).toMatchObject({ quantity: 3, amountCents: 270000 });
    expect((await buy({ product: "musicoterapia-grupo", quantity: 5 })).json().order).toMatchObject({ quantity: 1, amountCents: 432000 });
    expect((await buy({ product: "iniciacao-musical-grupo", kind: "SEMIANNUAL", quantity: 50 })).json().error.code).toBe("amount_too_high");
  });

  it("nao vende o que esta sem preco no site, desativado ou que nao existe", async () => {
    const { buy, db, bipa } = await shop();
    await importPrices(db, { "coro-terapeutico-organizacional": { MONTHLY: 777 }, consultoria: { SINGLE: 888 } });
    for (const [product, kind] of [["coro-terapeutico-organizacional", "MONTHLY"], ["consultoria", "SINGLE"]]) {
      const r = await buy({ product, kind });
      expect(r.statusCode).toBe(409);
      expect(r.json().error.code).toBe("not_for_sale");
      expect(r.body).not.toMatch(/777|888/);
    }
    const mt = (await listProducts(db)).find((p) => p.slug === "musicoterapia-individual")!;
    await db.update(productOptions).set({ showPrice: false }).where(eq(productOptions.id, mt.options.find((o) => o.kind === "QUARTERLY")!.id));
    expect((await buy()).statusCode).toBe(409);
    await db.update(products).set({ active: false }).where(eq(products.id, mt.id));
    expect((await buy({ kind: "INTAKE" })).statusCode).toBe(404);
    expect((await buy({ product: "inventado" })).statusCode).toBe(404);
    expect(bipa.charges.size).toBe(0);
    expect(await db.select().from(orders)).toHaveLength(0);
  });

  it("recusa dados invalidos e nunca expoe os dados do cliente no link do pedido", async () => {
    const { buy, app } = await shop();
    for (const bad of [{ consent: false }, { phone: "123" }, { email: "x" }, { quantity: 0 }, { kind: "ANNUAL" }]) {
      expect((await buy(bad)).statusCode).toBe(400);
    }
    const r = await buy();
    const o = r.json().order;
    const pub = await app.inject({ url: `/api/orders/${o.id}` });
    expect(r.body + pub.body).not.toMatch(/Joana|99999|example|manhã/i);
    expect((await app.inject({ url: "/api/orders/nao-e-id" })).statusCode).toBe(400);
    expect((await app.inject({ url: "/api/orders/00000000-0000-4000-8000-000000000000" })).statusCode).toBe(404);
    const { cookie } = await signup(app);
    expect((await app.inject({ url: "/api/admin/orders", headers: { cookie } })).statusCode).toBe(403);
    expect((await app.inject({ url: "/api/admin/orders" })).statusCode).toBe(401);
  });

  it("excluir um pedido aberto cancela o Pix antes; sem cancelar, o pedido fica", async () => {
    const ctx = await shop();
    const { buy, bipa, db, app } = ctx;
    const { cookie } = await makeAdmin(ctx);
    const del = (id: string) => app.inject({ method: "DELETE", url: `/api/admin/orders/${id}`, headers: { cookie } });
    const a = (await buy()).json().order, b = (await buy({ email: "outra@example.com" })).json().order;
    expect((await del(a.id)).statusCode).toBe(200);
    expect([...bipa.charges.values()][0]!.canceled).toBeTruthy();
    bipa.cancelPixCharge = async () => { throw new Error("fora do ar"); };
    expect((await del(b.id)).statusCode).toBe(409);
    expect((await db.select().from(orders)).map((o) => o.id)).toEqual([b.id]);
  });

  it("Pix vencido expira e, se a Bipa falhar, a pessoa recebe um erro claro", async () => {
    const clock = { d: new Date("2026-12-28T12:00:00Z") };
    const { buy, status, bipa, db, app } = await shop(() => clock.d);
    const o = (await buy()).json().order;
    clock.d = new Date("2026-12-30T12:00:00Z");
    await app.deps.orders.refreshPending();
    expect((await status(o.id)).status).toBe("EXPIRED");

    const { BipaApiError } = await import("../src/bipa/types.js");
    bipa.createPixCharge = async () => { throw new BipaApiError(500, "INTERNAL", "fora do ar"); };
    const fail = await buy();
    expect(fail.statusCode).toBe(502);
    expect(fail.json().error.code).toBe("payment_provider_error");
    expect((await db.select().from(orders)).map((x) => x.status).sort()).toEqual(["CANCELED", "EXPIRED"]);
  });

  it("recarregar ou voltar com o Pix aberto reaproveita o mesmo pedido", async () => {
    const { buy, bipa } = await shop();
    const a = (await buy()).json().order;
    expect((await buy()).json().order.id).toBe(a.id);
    expect((await buy({ phone: "(62) 98888-0000" })).json().order.id).not.toBe(a.id);
    await bipa.simulatePixChargePaid([...bipa.charges.keys()][0]!);
    expect((await buy()).json().order.id).not.toBe(a.id);
  });
});
