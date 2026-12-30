"use client";
import Link from "next/link";
import { useMe } from "@/lib/use-me";
import { api, BASE } from "@/lib/api";
import { LESSONS } from "@/lib/features";

export function Header() {
  const { user, setUser } = useMe();
  return (
    <header className="relative z-20 mx-auto flex h-24 max-w-6xl items-center justify-between gap-3 px-5">
      {/* O nome inteiro num bloco so: uma linha no computador, duas coladas no celular */}
      <Link href="/" className="flex flex-col leading-tight sm:flex-row sm:items-center sm:gap-3">
        <span className="whitespace-nowrap font-display text-lg font-semibold min-[380px]:text-xl">O Músico Terapeuta</span>
        <span aria-hidden className="hidden h-5 w-px bg-ink/25 sm:block" />
        <span className="whitespace-nowrap text-sm text-ink/80 sm:text-base">Guilherme Camargo</span>
      </Link>
      <nav className="flex items-center gap-3 text-sm sm:gap-5">
        {LESSONS && <Link href="/#planos" className="hidden sm:inline hover:text-sage">Planos</Link>}
        <Link href="/#sobre" className="hidden md:inline hover:text-sage">Sobre</Link>
        <Link href="/atendimentos" className="hidden md:inline hover:text-sage">Atendimentos</Link>
        {LESSONS ? <Link href="/aulas" className="hover:text-sage">Aulas</Link> : <Link href="/#duvidas" className="hidden md:inline hover:text-sage">Dúvidas</Link>}
        {user ? (
          <>
            {user.role === "ADMIN" && <Link href="/admin" className="hover:text-sage">{LESSONS ? "Admin" : "Painel"}</Link>}
            <Link href="/minha-conta" className="whitespace-nowrap hover:text-sage"><span className="sm:hidden">Conta</span><span className="hidden sm:inline">Minha conta</span></Link>
            <button className="text-ink/75 hover:text-ink" onClick={async () => { await api("/auth/logout", { method: "POST" }); setUser(null); location.href = `${BASE}/`; }}>Sair</button>
          </>
        ) : (
          <Link href={LESSONS ? "/entrar" : "/#contratar"} className="btn-ghost !py-2">{LESSONS ? "Entrar" : "Contratar"}</Link>
        )}
      </nav>
    </header>
  );
}
