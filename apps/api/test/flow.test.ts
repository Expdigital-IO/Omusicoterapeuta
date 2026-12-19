import { describe, expect, it } from "vitest";
import { signBipaPayload } from "../src/bipa/signature.js";
import { webhookEvents } from "../src/db/schema.js";
import { setup, signup } from "./helpers.js";

const NOW = new Date("2026-12-19T15:00:00Z");

describe("fluxo de assinatura com Pix Automatico (mock da Bipa)", () => {
  it("checkout -> autoriza -> ativo -> renova -> falha -> cancela", async () => {
    const { app, bipa } = await setup({}, () => NOW);
    const { cookie } = await signup(app);

    const plansRes = await app.inject({ url: "/api/plans" });
    const anual = plansRes.json().plans.find((p: { slug: string }) => p.slug === "anual");
    expect(anual.savingsPercent).toBe(17);

    const co = await app.inject({ method: "POST", url: "/api/subscriptions/checkout", headers: { cookie }, payload: { planSlug: "mensal" } });
    expect(co.statusCode).toBe(200);
    const sub = co.json().subscription;
    expect(sub.status).toBe("PENDING");
    expect(sub.checkout.brcode).toMatch(/^000201/);
    expect(co.json().access).toBe(false);

    // recarregar a pagina reaproveita o mesmo checkout
    const co2 = await app.inject({ method: "POST", url: "/api/subscriptions/checkout", headers: { cookie }, payload: { planSlug: "mensal" } });
    expect(co2.json().subscription.id).toBe(sub.id);
    expect(bipa.recurrences.size).toBe(1);

    const rid = [...bipa.recurrences.keys()][0]!;
    const sent = [...bipa.recurrences.values()][0]!.rec;
    expect(sent.starts_on).toBe("2027-01-19");
    expect(sent.qr_code?.immediate_amount?.min_units).toBe("19700");

    await bipa.simulateAuthorize(rid);
    let me = (await app.inject({ url: "/api/subscriptions/me", headers: { cookie } })).json();
    expect(me.subscription.status).toBe("ACTIVE");
    expect(me.subscription.currentPeriodEnd).toBe("2027-01-19");
    expect(me.access).toBe(true);
    expect(me.payments.some((p: { kind: string }) => p.kind === "FIRST_PIX")).toBe(true);

    await bipa.simulateCharge(rid, "SETTLED", "2027-01-19");
    me = (await app.inject({ url: "/api/subscriptions/me", headers: { cookie } })).json();
    expect(me.subscription.currentPeriodEnd).toBe("2027-02-19");

    // nao pode assinar de novo com uma ativa
    const dup = await app.inject({ method: "POST", url: "/api/subscriptions/checkout", headers: { cookie }, payload: { planSlug: "anual" } });
    expect(dup.statusCode).toBe(409);

    const cancel = await app.inject({ method: "POST", url: "/api/subscriptions/me/cancel", headers: { cookie } });
    expect(cancel.json().subscription.status).toBe("CANCELED");
    expect(cancel.json().access).toBe(true); // continua ate o fim do periodo pago
    expect(bipa.recurrences.get(rid)!.rec.status).toBe("CANCELLED");
  });

  it("cobranca recusada pelo banco deixa PAST_DUE", async () => {
    const now = { d: NOW };
    const { app, bipa } = await setup({}, () => now.d);
    const { cookie } = await signup(app);
    await app.inject({ method: "POST", url: "/api/subscriptions/checkout", headers: { cookie }, payload: { planSlug: "mensal" } });
    const rid = [...bipa.recurrences.keys()][0]!;
    await bipa.simulateAuthorize(rid);
    now.d = new Date("2027-01-19T15:00:00Z");
    await bipa.simulateCharge(rid, "DENIED", "2027-01-19");
    const me = (await app.inject({ url: "/api/subscriptions/me", headers: { cookie } })).json();
    expect(me.subscription.status).toBe("PAST_DUE");
    expect(me.access).toBe(true); // tolerancia de 5 dias
  });

  it("aulas pagas ficam bloqueadas sem assinatura", async () => {
    const { app, db } = await setup({}, () => NOW);
    const { lessons } = await import("../src/db/schema.js");
    await db.insert(lessons).values([
      { slug: "gratis", title: "Gratis", isFree: true, published: true },
      { slug: "paga", title: "Paga", published: true, videoUrl: "https://example.com/v" },
    ]);
    const { cookie } = await signup(app);
    expect((await app.inject({ url: "/api/lessons/gratis", headers: { cookie } })).statusCode).toBe(200);
    expect((await app.inject({ url: "/api/lessons/paga", headers: { cookie } })).statusCode).toBe(402);
  });
});

describe("modo pix_cobranca (plano B)", () => {
  it("1o ciclo por cobranca Pix, pagamento ativa e estende", async () => {
    const { app, bipa } = await setup({ BILLING_MODE: "pix_cobranca" }, () => NOW);
    const { cookie } = await signup(app);
    const co = await app.inject({ method: "POST", url: "/api/subscriptions/checkout", headers: { cookie }, payload: { planSlug: "trimestral" } });
    expect(co.json().subscription.checkout.brcode).toBeTruthy();
    const chargeId = [...bipa.charges.keys()][0]!;
    await bipa.simulatePixChargePaid(chargeId);
    const me = (await app.inject({ url: "/api/subscriptions/me", headers: { cookie } })).json();
    expect(me.subscription.status).toBe("ACTIVE");
    expect(me.subscription.currentPeriodEnd).toBe("2027-03-19");
  });
});

describe("POST /webhooks/bipa", () => {
  const body = JSON.stringify({ id: "0193a3c0-0000-7000-8000-000000000001", type: "WEBHOOK_TEST", created_at: NOW.toISOString(), data: {} });

  it("recusa assinatura invalida", async () => {
    const { app } = await setup();
    const res = await app.inject({ method: "POST", url: "/webhooks/bipa", payload: body, headers: { "content-type": "application/json", "bipa-signature": "t=1,v1=00" } });
    expect(res.statusCode).toBe(401);
  });

  it("aceita assinatura valida e ignora entrega duplicada", async () => {
    const { app, db } = await setup();
    const send = () => app.inject({
      method: "POST", url: "/webhooks/bipa", payload: body,
      headers: { "content-type": "application/json", "bipa-signature": signBipaPayload("bipa_whsec_test", body) },
    });
    expect((await send()).statusCode).toBe(200);
    expect((await send()).statusCode).toBe(200);
    await new Promise((r) => setTimeout(r, 50));
    const rows = await db.select().from(webhookEvents);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.processedAt).not.toBeNull();
  });
});
