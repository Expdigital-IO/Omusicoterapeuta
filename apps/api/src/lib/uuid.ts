import { createHash, randomBytes } from "node:crypto";

export const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function format(bytes: Buffer, ms: number) {
  bytes.writeUIntBE(ms, 0, 6);
  bytes[6] = (bytes[6]! & 0x0f) | 0x70;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const h = bytes.toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** A Bipa so aceita UUIDv7 em `idempotency_key`; qualquer outro valor volta 400. O randomUUID do Node gera v4. */
export const uuidv7 = (ms = Date.now()) => format(randomBytes(16), ms);

/** Sempre a mesma chave para a mesma operacao: se o processo cair no meio, a nova tentativa nao cobra duas vezes. */
export const stableUuidv7 = (operation: string, ms: number) => format(createHash("sha256").update(operation).digest().subarray(0, 16), ms);
