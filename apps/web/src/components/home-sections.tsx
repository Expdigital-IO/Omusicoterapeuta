import Image from "next/image";
import Link from "next/link";
import guilherme from "@/assets/guilherme.jpg";
import { whatsappLink } from "@/components/whatsapp";

// TEXTOS PROVISÓRIOS da bio: revisar com o Guilherme (formação, registro profissional, anos de atuação).
// Não inventar números, títulos ou depoimentos.
const services = [
  { icon: "💡", t: "Musicoterapia individual e em grupo", d: "Atendimento terapêutico com a música como ferramenta de cuidado, no formato que fizer mais sentido para você." },
  { icon: "🎵", t: "Musicalização infantil e iniciação musical", d: "O primeiro contato da criança com a música, de forma lúdica, sensorial e no tempo dela." },
  { icon: "🗣️", t: "Coro terapêutico", d: "Cantar em grupo para trabalhar respiração, expressão e vínculo." },
  { icon: "📊", t: "Musicoterapia orientada a ABA", d: "Intervenções com objetivos claros e acompanhamento, alinhadas à Análise do Comportamento Aplicada." },
  { icon: "🏡", t: "Musicoterapia domiciliar", d: "O atendimento vai até você, no conforto e na segurança da sua casa." },
];

const faq = [
  { q: "Preciso saber tocar algum instrumento?", a: "Não. As práticas foram pensadas para quem nunca estudou música. Você só precisa de fones de ouvido e alguns minutos." },
  { q: "Como funciona o pagamento?", a: "Pelo Pix Automático: você autoriza uma vez no app do seu banco e a renovação acontece sozinha, sem cartão de crédito." },
  { q: "Posso cancelar quando quiser?", a: "Sim, direto na sua conta, sem multa. Você continua com acesso até o fim do período que já pagou." },
  { q: "As aulas online substituem o atendimento?", a: "Não. As aulas são práticas guiadas para o seu dia a dia. Para um acompanhamento terapêutico individual, fale com o Guilherme sobre os atendimentos." },
];

export function HomeSections() {
  const wa = whatsappLink("Olá, Guilherme! Vim pelo site e quero saber sobre os atendimentos de musicoterapia.");
  return (
    <>
      {/* Sobre o Guilherme */}
      <section id="sobre" className="reveal scroll-mt-24 border-t border-ink/10 py-24">
        <div className="grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <div className="relative mx-auto w-full max-w-sm lg:max-w-none">
            <div aria-hidden className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-sage/15 blur-3xl" />
            <div className="relative overflow-hidden rounded-[2rem] border border-ink/10">
              <Image src={guilherme} alt="Guilherme Camargo, musicoterapeuta" placeholder="blur" sizes="(min-width: 1024px) 460px, 90vw" className="aspect-[4/5] w-full object-cover object-top" />
              <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-sand via-sand/40 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between">
                <div>
                  <p className="font-display text-2xl">Guilherme Camargo</p>
                  <p className="text-sm text-ink/70">Músico e musicoterapeuta</p>
                </div>
                <svg viewBox="0 0 40 24" className="h-6 w-10 text-sage" aria-hidden><path d="M0 12h6l3-8 5 16 5-12 4 8 3-4h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </div>
            </div>
          </div>

          <div>
            <p className="text-sm uppercase tracking-widest text-sage">Quem conduz</p>
            <h2 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">A música como ferramenta de cuidado</h2>
            <div className="mt-6 space-y-4 text-lg text-ink/65">
              <p>
                Guilherme Camargo é músico e musicoterapeuta. Une a formação musical ao olhar terapêutico para ajudar
                crianças, jovens e adultos a se expressarem, se regularem e se desenvolverem por meio do som.
              </p>
              <p>
                Aqui na plataforma ele traduz esse trabalho em práticas curtas e guiadas, para você levar a
                musicoterapia para a sua rotina, de onde estiver.
              </p>
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/#planos" className="btn-primary">Assinar as aulas</Link>
              {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn-ghost">Agendar um atendimento</a>}
            </div>
          </div>
        </div>
      </section>

      {/* Atendimentos */}
      <section id="atendimentos" className="reveal scroll-mt-24 pb-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-widest text-sage">Atendimentos</p>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl">Além das aulas online</h2>
          </div>
          <p className="max-w-md text-ink/60">Atendimento individual e/ou em grupo, presencial ou em casa. Fale com o Guilherme para montar o acompanhamento.</p>
        </div>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <li key={s.t} className="card group transition hover:-translate-y-0.5 hover:border-sage/30">
              <span aria-hidden className="grid h-11 w-11 place-items-center rounded-xl bg-sand-dark text-xl">{s.icon}</span>
              <p className="mt-4 font-medium">{s.t}</p>
              <p className="mt-2 text-sm text-ink/55">{s.d}</p>
            </li>
          ))}
          <li className="card flex flex-col justify-between border-sage/25 bg-sage/[0.06]">
            <p className="font-display text-2xl leading-snug">Não sabe por onde começar?</p>
            <p className="mt-2 text-sm text-ink/60">Conte o que você ou sua família está buscando e o Guilherme indica o melhor caminho.</p>
            {wa
              ? <a href={wa} target="_blank" rel="noreferrer" className="btn-primary mt-6 self-start">Conversar no WhatsApp</a>
              : <Link href="/aulas" className="btn-ghost mt-6 self-start">Assistir uma aula grátis</Link>}
          </li>
        </ul>
      </section>

      {/* Perguntas frequentes */}
      <section id="duvidas" className="reveal scroll-mt-24 border-t border-ink/10 py-24">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="text-sm uppercase tracking-widest text-sage">Dúvidas</p>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl">Perguntas frequentes</h2>
          </div>
          <div className="divide-y divide-ink/10 border-y border-ink/10">
            {faq.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {f.q}
                  <span aria-hidden className="text-xl text-sage transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-ink/60">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Chamada final */}
      <section className="reveal pb-24">
        <div className="relative overflow-hidden rounded-[2rem] border border-ink/10 bg-surface px-8 py-14 text-center sm:px-16">
          <div aria-hidden className="absolute -top-24 left-1/2 h-64 w-[36rem] -translate-x-1/2 rounded-full bg-sage/15 blur-3xl" />
          <h2 className="relative font-display text-3xl sm:text-4xl">Comece hoje a cuidar de você com música</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-ink/60">Acesso imediato depois do Pix. Cancele quando quiser.</p>
          <Link href="/#planos" className="btn-primary relative mt-8">Escolher meu plano</Link>
        </div>
      </section>
    </>
  );
}
