import type { FastifyPluginAsync } from "fastify";
import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { users } from "../db/schema.js";
import { AppError } from "../lib/errors.js";
import { publicUser, requireUser } from "../lib/auth.js";
import { phoneSchema, taxIdSchema } from "../lib/validators.js";
import { SESSION_COOKIE } from "../app.js";

const signupSchema = z.object({
  name: z.string().trim().min(3).max(140),
  email: z.string().trim().toLowerCase().email(),
  taxId: taxIdSchema,
  phone: phoneSchema.optional(),
  password: z.string().min(8).max(200),
});
const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) });

export const authRoutes: FastifyPluginAsync = async (app) => {
  const setSession = async (reply: import("fastify").FastifyReply, u: typeof users.$inferSelect) => {
    const token = await reply.jwtSign({ sub: u.id, role: u.role });
    reply.setCookie(SESSION_COOKIE, token, {
      path: "/", httpOnly: true, sameSite: "lax", secure: app.deps.env.NODE_ENV === "production", maxAge: 30 * 86400,
    });
  };

  app.post("/signup", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (req, reply) => {
    const body = signupSchema.parse(req.body);
    const { db } = app.deps;
    const [exists] = await db.select({ id: users.id }).from(users).where(eq(sql`lower(${users.email})`, body.email));
    if (exists) throw new AppError(409, "email_in_use", "Este e-mail já tem cadastro. Faça login.");
    const [u] = await db.insert(users).values({
      name: body.name, email: body.email, taxId: body.taxId, phone: body.phone ?? null,
      passwordHash: await bcrypt.hash(body.password, 12),
    }).returning();
    await setSession(reply, u!);
    return reply.status(201).send({ user: publicUser(u!) });
  });

  app.post("/login", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (req, reply) => {
    const body = loginSchema.parse(req.body);
    const [u] = await app.deps.db.select().from(users).where(eq(sql`lower(${users.email})`, body.email));
    if (!u || !(await bcrypt.compare(body.password, u.passwordHash))) {
      throw new AppError(401, "invalid_credentials", "E-mail ou senha incorretos");
    }
    await setSession(reply, u);
    return { user: publicUser(u) };
  });

  app.post("/logout", async (_req, reply) => {
    reply.clearCookie(SESSION_COOKIE, { path: "/" });
    return { ok: true };
  });

  app.get("/me", async (req) => ({ user: publicUser(await requireUser(req)) }));
};
