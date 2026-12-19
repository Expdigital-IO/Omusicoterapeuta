import type { NextConfig } from "next";

// O navegador sempre fala com o mesmo dominio; o Next repassa /api para o backend.
// Assim o cookie de sessao e first-party e nao ha CORS no navegador.
const API_INTERNAL_URL = process.env.API_INTERNAL_URL ?? "http://localhost:3333";

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_INTERNAL_URL}/api/:path*` }];
  },
};
export default config;
