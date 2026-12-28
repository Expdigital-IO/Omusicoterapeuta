import type { MetadataRoute } from "next";
export const dynamic = "force-static";
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/minha-conta", "/assinar", "/api", "/redefinir-senha", "/contrato", "/comprar"] }], sitemap: `${SITE}/sitemap.xml` };
}
