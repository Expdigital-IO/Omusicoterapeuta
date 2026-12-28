// Templates de e-mail. HTML simples e inline (clientes de e-mail ignoram CSS externo).
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const date = (d?: string | null) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("pt-BR", { timeZone: "UTC" }) : "-");

function layout(appUrl: string, title: string, paragraphs: string[], cta?: { label: string; href: string }) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#d9d3c9">${p}</p>`).join("");
  const button = cta
    ? `<p style="margin:28px 0"><a href="${cta.href}" style="background:#8fcfb4;color:#0b0e11;text-decoration:none;padding:14px 26px;border-radius:999px;font-weight:600;display:inline-block">${esc(cta.label)}</a></p>`
    : "";
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#0b0e11;font-family:Arial,Helvetica,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0b0e11;padding:32px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#13171c;border-radius:20px;padding:36px">
<tr><td><p style="margin:0 0 24px;font-family:Georgia,serif;font-size:20px;color:#ece7de">O Músico Terapeuta</p>
<h1 style="margin:0 0 20px;font-family:Georgia,serif;font-size:26px;font-weight:normal;color:#ece7de">${esc(title)}</h1>
${body}${button}
<p style="margin:32px 0 0;font-size:12px;color:#7d8690">Guilherme Camargo · Musicoterapia<br><a href="${appUrl}" style="color:#8fcfb4">${appUrl.replace(/^https?:\/\//, "")}</a></p>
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

  orderPaid: (appUrl: string, o: { name: string; code: string; title: string; amountCents: number }) =>
    make(appUrl, "Pagamento confirmado: seu atendimento está garantido", `Tudo certo, ${esc(first(o.name))}!`, [
      `Recebemos ${brl(o.amountCents)} por <b>${esc(o.title)}</b>. O código do seu pedido é <b>${esc(o.code)}</b>.`,
      "O Guilherme vai chamar você no WhatsApp para combinar o dia e o horário.",
    ]),

  newOrder: (appUrl: string, o: { name: string; phone: string; email: string; code: string; title: string; amountCents: number; message: string }) =>
    make(appUrl, `Atendimento pago: ${o.name.replace(/[\r\n]+/g, " ")}`, "Você vendeu um atendimento", [
      `<b>${esc(o.name)}</b> pagou ${brl(o.amountCents)} por <b>${esc(o.title)}</b> (pedido ${esc(o.code)}).`,
      `WhatsApp: ${esc(o.phone)} · E-mail: ${esc(o.email)}`,
      ...(o.message ? [`Mensagem: ${esc(o.message)}`] : []),
      "Agora é só chamar para combinar o dia e o horário.",
    ], { label: "Ver no painel", href: `${appUrl}/admin/pedidos` }),

  passwordReset: (appUrl: string, name: string, link: string) =>
    make(appUrl, "Redefinir sua senha", "Redefinir senha", [
      `Olá, ${esc(first(name))}. Recebemos um pedido para redefinir a senha da sua conta.`,
      "O link vale por 1 hora. Se não foi você, ignore este e-mail: sua senha continua a mesma.",
    ], { label: "Criar nova senha", href: link }),
};

function first(name: string) { return name.trim().split(/\s+/)[0] ?? name; }
