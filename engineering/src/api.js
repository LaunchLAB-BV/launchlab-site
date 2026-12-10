// Dunne fetch-wrapper: cookies gaan automatisch mee, fouten worden Error met de servermelding.
export async function api(url, { method = "GET", body } = {}) {
  const r = await fetch(url, { method, headers: body !== undefined ? { "content-type": "application/json" } : {}, body: body !== undefined ? JSON.stringify(body) : undefined, credentials: "same-origin" });
  const t = await r.text();
  let j; try { j = t ? JSON.parse(t) : null; } catch { j = t; }
  if (!r.ok) throw Object.assign(new Error(j?.fout || `Fout ${r.status}`), { status: r.status });
  return j;
}

/** Server-sent events via POST (copilot). Roept onData per bericht aan. */
export async function stream(url, body, onData) {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin" });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.fout || `Fout ${r.status}`); }
  const lezer = r.body.getReader(); const dec = new TextDecoder(); let buf = "";
  for (;;) {
    const { done, value } = await lezer.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    let i; while ((i = buf.indexOf("\n\n")) >= 0) { const blok = buf.slice(0, i); buf = buf.slice(i + 2); if (blok.startsWith("data: ")) onData(JSON.parse(blok.slice(6))); }
  }
}
