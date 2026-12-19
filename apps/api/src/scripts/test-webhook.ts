import { randomUUID } from "node:crypto";
import { createBipaClient } from "../bipa/index.js";
import { loadEnv } from "../env.js";

const env = loadEnv();
const id = process.env.WEBHOOK_ENDPOINT_ID;
if (!id) throw new Error("Defina WEBHOOK_ENDPOINT_ID");
const r = await createBipaClient(env).sendTestEvent(id, randomUUID());
console.log("Evento WEBHOOK_TEST enviado:", r.event_id, "- confira em /admin (Eventos Bipa)");
