# Deploy: VPS Hostinger + domínio no registro.br

## 1. VPS (Hostinger)
- Plano sugerido: **KVM 2** (2 vCPU, 8 GB RAM) com **Ubuntu 24.04**. O KVM 1 (4 GB) aguenta o início, mas o build do Next fica apertado.
- No painel, escolha o template "Ubuntu 24.04 with Docker" (ou instale: `curl -fsSL https://get.docker.com | sh`).
- Acesse por SSH com chave, desative login por senha, e libere só as portas 22, 80 e 443 no firewall da Hostinger.

## 2. DNS no registro.br
Em registro.br › seu domínio › **DNS** › "Editar zona" (usando os servidores DNS do próprio registro.br):

| Tipo | Nome | Valor |
|---|---|---|
| A | (vazio / @) | IP da VPS |
| A | www | IP da VPS |
| AAAA | (vazio) e www | IPv6 da VPS (opcional) |

A propagação costuma levar de minutos a poucas horas. Confira com `dig +short omusicoterapeuta.com.br`.

## 3. Subir
```bash
git clone https://github.com/Expdigital-IO/Omusicoterapeuta.git && cd Omusicoterapeuta/infra
cp .env.example .env && nano .env      # DOMAIN, senhas, ADMIN_*, RESEND_API_KEY (a Bipa se conecta pelo painel)
docker compose up -d --build
docker compose logs -f api worker
```
O Caddy emite o certificado HTTPS sozinho assim que o DNS apontar para a VPS.
Sem `RESEND_API_KEY` os e-mails não saem, e é por e-mail que o cliente recebe o link para cancelar o contrato mensal.
O serviço `migrate` aplica as migrações e cria planos/admin a cada deploy (idempotente).

### Valores dos atendimentos
O repositório é público, então o arquivo com os honorários fica fora dele. Copie-o para a VPS (ex.: `/root/honorarios.json`) e rode uma vez, dentro de `infra`:
```bash
docker compose run --rm -v /root/honorarios.json:/tmp/honorarios.json:ro api node dist/scripts/import-products.js /tmp/honorarios.json
```
Depois apague o arquivo da VPS. O que aparece no site continua sendo decidido em `/admin/produtos`.

## 4. Atualizar
```bash
git pull && cd infra && docker compose up -d --build
```

## 5. Backup
O serviço `backup` grava `infra/data/backups/omt-AAAA-MM-DD.sql.gz` todo dia e guarda 14 dias.
**Copie para fora da VPS** (ex.: habilite os backups semanais da Hostinger e/ou `rclone` para Google Drive/S3).

## 6. Monitoramento mínimo
- UptimeRobot (grátis) em `https://SEU_DOMINIO/health`.
- `/admin` mostra "Eventos pendentes": se ficar acima de 0 por muito tempo, olhe `docker compose logs worker`.
