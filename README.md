# O Músico Terapeuta · Guilherme Camargo

Plataforma de assinaturas de aulas de musicoterapia com cobrança recorrente via **Pix Automático** pela **Bipa**.
Planos **mensal, trimestral e anual**, área do aluno com aulas, catálogo de **atendimentos** e painel de controle.

**O que tem**
- Página de vendas em seção única (tema escuro) com seletor de plano e checkout Pix com QR que atualiza sozinho
- Página `/atendimentos`: serviços do Guilherme, formatos de contratação e pedido de atendimento pelo site
- Área do aluno: aulas, assinatura, pagamentos, dados, senha, baixar/excluir dados (LGPD)
- Painel `/admin`: visão geral, **financeiro** (MRR, receita por mês, previsão, inadimplência, CSV), alunos,
  **contatos** (pedidos de atendimento), **produtos** (atendimentos, com preço visível ou não no site), planos das aulas, aulas, **integração Bipa** (chave, teste, webhook, produção/simulação) e eventos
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

## Produtos (atendimentos)

São separados dos planos de assinatura das aulas. Cada produto tem modalidades (anamnese, experimental, avulsa,
mensal, trimestral, semestral) e cada modalidade tem o seu botão "Preço no site". Com o botão desligado, o site mostra
"Solicitar proposta" e a API pública não devolve o valor.
Todo contrato conta 4 sessões por mês (4, 12 e 24). O painel calcula o valor por sessão e avisa quando o contrato sai
mais caro que a sessão avulsa.

O seed cadastra os 8 produtos só com os preços que são públicos. **Os demais valores nunca entram neste repositório**:
preencha em `/admin/produtos` ou importe de um arquivo que fica fora dele:

```bash
npm run products:import -w apps/api -- /caminho/honorarios.json   # {"slug-do-produto": {"MONTHLY": 123.45}}
```

## Testes

```bash
npm test   # 42 testes: webhook (vetor oficial da Bipa), datas, ciclo da assinatura, e-mails, senha, LGPD, financeiro, integração, produtos, contatos
```

## Documentação

- [docs/ARQUITETURA.md](docs/ARQUITETURA.md): visão geral, modelo de dados, estados da assinatura
- [docs/BIPA.md](docs/BIPA.md): como a cobrança funciona na Bipa e checklist para ligar em produção
- [docs/DEPLOY.md](docs/DEPLOY.md): VPS Hostinger, DNS no registro.br, HTTPS, backup
- [docs/ROADMAP.md](docs/ROADMAP.md): próximos passos sugeridos
