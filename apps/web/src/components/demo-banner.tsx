"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DEMO } from "@/lib/api";
import { LESSONS } from "@/lib/features";

/** Faixa do link de teste: explica que e demonstracao e da atalhos para cada visao. */
export function DemoBanner() {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  if (!DEMO || !open) return null;
  const go = async (role: "STUDENT" | "ADMIN" | null, href: string) => {
    const demo = await import("@/lib/demo");
    if (role) demo.demoLoginAs(role); else demo.resetDemo();
    window.dispatchEvent(new Event("omt:auth"));
    router.push(href);
  };
  return (
    <div className="relative z-30 border-b border-sage/20 bg-sage/10 text-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-5 py-2.5">
        <p className="text-ink/80"><b className="text-sage">Versão de demonstração.</b> Dados fictícios, nenhum pagamento é real.</p>
        <div className="flex flex-wrap gap-2">
          <button className="rounded-full border border-ink/15 px-3 py-1 hover:border-sage hover:text-sage" onClick={() => go("ADMIN", "/admin")}>Ver painel do Guilherme</button>
          {LESSONS && <button className="rounded-full border border-ink/15 px-3 py-1 hover:border-sage hover:text-sage" onClick={() => go("STUDENT", "/minha-conta")}>Entrar como aluno</button>}
          <button className="rounded-full px-3 py-1 text-ink/55 hover:text-ink" onClick={() => go(null, "/")}>Recomeçar</button>
        </div>
        <button className="ml-auto text-ink/40 hover:text-ink" aria-label="Fechar aviso" onClick={() => setOpen(false)}>✕</button>
      </div>
    </div>
  );
}
