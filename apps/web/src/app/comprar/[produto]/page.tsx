import { Suspense } from "react";
import { demoProducts } from "@/lib/demo";
import Client from "./client";

export const metadata = { title: "Contratar atendimento", robots: { index: false } };

// Igual a /assinar: na demonstracao as paginas sao geradas na build; em producao a rota e dinamica.
export function generateStaticParams() {
  return process.env.NEXT_PUBLIC_DEMO === "1" ? demoProducts().map((p) => ({ produto: p.slug })) : [];
}

export default function Page() {
  return <Suspense><Client /></Suspense>;
}
