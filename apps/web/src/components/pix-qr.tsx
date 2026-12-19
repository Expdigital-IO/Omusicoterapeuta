"use client";
import QRCode from "qrcode";
import { useEffect, useState } from "react";

export function PixQr({ brcode }: { brcode: string }) {
  const [src, setSrc] = useState<string>();
  const [copied, setCopied] = useState(false);
  useEffect(() => { QRCode.toDataURL(brcode, { margin: 1, width: 320 }).then(setSrc); }, [brcode]);
  return (
    <div className="flex flex-col items-center gap-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="QR Code Pix" className="h-64 w-64 rounded-2xl bg-surface p-2" /> : <div className="h-64 w-64 animate-pulse rounded-2xl bg-sand-dark" />}
      <button
        className="btn-ghost w-full"
        onClick={async () => { await navigator.clipboard.writeText(brcode); setCopied(true); setTimeout(() => setCopied(false), 2500); }}
      >
        {copied ? "Copiado!" : "Copiar Pix copia e cola"}
      </button>
    </div>
  );
}
