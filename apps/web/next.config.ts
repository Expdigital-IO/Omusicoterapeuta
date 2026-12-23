import type { NextConfig } from "next";

// O navegador sempre fala com o mesmo dominio; o Next repassa /api para o backend.
// Assim o cookie de sessao e first-party e nao ha CORS no navegador.
const API_INTERNAL_URL = process.env.API_INTERNAL_URL ?? "http://localhost:3333";

// NEXT_PUBLIC_DEMO=1 gera um site estatico de demonstracao (sem backend) para o GitHub Pages.
const DEMO = process.env.NEXT_PUBLIC_DEMO === "1";

const config: NextConfig = DEMO
  ? {
      output: "export",
      basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
      trailingSlash: true,
      images: { unoptimized: true },
    }
  : {
      output: "standalone",
      poweredByHeader: false,
      async rewrites() {
        return [{ source: "/api/:path*", destination: `${API_INTERNAL_URL}/api/:path*` }];
      },
    };
export default config;
