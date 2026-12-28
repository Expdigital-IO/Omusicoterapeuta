import type { FastifyPluginAsync } from "fastify";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { leads, products, users } from "../db/schema.js";
import { SERVICES } from "../domain/products.js";
import { requireAdmin } from "../lib/auth.js";
import { templates } from "../lib/emails.js";
import { AppError } from "../lib/errors.js";
import { phoneSchema } from "../lib/validators.js";

const LEAD_SERVICES = { ...SERVICES, "nao-sei": "um atendimento, mas ainda não sabe qual" } as const;
type LeadService = keyof typeof LEAD_SERVICES;

const leadSchema = z.object({
  name: z.string().trim().min(2).max(140),
  phone: phoneSchema,
  email: z.union([z.literal(""), z.string().trim().toLowerCase().email().max(200)]).optional(),
  service: z.enum(Object.keys(LEAD_SERVICES) as [LeadService, ...LeadService[]]),
  // slug do produto escolhido em /atendimentos (opcional)
  product: z.string().max(140).optional(),
  message: z.string().trim().max(1000).default(""),
  consent: z.literal(true),
  // Campo escondido: so robo preenche
  website: z.string().max(500).optional(),
});

/** Formulario publico "Pedir atendimento". */
export const leadRoutes: FastifyPluginAsync = async (app) => {
  const { db, notifier } = app.deps;

  app.post("/", { config: { rateLimit: { max: 5, timeWindow: "10 minutes" } } }, async (req, reply) => {
    const { consent: _consent, website, ...body } = leadSchema.parse(req.body);
    if (website) return reply.status(201).send({ ok: true });
    const [product] = body.product ? await db.select({ name: products.name }).from(products).where(eq(products.slug, body.product)) : [];
    const [lead] = await db.insert(leads).values({ ...body, product: product?.name ?? null, email: body.email || null, consentAt: new Date() }).returning();
    const admins = await db.select({ email: users.email }).from(users).where(eq(users.role, "ADMIN"));
    const mail = templates.newLead(notifier.appUrl, { ...lead!, service: lead!.product ?? LEAD_SERVICES[body.service] });
    await Promise.all(admins.map((a) => notifier.direct(a.email, mail)));
    return reply.status(201).send({ ok: true });
  });
};

/** Lista de contatos do painel. */
export const adminLeadRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("preHandler", async (req) => { await requireAdmin(req); });
  const { db } = app.deps;
  const params = z.object({ id: z.uuid() });
  const statusSchema = z.enum(["NEW", "IN_PROGRESS", "WON", "LOST"]);

  app.get("/", async (req) => {
    const { status } = z.object({ status: statusSchema.optional() }).parse(req.query);
    const rows = await db.select().from(leads).where(status ? eq(leads.status, status) : undefined).orderBy(desc(leads.createdAt)).limit(500);
    return { leads: rows };
  });

  app.patch("/:id", async (req) => {
    const { id } = params.parse(req.params);
    const body = z.object({ status: statusSchema.optional(), note: z.string().trim().max(2000).optional() })
      .refine((b) => b.status !== undefined || b.note !== undefined, "Nada para atualizar").parse(req.body);
    const [lead] = await db.update(leads).set(body).where(eq(leads.id, id)).returning();
    if (!lead) throw new AppError(404, "not_found", "Contato não encontrado");
    return { lead };
  });

  // LGPD: quem pediu contato pode pedir para apagar os dados
  app.delete("/:id", async (req) => {
    const { id } = params.parse(req.params);
    const gone = await db.delete(leads).where(eq(leads.id, id)).returning({ id: leads.id });
    if (!gone.length) throw new AppError(404, "not_found", "Contato não encontrado");
    return { ok: true };
  });
};
