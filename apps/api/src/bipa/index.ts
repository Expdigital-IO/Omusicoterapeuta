import type { Env } from "../env.js";
import { HttpBipaClient } from "./http-client.js";
import { MockBipaClient } from "./mock-client.js";
import type { BipaClient } from "./types.js";

export function createBipaClient(env: Env): BipaClient {
  if (env.BIPA_MODE === "mock") return new MockBipaClient();
  return new HttpBipaClient({
    baseUrl: env.BIPA_API_BASE_URL,
    apiKey: env.BIPA_BUSINESS_API_KEY,
    accountId: env.BIPA_BUSINESS_ACCOUNT_ID,
  });
}

export * from "./types.js";
export { MockBipaClient } from "./mock-client.js";
export { HttpBipaClient, newIdempotencyKey } from "./http-client.js";
export { verifyBipaSignature, signBipaPayload } from "./signature.js";
