// Afdrukbaar technisch dossier (HTML → via de browser als PDF op te slaan).
import { esc, markdown } from "../src/markdown.js";

const tabel = (kop, rijen) => rijen.length
  ? `<table><thead><tr>${kop.map((k) => `<th>${esc(k)}</th>`).join("")}</tr></thead><tbody>${rijen.map((r) => `<tr>${r.map((c) => `<td>${c ?? ""}</td>`).join("")}</tr>`).join("")}</tbody></table>`
  : "<p><em>Geen gegevens.</em></p>";
const datum = (d) => (d ? new Date(d).toLocaleDateString("nl-NL") : "");
const schat = (r) => (r ? `Se${r.Se} Fr${r.Fr} Pr${r.Pr} Av${r.Av}` : "");

export function verklaringTekst({ project: p, toepasselijkheid: t }, K) {
  const mvo = t.regime === "MVO";
  const nietVoltooid = p.kenmerken?.nietVoltooid;
  const wet = t.wetgeving.map((w) => K.WETGEVING.find((x) => x.id === w.id)).filter((w) => w && w.soort !== "nationaal");
  const normen = [...t.normen, ...(p.normenExtra || [])];
  return `# ${nietVoltooid ? "Verklaring van inbouw" : mvo ? "EU-conformiteitsverklaring" : "EG-verklaring van overeenstemming"} (CONCEPT)

**Fabrikant:** ${p.fabrikant || "[AANVULLEN: naam fabrikant]"}
**Adres:** ${p.fabrikantAdres || "[AANVULLEN: adres]"}

**Machine:** ${p.naam}
**Type / model:** ${p.machinetype || "[AANVULLEN: type]"}
**Serienummer:** ${p.serienummer || "[AANVULLEN: serienummer]"}

Deze verklaring wordt verstrekt onder de uitsluitende verantwoordelijkheid van de fabrikant.

${nietVoltooid ? "De niet voltooide machine mag niet in bedrijf worden gesteld voordat de machine waarin zij wordt ingebouwd in overeenstemming is verklaard." : "De hierboven beschreven machine is in overeenstemming met de toepasselijke harmonisatiewetgeving van de Unie:"}

${wet.map((w) => `- ${w.code} — ${w.titel}`).join("\n")}

**Toegepaste (geharmoniseerde) normen:**

${normen.map((n) => `- ${n.code}`).join("\n")}

${p.aangemeldeInstantie ? `**Aangemelde instantie:** ${p.aangemeldeInstantie}\n` : ""}
**Persoon gemachtigd om het technisch dossier samen te stellen:** ${p.ondertekenaar || "[AANVULLEN]"}

${p.plaats || "[AANVULLEN: plaats]"}, [AANVULLEN: datum]

[AANVULLEN: naam en functie ondertekenaar]

_Concept gegenereerd door Clearwork Engineering. Controleer de inhoud tegen ${mvo ? "bijlage V van Verordening (EU) 2023/1230" : "bijlage II van Richtlijn 2006/42/EG"} voor ondertekening._`;
}

