"use client";
import Link from "next/link";
import { useMe } from "@/lib/use-me";
import { api, BASE } from "@/lib/api";
import { LESSONS } from "@/lib/features";

export function Header() {
  const { user, setUser } = useMe();
  return (
    <header className="relative z-20 mx-auto flex h-24 max-w-6xl items-center justify-between px-5">
      <Link href="/" className="font-display text-xl font-semibold">O Músico Terapeuta</Link>
      <nav className="flex items-center gap-5 text-sm">
        {LESSONS && <Link href="/#planos" className="hidden sm:inline hover:text-sage">Planos</Link>}
        <Link href="/#sobre" className="hidden md:inline hover:text-sage">Sobre</Link>
        <Link href="/atendimentos" className="hidden md:inline hover:text-sage">Atendimentos</Link>
        {LESSONS ? <Link href="/aulas" className="hover:text-sage">Aulas</Link> : <Link href="/#duvidas" className="hidden md:inline hover:text-sage">Dúvidas</Link>}
        {user ? (
          <>
            {user.role === "ADMIN" && <Link href="/admin" className="hover:text-sage">{LESSONS ? "Admin" : "Painel"}</Link>}
            <Link href="/minha-conta" className="hover:text-sage">Minha conta</Link>
            <button className="text-ink/60 hover:text-ink" onClick={async () => { await api("/auth/logout", { method: "POST" }); setUser(null); location.href = `${BASE}/`; }}>Sair</button>
          </>
        ) : (
          <Link href={LESSONS ? "/entrar" : "/#contratar"} className="btn-ghost !py-2">{LESSONS ? "Entrar" : "Contratar"}</Link>
        )}
      </nav>
    </header>
  );
}
