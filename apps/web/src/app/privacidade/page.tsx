import { Legal } from "@/components/legal";
import { LESSONS } from "@/lib/features";
export const metadata = { title: "Política de privacidade" };
export default function Privacy() {
  return (
    <Legal title="Política de privacidade" updated="28/12/2026">
      <p>Esta política explica como [RAZÃO SOCIAL] (controladora), CNPJ [00.000.000/0000-00], trata seus dados pessoais conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018).</p>
      <h2>Dados que coletamos</h2>
      <ul>
        {LESSONS && <li><b>Cadastro:</b> nome, e-mail, CPF, WhatsApp e senha (guardada com criptografia irreversível).</li>}
        <li><b>Pagamento:</b> {LESSONS ? "plano" : "atendimento"}, valores, datas e identificadores das transações Pix. Não recebemos dados da sua conta bancária além do que a Bipa informa.</li>
        <li><b>Compra de atendimento:</b> nome, WhatsApp, e-mail, atendimento escolhido e recado. No contrato mensal, também o CPF de quem paga: ele vai direto para a Bipa e não fica guardado no nosso sistema.</li>
        <li><b>Mensagem ao Guilherme:</b> nome, WhatsApp, serviço de interesse e mensagem.</li>
        <li><b>Uso:</b> registros de acesso e, se você aceitar, cookies de análise e anúncios (Google Analytics e Meta). Se você ligar ou desligar o som do site, essa escolha fica salva só no seu navegador.</li>
      </ul>
      <h2>Para que usamos</h2>
      <ul>
        <li>Executar o contrato: {LESSONS ? "criar sua conta, cobrar a assinatura ou o atendimento, liberar o acesso" : "cobrar o atendimento"} e combinar os horários (base legal: execução de contrato).</li>
        <li>Responder à sua mensagem (consentimento). Você pode pedir para apagarmos esse contato quando quiser.</li>
        <li>Emitir comprovantes e cumprir obrigações fiscais (obrigação legal).</li>
        <li>Enviar avisos sobre {LESSONS && "a assinatura e "}o atendimento{LESSONS ? " mensal (execução de contrato) e novidades, só se você aceitar (consentimento)" : " e a renovação do contrato mensal (execução de contrato)"}.</li>
        <li>Melhorar o site e medir anúncios (legítimo interesse ou consentimento, conforme o caso).</li>
      </ul>
      <h2>Com quem compartilhamos</h2>
      <ul>
        <li><b>Bipa</b> (instituição de pagamento): nome e, {LESSONS && "na assinatura e "}no atendimento mensal, CPF, para gerar o Pix e a autorização do Pix Automático.</li>
        <li><b>Provedor de e-mail</b> (ex.: Resend): seu e-mail, para os avisos.</li>
        <li><b>Hospedagem</b> (Hostinger){LESSONS ? " e plataforma de vídeo, como operadores" : ", como operadora"}.</li>
        <li>Google e Meta, apenas dados de navegação, se você permitir.</li>
      </ul>
      <h2>Seus direitos</h2>
      <p>Você pode, a qualquer momento: {LESSONS ? "acessar e baixar seus dados (em Minha conta › Baixar meus dados), corrigir, revogar consentimentos e pedir a exclusão (Minha conta › Excluir conta)" : "acessar seus dados, corrigir, revogar consentimentos e pedir a exclusão. Escreva para o contato no fim desta página"}. Registros de pagamento são mantidos pelo prazo exigido em lei, sem identificação pessoal.</p>
      <h2>Segurança e retenção</h2>
      <p>Usamos HTTPS, senhas com hash, chaves criptografadas e backups. Guardamos os dados enquanto {LESSONS ? "a conta existir" : "durar o atendimento"} e pelos prazos legais depois disso.</p>
      <h2>Encarregado (DPO)</h2>
      <p>[NOME] · [E-MAIL]</p>
    </Legal>
  );
}
