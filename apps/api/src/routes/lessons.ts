import type { FastifyPluginAsync } from "fastify";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { lessons } from "../db/schema.js";
import { hasAccess } from "../domain/billing.js";
import { todayBrasilia } from "../domain/dates.js";
import { requireUser } from "../lib/auth.js";
import { AppError } from "../lib/errors.js";

export const lessonRoutes: FastifyPluginAsync = async (app) => {
  const access = async (req: import("fastify").FastifyRequest) => {
    try {
      const user = await requireUser(req);
      if (user.role === "ADMIN") return true;
      const s = await app.deps.billing.currentSubscription(user.id);
      return hasAccess(s, todayBrasilia(app.deps.now?.() ?? new Date()), app.deps.env.GRACE_DAYS);
    } catch { return false; }
  };

  // catalogo: todos veem titulos; conteudo so com acesso
  app.get("/", async (req) => {
    const ok = await access(req);
    const rows = await app.deps.db.select().from(lessons).where(eq(lessons.published, true))
      .orderBy(asc(lessons.module), asc(lessons.sortOrder));
    return {
      access: ok,
      lessons: rows.map((l) => ({ slug: l.slug, title: l.title, summary: l.summary, module: l.module, isFree: l.isFree, locked: !ok && !l.isFree })),
    };
  });

  app.get("/:slug", async (req) => {
    const { slug } = z.object({ slug: z.string() }).parse(req.params);
    const [l] = await app.deps.db.select().from(lessons).where(and(eq(lessons.slug, slug), eq(lessons.published, true)));
    if (!l) throw new AppError(404, "not_found", "Aula não encontrada");
    if (!l.isFree && !(await access(req))) throw new AppError(402, "subscription_required", "Assine para assistir esta aula");
    return { lesson: { slug: l.slug, title: l.title, summary: l.summary, module: l.module, videoUrl: l.videoUrl, body: l.body } };
  });
};
