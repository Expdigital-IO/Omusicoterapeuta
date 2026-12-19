# Arquitetura

```
 Aluno (navegador)
      │  HTTPS
      ▼
 ┌──────────┐   /webhooks/*  ┌───────────┐  X-API-Key   ┌──────────────────────┐
 │  Caddy   │───────────────▶│    API    │─────────────▶│ Bipa Business API v1 │
 │ (TLS)    │   /*           │  Fastify  │◀─────────────│  Pix Automático,     │
 └────┬─────┘                └─────┬─────┘  webhooks    │  cobranças, eventos  │
      ▼                            │        assinados    └──────────────────────┘
 ┌──────────┐  /api/* (rewrite)    │                             ▲
 │   Web    │──────────────────────┘                             │ polling de eventos
 │ Next.js  │                      ▼                             │ + reconciliação
 └──────────┘                ┌───────────┐               ┌───────┴───┐
                             │ Postgres  │◀──────────────│  Worker   │
                             └───────────┘               └───────────┘
```

**Por que assim**
- **Um domínio só.** O navegador fala só com `omusicoterapeuta.com.br`; o Next repassa `/api` para a API.
  O cookie de sessão é first-party e `httpOnly`, sem CORS e sem token no `localStorage`.
- **Bipa é a fonte da verdade.** O webhook só diz *o que* mudou. A API sempre relê a recorrência/cobrança
  (`GET`) antes de mudar o status (é o que a doc da Bipa manda fazer; eventos podem chegar fora de ordem e repetidos).
- **Três redes de segurança para não perder pagamento:** webhook (tempo real) → worker lê
  `GET /webhook-events` a cada 5 min → reconciliação completa a cada 6 h.
- **Webhook rápido:** valida HMAC no corpo cru, grava o evento (id único = idempotência), responde 200 e processa depois.
- **Worker separado** da API: se a API reiniciar, cobranças continuam sendo processadas.

## Modelo de dados (`apps/api/src/db/schema.ts`)

| Tabela | Para quê |
|---|---|
| `users` | alunos e admins; CPF é obrigatório (o Pix Automático exige o CPF do devedor) |
| `plans` | mensal / trimestral / anual, preço em centavos, benefícios, destaque |
| `subscriptions` | 1 por contratação; preço congelado; `reference` e `bipa_recurrence_id`; `current_period_end` = até quando está pago |
| `payments` | cada cobrança: 1º Pix, cobranças automáticas da recorrência, ou cobranças Pix avulsas |
| `webhook_events` | todo evento da Bipa (auditoria + idempotência + fila de reprocessamento) |
| `lessons` | aulas (vídeo + texto), por módulo, com aula grátis de degustação |

## Estados da assinatura

| Status | Quando | Acesso às aulas |
|---|---|---|
| `PENDING` | QR gerado, aluno ainda não autorizou/pagou | não |
| `ACTIVE` | pago em dia | sim |
| `PAST_DUE` | banco recusou/falhou a cobrança, ou venceu sem pagar | sim, por `GRACE_DAYS` (padrão 5) |
| `CANCELED` | aluno, admin ou banco do aluno cancelou | até o fim do período pago |
| `EXPIRED` | QR expirou, foi recusado, ou ficou 30+ dias sem pagar | até o fim do período pago |

## Ciclo com Pix Automático (modo padrão)

1. Aluno escolhe o plano → API cria `POST /pix-recurrences` com `qr_code` + `immediate_amount`
   (1º ciclo pago na hora) e `starts_on` = hoje + 1 ciclo.
2. Aluno lê o QR no app do banco, **autoriza e paga** → `PIX_RECURRENCE_ACTIVE` → assinatura `ACTIVE`, acesso até `starts_on`.
3. A cada vencimento o banco do aluno paga sozinho → `PIX_RECURRENCE_CHARGE_SETTLED` → acesso +1 ciclo.
4. Falha → `PAST_DUE` (tolerância). Cancelamento (aqui ou no banco) → `CANCELED`.

## Modo alternativo `pix_cobranca`

Se a Bipa recusar o Pix Automático (ex.: CNPJ com menos de 6 meses, regra do Banco Central), troque
`BILLING_MODE=pix_cobranca`: cada ciclo vira uma cobrança Pix (QR) enviada por e-mail pela própria Bipa
5 dias antes do vencimento. Funciona, mas depende do aluno pagar todo ciclo (mais churn).
