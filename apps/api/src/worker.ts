import { eq } from "drizzle-orm";
import { createMailer, makeBilling } from "./app.js";
import { SwitchableBipaClient } from "./bipa/switchable.js";
import { createDb } from "./db/client.js";
import { kv } from "./db/schema.js";
import { loadEnv } from "./env.js";
import { Notifier } from "./services/notifier.js";
import { OrderService } from "./services/orders.js";
import { RuntimeConfig } from "./services/runtime-config.js";

/**
 * Worker de cobranca. Roda separado da API:
 *  - a cada 30s: processa eventos pendentes e atualiza checkouts aguardando QR/pagamento
 *  - a cada 1min: recarrega as credenciais da Bipa salvas no painel
 *  - a cada 5min: le /webhook-events da Bipa (rede de seguranca se um webhook se perder)
 *  - a cada 6h: reconciliacao completa + ciclo de cobrancas do modo pix_cobranca
 */
const env = loadEnv();
const { db, close } = createDb(env.DATABASE_URL);
const config = await new RuntimeConfig(db, env).load();
const bipa = new SwitchableBipaClient();
bipa.configure(config.bipa());
const notifier = new Notifier(db, createMailer(env), env.APP_URL);
const orders = new OrderService(db, bipa, notifier);
const billing = makeBilling({ db, bipa, env, config, notifier, orders });
const log = (msg: string, extra: unknown = "") => console.log(new Date().toISOString(), msg, extra);

async function pollBipaEvents() {
  if (bipa.mode !== "live") return;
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
  every(60_000, "config", async () => {
    const before = bipa.mode;
    bipa.configure((await config.load()).bipa());
    if (before !== bipa.mode) log(`Bipa agora em modo ${bipa.mode}`);
  }),
  every(30_000, "eventos", async () => { 
    await billing.processPendingEvents();
    if (bipa.mode === "live") { await billing.refreshPendingCheckouts(); await orders.refreshPending(); }
  }),
  every(5 * 60_000, "polling bipa", pollBipaEvents),
  every(6 * 3600_000, "reconciliacao", async () => { if (bipa.mode === "live") await billing.reconcileAll(); }),
];
log(`worker iniciado (bipa=${bipa.mode}, cobranca=${config.bipa().billingMode})`);

const shutdown = async () => { timers.forEach(clearInterval); await close(); process.exit(0); };
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
