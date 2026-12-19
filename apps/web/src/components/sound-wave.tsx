// Ondas sonoras animadas em CSS puro (sem JS), desenhadas atras do conteudo.
const BARS = Array.from({ length: 64 }, (_, i) => {
  const h = 0.25 + 0.75 * Math.abs(Math.sin(i * 0.42) * Math.cos(i * 0.13));
  return { h, d: (i % 9) * 0.13 + (i % 4) * 0.07, t: 1.6 + (i % 5) * 0.35 };
});

export function SoundWave({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none flex items-center justify-between gap-[3px] ${className}`}>
      {BARS.map((b, i) => (
        <span
          key={i}
          className="w-full max-w-[6px] origin-center rounded-full bg-gradient-to-t from-sage/0 via-sage/50 to-clay/60"
          style={{ height: `${b.h * 100}%`, animation: `wave ${b.t}s ease-in-out ${b.d}s infinite` }}
        />
      ))}
    </div>
  );
}
