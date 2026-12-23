import Link from "next/link";
import { connection } from "next/server";
import { PlanPicker } from "@/components/plan-picker";
import { RotatingWord } from "@/components/rotating-word";
import { SoundWave } from "@/components/sound-wave";
import { HomeSections } from "@/components/home-sections";
import { getPlans } from "@/lib/server";


// TEXTOS PROVISÓRIOS: revisar com o Guilherme. Não inventar depoimentos nem números.
const benefits = [
  { t: "Práticas guiadas", d: "Respiração, ritmo e voz para regular emoções no dia a dia." },
  { t: "No seu tempo", d: "Aulas gravadas para assistir de onde estiver, quantas vezes quiser." },
  { t: "Sem precisar tocar", d: "Pensado para quem nunca estudou música." },
];
const steps = ["Escolha o plano", "Autorize o Pix no seu banco", "Acesso liberado na hora"];

export default async function Home() {
  // Em producao os precos vem do banco a cada visita; no link de demonstracao a pagina e estatica.
  if (process.env.NEXT_PUBLIC_DEMO !== "1") await connection();
  const plans = await getPlans();
  return (
    <>
    <section className="relative -mt-24 flex min-h-[100svh] flex-col justify-center pt-28 pb-16">
      {/* atmosfera */}
      <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[42rem] w-[42rem] -translate-x-1/2 rounded-full bg-sage/10 blur-[120px]" />
        <div className="absolute -right-40 bottom-0 h-[30rem] w-[30rem] rounded-full bg-clay/10 blur-[120px]" />
        <SoundWave className="absolute inset-x-0 bottom-0 mx-auto h-28 max-w-6xl px-5 opacity-25" />
      </div>

      <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-x-16 lg:gap-y-10">
        <div className="anim-fadeup lg:self-end">
          <p className="text-sm text-ink/55">Musicoterapia com <span className="text-ink">Guilherme Camargo</span></p>
          <h1 className="mt-5 font-display text-5xl leading-[1.05] tracking-tight sm:text-6xl lg:text-[4rem]">
            Música para cuidar<br className="hidden sm:block" /> da sua <RotatingWord words={["ansiedade", "mente", "respiração", "rotina", "calma"]} />
          </h1>
          <p className="mt-6 max-w-xl text-lg text-ink/65">
            Um método de musicoterapia em aulas curtas e práticas guiadas, para você desacelerar,
            organizar as emoções e reconectar corpo e mente.
          </p>
        </div>

        <div id="planos" className="anim-fadeup scroll-mt-24 lg:row-span-2" style={{ animationDelay: ".15s" }}>
          <PlanPicker plans={plans} />
        </div>

        <div className="anim-fadeup lg:self-start" style={{ animationDelay: ".25s" }}>

          <ul className="grid gap-6 sm:grid-cols-3">
            {benefits.map((b) => (
              <li key={b.t} className="border-l border-sage/40 pl-4">
                <p className="font-medium">{b.t}</p>
                <p className="mt-1 text-sm text-ink/55">{b.d}</p>
              </li>
            ))}
          </ul>

          <ol className="mt-10 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-ink/60">
            {steps.map((s, i) => (
              <li key={s} className="flex items-center gap-3">
                <span className="grid h-7 w-7 place-items-center rounded-full border border-sage/40 text-xs text-sage">{i + 1}</span>
                {s}
                {i < steps.length - 1 && <span aria-hidden className="hidden h-px w-8 bg-ink/15 sm:block" />}
              </li>
            ))}
          </ol>

          <Link href="/aulas" className="mt-8 inline-flex items-center gap-2 text-sm text-ink/70 underline decoration-sage/50 underline-offset-4 hover:text-ink">
            Assistir uma aula grátis antes
          </Link>
        </div>
      </div>
    </section>
    <HomeSections />
    </>
  );
}
