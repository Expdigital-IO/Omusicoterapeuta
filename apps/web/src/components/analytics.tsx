"use client";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BASE } from "@/lib/api";

const PIXEL = process.env.NEXT_PUBLIC_META_PIXEL_ID;
const GA = process.env.NEXT_PUBLIC_GA_ID;
const KEY = "omt-consent";

/** Meta Pixel + GA4, carregados so depois do aceite (LGPD). Sem IDs configurados, nao mostra nada. */
export function Analytics() {
  const [consent, setConsent] = useState<"yes" | "no" | null | "unknown">("unknown");
  useEffect(() => {
    try { setConsent((localStorage.getItem(KEY) as "yes" | "no" | null) ?? null); } catch { setConsent(null); }
  }, []);
  // O endereco de /contrato pode trazer o codigo que cancela a renovacao: ele nunca vai para terceiros.
  const path = usePathname();
  if ((!PIXEL && !GA) || path.startsWith("/contrato")) return null;
  const choose = (v: "yes" | "no") => { try { localStorage.setItem(KEY, v); } catch { /* */ } setConsent(v); };

  return (
    <>
      {consent === "yes" && PIXEL && (
        <Script id="meta-pixel" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${PIXEL}');fbq('track','PageView');`}</Script>
      )}
      {consent === "yes" && GA && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config','${GA}');`}</Script>
        </>
      )}
      {consent === null && (
        <div role="dialog" aria-label="Cookies" data-cookies className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-2xl flex-wrap items-center gap-3 rounded-2xl bg-sand-dark p-4 text-sm ring-1 ring-ink/10 sm:flex-nowrap">
          <p className="text-ink/75">Usamos cookies para medir visitas e melhorar nossos anúncios. Veja a <a href={`${BASE}/privacidade`} className="text-sage underline">política de privacidade</a>.</p>
          <div className="flex flex-none gap-2">
            <button className="btn-ghost !px-4 !py-2" onClick={() => choose("no")}>Recusar</button>
            <button className="btn-primary !px-4 !py-2" onClick={() => choose("yes")}>Aceitar</button>
          </div>
        </div>
      )}
    </>
  );
}
