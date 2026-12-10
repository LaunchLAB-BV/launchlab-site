// Gated engineeringproces: per fase automatische criteria (uit de projectdata) plus een handmatige checklist.
// Vrijgave van een gate vereist een reviewer die niet zelf de vrijgave heeft aangevraagd (vier-ogenprincipe).
import { FASEN, dossierStructuur, toepasselijkheid } from "./kennis.js";
import { risico, plVoldoet } from "./calc.js";

export const FASE_IDS = FASEN.map((f) => f.id);
export const faseIndex = (id) => FASE_IDS.indexOf(id);

const c = (ok, tekst, aantal) => ({ ok: Boolean(ok), tekst, ...(aantal !== undefined ? { aantal } : {}) });

/** Projectstatistiek die in criteria, dashboard en AI-context gebruikt wordt. */
export function analyse(project, items) {
  const van = (s) => items.filter((i) => i.soort === s);
  const eisen = van("eis"), gevaren = van("gevaar"), sfs = van("veiligheidsfunctie"), calcs = van("berekening"), docs = van("document"), ecr = van("wijziging"), acties = van("actie");
  const metRisico = gevaren.map((g) => ({ g, voor: risico(g.risicoVoor), na: risico(g.risicoNa) }));
  const sfStatus = sfs.map((s) => ({ s, ok: plVoldoet(s.plBehaald, s.plr) }));
  const dossier = dossierStructuur(project.regime || toepasselijkheid(project.kenmerken, project.datumInHandel).regime, { nietVoltooid: project.kenmerken?.nietVoltooid });
  const handmatig = dossier.filter((d) => !d.bron || d.bron === "verklaring");
  const docVoor = (id) => docs.find((d) => d.dossierId === id);
  return {
    eisen: { totaal: eisen.length, zonderVerificatie: eisen.filter((e) => !e.verificatie).length, geverifieerd: eisen.filter((e) => e.status === "geverifieerd").length, afgekeurd: eisen.filter((e) => e.status === "afgekeurd").length },
    gevaren: {
      totaal: gevaren.length,
      ongeschat: metRisico.filter((x) => !x.voor).length,
      hoogZonderMaatregel: metRisico.filter((x) => x.voor && x.voor.niveau !== "laag" && !(x.g.maatregelen || []).length).length,
      restHoog: metRisico.filter((x) => (x.na || x.voor)?.niveau === "hoog").length,
      zonderRestschatting: metRisico.filter((x) => (x.g.maatregelen || []).length && !x.na).length,
      sfNodig: gevaren.filter((g) => (g.maatregelen || []).some((m) => m.stap === "veiligheidsfunctie")).length,
      sfOntbreekt: gevaren.filter((g) => (g.maatregelen || []).some((m) => m.stap === "veiligheidsfunctie") && !sfs.some((s) => (s.gevaren || []).includes(g.id))).length,
      niveaus: ["hoog", "middel", "laag"].map((n) => ({ niveau: n, voor: metRisico.filter((x) => x.voor?.niveau === n).length, na: metRisico.filter((x) => (x.na || x.voor)?.niveau === n).length })),
    },
    veiligheid: { totaal: sfs.length, voldoet: sfStatus.filter((x) => x.ok).length, nietGevalideerd: sfs.filter((s) => s.validatie !== "gevalideerd").length },
    berekeningen: { totaal: calcs.length, beoordeeld: calcs.filter((x) => x.review === "goedgekeurd").length, voldoetNiet: calcs.filter((x) => x.oordeel === "voldoet niet").length },
    dossier: {
      onderdelen: dossier.length,
      handmatig: handmatig.length,
      goedgekeurd: handmatig.filter((d) => docVoor(d.id)?.status === "goedgekeurd").length,
      ontbrekend: handmatig.filter((d) => !docVoor(d.id)).map((d) => d.titel),
    },
    wijzigingen: { open: ecr.filter((w) => !["afgerond", "afgewezen"].includes(w.status)).length, totaal: ecr.length },
    acties: { open: acties.filter((a) => a.status !== "gereed").length },
  };
}

