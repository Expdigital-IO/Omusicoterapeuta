// Eventos de conversao para Meta Pixel e GA4. So disparam se o visitante aceitou cookies.
type Params = { value?: number; currency?: string; content_name?: string; [k: string]: unknown };
declare global {
  interface Window { fbq?: (...a: unknown[]) => void; gtag?: (...a: unknown[]) => void }
}

const GA_NAMES: Record<string, string> = {
  CompleteRegistration: "sign_up", InitiateCheckout: "begin_checkout", Purchase: "purchase", Lead: "generate_lead", Subscribe: "purchase",
};

export function track(event: "CompleteRegistration" | "InitiateCheckout" | "Purchase" | "Lead", params: Params = {}) {
  if (typeof window === "undefined") return;
  try {
    window.fbq?.("track", event, params);
    window.gtag?.("event", GA_NAMES[event] ?? event, params);
  } catch { /* nunca quebra a pagina */ }
}

/** Dispara uma vez por chave (ex.: compra de uma assinatura), mesmo recarregando a pagina. */
export function trackOnce(key: string, event: Parameters<typeof track>[0], params: Params = {}) {
  try {
    if (localStorage.getItem(`omt-tracked:${key}`)) return;
    localStorage.setItem(`omt-tracked:${key}`, "1");
  } catch { /* sem storage: dispara mesmo assim */ }
  track(event, params);
}