export function dossierHtml(v, K) {
  const { project: p, items, toepasselijkheid: t, dossier, analyse: a } = v;
  const van = (s) => items.filter((i) => i.soort === s);
  const docs = van("document");
  const wet = t.wetgeving.map((w) => { const x = K.WETGEVING.find((y) => y.id === w.id); return [esc(x?.code), esc(x?.titel), esc(w.reden)]; });
  const sectie = (id, titel, inhoud) => `<section id="${id}"><h2>${esc(titel)}</h2>${inhoud}</section>`;
  const gevaren = van("gevaar").map((g) => [esc(g.nummer), esc(g.levensfase), `${esc(g.omschrijving)}<br><small>${esc(g.zone || "")} — ${esc(g.gevolg || "")}</small>`,
    `${esc(schat(g.risicoVoor))}<br><b class="n-${esc(g.niveauVoor)}">${esc(g.niveauVoor || "")}</b>`,
    (g.maatregelen || []).map((m) => `• ${esc(m.omschrijving)} <small>(${esc(m.ref || m.stap)})</small>`).join("<br>"),
    `${esc(schat(g.risicoNa))}<br><b class="n-${esc(g.niveauNa)}">${esc(g.niveauNa || "")}</b>`]);
  const inhoudDoc = (d) => {
    if (d.bron === "verklaring" && !docs.find((x) => x.dossierId === d.id)) return markdown(verklaringTekst(v, K));
    const doc = docs.find((x) => x.dossierId === d.id);
    if (doc) return `<p class="meta">${esc(doc.nummer)} · status: ${esc(doc.status)}${doc.goedgekeurdDoor ? ` · goedgekeurd door ${esc(doc.goedgekeurdDoor)} op ${datum(doc.goedgekeurdOp)}` : ""}${doc.locatie ? ` · locatie: ${esc(doc.locatie)}` : ""}</p>${markdown(doc.inhoud || "")}`;
    if (d.bron === "risico") return `<p>Zie hoofdstuk Risicobeoordeling.</p>`;
    if (d.bron === "normen") return `<p>Zie hoofdstuk Wetgeving en normen.</p>`;
    if (d.bron === "veiligheid") return `<p>Zie hoofdstuk Veiligheidsfuncties.</p>`;
    if (d.bron === "berekeningen") return `<p>Zie hoofdstuk Berekeningen.</p>`;
    if (d.bron === "verificatie") return `<p>Zie hoofdstuk Eisen en verificatie.</p>`;
    return `<p class="ontbreekt">Ontbreekt nog.</p>`;
  };
  return `<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><title>Technisch dossier ${esc(p.code)} — ${esc(p.naam)}</title>
<style>
body{font-family:Inter,Arial,sans-serif;color:#10312D;max-width:1000px;margin:0 auto;padding:32px;font-size:13px;line-height:1.5}
h1{font-size:28px;margin:0}h2{border-bottom:3px solid #FFDA43;padding-bottom:4px;margin-top:40px;page-break-after:avoid}
table{border-collapse:collapse;width:100%;margin:8px 0}th,td{border:1px solid #D8E3DD;padding:5px 7px;text-align:left;vertical-align:top}th{background:#F4F7F2}
.kop{border-left:8px solid #FFDA43;padding-left:16px;margin-bottom:24px}.meta{color:#657975;font-size:12px}small{color:#657975}
.n-hoog{color:#b42318}.n-middel{color:#b54708}.n-laag{color:#067647}.ontbreekt{color:#b42318}mark{background:#FFDA43}
section{page-break-inside:auto}@media print{body{padding:0}h2{page-break-before:auto}}
</style></head><body>
<div class="kop"><p class="meta">Technisch dossier · ${t.regime === "MVO" ? "Machineverordening (EU) 2023/1230 bijlage IV" : "Machinerichtlijn 2006/42/EG bijlage VII"}</p>
<h1>${esc(p.naam)}</h1><p>${esc(p.code)} · ${esc(p.klant || "")} · ${esc(p.machinetype || "")}<br>Gegenereerd ${datum(new Date())} · fase: ${esc(p.fase)}</p></div>
${sectie("inhoud", "Inhoud", `<ol>${dossier.map((d) => `<li>${esc(d.titel)} <small>(${esc(d.ref)})</small></li>`).join("")}</ol>`)}
${sectie("scope", "Beoogd gebruik en grenzen", `<h3>Beoogd gebruik</h3><p>${esc(p.beoogdGebruik || "")}</p><h3>Redelijkerwijs voorzienbaar misbruik</h3><p>${esc(p.misbruik || "")}</p><h3>Grenzen</h3><p>${esc(p.grenzen || "")}</p>`)}
${sectie("normen", "Wetgeving en normen", tabel(["Wetgeving", "Titel", "Reden"], wet) + tabel(["Norm", "Reden"], [...t.normen, ...(p.normenExtra || [])].map((n) => [esc(n.code), esc(n.reden)])) + (t.notities.length ? `<ul>${t.notities.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""))}
${sectie("eisen", "Eisen en verificatie", tabel(["Nr", "Eis", "Bron", "Verificatie", "Status", "Bewijs"], van("eis").map((e) => [esc(e.nummer), esc(e.tekst), esc(e.bron), esc(e.verificatie), esc(e.status), esc(e.bewijs || "")])))}
${sectie("risico", "Risicobeoordeling (EN ISO 12100)", `<p>Risicoschatting met de hybride methode (Se × (Fr+Pr+Av)). Gevaren: ${a.gevaren.totaal}; hoog restrisico: ${a.gevaren.restHoog}.</p>` + tabel(["Nr", "Levensfase", "Gevaarlijke situatie", "Risico vóór", "Maatregelen", "Restrisico"], gevaren))}
${sectie("veiligheid", "Veiligheidsfuncties (EN ISO 13849-1)", tabel(["Nr", "Functie", "PLr", "Cat.", "MTTFd", "DCavg", "PL", "Validatie"], van("veiligheidsfunctie").map((s) => [esc(s.nummer), `${esc(s.naam)}<br><small>${esc(s.omschrijving || "")}</small>`, esc(s.plr || ""), esc(s.categorie || ""), esc(s.mttfd ?? ""), esc(s.dc ?? ""), `<b class="${s.voldoet ? "n-laag" : "n-hoog"}">${esc(s.plBehaald || "—")}</b>`, esc(s.validatie || "open")])))}
${sectie("berekeningen", "Berekeningen", van("berekening").map((c) => `<h3>${esc(c.nummer)} ${esc(c.titel)}</h3><p class="meta">${esc(c.norm)} · beoordeling: ${esc(c.review)}${c.reviewDoor ? ` door ${esc(c.reviewDoor)}` : ""}</p>${tabel(["Invoer", "Waarde"], Object.entries(c.invoer || {}).map(([k, w]) => [esc(k), esc(w)]))}${tabel(["Resultaat", "Waarde"], Object.entries(c.resultaat || {}).map(([k, w]) => [esc(k), esc(w)]))}<p><b>Oordeel:</b> ${esc(c.oordeel)} — ${esc(c.samenvatting)}</p><ul>${(c.stappen || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ul>`).join("") || "<p><em>Geen berekeningen.</em></p>")}
${dossier.map((d, i) => sectie(`d-${d.id}`, `${i + 1}. ${d.titel}`, inhoudDoc(d))).join("\n")}
${sectie("wijzigingen", "Wijzigingshistorie", tabel(["Nr", "Titel", "Status", "Impact"], van("wijziging").map((w) => [esc(w.nummer), esc(w.titel), esc(w.status), esc(w.impact?.samenvatting || "")])))}
</body></html>`;
}
