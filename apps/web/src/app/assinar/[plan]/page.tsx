import Client from "./client";
import { demoPlanSlugs } from "@/lib/demo";

// No link de demonstracao (export estatico) as paginas sao geradas na build.
// Em producao a lista fica vazia e a rota continua dinamica.
export function generateStaticParams() {
  return process.env.NEXT_PUBLIC_DEMO === "1" ? demoPlanSlugs().map((plan) => ({ plan })) : [];
}

export default function Page() {
  return <Client />;
}
