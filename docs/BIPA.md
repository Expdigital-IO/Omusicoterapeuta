# Integração com a Bipa

Documentação oficial: https://docs.bipa.tech/business-api/overview (Business API v1, base `https://api.bipa.app/v1/business/{business_account_id}`).

## O que usamos

| Recurso | Endpoints | Permissão da chave |
|---|---|---|
| Pix Automático | `POST/GET /pix-recurrences`, `POST /pix-recurrences/{id}/cancel` | `receiving:manage`, `financial:read` |
| Cobrança Pix (plano B e recuperação) | `POST /pix-charges`, `/send`, `/cancel`, `GET` | `receiving:manage`, `financial:read` |
| Webhooks | `POST /webhook-endpoints`, `GET /webhook-events` | `webhooks:manage` |

Código: `apps/api/src/bipa/` (cliente HTTP com retry e idempotência, mock, verificação de assinatura).

## Pontos de atenção (lidos na doc em 19/12/2026)

- **Não existe sandbox na Business API.** Toda chave é `bipa_bk_prod_...`. Por isso o projeto tem `BIPA_MODE=mock`.
  Para testar de verdade: crie um plano de R$ 1,00 no admin e assine com seu próprio CPF.
- **CNPJ precisa ter 6+ meses** para usar Pix Automático (`pix_recurrence_company_too_new`). Confirme a data de abertura do CNPJ do Guilherme.
- **Conta precisa de chave Pix cadastrada** para gerar QR Code.
- `starts_on` ≥ hoje + 3 dias; o aluno tem até 3 dias antes de `starts_on` (máx. 30 dias) para autorizar.
- Existe limite mensal de **QR Codes não pagos** (`unpaid_qr_quota_reached`). Checkouts abandonados contam.
  Por isso o checkout reaproveita o QR pendente do mesmo aluno em vez de gerar outro a cada recarga.
- Só cartão? **Não há cartão de crédito** na Bipa. Tudo é Pix (e cripto). Ver ROADMAP.
- Webhook: HMAC-SHA256 de `t.corpo`, tolerância 5 min, responder 2xx em 10 s, até 8 tentativas em ~45 h.

## Checklist para ligar em produção

1. Bipa Business › Configurações › Desenvolvedores › Chaves: criar **chave com escopo** (`receiving:manage`,
   `financial:read`, `webhooks:manage`), restrita ao IP da VPS.
2. Anotar o `business_account_id`.
3. No `infra/.env`: `BIPA_MODE=live`, `BIPA_BUSINESS_API_KEY`, `BIPA_BUSINESS_ACCOUNT_ID`.
4. Com o site no ar em HTTPS:
   `docker compose exec api sh -c 'WEBHOOK_URL=https://SEU_DOMINIO/webhooks/bipa node dist/scripts/setup-webhook.js'`
5. Colar o `BIPA_WEBHOOK_SECRET` impresso no `.env` e `docker compose up -d`.
6. Enviar evento de teste (o script mostra o comando) e conferir em `/admin` › eventos.
7. Assinar um plano de R$ 1,00 com um CPF real de ponta a ponta. Depois desativar esse plano.
