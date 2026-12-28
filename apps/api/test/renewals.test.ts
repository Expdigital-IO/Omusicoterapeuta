import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { orderRenewals, orders, subscriptions } from "../src/db/schema.js";
import { stableUuidv7, UUID_V7, uuidv7 } from "../src/lib/uuid.js";
import { seedProducts } from "../src/services/products.js";
import { makeAdmin, setup, signup } from "./helpers.js";

const CPF = "529.982.247-25";
const base = { name: "Joana Prado", phone: "(62) 99999-1234", email: "joana@example.com", message: "", consent: true, product: "musicoterapia-individual", kind: "MONTHLY", taxId: CPF };

async function shop(env: Record<string, string> = {}) {
  const clock = { d: new Date("2026-12-28T15:00:00Z") };
  const ctx = await setup(env, () => clock.d);
  await seedProducts(ctx.db);
  const { cookie } = await makeAdmin(ctx);
  ctx.mailer.sent.length = 0;
  const post = (url: string, payload: Record<string, unknown> = {}, headers = {}) => ctx.app.inject({ method: "POST", url: `/api${url}`, payload, headers });
  const buy = (payload: Record<string, unknown> = {}) => post("/orders", { ...base, ...payload });
  const row = async (id: string) => (await ctx.db.select().from(orders).where(eq(orders.id, id)))[0]!;
  const admin = async (url: string) => (await ctx.app.inject({ url: `/api/admin${url}`, headers: { cookie } })).json();
  /** compra e autoriza no banco */
  const contract = async () => {
    const { order, manageToken } = (await buy()).json();
    const rid = (await row(order.id)).bipaRecurrenceId!;
    await ctx.bipa.simulateAuthorize(rid);
    return { id: order.id as string, token: manageToken as string, rid };
  };
  const subjects = () => ctx.mailer.sent.splice(0).map((m) => `${m.to}: ${m.subject}`).sort();
  return { ...ctx, clock, cookie, post, buy, row, admin, contract, subjects };
}

