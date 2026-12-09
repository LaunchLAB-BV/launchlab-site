import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, BadgeCheck, CalendarClock, CalendarDays, CheckCircle2, CircleAlert, ClipboardCheck, FileText, Search, ShieldAlert, ShieldCheck, Truck, Users } from 'lucide-react';
const today = () => { const d = new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
const diffDays=(a,b)=>Math.round((new Date(b+'T12:00:00') - new Date(a+'T12:00:00'))/86400000);
export default function ComplianceCenter({ medewerkers, materieel, aanvragen, setRol }) {
  const [filter,setFilter]=useState('alles');
  const [zoek,setZoek]=useState('');
  const [alleenKritiek,setAlleenKritiek]=useState(false);
  const [toetsDatum,setToetsDatum]=useState(today());
  const now=toetsDatum;
  const rows=useMemo(()=>[
    ...medewerkers.filter(x=>x.actief).flatMap(x=>(x.certificaten||[]).map(c=>({...c,document:c.naam,naam:x.naam, bron:x.id, soort:'persoon',days:diffDays(now,c.verlooptOp||'2999-12-31'),type:'Personeel',sub:x.functie,icon:'persoon'}))),
    ...materieel.filter(x=>x.actief).flatMap(x=>(x.keuringen||[]).map(c=>({...c,document:c.naam,naam:x.naam, bron:x.id,soort:'machine',days:diffDays(now,c.verlooptOp||'2999-12-31'),type:'Materieel',sub:x.soort,icon:'machine'})))
  ].filter(x=>x.verlooptOp).sort((a,b)=>a.days-b.days),[medewerkers,materieel,now]);
  const found=rows.filter(x =>
    (filter==='alles'||(filter==='persoon'&&x.soort==='persoon')||(filter==='machine'&&x.soort==='machine')) &&
    (!alleenKritiek||x.days<=45) &&
    [x.naam,x.sub,x.document,x.type].some(v=>String(v||'').toLocaleLowerCase('nl-NL').includes(zoek.toLocaleLowerCase('nl-NL')))
  );
  const issues=rows.filter(x=>x.days<=45), overdue=rows.filter(x=>x.days<0);
  return <div className="cw-dashboard cw-compliance">
    <div className="cw-breadcrumb">CLEARWORK / INDUSTRIE SERVICE / COMPLIANCE</div>
    <div className="cw-page-intro"><div><h1>Veiligheid in <em>één oogopslag.</em></h1><p>Beoordeel certificaten en keuringen op de uitvoeringsdatum, niet alleen op vandaag.</p></div><div className="cw-compliance-actions"><label className="cw-date-label">Uitvoeringsdatum<input aria-label="Toets op uitvoeringsdatum" type="date" value={toetsDatum} onChange={e=>setToetsDatum(e.target.value||today())}/></label><button className="cw-btn cw-btn-dark" onClick={()=>setRol('planning')}><ArrowLeft size={17}/> Naar planning</button></div></div>
    <div className="cw-compliance-hero"><ShieldCheck size={31}/><div><strong>Bevoegdheden en keuringen aantoonbaar inzichtelijk</strong><p>Geldigheid is geen automatische vrijgave voor werkzaamheden: controleer werkvergunning, installatierisico's, lokale eisen en de actuele documenten vóór inzet.</p></div></div>
    <div className="cw-metrics cw-three-metrics"><div className="cw-metric-static"><small>Verlopen documenten</small><strong>{overdue.length}</strong><span>Op geselecteerde uitvoeringsdatum</span></div><div className="cw-metric-static"><small>Vervalt binnen 45 dagen</small><strong>{issues.filter(x=>x.days>=0).length}</strong><span>Verlenging voorbereiden</span></div><div className="cw-metric-static"><small>Gecontroleerde registraties</small><strong>{rows.length}</strong><span>In demo vastgelegde documenten</span></div></div>
    <section className="cw-panel cw-compliance-table"><div className="cw-section-head"><div><div className="cw-eyebrow">TOETSINGSREGISTER</div><h2>Certificaten en keuringen</h2></div><label className="cw-toggle"><input type="checkbox" checked={alleenKritiek} onChange={e=>setAlleenKritiek(e.target.checked)}/> Alleen signalen</label></div>
    <div className="cw-panel-tools"><div className="cw-search"><Search size={17}/><input placeholder="Zoek medewerker, machine of keuring" value={zoek} onChange={e=>setZoek(e.target.value)}/></div><div className="cw-filters cw-filters-inline">{[['alles','Alles'],['persoon','Medewerkers'],['machine','Materieel']].map(([v,l])=><button className={filter===v?'active':''} key={v} onClick={()=>setFilter(v)}>{l}</button>)}</div></div>
    <div className="cw-table-wrap"><table className="cw-table"><thead><tr><th>OBJECT</th><th>DOCUMENT</th><th>VERVALDATUM</th><th>STATUS</th></tr></thead><tbody>
      {found.map((r,i)=><tr key={r.bron+'-'+r.naam+'-'+i}><td><div className="cw-table-title">{r.naam}</div><div className="cw-table-id">{r.sub}</div></td><td><div className="cw-table-title">{r.document}</div><div className="cw-table-id">{r.type==='Personeel'?'Persoonscertificaat':'Materieelkeuring'}</div></td><td>{new Date(r.verlooptOp+'T12:00:00').toLocaleDateString('nl-NL')}</td><td><span className={'cw-status cw-status--'+(r.days<0?'red':r.days<=45?'yellow':'green')}>{r.days<0?'Verlopen':r.days===0?'Vandaag':r.days<=45?`${r.days} dagen`: 'Geldig'}</span></td></tr>)}
      {!found.length&&<tr><td colSpan="4"><div className="cw-empty">Geen registraties gevonden.</div></td></tr>}
    </tbody></table></div>
    <div className="cw-panel-footer"><span>Dit is een signaleringsregister, geen formele veiligheidsvrijgave.</span><button onClick={()=>setRol('planning')}>Gegevens beheren in planning <ArrowRight size={15}/></button></div></section>
    <div className="cw-compliance-note"><CircleAlert size={18}/><span>Deze demo toont voorbeeldgegevens. Controleer certificaatbewijzen, keuringen en de geldende werkinstructies in de praktijk voordat je personeel of materieel vrijgeeft.</span></div>
  </div>;
}
