import { and, eq, ne } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { BipaApiError, type BipaClient } from "../bipa/types.js";
import type { DB } from "../db/client.js";
import { orders, users, type Order } from "../db/schema.js";
import { centsToMinUnits } from "../domain/billing.js";
import { orderTitle, type OptionKind } from "../domain/products.js";
import { templates } from "../lib/emails.js";
import { AppError } from "../lib/errors.js";
import type { Notifier } from "./notifier.js";
import { listProducts } from "./products.js";

type Logger = { warn: (o: unknown, m?: string) => void; error: (o: unknown, m?: string) => void };
export type OrderInput = {
  product: string; kind: OptionKind; quantity: number; name: string; phone: string; email: string; message: string;
};

export const MAX_ORDER_CENTS = 1_500_000;
const EXPIRES_IN_SECONDS = 86_400;

/** Compra online dos atendimentos: um Pix unico pela Bipa, sem renovacao automatica. */
export class OrderService {
  constructor(
    private readonly db: DB,
    private readonly bipa: BipaClient,
    private readonly notifier: Notifier,
    private readonly log: Logger = console as unknown as Logger,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async create(input: OrderInput): Promise<Order> {
    const product = (await listProducts(this.db, true)).find((p) => p.slug === input.product);
    if (!product) throw new AppError(404, "product_not_found", "Atendimento não encontrado");
    const option = product.options.find((o) => o.kind === input.kind);
    // O valor vem sempre do banco, nunca do navegador. Sem preco visivel nao ha compra online.
    if (!option?.showPrice || option.priceCents === null) {
      throw new AppError(409, "not_for_sale", "Este atendimento não está à venda pelo site. Fale com o Guilherme.");
    }
    const quantity = option.unit === "PER_PERSON" ? input.quantity : 1;
    const amountCents = option.priceCents * quantity;
    if (amountCents > MAX_ORDER_CENTS) throw new AppError(400, "amount_too_high", "Para esse número de pessoas, fale com o Guilherme.");

    const id = randomUUID();
    const code = `AT-${id.slice(0, 8).toUpperCase()}`;
    const [order] = await this.db.insert(orders).values({
      id, code, productId: product.id, service: product.service, productName: product.name, kind: option.kind, unit: option.unit,
      sessions: option.sessions, quantity, amountCents, name: input.name, phone: input.phone, email: input.email,
      message: input.message, consentAt: this.now(),
    }).returning();

    try {
      const charge = await this.bipa.createPixCharge({
        idempotency_key: id,
        amount_brl_min_units: centsToMinUnits(amountCents),
        expires_in_seconds: EXPIRES_IN_SECONDS,
        description: orderTitle(order!).slice(0, 80),
        reference: code,
        contact_name: input.name.slice(0, 140),
        settle_asset: "BRL",
      });
      const [ready] = await this.db.update(orders).set({
        bipaId: charge.pix_charge_id, brcode: charge.brcode, expiresAt: new Date(charge.expires_at),
      }).where(eq(orders.id, id)).returning();
      return ready!;
    } catch (err) {
      await this.db.update(orders).set({ status: "CANCELED" }).where(eq(orders.id, id));
      if (err instanceof BipaApiError) {
        this.log.error({ err: err.message, code: err.code }, "bipa recusou a cobranca do atendimento");
        throw new AppError(502, "payment_provider_error", "Não foi possível gerar o Pix agora. Tente novamente em instantes.");
      }
      throw err;
    }
  }

  async get(id: string): Promise<Order | null> {
    const [o] = await this.db.select().from(orders).where(eq(orders.id, id));
    return o ?? null;
  }

  /** Rele a cobranca na Bipa. Devolve false se ela nao e de um atendimento (pode ser de uma assinatura). */
  async sync(bipaId: string): Promise<boolean> {
    const [o] = await this.db.select().from(orders).where(eq(orders.bipaId, bipaId));
    if (!o) return false;
    if (o.status === "PAID") return true;
    const c = await this.bipa.getPixCharge(bipaId);
    if (c.paid) {
      // So quem muda o status para PAID avisa: webhook, polling e worker podem chegar juntos.
      const [paid] = await this.db.update(orders)
        .set({ status: "PAID", paidAt: new Date(c.paid.paid_at), endToEndId: c.paid.end_to_end_id })
        .where(and(eq(orders.id, o.id), ne(orders.status, "PAID"))).returning();
      if (paid) await this.notifyPaid(paid);
    } else {
      const status = c.canceled ? "CANCELED" : new Date(c.expires_at) < this.now() ? "EXPIRED" : "PENDING";
      if (status !== o.status) await this.db.update(orders).set({ status }).where(and(eq(orders.id, o.id), ne(orders.status, "PAID")));
    }
    return true;
  }

  private async notifyPaid(o: Order) {
    const data = { ...o, title: orderTitle(o) };
    const admins = await this.db.select({ email: users.email }).from(users).where(eq(users.role, "ADMIN"));
    await Promise.all([
      this.notifier.direct(o.email, templates.orderPaid(this.notifier.appUrl, data)),
      ...admins.map((a) => this.notifier.direct(a.email, templates.newOrder(this.notifier.appUrl, data))),
    ]);
  }

  /** Worker: confere os Pix abertos (rede de seguranca do webhook) e expira os abandonados. */
  async refreshPending(): Promise<void> {
    const open = await this.db.select({ id: orders.id, bipaId: orders.bipaId }).from(orders).where(eq(orders.status, "PENDING"));
    for (const o of open) {
      if (!o.bipaId) continue;
      try { await this.sync(o.bipaId); } catch (err) { this.log.warn({ order: o.id, err: String(err) }, "refresh pedido"); }
    }
  }

  /** LGPD: pedido nao pago some; pedido pago fica sem os dados da pessoa (o registro do pagamento e obrigacao fiscal). */
  async remove(o: Order): Promise<void> {
    if (o.status === "PAID") {
      await this.db.update(orders).set({ name: "Dados removidos", phone: "", email: "", message: "", note: "" }).where(eq(orders.id, o.id));
      return;
    }
    if (o.status === "PENDING" && o.bipaId) {
      // Sem cancelar o Pix, alguem ainda poderia pagar um pedido que ja nao existe.
      try { await this.bipa.cancelPixCharge(o.bipaId); } catch (err) {
        this.log.warn({ order: o.id, err: String(err) }, "cancelar pix do pedido");
        await this.sync(o.bipaId).catch(() => undefined);
        throw new AppError(409, "cannot_cancel", "Não deu para cancelar o Pix deste pedido. Atualize a página e tente de novo.");
      }
    }
    await this.db.delete(orders).where(eq(orders.id, o.id));
  }
}
