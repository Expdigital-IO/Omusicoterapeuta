import type { FastifyPluginAsync } from "fastify";
import bcrypt from "bcryptjs";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { notifications, passwordResets, payments, subscriptions, users } from "../db/schema.js";
import { requireUser } from "../lib/auth.js";
import { templates } from "../lib/emails.js";
import { AppError } from "../lib/errors.js";
import { SESSION_COOKIE } from "../app.js";

const hash = (t: string) => createHash("sha256").update(t).digest("hex");

export const accountRoutes: FastifyPluginAsync = async (app) => {
  const { db } = app.deps;

  /** Sempre responde igual, exista ou nao o e-mail (nao revela quem tem conta). */
  app.post("/password/forgot", { config: { rateLimit: { max: 5, timeWindow: "15 minutes" } } }, async (req) => {
    const { email } = z.object({ email: z.string().trim().toLowerCase().email() }).parse(req.body);
    const [u] = await db.select().from(users).where(eq(sql`lower(${users.email})`, email));
    if (u) {
      const token = randomBytes(32).toString("base64url");
      await db.insert(passwordResets).values({ tokenHash: hash(token), userId: u.id, expiresAt: new Date(Date.now() + 3600_000) });
      const link = `${app.deps.env.APP_URL}/redefinir-senha?token=${token}`;
      await app.deps.notifier.direct(u.email, templates.passwordReset(app.deps.env.APP_URL, u.name, link));
    }
    return { ok: true, message: "Se existir uma conta com este e-mail, enviamos um link para redefinir a senha." };
  });

  app.post("/password/reset", { config: { rateLimit: { max: 10, timeWindow: "15 minutes" } } }, async (req) => {
    const { token, password } = z.object({ token: z.string().min(20), password: z.string().min(8).max(200) }).parse(req.body);
    const [r] = await db.select().from(passwordResets).where(and(
      eq(passwordResets.tokenHash, hash(token)), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, new Date()),
    ));
    if (!r) throw new AppError(400, "invalid_token", "Link inválido ou expirado. Peça um novo.");
    await db.update(users).set({ passwordHash: await bcrypt.hash(password, 12) }).where(eq(users.id, r.userId));
    await db.update(passwordResets).set({ usedAt: new Date() }).where(eq(passwordResets.userId, r.userId));
    return { ok: true };
  });

  app.post("/password/change", async (req) => {
    const user = await requireUser(req);
    const { current, password } = z.object({ current: z.string(), password: z.string().min(8).max(200) }).parse(req.body);
    if (!(await bcrypt.compare(current, user.passwordHash))) throw new AppError(400, "invalid_password", "Senha atual incorreta");
    await db.update(users).set({ passwordHash: await bcrypt.hash(password, 12) }).where(eq(users.id, user.id));
    return { ok: true };
  });

  app.put("/profile", async (req) => {
    const user = await requireUser(req);
    const body = z.object({
      name: z.string().trim().min(3).max(140).optional(),
      phone: z.string().transform((s) => s.replace(/\D/g, "")).optional(),
      marketingOptIn: z.boolean().optional(),
    }).parse(req.body);
    await db.update(users).set(body).where(eq(users.id, user.id));
    return { ok: true };
  });

  /** LGPD art. 18: portabilidade. Tudo que guardamos sobre o titular. */
  app.get("/export", async (req, reply) => {
    const user = await requireUser(req);
    const subs = await db.select().from(subscriptions).where(eq(subscriptions.userId, user.id));
    const pays = subs.length
      ? (await Promise.all(subs.map((s) => db.select().from(payments).where(eq(payments.subscriptionId, s.id))))).flat()
      : [];
    const sent = await db.select().from(notifications).where(eq(notifications.userId, user.id));
    const { passwordHash: _omit, ...profile } = user;
    reply.header("Content-Disposition", `attachment; filename="meus-dados-omusicoterapeuta.json"`);
    return {
      exportedAt: new Date().toISOString(),
      profile,
      subscriptions: subs.map(({ brcode: _b, ...s }) => s),
      payments: pays.map(({ brcode: _b, ...p }) => p),
      emailsSent: sent.map((n) => ({ template: n.template, sentAt: n.sentAt })),
    };
  });

  /**
   * LGPD art. 18: eliminacao. Cancela a assinatura e anonimiza a conta.
   * Registros de pagamento ficam (obrigacao fiscal), sem nome/e-mail/CPF.
   */
  app.post("/delete", async (req, reply) => {
    const user = await requireUser(req);
    const { password } = z.object({ password: z.string() }).parse(req.body);
    if (!(await bcrypt.compare(password, user.passwordHash))) throw new AppError(400, "invalid_password", "Senha incorreta");
    if (user.role === "ADMIN") throw new AppError(400, "admin_cannot_delete", "Conta de administrador não pode ser excluída por aqui");
    const live = await db.select().from(subscriptions).where(eq(subscriptions.userId, user.id));
    for (const s of live) {
      if (["ACTIVE", "PAST_DUE", "PENDING"].includes(s.status)) await app.deps.billing.cancel(s);
    }
    await db.update(users).set({
      name: "Conta removida",
      email: `removido-${user.id}@removido.invalid`,
      taxId: "00000000000",
      phone: null,
      passwordHash: await bcrypt.hash(randomBytes(32).toString("hex"), 4),
      marketingOptIn: false,
    }).where(eq(users.id, user.id));
    await db.delete(passwordResets).where(eq(passwordResets.userId, user.id));
    reply.clearCookie(SESSION_COOKIE, { path: "/" });
    return { ok: true };
  });
};
