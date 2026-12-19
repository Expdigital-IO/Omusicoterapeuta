import { buildApp } from "./app.js";
import { createBipaClient, MockBipaClient } from "./bipa/index.js";
import { createDb } from "./db/client.js";
import { loadEnv } from "./env.js";

const env = loadEnv();
const { db, close } = createDb(env.DATABASE_URL);
const bipa = createBipaClient(env);
const app = await buildApp({ env, db, bipa });

if (bipa instanceof MockBipaClient) {
  // em modo mock, eventos simulados entram pelo mesmo caminho de um webhook real
  bipa.onEvent = async (e) => {
    if (await app.deps.billing.recordEvent(e, "webhook")) await app.deps.billing.processEvent(e.id);
  };
  app.log.warn("BIPA_MODE=mock: nenhum pagamento real sera criado");
}

const shutdown = async () => { await app.close(); await close(); process.exit(0); };
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

await app.listen({ port: env.PORT, host: "0.0.0.0" });
