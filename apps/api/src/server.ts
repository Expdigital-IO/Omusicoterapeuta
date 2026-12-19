import { buildApp } from "./app.js";
import { SwitchableBipaClient } from "./bipa/switchable.js";
import { createDb } from "./db/client.js";
import { loadEnv } from "./env.js";

const env = loadEnv();
const { db, close } = createDb(env.DATABASE_URL);
const bipa = new SwitchableBipaClient();
const app = await buildApp({ env, db, bipa });

// no modo simulacao, eventos simulados entram pelo mesmo caminho de um webhook real
bipa.mock.onEvent = async (e) => {
  if (await app.deps.billing.recordEvent(e, "webhook")) await app.deps.billing.processEvent(e.id);
};
if (bipa.mode === "mock") app.log.warn("Bipa em modo SIMULACAO: nenhum pagamento real sera criado");

const shutdown = async () => { await app.close(); await close(); process.exit(0); };
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

await app.listen({ port: env.PORT, host: "0.0.0.0" });
