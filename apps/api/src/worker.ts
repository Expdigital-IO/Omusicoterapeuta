import { createBipaClient } from "./bipa/index.js";
import { createDb } from "./db/client.js";
import { kv } from "./db/schema.js";
import { loadEnv } from "./env.js";
import { BillingService } from "./services/billing.js";
import { eq } from "drizzle-orm";

/**
 * Worker de cobranca. Roda separado da API:
 *  - a cada 30s: processa eventos pendentes e atualiza checkouts aguardando QR/pagamento
 *  - a cada 5min: le /webhook-events da Bipa (rede de seguranca se um webhook se perder)
 *  - a cada 6h: reconciliacao completa + ciclo de cobrancas do modo pix_cobranca
 * Em BIPA_MODE=mock nao ha Bipa externa para ler; o worker so processa pendencias locais.
 */
const env = loadEnv();
const { db, close } = createDb(env.DATABASE_URL);
const bipa = createBipaClient(env);
const billing = new BillingService(db, bipa, env);
const log = (msg: string, extra: unknown = "") => console.log(new Date().toISOString(), msg, extra);

async function pollBipaEvents() {
  if (env.BIPA_MODE !== "live") return;
  const [row] = await db.select().from(kv).where(eq(kv.key, "bipa_events_cursor"));
  // rele os ultimos 5 minutos (a lista da Bipa pode atrasar alguns segundos)
  const last = row ? new Date(row.value) : new Date(Date.now() - 864e5);
  const after = new Date(last.getTime() - 5 * 60_000).toISOString();
  const started = new Date();
  let cursor: string | undefined;
  let added = 0;
  do {
    const page = await bipa.listEvents(after, cursor);
    for (const e of page.events) if (await billing.recordEvent(e, "poll")) added++;
    cursor = page.next_cursor ?? undefined;
  } while (cursor);
  await db.insert(kv).values({ key: "bipa_events_cursor", value: started.toISOString() })
    .onConflictDoUpdate({ target: kv.key, set: { value: started.toISOString(), updatedAt: new Date() } });
  if (added) log("eventos recuperados por polling", added);
}

function every(ms: number, name: string, fn: () => Promise<unknown>) {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try { await fn(); } catch (err) { log(`erro em ${name}`, String(err)); } finally { running = false; }
  };
  void tick();
  return setInterval(tick, ms);
}

const timers = [
  every(30_000, "eventos", async () => { await billing.processPendingEvents(); await billing.refreshPendingCheckouts(); }),
  every(5 * 60_000, "polling bipa", pollBipaEvents),
  every(6 * 3600_000, "reconciliacao", () => billing.reconcileAll()),
];
log(`worker iniciado (bipa=${env.BIPA_MODE}, cobranca=${env.BILLING_MODE})`);

const shutdown = async () => { timers.forEach(clearInterval); await close(); process.exit(0); };
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
