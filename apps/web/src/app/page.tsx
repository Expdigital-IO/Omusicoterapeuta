import Link from "next/link";
import { PlanCards } from "@/components/plan-cards";
import { getPlans } from "@/lib/server";

export const dynamic = "force-dynamic";

// TEXTOS PROVISORIOS: revisar com o Guilherme (bio, abordagem, público, depoimentos).
const steps = [
  { t: "Escolha seu plano", d: "Mensal, trimestral ou anual. Quanto maior o ciclo, maior a economia." },
  { t: "Autorize no seu banco", d: "Leia o QR Code com o app do banco. Você paga o 1º ciclo e autoriza o Pix Automático." },
  { t: "Comece hoje", d: "O acesso libera na hora. As renovações acontecem sozinhas, sem boleto nem cartão." },
];
const faq = [
  { q: "O que é Pix Automático?", a: "É a recorrência oficial do Pix, criada pelo Banco Central. Você autoriza uma vez no app do seu banco e o valor do plano é debitado em cada vencimento. Você vê e cancela a autorização no próprio banco, quando quiser." },
  { q: "Posso cancelar?", a: "Sim, a qualquer momento, em Minha conta. Você continua com acesso até o fim do período já pago." },
  { q: "Musicoterapia online substitui o atendimento presencial?", a: "As aulas são práticas guiadas e conteúdo educativo. Para acompanhamento terapêutico individual, fale com o Guilherme sobre sessões." },
  { q: "Preciso saber tocar algum instrumento?", a: "Não. As práticas foram pensadas para qualquer pessoa, com ou sem experiência musical." },
];

export default async function Home() {
  const plans = await getPlans();
  return (
    <>
      <section className="grid items-center gap-10 py-16 md:grid-cols-2 md:py-24">
        <div>
          <p className="text-sm font-medium uppercase tracking-widest text-sage">Musicoterapia com Guilherme Camargo</p>
          <h1 className="mt-4 font-display text-5xl leading-tight md:text-6xl">A música como caminho de cuidado.</h1>
          <p className="mt-6 text-lg text-ink/70">
            Aulas e práticas guiadas de musicoterapia para regular emoções, reduzir a ansiedade e reconectar corpo e mente. No seu ritmo, de onde você estiver.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="#planos" className="btn-primary">Ver planos</Link>
            <Link href="/aulas" className="btn-ghost">Assistir aula grátis</Link>
          </div>
        </div>
        <div className="aspect-[4/5] rounded-[2.5rem] bg-gradient-to-br from-sage/80 via-sand-dark to-clay/60 p-8 shadow-inner">
          <div className="flex h-full items-end">
            <p className="font-display text-2xl text-white drop-shadow">“Foto do Guilherme aqui”</p>
          </div>
        </div>
      </section>

      <section className="py-16">
        <h2 className="font-display text-3xl">Como funciona</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {steps.map((s, i) => (
            <div key={s.t} className="card">
              <span className="font-display text-4xl text-clay">{i + 1}</span>
              <h3 className="mt-3 text-lg font-semibold">{s.t}</h3>
              <p className="mt-2 text-ink/70">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="planos" className="scroll-mt-10 py-16">
        <h2 className="font-display text-3xl">Planos</h2>
        <p className="mt-2 text-ink/60">Pagamento via Pix. Sem cartão, sem boleto, sem fidelidade.</p>
        <div className="mt-8"><PlanCards plans={plans} /></div>
      </section>

      <section className="py-16">
        <h2 className="font-display text-3xl">Perguntas frequentes</h2>
        <div className="mt-8 space-y-3">
          {faq.map((f) => (
            <details key={f.q} className="card group">
              <summary className="cursor-pointer list-none font-medium">{f.q}</summary>
              <p className="mt-3 text-ink/70">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
