import { sql } from "drizzle-orm";
import {
  boolean, date, integer, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid, index,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["STUDENT", "ADMIN"]);
export const intervalEnum = pgEnum("plan_interval", ["MONTHLY", "QUARTERLY", "ANNUAL"]);
export const billingModeEnum = pgEnum("billing_mode", ["pix_automatico", "pix_cobranca"]);
export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "PENDING", // aguardando o aluno autorizar/pagar o primeiro Pix
  "ACTIVE", // em dia
  "PAST_DUE", // uma cobranca falhou; dentro da tolerancia
  "CANCELED", // cancelada; acesso ate o fim do periodo pago
  "EXPIRED", // nunca foi autorizada/paga, ou recusada/falhou
]);
export const paymentStatusEnum = pgEnum("payment_status", [
  "PENDING", "SCHEDULED", "PAID", "FAILED", "CANCELED", "EXPIRED",
]);

export const optionKindEnum = pgEnum("product_option_kind", [
  "INTAKE", // anamnese
  "TRIAL", // aula/sessao experimental
  "SINGLE", // avulsa
  "MONTHLY", "QUARTERLY", "SEMIANNUAL", // contratos
]);
export const priceUnitEnum = pgEnum("price_unit", ["PER_SESSION", "PER_HOUR", "PER_PERSON", "PER_GROUP"]);
export const leadStatusEnum = pgEnum("lead_status", ["NEW", "IN_PROGRESS", "WON", "LOST"]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
};

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  // CPF ou CNPJ sem pontuacao: exigido pela Bipa para o Pix Automatico
  taxId: text("tax_id").notNull(),
  phone: text("phone"),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull().default("STUDENT"),
  acceptedTermsAt: timestamp("accepted_terms_at", { withTimezone: true }),
  marketingOptIn: boolean("marketing_opt_in").notNull().default(false),
  ...timestamps,
}, (t) => [uniqueIndex("users_email_uq").on(sql`lower(${t.email})`)]);

export const plans = pgTable("plans", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  interval: intervalEnum("interval").notNull(),
  priceCents: integer("price_cents").notNull(),
  features: jsonb("features").$type<string[]>().notNull().default([]),
  highlighted: boolean("highlighted").notNull().default(false),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  ...timestamps,
});

export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id),
  planId: uuid("plan_id").notNull().references(() => plans.id),
  status: subscriptionStatusEnum("status").notNull().default("PENDING"),
  billingMode: billingModeEnum("billing_mode").notNull(),
  // preco congelado no momento da assinatura (mudar o plano nao muda quem ja assina)
  priceCents: integer("price_cents").notNull(),
  interval: intervalEnum("interval").notNull(),
  // id que vai para a Bipa em `reference` (max 35 chars) e aparece no app do banco do aluno
  reference: text("reference").notNull().unique(),
  bipaRecurrenceId: text("bipa_recurrence_id").unique(),
  bipaStatus: text("bipa_status"),
  // Pix copia-e-cola / QR exibido no checkout
  brcode: text("brcode"),
  brcodeExpiresAt: timestamp("brcode_expires_at", { withTimezone: true }),
  startsOn: date("starts_on"),
  // ate quando o acesso esta pago
  currentPeriodEnd: date("current_period_end"),
  cancelRequestedAt: timestamp("cancel_requested_at", { withTimezone: true }),
  canceledAt: timestamp("canceled_at", { withTimezone: true }),
  canceledBy: text("canceled_by"),
  ...timestamps,
}, (t) => [index("subscriptions_user_idx").on(t.userId), index("subscriptions_status_idx").on(t.status)]);

export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  subscriptionId: uuid("subscription_id").notNull().references(() => subscriptions.id),
  kind: text("kind").$type<"RECURRENCE_CHARGE" | "FIRST_PIX" | "PIX_CHARGE">().notNull(),
  // id da cobranca na Bipa (pix_recurrence_charge_id ou pix_charge_id)
  bipaId: text("bipa_id").notNull().unique(),
  amountCents: integer("amount_cents").notNull(),
  status: paymentStatusEnum("status").notNull(),
  bipaStatus: text("bipa_status"),
  dueOn: date("due_on"),
  // periodo que este pagamento cobre
  periodStart: date("period_start"),
  periodEnd: date("period_end"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  endToEndId: text("end_to_end_id"),
  brcode: text("brcode"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [index("payments_subscription_idx").on(t.subscriptionId)]);

// Todo evento recebido da Bipa, para idempotencia e auditoria.
export const webhookEvents = pgTable("webhook_events", {
  id: text("id").primaryKey(), // id do evento da Bipa (UUIDv7)
  type: text("type").notNull(),
  data: jsonb("data").$type<Record<string, unknown>>().notNull(),
  source: text("source").$type<"webhook" | "poll">().notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
}, (t) => [index("webhook_events_pending_idx").on(t.processedAt)]);

export const lessons = pgTable("lessons", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  // URL de video (YouTube nao listado, Vimeo, Bunny Stream, Panda Video...)
  videoUrl: text("video_url"),
  body: text("body").notNull().default(""),
  module: text("module").notNull().default("Geral"),
  sortOrder: integer("sort_order").notNull().default(0),
  // aula gratis/degustacao: visivel sem assinatura
  isFree: boolean("is_free").notNull().default(false),
  published: boolean("published").notNull().default(false),
  ...timestamps,
});