describe("atendimento mensal com Pix Automatico", () => {
  it("mostra a renovacao antes da compra e so vende o mensal com o CPF de quem paga", async () => {
    const { app, buy, row, bipa } = await shop();
    const p = (await app.inject({ url: "/api/products" })).json().products.find((x: { slug: string }) => x.slug === base.product);
    expect(p.options.map((o: { kind: string; renews: boolean }) => [o.kind, o.renews])).toEqual([["INTAKE", false], ["MONTHLY", true], ["QUARTERLY", false], ["SEMIANNUAL", false]]);
    expect((await buy({ taxId: undefined })).json().error.code).toBe("tax_id_required");
    expect((await buy({ taxId: "111.111.111-11" })).statusCode).toBe(400);
    expect(bipa.recurrences.size).toBe(0);

    const r = await buy();
    expect(r.statusCode).toBe(201);
    const { order: o, manageToken } = r.json();
    expect(o).toMatchObject({ autoRenew: true, renewalStatus: "PENDING", status: "PENDING", amountCents: 100000, nextChargeOn: "2027-01-28", brcode: expect.stringMatching(/^000201/) });
    expect(manageToken).toMatch(new RegExp(`^${o.id}\\.`));
    const rec = [...bipa.recurrences.values()][0]!.rec;
    expect(rec).toMatchObject({ interval: "MONTHLY", starts_on: "2027-01-28", reference: o.code, description: "Musicoterapia individual", journey: "QR_CODE_AND_PAYMENT", amount: { min_units: "100000" } });
    expect(bipa.charges.size).toBe(0);
    // o CPF vai para a Bipa e nao fica no banco; o link publico do pedido nao entrega o codigo de cancelamento
    expect(JSON.stringify(await row(o.id))).not.toMatch(/52998224725/);
    expect((await app.inject({ url: `/api/orders/${o.id}` })).body).not.toContain(manageToken.split(".")[1]);
  });

  it("paga, renova, falha, volta a pagar e cada aviso sai uma vez", async () => {
    const { contract, bipa, app, admin, row, clock, subjects, db } = await shop();
    const { id, rid } = await contract();
    await app.deps.orders.syncRenewal(rid);
    await app.deps.orders.reconcile();
    expect(await row(id)).toMatchObject({ status: "PAID", renewalStatus: "ACTIVE", paidUntil: "2027-01-28", nextChargeOn: "2027-01-28", brcode: expect.any(String) });
    expect((await app.inject({ url: `/api/orders/${id}` })).json().order.brcode).toBeNull();
    expect(subjects()).toEqual(["admin@example.com: Atendimento pago: Joana Prado", "joana@example.com: Pagamento confirmado: seu atendimento está garantido"]);

    clock.d = new Date("2027-01-28T12:00:00Z");
    await bipa.simulateCharge(rid, "SETTLED");
    await Promise.all([app.deps.orders.syncRenewal(rid), app.deps.orders.syncRenewal(rid)]);
    expect(await row(id)).toMatchObject({ renewalStatus: "ACTIVE", paidUntil: "2027-02-28", nextChargeOn: "2027-02-28" });
    expect(subjects()).toEqual(["admin@example.com: Renovou: Joana Prado", "joana@example.com: Renovação confirmada"]);

    clock.d = new Date("2027-02-28T12:00:00Z");
    await bipa.simulateCharge(rid, "FAILED");
    expect(await row(id)).toMatchObject({ renewalStatus: "PAST_DUE", paidUntil: "2027-02-28", nextChargeOn: "2027-03-28" });
    expect(subjects()).toEqual(["admin@example.com: Renovação não paga: Joana Prado", "joana@example.com: Não conseguimos renovar o seu atendimento"]);
    expect(await admin("/dashboard")).toMatchObject({ monthlyActive: 1, monthlyPastDue: 1, mrrCents: 100000 });

    clock.d = new Date("2027-03-28T12:00:00Z");
    await bipa.simulateCharge(rid, "SETTLED");
    expect(await row(id)).toMatchObject({ renewalStatus: "ACTIVE", paidUntil: "2027-04-28", nextChargeOn: "2027-04-28" });
    expect((await db.select().from(orderRenewals)).map((r) => r.status).sort()).toEqual(["FAILED", "PAID", "PAID"]);
  });

  it("entra no financeiro: receita, recorrencia, previsao e lista de pagamentos", async () => {
    const { contract, bipa, admin, app, cookie } = await shop();
    const { rid } = await contract();
    await bipa.simulateCharge(rid, "SETTLED");
    const fin = await admin("/finance/summary?months=6");
    expect(fin).toMatchObject({
      mrrCents: 100000, activeCount: 1, currentMonthCents: 200000, orders: { monthCents: 200000, monthCount: 2 },
      byPlan: [{ plan: "Musicoterapia individual", interval: "MONTHLY", count: 1, mrrCents: 100000 }],
      forecast30Cents: 0, forecast90Cents: 200000, // proxima em 28/02 e depois em 28/03
    });
    const list = (await admin("/finance/payments")).payments;
    expect(list.map((p: { kind: string }) => p.kind).sort()).toEqual(["ORDER", "ORDER_RENEWAL"]);
    expect((await app.inject({ url: "/api/admin/finance/payments.csv", headers: { cookie } })).body).toContain("Renovação de atendimento");
    expect((await admin("/orders")).orders[0]).toMatchObject({ renewalStatus: "ACTIVE", renewals: [{ status: "PAID", amountCents: 100000 }], manageUrl: expect.stringContaining("/contrato#") });
  });
});

