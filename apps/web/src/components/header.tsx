"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useMe } from "@/lib/use-me";
import { api, BASE } from "@/lib/api";

const NAV = [
  { href: "/#planos", label: "Planos" },
  { href: "/#sobre", label: "Sobre" },
  { href: "/atendimentos", label: "Atendimentos" },
  { href: "/aulas", label: "Aulas" },
];

export function Header() {
  const { user, setUser } = useMe();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  const logout = async () => { await api("/auth/logout", { method: "POST" }); setUser(null); location.href = `${BASE}/`; };

  const links = [
    ...NAV,
    ...(user?.role === "ADMIN" ? [{ href: "/admin", label: "Admin" }] : []),
    ...(user ? [{ href: "/minha-conta", label: "Minha conta" }] : []),
  ];

  return (
    <header className="relative z-20 mx-auto flex h-24 max-w-6xl items-center justify-between gap-4 px-5">
      <Link href="/" className="font-display text-xl font-semibold">O Músico Terapeuta</Link>
      <nav aria-label="Principal" className="hidden items-center gap-5 text-sm md:flex">
        {links.map((l) => <Link key={l.href} href={l.href} className="hover:text-sage">{l.label}</Link>)}
        {user
          ? <button className="text-ink/60 hover:text-ink" onClick={logout}>Sair</button>
          : <Link href="/entrar" className="btn-ghost !py-2">Entrar</Link>}
      </nav>
      <button className="-mr-2 grid h-11 w-11 place-items-center rounded-full md:hidden" aria-label={open ? "Fechar menu" : "Abrir menu"} aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d={open ? "M6 6l12 12M18 6L6 18" : "M4 8h16M4 16h16"} /></svg>
      </button>
      {open && (
        <nav id="menu" aria-label="Principal" className="absolute inset-x-4 top-20 rounded-3xl border border-ink/10 bg-sand-dark p-3 shadow-2xl shadow-black/60 md:hidden">
          {links.map((l) => <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="flex min-h-12 items-center rounded-2xl px-4 text-lg hover:bg-ink/5">{l.label}</Link>)}
          {user
            ? <button className="flex min-h-12 w-full items-center rounded-2xl px-4 text-lg text-ink/65 hover:bg-ink/5" onClick={logout}>Sair</button>
            : <Link href="/entrar" onClick={() => setOpen(false)} className="btn-primary mt-2 w-full">Entrar</Link>}
        </nav>
      )}
    </header>
  );
}
