// Servicos do Guilherme: textos enviados por ele em 28/12/2026, com a escrita revisada.
// Usado em /atendimentos, no formulario e no painel. As chaves precisam bater com LEAD_SERVICES da API.
export type Service = {
  key: string;
  title: string;
  tag: string;
  short: string;
  text: string[];
  highlight?: string;
  /** nome curto, para o seletor da pagina principal */
  tab?: string;
  /** fora do site (nao esta no detalhamento final do Guilherme). Apague a linha para voltar a mostrar. */
  hidden?: boolean;
};

const ALL: Service[] = [
  {
    key: "musicoterapia",
    title: "Musicoterapia",
    tag: "Domiciliar, individual ou em grupo",
    short: "A música e o som a serviço da sua saúde, com técnicas próprias da musicoterapia, na sua casa.",
    text: [
      "A musicoterapia usa a música e o som para promover saúde, por meio de técnicas específicas aplicadas a uma pessoa ou a um grupo.",
      "Pode trazer benefícios que vão da saúde mental, em quadros como depressão e ansiedade, à reabilitação neurológica, em casos como demências e AVC.",
    ],
    highlight: "Não é preciso saber música. Bastam o interesse e a disposição de participar.",
  },
  {
    key: "iniciacao-musical",
    title: "Iniciação musical",
    tag: "Da primeira infância à terceira idade",
    short: "Os primeiros passos na linguagem musical, de forma lúdica, acessível e personalizada.",
    text: [
      "Para falar, ler e escrever, aprendemos o português. Para nos expressarmos e nos comunicarmos pela música, existe a linguagem musical.",
      "Aprendê-la é divertido para muita gente e, para outras pessoas, nem tanto. Por isso a iniciação musical apresenta os conceitos básicos do fazer sonoro de um jeito lúdico, acessível e personalizado.",
    ],
    highlight: "Nunca é tarde para aprender música.",
  },
  {
    key: "aba",
    hidden: true,
    title: "Musicoterapia orientada a ABA",
    tag: "Autismo e neurodivergência",
    short: "Musicoterapia alinhada à Análise do Comportamento Aplicada, para o público neurodivergente.",
    text: [
      "Atendimento em musicoterapia orientado pela Análise do Comportamento Aplicada (ABA).",
      "Guilherme é pós-graduado em ABA aplicada ao Transtorno do Espectro Autista e trabalha há mais de 3 anos com o público neurodivergente.",
    ],
  },
  {
    key: "coro-terapeutico",
    title: "Coro terapêutico",
    tag: "Grupos, empresas e instituições",
    short: "Canto coral para promover autoexpressão, consciência e identidade em grupo.",
    text: [
      "O coro terapêutico é um método da musicoterapia que usa o canto coral para promover autoexpressão, consciência e identidade.",
      "O objetivo principal é o ganho em saúde para o grupo. O resultado estético vem em segundo plano.",
    ],
    highlight: "Não é preciso saber cantar para participar.",
  },
  {
    key: "supervisao",
    title: "Supervisão em Musicoterapia",
    tab: "Supervisão",
    tag: "Para profissionais",
    short: "Acompanhamento e orientação em casos clínicos e na prática profissional.",
    text: ["Acompanhamento e orientação do processo em casos clínicos e na prática profissional."],
  },
  {
    key: "consultoria",
    title: "Consultoria",
    tag: "Setores público e privado",
    short: "Aconselhamento em ações, projetos e intervenções pontuais, no setor público e no privado.",
    text: ["Aconselhamento em ações, projetos e intervenções pontuais, nas esferas pública e privada."],
  },
];

export const SERVICES = ALL.filter((s) => !s.hidden);

export const UNSURE = { key: "nao-sei", title: "Ainda não sei, quero orientação" };

export const CHOIR_AT_WORK = [
  { t: "Clima organizacional", d: "Ajuda a melhorar o ambiente de trabalho." },
  { t: "Equipes mais unidas", d: "Fortalece a coesão entre as equipes." },
  { t: "Espaço de expressão", d: "Cada pessoa do grupo encontra a própria voz." },
  { t: "Valores e missão", d: "Alinha o que a instituição acredita de forma leve e orgânica." },
];

/** Nome do servico para o painel. */
export const serviceTitle = (key: string) => (key === UNSURE.key ? "Quer orientação" : ALL.find((s) => s.key === key)?.title ?? key);
