export interface Email { to: string; subject: string; html: string; text: string; idempotencyKey?: string }
export interface Mailer { send(e: Email): Promise<void> }

/** Resend: POST https://api.resend.com/emails (https://resend.com/docs/api-reference/emails/send-email) */
export class ResendMailer implements Mailer {
  constructor(private apiKey: string, private from: string, private replyTo?: string) {}
  async send(e: Email) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        ...(e.idempotencyKey ? { "Idempotency-Key": e.idempotencyKey.slice(0, 256) } : {}),
      },
      body: JSON.stringify({ from: this.from, to: [e.to], subject: e.subject, html: e.html, text: e.text, ...(this.replyTo ? { reply_to: this.replyTo } : {}) }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text().catch(() => "")}`);
  }
}

/** Desenvolvimento e testes: guarda em memoria e escreve no log. */
export class MemoryMailer implements Mailer {
  sent: Email[] = [];
  constructor(private log = true) {}
  async send(e: Email) {
    this.sent.push(e);
    if (this.log) console.log(`[email] para=${e.to} assunto="${e.subject}"\n${e.text}\n`);
  }
}
