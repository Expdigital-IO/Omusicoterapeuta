import type { MetadataRoute } from "next";
import { LESSONS } from "@/lib/features";
export const dynamic = "force-static";
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/atendimentos", ...(LESSONS ? ["/aulas", "/cadastro"] : []), "/termos", "/privacidade"].map((p) => ({ url: `${SITE}${p}`, changeFrequency: "weekly", priority: p === "" ? 1 : 0.5 }));
}
