import { randomUUID } from "node:crypto";
import { createBipaClient } from "../bipa/index.js";
import { loadEnv } from "../env.js";

/**
 * Cadastra o endpoint de webhook na Bipa e imprime o segredo (mostrado UMA vez).
 * Uso: WEBHOOK_URL=https://api.seudominio.com.br/webhooks/bipa npm run bipa:setup-webhook
 */
const env = loadEnv();
const url = process.env.WEBHOOK_URL;
if (!url) throw new Error("Defina WEBHOOK_URL=https://.../webhooks/bipa");
const bipa = createBipaClient(env);
const ep = await bipa.createWebhookEndpoint(url, randomUUID());
console.log("Webhook criado:", ep.webhook_endpoint_id);
console.log("\nCOLE NO .env (nao aparece de novo):\nBIPA_WEBHOOK_SECRET=" + ep.secret + "\n");
console.log("Depois de reiniciar a API com o segredo, teste com:");
console.log(`  WEBHOOK_ENDPOINT_ID=${ep.webhook_endpoint_id} npx tsx src/scripts/test-webhook.ts`);
