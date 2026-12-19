import { describe, expect, it } from "vitest";
import { signBipaPayload, verifyBipaSignature } from "../src/bipa/signature.js";

// Vetor oficial: https://docs.bipa.tech/business-api/guides/webhooks#check-the-signature
const secret = "bipa_whsec_AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8";
const body = '{"id":"0193a3c0-0000-7000-8000-000000000001","type":"WEBHOOK_TEST"}';
const header = "t=1763035200,v1=c1bf559ad4814837c02e86a1226a3b1fb1225e7ca0674560bea132b92cc72cc6";

describe("assinatura do webhook da Bipa", () => {
  it("aceita o vetor oficial da documentacao", () => {
    expect(verifyBipaSignature(secret, header, Buffer.from(body), 1763035200)).toBe(true);
  });
  it("recusa corpo alterado em 1 byte", () => {
    expect(verifyBipaSignature(secret, header, Buffer.from(body + " "), 1763035200)).toBe(false);
  });
  it("recusa timestamp com mais de 5 minutos", () => {
    expect(verifyBipaSignature(secret, header, Buffer.from(body), 1763035200 + 301)).toBe(false);
  });
  it("recusa segredo errado e header ausente", () => {
    expect(verifyBipaSignature("bipa_whsec_outro", header, body, 1763035200)).toBe(false);
    expect(verifyBipaSignature(secret, undefined, body, 1763035200)).toBe(false);
  });
  it("signBipaPayload gera o mesmo formato", () => {
    expect(signBipaPayload(secret, body, 1763035200)).toBe(header);
  });
});
