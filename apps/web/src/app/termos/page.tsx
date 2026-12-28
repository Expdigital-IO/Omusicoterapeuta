import { Legal } from "@/components/legal";
import { LESSONS } from "@/lib/features";
export const metadata = { title: "Termos de uso" };
export default function Terms() {
  return (
    <Legal title="Termos de uso" updated="28/12/2026">
      <p>Estes termos regem o uso do site O Músico Terapeuta, mantido por [RAZÃO SOCIAL], CNPJ [00.000.000/0000-00] (“nós”), {LESSONS ? "com conteúdo de Guilherme Camargo" : "e a contratação dos atendimentos de Guilherme Camargo"}.</p>
      <h2>1. O serviço</h2>
      {LESSONS ? <>
        <p>Oferecemos acesso a aulas gravadas e práticas guiadas de musicoterapia mediante assinatura. O conteúdo tem caráter educativo e de bem-estar e <b>não substitui</b> atendimento médico, psicológico ou terapêutico individual.</p>
        <p>Também vendemos atendimentos com Guilherme Camargo (musicoterapia, iniciação musical e supervisão), contratados à parte da assinatura.</p>
      </> : <>
        <p>Vendemos pelo site os atendimentos de Guilherme Camargo em musicoterapia, iniciação musical e supervisão. Coro terapêutico e consultoria são contratados direto com ele, por proposta.</p>
        <p>A musicoterapia soma ao acompanhamento médico e psicológico e <b>não substitui</b> consultas nem tratamentos em andamento.</p>
      </>}
      <h2>2. {LESSONS ? "Conta" : "Quem contrata"}</h2>
      <ul><li>Você deve ter 18 anos ou mais{LESSONS ? ", ou autorização do responsável legal" : ". Para o atendimento de crianças e adolescentes, quem contrata é o responsável legal"}.</li><li>Os dados informados devem ser verdadeiros. O CPF é exigido para o Pix Automático.</li>{LESSONS && <li>O acesso é pessoal e intransferível. Compartilhar login pode levar ao bloqueio da conta.</li>}</ul>
      <h2>3. {LESSONS ? "Planos e pagamento" : "Pagamento"}</h2>
      <ul>
        {LESSONS ? <>
          <li>Planos mensal, trimestral e anual, pagos via Pix por meio da instituição de pagamento Bipa.</li>
          <li>No Pix Automático, você paga o primeiro ciclo ao autorizar e os seguintes são debitados no vencimento, pelo valor autorizado no seu banco.</li>
          <li>O acesso é liberado após a confirmação do pagamento. Se uma renovação não for paga, o acesso continua por até 5 dias e depois é suspenso até a regularização.</li>
        </> : <li>O pagamento é feito por Pix, por meio da instituição de pagamento Bipa.</li>}
        <li>Mudanças de preço valem apenas para {LESSONS && "novas assinaturas e "}novos pedidos.</li>
        <li><b>Atendimento mensal:</b> renova automaticamente todo mês pelo Pix Automático, pelo mesmo valor, até você cancelar. O primeiro mês é pago na contratação, e a data da próxima cobrança aparece antes do pagamento. Um valor novo exige uma nova autorização sua. Se uma renovação não for paga, as sessões do novo mês dependem do acerto desse pagamento.</li>
        <li><b>Atendimento trimestral, semestral, avulso, anamnese e aula experimental:</b> um Pix único, sem renovação automática.</li>
        <li>O dia e o horário dos atendimentos são combinados pelo WhatsApp depois do pagamento.</li>
      </ul>
      <h2>4. Cancelamento e arrependimento</h2>
      <ul>
        <li>Você pode cancelar a qualquer momento, sem multa nem fidelidade: {LESSONS ? "a assinatura das aulas em “Minha conta”, o atendimento mensal pelo link enviado no e-mail da compra (ou em “Meu contrato mensal”, no rodapé do site), e os dois também no app do seu banco" : "o contrato mensal é cancelado pelo link enviado no e-mail da compra, em “Meu contrato mensal”, no rodapé do site, ou no app do seu banco"}.</li>
        <li>Cancele até as 22h do dia anterior ao vencimento. Depois disso, o banco ainda pode debitar a cobrança do dia seguinte. Se acontecer, fale com a gente.</li>
        <li>Após o cancelamento, nenhuma nova cobrança é criada, e {LESSONS && "o acesso às aulas ou "}as sessões do mês já pago continuam valendo.</li>
        <li>Direito de arrependimento (art. 49 do Código de Defesa do Consumidor): {LESSONS && "na primeira contratação da assinatura e "}em cada compra de atendimento pelo site, você pode desistir em até 7 dias e receber o valor integral de volta. Peça pelos nossos canais de atendimento.</li>
      </ul>
      <h2>5. Propriedade intelectual</h2>
      <p>Todo o conteúdo {LESSONS ? "(vídeos, textos, áudios, materiais)" : "do site (textos, fotos, marca)"} pertence a Guilherme Camargo e/ou [RAZÃO SOCIAL]. É proibido copiar{LESSONS && ", gravar, baixar, revender"} ou distribuir sem autorização.</p>
      <h2>6. Responsabilidades</h2>
      <p>{LESSONS ? "Pratique os exercícios dentro dos seus limites. Em caso de condição de saúde, consulte um profissional. Podemos suspender contas que violem estes termos." : "Conte ao Guilherme, na anamnese ou na primeira conversa, as condições de saúde que importam para o atendimento. Em uma emergência, procure um serviço de saúde."}</p>
      <h2>7. Contato e foro</h2>
      <p>Atendimento: [E-MAIL] · [WHATSAPP]. Fica eleito o foro do domicílio do consumidor.</p>
    </Legal>
  );
}
