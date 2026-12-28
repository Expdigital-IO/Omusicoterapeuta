import type { FastifyPluginAsync } from "fastify";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { orders, type Order } from "../db/schema.js";
import { OPTION_KINDS } from "../domain/products.js";
import { requireAdmin } from "../lib/auth.js";
import { AppError } from "../lib/errors.js";
import { phoneSchema } from "../lib/validators.js";

const orderSchema = z.object({
  product: z.string().min(1).max(140),
  kind: z.enum(OPTION_KINDS),
  quantity: z.number().int().min(1).max(50).default(1),
  name: z.string().trim().min(2).max(140),
  phone: phoneSchema,
  email: z.string().trim().toLowerCase().email().max(200),
  message: z.string().trim().max(500).default(""),
  consent: z.literal(true),
});
const params = z.object({ id: z.uuid() });

/** O link do pedido e publico (id impossivel de adivinhar), entao nunca devolve nome, telefone ou e-mail. */
const publicOrder = (o: Order) => ({
  id: o.id, code: o.code, service: o.service, productName: o.productName, kind: o.kind, unit: o.unit, sessions: o.sessions,
  quantity: o.quantity, amountCents: o.amountCents, status: o.status, paidAt: o.paidAt,
  brcode: o.status === "PENDING" ? o.brcode : null, expiresAt: o.expiresAt,
});

/** Compra online de atendimentos (sem conta). */
export const orderRoutes: FastifyPluginAsync = async (app) => {
  app.post("/", { config: { rateLimit: { max: 10, timeWindow: "10 minutes" } } }, async (req, reply) => {
    const { consent: _consent, ...input } = orderSchema.parse(req.body);
    return reply.status(201).send({ order: publicOrder(await app.deps.orders.create(input)) });
  });

  /** O site chama em loop enquanto o cliente paga. */
  app.get("/:id", { config: { rateLimit: { max: 60, timeWindow: "1 minute" } } }, async (req) => {
    const { id } = params.parse(req.params);
    const o = await app.deps.orders.get(id);
    if (!o) throw new AppError(404, "not_found", "Pedido não encontrado");
    if (o.status === "PENDING" && o.bipaId) {
      try { await app.deps.orders.sync(o.bipaId); } catch (err) { req.log.warn({ err: String(err) }, "sync do pedido"); }
    }
    return { order: publicOrder((await app.deps.orders.get(id))!) };
  });
};

/** Pedidos no painel. */
export const adminOrderRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("preHandler", async (req) => { await requireAdmin(req); });
  const { db } = app.deps;
  const find = async (raw: unknown) => {
    const o = await app.deps.orders.get(params.parse(raw).id);
    if (!o) throw new AppError(404, "not_found", "Pedido não encontrado");
    return o;
  };

  app.get("/", async () => ({
    orders: (await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(500)).map(({ brcode: _b, ...o }) => o),
    canSimulate: app.deps.mockBipa() !== null,
  }));

  app.patch("/:id", async (req) => {
    const o = await find(req.params);
    const body = z.object({ scheduled: z.boolean().optional(), note: z.string().trim().max(2000).optional() })
      .refine((b) => b.scheduled !== undefined || b.note !== undefined, "Nada para atualizar").parse(req.body);
    if (body.scheduled && o.status !== "PAID") throw new AppError(409, "not_paid", "Este pedido ainda não foi pago");
    const [order] = await db.update(orders).set({
      ...(body.note !== undefined ? { note: body.note } : {}),
      ...(body.scheduled !== undefined ? { scheduledAt: body.scheduled ? new Date() : null } : {}),
    }).where(eq(orders.id, o.id)).returning();
    return { order };
  });

  app.delete("/:id", async (req) => {
    await app.deps.orders.remove(await find(req.params));
    return { ok: true };
  });

  /** Somente no modo simulacao: marca o Pix como pago para testar o fluxo inteiro. */
  app.post("/:id/simulate-paid", async (req) => {
    const bipa = app.deps.mockBipa();
    if (!bipa) throw new AppError(404, "not_found", "Simulador só existe no modo simulação");
    const o = await find(req.params);
    if (o.status !== "PENDING" || !o.bipaId) throw new AppError(409, "not_pending", "Este pedido não está aguardando pagamento");
    await bipa.simulatePixChargePaid(o.bipaId);
    await app.deps.orders.sync(o.bipaId);
    return { order: await app.deps.orders.get(o.id) };
  });
};
