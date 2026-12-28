import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(3333),
  APP_URL: z.string().url().default("http://localhost:3000"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET precisa de 32+ caracteres"),
  DATABASE_URL: z.string().default("postgres://omt:omt@localhost:5432/omt"),
  BIPA_MODE: z.enum(["mock", "live"]).default("mock"),
  BIPA_API_BASE_URL: z.string().url().default("https://api.bipa.app/v1/business"),
  BIPA_BUSINESS_API_KEY: z.string().default(""),
  BIPA_BUSINESS_ACCOUNT_ID: z.string().default(""),
  BIPA_WEBHOOK_SECRET: z.string().default(""),
  BILLING_MODE: z.enum(["pix_automatico", "pix_cobranca"]).default("pix_automatico"),
  GRACE_DAYS: z.coerce.number().int().min(0).default(5),
  // Aulas online por assinatura. Desligadas desde 28/12/2026: o site vende so os atendimentos. LESSONS=1 religa.
  LESSONS: z.string().default("").transform((v) => v === "1"),
  // E-mail transacional (https://resend.com). Sem chave, os e-mails so aparecem no log.
  RESEND_API_KEY: z.string().default(""),
  EMAIL_FROM: z.string().default("O Musico Terapeuta <contato@omusicoterapeuta.com.br>"),
  EMAIL_REPLY_TO: z.string().default(""),
  SUPPORT_WHATSAPP: z.string().default(""),
  // Chave para criptografar segredos salvos pelo admin (openssl rand -hex 32). Sem ela, deriva do JWT_SECRET.
  SETTINGS_ENCRYPTION_KEY: z.string().default(""),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(8).optional(),
});

export type Env = z.infer<typeof schema>;

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const env = schema.parse(source);
  if (env.BIPA_MODE === "live") {
    for (const k of ["BIPA_BUSINESS_API_KEY", "BIPA_BUSINESS_ACCOUNT_ID"] as const) {
      if (!env[k]) throw new Error(`${k} e obrigatorio com BIPA_MODE=live`);
    }
  }
  return env;
}
