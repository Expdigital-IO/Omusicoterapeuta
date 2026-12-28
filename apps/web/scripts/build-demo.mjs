// Gera o link de teste: site estatico com dados ficticios em apps/web/out.
// Uso: NEXT_PUBLIC_BASE_PATH=/Omusicoterapeuta node scripts/build-demo.mjs
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync, renameSync } from "node:fs";

const fx = JSON.parse(readFileSync("src/lib/demo-fixtures.json", "utf8"));
const env = { ...process.env, NEXT_PUBLIC_DEMO: "1" };

// Arquivos de exemplo para os botoes de download (so existem no build de demonstracao)
mkdirSync("public/demo", { recursive: true });
writeFileSync("public/demo/pagamentos.csv", process.env.NEXT_PUBLIC_LESSONS === "1" ? fx["csv:payments"] : fx["csv:orders"]);
writeFileSync("public/demo/assinantes.csv", fx["csv:subscribers"]);
writeFileSync("public/demo/meus-dados.json", JSON.stringify({ aviso: "Exemplo da exportacao de dados (LGPD) na demonstracao." }, null, 2));

// O export estatico nao aceita o atalho /api do servidor; .next antigo atrapalha
rmSync(".next", { recursive: true, force: true });
try {
  execSync("npx next build", { stdio: "inherit", env });
} finally {
  rmSync("public/demo", { recursive: true, force: true });
}
writeFileSync("out/.nojekyll", "");
// GitHub Pages serve 404.html para rotas desconhecidas
if (existsSync("out/404/index.html") && !existsSync("out/404.html")) renameSync("out/404/index.html", "out/404.html");
console.log("Demo pronta em apps/web/out");