describe("cancelar sem conta", () => {
  it("o link mostra o contrato sem dados pessoais e cancela na Bipa uma unica vez", async () => {
    const { contract, post, bipa, row, subjects, clock, app } = await shop();
    const { id, token, rid } = await contract();
    subjects();
    const view = await post("/orders/manage", { token });
    expect(view.json().order).toMatchObject({ renewalStatus: "ACTIVE", nextChargeOn: "2027-01-28" });
    expect(view.body).not.toMatch(/Joana|99999|example/);

    for (let i = 0; i < 2; i++) expect((await post("/orders/manage/cancel", { token })).json().order).toMatchObject({ renewalStatus: "CANCELED", nextChargeOn: null, paidUntil: "2027-01-28" });
    expect(bipa.recurrences.get(rid)!.rec.status).toBe("CANCELLED");
    expect(await row(id)).toMatchObject({ status: "PAID", canceledBy: "CLIENT", canceledAt: expect.any(Date) });
    expect(subjects()).toEqual(["admin@example.com: Cancelou a renovação: Joana Prado", "joana@example.com: Renovação cancelada"]);

    // cobranca que ja estava no banco: registra o pagamento sem reativar o contrato
    clock.d = new Date("2027-01-28T12:00:00Z");
    await bipa.simulateCharge(rid, "SETTLED");
    await app.deps.orders.reconcile();
    expect(await row(id)).toMatchObject({ renewalStatus: "CANCELED", nextChargeOn: null, paidUntil: "2027-02-28" });
  });

  it("recusa codigo adulterado e o de um pedido sem renovacao", async () => {
    const { contract, buy, post, app, row } = await shop();
    const { id, token } = await contract();
    const other = (await buy({ email: "outra@example.com" })).json();
    const single = (await buy({ kind: "QUARTERLY" })).json().order.id;
    for (const bad of ["", "x", id, `${id}.`, `${id}.${other.manageToken.split(".")[1]}`, `${token}x`, app.deps.orders.manageToken({ id: single })]) {
      expect((await post("/orders/manage/cancel", { token: bad })).statusCode).toBe(404);
    }
    expect((await row(id)).renewalStatus).toBe("ACTIVE");
  });

  it("manda o link de novo por e-mail sem revelar quem e cliente", async () => {
    const { contract, post, mailer } = await shop();
    const { token } = await contract();
    mailer.sent.length = 0;
    const known = await post("/orders/manage/link", { email: "JOANA@example.com" });
    const unknown = await post("/orders/manage/link", { email: "ninguem@example.com" });
    expect(known.body).toBe(unknown.body);
    await expect.poll(() => mailer.sent.length).toBe(1);
    expect(mailer.sent[0]).toMatchObject({ to: "joana@example.com", html: expect.stringContaining(`/contrato#${token}`) });
  });

  it("cancelamento pelo app do banco e pelo painel; dados so somem com a renovacao cancelada", async () => {
    const ctx = await shop();
    const { contract, bipa, row, app, cookie, post } = ctx;
    const a = await contract();
    const del = (id: string) => app.inject({ method: "DELETE", url: `/api/admin/orders/${id}`, headers: { cookie } });
    expect((await del(a.id)).json().error.code).toBe("renewal_active");
    await bipa.simulatePayerCancel(a.rid);
    expect(await row(a.id)).toMatchObject({ renewalStatus: "CANCELED", canceledBy: "PAYER_BANK" });
    expect((await del(a.id)).statusCode).toBe(200);
    expect(await row(a.id)).toMatchObject({ name: "Dados removidos", email: "" });

    const b = await contract();
    const real = bipa.cancelPixRecurrence.bind(bipa);
    bipa.cancelPixRecurrence = async () => { throw new Error("fora do ar"); };
    expect((await post("/orders/manage/cancel", { token: b.token })).statusCode).toBe(502);
    expect(await row(b.id)).toMatchObject({ renewalStatus: "ACTIVE", canceledBy: null });
    bipa.cancelPixRecurrence = real;
    expect((await post(`/admin/orders/${b.id}/cancel-renewal`, {}, { cookie })).json().order).toMatchObject({ renewalStatus: "CANCELED", canceledBy: "ADMIN" });
    expect((await post(`/admin/orders/${b.id}/cancel-renewal`)).statusCode).toBe(401);
  });
});

