import { HttpBipaClient } from "./http-client.js";
import { MockBipaClient } from "./mock-client.js";
import type { BipaClient } from "./types.js";
import type { BipaRuntime } from "../services/runtime-config.js";

/**
 * Cliente da Bipa que pode trocar entre simulacao e conta real sem reiniciar
 * (quando o admin salva novas credenciais na tela de Integracoes).
 */
export class SwitchableBipaClient implements BipaClient {
  readonly mock = new MockBipaClient();
  private inner: BipaClient = this.mock;
  mode: "mock" | "live" = "mock";

  configure(rt: Pick<BipaRuntime, "mode" | "apiKey" | "accountId" | "baseUrl">) {
    if (rt.mode === "live" && rt.apiKey && rt.accountId) {
      this.inner = new HttpBipaClient({ baseUrl: rt.baseUrl, apiKey: rt.apiKey, accountId: rt.accountId });
      this.mode = "live";
    } else {
      this.inner = this.mock;
      this.mode = "mock";
    }
  }

  createPixRecurrence: BipaClient["createPixRecurrence"] = (i) => this.inner.createPixRecurrence(i);
  getPixRecurrence: BipaClient["getPixRecurrence"] = (id) => this.inner.getPixRecurrence(id);
  cancelPixRecurrence: BipaClient["cancelPixRecurrence"] = (id) => this.inner.cancelPixRecurrence(id);
  createPixCharge: BipaClient["createPixCharge"] = (i) => this.inner.createPixCharge(i);
  getPixCharge: BipaClient["getPixCharge"] = (id) => this.inner.getPixCharge(id);
  sendPixCharge: BipaClient["sendPixCharge"] = (id, to, k) => this.inner.sendPixCharge(id, to, k);
  cancelPixCharge: BipaClient["cancelPixCharge"] = (id) => this.inner.cancelPixCharge(id);
  listEvents: BipaClient["listEvents"] = (a, c) => this.inner.listEvents(a, c);
  createWebhookEndpoint: BipaClient["createWebhookEndpoint"] = (u, k) => this.inner.createWebhookEndpoint(u, k);
  sendTestEvent: BipaClient["sendTestEvent"] = (id, k) => this.inner.sendTestEvent(id, k);
  ping = () => (this.inner instanceof HttpBipaClient ? this.inner.ping() : Promise.resolve({ ok: true, mode: "mock" as const }));
}
