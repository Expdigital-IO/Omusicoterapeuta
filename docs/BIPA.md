# Integração com a Bipa

Documentação oficial: https://docs.bipa.tech/business-api/overview (Business API v1, base `https://api.bipa.app/v1/business/{business_account_id}`).

## O que usamos

| Recurso | Endpoints | Permissão da chave |
|---|---|---|
| Pix Automático | `POST/GET /pix-recurrences`, `POST /pix-recurrences/{id}/cancel` | `receiving:manage`, `financial:read` |
| Cobrança Pix (plano B e recuperação) | `POST /pix-charges`, `/send`, `/cancel`, `GET` | `receiving:manage`, `financial:read` |
| Webhooks | `POST /webhook-endpoints`, `GET /webhook-events` | `webhooks:manage` |

Código: `apps/api/src/bipa/` (cliente HTTP com retry e idempotência, mock, verificação de assinatura).

## O que renova e o que não renova

| Venda | Cobrança |
|---|---|
| Aulas (mensal, trimestral, anual), hoje desligadas | Pix Automático, um débito por ciclo |
| Atendimento **mensal** | Pix Automático, um débito por mês, sem o cliente criar conta |
| Atendimento trimestral, semestral, avulso, anamnese, experimental | Pix único |

- O cliente do atendimento mensal vê as cobranças e cancela em `/contrato`, pelo link que vai em todo e-mail.
  Perdeu o e-mail? A própria página manda outro. O Guilherme também cancela ou copia o link em `/admin/pedidos`.
- O link é assinado com `JWT_SECRET`. Trocar esse segredo invalida os links antigos (a página manda um novo).
- Renovação recusada pelo banco: a Bipa não tenta de novo. O cliente e o Guilherme recebem e-mail, e o pedido fica
  marcado como "Renovação não paga". O mês seguinte é cobrado normalmente.
- Em "Pix comum" (`BILLING_MODE=pix_cobranca`) o atendimento mensal vira um Pix único e o site deixa de falar em renovação.

## Pontos de atenção (lidos na doc em 19/12/2026 e relidos em 28/12/2026)

- **`idempotency_key` tem de ser UUIDv7**, senão a Bipa responde 400. Toda chave sai de `apps/api/src/lib/uuid.ts`
  (`uuidv7()` ou `stableUuidv7()` para repetir a mesma operação sem duplicar). O mock recusa outro formato.
- O QR do Pix Automático vale 24 h no nosso checkout. Depois é cancelado na Bipa, para ninguém pagar com a data de início vencida.
- O cancelamento vale para a próxima cobrança se for feito até as 22h do dia anterior a ela.
- O CPF ou CNPJ informado tem de ser o do titular da conta que paga.

- **Não existe sandbox na Business API.** Toda chave é `bipa_bk_prod_...`. Por isso o projeto tem `BIPA_MODE=mock`.
  Para testar de verdade: crie um produto mensal de R$ 1,00 em /admin/produtos e compre com o seu CPF.
- **CNPJ precisa ter 6+ meses** para usar Pix Automático (`pix_recurrence_company_too_new`). Confirme a data de abertura do CNPJ do Guilherme.
- **Conta precisa de chave Pix cadastrada** para gerar QR Code.
- `starts_on` ≥ hoje + 3 dias; o aluno tem até 3 dias antes de `starts_on` (máx. 30 dias) para autorizar.
- Existe limite mensal de **QR Codes não pagos** (`unpaid_qr_quota_reached`). Checkouts abandonados contam.
  Por isso o checkout reaproveita o QR pendente do mesmo aluno em vez de gerar outro a cada recarga.
- Só cartão? **Não há cartão de crédito** na Bipa. Tudo é Pix (e cripto). Ver ROADMAP.
- Webhook: HMAC-SHA256 de `t.corpo`, tolerância 5 min, responder 2xx em 10 s, até 8 tentativas em ~45 h.

## Checklist para ligar em produção (pelo painel, sem mexer no servidor)

1. Bipa Business › Configurações › Desenvolvedores › Chaves: criar **chave com escopo** (`receiving:manage`,
   `financial:read`, `webhooks:manage`), restrita ao IP da VPS. Pede passkey, vale de 1 a 730 dias e aparece uma vez só.
   Anotar a data de validade: chave vencida para as vendas. O `business_account_id` é o valor de `organization=` no endereço dessa página.
2. Site no ar com HTTPS. Entrar como admin em **/admin/integracoes**.
3. Colar o ID da conta e a chave → **Salvar** → **Testar conexão**.
   A chave é criptografada (AES-256-GCM, chave `SETTINGS_ENCRYPTION_KEY`) e nunca volta inteira ao navegador.
4. **Configurar webhook automaticamente**: cria o endpoint `https://DOMINIO/webhooks/bipa` na Bipa, guarda o segredo
   e manda um evento de teste (aparece em /admin/eventos).
5. Escolher **Pix Automático** (ou **Pix comum** se o CNPJ tiver menos de 6 meses).
6. **Ativar produção**. API e worker passam a usar a conta real sem reiniciar (o worker relê a cada 1 min).
7. Criar um produto mensal de R$ 1,00 em /admin/produtos, clicar em **Ver no site**, contratar com um CPF real
   e autorizar o Pix Automático no app do banco. Conferir em /admin/pedidos, cancelar pelo link do e-mail e apagar o produto.

Alternativa por linha de comando: as mesmas credenciais podem vir do `.env` (`BIPA_*`). O que for salvo no painel tem prioridade.
