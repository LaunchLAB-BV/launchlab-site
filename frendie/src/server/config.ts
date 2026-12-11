/** Runtime configuration: no credentials are needed while building the image. */
export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigurationError";
  }
}

const production = () => process.env.NODE_ENV === "production";

function positiveInteger(name: string, fallback: number, maximum = 36500): number {
  const value = process.env[name]?.trim();
  if (!value) return fallback;
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 1 || Number(value) > maximum) {
    throw new ConfigurationError(`${name} moet een positief geheel getal van maximaal ${maximum} zijn.`);
  }
  return Number(value);
}

function booleanValue(name: string, fallback = false): boolean {
  const value = process.env[name]?.trim();
  if (!value) return fallback;
  if (value !== "true" && value !== "false") throw new ConfigurationError(`${name} moet true of false zijn.`);
  return value === "true";
}

export function isLoopbackUrl(url: URL): boolean {
  return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

function appUrl(): string {
  const value = process.env.APP_URL?.trim();
  if (!value && production()) throw new ConfigurationError("APP_URL ontbreekt voor de productiebuild.");
  let url: URL;
  try { url = new URL(value || "http://localhost:3000"); }
  catch { throw new ConfigurationError("APP_URL moet een volledige HTTP- of HTTPS-URL zijn."); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new ConfigurationError("APP_URL moet alleen een HTTP- of HTTPS-origin bevatten, zonder pad of inloggegevens.");
  }
  if (production() && url.protocol !== "https:" && !isLoopbackUrl(url)) {
    throw new ConfigurationError("APP_URL vereist HTTPS buiten localhost. Gebruik een HTTPS-proxy voor de publieke app.");
  }
  return url.origin;
}

function mailTransport(): "dev-outbox" | "smtp" | "none" {
  const value = process.env.MAIL_TRANSPORT?.trim() || (production() ? "smtp" : "dev-outbox");
  if (value !== "dev-outbox" && value !== "smtp" && value !== "none") throw new ConfigurationError("MAIL_TRANSPORT moet smtp, dev-outbox of none zijn.");
  return value;
}

export const config = {
  appUrl,
  demoMode: () => booleanValue("DEMO_MODE"),
  /**
   * Openbare demo zonder e-mail (expliciete opt-in): nieuwe accounts zijn direct bevestigd,
   * er wordt geen mail verstuurd en de knop "Bekijk de demo" staat op de inlogpagina.
   * Niet bedoeld voor echte deelnemers: wachtwoordherstel werkt dan niet.
   */
  publicDemo: () => booleanValue("DEMO_PUBLIC"),
  chatRetentionDays: () => positiveInteger("CHAT_RETENTION_DAYS", 30),
  reportEvidenceRetentionDays: () => positiveInteger("REPORT_EVIDENCE_RETENTION_DAYS", 180),
  sessionDays: () => positiveInteger("SESSION_DAYS", 14, 365),
  mailTransport,
  smtpPort: () => positiveInteger("SMTP_PORT", 587, 65535),
  secureCookies: () => new URL(appUrl()).protocol === "https:",
  devOutboxEnabled: () => mailTransport() === "dev-outbox" && (
    !production() || (booleanValue("ALLOW_DEV_OUTBOX_IN_PRODUCTION") && isLoopbackUrl(new URL(appUrl())))
  ),
};

/** Fail readiness for a broken setup; never probe or send to an external provider here. */
export function validateRuntimeConfiguration(): void {
  appUrl();
  config.demoMode();
  config.chatRetentionDays();
  config.reportEvidenceRetentionDays();
  config.sessionDays();
  booleanValue("ALLOW_DEV_OUTBOX_IN_PRODUCTION");
  booleanValue("SMTP_SECURE");

  booleanValue("DEMO_PUBLIC");
  if (mailTransport() === "none") {
    if (!config.publicDemo()) throw new ConfigurationError("MAIL_TRANSPORT=none is alleen toegestaan met DEMO_PUBLIC=true.");
  } else if (mailTransport() === "dev-outbox") {
    if (!config.devOutboxEnabled()) throw new ConfigurationError("Het ontwikkelpostvak is alleen toegestaan in ontwikkeling of expliciet op localhost.");
  } else {
    config.smtpPort();
    if (!process.env.SMTP_HOST?.trim()) throw new ConfigurationError("SMTP_HOST ontbreekt voor e-mailverzending.");
    if (Boolean(process.env.SMTP_USER) !== Boolean(process.env.SMTP_PASS)) {
      throw new ConfigurationError("Vul SMTP_USER en SMTP_PASS samen in, of laat beide leeg voor een relay zonder authenticatie.");
    }
  }

  const vapid = [process.env.VAPID_SUBJECT, process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY].map(Boolean);
  if (vapid.some(Boolean) && !vapid.every(Boolean)) throw new ConfigurationError("Vul alle drie VAPID-velden in of laat ze allemaal leeg.");
  if (Boolean(process.env.OPENAI_API_KEY) !== Boolean(process.env.OPENAI_MODEL)) {
    throw new ConfigurationError("Vul OPENAI_API_KEY en OPENAI_MODEL samen in of laat beide leeg.");
  }
}