/** Automatische gate-criteria per fase. */
export function criteria(project, items) {
  const a = analyse(project, items);
  const d = project;
  const gates = d.gates || {};
  const eerdereOk = (fase) => FASE_IDS.slice(0, faseIndex(fase)).every((f) => gates[f]?.status === "goedgekeurd");
  return {
    intake: [
      c(d.beoogdGebruik?.trim(), "Beoogd gebruik beschreven"),
      c(d.misbruik?.trim(), "Redelijkerwijs voorzienbaar misbruik beschreven"),
      c(d.grenzen?.trim(), "Grenzen van de machine (ruimte, tijd, gebruik) vastgelegd"),
      c(d.datumInHandel, "Geplande datum in de handel brengen / ingebruikname bekend (bepaalt MRL of MVO)"),
    ],
    eisen: [
      c(d.kenmerkenIngevuld, "Toepasselijkheidsvragen beantwoord"),
      c(a.eisen.totaal > 0, "Eisen vastgelegd", a.eisen.totaal),
      c(a.eisen.totaal > 0 && a.eisen.zonderVerificatie === 0, "Elke eis heeft een verificatiemethode", a.eisen.zonderVerificatie),
    ],
    concept: [
      c(d.conceptOmschrijving?.trim(), "Conceptomschrijving en ontwerpkeuzes vastgelegd"),
    ],
    risico: [
      c(a.gevaren.totaal > 0, "Gevaren geïdentificeerd", a.gevaren.totaal),
      c(a.gevaren.totaal > 0 && a.gevaren.ongeschat === 0, "Elk gevaar heeft een risicoschatting", a.gevaren.ongeschat),
      c(a.gevaren.hoogZonderMaatregel === 0, "Elk middel/hoog risico heeft maatregelen", a.gevaren.hoogZonderMaatregel),
      c(a.gevaren.zonderRestschatting === 0, "Restrisico geschat na maatregelen", a.gevaren.zonderRestschatting),
      c(a.gevaren.restHoog === 0, "Geen hoog restrisico", a.gevaren.restHoog),
    ],
    veiligheid: [
      c(a.gevaren.sfOntbreekt === 0, "Elke maatregel 'veiligheidsfunctie' is gekoppeld aan een gespecificeerde functie", a.gevaren.sfOntbreekt),
      c(a.veiligheid.voldoet === a.veiligheid.totaal, "Voor elke veiligheidsfunctie geldt PL ≥ PLr", a.veiligheid.totaal - a.veiligheid.voldoet),
    ],
    detail: [
      c(a.berekeningen.totaal > 0, "Berekeningen vastgelegd", a.berekeningen.totaal),
      c(a.berekeningen.voldoetNiet === 0, "Geen berekening met oordeel 'voldoet niet'", a.berekeningen.voldoetNiet),
      c(a.berekeningen.beoordeeld === a.berekeningen.totaal, "Alle berekeningen beoordeeld door tweede persoon", a.berekeningen.totaal - a.berekeningen.beoordeeld),
    ],
    verificatie: [
      c(a.eisen.totaal > 0 && a.eisen.geverifieerd === a.eisen.totaal, "Alle eisen geverifieerd", a.eisen.totaal - a.eisen.geverifieerd),
      c(a.veiligheid.nietGevalideerd === 0, "Alle veiligheidsfuncties gevalideerd (EN ISO 13849-2)", a.veiligheid.nietGevalideerd),
    ],
    dossier: [
      c(a.dossier.ontbrekend.length === 0, "Alle dossieronderdelen aanwezig", a.dossier.ontbrekend.length),
      c(a.dossier.goedgekeurd === a.dossier.handmatig, "Dossierdocumenten goedgekeurd", a.dossier.handmatig - a.dossier.goedgekeurd),
    ],
    vrijgave: [
      c(a.wijzigingen.open === 0, "Geen openstaande wijzigingsverzoeken", a.wijzigingen.open),
      c(eerdereOk("vrijgave"), "Alle voorgaande gates goedgekeurd"),
    ],
  };
}

/** Kan deze fase ter goedkeuring worden aangeboden? */
export function gateKlaar(project, items, fase) {
  const cr = criteria(project, items)[fase] || [];
  const checklist = FASEN.find((f) => f.id === fase)?.checklist || [];
  const afgevinkt = project.gates?.[fase]?.checklist || {};
  const open = [...cr.filter((x) => !x.ok).map((x) => x.tekst), ...checklist.filter((t) => !afgevinkt[t])];
  return { klaar: open.length === 0, open };
}

/** Bij een goedgekeurde wijziging: gates vanaf de vroegst geraakte fase heropenen. */
export function heropen(gates, vanafFase, reden) {
  const i = faseIndex(vanafFase);
  const uit = { ...gates };
  for (const f of FASE_IDS.slice(i)) {
    if (uit[f]?.status === "goedgekeurd" || uit[f]?.status === "aangevraagd") uit[f] = { ...uit[f], status: "heropend", reden };
  }
  return uit;
}

/** Huidige fase = eerste fase die nog niet is goedgekeurd. */
export function huidigeFase(gates) {
  return FASE_IDS.find((f) => gates?.[f]?.status !== "goedgekeurd") || "vrijgave";
}
