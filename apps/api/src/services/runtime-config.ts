import { eq, inArray } from "drizzle-orm";
import type { DB } from "../db/client.js";
import { settings } from "../db/schema.js";
import type { Env } from "../env.js";
import { SecretBox } from "../lib/crypto.js";

export const BIPA_KEYS = {
  mode: "bipa.mode",
  apiKey: "bipa.api_key",
  accountId: "bipa.account_id",
  webhookSecret: "bipa.webhook_secret",
  webhookEndpointId: "bipa.webhook_endpoint_id",
  billingMode: "billing.mode",
  lastTest: "bipa.last_test",
} as const;
const SECRET_KEYS = new Set<string>([BIPA_KEYS.apiKey, BIPA_KEYS.webhookSecret]);

export type BipaRuntime = {
  mode: "mock" | "live";
  apiKey: string;
  accountId: string;
  baseUrl: string;
  webhookSecret: string;
  webhookEndpointId: string;
  billingMode: "pix_automatico" | "pix_cobranca";
  source: { apiKey: "admin" | "env" | "none"; webhookSecret: "admin" | "env" | "none" };
};

/**
 * Configuracao efetiva = o que o admin salvou no painel (tabela settings) ou, se vazio, o .env.
 * Assim a Bipa pode ser conectada pela tela de Integracoes sem mexer no servidor.
 */
export class RuntimeConfig {
  private cache = new Map<string, string>();
  private box: SecretBox;
  constructor(private db: DB, private env: Env) {
    this.box = new SecretBox(env.SETTINGS_ENCRYPTION_KEY || env.JWT_SECRET);
  }

  async load() {
    const rows = await this.db.select().from(settings);
    this.cache.clear();
    for (const r of rows) {
      try { this.cache.set(r.key, r.encrypted ? this.box.open(r.value) : r.value); } catch { /* chave trocada: ignora */ }
    }
    return this;
  }

  get(key: string) { return this.cache.get(key) ?? ""; }

  async set(values: Record<string, string | null>, userId?: string) {
    for (const [key, value] of Object.entries(values)) {
      if (value === null || value === "") { await this.db.delete(settings).where(eq(settings.key, key)); continue; }
      const encrypted = SECRET_KEYS.has(key);
      const stored = encrypted ? this.box.seal(value) : value;
      await this.db.insert(settings).values({ key, value: stored, encrypted, updatedBy: userId })
        .onConflictDoUpdate({ target: settings.key, set: { value: stored, encrypted, updatedBy: userId ?? null } });
    }
    await this.load();
  }

  async clear(keys: string[]) {
    await this.db.delete(settings).where(inArray(settings.key, keys));
    await this.load();
  }

  bipa(): BipaRuntime {
    const e = this.env;
    const apiKey = this.get(BIPA_KEYS.apiKey) || e.BIPA_BUSINESS_API_KEY;
    const webhookSecret = this.get(BIPA_KEYS.webhookSecret) || e.BIPA_WEBHOOK_SECRET;
    return {
      mode: (this.get(BIPA_KEYS.mode) || e.BIPA_MODE) as "mock" | "live",
      apiKey,
      accountId: this.get(BIPA_KEYS.accountId) || e.BIPA_BUSINESS_ACCOUNT_ID,
      baseUrl: e.BIPA_API_BASE_URL,
      webhookSecret,
      webhookEndpointId: this.get(BIPA_KEYS.webhookEndpointId),
      billingMode: (this.get(BIPA_KEYS.billingMode) || e.BILLING_MODE) as "pix_automatico" | "pix_cobranca",
      source: {
        apiKey: this.get(BIPA_KEYS.apiKey) ? "admin" : e.BIPA_BUSINESS_API_KEY ? "env" : "none",
        webhookSecret: this.get(BIPA_KEYS.webhookSecret) ? "admin" : e.BIPA_WEBHOOK_SECRET ? "env" : "none",
      },
    };
  }
}
