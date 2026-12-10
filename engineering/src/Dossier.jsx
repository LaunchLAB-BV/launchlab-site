import { useState } from "react";
import { FileText, Download } from "lucide-react";
import { api } from "./api.js";
import { useApp, Modal, Veld, Tekst, Keuze, Badge, AiKnop, BronLabel, Md, Revisies, datumTijd } from "./ui.jsx";

const AUTO = { risico: "risico", normen: "scope", veiligheid: "veiligheid", berekeningen: "berekeningen", verificatie: "eisen" };

function DocModal({ ctx, onderdeel, doc, onSluit }) {
  const { gebruiker, toon } = useApp();
  const [d, setD] = useState(doc || { dossierId: onderdeel.id, titel: onderdeel.titel, inhoud: "", status: "concept", locatie: "" });
  const [voorbeeld, setVoorbeeld] = useState(false); const [bezig, setBezig] = useState(false); const [bron, setBron] = useState(null);
  const ai = async () => { setBezig(true); try { const r = await api(`/api/projecten/${ctx.p.id}/ai/document/${onderdeel.id}`, { method: "POST" }); setD({ ...d, inhoud: r.inhoud }); setBron(r); } catch (e) { toon(e.message, true); } setBezig(false); };
  const bewaar = async (extra = {}) => { const body = { ...d, ...extra }; const r = doc ? await ctx.bewaar(doc, body) : await ctx.nieuw("document", body); if (r) onSluit(); };
  const magKeuren = ["reviewer", "beheerder"].includes(gebruiker.rol);
  return (
    <Modal titel={onderdeel.titel} onSluit={onSluit} breed>
      <div className="kolom">
        <div className="rij"><small>{onderdeel.ref}</small>{doc && <><Badge soort={doc.status}>{doc.status}</Badge><small>{doc.nummer} v{doc.versie}</small></>}{doc?.goedgekeurdDoor && <small>goedgekeurd door {doc.goedgekeurdDoor}, {datumTijd(doc.goedgekeurdOp)}</small>}</div>
        <Veld label="Externe locatie (optioneel)" hint="Bijv. tekeningnummer, PDM-pad of bestandsnaam, als de inhoud buiten deze app staat"><Tekst waarde={d.locatie} set={(v) => setD({ ...d, locatie: v })} /></Veld>
        <div className="rij">{!ctx.leesrecht && <AiKnop onClick={ai} bezig={bezig}>{onderdeel.id === "verklaring" ? "Concept uit sjabloon" : "Concept laten schrijven"}</AiKnop>}{bron && <BronLabel {...bron} />}<span className="ruimte" />
          <button className="knop klein" onClick={() => setVoorbeeld(!voorbeeld)}>{voorbeeld ? "Bewerken" : "Voorbeeld"}</button></div>
        {voorbeeld ? <div className="kaart"><Md tekst={d.inhoud} /></div>
          : <textarea className="code" value={d.inhoud} onChange={(e) => setD({ ...d, inhoud: e.target.value })} placeholder="Markdown. [AANVULLEN: …] markeert wat nog ontbreekt." disabled={ctx.leesrecht} />}
        {/\[AANVULLEN/.test(d.inhoud) && <small style={{ color: "var(--oranje)" }}>Er staan nog [AANVULLEN]-markeringen in de tekst.</small>}
        <div className="rij">
          {!ctx.leesrecht && <button className="knop" onClick={() => bewaar()}>Opslaan als concept</button>}
          {!ctx.leesrecht && <button className="knop" onClick={() => bewaar({ status: "ter review" })}>Ter review aanbieden</button>}
          {doc && magKeuren && doc.status === "ter review" && <button className="knop primair" onClick={() => bewaar({ status: "goedgekeurd" })}>Goedkeuren</button>}
        </div>
        {doc && <Revisies id={doc.id} />}
      </div>
    </Modal>
  );
}

export function Dossier({ ctx }) {
  const { v, p } = ctx; const { ga } = useApp();
  const docs = v.items.filter((i) => i.soort === "document");
  const [open, setOpen] = useState(null);
  return (
    <>
      <div className="rij" style={{ marginBottom: 12 }}><p className="muted ruimte">Structuur volgens {p.regime === "MVO" ? "Machineverordening (EU) 2023/1230 bijlage IV" : "Machinerichtlijn 2006/42/EG bijlage VII"}. Onderdelen met “automatisch” worden uit de modules gegenereerd. Bewaar het dossier minimaal 10 jaar.</p>
        <a className="knop primair" href={`/api/projecten/${p.id}/dossier.html`} target="_blank" rel="noreferrer"><Download size={15} />Volledig dossier openen</a></div>
      <div className="tabelwrap"><table className="tabel"><thead><tr><th>#</th><th>Onderdeel</th><th>Verwijzing</th><th>Status</th><th /></tr></thead><tbody>
        {v.dossier.map((o, i) => {
          const doc = docs.find((d) => d.dossierId === o.id);
          const auto = AUTO[o.bron];
          return <tr key={o.id}><td>{i + 1}</td><td>{o.titel}{doc?.locatie && <div><small>{doc.locatie}</small></div>}</td><td><small>{o.ref}</small></td>
            <td>{auto ? <Badge soort="grijs">automatisch</Badge> : doc ? <Badge soort={doc.status}>{doc.status}</Badge> : <Badge soort="rood">ontbreekt</Badge>}</td>
            <td>{auto ? <button className="knop klein" onClick={() => ga(`/project/${p.id}/${auto}`)}>Naar module</button> : <button className="knop klein" onClick={() => setOpen({ o, doc })}><FileText size={13} />{doc ? "Openen" : "Opstellen"}</button>}</td></tr>;
        })}
      </tbody></table></div>
      {open && <DocModal ctx={ctx} onderdeel={open.o} doc={open.doc} onSluit={() => setOpen(null)} />}
    </>
  );
}