// Produtos = atendimentos do Guilherme (musicoterapia, coro, supervisao...). Os planos de aula online ficam em `plans`.
export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  // chave do servico (ver domain/products.ts)
  service: text("service").notNull(),
  name: text("name").notNull(),
  // ex.: "Individual, na sua casa"
  format: text("format").notNull().default(""),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  ...timestamps,
});

export const productOptions = pgTable("product_options", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  kind: optionKindEnum("kind").notNull(),
  // nulo = valor ainda nao cadastrado
  priceCents: integer("price_cents"),
  unit: priceUnitEnum("unit"),
  // quantas sessoes o contrato inclui (nulo = nao definido)
  sessions: integer("sessions"),
  // verdadeiro = preco visivel e compra online; falso = o site mostra "Falar com o Guilherme" e a API publica nao devolve o valor
  showPrice: boolean("show_price").notNull().default(false),
}, (t) => [uniqueIndex("product_options_kind_uq").on(t.productId, t.kind)]);

// Pedidos de atendimento feitos pelo site (nao sao alunos: ainda nao tem conta)
export const leads = pgTable("leads", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  email: text("email"),
  service: text("service").notNull(),
  // nome do produto escolhido no site, copiado na hora do pedido
  product: text("product"),
  message: text("message").notNull().default(""),
  status: leadStatusEnum("status").notNull().default("NEW"),
  // anotacao interna do Guilherme
  note: text("note").notNull().default(""),
  consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
  ...timestamps,
}, (t) => [index("leads_status_idx").on(t.status, t.createdAt)]);

// Compra online de um atendimento, sem conta no site. Nome, precos e sessoes ficam congelados no pedido.
// O mensal renova sozinho pelo Pix Automatico (autoRenew); os demais sao um Pix unico.
export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  // codigo curto que o cliente ve e que vai para a Bipa em `reference`
  code: text("code").notNull().unique(),
  productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
  service: text("service").notNull(),
  productName: text("product_name").notNull(),
  kind: optionKindEnum("kind").notNull(),
  unit: priceUnitEnum("unit"),
  sessions: integer("sessions"),
  // quantas pessoas (so nos produtos cobrados por pessoa)
  quantity: integer("quantity").notNull().default(1),
  amountCents: integer("amount_cents").notNull(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  message: text("message").notNull().default(""),
  // situacao do primeiro (ou unico) Pix
  status: paymentStatusEnum("status").notNull().default("PENDING"),
  bipaId: text("bipa_id").unique(),
  brcode: text("brcode"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  endToEndId: text("end_to_end_id"),
  // renovacao mensal; tudo nulo nos pedidos de Pix unico
  autoRenew: boolean("auto_renew").notNull().default(false),
  bipaRecurrenceId: text("bipa_recurrence_id").unique(),
  renewalStatus: subscriptionStatusEnum("renewal_status"),
  // ate quando o mes esta pago, e quando a Bipa cobra de novo
  paidUntil: date("paid_until"),
  nextChargeOn: date("next_charge_on"),
  canceledAt: timestamp("canceled_at", { withTimezone: true }),
  canceledBy: text("canceled_by").$type<"CLIENT" | "ADMIN" | "PAYER_BANK" | "BUSINESS">(),
  // quando o Guilherme marcou no painel que ja combinou os horarios
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  note: text("note").notNull().default(""),
  consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
  ...timestamps,
}, (t) => [index("orders_status_idx").on(t.status, t.createdAt), index("orders_renewal_idx").on(t.renewalStatus)]);

// Cobrancas automaticas de um atendimento mensal (do 2o mes em diante; o 1o esta no pedido)
export const orderRenewals = pgTable("order_renewals", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  bipaId: text("bipa_id").notNull().unique(),
  amountCents: integer("amount_cents").notNull(),
  status: paymentStatusEnum("status").notNull().default("PENDING"),
  dueOn: date("due_on").notNull(),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  endToEndId: text("end_to_end_id"),
  ...timestamps,
}, (t) => [index("order_renewals_order_idx").on(t.orderId, t.dueOn)]);

// E-mails ja enviados (chave unica = nunca manda o mesmo aviso 2 vezes)
export const notifications = pgTable("notifications", {
  key: text("key").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  template: text("template").notNull(),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  error: text("error"),
});

export const passwordResets = pgTable("password_resets", {
  tokenHash: text("token_hash").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Configuracoes editaveis pelo admin (ex.: credenciais da Bipa). Segredos ficam criptografados (AES-256-GCM).
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  encrypted: boolean("encrypted").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
  updatedBy: uuid("updated_by"),
});

// Cursor do polling de eventos (plano B quando o webhook falha)
export const kv = pgTable("kv", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
export type Plan = typeof plans.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Product = typeof products.$inferSelect;
export type ProductOption = typeof productOptions.$inferSelect;
export type Lead = typeof leads.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderRenewal = typeof orderRenewals.$inferSelect;
export type Lesson = typeof lessons.$inferSelect;
export type PlanInterval = (typeof intervalEnum.enumValues)[number];
