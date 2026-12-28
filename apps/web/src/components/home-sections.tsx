import Image from "next/image";
import Link from "next/link";
import guilherme from "@/assets/guilherme.jpg";
import banner from "@/assets/banner-instrumentos.jpg";
import bannerMobile from "@/assets/banner-instrumentos-celular.jpg";
import { ServiceIcon } from "@/components/service-icon";
import { whatsappLink } from "@/components/whatsapp";
import { EDUCATION, SERVICES } from "@/lib/services";

const faq = [
  { q: "Preciso saber tocar algum instrumento?", a: "Não. As práticas foram pensadas para quem nunca estudou música. Você só precisa de fones de ouvido e alguns minutos." },
  { q: "Como funciona o pagamento?", a: "Pelo Pix Automático: você autoriza uma vez no app do seu banco e a renovação acontece sozinha, sem cartão de crédito." },
  { q: "Posso cancelar quando quiser?", a: "Sim, direto na sua conta, sem multa. Você continua com acesso até o fim do período que já pagou." },
  { q: "Qual é a diferença entre musicoterapia e aula de música?", a: "Na musicoterapia, a música é o meio e a saúde é o objetivo. Na iniciação musical, o objetivo é aprender a linguagem da música. O Guilherme trabalha com as duas." },
  { q: "O Guilherme atende empresas e instituições?", a: "Sim. Há o coro terapêutico para equipes, além de consultoria para ações e projetos no setor público e no privado." },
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
            <div aria-hidden className="absolute -inset-x-4 -inset-y-6 -z-10 rounded-[2.5rem] sm:-inset-6 bg-sage/15 blur-3xl" />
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
            <div className="mt-6 space-y-4 text-lg text-ink/70">
              <p>
                Guilherme Camargo é músico há mais de 15 anos e bacharel em Musicoterapia pela Universidade Federal de Goiás,
                onde hoje faz mestrado em Música, na área de Neurociência da Música e Musicoterapia.
              </p>
              <p>
                É pesquisador do coro terapêutico e trabalha há mais de 3 anos com o público neurodivergente. Aqui na
                plataforma, ele leva esse conhecimento para práticas curtas e guiadas, que cabem na sua rotina.
              </p>
            </div>
            <dl className="mt-8 flex flex-wrap gap-x-12 gap-y-5">
              <div className="flex flex-col-reverse"><dt className="text-sm text-ink/65">anos como músico</dt><dd className="font-display text-4xl text-sage">15+</dd></div>
              <div className="flex flex-col-reverse"><dt className="text-sm text-ink/65">anos com o público neurodivergente</dt><dd className="font-display text-4xl text-sage">3+</dd></div>
            </dl>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/#planos" className="btn-primary">Assinar as aulas</Link>
              <Link href="/atendimentos" className="btn-ghost">Conhecer os atendimentos</Link>
            </div>
          </div>
        </div>

        <div className="mt-20">
          <h3 className="font-display text-2xl">Formação</h3>
          <ul className="mt-8 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {EDUCATION.map((e) => (
              <li key={e.title} className="relative border-t border-ink/15 pt-6">
                <span aria-hidden className="absolute -top-[5px] left-0 h-[9px] w-[9px] rounded-full bg-sage shadow-[0_0_16px_2px_rgba(143,207,180,.6)]" />
                <p className="text-sm text-sage">{e.level}</p>
                <p className="mt-2 font-medium leading-snug">{e.title}</p>
                <p className="mt-2 text-sm text-ink/65">{e.place}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Atendimentos */}
      <section id="atendimentos" className="reveal scroll-mt-24 pb-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-widest text-sage">Atendimentos</p>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl">Além das aulas online</h2>
          </div>
          <p className="max-w-md text-ink/65">Para pessoas, famílias, empresas e instituições. Escolha um serviço para ver os formatos.</p>
        </div>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s, i) => (
            <li key={s.key} className="flex">
              <Link href={`/atendimentos#${s.key}`} className="service-card group relative flex w-full flex-col overflow-hidden rounded-3xl border border-ink/10 bg-surface p-7 transition duration-300 ease-out hover:-translate-y-2 hover:border-sage/40 hover:shadow-[0_24px_60px_-20px_rgba(143,207,180,.35)]">
              {/* brilho que aparece no hover */}
              <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-sage/0 blur-3xl transition duration-500 group-hover:bg-sage/20" />
              <div aria-hidden className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-sage/0 to-transparent transition duration-500 group-hover:via-sage/70" />
              <div className="relative flex items-start justify-between">
                <span className="grid h-14 w-14 place-items-center rounded-2xl border border-sage/25 bg-gradient-to-br from-sage/15 to-transparent text-sage transition duration-300 group-hover:scale-105 group-hover:border-sage/60 group-hover:bg-sage group-hover:text-sand">
                  <ServiceIcon name={s.key} />
                </span>
                <span className="font-display text-sm text-ink/25 transition group-hover:text-sage/70">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <p className="relative mt-6 text-lg font-medium leading-snug">{s.title}</p>
              <p className="relative mt-2 text-sm leading-relaxed text-ink/65 transition group-hover:text-ink/80">{s.short}</p>
              <span className="relative mt-auto flex items-center gap-1.5 pt-5 text-sm text-sage">{s.key === "aba" ? "Saiba mais" : "Ver formatos"} <span aria-hidden className="transition group-hover:translate-x-1">→</span></span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-col items-start gap-5 rounded-3xl border border-sage/25 bg-gradient-to-br from-sage/[0.12] to-sage/[0.02] p-7 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-2xl leading-snug">Não sabe por onde começar?</p>
            <p className="mt-1 text-ink/65">Conte o que você, sua família ou sua empresa procura e o Guilherme indica o caminho.</p>
          </div>
          <div className="flex flex-none flex-wrap gap-3">
            <Link href="/atendimentos#contato" className="btn-primary">Falar com o Guilherme</Link>
            {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn-ghost">WhatsApp</a>}
          </div>
        </div>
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
