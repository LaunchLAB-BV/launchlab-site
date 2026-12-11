import { config } from "./config";
import type pg from "pg";

/**
 * Mailverzending.
 *  - dev-outbox: NIET verzonden; opgeslagen in dev_outbox en zichtbaar op /dev/postvak (alleen ontwikkeling).
 *  - smtp: verzending via nodemailer met SMTP_* variabelen. In deze MVP-omgeving niet end-to-end getest.
 */
export async function sendMail(db: pg.ClientBase, msg: { to: string; subject: string; text: string }) {
  const transport = config.mailTransport();
  if (transport === "none") {
    // Openbare demo zonder SMTP: bewust niets versturen en niets (ook geen links) bewaren.
    return { delivered: false as const, outbox: false as const };
  }
  if (transport === "dev-outbox") {
    if (!config.devOutboxEnabled()) {
      throw new Error("MAIL_TRANSPORT=dev-outbox is uitgeschakeld in productie. Configureer SMTP.");
    }
    await db.query("INSERT INTO dev_outbox (to_email, subject, body) VALUES ($1, $2, $3)", [
      msg.to,
      msg.subject,
      msg.text,
    ]);
    return { delivered: false as const, outbox: true as const };
  }
  const nodemailer = await import("nodemailer");
  const port = config.smtpPort();
  const t = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  await t.sendMail({ from: process.env.MAIL_FROM || "Frendie <noreply@frendie.eu>", ...msg });
  return { delivered: true as const, outbox: false as const };
}
