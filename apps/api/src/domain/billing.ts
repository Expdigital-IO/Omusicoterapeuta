import type { PixRecurrence, PixRecurrenceCharge } from "../bipa/types.js";
import type { PlanInterval, Subscription } from "../db/schema.js";
import { addDays, addMonths, diffDays, maxDay } from "./dates.js";

export const INTERVAL_MONTHS: Record<PlanInterval, number> = { MONTHLY: 1, QUARTERLY: 3, ANNUAL: 12 };
export const INTERVAL_LABEL: Record<PlanInterval, string> = { MONTHLY: "mensal", QUARTERLY: "trimestral", ANNUAL: "anual" };

export const addInterval = (day: string, interval: PlanInterval, times = 1) =>
  addMonths(day, INTERVAL_MONTHS[interval] * times);

/**
 * Pix Automatico com primeiro Pix na hora (journey QR_CODE_AND_PAYMENT):
 * o aluno paga o 1o ciclo ao autorizar, e a 1a cobranca automatica cai 1 ciclo depois.
 * A Bipa exige starts_on >= hoje + 3 dias; 1 mes ja satisfaz.
 */
export function firstAutomaticDueDate(today: string, interval: PlanInterval): string {
  const d = addInterval(today, interval);
  return diffDays(d, today) < 3 ? addDays(today, 3) : d;
}

export type SubStatus = Subscription["status"];
/** Cobrancas que nao foram pagas. CANCELLED: a pessoa cancelou so aquela cobranca no app do banco. */
const FAILED_CHARGE = new Set(["DENIED", "FAILED", "MISSED", "EXPIRED", "CANCELLED"]);
const newestFirst = (a: PixRecurrenceCharge, b: PixRecurrenceCharge) => b.due_on.localeCompare(a.due_on);

/** Data da proxima cobranca automatica: o primeiro vencimento depois do ultimo que ja foi resolvido (pago ou nao). */
export function nextAutomaticDueDate(startsOn: string, charges: PixRecurrenceCharge[], interval: PlanInterval): string {
  const last = charges.filter((c) => c.status === "SETTLED" || FAILED_CHARGE.has(c.status)).sort(newestFirst)[0]?.due_on ?? "";
  let n = 0;
  while (addInterval(startsOn, interval, n) <= last) n++;
  return addInterval(startsOn, interval, n);
}

/**
 * Deriva o estado da assinatura a partir do que a Bipa diz (fonte da verdade).
 * Nunca confiamos so no tipo do webhook: sempre relemos a recorrencia.
 */
export function deriveFromRecurrence(args: {
  rec: PixRecurrence;
  charges: PixRecurrenceCharge[];
  interval: PlanInterval;
  previousPeriodEnd: string | null;
  today: string;
}): { status: SubStatus; currentPeriodEnd: string | null } {
  const { rec, charges, interval, today } = args;
  let periodEnd = args.previousPeriodEnd;

  // 1o Pix pago na autorizacao cobre ate a 1a cobranca automatica
  if (rec.status === "ACTIVE" || rec.activated_at) periodEnd = maxDay(periodEnd, rec.starts_on);
  for (const c of charges) {
    if (c.status === "SETTLED") periodEnd = maxDay(periodEnd, addInterval(c.due_on, interval));
  }

  switch (rec.status) {
    case "REQUESTED":
    case "AWAITING_PAYER":
      return { status: rec.cancel_requested_at ? "EXPIRED" : "PENDING", currentPeriodEnd: periodEnd };
    case "CANCELLED":
      // sem nunca ter sido autorizada, foi um checkout abandonado, e nao um cancelamento
      return { status: rec.activated_at ? "CANCELED" : "EXPIRED", currentPeriodEnd: periodEnd };
    case "REFUSED":
    case "FAILED":
    case "EXPIRED":
      return { status: "EXPIRED", currentPeriodEnd: periodEnd };
    case "ACTIVE": {
      // cancelamento pedido: a Bipa ja nao cria cobrancas, mesmo que o status ainda nao tenha mudado
      if (rec.cancel_requested_at) return { status: "CANCELED", currentPeriodEnd: periodEnd };
      const latest = charges.filter((c) => c.status === "SETTLED" || FAILED_CHARGE.has(c.status)).sort(newestFirst)[0];
      const latestFailed = latest !== undefined && FAILED_CHARGE.has(latest.status);
      const overdue = periodEnd !== null && today > periodEnd;
      return { status: latestFailed || overdue ? "PAST_DUE" : "ACTIVE", currentPeriodEnd: periodEnd };
    }
  }
}

/** O aluno pode ver as aulas? */
export function hasAccess(
  sub: Pick<Subscription, "status" | "currentPeriodEnd"> | null | undefined,
  today: string,
  graceDays: number,
): boolean {
  if (!sub?.currentPeriodEnd) return false;
  switch (sub.status) {
    case "ACTIVE":
    case "PAST_DUE":
      return today <= addDays(sub.currentPeriodEnd, graceDays);
    case "CANCELED":
    case "EXPIRED":
      return today < sub.currentPeriodEnd;
    default:
      return false;
  }
}

export function chargeStatusToPayment(s: PixRecurrenceCharge["status"]) {
  switch (s) {
    case "SETTLED": return "PAID" as const;
    case "SCHEDULED": case "SENT": return "SCHEDULED" as const;
    case "PENDING": return "PENDING" as const;
    case "CANCELLED": return "CANCELED" as const;
    case "EXPIRED": case "MISSED": return "EXPIRED" as const;
    default: return "FAILED" as const;
  }
}

/** `reference` da Bipa: 1-35 chars [A-Za-z0-9._/-], unico entre recorrencias vivas. */
export function makeReference(planSlug: string, subscriptionId: string): string {
  const slug = planSlug.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
  return `OMT-${slug}-${subscriptionId.replace(/-/g, "").slice(-16)}`.slice(0, 35);
}

export const centsToMinUnits = (cents: number) => String(cents);
export const onlyDigits = (s: string) => s.replace(/\D/g, "");
