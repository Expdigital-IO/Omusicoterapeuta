import { describe, expect, it } from "vitest";
import * as schema from "../src/db/schema.js";
import { setup } from "./helpers.js";

/** Padrao desde 28/12/2026: o site vende so os atendimentos. */
describe("aulas online desligadas", () => {
  it("nao mostra planos nem aulas, nao abre cadastro nem assinatura, e a venda de atendimento continua", async () => {
    const ctx = await setup({ LESSONS: "" });
    for (const url of ["/api/plans", "/api/lessons", "/api/lessons/boas-vindas", "/api/subscriptions/me"]) {
      expect((await ctx.app.inject({ url })).statusCode, url).toBe(404);
    }
    const signup = await ctx.app.inject({ method: "POST", url: "/api/auth/signup", payload: { name: "Maria Souza", email: "a@example.com", taxId: "529.982.247-25", password: "senha-forte-123", acceptTerms: true } });
    expect(signup.statusCode).toBe(403);
    expect(await ctx.db.select().from(schema.users)).toHaveLength(0);
    expect((await ctx.app.inject({ url: "/api/products" })).statusCode).toBe(200);
  });
});
