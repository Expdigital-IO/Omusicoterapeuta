import { describe, expect, it } from "vitest";
import { deriveFromRecurrence, firstAutomaticDueDate, hasAccess, makeReference } from "../src/domain/billing.js";
import { addMonths, todayBrasilia } from "../src/domain/dates.js";
import type { PixRecurrence } from "../src/bipa/types.js";

const rec = (o: Partial<PixRecurrence>): PixRecurrence => ({
  pix_recurrence_id: "r1", reference: "X", amount: { min_units: "19700", decimal_scale: 2 }, interval: "MONTHLY",
  starts_on: "2027-01-19", status: "ACTIVE", activated_at: "2026-12-19T15:00:00Z", ...o,
});

describe("datas", () => {
  it("addMonths usa o ultimo dia quando o mes nao tem o dia (regra da Bipa)", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-12-19", 3)).toBe("2027-03-19");
    expect(addMonths("2026-12-19", 12)).toBe("2027-12-19");
  });
  it("todayBrasilia considera UTC-3", () => {
    expect(todayBrasilia(new Date("2026-12-20T02:00:00Z"))).toBe("2026-12-19");
    expect(todayBrasilia(new Date("2026-12-20T03:00:00Z"))).toBe("2026-12-20");
  });
  it("1a cobranca automatica e 1 ciclo depois", () => {
    expect(firstAutomaticDueDate("2026-12-19", "MONTHLY")).toBe("2027-01-19");
    expect(firstAutomaticDueDate("2026-12-19", "QUARTERLY")).toBe("2027-03-19");
    expect(firstAutomaticDueDate("2026-12-19", "ANNUAL")).toBe("2027-12-19");
  });
});

describe("deriveFromRecurrence", () => {
  const base = { interval: "MONTHLY" as const, previousPeriodEnd: null, today: "2026-12-20" };
  it("aguardando o aluno = PENDING sem acesso", () => {
    const r = deriveFromRecurrence({ ...base, rec: rec({ status: "AWAITING_PAYER", activated_at: undefined }), charges: [] });
    expect(r).toEqual({ status: "PENDING", currentPeriodEnd: null });
  });
  it("ativa com 1o Pix: acesso ate a 1a cobranca automatica", () => {
    expect(deriveFromRecurrence({ ...base, rec: rec({}), charges: [] })).toEqual({ status: "ACTIVE", currentPeriodEnd: "2027-01-19" });
  });
  it("cobranca liquidada estende um ciclo", () => {
    const r = deriveFromRecurrence({
      ...base, today: "2027-01-19", rec: rec({}),
      charges: [{ pix_recurrence_charge_id: "c1", amount: { min_units: "19700", decimal_scale: 2 }, due_on: "2027-01-19", status: "SETTLED" }],
    });
    expect(r).toEqual({ status: "ACTIVE", currentPeriodEnd: "2027-02-19" });
  });
  it("cobranca negada = PAST_DUE", () => {
    const r = deriveFromRecurrence({
      ...base, today: "2027-01-19", rec: rec({}),
      charges: [{ pix_recurrence_charge_id: "c1", amount: { min_units: "19700", decimal_scale: 2 }, due_on: "2027-01-19", status: "DENIED" }],
    });
    expect(r.status).toBe("PAST_DUE");
  });
  it("cancelada mantem o periodo pago", () => {
    expect(deriveFromRecurrence({ ...base, rec: rec({ status: "CANCELLED" }), charges: [] }))
      .toEqual({ status: "CANCELED", currentPeriodEnd: "2027-01-19" });
  });
});

describe("hasAccess", () => {
  it("ativo ou atrasado dentro da tolerancia", () => {
    expect(hasAccess({ status: "ACTIVE", currentPeriodEnd: "2027-01-19" }, "2027-01-19", 5)).toBe(true);
    expect(hasAccess({ status: "PAST_DUE", currentPeriodEnd: "2027-01-19" }, "2027-01-24", 5)).toBe(true);
    expect(hasAccess({ status: "PAST_DUE", currentPeriodEnd: "2027-01-19" }, "2027-01-25", 5)).toBe(false);
  });
  it("cancelado acessa ate o fim do periodo, sem tolerancia", () => {
    expect(hasAccess({ status: "CANCELED", currentPeriodEnd: "2027-01-19" }, "2027-01-18", 5)).toBe(true);
    expect(hasAccess({ status: "CANCELED", currentPeriodEnd: "2027-01-19" }, "2027-01-19", 5)).toBe(false);
  });
  it("pendente nunca acessa", () => {
    expect(hasAccess({ status: "PENDING", currentPeriodEnd: null }, "2027-01-01", 5)).toBe(false);
  });
});

describe("reference", () => {
  it("respeita o limite de 35 caracteres e o alfabeto da Bipa", () => {
    const r = makeReference("trimestral", "0192f4e0-4b5c-7d6e-8f7a-8b9c0d1e2f3b");
    expect(r.length).toBeLessThanOrEqual(35);
    expect(r).toMatch(/^[A-Za-z0-9._/-]+$/);
  });
});
