import type { FastifyPluginAsync } from "fastify";
import { desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { orderRenewals, orders, type Order, type OrderRenewal } from "../db/schema.js";
import { OPTION_KINDS } from "../domain/products.js";
import { requireAdmin } from "../lib/auth.js";
import { AppError } from "../lib/errors.js";
import { phoneSchema, taxIdSchema } from "../lib/validators.js";

const orderSchema = z.object({
  product: z.string().min(1).max(140),
  kind: z.enum(OPTION_KINDS),
  quantity: z.number().int().min(1).max(50).default(1),
  name: z.string().trim().min(2).max(140),
  phone: phoneSchema,
  email: z.string().trim().toLowerCase().email().max(200),
  message: z.string().trim().max(500).default(""),
  taxId: taxIdSchema.optional(),
  consent: z.literal(true),
});
const params = z.object({ id: z.uuid() });

/** O link do pedido e publico (id impossivel de adivinhar), entao nunca devolve nome, telefone ou e-mail. */
const publicOrder = (o: Order) => ({
  id: o.id, code: o.code, service: o.service, productName: o.productName, kind: o.kind, unit: o.unit, sessions: o.sessions,
  quantity: o.quantity, amountCents: o.amountCents, status: o.status, paidAt: o.paidAt,
  brcode: o.status === "PENDING" ? o.brcode : null, expiresAt: o.expiresAt,
  autoRenew: o.autoRenew, renewalStatus: o.renewalStatus, nextChargeOn: o.nextChargeOn, paidUntil: o.paidUntil,
});
const renewalView = (r: OrderRenewal) => ({ id: r.id, status: r.status, amountCents: r.amountCents, dueOn: r.dueOn, paidAt: r.paidAt });
const limit = (max: number, timeWindow: string) => ({ config: { rateLimit: { max, timeWindow } } });

/** Compra online de atendimentos (sem conta). */
export const orderRoutes: FastifyPluginAsync = async (app) => {
  app.post("/", limit(10, "10 minutes"), async (req, reply) => {
    const { consent: _consent, ...input } = orderSchema.parse(req.body);
    const { order, fresh } = await app.deps.orders.create(input);
    // O codigo que cancela a renovacao vai so para quem acabou de fazer o pedido (e no e-mail da compra).
    return reply.status(201).send({ order: publicOrder(order), manageToken: fresh && order.autoRenew ? app.deps.orders.manageToken(order) : null });
  });

  /** O site chama em loop enquanto o cliente paga. */
  app.get("/:id", limit(60, "1 minute"), async (req) => {
    const { id } = params.parse(req.params);
    const o = await app.deps.orders.get(id);
    if (!o) throw new AppError(404, "not_found", "Pedido não encontrado");
    if (o.status === "PENDING") {
      try { await app.deps.orders.refresh(o); } catch (err) { req.log.warn({ err: String(err) }, "sync do pedido"); }
    }
    return { order: publicOrder((await app.deps.orders.get(id))!) };
  });

  // ---- contrato mensal: ver e cancelar sem conta, pelo link que so o cliente tem
  const byToken = (body: unknown) => app.deps.orders.byToken(z.object({ token: z.string().max(200) }).parse(body).token);
  const contract = async (o: Order) => ({
    order: { ...publicOrder(o), canceledAt: o.canceledAt }, renewals: (await app.deps.orders.renewals(o.id)).map(renewalView),
  });

  app.post("/manage", limit(30, "1 minute"), async (req) => contract(await byToken(req.body)));
  app.post("/manage/cancel", limit(10, "1 minute"), async (req) => contract(await app.deps.orders.cancelRenewal(await byToken(req.body), "CLIENT")));

  /** Perdeu o link: mandamos para o e-mail da compra. A resposta e sempre igual, para nao revelar quem e cliente. */
  app.post("/manage/link", limit(5, "10 minutes"), async (req) => {
    const { email } = z.object({ email: z.string().trim().toLowerCase().email().max(200) }).parse(req.body);
    void app.deps.orders.sendManageLinks(email).catch((err) => req.log.error({ err: String(err) }, "link do contrato"));
    return { ok: true };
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

  app.get("/", async () => {
    const rows = await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(500);
    const monthly = rows.filter((o) => o.autoRenew).map((o) => o.id);
    const renewals = monthly.length ? await db.select().from(orderRenewals).where(inArray(orderRenewals.orderId, monthly)).orderBy(desc(orderRenewals.dueOn)) : [];
    return {
      orders: rows.map(({ brcode: _b, ...o }) => ({
        ...o, renewals: renewals.filter((r) => r.orderId === o.id).map(renewalView), manageUrl: o.autoRenew ? app.deps.orders.manageUrl(o) : null,
      })),
      canSimulate: app.deps.mockBipa() !== null,
    };
  });

  app.post("/:id/cancel-renewal", async (req) => ({ order: await app.deps.orders.cancelRenewal(await find(req.params), "ADMIN") }));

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

  /** Somente no modo simulacao: faz o papel do banco do cliente para testar o ciclo inteiro. */
  app.post("/:id/simulate/:action", async (req) => {
    const bipa = app.deps.mockBipa();
    if (!bipa) throw new AppError(404, "not_found", "Simulador só existe no modo simulação");
    const o = await find(req.params);
    const { action } = z.object({ action: z.enum(["pay", "renew", "renew-failed", "payer-cancel"]) }).parse(req.params);
    if (action === "pay" ? o.status !== "PENDING" : !["ACTIVE", "PAST_DUE"].includes(o.renewalStatus ?? "")) {
      throw new AppError(409, "not_possible", "Este pedido não aceita essa simulação agora");
    }
    const rid = o.bipaRecurrenceId;
    if (action === "pay") await (rid ? bipa.simulateAuthorize(rid) : bipa.simulatePixChargePaid(o.bipaId!));
    if (action === "renew") await bipa.simulateCharge(rid!, "SETTLED");
    if (action === "renew-failed") await bipa.simulateCharge(rid!, "FAILED");
    if (action === "payer-cancel") await bipa.simulatePayerCancel(rid!);
    await app.deps.orders.refresh(o);
    return { order: await app.deps.orders.get(o.id) };
  });
};
