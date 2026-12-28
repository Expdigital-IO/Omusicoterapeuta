// Modo demonstracao (NEXT_PUBLIC_DEMO=1): o site roda sem backend, com dados ficticios
// e pagamento simulado. Usado so para o link de teste estatico (GitHub Pages).
// Nada aqui vai para o build de producao normal.
import fixtures from "./demo-fixtures.json";
import { LESSONS } from "./features";
import { addMonths, OPTION_LABEL, todayBrasilia as today, type AdminProduct, type OptionKind, type PublicProduct } from "./products";

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const FX = fixtures as Json;
const KEY = "omt_demo_v1";
const uid = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`);
const fakeBrcode = (id: string) => `00020101021226900014br.gov.bcb.pix2568demo.omusicoterapeuta/${id.slice(0, 8)}5204000053039865802BR5925O MUSICO TERAPEUTA DEMO6009SAO PAULO62070503***6304DEMO`;
const MONTHS: Record<string, number> = { MONTHLY: 1, QUARTERLY: 3, ANNUAL: 12 };
// Tempo ate o "banco" confirmar o Pix no checkout simulado.
const AUTO_APPROVE_MS = 9000;

/** Muda quando os produtos padrao mudam, para a demo aberta antes mostrar os novos. */
const CATALOG = 5;
/** Dia em que os exemplos foram escritos: as datas andam junto com o calendario, para o painel nunca parecer velho. */
const WRITTEN_ON = Date.parse("2026-12-28T12:00:00Z");
function example<T>(data: T): T {
  const days = Math.max(0, Math.round((Date.parse(`${today()}T12:00:00Z`) - WRITTEN_ON) / 864e5));
  return JSON.parse(JSON.stringify(data).replace(/"(\d{4}-\d{2}-\d{2})(T[^"]*)?"/g, (_m, d, t = "") => `"${new Date(Date.parse(`${d}T12:00:00Z`) + days * 864e5).toISOString().slice(0, 10)}${t}"`));
}

type State = {
  catalog: number;
  user: null | { id: string; name: string; email: string; phone?: string | null; role: "STUDENT" | "ADMIN" };
  sub: null | Json;
  payments: Json[];
  plans: Json[];
  lessons: Json[];
  students: Record<string, Json>;
  bipa: Json;
  products: AdminProduct[];
  leads: Json[];
  orders: Json[];
};

function fresh(): State {
  return {
    catalog: CATALOG, user: null, sub: null, payments: [],
    plans: structuredClone(FX["/admin/plans"].plans),
    lessons: structuredClone(FX["/admin/lessons"].lessons),
    students: {},
    bipa: structuredClone(FX["/admin/integrations/bipa"].bipa),
    products: structuredClone(FX["/admin/products"].products),
    leads: example(FX["/admin/leads"].leads),
    orders: example(FX["/admin/orders"].orders),
  };
}
function load(): State {
  try { const s = localStorage.getItem(KEY); if (s) { const f = fresh(), old = JSON.parse(s); return { ...f, ...old, ...(old.catalog !== CATALOG && { catalog: CATALOG, products: f.products, orders: f.orders, leads: f.leads }), ...(!LESSONS && old.user?.role === "STUDENT" && { user: null }) }; } } catch { /* sem storage */ }
  return fresh();
}
const save = (s: State) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } };
export function resetDemo() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

export class DemoError extends Error { constructor(public status: number, public code: string, message: string) { super(message); } }
const fail = (status: number, code: string, message: string): never => { throw new DemoError(status, code, message); };

const ADMIN = { id: "demo-admin", name: "Guilherme Camargo", email: "admin@demo", phone: null, role: "ADMIN" as const };

function planView(p: Json) {
  const months = MONTHS[p.interval] ?? 1;
  const monthly = FX["/admin/plans"].plans.find((x: Json) => x.interval === "MONTHLY")?.priceCents ?? p.priceCents;
  const monthlyEquivalentCents = Math.round(p.priceCents / months);
  return { ...p, monthlyEquivalentCents, savingsPercent: months > 1 ? Math.max(0, Math.round((1 - monthlyEquivalentCents / monthly) * 100)) : 0 };
}

function subView(s: State) {
  const sub = s.sub;
  // Checkout pendente "pago" sozinho depois de alguns segundos
  if (sub && sub.status === "PENDING" && Date.now() - sub.createdMs > AUTO_APPROVE_MS) approve(s);
  const access = !!s.sub && ["ACTIVE", "PAST_DUE"].includes(s.sub.status) || (!!s.sub && s.sub.status === "CANCELED" && s.sub.currentPeriodEnd >= today());
  return { subscription: s.sub ? { ...s.sub, createdMs: undefined } : null, access, payments: [...s.payments].reverse() };
}

function approve(s: State) {
  const sub = s.sub!;
  const start = today();
  sub.status = "ACTIVE";
  sub.startsOn = start;
  sub.currentPeriodEnd = addMonths(start, MONTHS[sub.interval] ?? 1);
  sub.checkout = null;
  s.payments.push({ id: uid(), kind: "FIRST_PIX", status: "PAID", amountCents: sub.priceCents, dueOn: start, paidAt: new Date().toISOString(), brcode: null, expiresAt: null });
  save(s);
}

// Compra de atendimento: mesmo comportamento da API (o preco vem do catalogo e o Pix "cai" sozinho depois de alguns segundos)
const publicOrder = ({ name: _n, phone: _p, email: _e, message: _m, note: _o, createdMs: _c, renewals: _r, canceledBy: _b, ...o }: Json) => o;
function payOrder(s: State, o: Json) {
  Object.assign(o, { status: "PAID", paidAt: new Date().toISOString(), brcode: null });
  if (o.autoRenew) Object.assign(o, { renewalStatus: "ACTIVE", paidUntil: o.nextChargeOn });
  save(s);
}
// Contrato mensal: o "banco" renova, falha ou cancela
const monthlyLive = (o: Json) => o.renewalStatus === "ACTIVE" || o.renewalStatus === "PAST_DUE";
function renewOrder(s: State, o: Json, paid: boolean) {
  const dueOn = o.nextChargeOn, next = addMonths(dueOn, 1);
  o.renewals = [{ id: uid(), status: paid ? "PAID" : "FAILED", amountCents: o.amountCents, dueOn, paidAt: paid ? new Date().toISOString() : null }, ...(o.renewals ?? [])];
  Object.assign(o, { renewalStatus: paid ? "ACTIVE" : "PAST_DUE", nextChargeOn: next, ...(paid && { paidUntil: next }) });
  save(s);
}
function cancelOrder(s: State, o: Json, by: string) {
  if (monthlyLive(o)) Object.assign(o, { renewalStatus: "CANCELED", nextChargeOn: null, canceledAt: new Date().toISOString(), canceledBy: by });
  save(s);
}
const contractView = (o: Json) => ({ order: publicOrder(o), renewals: o.renewals ?? [] });
function createOrder(s: State, body: Json) {
  const product = publicProducts(s.products, s.bipa.billingMode).find((x) => x.slug === body.product) ?? fail(404, "product_not_found", "Atendimento não encontrado");
  const option = product.options.find((x) => x.kind === body.kind);
  if (!option || option.priceCents === null) return fail(409, "not_for_sale", "Este atendimento não está à venda pelo site. Fale com o Guilherme.");
  const quantity = option.unit === "PER_PERSON" ? Number(body.quantity ?? 1) : 1, id = uid();
  if (option.renews && !body.taxId) return fail(400, "tax_id_required", "Informe o CPF ou CNPJ de quem vai pagar.");
  const o = { id, code: `AT-${id.slice(0, 8).toUpperCase()}`, service: product.service, productName: product.name, kind: option.kind, unit: option.unit, sessions: option.sessions,
    quantity, amountCents: option.priceCents * quantity, name: body.name, phone: String(body.phone ?? "").replace(/\D/g, ""), email: body.email, message: body.message ?? "", note: "",
    status: "PENDING", paidAt: null, scheduledAt: null, brcode: fakeBrcode(id), expiresAt: new Date(Date.now() + 864e5).toISOString(), createdAt: new Date().toISOString(), createdMs: Date.now(),
    autoRenew: option.renews, renewalStatus: option.renews ? "PENDING" : null, nextChargeOn: option.renews ? addMonths(today(), 1) : null, paidUntil: null, canceledAt: null, canceledBy: null, renewals: [] };
  s.orders.unshift(o); save(s);
  return { order: publicOrder(o), manageToken: option.renews ? `${id}.demo` : null };
}
const paidOrders = (s: State) => s.orders.filter((o) => o.status === "PAID");
const orderPayment = (o: Json) => ({ id: o.id, kind: "ORDER", status: o.status, amountCents: o.amountCents, dueOn: null, paidAt: o.paidAt, createdAt: o.createdAt, periodStart: null, periodEnd: null,
  endToEndId: null, bipaId: "demo", student: { id: null, name: o.name, email: o.email },
  plan: `${o.productName}, ${OPTION_LABEL[o.kind as OptionKind].toLowerCase()}${o.quantity > 1 ? ` (${o.quantity} pessoas)` : ""}` });
const orderPayments = (o: Json) => [orderPayment(o), ...(o.renewals ?? []).map((r: Json) => ({ ...orderPayment(o), ...r, kind: "ORDER_RENEWAL", createdAt: r.paidAt ?? `${r.dueOn}T12:00:00.000Z`, periodStart: r.dueOn, periodEnd: addMonths(r.dueOn, 1) }))];

const emptyFinance = (months: number): Json => ({
  mrrCents: 0, arrCents: 0, activeCount: 0, currentMonthCents: 0, previousMonthCents: 0, growthPercent: null, averageTicketCents: 0, forecast30Cents: 0, forecast90Cents: 0,
  pastDue: { count: 0, mrrAtRiskCents: 0 }, thisMonth: { newSubscriptions: 0, cancellations: 0 }, checkoutConversionPercent: 100, byPlan: [],
  series: Array.from({ length: months }, (_, i) => ({ month: addMonths(`${today().slice(0, 7)}-01`, i + 1 - months).slice(0, 7), totalCents: 0, count: 0 })),
});
/** Avisos da Bipa que os pedidos de exemplo teriam gerado. */
const orderEvents = (s: State) => s.orders.flatMap((o) => [
  ...(o.paidAt ? [{ id: `${o.id}-p`, type: o.autoRenew ? "PIX_RECURRENCE_ACTIVE" : "PIX_CHARGE_PAID", at: o.paidAt }] : []),
  ...(o.renewals ?? []).map((r: Json) => ({ id: r.id, type: r.status === "PAID" ? "PIX_RECURRENCE_CHARGE_SETTLED" : "PIX_RECURRENCE_CHARGE_FAILED", at: r.paidAt ?? `${r.dueOn}T09:00:00.000Z` })),
  ...(o.canceledAt ? [{ id: `${o.id}-c`, type: "PIX_RECURRENCE_CANCELLED", at: o.canceledAt }] : []),
]).sort((a, b) => b.at.localeCompare(a.at)).map(({ id, type, at }) => ({ id, type, source: "webhook", receivedAt: at, processedAt: at, lastError: null, attempts: 1, data: {} }));

function studentRow(s: State) {
  if (!s.user || s.user.role !== "STUDENT") return null;
  return { id: s.user.id, name: s.user.name, email: s.user.email, phone: s.user.phone ?? null, role: "STUDENT", createdAt: new Date().toISOString(), marketingOptIn: false,
    subscription: s.sub ? { status: s.sub.status, plan: s.sub.plan?.name, currentPeriodEnd: s.sub.currentPeriodEnd } : null };
}

function studentDetail(s: State, id: string): Json {
  if (s.students[id]) return s.students[id];
  const own = studentRow(s);
  if (own && own.id === id) {
    return { student: { ...own, acceptedTermsAt: new Date().toISOString() },
      subscriptions: s.sub ? [{ id: s.sub.id, plan: s.sub.plan?.name, status: s.sub.status, billingMode: s.sub.billingMode, priceCents: s.sub.priceCents, interval: s.sub.interval, currentPeriodEnd: s.sub.currentPeriodEnd, createdAt: new Date().toISOString(), canceledAt: s.sub.canceledAt, canceledBy: null, bipaRecurrenceId: "demo", bipaStatus: s.sub.status, reference: "OMT-DEMO" }] : [],
      payments: s.payments.map((p) => ({ ...p, endToEndId: null })) };
  }
  const d = FX[`/admin/students/${id}`];
  if (!d) fail(404, "not_found", "Aluno não encontrado");
  return structuredClone(d);
}

function findSubOwner(s: State, subId: string): string | null {
  for (const k of Object.keys(FX)) {
    if (!k.startsWith("/admin/students/")) continue;
    const id = k.slice("/admin/students/".length);
    const d = s.students[id] ?? FX[k];
    if (d.subscriptions.some((x: Json) => x.id === subId)) return id;
  }
  return null;
}

function adminSubAction(s: State, subId: string, action: string, body: Json) {
  const owner = findSubOwner(s, subId);
  if (!owner) return { ok: true };
  const d = studentDetail(s, owner);
  const x = d.subscriptions.find((y: Json) => y.id === subId);
  const set = (st: string) => { x.status = st; x.bipaStatus = st === "PAST_DUE" ? "ACTIVE" : st; };
  if (action === "cancel" || action === "payer-cancel") { set("CANCELED"); x.canceledAt = new Date().toISOString(); x.canceledBy = action === "cancel" ? "ADMIN" : "PAYER"; }
  if (action === "extend") {
    const dd = new Date(`${x.currentPeriodEnd ?? today()}T12:00:00`);
    dd.setDate(dd.getDate() + Number(body.days ?? 7));
    x.currentPeriodEnd = dd.toISOString().slice(0, 10);
  }
  if (action === "authorize" || action === "pay-charge") set("ACTIVE");
  if (action === "charge-settled") {
    set("ACTIVE");
    const start = x.currentPeriodEnd ?? today();
    x.currentPeriodEnd = addMonths(start, MONTHS[x.interval] ?? 1);
    d.payments.unshift({ id: uid(), kind: "RECURRENCE_CHARGE", status: "PAID", amountCents: x.priceCents, dueOn: start, paidAt: new Date().toISOString(), endToEndId: "E" + uid().replace(/-/g, "").slice(0, 31).toUpperCase() });
  }
  if (action === "charge-failed") {
    set("PAST_DUE");
    d.payments.unshift({ id: uid(), kind: "RECURRENCE_CHARGE", status: "FAILED", amountCents: x.priceCents, dueOn: today(), paidAt: null, endToEndId: null });
  }
  s.students[owner] = d;
  save(s);
  return { ok: true };
}

// Igual a API: valor escondido nunca chega na pagina publica
const publicProducts = (list: AdminProduct[], mode = "pix_automatico"): PublicProduct[] => list.filter((x) => x.active).sort((a, b) => a.sortOrder - b.sortOrder).map((x) => ({
  slug: x.slug, service: x.service, name: x.name, format: x.format,
  options: x.options.map((o) => ({ kind: o.kind, sessions: o.sessions, ...(o.showPrice && o.priceCents !== null ? { priceCents: o.priceCents, unit: o.unit, renews: o.kind === "MONTHLY" && mode === "pix_automatico" } : { priceCents: null, unit: null, renews: false }) })),
}));
export function demoProducts() { return publicProducts(FX["/admin/products"].products); }
export function demoPlans() { return FX["/plans"].plans as Json[]; }
export function demoLessonSlugs() { return (FX["/admin/lessons"].lessons as Json[]).map((l) => l.slug as string); }
export function demoStudentIds() { return ["demo-aluno", ...Object.keys(FX).filter((k) => k.startsWith("/admin/students/")).map((k) => k.slice(16))]; }
export function demoPlanSlugs() { return (FX["/plans"].plans as Json[]).map((p) => p.slug as string); }

/** Atalhos do banner de demonstracao. */
export function demoLoginAs(role: "STUDENT" | "ADMIN") {
  const s = load();
  s.user = role === "ADMIN" ? ADMIN : { id: "demo-aluno", name: "Visitante Demo", email: "visitante@demo", phone: null, role: "STUDENT" };
  save(s);
}
export function demoUser() { return load().user; }

export async function demoApi(path: string, method: string, body: Json | undefined): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 120)); // sensacao de rede
  const s = load();
  const [p, query = ""] = path.split("?");
  const qs = new URLSearchParams(query);
  const needUser = () => s.user ?? fail(401, "unauthorized", "Faça login");
  const needAdmin = () => (s.user?.role === "ADMIN" ? s.user : fail(403, "forbidden", "Apenas administradores"));
  let m: RegExpMatchArray | null;

  // --- Autenticacao ---
  if (p === "/auth/me") return { user: needUser() };
  if (p === "/auth/logout") { s.user = null; save(s); return { ok: true }; }
  if (p === "/auth/signup") {
    if (!body?.acceptTerms) fail(400, "terms_required", "Aceite os termos para continuar");
    s.user = { id: "demo-aluno", name: String(body?.name || "Visitante"), email: String(body?.email || ""), phone: body?.phone ?? null, role: "STUDENT" };
    save(s); return { user: s.user };
  }
  if (p === "/auth/login") {
    const email = String(body?.email ?? "").toLowerCase();
    s.user = email.includes("admin") ? ADMIN : { id: "demo-aluno", name: s.user?.name && s.user.role === "STUDENT" ? s.user.name : "Visitante Demo", email, phone: null, role: "STUDENT" };
    save(s); return { user: s.user };
  }

  // --- Publico / aluno ---
  if (p === "/plans") return { plans: s.plans.filter((x) => x.active).map(planView) };
  if (p === "/lessons") {
    const access = !!s.user && (s.user.role === "ADMIN" || subView(s).access);
    return { access, lessons: s.lessons.filter((l) => l.published).sort((a, b) => a.sortOrder - b.sortOrder)
      .map((l) => ({ slug: l.slug, title: l.title, summary: l.summary, module: l.module, isFree: l.isFree, locked: !access && !l.isFree })) };
  }
  if ((m = p.match(/^\/lessons\/([^/]+)$/))) {
    const l = s.lessons.find((x) => x.slug === m![1] && x.published) ?? fail(404, "not_found", "Aula não encontrada");
    const access = !!s.user && (s.user.role === "ADMIN" || subView(s).access);
    if (!l.isFree && !access) fail(403, "subscription_required", "Assine para assistir esta aula");
    return { lesson: { slug: l.slug, title: l.title, summary: l.summary, module: l.module, videoUrl: l.videoUrl, body: l.body } };
  }
  if (p === "/subscriptions/me") { needUser(); return subView(s); }
  if (p === "/subscriptions/checkout") {
    needUser();
    if (s.sub && ["ACTIVE", "PAST_DUE"].includes(s.sub.status)) fail(409, "already_subscribed", "Você já tem uma assinatura ativa");
    const plan = s.plans.find((x) => x.slug === body?.planSlug && x.active) ?? fail(404, "not_found", "Plano não encontrado");
    if (!s.sub || s.sub.status !== "PENDING" || s.sub.plan?.slug !== plan.slug) {
      const id = uid();
      s.sub = { id, status: "PENDING", billingMode: s.bipa.billingMode ?? "pix_automatico", interval: plan.interval, priceCents: plan.priceCents,
        plan: { slug: plan.slug, name: plan.name }, startsOn: addMonths(today(), MONTHS[plan.interval] ?? 1), currentPeriodEnd: null, canceledAt: null,
        checkout: { brcode: fakeBrcode(id), expiresAt: new Date(Date.now() + 7 * 864e5).toISOString() },
        createdMs: Date.now() };
      s.payments = [];
      save(s);
    }
    return subView(s);
  }
  if ((m = p.match(/^\/subscriptions\/([^/]+)\/status$/))) { needUser(); return subView(s); }
  if (p === "/subscriptions/me/cancel") {
    needUser();
    if (s.sub) { s.sub.status = "CANCELED"; s.sub.canceledAt = new Date().toISOString(); save(s); }
    return subView(s);
  }
  if (p === "/demo/approve" && body?.order) { const o = s.orders.find((x) => x.id === body.order); if (o?.status === "PENDING") payOrder(s, o); return { ok: true }; }
  if (p === "/demo/approve") { if (s.sub?.status === "PENDING") approve(s); return subView(s); }

  if (p === "/products") return { products: publicProducts(s.products, s.bipa.billingMode) };
  if (p === "/orders/manage/link") return { ok: true };
  if (p === "/orders/manage" || p === "/orders/manage/cancel") {
    const o = s.orders.find((x) => x.autoRenew && `${x.id}.demo` === body?.token) ?? fail(404, "invalid_link", "Este link não vale mais. Peça um novo com o e-mail da compra.");
    if (p.endsWith("/cancel")) cancelOrder(s, o, "CLIENT");
    return contractView(o);
  }
  if (p === "/orders") return createOrder(s, body ?? {});
  if ((m = p.match(/^\/orders\/([^/]+)$/))) {
    const o = s.orders.find((x) => x.id === m![1]) ?? fail(404, "not_found", "Pedido não encontrado");
    if (o.status === "PENDING" && Date.now() - o.createdMs > AUTO_APPROVE_MS) payOrder(s, o);
    return { order: publicOrder(o) };
  }
  if (p === "/leads") {
    s.leads.unshift({ id: uid(), name: body?.name, phone: String(body?.phone ?? "").replace(/\D/g, ""), email: body?.email || null, service: body?.service,
      product: s.products.find((x) => x.slug === body?.product)?.name ?? null, message: body?.message ?? "", status: "NEW", note: "", createdAt: new Date().toISOString() });
    save(s); return { ok: true };
  }

  // --- Conta ---
  if (p === "/account/profile") { const u = needUser(); Object.assign(u, { name: body?.name ?? u.name, phone: body?.phone ?? u.phone }); save(s); return { user: u }; }
  if (p === "/account/password/change") { needUser(); return { ok: true }; }
  if (p === "/account/password/forgot") return { message: "Se o e-mail estiver cadastrado, enviamos um link para redefinir a senha. (Na demonstração nenhum e-mail é enviado.)" };
  if (p === "/account/password/reset") return { ok: true };
  if (p === "/account/delete") { resetDemo(); return { ok: true }; }

  // --- Admin ---
  if (p.startsWith("/admin")) needAdmin();
  if (p === "/admin/dashboard") return { ...FX["/admin/dashboard"], newLeads: s.leads.filter((l) => l.status === "NEW").length, ordersToSchedule: paidOrders(s).filter((o) => !o.scheduledAt).length, ...(!LESSONS && { pending: s.orders.filter((o) => o.status === "PENDING").length }), monthlyActive: s.orders.filter(monthlyLive).length, monthlyPastDue: s.orders.filter((o) => o.renewalStatus === "PAST_DUE").length, bipaMode: s.bipa.mode, billingMode: s.bipa.billingMode };
  if (p === "/admin/events") return LESSONS ? FX["/admin/events"] : { events: orderEvents(s) };
  if (p === "/admin/finance/summary") {
    const months = [6, 12, 24].includes(Number(qs.get("months"))) ? Number(qs.get("months")) : 12;
    const f = LESSONS ? structuredClone(FX[`/admin/finance/summary?months=${months}`]) : emptyFinance(months);
    const monthly = s.orders.filter(monthlyLive), overdue = monthly.filter((o) => o.renewalStatus === "PAST_DUE");
    const sum = (list: Json[]) => list.reduce((a, o) => a + o.amountCents, 0);
    const paid = s.orders.flatMap(orderPayments).filter((x) => x.status === "PAID"), month = f.series.at(-1).month;
    // pagamentos simulados "no futuro" (renovacao adiantada no painel) contam no mes atual
    for (const x of paid) { const m = f.series.find((y: Json) => y.month === x.paidAt.slice(0, 7)) ?? (x.paidAt.slice(0, 7) > month ? f.series.at(-1) : null); if (m) { m.totalCents += x.amountCents; m.count++; } }
    f.currentMonthCents = f.series.at(-1).totalCents; f.previousMonthCents = f.series.at(-2).totalCents;
    f.averageTicketCents = Math.round(f.series.reduce((a: number, x: Json) => a + x.totalCents, 0) / Math.max(1, f.series.reduce((a: number, x: Json) => a + x.count, 0)));
    f.mrrCents += sum(monthly); f.arrCents = f.mrrCents * 12; f.activeCount += monthly.length;
    f.pastDue.count += overdue.length; f.pastDue.mrrAtRiskCents += sum(overdue);
    f.thisMonth.newSubscriptions += s.orders.filter((o) => o.autoRenew && o.paidAt?.slice(0, 7) === month).length;
    f.thisMonth.cancellations += s.orders.filter((o) => o.canceledAt?.slice(0, 7) === month).length;
    for (const name of new Set(monthly.map((o) => o.productName))) { const list = monthly.filter((o) => o.productName === name); f.byPlan.push({ plan: name, interval: "MONTHLY", count: list.length, mrrCents: sum(list) }); }
    f.byPlan.sort((a: Json, b: Json) => b.mrrCents - a.mrrCents);
    for (const o of monthly) if (o.renewalStatus === "ACTIVE") [1, 2, 3].forEach((n) => { if (addMonths(o.nextChargeOn, n - 1) <= addMonths(today(), 3)) f.forecast90Cents += o.amountCents; if (n === 1 && o.nextChargeOn <= addMonths(today(), 1)) f.forecast30Cents += o.amountCents; });
    f.growthPercent = f.previousMonthCents ? Math.round((f.currentMonthCents / f.previousMonthCents - 1) * 100) : null;
    const now = paid.filter((x) => x.paidAt.slice(0, 7) >= month);
    return { ...f, today: today(), orders: { monthCents: sum(now), monthCount: now.length } };
  }
  if (p === "/admin/finance/payments") {
    let rows = [...s.orders.flatMap(orderPayments), ...(LESSONS ? (FX["/admin/finance/payments?limit=500"].payments as Json[]) : [])]
      .sort((a, b) => (b.paidAt ?? b.createdAt).localeCompare(a.paidAt ?? a.createdAt));
    const st = qs.get("status"), from = qs.get("from"), to = qs.get("to");
    if (st) rows = rows.filter((r) => r.status === st);
    if (from) rows = rows.filter((r) => (r.paidAt ?? r.createdAt).slice(0, 10) >= from);
    if (to) rows = rows.filter((r) => (r.paidAt ?? r.createdAt).slice(0, 10) <= to);
    return { payments: rows.slice(0, Number(qs.get("limit") ?? 100)) };
  }
  if (p === "/admin/students") {
    const q = (qs.get("q") ?? "").toLowerCase();
    const own = studentRow(s);
    const rows = [...(own ? [own] : []), ...(FX["/admin/students"].students as Json[]).map((r) => {
      const d = s.students[r.id]; const x = d?.subscriptions?.[0];
      return x ? { ...r, subscription: { ...r.subscription, status: x.status, currentPeriodEnd: x.currentPeriodEnd } } : r;
    })];
    return { students: q ? rows.filter((r) => `${r.name} ${r.email}`.toLowerCase().includes(q)) : rows };
  }
  if ((m = p.match(/^\/admin\/students\/([^/]+)$/))) return studentDetail(s, m[1]);
  if ((m = p.match(/^\/admin\/subscriptions\/([^/]+)\/(sync|cancel|extend)$/))) return adminSubAction(s, m[1], m[2], body ?? {});
  if ((m = p.match(/^\/admin\/mock\/([^/]+)\/([a-z-]+)$/))) return adminSubAction(s, m[1], m[2], {});
  if (p === "/admin/orders") return { orders: s.orders.map((o) => ({ ...o, manageUrl: o.autoRenew && typeof window !== "undefined" ? `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/contrato/#${o.id}.demo` : null })), canSimulate: true };
  if ((m = p.match(/^\/admin\/orders\/([^/]+)(?:\/(cancel-renewal|simulate\/[a-z-]+))?$/))) {
    const o = s.orders.find((x) => x.id === m![1]) ?? fail(404, "not_found", "Pedido não encontrado");
    if (m[2] === "simulate/pay") payOrder(s, o);
    else if (m[2] === "simulate/renew" || m[2] === "simulate/renew-failed") renewOrder(s, o, m[2] === "simulate/renew");
    else if (m[2]) cancelOrder(s, o, m[2] === "cancel-renewal" ? "ADMIN" : "PAYER_BANK");
    else if (method === "DELETE") {
      if (o.status === "PAID") Object.assign(o, { name: "Dados removidos", phone: "", email: "", message: "", note: "" });
      else s.orders = s.orders.filter((x) => x !== o);
    } else {
      if (body?.note !== undefined) o.note = body.note;
      if (body?.scheduled !== undefined) o.scheduledAt = body.scheduled ? new Date().toISOString() : null;
    }
    save(s); return { order: o };
  }
  if (p === "/admin/leads") return { leads: s.leads };
  if ((m = p.match(/^\/admin\/leads\/([^/]+)$/))) {
    const i = s.leads.findIndex((x) => x.id === m![1]);
    if (i < 0) fail(404, "not_found", "Contato não encontrado");
    if (method === "DELETE") { s.leads.splice(i, 1); save(s); return { ok: true }; }
    Object.assign(s.leads[i], body); save(s); return { lead: s.leads[i] };
  }
  if (p === "/admin/products" && method === "GET") return { products: s.products };
  if (p === "/admin/products" && method === "POST") {
    const id = uid();
    const options = (body?.options ?? []).map((o: Json) => ({ priceCents: null, unit: null, sessions: null, showPrice: false, ...o }));
    const x = { ...body, id, slug: `demo-${id.slice(0, 8)}`, options } as AdminProduct;
    s.products.push(x); save(s); return { product: x };
  }
  if ((m = p.match(/^\/admin\/products\/([^/]+)$/))) {
    const i = s.products.findIndex((x) => x.id === m![1]);
    if (i < 0) fail(404, "not_found", "Produto não encontrado");
    if (method === "DELETE") { s.products.splice(i, 1); save(s); return { ok: true }; }
    Object.assign(s.products[i], body); save(s); return { product: s.products[i] };
  }
  if (p === "/admin/plans") return { plans: s.plans };
  if ((m = p.match(/^\/admin\/plans\/([^/]+)$/)) && method === "PUT") {
    const pl = s.plans.find((x) => x.id === m![1]) ?? fail(404, "not_found", "Plano não encontrado");
    Object.assign(pl, body, { updatedAt: new Date().toISOString() }); save(s); return { plan: pl };
  }
  if (p === "/admin/lessons" && method === "GET") return { lessons: s.lessons };
  if (p === "/admin/lessons" && method === "POST") {
    const l = { id: uid(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), videoUrl: null, ...body };
    s.lessons.push(l); save(s); return { lesson: l };
  }
  if ((m = p.match(/^\/admin\/lessons\/([^/]+)$/))) {
    const i = s.lessons.findIndex((x) => x.id === m![1]);
    if (i < 0) fail(404, "not_found", "Aula não encontrada");
    if (method === "DELETE") { s.lessons.splice(i, 1); save(s); return { ok: true }; }
    Object.assign(s.lessons[i], body, { updatedAt: new Date().toISOString() }); save(s); return { lesson: s.lessons[i] };
  }
  if (p === "/admin/integrations/bipa") {
    if (method === "GET") return { bipa: s.bipa };
    if (method === "DELETE") { s.bipa = structuredClone(FX["/admin/integrations/bipa"].bipa); save(s); return { bipa: s.bipa }; }
    if (body?.apiKey) {
      if (!String(body.apiKey).startsWith("bipa_bk_")) fail(400, "invalid_key", "A chave da Bipa começa com bipa_bk_");
      s.bipa.apiKeyMasked = `${String(body.apiKey).slice(0, 13)}••••${String(body.apiKey).slice(-4)}`; s.bipa.apiKeySource = "admin";
    }
    if (body?.accountId !== undefined) s.bipa.accountId = body.accountId;
    if (body?.billingMode) s.bipa.billingMode = body.billingMode;
    if (body?.mode) {
      if (body.mode === "live" && !s.bipa.apiKeyMasked) fail(400, "missing_key", "Salve a chave da Bipa antes de ativar a produção");
      s.bipa.mode = body.mode; s.bipa.activeMode = body.mode;
    }
    save(s); return { bipa: s.bipa };
  }
  if (p === "/admin/integrations/bipa/test") {
    s.bipa.lastTest = s.bipa.apiKeyMasked
      ? { ok: true, at: new Date().toISOString(), message: "Conexão simulada com sucesso (demonstração: nenhuma chamada real à Bipa)." }
      : { ok: false, at: new Date().toISOString(), message: "Nenhuma chave salva. Cole a chave da Bipa e salve primeiro." };
    save(s); return { bipa: s.bipa, result: s.bipa.lastTest };
  }
  if (p === "/admin/integrations/bipa/webhook") {
    s.bipa.webhook = { ...s.bipa.webhook, configured: true, source: "settings", endpointId: "whe_demo" }; save(s); return { bipa: s.bipa };
  }
  return fail(404, "not_found", "Recurso não disponível na demonstração");
}
