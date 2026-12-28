import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { leads } from "../src/db/schema.js";
import { SERVICE_KEYS } from "../src/domain/products.js";
import { makeAdmin, setup, signup } from "./helpers.js";

const lead = { name: "Joana Prado", phone: "(62) 99999-1234", service: "coro-terapeutico", message: "Somos 30 pessoas <b>no RH</b>", consent: true };

describe("pedido de atendimento", () => {
  it("salva, avisa o admin por e-mail e aparece no painel", async () => {
    const ctx = await setup();
    const { app, mailer } = ctx;
    const { cookie } = await makeAdmin(ctx);
    mailer.sent.length = 0;
    const r = await app.inject({ method: "POST", url: "/api/leads", payload: lead });
    expect(r.statusCode).toBe(201);
    expect(r.json()).toEqual({ ok: true }); // nao devolve dados para o publico
    expect(mailer.sent.map((m) => m.to)).toEqual(["admin@example.com"]);
    expect(mailer.sent[0]!.html).toContain("Coro terapêutico");
    expect(mailer.sent[0]!.html).not.toContain("<b>no RH</b>");

    const dash = await app.inject({ method: "GET", url: "/api/admin/dashboard", headers: { cookie } });
    expect(dash.json().newLeads).toBe(1);
    const list = (await app.inject({ method: "GET", url: "/api/admin/leads", headers: { cookie } })).json().leads;
    expect(list[0]).toMatchObject({ name: "Joana Prado", phone: "62999991234", status: "NEW", service: "coro-terapeutico", email: null });

    const upd = await app.inject({ method: "PATCH", url: `/api/admin/leads/${list[0].id}`, headers: { cookie }, payload: { status: "IN_PROGRESS", note: "Ligar na terça" } });
    expect(upd.json().lead).toMatchObject({ status: "IN_PROGRESS", note: "Ligar na terça" });
    expect((await app.inject({ method: "GET", url: "/api/admin/leads?status=NEW", headers: { cookie } })).json().leads).toHaveLength(0);

    expect((await app.inject({ method: "DELETE", url: `/api/admin/leads/${list[0].id}`, headers: { cookie } })).statusCode).toBe(200);
    expect(await ctx.db.select().from(leads)).toHaveLength(0);
  });

  it("recusa sem consentimento, telefone ou servico invalidos", async () => {
    const { app, db } = await setup();
    for (const bad of [{ consent: false }, { phone: "123" }, { service: "outro" }, { name: "" }, { email: "nao-e-email" }]) {
      expect((await app.inject({ method: "POST", url: "/api/leads", payload: { ...lead, ...bad } })).statusCode).toBe(400);
    }
    expect(await db.select().from(leads)).toHaveLength(0);
  });

  it("ignora robo que preenche o campo escondido", async () => {
    const { app, db, mailer } = await setup();
    expect((await app.inject({ method: "POST", url: "/api/leads", payload: { ...lead, website: "http://spam" } })).statusCode).toBe(201);
    expect(await db.select().from(leads)).toHaveLength(0);
    expect(mailer.sent).toHaveLength(0);
  });

  it("limita envios seguidos do mesmo IP", async () => {
    const { app } = await setup();
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await app.inject({ method: "POST", url: "/api/leads", payload: lead })).statusCode);
    expect(codes).toEqual([201, 201, 201, 201, 201, 429]);
  });

  it("aluno e visitante nao leem os contatos", async () => {
    const { app } = await setup();
    const { cookie } = await signup(app);
    expect((await app.inject({ method: "GET", url: "/api/admin/leads", headers: { cookie } })).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: "/api/admin/leads" })).statusCode).toBe(401);
  });

  it("servicos do formulario do site batem com os da API", async () => {
    const src = readFileSync(path.resolve(import.meta.dirname, "../../web/src/lib/services.ts"), "utf8");
    const keys = [...src.matchAll(/\bkey: "([a-z-]+)"/g)].map((m) => m[1]);
    expect(keys.sort()).toEqual([...SERVICE_KEYS, "nao-sei"].sort());
  });
});
