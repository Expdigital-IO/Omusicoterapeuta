# O Músico Terapeuta · Guilherme Camargo

Plataforma de assinaturas de aulas de musicoterapia com cobrança recorrente via **Pix Automático** pela **Bipa**.
Planos **mensal, trimestral e anual**, área do aluno com aulas, e painel administrativo.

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
npm test   # 23 testes: assinatura do webhook (vetor oficial da Bipa), regras de datas, ciclo completo da assinatura
```

## Documentação

- [docs/ARQUITETURA.md](docs/ARQUITETURA.md): visão geral, modelo de dados, estados da assinatura
- [docs/BIPA.md](docs/BIPA.md): como a cobrança funciona na Bipa e checklist para ligar em produção
- [docs/DEPLOY.md](docs/DEPLOY.md): VPS Hostinger, DNS no registro.br, HTTPS, backup
- [docs/ROADMAP.md](docs/ROADMAP.md): próximos passos sugeridos
