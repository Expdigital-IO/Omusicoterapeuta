import Image from "next/image";
import Link from "next/link";
import guilherme from "@/assets/guilherme.jpg";
import banner from "@/assets/banner-instrumentos.jpg";
import bannerMobile from "@/assets/banner-instrumentos-celular.jpg";
import { whatsappLink } from "@/components/whatsapp";

// TEXTOS PROVISÓRIOS da bio: revisar com o Guilherme (formação, registro profissional, anos de atuação).
// Não inventar números, títulos ou depoimentos.
// Icones de traco proprios (sem emoji), no tom salvia do site.
const ICONS: Record<string, React.ReactNode> = {
  grupo: <><circle cx="9" cy="8" r="3.2" /><path d="M3 19.5c.6-3.3 3-5.3 6-5.3s5.4 2 6 5.3" /><circle cx="17" cy="9" r="2.4" /><path d="M16.5 14.3c2.4.2 4 1.9 4.5 4.6" /></>,
  infantil: <><path d="M9 18V6l10-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" /><path d="M9 10l10-2" /></>,
  coro: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" /></>,
  aba: <><path d="M4 20V4M4 20h16" /><path d="M7.5 15l3.5-4 3 2.5L19 7" /><path d="M15.5 7H19v3.5" /></>,
  casa: <><path d="M3.5 11L12 4l8.5 7" /><path d="M5.5 9.5V20h13V9.5" /><path d="M12 13.2c-1-1-2.8-.4-2.8 1 0 1.6 2.8 3.3 2.8 3.3s2.8-1.7 2.8-3.3c0-1.4-1.8-2-2.8-1z" /></>,
};
const services = [
  { icon: "grupo", t: "Musicoterapia individual e em grupo", d: "Atendimento terapêutico com a música como ferramenta de cuidado, no formato que fizer mais sentido para você." },
  { icon: "infantil", t: "Musicalização infantil e iniciação musical", d: "O primeiro contato da criança com a música, de forma lúdica, sensorial e no tempo dela." },
  { icon: "coro", t: "Coro terapêutico", d: "Cantar em grupo para trabalhar respiração, expressão e vínculo." },
  { icon: "aba", t: "Musicoterapia orientada a ABA", d: "Intervenções com objetivos claros e acompanhamento, alinhadas à Análise do Comportamento Aplicada." },
  { icon: "casa", t: "Musicoterapia domiciliar", d: "O atendimento vai até você, no conforto e na segurança da sua casa." },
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
          {services.map((s, i) => (
            <li key={s.t} className="service-card group relative overflow-hidden rounded-3xl border border-ink/10 bg-surface p-7 transition duration-300 ease-out hover:-translate-y-2 hover:border-sage/40 hover:shadow-[0_24px_60px_-20px_rgba(143,207,180,.35)]">
              {/* brilho que aparece no hover */}
              <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-sage/0 blur-3xl transition duration-500 group-hover:bg-sage/20" />
              <div aria-hidden className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-sage/0 to-transparent transition duration-500 group-hover:via-sage/70" />
              <div className="relative flex items-start justify-between">
                <span className="grid h-14 w-14 place-items-center rounded-2xl border border-sage/25 bg-gradient-to-br from-sage/15 to-transparent text-sage transition duration-300 group-hover:scale-105 group-hover:border-sage/60 group-hover:bg-sage group-hover:text-sand">
                  <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[s.icon]}</svg>
                </span>
                <span className="font-display text-sm text-ink/25 transition group-hover:text-sage/70">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <p className="relative mt-6 text-lg font-medium leading-snug">{s.t}</p>
              <p className="relative mt-2 text-sm leading-relaxed text-ink/55 transition group-hover:text-ink/70">{s.d}</p>
            </li>
          ))}
          <li className="flex flex-col justify-between rounded-3xl border border-sage/25 bg-gradient-to-br from-sage/[0.12] to-sage/[0.02] p-7 transition duration-300 ease-out hover:-translate-y-2 hover:border-sage/50 hover:shadow-[0_24px_60px_-20px_rgba(143,207,180,.35)]">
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

      {/* Chamada final: uma foto para celular (instrumentos nos cantos) e outra para telas maiores (nas laterais) */}
      <section className="reveal pb-24">
        <div className="group relative isolate overflow-hidden rounded-[2rem] border border-ink/10 bg-[#050a08] text-center">
          <Image src={bannerMobile} alt="" placeholder="blur" sizes="100vw" className="absolute inset-0 -z-10 h-full w-full object-cover sm:hidden" />
          <Image src={banner} alt="" placeholder="blur" sizes="(min-width: 1152px) 1112px, 100vw"
            className="absolute inset-0 -z-10 hidden h-full w-full object-cover object-[72%_50%] transition duration-[1200ms] ease-out group-hover:scale-[1.03] sm:block lg:object-center" />
          <div aria-hidden className="absolute inset-0 -z-10 hidden bg-[radial-gradient(ellipse_at_center,rgba(5,10,8,.75)_0%,rgba(5,10,8,.45)_45%,transparent_75%)] sm:block" />
          <div className="mx-auto flex min-h-[27rem] max-w-md flex-col items-center justify-center px-7 py-20 sm:min-h-0 sm:px-4 sm:py-20 lg:max-w-xl lg:py-28">
            <h2 className="font-display text-3xl leading-tight sm:text-4xl lg:text-5xl">Comece hoje a cuidar de você com música</h2>
            <p className="mx-auto mt-4 max-w-md text-ink/75">Acesso imediato depois do Pix. Cancele quando quiser.</p>
            <Link href="/#planos" className="btn-primary mt-8">Escolher meu plano</Link>
          </div>
        </div>
      </section>
    </>
  );
}
