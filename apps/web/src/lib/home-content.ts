// Textos da pagina principal. Duas versoes: so atendimentos (atual) e com as aulas online (LESSONS=1).
// Revisar com o Guilherme. Nao inventar depoimentos nem numeros.
import { LESSONS } from "./features";

type Item = { t: string; d: string };
type HomeContent = {
  intro: string; benefits: Item[]; steps: string[]; more: { href: string; label: string };
  about: { href: string; label: string }[]; servicesTitle: string; servicesText: string;
  faq: { q: string; a: string }[]; closing: { text: string; href: string; label: string };
};

const DIFFERENCE = { q: "Qual é a diferença entre musicoterapia e aula de música?", a: "Na musicoterapia, a música é o meio e a saúde é o objetivo. Na iniciação musical, o objetivo é aprender a linguagem da música. O Guilherme trabalha com as duas." };
const HIRE = { q: "Como contrato um atendimento?", a: "Escolha o serviço e o formato, pague por Pix e o Guilherme chama você no WhatsApp para combinar o dia e o horário. Não precisa criar conta." };

const care: HomeContent = {
  intro: "Musicoterapia individual ou em grupo, na sua casa, com técnicas que usam a música e o som para promover saúde. Escolha o formato, pague por Pix e combine o horário com o Guilherme.",
  benefits: [
    { t: "Na sua casa", d: "O Guilherme vai até você para atender uma pessoa ou um grupo." },
    { t: "Sem saber música", d: "Bastam o interesse e a disposição de participar." },
    { t: "No seu ritmo", d: "Comece pela anamnese ou contrate por mês, trimestre ou semestre." },
  ],
  steps: ["Escolha o formato", "Pague por Pix", "Combine o horário no WhatsApp"],
  more: { href: "/atendimentos", label: "Conhecer cada atendimento antes" },
  about: [{ href: "/#contratar", label: "Contratar um atendimento" }, { href: "/atendimentos?servico=nao-sei", label: "Falar com o Guilherme" }],
  servicesTitle: "Como o Guilherme pode ajudar",
  servicesText: "Para pessoas, famílias, musicoterapeutas, empresas e instituições.",
  faq: [
    { q: "Preciso saber música ou tocar um instrumento?", a: "Não. Na musicoterapia bastam o interesse e a disposição de participar, e no coro terapêutico não é preciso saber cantar. A iniciação musical começa do básico." },
    HIRE,
    { q: "Como funciona o pagamento?", a: "Por Pix, sem cartão de crédito. O contrato mensal renova sozinho pelo Pix Automático, até você cancelar. Trimestral, semestral, anamnese e encontros avulsos são um Pix só, sem renovação." },
    { q: "Posso cancelar quando quiser?", a: "Sim. O contrato mensal é cancelado sem multa, pelo link que vai no e-mail da compra ou no app do seu banco. O mês que você já pagou continua valendo até o fim." },
    DIFFERENCE,
    { q: "A musicoterapia substitui outros tratamentos?", a: "Não. Ela soma ao acompanhamento médico e psicológico e não substitui consultas nem tratamentos em andamento." },
    { q: "O Guilherme atende empresas e instituições?", a: "Sim, com o coro terapêutico e a consultoria. Conte o que você procura e ele prepara uma proposta." },
  ],
  closing: { text: "Escolha o atendimento, pague por Pix e combine o horário com o Guilherme.", href: "/#contratar", label: "Escolher meu atendimento" },
};

const lessons: HomeContent = {
  intro: "Um método de musicoterapia em aulas curtas e práticas guiadas, para você desacelerar, organizar as emoções e reconectar corpo e mente.",
  benefits: [
    { t: "Práticas guiadas", d: "Respiração, ritmo e voz para regular emoções no dia a dia." },
    { t: "No seu tempo", d: "Aulas gravadas para assistir de onde estiver, quantas vezes quiser." },
    { t: "Sem precisar tocar", d: "Pensado para quem nunca estudou música." },
  ],
  steps: ["Escolha o plano", "Autorize o Pix no seu banco", "Acesso liberado na hora"],
  more: { href: "/aulas", label: "Assistir uma aula grátis antes" },
  about: [{ href: "/#planos", label: "Assinar as aulas" }, { href: "/atendimentos", label: "Contratar um atendimento" }],
  servicesTitle: "Além das aulas online",
  servicesText: "Atendimento individual e em grupo, na sua casa, para pessoas, famílias, empresas e instituições.",
  faq: [
    { q: "Preciso saber tocar algum instrumento?", a: "Não. As práticas foram pensadas para quem nunca estudou música. Você só precisa de fones de ouvido e alguns minutos." },
    { q: "Como funciona o pagamento da assinatura?", a: "Nas aulas online, pelo Pix Automático: você autoriza uma vez no app do seu banco e a renovação acontece sozinha, sem cartão de crédito." },
    { q: "Posso cancelar quando quiser?", a: "Sim, sem multa. Nas aulas online, direto na sua conta. No atendimento mensal, pelo link que vai no e-mail da compra, sem precisar de conta. O que você já pagou continua valendo até o fim do período." },
    { ...HIRE, a: `${HIRE.a} O contrato mensal renova sozinho pelo Pix Automático, até você cancelar. Trimestral, semestral e sessões avulsas são um Pix só, sem renovação.` },
    DIFFERENCE,
    { q: "As aulas online substituem o atendimento?", a: "Não. As aulas são práticas guiadas para o seu dia a dia. Para um acompanhamento terapêutico, veja os atendimentos do Guilherme." },
  ],
  closing: { text: "Acesso imediato depois do Pix. Cancele quando quiser.", href: "/#planos", label: "Escolher meu plano" },
};

export const HOME = LESSONS ? lessons : care;
