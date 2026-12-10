// Minimale, veilige Markdown-weergave (koppen, lijsten, vet/cursief, code, tabellen, alinea's).
// Wordt door de frontend en door de server (dossier-export) gebruikt. Alle invoer wordt eerst ge-escaped.
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const inline = (s) => esc(s)
  .replace(/`([^`]+)`/g, "<code>$1</code>")
  .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>")
  .replace(/\[AANVULLEN:([^\]]*)\]/g, '<mark>[AANVULLEN:$1]</mark>');

export function markdown(md) {
  const regels = String(md ?? "").replace(/\r/g, "").split("\n");
  const uit = [];
  let lijst = null, tabel = null, alinea = [];
  const sluitAlinea = () => { if (alinea.length) { uit.push(`<p>${alinea.map(inline).join("<br>")}</p>`); alinea = []; } };
  const sluitLijst = () => { if (lijst) { uit.push(`</${lijst}>`); lijst = null; } };
  const sluitTabel = () => {
    if (!tabel) return;
    const rijen = tabel.filter((r) => !/^\s*\|?\s*:?-{2,}/.test(r)).map((r) => r.replace(/^\s*\||\|\s*$/g, "").split("|").map((c) => c.trim()));
    const [kop, ...rest] = rijen;
    uit.push(`<table><thead><tr>${kop.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${rest.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
    tabel = null;
  };
  let code = null;
  for (const r of regels) {
    if (r.startsWith("```")) { if (code) { uit.push(`<pre><code>${esc(code.join("\n"))}</code></pre>`); code = null; } else { sluitAlinea(); sluitLijst(); sluitTabel(); code = []; } continue; }
    if (code) { code.push(r); continue; }
    const kop = r.match(/^(#{1,4})\s+(.*)/);
    const ul = r.match(/^\s*[-*]\s+(.*)/);
    const ol = r.match(/^\s*\d+[.)]\s+(.*)/);
    if (/^\s*\|.*\|\s*$/.test(r)) { sluitAlinea(); sluitLijst(); (tabel ||= []).push(r); continue; }
    sluitTabel();
    if (kop) { sluitAlinea(); sluitLijst(); uit.push(`<h${kop[1].length}>${inline(kop[2])}</h${kop[1].length}>`); }
    else if (ul || ol) {
      sluitAlinea(); const soort = ul ? "ul" : "ol";
      if (lijst !== soort) { sluitLijst(); uit.push(`<${soort}>`); lijst = soort; }
      uit.push(`<li>${inline((ul || ol)[1])}</li>`);
    } else if (!r.trim()) { sluitAlinea(); sluitLijst(); }
    else { sluitLijst(); alinea.push(r); }
  }
  if (code) uit.push(`<pre><code>${esc(code.join("\n"))}</code></pre>`);
  sluitAlinea(); sluitLijst(); sluitTabel();
  return uit.join("\n");
}
