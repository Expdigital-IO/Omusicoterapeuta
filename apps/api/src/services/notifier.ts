import { eq } from "drizzle-orm";
import type { DB } from "../db/client.js";
import { notifications, users } from "../db/schema.js";
import type { Email, Mailer } from "../lib/mailer.js";

type Logger = { warn: (o: unknown, m?: string) => void };

/** Envia cada aviso no maximo uma vez (chave unica em `notifications`). Falha de e-mail nunca quebra a cobranca. */
export class Notifier {
  constructor(private db: DB, private mailer: Mailer, public readonly appUrl: string, private log: Logger = console as unknown as Logger) {}

  async once(key: string, userId: string, template: string, build: (u: { name: string; email: string }) => Omit<Email, "to">) {
    try {
      const claimed = await this.db.insert(notifications).values({ key, userId, template }).onConflictDoNothing().returning();
      if (!claimed.length) return false;
      const [u] = await this.db.select().from(users).where(eq(users.id, userId));
      if (!u || u.email.endsWith("@removido.invalid")) return false;
      try {
        await this.mailer.send({ to: u.email, idempotencyKey: key, ...build(u) });
      } catch (err) {
        await this.db.update(notifications).set({ error: String(err) }).where(eq(notifications.key, key));
        this.log.warn({ key, err: String(err) }, "falha ao enviar e-mail");
      }
      return true;
    } catch (err) {
      this.log.warn({ key, err: String(err) }, "falha ao registrar notificacao");
      return false;
    }
  }

  /** Para e-mails que podem repetir (ex.: reset de senha): sem deduplicacao. */
  async direct(to: string, e: Omit<Email, "to">) {
    try { await this.mailer.send({ to, ...e }); } catch (err) { this.log.warn({ err: String(err) }, "falha ao enviar e-mail"); }
  }
}
