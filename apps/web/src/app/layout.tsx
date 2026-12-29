import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import { Header } from "@/components/header";
import { AmbientSound } from "@/components/ambient-sound";
import { Analytics } from "@/components/analytics";
import { WhatsAppButton } from "@/components/whatsapp";
import { DemoBanner } from "@/components/demo-banner";
import { LESSONS } from "@/lib/features";
import Link from "next/link";
import "./globals.css";

const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: { default: "O Músico Terapeuta | Guilherme Camargo", template: "%s | O Músico Terapeuta" },
  description: LESSONS
    ? "Aulas e práticas de musicoterapia com Guilherme Camargo. Assinatura mensal, trimestral ou anual via Pix."
    : "Musicoterapia, iniciação musical e supervisão com Guilherme Camargo. Contrate online, por Pix, e combine o horário pelo WhatsApp.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  openGraph: { locale: "pt_BR", type: "website", siteName: "O Músico Terapeuta" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${fraunces.variable} ${inter.variable}`}>
      <body className="overflow-x-clip font-sans">
        <DemoBanner />
        <Header />
        <main className="mx-auto max-w-6xl px-5">{children}</main>
        <footer className="mx-auto max-w-6xl border-t border-ink/10 px-5 pb-24 pt-10 text-sm text-ink/60">
          <p>© {new Date().getFullYear()} O Músico Terapeuta · Guilherme Camargo</p>
          <p className="mt-1">Pagamentos via Pix processados pela Bipa. Cancele quando quiser.</p>
          <p className="mt-3 flex flex-wrap gap-4"><Link href="/atendimentos" className="hover:text-ink">Atendimentos</Link><Link href="/contrato" className="hover:text-ink">Meu contrato mensal</Link><Link href="/termos" className="hover:text-ink">Termos de uso</Link><Link href="/privacidade" className="hover:text-ink">Privacidade</Link>{!LESSONS && <Link href="/admin" className="hover:text-ink">Acesso do Guilherme</Link>}</p>
        </footer>
        <AmbientSound />
        <WhatsAppButton />
        <Analytics />
      </body>
    </html>
  );
}
