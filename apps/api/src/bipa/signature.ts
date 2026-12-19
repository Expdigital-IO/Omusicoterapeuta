import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Verifica o header `Bipa-Signature: t=<unix>,v1=<hex>`.
 * v1 = HMAC-SHA256(secret, `${t}.${rawBody}`), tolerancia de 5 minutos.
 * https://docs.bipa.tech/business-api/guides/webhooks#check-the-signature
 */
export function verifyBipaSignature(
  secret: string,
  header: string | undefined,
  rawBody: Buffer | string,
  nowSeconds = Date.now() / 1000,
): boolean {
  if (!secret || !header) return false;
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const i = p.indexOf("=");
      return i < 0 ? [p.trim(), ""] : [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    }),
  );
  const t = parts.t ?? "";
  const v1 = parts.v1 ?? "";
  if (!/^\d+$/.test(t) || Math.abs(nowSeconds - Number(t)) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${t}.`).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(v1, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function signBipaPayload(secret: string, rawBody: string, t = Math.floor(Date.now() / 1000)): string {
  const v1 = createHmac("sha256", secret).update(`${t}.`).update(rawBody).digest("hex");
  return `t=${t},v1=${v1}`;
}
