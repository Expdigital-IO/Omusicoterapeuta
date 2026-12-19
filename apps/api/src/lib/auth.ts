import type { FastifyReply, FastifyRequest } from "fastify";
import { eq } from "drizzle-orm";
import { users } from "../db/schema.js";
import { AppError } from "./errors.js";

export async function requireUser(req: FastifyRequest) {
  try { await req.jwtVerify(); } catch { throw new AppError(401, "unauthenticated", "Faça login para continuar"); }
  const [user] = await req.server.deps.db.select().from(users).where(eq(users.id, req.user.sub));
  if (!user) throw new AppError(401, "unauthenticated", "Sessão inválida");
  return user;
}

export async function requireAdmin(req: FastifyRequest) {
  const user = await requireUser(req);
  if (user.role !== "ADMIN") throw new AppError(403, "forbidden", "Acesso restrito");
  return user;
}

export function publicUser(u: typeof users.$inferSelect) {
  return { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, taxIdMasked: maskTaxId(u.taxId) };
}

export function maskTaxId(t: string) {
  return t.length === 11 ? `***.${t.slice(3, 6)}.${t.slice(6, 9)}-**` : `**.${t.slice(2, 5)}.***/****-${t.slice(12)}`;
}

export type Reply = FastifyReply;
