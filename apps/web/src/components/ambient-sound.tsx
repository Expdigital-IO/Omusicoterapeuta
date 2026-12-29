"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Ambient } from "@/lib/ambient";

const KEY = "omt-som";
/** Sem musica onde ela atrapalha: painel do Guilherme, area da conta e aulas, que tem audio proprio. */
const SILENT = ["/admin", "/entrar", "/minha-conta", "/esqueci-senha", "/redefinir-senha", "/aulas"];
const GESTURES = ["pointerdown", "pointerup", "touchend", "click", "keydown"] as const;

/** Som ambiente das paginas publicas: comeca sozinho, bem baixo, e o botao lembra se a pessoa desligou. */
export function AmbientSound() {
  const path = usePathname();
  const allowed = !SILENT.some((p) => path === p || path.startsWith(`${p}/`));
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [visible, setVisible] = useState(true);
  const [playing, setPlaying] = useState(false);
  const player = useRef<Ambient | null>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch { /* */ }
    // Quem pede menos estimulo no aparelho, ou economia de dados, comeca sem som e pode ligar no botao.
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
      || !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    setEnabled(saved ? saved === "on" : !calm);
    const see = () => setVisible(!document.hidden);
    see();
    document.addEventListener("visibilitychange", see);
    return () => { document.removeEventListener("visibilitychange", see); player.current?.pause(); };
  }, []);

  const wanted = enabled === true && allowed && visible;
  useEffect(() => {
    if (wanted) (player.current ??= new Ambient(setPlaying)).play();
    else player.current?.pause();
  }, [wanted]);

  // O navegador costuma bloquear som antes da primeira interacao: ai comeca no primeiro clique, toque ou tecla.
  useEffect(() => {
    if (!wanted || playing) return;
    const start = (e: Event) => { if (!button.current?.contains(e.target as Node)) player.current?.play(); };
    GESTURES.forEach((g) => window.addEventListener(g, start, { capture: true, passive: true }));
    return () => GESTURES.forEach((g) => window.removeEventListener(g, start, { capture: true }));
  }, [wanted, playing]);

  if (enabled === null || !allowed) return null;
  const toggle = () => {
    const on = !playing;
    try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* */ }
    setEnabled(on);
    if (on) (player.current ??= new Ambient(setPlaying)).play();
  };

  return (
    <button ref={button} type="button" onClick={toggle} aria-pressed={playing} aria-label="Som ambiente"
      title={playing ? "Desligar som" : "Ligar som"}
      className={`fixed bottom-4 left-3 z-40 grid h-10 w-10 place-items-center rounded-full bg-surface/85 ring-1 backdrop-blur transition hover:bg-sand-dark sm:bottom-5 sm:left-5 sm:h-11 sm:w-11 max-lg:[body:has([data-cookies])_&]:bottom-44 ${playing ? "text-sage ring-sage/35" : "text-ink/60 ring-ink/15"}`}>
      <span aria-hidden className="relative flex h-[18px] items-center gap-[3px]">
        {[0.55, 1, 0.7, 0.4].map((h, i) => (
          <span key={i} className="w-[2.5px] rounded-full bg-current"
            style={{ height: `${h * 100}%`, animation: playing ? `sound ${2.6 + i * 0.45}s ease-in-out ${-i * 0.7}s infinite` : undefined }} />
        ))}
        {!playing && <span className="absolute left-1/2 top-1/2 h-[2px] w-6 -translate-x-1/2 -translate-y-1/2 -rotate-45 rounded-full bg-current ring-2 ring-surface" />}
      </span>
    </button>
  );
}
