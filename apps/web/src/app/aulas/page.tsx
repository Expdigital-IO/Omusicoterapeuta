"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type L = { slug: string; title: string; summary: string; module: string; isFree: boolean; locked: boolean };

export default function Lessons() {
  const [data, setData] = useState<{ access: boolean; lessons: L[] } | null>(null);
  useEffect(() => { api<{ access: boolean; lessons: L[] }>("/lessons").then(setData); }, []);
  if (!data) return <p className="py-16 animate-pulse">Carregando...</p>;
  const modules = [...new Set(data.lessons.map((l) => l.module))];
  return (
    <div className="py-12">
      <h1 className="font-display text-4xl">Aulas</h1>
      {!data.access && <p className="mt-4 rounded-2xl bg-surface p-4 text-ink/70">Assista as aulas gratuitas e <Link href="/#planos" className="text-sage underline">assine</Link> para liberar todo o conteúdo.</p>}
      {modules.map((m) => (
        <section key={m} className="mt-10">
          <h2 className="text-sm font-medium uppercase tracking-widest text-sage">{m}</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {data.lessons.filter((l) => l.module === m).map((l) => (
              <Link key={l.slug} href={l.locked ? "/#planos" : `/aulas/${l.slug}`} className="card transition hover:-translate-y-0.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">{l.title}</h3>
                  {l.isFree ? <span className="text-xs text-sage">Grátis</span> : l.locked && <span title="Exclusivo para assinantes">🔒</span>}
                </div>
                <p className="mt-2 text-sm text-ink/60">{l.summary}</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
