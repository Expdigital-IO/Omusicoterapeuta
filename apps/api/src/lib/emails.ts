// Templates de e-mail. HTML simples e inline (clientes de e-mail ignoram CSS externo).
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const date = (d?: string | null) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("pt-BR", { timeZone: "UTC" }) : "-");

function layout(appUrl: string, title: string, paragraphs: string[], cta?: { label: string; href: string }) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#5a4e42">${p}</p>`).join("");
  const button = cta
    ? `<p style="margin:28px 0"><a href="${cta.href}" style="background:#386b58;color:#fffbf4;text-decoration:none;padding:14px 26px;border-radius:999px;font-weight:600;display:inline-block">${esc(cta.label)}</a></p>`
    : "";
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#faf3e7;font-family:Arial,Helvetica,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#faf3e7;padding:32px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fffbf4;border-radius:20px;padding:36px">
<tr><td><p style="margin:0 0 24px;font-family:Georgia,serif;font-size:20px;color:#33291f">O Músico Terapeuta</p>
<h1 style="margin:0 0 20px;font-family:Georgia,serif;font-size:26px;font-weight:normal;color:#33291f">${esc(title)}</h1>
${body}${button}
<p style="margin:32px 0 0;font-size:12px;color:#75695c">Guilherme Camargo · Musicoterapia<br><a href="${appUrl}" style="color:#386b58">${appUrl.replace(/^https?:\/\//, "")}</a></p>
</td></tr></table></td></tr></table></body></html>`;
}

const text = (title: string, lines: string[], cta?: { label: string; href: string }) =>
  [title, "", ...lines.map((l) => l.replace(/<[^>]+>/g, "")), ...(cta ? ["", `${cta.label}: ${cta.href}`] : [])].join("\n");

function make(appUrl: string, subject: string, title: string, lines: string[], cta?: { label: string; href: string }) {
  return { subject, html: layout(appUrl, title, lines, cta), text: text(title, lines, cta) };
}

export const templates = {
  welcome: (appUrl: string, name: string) => make(appUrl, "Boas-vindas ao O Músico Terapeuta", `Que bom ter você aqui, ${esc(first(name))}`, [
    "Sua conta foi criada. Você já pode assistir às aulas gratuitas e, quando quiser, escolher o plano que combina com você.",
  ], { label: "Ver as aulas", href: `${appUrl}/aulas` }),

  subscriptionActive: (appUrl: string, name: string, plan: string, until: string | null, automatic: boolean) =>
    make(appUrl, "Assinatura ativa: seu acesso está liberado", `Tudo certo, ${esc(first(name))}!`, [
      `Recebemos o pagamento do <b>${esc(plan)}</b>. Seu acesso está liberado até <b>${date(until)}</b>.`,
      automatic
        ? "A renovação é automática pelo Pix Automático que você autorizou no seu banco. Você pode cancelar quando quiser em Minha conta."
        : "Antes de cada renovação você recebe o Pix por e-mail.",
    ], { label: "Começar agora", href: `${appUrl}/aulas` }),

  renewalPaid: (appUrl: string, name: string, amountCents: number, until: string | null) =>
    make(appUrl, "Renovação confirmada", `Renovação confirmada, ${esc(first(name))}`, [
      `Recebemos ${brl(amountCents)}. Seu acesso segue liberado até <b>${date(until)}</b>.`,
    ], { label: "Ir para as aulas", href: `${appUrl}/aulas` }),

  paymentFailed: (appUrl: string, name: string, graceUntil: string | null) =>
    make(appUrl, "Não conseguimos renovar sua assinatura", `${esc(first(name))}, a renovação não foi paga`, [
      "O seu banco não concluiu o pagamento do Pix Automático. Normalmente é saldo insuficiente ou a autorização foi removida no app do banco.",
      `Seu acesso continua até <b>${date(graceUntil)}</b>. Depois disso as aulas ficam bloqueadas até a regularização.`,
    ], { label: "Ver minha conta", href: `${appUrl}/minha-conta` }),

  canceled: (appUrl: string, name: string, until: string | null) =>
    make(appUrl, "Sua assinatura foi cancelada", `Assinatura cancelada`, [
      `Olá, ${esc(first(name))}. Confirmamos o cancelamento. Nenhuma nova cobrança será feita.`,
      until ? `Você continua com acesso até <b>${date(until)}</b>.` : "",
      "Se quiser voltar, é só escolher um plano de novo. Vai ser um prazer ter você de volta.",
    ].filter(Boolean), { label: "Ver planos", href: `${appUrl}/#planos` }),

  newLead: (appUrl: string, lead: { name: string; phone: string; email: string | null; service: string; message: string }) =>
    make(appUrl, `Novo pedido de atendimento: ${lead.name.replace(/[\r\n]+/g, " ")}`, "Novo pedido de atendimento", [
      `<b>${esc(lead.name)}</b> quer saber sobre <b>${esc(lead.service)}</b>.`,
      `WhatsApp: ${esc(lead.phone)}${lead.email ? ` · E-mail: ${esc(lead.email)}` : ""}`,
      ...(lead.message ? [`Mensagem: ${esc(lead.message)}`] : []),
    ], { label: "Ver no painel", href: `${appUrl}/admin/contatos` }),

  manageLinks: (appUrl: string, list: OrderMail[]) =>
    make(appUrl, "Seus contratos mensais", "Aqui estão os seus contratos", [
      "Você pediu o link para ver ou cancelar a renovação mensal. Ele é pessoal: não repasse este e-mail.",
      ...list.map((o) => `<b>${esc(o.title)}</b>, ${brl(o.amountCents)} por mês<br><a href="${o.manageUrl}" style="color:#386b58">${o.manageUrl}</a>`),
      "Se não foi você quem pediu, ignore este e-mail: nada muda.",
    ]),

  paidWithoutAuthorization: (appUrl: string, name: string, amountCents: number, studentId: string) =>
    make(appUrl, `Pix recebido sem assinatura ativa: ${name.replace(/[\r\n]+/g, " ")}`, "Um aluno pagou, mas a assinatura não ficou ativa", [
      `<b>${esc(name)}</b> pagou ${brl(amountCents)}, mas a autorização do Pix Automático não foi concluída.`,
      "Escolha uma saída: devolver o Pix pelo painel da Bipa ou liberar o acesso do aluno em Estender acesso.",
    ], { label: "Abrir o aluno", href: `${appUrl}/admin/alunos/${studentId}` }),

  passwordReset: (appUrl: string, name: string, link: string) =>
    make(appUrl, "Redefinir sua senha", "Redefinir senha", [
      `Olá, ${esc(first(name))}. Recebemos um pedido para redefinir a senha da sua conta.`,
      "O link vale por 1 hora. Se não foi você, ignore este e-mail: sua senha continua a mesma.",
    ], { label: "Criar nova senha", href: link }),
};

export type OrderMail = {
  name: string; phone: string; email: string; code: string; title: string; amountCents: number; message: string;
  autoRenew: boolean; renewing: boolean; nextChargeOn: string | null; paidUntil: string | null; canceledBy: string | null; manageUrl: string;
};
type OrderTemplate = (appUrl: string, o: OrderMail) => ReturnType<typeof make>;
const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ");
const manage = (o: OrderMail) => ({ label: "Ver ou cancelar a renovação", href: o.manageUrl });
const contact = (o: OrderMail) => `WhatsApp: ${esc(o.phone)} · E-mail: ${esc(o.email)}`;
const panel = (appUrl: string) => ({ label: "Ver no painel", href: `${appUrl}/admin/pedidos` });

/** Avisos dos atendimentos: [para o cliente, para o Guilherme]. */
export const orderEmails = {
  orderPaid: [
    (appUrl, o) => make(appUrl, "Pagamento confirmado: seu atendimento está garantido", `Tudo certo, ${esc(first(o.name))}!`, [
      `Recebemos ${brl(o.amountCents)} por <b>${esc(o.title)}</b>. O código do seu pedido é <b>${esc(o.code)}</b>.`,
      "O Guilherme vai chamar você no WhatsApp para combinar o dia e o horário.",
      ...(o.renewing ? [`Este contrato renova todo mês pelo Pix Automático. A próxima cobrança, de ${brl(o.amountCents)}, é em <b>${date(o.nextChargeOn)}</b>. Você pode cancelar quando quiser, sem multa, pelo botão abaixo. Guarde este e-mail.`] : []),
      ...(o.autoRenew && !o.renewing ? [`Este mês está pago, mas a renovação automática não ficou ativa. Nada será cobrado depois de <b>${date(o.paidUntil)}</b> sem uma nova autorização sua.`] : []),
    ], o.renewing ? manage(o) : undefined),
    (appUrl, o) => make(appUrl, `Atendimento pago: ${oneLine(o.name)}`, "Você vendeu um atendimento", [
      `<b>${esc(o.name)}</b> pagou ${brl(o.amountCents)} por <b>${esc(o.title)}</b> (pedido ${esc(o.code)}).`,
      contact(o),
      ...(o.message ? [`Mensagem: ${esc(o.message)}`] : []),
      ...(o.renewing ? [`Renova todo mês pelo Pix Automático. Próxima cobrança em ${date(o.nextChargeOn)}.`] : []),
      ...(o.autoRenew && !o.renewing ? ["<b>Atenção:</b> o primeiro mês foi pago, mas a renovação automática não ficou ativa. O próximo mês precisa de uma nova contratação."] : []),
      "Agora é só chamar para combinar o dia e o horário.",
    ], panel(appUrl)),
  ],
  monthlyRenewed: [
    (appUrl, o) => make(appUrl, "Renovação confirmada", `Mais um mês juntos, ${esc(first(o.name))}`, [
      `Recebemos ${brl(o.amountCents)} pela renovação de <b>${esc(o.title)}</b>. O mês está pago até <b>${date(o.paidUntil)}</b>.`,
      ...(o.renewing ? [`A próxima cobrança é em ${date(o.nextChargeOn)}. Você pode cancelar quando quiser.`] : ["A renovação está cancelada: esta foi a última cobrança."]),
    ], manage(o)),
    (appUrl, o) => make(appUrl, `Renovou: ${oneLine(o.name)}`, "Um contrato renovou", [
      `<b>${esc(o.name)}</b> pagou ${brl(o.amountCents)} por mais um mês de <b>${esc(o.title)}</b>.`, contact(o),
    ], panel(appUrl)),
  ],
  monthlyFailed: [
    (appUrl, o) => make(appUrl, "Não conseguimos renovar o seu atendimento", `${esc(first(o.name))}, a renovação não foi paga`, [
      `O seu banco não concluiu o Pix Automático de ${brl(o.amountCents)}, de <b>${esc(o.title)}</b>. Normalmente é saldo insuficiente ou limite do Pix.`,
      "O Guilherme vai falar com você para acertar este mês.",
      ...(o.renewing ? [`A próxima tentativa automática é em <b>${date(o.nextChargeOn)}</b>, só para o mês seguinte. Se você não quer continuar, pode cancelar agora.`] : []),
    ], manage(o)),
    (appUrl, o) => make(appUrl, `Renovação não paga: ${oneLine(o.name)}`, "Uma renovação falhou", [
      `O banco de <b>${esc(o.name)}</b> não pagou os ${brl(o.amountCents)} de <b>${esc(o.title)}</b>.`,
      "O Pix Automático não tenta de novo este mês: combine o pagamento direto com a pessoa antes das próximas sessões.",
      contact(o),
    ], panel(appUrl)),
  ],
  monthlyCanceled: [
    (appUrl, o) => make(appUrl, "Renovação cancelada", "Renovação cancelada", [
      `Olá, ${esc(first(o.name))}. A renovação de <b>${esc(o.title)}</b> foi cancelada${o.canceledBy === "PAYER_BANK" ? " no app do seu banco" : ""}. Nenhuma nova cobrança será criada.`,
      ...(o.paidUntil ? [`O que você já pagou continua valendo até <b>${date(o.paidUntil)}</b>.`] : []),
      "Se a próxima cobrança era amanhã e o cancelamento foi depois das 22h, o banco ainda pode debitar esse último valor. Se acontecer, fale com a gente.",
    ], { label: "Ver os atendimentos", href: `${appUrl}/atendimentos` }),
    (appUrl, o) => make(appUrl, `Cancelou a renovação: ${oneLine(o.name)}`, "Um contrato mensal foi cancelado", [
      `A renovação de <b>${esc(o.title)}</b>, de <b>${esc(o.name)}</b>, foi cancelada ${({ CLIENT: "pelo cliente, no site", ADMIN: "por você, no painel", PAYER_BANK: "pelo cliente, no app do banco" } as Record<string, string>)[o.canceledBy ?? ""] ?? "na Bipa"}.`,
      ...(o.paidUntil ? [`O mês está pago até ${date(o.paidUntil)}.`] : []),
      contact(o),
    ], panel(appUrl)),
  ],
} satisfies Record<string, [OrderTemplate, OrderTemplate]>;

function first(name: string) { return name.trim().split(/\s+/)[0] ?? name; }
