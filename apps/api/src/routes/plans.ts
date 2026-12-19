import type { FastifyPluginAsync } from "fastify";
import { asc, eq } from "drizzle-orm";
import { plans } from "../db/schema.js";
import { INTERVAL_MONTHS } from "../domain/billing.js";

export const planRoutes: FastifyPluginAsync = async (app) => {
  app.get("/", async () => {
    const rows = await app.deps.db.select().from(plans).where(eq(plans.active, true)).orderBy(asc(plans.sortOrder));
    const monthly = rows.find((p) => p.interval === "MONTHLY");
    return {
      plans: rows.map((p) => ({
        slug: p.slug, name: p.name, description: p.description, interval: p.interval, priceCents: p.priceCents,
        features: p.features, highlighted: p.highlighted,
        monthlyEquivalentCents: Math.round(p.priceCents / INTERVAL_MONTHS[p.interval]),
        savingsPercent: monthly && p.interval !== "MONTHLY"
          ? Math.max(0, Math.round((1 - p.priceCents / (monthly.priceCents * INTERVAL_MONTHS[p.interval])) * 100))
          : 0,
      })),
    };
  });
};
