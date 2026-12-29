# O Músico Terapeuta · Guilherme Camargo

Site e painel do Guilherme Camargo: venda de **atendimentos** (musicoterapia, iniciação musical e supervisão) por Pix pela **Bipa**, com o contrato mensal renovando sozinho pelo **Pix Automático**.
Coro terapêutico e consultoria vão para “Falar com o Guilherme”.

> **Aulas online por assinatura: desligadas desde 28/12/2026.** Planos, aula grátis, área do aluno e as telas do painel ligadas a isso
> continuam no código, com os dados no banco. Para religar: `LESSONS=1` no `infra/.env` e novo deploy (em desenvolvimento, `LESSONS=1` na API e
> `NEXT_PUBLIC_LESSONS=1` no site). O serviço “Musicoterapia orientada a ABA” também saiu de vista: `hidden` em `apps/web/src/lib/services.ts`.

**O que tem**
- Página de vendas em seção única (tema escuro) com seletor de plano e checkout Pix com QR que atualiza sozinho
- Página `/atendimentos` no mesmo desenho do seletor de planos: escolha do serviço, compra por Pix em `/comprar/<produto>` (sem criar conta)
  e conversa com o Guilherme para o que não tem preço no site (coro para empresas, consultoria)
- Área do aluno (só com as aulas ligadas): aulas, assinatura, pagamentos, dados, senha, baixar/excluir dados (LGPD)
- Painel `/admin`: visão geral, **financeiro** (MRR, receita por mês, previsão, inadimplência, CSV), alunos,
  **pedidos** (atendimentos pagos, para agendar), **contatos**, **produtos** (atendimentos, à venda ou não no site), planos das aulas, aulas, **integração Bipa** (chave, teste, webhook, produção/simulação) e eventos
- E-mails automáticos (boas-vindas, pagamento confirmado, renovação, falha, cancelamento, recuperar senha)
- Meta Pixel + GA4 com banner de consentimento, botão de WhatsApp, termos e privacidade
- Som ambiente nas páginas públicas (`apps/web/src/lib/ambient.ts`): música original gerada por `apps/web/scripts/som-ambiente.py`; volume, pulso e entrada são constantes no topo do arquivo. Não toca no painel nem na conta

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
mensal, trimestral, semestral) e cada modalidade tem o seu botão "À venda no site". Ligado, o preço aparece e a
pessoa paga por Pix na hora: uma cobrança só, sem renovação, com o valor sempre lido do banco. Desligado, o site mostra
"Fale com o Guilherme" e a API pública não devolve o valor nem aceita a compra.
Todo contrato conta 4 sessões por mês (4, 12 e 24). O painel calcula o valor por sessão e avisa quando o contrato sai
mais caro que a sessão avulsa.

O seed cadastra os 8 produtos com os preços que são públicos. **Os valores do coro para empresas e da consultoria nunca
entram neste repositório**:
preencha em `/admin/produtos` ou importe de um arquivo que fica fora dele:

```bash
npm run products:import -w apps/api -- /caminho/honorarios.json   # {"slug-do-produto": {"MONTHLY": 123.45}}
```

## Testes

```bash
npm test   # 64 testes: webhook (vetor oficial da Bipa), datas, ciclo da assinatura, renovação dos atendimentos, e-mails, senha, LGPD, financeiro, integração, produtos, compra de atendimento, contatos
```

## Documentação

- [docs/ARQUITETURA.md](docs/ARQUITETURA.md): visão geral, modelo de dados, estados da assinatura
- [docs/BIPA.md](docs/BIPA.md): como a cobrança funciona na Bipa e checklist para ligar em produção
- [docs/DEPLOY.md](docs/DEPLOY.md): VPS Hostinger, DNS no registro.br, HTTPS, backup
- [docs/ROADMAP.md](docs/ROADMAP.md): próximos passos sugeridos
