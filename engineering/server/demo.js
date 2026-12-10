// Demo-accounts en een voorbeeldproject. Alleen voor een demonstratieserver (DEMO_DATA=1).
export const DEMO_ACCOUNTS = [
  { naam: "Eva Engineer", email: "engineer@demo.local", rol: "engineer" },
  { naam: "Ruben Reviewer", email: "reviewer@demo.local", rol: "reviewer" },
  { naam: "Demo Beheer", email: "beheer@demo.local", rol: "beheerder" },
];

export function seedDemo(db, maakGebruiker, afleiden) {
  const pw = process.env.DEMO_PASSWORD || "ClearworkDemo2026!";
  const ids = {};
  for (const a of DEMO_ACCOUNTS) {
    const g = db.get("SELECT id FROM gebruikers WHERE email=?", a.email);
    ids[a.rol] = g ? g.id : maakGebruiker({ ...a, wachtwoord: pw });
  }
  if (db.get("SELECT id FROM projecten LIMIT 1")) return;
  const p = db.maakProject({
    code: "ENG-2026-001", naam: "Palletiseercel PC-200", klant: "Noordveld Food B.V.", fase: "intake", eigenaarId: ids.engineer,
    data: {
      machinetype: "Robotgestuurde palletiseercel", fabrikant: "Voorbeeld Machinebouw B.V.", fabrikantAdres: "Industrieweg 1, 9999 AA Voorbeeld",
      omschrijving: "Robotcel die dozen van een aanvoerband stapelt op europallets. Twee palletposities, toegang via vergrendelde deur en lichtscherm bij de palletuitvoer. Pneumatische grijper, remote support via VPN.",
      beoogdGebruik: "Automatisch palletiseren van dozen tot 25 kg in een droge productieomgeving, bediend door opgeleide operators; palletwissel met handpompwagen via de uitvoeropening.",
      misbruik: "Betreden van de cel via de palletopening terwijl de robot draait; overbruggen van de deurschakelaar bij storingen.",
      grenzen: "Celafmeting 4 × 5 m, 400 V 3-fase, perslucht 6 bar, omgevingstemperatuur 5-35 °C, levensduur 15 jaar, 2 ploegen.",
      datumInHandel: "2027-03-01", kenmerkenIngevuld: true,
      kenmerken: { bewegendeDelen: true, elektrisch: true, pneumatisch: true, robot: true, transport: true, netwerk: true, toegang: false, geluid: false },
      plaats: "Voorbeeld",
    },
  });
  const e = (tekst, bron, verificatie, categorie = "veiligheid") => db.maakItem(p.id, "eis", { tekst, bron, verificatie, categorie, prioriteit: "must", status: "concept" }, ids.engineer);
  e("De cel stapelt 12 dozen per minuut op europallets (1200 × 800 mm).", "klant", "FAT", "functioneel");
  e("Toegang tot het robotbereik is alleen mogelijk via een vergrendelde deur met slot (lockout).", "EN ISO 14119:2013", "inspectie");
  e("Het lichtscherm bij de palletuitvoer staat op minimaal de berekende veiligheidsafstand.", "EN ISO 13855:2010", "berekening");
  e("Remote toegang kan veiligheidsfuncties en veiligheidsparameters niet wijzigen.", "MVO bijlage III 1.1.9", "analyse", "cyber");
  const g = (d) => db.maakItem(p.id, "gevaar", afleiden("gevaar", { status: "concept", ...d }), ids.engineer);
  const h1 = g({ omschrijving: "Operator loopt via de palletuitvoer de cel in terwijl de robot beweegt.", groep: "mechanisch", levensfase: "Normaal bedrijf", zone: "Palletuitvoer", gevolg: "Stoten, beknelling, dodelijk letsel",
    risicoVoor: { Se: 4, Fr: 4, Pr: 3, Av: 3 }, maatregelen: [{ stap: "afscherming", omschrijving: "Hekwerk 2,0 m rondom, afstanden volgens EN ISO 13857", ref: "EN ISO 14120" }, { stap: "veiligheidsfunctie", omschrijving: "Lichtscherm met muting stopt robot (STO/SS1)", ref: "EN ISO 13849-1" }],
    risicoNa: { Se: 4, Fr: 2, Pr: 1, Av: 3 } });
  g({ omschrijving: "Vallende doos uit de grijper bij drukverlies.", groep: "mechanisch", levensfase: "Normaal bedrijf", zone: "Grijper", gevolg: "Kneuzing", risicoVoor: { Se: 2, Fr: 3, Pr: 2, Av: 3 } });
  db.maakItem(p.id, "veiligheidsfunctie", afleiden("veiligheidsfunctie", { naam: "SF1 Lichtscherm palletuitvoer → STO robot", omschrijving: "Onderbreking lichtscherm buiten muting stopt robotbeweging (stopcategorie 1).", S: "S2", F: "F2", P: "P1", categorie: "3", mttfd: 45, dc: 92, ccf: 70, gevaren: [h1.id], validatie: "open", status: "concept" }), ids.engineer);
  db.audit(ids.engineer, p.id, "voorbeeldproject aangemaakt");
}
