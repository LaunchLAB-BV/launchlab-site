// Eén sessie voor alle modules: de server zet een HttpOnly-cookie bij het inloggen.
// Het token wordt daarnaast in sessionStorage bewaard voor API-clients die een Bearer-header sturen.
const API = "/api/workspace";

export const ROL_NAAM = {
  management: "Management", binnendienst: "Binnendienst", werkvoorbereiding: "Werkvoorbereiding",
  buitendienst: "Buitendienst", klant: "Klant",
};

export async function haalSessie() {
  const r = await fetch(`${API}/sessie`, { credentials: "same-origin", cache: "no-store" });
  if (!r.ok) throw new Error(`Server antwoordt niet (HTTP ${r.status})`);
  return (await r.json()).user || null;
}

export async function haalPubliek() {
  const r = await fetch(`${API}/public`).catch(() => null);
  return r?.ok ? r.json() : { demoAccounts: false, demo: [] };
}

export async function inloggen(email, password) {
  const r = await fetch(`${API}/login`, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.fout || "Inloggen mislukt");
  try { sessionStorage.setItem("cw-token", d.token); } catch { /* privémodus */ }
  return haalSessie();
}

export async function uitloggen() {
  await fetch(`${API}/logout`, { method: "POST", credentials: "same-origin" }).catch(() => {});
  try { sessionStorage.removeItem("cw-token"); } catch { /* */ }
}

export function initialen(naam = "") {
  return naam.replace(/\(.*\)/, "").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";
}
