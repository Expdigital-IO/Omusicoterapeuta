"use client";
import { useEffect, useState } from "react";
import { Notice, PageTitle } from "@/components/admin/shell";
import { api } from "@/lib/api";
import { LESSONS } from "@/lib/features";
import type { BipaView } from "@/lib/admin-types";

export default function Integrations() {
  const [b, setB] = useState<BipaView | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  useEffect(() => { api<{ bipa: BipaView }>("/admin/integrations/bipa").then((r) => setB(r.bipa)); }, []);

  const run = async (key: string, fn: () => Promise<{ bipa: BipaView }>, ok: string) => {
    setBusy(key); setMsg(null);
    try { const r = await fn(); setB(r.bipa); setMsg({ tone: "ok", text: ok }); }
    catch (e) { setMsg({ tone: "error", text: e instanceof Error ? e.message : "Erro" }); }
    finally { setBusy(null); }
  };

  if (!b) return <p className="animate-pulse text-ink/75">Carregando...</p>;
  const live = b.activeMode === "live";

  return (
    <>
      <PageTitle title="Integrações" sub="Conecte a conta Bipa Business para receber os pagamentos" />
      {msg && <div className="mb-4"><Notice tone={msg.tone}>{msg.text}</Notice></div>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className="card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-mint/60 font-display text-lg text-sage">B</span>
                <div><h2 className="font-medium">Bipa Business API</h2><p className="text-xs text-ink/70">Pix Automático, cobranças Pix e webhooks</p></div>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs ${live ? "bg-emerald-500/15 text-emerald-800" : "bg-amber-500/15 text-amber-800"}`}>{live ? "Produção: recebendo pagamentos reais" : "Simulação: nenhum dinheiro real"}</span>
            </div>

            <form className="mt-6 space-y-4 text-sm" onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const apiKey = String(f.get("apiKey") || "").trim();
              void run("save", () => api("/admin/integrations/bipa", { method: "PUT", json: {
                accountId: String(f.get("accountId") || "").trim() || undefined,
                ...(apiKey ? { apiKey } : {}),
                billingMode: f.get("billingMode"),
              } }), "Credenciais salvas. Agora teste a conexão.");
              (e.currentTarget.elements.namedItem("apiKey") as HTMLInputElement).value = "";
            }}>
              <label className="block"><span className="label">ID da conta (business_account_id)</span>
                <input className="input font-mono" name="accountId" defaultValue={b.accountId} placeholder="0192f4a8-3c1e-..." autoComplete="off" />
                <span className="mt-1 block text-xs text-ink/70">Está no endereço da página Chaves da Bipa, depois de <code>organization=</code>.</span></label>
              <label className="block"><span className="label">Chave de API</span>
                <input className="input font-mono" name="apiKey" type="password" autoComplete="new-password" placeholder={b.apiKeyMasked ?? "bipa_bk_prod_..."} />
                <span className="mt-1 block text-xs text-ink/70">
                  {b.apiKeyMasked ? `Salva: ${b.apiKeyMasked} (${b.apiKeySource === "env" ? "do arquivo .env" : "criptografada no banco"}). Deixe em branco para manter.` : "Nenhuma chave salva."}
                </span></label>
              <fieldset>
                <legend className="label">Forma de cobrança recorrente</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Radio name="billingMode" value="pix_automatico" checked={b.billingMode === "pix_automatico"} title="Pix Automático" desc={LESSONS ? "O cliente autoriza uma vez e a Bipa debita todo ciclo: aulas e atendimentos mensais. Recomendado." : "O cliente autoriza uma vez e a Bipa debita o contrato mensal todo mês. Recomendado."} />
                  <Radio name="billingMode" value="pix_cobranca" checked={b.billingMode === "pix_cobranca"} title={LESSONS ? "Pix por ciclo" : "Pix comum"} desc={LESSONS ? "Aulas: um QR por e-mail a cada renovação. Atendimento mensal: Pix único, sem renovar. Use se o Pix Automático for recusado." : "O contrato mensal vira um Pix único, sem renovar sozinho. Use se o Pix Automático for recusado."} />
                </div>
              </fieldset>
              <div className="flex flex-wrap gap-2">
                <button className="btn-primary" disabled={busy !== null}>{busy === "save" ? "Salvando..." : "Salvar credenciais"}</button>
                <button type="button" className="btn-ghost" disabled={busy !== null} onClick={() => run("test", () => api("/admin/integrations/bipa/test", { method: "POST" }), "Teste concluído")}>{busy === "test" ? "Testando..." : "Testar conexão"}</button>
              </div>
              {b.lastTest && <Notice tone={b.lastTest.ok ? "ok" : "error"}>{b.lastTest.ok ? "✓ " : "✕ "}{b.lastTest.message} <span className="opacity-60">· {new Date(b.lastTest.at).toLocaleString("pt-BR")}</span></Notice>}
            </form>
          </section>

          <section className="card text-sm">
            <h2 className="font-medium">Modo de operação</h2>
            <p className="mt-1 text-ink/70">Em simulação você testa o fluxo inteiro sem cobrar ninguém. Em produção, cada checkout gera um Pix real.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className={live ? "btn-ghost" : "btn-primary"} disabled={busy !== null || live}
                onClick={() => { if (confirm("Ativar o modo PRODUÇÃO? Novos checkouts vão gerar cobranças Pix reais.")) void run("live", () => api("/admin/integrations/bipa", { method: "PUT", json: { mode: "live" } }), "Modo produção ativado"); }}>
                Ativar produção
              </button>
              <button className="btn-ghost" disabled={busy !== null || !live}
                onClick={() => { if (confirm("Voltar para simulação? Novos checkouts deixam de gerar Pix real.")) void run("mock", () => api("/admin/integrations/bipa", { method: "PUT", json: { mode: "mock" } }), "Modo simulação ativado"); }}>
                Voltar para simulação
              </button>
            </div>
          </section>

          <section className="card text-sm">
            <h2 className="font-medium">Webhook</h2>
            <p className="mt-1 text-ink/70">A Bipa avisa este endereço sempre que alguém autoriza, paga ou cancela. Mesmo sem webhook, o sistema consulta a Bipa a cada 5 minutos.</p>
            <p className="mt-3 break-all rounded-xl bg-sand px-3 py-2 font-mono text-xs">{b.webhook.url}</p>
            <p className="mt-3">{b.webhook.configured
              ? <span className="text-sage">✓ Configurado{b.webhook.endpointId && <span className="font-mono text-xs text-ink/70"> · {b.webhook.endpointId}</span>}</span>
              : <span className="text-amber-800">Ainda não configurado</span>}</p>
            <button className="btn-ghost mt-4" disabled={busy !== null || !b.apiKeyMasked}
              onClick={() => run("webhook", () => api("/admin/integrations/bipa/webhook", { method: "POST" }), "Webhook criado na Bipa e evento de teste enviado. Confira em Eventos.")}>
              {busy === "webhook" ? "Configurando..." : b.webhook.configured ? "Recriar webhook" : "Configurar webhook automaticamente"}
            </button>
          </section>
        </div>

        <aside className="space-y-6 text-sm">
          <section className="card">
            <h2 className="font-medium">Como gerar a chave na Bipa</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-ink/80">
              <li>Entre no <b>Bipa Business</b> com um usuário que gerencia chaves. Ele precisa ter uma <b>passkey</b> para confirmar.</li>
              <li>Vá em <b>Configurações › Desenvolvedores › Chaves</b> e crie uma <b>chave com escopo</b>.</li>
              <li>Marque só estas permissões:<span className="mt-1 flex flex-wrap gap-1">{b.requiredPermissions.map((p) => <code key={p} className="rounded bg-sand px-1.5 py-0.5 text-xs">{p}</code>)}</span></li>
              <li>Em “redes permitidas”, informe o IP da VPS. Assim, se a chave vazar, ninguém a usa de fora.</li>
              <li>Escolha a validade (até 730 dias) e anote a data: quando a chave vence, as vendas param até você colar outra aqui.</li>
              <li>Copie a chave, que aparece uma vez só. O <b>ID da conta</b> está no endereço dessa mesma página, depois de <code className="rounded bg-sand px-1.5 py-0.5 text-xs">organization=</code>. Cole os dois aqui e salve.</li>
              <li>Clique em <b>Testar conexão</b>, depois em <b>Configurar webhook</b>, e por último em <b>Ativar produção</b>.</li>
            </ol>
            <a className="mt-4 inline-block text-sage underline" href={b.docs} target="_blank" rel="noreferrer">Documentação da Bipa →</a>
          </section>
          <section className="card">
            <h2 className="font-medium">Antes de ativar, confira</h2>
            <ul className="mt-3 space-y-2 text-ink/80">
              <li>· A conta Bipa tem uma <b>chave Pix</b> cadastrada (sem ela não sai QR Code).</li>
              <li>· O CNPJ tem <b>mais de 6 meses</b> (regra do Banco Central para Pix Automático). Se não tiver, use “{LESSONS ? "Pix por ciclo" : "Pix comum"}”.</li>
              <li>· Faça uma compra real de teste: crie um produto mensal de R$ 1,00 em Produtos, pague com o seu CPF, cancele pelo link do e-mail e tire o produto do ar.</li>
            </ul>
          </section>
          <section className="card">
            <h2 className="font-medium">Segurança</h2>
            <p className="mt-2 text-ink/75">A chave é guardada criptografada (AES-256) e nunca volta inteira para o navegador. Uma chave de API só <b>pede</b> pagamentos: nenhuma chave da Bipa consegue aprovar saída de dinheiro sem um membro da empresa.</p>
          </section>
        </aside>
      </div>
    </>
  );
}

function Radio({ name, value, checked, title, desc }: { name: string; value: string; checked: boolean; title: string; desc: string }) {
  return (
    <label className="flex cursor-pointer gap-3 rounded-2xl p-3 ring-1 ring-ink/10 has-[:checked]:bg-mint/45 has-[:checked]:ring-sage/50">
      <input type="radio" name={name} value={value} defaultChecked={checked} className="mt-1" />
      <span><span className="block font-medium">{title}</span><span className="text-xs text-ink/70">{desc}</span></span>
    </label>
  );
}
