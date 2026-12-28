"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { PORTRAITS } from "@/lib/photos";

const EVERY_MS = 6500;

/**
 * Fotos que se revezam sozinhas, sem controles. A troca e lenta de proposito (parte do publico e neurodivergente)
 * e quem pediu "reduzir movimento" no aparelho ve so a primeira foto.
 */
export function PortraitCarousel() {
  const box = useRef<HTMLDivElement>(null);
  const [[on, prev], setPair] = useState<[number, number]>([0, -1]);

  useEffect(() => {
    const el = box.current;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    if (!el) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const stop = () => { clearInterval(timer); timer = undefined; };
    const next = () => setPair(([i, p]) => {
      const n = (i + 1) % PORTRAITS.length;
      // So troca quando a proxima foto ja carregou, para nunca piscar vazio.
      return el.querySelectorAll("img")[n]?.complete ? [n, i] : [i, p];
    });
    let visible = false;
    const sync = () => { stop(); if (visible && !calm.matches) timer = setInterval(next, EVERY_MS); };
    const io = new IntersectionObserver(([e]) => { visible = e!.isIntersecting; sync(); }, { threshold: 0.15 });
    io.observe(el);
    calm.addEventListener("change", sync);
    return () => { stop(); io.disconnect(); calm.removeEventListener("change", sync); };
  }, []);

  return (
    <div ref={box} role="img" aria-label="Guilherme Camargo, musicoterapeuta, em fotos no consultório e com instrumentos" className="relative isolate aspect-[4/5] w-full overflow-hidden">
      {PORTRAITS.map((src, i) => (
        <Image
          key={src.src} src={src} alt="" fill draggable={false} sizes="(min-width: 1024px) 460px, 90vw"
          className={`select-none object-cover transition-opacity duration-[2200ms] ease-in-out ${i === on ? "portrait-drift z-[2] opacity-100" : i === prev ? "portrait-drift z-[1] opacity-100" : "opacity-0"}`}
          style={i === on || i === prev ? undefined : { transitionDuration: "0s" }}
        />
      ))}
    </div>
  );
}
