import { randomUUID } from "node:crypto";
import {
  BipaApiError, type BipaClient, type BipaEvent, type CreatePixChargeInput, type CreatePixRecurrenceInput,
  type PixCharge, type PixRecurrence, type PixRecurrenceCharge,
} from "./types.js";

type Opts = { baseUrl: string; apiKey: string; accountId: string; timeoutMs?: number; fetchImpl?: typeof fetch };

/** Cliente HTTP da Bipa Business API. Retenta 429/503/erros de rede em escritas com idempotency_key. */
export class HttpBipaClient implements BipaClient {
  private readonly root: string;
  constructor(private readonly opts: Opts) {
    this.root = `${opts.baseUrl.replace(/\/$/, "")}/${encodeURIComponent(opts.accountId)}`;
  }

  private async request<T>(method: "GET" | "POST", path: string, body?: unknown, attempt = 1): Promise<T> {
    const f = this.opts.fetchImpl ?? fetch;
    let res: Response;
    try {
      res = await f(`${this.root}${path}`, {
        method,
        headers: {
          "X-API-Key": this.opts.apiKey,
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(this.opts.timeoutMs ?? 35_000),
      });
    } catch (err) {
      if (attempt < 3) {
        await sleep(500 * 2 ** attempt);
        return this.request<T>(method, path, body, attempt + 1);
      }
      throw err;
    }
    if (res.ok) return (await res.json()) as T;

    const payload = (await res.json().catch(() => ({}))) as { error?: { code?: string; message?: string; param?: string }; code?: string; message?: string; param?: string };
    const e = payload.error ?? payload;
    if ((res.status === 429 || res.status === 503) && attempt < 3) {
      const retryAfter = Number(res.headers.get("retry-after")) || 2 ** attempt;
      await sleep(Math.min(retryAfter, 10) * 1000);
      return this.request<T>(method, path, body, attempt + 1);
    }
    throw new BipaApiError(res.status, e.code ?? "unknown", e.message ?? res.statusText, e.param);
  }

  async createPixRecurrence(input: CreatePixRecurrenceInput) {
    const r = await this.request<{ pix_recurrence: PixRecurrence }>("POST", "/pix-recurrences", input);
    return r.pix_recurrence;
  }
  getPixRecurrence(id: string) {
    return this.request<{ pix_recurrence: PixRecurrence; charges: PixRecurrenceCharge[] }>(
      "GET", `/pix-recurrences/${encodeURIComponent(id)}`,
    );
  }
  async cancelPixRecurrence(id: string) {
    const r = await this.request<{ pix_recurrence: PixRecurrence }>("POST", `/pix-recurrences/${encodeURIComponent(id)}/cancel`);
    return r.pix_recurrence;
  }
  async createPixCharge(input: CreatePixChargeInput) {
    const r = await this.request<{ pix_charge: PixCharge }>("POST", "/pix-charges", input);
    return r.pix_charge;
  }
  getPixCharge(id: string) {
    return this.request<PixCharge>("GET", `/pix-charges/${encodeURIComponent(id)}`);
  }
  async sendPixCharge(id: string, to: { email?: string; sms_phone?: string }, idempotencyKey: string) {
    await this.request("POST", `/pix-charges/${encodeURIComponent(id)}/send`, { idempotency_key: idempotencyKey, ...to });
  }
  async cancelPixCharge(id: string) {
    const r = await this.request<{ pix_charge: PixCharge }>("POST", `/pix-charges/${encodeURIComponent(id)}/cancel`);
    return r.pix_charge;
  }
  async listEvents(createdAfter: string, cursor?: string) {
    const q = new URLSearchParams({ created_after: createdAfter, page_size: "100" });
    if (cursor) q.set("cursor", cursor);
    const r = await this.request<{ events?: BipaEvent[]; webhook_events?: BipaEvent[]; data?: BipaEvent[]; next_cursor?: string | null }>(
      "GET", `/webhook-events?${q}`,
    );
    return { events: r.events ?? r.webhook_events ?? r.data ?? [], next_cursor: r.next_cursor ?? null };
  }
  /** Teste de conexao: le 1 recorrencia (exige financial:read). */
  async ping() {
    await this.request("GET", "/pix-recurrences?page_size=1");
    return { ok: true, mode: "live" as const };
  }
  async createWebhookEndpoint(url: string, idempotencyKey: string) {
    const r = await this.request<{ webhook_endpoint: { webhook_endpoint_id: string }; secret: string }>(
      "POST", "/webhook-endpoints", { idempotency_key: idempotencyKey, url },
    );
    return { webhook_endpoint_id: r.webhook_endpoint.webhook_endpoint_id, secret: r.secret };
  }
  async sendTestEvent(webhookEndpointId: string, idempotencyKey: string) {
    return this.request<{ event_id: string }>(
      "POST", `/webhook-endpoints/${encodeURIComponent(webhookEndpointId)}/test-events`, { idempotency_key: idempotencyKey },
    );
  }
}

export const newIdempotencyKey = () => randomUUID();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
