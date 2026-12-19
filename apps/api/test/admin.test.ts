import { describe, expect, it } from "vitest";
import { makeAdmin, setup, signup } from "./helpers.js";

const NOW = new Date("2026-12-19T15:00:00Z");

describe("e-mails automaticos", () => {
  it("boas-vindas, assinatura ativa, renovacao e cancelamento, sem duplicar", async () => {
    const ctx = await setup({}, () => NOW);
    const { app, bipa, mailer } = ctx;
    const { cookie } = await signup(app);
    expect(mailer.sent.map((m) => m.subject)).toEqual(["Boas-vindas ao O Músico Terapeuta"]);
    await app.inject({ method: "POST", url: "/api/subscriptions/checkout", headers: { cookie }, payload: { planSlug: "mensal" } });
    const rid = [...bipa.recurrences.keys()][0]!;
    await bipa.simulateAuthorize(rid);
    await app.deps.billing.syncRecurrence(rid); // reprocessar nao reenvia
    await bipa.simulateCharge(rid, "SETTLED", "2027-01-19");
    await app.inject({ method: "POST", url: "/api/subscriptions/me/cancel", headers: { cookie } });
    expect(mailer.sent.map((m) => m.subject)).toEqual([
      "Boas-vindas ao O Músico Terapeuta",
      "Assinatura ativa: seu acesso está liberado",
      "Renovação confirmada",
      "Sua assinatura foi cancelada",
    ]);
    expect(mailer.sent[1]!.html).toContain("19/01/2027");
  });

  it("exige aceite dos termos no cadastro", async () => {
    const { app } = await setup();
    const r = await app.inject({ method: "POST", url: "/api/auth/signup", payload: { name: "Joao Silva", email: "j@x.com", taxId: "52998224725", password: "12345678" } });
    expect(r.statusCode).toBe(400);
  });
});

describe("recuperar senha", () => {
  it("envia link, troca a senha e invalida o token", async () => {
    const { app, mailer } = await setup();
    await signup(app);
    const r = await app.inject({ method: "POST", url: "/api/account/password/forgot", payload: { email: "aluna@example.com" } });
    expect(r.statusCode).toBe(200);
    const unknown = await app.inject({ method: "POST", url: "/api/account/password/forgot", payload: { email: "ninguem@example.com" } });
    expect(unknown.json()).toEqual(r.json()); // nao revela se o e-mail existe
    const token = mailer.sent.at(-1)!.text.match(/token=([\w-]+)/)![1]!;
    const reset = await app.inject({ method: "POST", url: "/api/account/password/reset", payload: { token, password: "nova-senha-123" } });
    expect(reset.statusCode).toBe(200);
    const again = await app.inject({ method: "POST", url: "/api/account/password/reset", payload: { token, password: "outra-senha-123" } });
    expect(again.statusCode).toBe(400);
    const login = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "aluna@example.com", password: "nova-senha-123" } });
    expect(login.statusCode).toBe(200);
  });
});

describe("LGPD", () => {
  it("exporta dados e anonimiza a conta, cancelando a assinatura", async () => {
    const { app, bipa } = await setup({}, () => NOW);
    const { cookie } = await signup(app);
    await app.inject({ method: "POST", url: "/api/subscriptions/checkout", headers: { cookie }, payload: { planSlug: "mensal" } });
    await bipa.simulateAuthorize([...bipa.recurrences.keys()][0]!);
    const exp = await app.inject({ url: "/api/account/export", headers: { cookie } });
    expect(exp.json().profile.email).toBe("aluna@example.com");
    expect(exp.json().profile.passwordHash).toBeUndefined();
    const del = await app.inject({ method: "POST", url: "/api/account/delete", headers: { cookie }, payload: { password: "senha-forte-123" } });
    expect(del.statusCode).toBe(200);
    expect([...bipa.recurrences.values()][0]!.rec.status).toBe("CANCELLED");
    const login = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "aluna@example.com", password: "senha-forte-123" } });
    expect(login.statusCode).toBe(401);
  });
});

describe("painel administrativo", () => {
  it("bloqueia quem nao e admin", async () => {
    const { app } = await setup();
    const { cookie } = await signup(app);
    expect((await app.inject({ url: "/api/admin/finance/summary", headers: { cookie } })).statusCode).toBe(403);
    expect((await app.inject({ url: "/api/admin/integrations/bipa", headers: { cookie } })).statusCode).toBe(403);
  });

  it("financeiro: MRR, receita do mes, previsao, CSV", async () => {
    const ctx = await setup({}, () => NOW);
    const { app, bipa } = ctx;
    const admin = await makeAdmin(ctx);
    const { cookie } = await signup(app);
    await app.inject({ method: "POST", url: "/api/subscriptions/checkout", headers: { cookie }, payload: { planSlug: "trimestral" } });
    await bipa.simulateAuthorize([...bipa.recurrences.keys()][0]!);
    const s = (await app.inject({ url: "/api/admin/finance/summary", headers: { cookie: admin.cookie } })).json();
    expect(s.mrrCents).toBe(17900);
    expect(s.activeCount).toBe(1);
    expect(s.series).toHaveLength(12);
    expect(s.series.at(-1).totalCents).toBeGreaterThanOrEqual(0);
    const csv = await app.inject({ url: "/api/admin/finance/payments.csv", headers: { cookie: admin.cookie } });
    expect(csv.headers["content-type"]).toContain("text/csv");
    expect(csv.body).toContain("Maria Souza");
    expect(csv.body).toContain("537,00");
  });

  it("integracao Bipa: salva chave criptografada, mascara e valida", async () => {
    const ctx = await setup();
    const admin = await makeAdmin(ctx);
    const { app, db } = ctx;
    const bad = await app.inject({ method: "PUT", url: "/api/admin/integrations/bipa", headers: { cookie: admin.cookie }, payload: { mode: "live" } });
    expect(bad.statusCode).toBe(400);
    const key = "bipa_bk_prod_abcdefghijklmnopqrstuvwxyz123456";
    const ok = await app.inject({ method: "PUT", url: "/api/admin/integrations/bipa", headers: { cookie: admin.cookie }, payload: { apiKey: key, accountId: "acc-123" } });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().bipa.apiKeyMasked).not.toContain("qrstuv");
    expect(JSON.stringify(ok.json())).not.toContain(key);
    const { settings } = await import("../src/db/schema.js");
    const stored = await db.select().from(settings);
    expect(stored.find((r) => r.key === "bipa.api_key")!.value).not.toContain("bipa_bk_prod");
    expect(app.deps.config.bipa().apiKey).toBe(key);
  });

  it("estende acesso manualmente", async () => {
    const ctx = await setup({}, () => NOW);
    const admin = await makeAdmin(ctx);
    const { cookie } = await signup(ctx.app);
    const co = await ctx.app.inject({ method: "POST", url: "/api/subscriptions/checkout", headers: { cookie }, payload: { planSlug: "mensal" } });
    const id = co.json().subscription.id;
    const r = await ctx.app.inject({ method: "POST", url: `/api/admin/subscriptions/${id}/extend`, headers: { cookie: admin.cookie }, payload: { days: 7 } });
    expect(r.json().subscription.currentPeriodEnd).toBe("2026-12-26");
    expect(r.json().subscription.status).toBe("ACTIVE");
  });
});
