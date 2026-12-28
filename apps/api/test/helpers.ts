import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import { buildApp } from "../src/app.js";
import { MockBipaClient } from "../src/bipa/mock-client.js";
import type { DB } from "../src/db/client.js";
import * as schema from "../src/db/schema.js";
import { loadEnv } from "../src/env.js";
import { MemoryMailer } from "../src/lib/mailer.js";

export async function setup(overrides: Record<string, string> = {}, now?: () => Date) {
  const pg = new PGlite();
  const db = drizzle(pg, { schema }) as unknown as DB;
  await migrate(drizzle(pg), { migrationsFolder: path.resolve(import.meta.dirname, "../drizzle") });
  const env = loadEnv({
    NODE_ENV: "test", JWT_SECRET: "x".repeat(40), BIPA_MODE: "mock", BIPA_WEBHOOK_SECRET: "bipa_whsec_test", LESSONS: "1", ...overrides,
  });
  const bipa = new MockBipaClient(now);
  const mailer = new MemoryMailer(false);
  const app = await buildApp({ env, db, bipa, now, mailer });
  bipa.onEvent = async (e) => { if (await app.deps.billing.recordEvent(e, "webhook")) await app.deps.billing.processEvent(e.id); };
  await db.insert(schema.plans).values([
    { slug: "mensal", name: "Mensal", interval: "MONTHLY", priceCents: 19700, sortOrder: 1 },
    { slug: "trimestral", name: "Trimestral", interval: "QUARTERLY", priceCents: 53700, sortOrder: 2 },
    { slug: "anual", name: "Anual", interval: "ANNUAL", priceCents: 197000, sortOrder: 3 },
  ]);
  return { app, db, bipa, pg, env, mailer };
}

export async function signup(app: Awaited<ReturnType<typeof setup>>["app"], email = "aluna@example.com") {
  const res = await app.inject({
    method: "POST", url: "/api/auth/signup",
    payload: { name: "Maria Souza", email, taxId: "529.982.247-25", password: "senha-forte-123", acceptTerms: true },
  });
  if (res.statusCode !== 201) throw new Error(res.body);
  const cookie = res.cookies.find((c) => c.name === "omt_session")!;
  return { cookie: `${cookie.name}=${cookie.value}`, user: res.json().user };
}

export async function makeAdmin(ctx: Awaited<ReturnType<typeof setup>>) {
  const { cookie, user } = await signup(ctx.app, "admin@example.com");
  await ctx.db.update(schema.users).set({ role: "ADMIN" }).where((await import("drizzle-orm")).eq(schema.users.id, user.id));
  return { cookie };
}
