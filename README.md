# O Músico Terapeuta · Guilherme Camargo

Plataforma de assinaturas de aulas de musicoterapia com cobrança recorrente via **Pix Automático** pela **Bipa**.
Planos **mensal, trimestral e anual**, área do aluno com aulas, e painel de controle.

**O que tem**
- Página de vendas em seção única (tema escuro) com seletor de plano e checkout Pix com QR que atualiza sozinho
- Área do aluno: aulas, assinatura, pagamentos, dados, senha, baixar/excluir dados (LGPD)
- Painel `/admin`: visão geral, **financeiro** (MRR, receita por mês, previsão, inadimplência, CSV), alunos,
  planos e preços, aulas, **integração Bipa** (chave, teste, webhook, produção/simulação) e eventos
- E-mails automáticos (boas-vindas, pagamento confirmado, renovação, falha, cancelamento, recuperar senha)
- Meta Pixel + GA4 com banner de consentimento, botão de WhatsApp, termos e privacidade

```
apps/api   Backend: Node 22 + Fastify 5 + Drizzle ORM + PostgreSQL, integração Bipa, webhooks e worker
apps/web   Frontend: Next.js 16 + React 19 + Tailwind 4 (site, planos, checkout Pix, área do aluno, admin)
infra/     Docker Compose de produção (Postgres, API, worker, site, Caddy com HTTPS automático, backup)
docs/      Arquitetura, integração Bipa e deploy na VPS Hostinger + DNS no registro.br
```

## Rodar localmente

```bash
npm install
docker compose -f infra/docker-compose.dev.yml up -d   # Postgres local
cp apps/api/.env.example apps/api/.env                 # BIPA_MODE=mock já vem ligado
npm run db:migrate -w apps/api && npm run db:seed -w apps/api
npm run dev:api                      # http://localhost:3333
npm run dev:worker -w apps/api       # outro terminal
npm run dev:web        # http://localhost:3000
```

Entre em `/entrar` com `ADMIN_EMAIL`/`ADMIN_PASSWORD` do `.env` para abrir `/admin`.
Com `BIPA_MODE=mock` nenhum dinheiro é movimentado: o admin tem botões para simular
"aluno autorizou", "renovação paga", "cobrança falhou".

## Testes

```bash
npm test   # 31 testes: webhook (vetor oficial da Bipa), datas, ciclo da assinatura, e-mails, senha, LGPD, financeiro, integração
```

## Documentação

- [docs/ARQUITETURA.md](docs/ARQUITETURA.md): visão geral, modelo de dados, estados da assinatura
- [docs/BIPA.md](docs/BIPA.md): como a cobrança funciona na Bipa e checklist para ligar em produção
- [docs/DEPLOY.md](docs/DEPLOY.md): VPS Hostinger, DNS no registro.br, HTTPS, backup
- [docs/ROADMAP.md](docs/ROADMAP.md): próximos passos sugeridos