describe("casos que dariam prejuizo", () => {
  it("QR do mensal vale um dia: depois disso sai do ar na Bipa, sem aviso de cancelamento", async () => {
    const { buy, row, bipa, clock, app, subjects } = await shop();
    const { order } = (await buy()).json();
    clock.d = new Date("2026-12-29T16:00:00Z");
    await app.deps.orders.refreshPending();
    expect(await row(order.id)).toMatchObject({ status: "EXPIRED", renewalStatus: "EXPIRED", nextChargeOn: null });
    expect([...bipa.recurrences.values()][0]!.rec.status).toBe("CANCELLED");
    expect(subjects()).toEqual([]);
  });

  it("refazer o mensal tira o QR antigo do ar, mas nunca mexe em um que acabou de ser pago", async () => {
    const { buy, row, bipa } = await shop();
    const a = (await buy()).json().order, b = (await buy()).json().order;
    expect(b.id).not.toBe(a.id);
    expect(await row(a.id)).toMatchObject({ status: "EXPIRED" });
    // o pagamento de b chegou na Bipa, e o webhook ainda nao
    const notify = bipa.onEvent;
    bipa.onEvent = undefined;
    await bipa.simulateAuthorize((await row(b.id)).bipaRecurrenceId!);
    bipa.onEvent = notify;
    await buy();
    expect(await row(b.id)).toMatchObject({ status: "PAID", renewalStatus: "ACTIVE" });
  });

  it("pagou sem autorizar: o mes vale, nao renova e o Guilherme fica sabendo", async () => {
    const { buy, row, bipa, mailer, app } = await shop();
    const { order } = (await buy()).json();
    const rid = (await row(order.id)).bipaRecurrenceId!;
    await bipa.simulatePaidWithoutAuthorization(rid);
    expect(await row(order.id)).toMatchObject({ status: "PAID", renewalStatus: "EXPIRED", paidUntil: "2027-01-28", nextChargeOn: null });
    expect(mailer.sent.map((m) => m.html).join()).toMatch(/não ficou ativa.*não ficou ativa/s);
    // devolvido no painel da Bipa: sai da receita
    bipa.recurrences.get(rid)!.rec.qr_code!.immediate_pix_returned_at = "2026-12-28T16:00:00Z";
    await app.deps.orders.reconcile();
    expect(await row(order.id)).toMatchObject({ status: "CANCELED" });
  });

  it("CNPJ com menos de 6 meses: no modo Pix por ciclo, o mensal vira um Pix unico e nao pede CPF", async () => {
    const { buy, app, bipa } = await shop({ BILLING_MODE: "pix_cobranca" });
    const p = (await app.inject({ url: "/api/products" })).json().products[0];
    expect(p.options.some((o: { renews: boolean }) => o.renews)).toBe(false);
    const r = (await buy({ taxId: undefined })).json();
    expect(r).toMatchObject({ manageToken: null, order: { autoRenew: false, renewalStatus: null, nextChargeOn: null } });
    expect([bipa.charges.size, bipa.recurrences.size]).toEqual([1, 0]);
  });

  it("toda escrita na Bipa usa UUIDv7, e a mesma cobranca de ciclo repete a mesma chave", async () => {
    expect(uuidv7()).toMatch(UUID_V7);
    expect(new Set(Array.from({ length: 200 }, () => uuidv7())).size).toBe(200);
    expect(stableUuidv7("a", 1)).toBe(stableUuidv7("a", 1));
    expect(stableUuidv7("a", 1)).toMatch(UUID_V7);
    expect(stableUuidv7("b", 1)).not.toBe(stableUuidv7("a", 1));
    const { bipa } = await shop();
    await expect(bipa.createPixCharge({ idempotency_key: crypto.randomUUID(), amount_brl_min_units: "100" })).rejects.toThrow(/idempotency_key/);
  });

  it("assinatura das aulas: checkout abandonado sai do ar em um dia, sem e-mail de cancelamento", async () => {
    const { app, db, bipa, clock, mailer } = await shop();
    const { cookie } = await signup(app, "aluna2@example.com");
    mailer.sent.length = 0;
    await app.inject({ method: "POST", url: "/api/subscriptions/checkout", headers: { cookie }, payload: { planSlug: "mensal" } });
    clock.d = new Date("2026-12-29T16:00:00Z");
    await app.deps.billing.refreshPendingCheckouts();
    expect((await db.select().from(subscriptions))[0]).toMatchObject({ status: "EXPIRED" });
    expect([...bipa.recurrences.values()][0]!.rec.status).toBe("CANCELLED");
    expect(mailer.sent).toEqual([]);
  });
});
