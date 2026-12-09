import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, BadgeCheck, Bell, Building2,
  CalendarDays, CheckCircle2, ChevronDown, ChevronRight, CircleAlert, ClipboardCheck,
  Clock3, Download, Factory, FileText, Filter, HardHat, Layers, MapPin, MoreHorizontal,
  Plus, Search, ShieldAlert, ShieldCheck, Sparkles, Timer, Truck, Users, Wrench,
  Zap, Settings2, Waves, Wind, Flame, Hammer, Trees, Snowflake, Route,
  PackageCheck, Activity, Radio, BriefcaseBusiness, SlidersHorizontal, X,
} from 'lucide-react';
import { DIENSTEN } from './services.js';

const dateISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const vandaag = dateISO();
const datumLabel = (iso) => !iso ? 'Nog te plannen' : new Date(iso + 'T12:00:00').toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' });
const ICONS = { truck: Truck, droplets: Waves, wrench: Wrench, waves: Waves, wind: Wind, flame: Flame, blocks: Layers, hammer: Hammer, trees: Trees, route: Route, snowflake: Snowflake, sparkles: Sparkles };
const geld = (n) => '€ ' + Math.round(n || 0).toLocaleString('nl-NL');

function TinyStatus({ tone = 'default', children }) {
  return <span className={'cw-status cw-status--' + tone}>{children}</span>;
}

function IconBox({ icon: Icon, tone='mint', size=18 }) {
  return <div className={'cw-icon cw-icon--' + tone}><Icon size={size} strokeWidth={2} /></div>;
}

function Metric({ icon, label, value, sub, tone='green', action }) {
  return <button className="cw-metric" onClick={action}>
    <div className="cw-metric-top"><span>{label}</span><IconBox icon={icon} tone={tone} size={18}/></div>
    <div className="cw-metric-value">{value}</div>
    <div className="cw-metric-bottom"><span>{sub}</span><ArrowUpRight size={17}/></div>
  </button>;
}

function SectionHeading({ eyebrow, title, action, onAction, right }) {
  return <div className="cw-section-head">
    <div><div className="cw-eyebrow">{eyebrow}</div><h2>{title}</h2></div>
    {right || (action && <button className="cw-section-link" onClick={onAction}>{action}<ArrowRight size={16}/></button>)}
  </div>;
}

export default function CommandCenter({ data, info, setRol, startAanvraag, openVerhuur }) {
  const { aanvragen=[], bonnen=[], bezetting={}, reserveringen=[], medewerkers=[], materieel=[], opdrachten=[] } = data || {};
  const [zoek, setZoek] = useState('');
  const [filter, setFilter] = useState('alles');
  const [serviceFilter, setServiceFilter] = useState('Alle');
  const [geselecteerd, setGeselecteerd] = useState(null);
  const spoed = aanvragen.filter(x => x.status === 'nieuw' && x.type === 'spoed');
  const nieuwe = aanvragen.filter(x => x.status === 'nieuw');
  const werkVandaag = bonnen.filter(x => x.datum === vandaag);
  const openBonnen = bonnen.filter(x => ['gepland','uitvoering','afgerond'].includes(x.status));
  const alerts = useMemo(() => {
    const rows=[];
    for (const p of medewerkers) {
      if (!p.actief) continue;
      for (const c of p.certificaten || []) {
        if (!c.verlooptOp) continue;
        const diff = Math.round((new Date(c.verlooptOp+'T12:00:00')-new Date(vandaag+'T12:00:00'))/86400000);
        if (diff <= 45) rows.push({ id:`p-${p.id}-${c.naam}`,naam:p.naam,detail:c.naam,termijn:diff,soort:'medewerker',datum:c.verlooptOp });
      }
    }
    for (const m of materieel) {
      if (!m.actief) continue;
      for (const c of m.keuringen || []) {
        if (!c.verlooptOp) continue;
        const diff = Math.round((new Date(c.verlooptOp+'T12:00:00')-new Date(vandaag+'T12:00:00'))/86400000);
        if (diff <= 45) rows.push({ id:`m-${m.id}-${c.naam}`,naam:m.naam,detail:c.naam,termijn:diff,soort:'materieel',datum:c.verlooptOp });
      }
    }
    return rows.sort((a,b)=>a.termijn-b.termijn);
  },[medewerkers,materieel]);
  const blocked = materieel.filter(m => !m.actief || (m.keuringen||[]).some(k=>k.verlooptOp && k.verlooptOp < vandaag) || (m.meldingen||[]).some(x=>x.open && x.blokkeert) || (m.onderhoud||[]).some(o=>o.van<=vandaag && o.tot>=vandaag));
  const previewRows = useMemo(() => {
    const a=aanvragen.map(x=>({type:'aanvraag',id:x.nr,titel:x.titel,klant:x.klant,datum:x.datumWens || '',sub:x.werk||'Aanvraag',spoed:x.type==='spoed',status:x.status,detail:x}));
    const b=bonnen.filter(x=>['gepland','uitvoering','afgerond'].includes(x.status)).map(x=>({type:'bon',id:x.nr,titel:x.titel,klant:x.klant,datum:x.datum,sub:x.wagen,spoed:false,status:x.status,detail:x}));
    return [...a,...b].filter(x=> {
      const q=zoek.toLocaleLowerCase('nl-NL');
      if(q && ![x.id,x.titel,x.klant,x.sub].some(y=>String(y||'').toLocaleLowerCase('nl-NL').includes(q))) return false;
      return filter==='alles'||(filter==='spoed'&&x.spoed)||(filter==='nieuw'&&x.type==='aanvraag'&&x.status==='nieuw')||(filter==='inuitvoering'&&x.status==='uitvoering');
    }).sort((x,y)=>Number(y.spoed)-Number(x.spoed) || Number(x.status!=='nieuw')-Number(y.status!=='nieuw')).slice(0,7);
  },[aanvragen,bonnen,zoek,filter]);
  const portfolio = serviceFilter === 'Alle' ? DIENSTEN : DIENSTEN.filter(x=>x.groep===serviceFilter);
  const selected = previewRows.find(x=>x.id===geselecteerd) || null;
  const dag = new Date().toLocaleDateString('nl-NL',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  return <div className="cw-dashboard">
    <div className="cw-page-intro">
      <div><div className="cw-breadcrumb">CLEARWORK <ChevronRight size={13}/> INDUSTRIE SERVICE <ChevronRight size={13}/> OVERZICHT</div>
        <h1>Goedemorgen, <em>team Industrie Service.</em></h1>
        <p>Alles wat vandaag aandacht vraagt. Van eerste aanvraag tot veilige oplevering.</p>
      </div>
      <div className="cw-intro-actions"><span className="cw-date"><CalendarDays size={16}/>{dag}</span><button className="cw-btn cw-btn-dark" onClick={()=>startAanvraag('gepland')}><Plus size={17}/>Nieuwe aanvraag</button></div>
    </div>
    <section className="cw-hero">
      <div className="cw-hero-body">
        <div className="cw-hero-kicker"><span className="cw-live-dot"/> <span>OPERATIONEEL OVERZICHT</span><span className="cw-hero-kicker-line"/> GEÏNTEGREERD PLATFORM</div>
        <h2>Uw probleem is<br/><span>onze uitdaging.</span></h2>
        <p>De juiste mensen. Het juiste materieel. De juiste papieren. Eén digitaal proces voor industriële dienstverlening.</p>
        <div className="cw-hero-actions"><button className="cw-btn cw-btn-yellow" onClick={()=>setRol('planning')}>Open het planbord <ArrowRight size={17}/></button><button className="cw-btn cw-btn-glass" onClick={()=>setRol('ploeg')}>Naar werkbonnen <ArrowUpRight size={17}/></button></div>
      </div>
      <div className="cw-hero-photo" aria-hidden="true"/>
      <div className="cw-hero-note"><span>FARMSUM · DELFZIJL · EEMSHAVEN</span><strong>INDUSTRIE SERVICE B.V.</strong></div>
    </section>
    <div className="cw-metrics">
      <Metric icon={ClipboardCheck} label="Open aanvragen" value={nieuwe.length} sub={spoed.length?`${spoed.length} spoedaanvraag${spoed.length===1?'':'en'}`:'Wachten op beoordeling'} tone="yellow" action={()=>setRol('planning')}/>
      <Metric icon={HardHat} label="Werkbonnen actief" value={openBonnen.length} sub={`${werkVandaag.length} gepland vandaag`} tone="mint" action={()=>setRol('ploeg')}/>
      <Metric icon={Truck} label="Materieel inzetbaar" value={`${Math.max(0,materieel.filter(x=>x.actief).length-blocked.filter(x=>x.actief).length)}/${materieel.filter(x=>x.actief).length}`} sub={`${blocked.length} vraagt aandacht`} tone="sky" action={()=>setRol('planning')}/>
      <Metric icon={ShieldCheck} label="Compliance-signalen" value={alerts.length} sub={`${alerts.filter(x=>x.termijn<0).length} al verlopen`} tone="rose" action={()=>setRol('compliance')}/>
    </div>
    <div className="cw-workgrid">
      <section className="cw-panel cw-panel-work">
        <SectionHeading eyebrow="WERKSTROOM" title="Aanvragen & uitvoering" right={<button className="cw-section-link" onClick={()=>setRol('planning')}>Open planning <ArrowRight size={16}/></button>}/>
        <div className="cw-panel-tools"><div className="cw-search"><Search size={17}/><input aria-label="Zoek opdrachten" placeholder="Zoek op klant, werkbon of opdracht…" value={zoek} onChange={e=>setZoek(e.target.value)}/>{zoek&&<button aria-label="Zoekopdracht wissen" onClick={()=>setZoek('')}><X size={15}/></button>}</div><div className="cw-filter-icon"><SlidersHorizontal size={17}/></div></div>
        <div className="cw-filters">{[['alles','Alles'],['nieuw','Nieuw'],['spoed','Spoed'],['inuitvoering','In uitvoering']].map(([v,l])=><button key={v} onClick={()=>setFilter(v)} className={filter===v?'active':''}>{l}{v==='nieuw'&&nieuwe.length>0&&<b>{nieuwe.length}</b>}</button>)}</div>
        <div className="cw-table-wrap"><table className="cw-table"><thead><tr><th>WERK / OPDRACHT</th><th>KLANT</th><th>STATUS</th><th></th></tr></thead><tbody>
          {previewRows.length?previewRows.map(x=><tr key={x.id} onClick={()=>setGeselecteerd(x.id===geselecteerd?null:x.id)} className={geselecteerd===x.id?'cw-row-active':''}><td><div className="cw-table-title">{x.titel}</div><div className="cw-table-id">{x.id} <span>·</span> {x.datum?datumLabel(x.datum):x.sub}</div></td><td className="cw-table-company">{x.klant}</td><td><TinyStatus tone={x.spoed?'red':x.status==='nieuw'?'yellow':x.status==='uitvoering'?'blue':x.status==='gepland'?'gray':'green'}>{x.spoed?'SPOED':x.status==='nieuw'?'Nieuw':x.status==='uitvoering'?'In uitvoering':x.status==='gepland'?'Gepland':'Afgerond'}</TinyStatus></td><td><ChevronRight size={18} color="#7D8D91"/></td></tr>):<tr><td colSpan="4"><div className="cw-empty">Geen werk gevonden voor deze selectie.</div></td></tr>}
        </tbody></table></div>
        {selected&&<div className="cw-row-detail"><div><strong>{selected.id}</strong><p>{selected.detail.locatie||'Locatie nog niet bepaald'} · {selected.detail.product||selected.sub}</p>{(selected.detail.blokkades||[]).length>0&&<small>{selected.detail.blokkades.length} aandachtspunten in de werkvoorbereiding</small>}</div><button className="cw-btn cw-btn-small" onClick={()=>setRol(selected.type==='bon'?'ploeg':'planning')}>Open in {selected.type==='bon'?'werkbon-app':'planning'} <ArrowRight size={15}/></button></div>}
        <div className="cw-panel-footer"><div><span className="cw-small-live"/> Gedeelde data · {info?.aanwezig||1} sessie(s) verbonden</div><button onClick={()=>setRol('planning')}>Alle opdrachten bekijken <ArrowRight size={15}/></button></div>
      </section>
      <div className="cw-side-stack">
        <section className="cw-panel cw-alerts"><SectionHeading eyebrow="VEILIGHEID & KWALITEIT" title="Actie vereist" action="Compliance" onAction={()=>setRol('compliance')}/>
          <div className="cw-alerts-top"><div><strong>{alerts.length+nieuwe.filter(x=>(x.blokkades||[]).length>0).length}</strong><span>open signalen</span></div><div className="cw-circle"><ShieldAlert size={25}/></div></div>
          {alerts.slice(0,3).map((a)=><button className="cw-alert-item" key={a.id} onClick={()=>setRol('compliance')}><span className={'cw-alert-bullet '+(a.termijn<0?'expired':'soon')}/><div><strong>{a.detail}</strong><small>{a.naam} · {a.termijn<0?`${-a.termijn} dagen verlopen`:a.termijn===0?'verloopt vandaag':`nog ${a.termijn} dagen`}</small></div><ArrowUpRight size={16}/></button>)}
          {!alerts.length&&<div className="cw-ok-message"><CheckCircle2 size={18}/>Geen certificaten of keuringen binnen 45 dagen gemeld.</div>}
          {alerts.length>3&&<button className="cw-all-alerts" onClick={()=>setRol('compliance')}>Toon alle {alerts.length} signalen <ArrowRight size={15}/></button>}
        </section>
        <section className="cw-dark-card"><div className="cw-card-badge"><Radio size={14}/> FIELD OPERATIONS</div><h3>De werkvloer, altijd verbonden.</h3><p>LMRA, uren, fotoregistratie en digitale handtekening. Direct zichtbaar voor planning en klant.</p><button onClick={()=>setRol('ploeg')}>Open werkbon-app <ArrowUpRight size={17}/></button><div className="cw-dark-geometry" aria-hidden="true">C</div></section>
      </div>
    </div>
    <section className="cw-service-section">
      <SectionHeading eyebrow="ONZE DIENSTVERLENING" title="Werkvoorbereiding per discipline" right={<button className="cw-section-link" onClick={openVerhuur}>Machineverhuur <ArrowRight size={16}/></button>}/>
      <div className="cw-service-filters">{['Alle','Industriële reiniging','Technische diensten','Grond- & terreinwerk'].map(g=><button className={serviceFilter===g?'active':''} key={g} onClick={()=>setServiceFilter(g)}>{g}</button>)}</div>
      <div className="cw-service-grid">{portfolio.map((item)=>{ const Icon=ICONS[item.icoon]||Wrench;return <button key={item.id} className="cw-service" onClick={()=>startAanvraag('gepland',item.id)}><div className="cw-service-top"><IconBox icon={Icon} tone="mint"/><ArrowUpRight size={18}/></div><h3>{item.naam}</h3><p>{item.omschrijving}</p><div className="cw-service-bottom"><span>{item.groep}</span><span>Voorbereiden <ArrowRight size={14}/></span></div></button>})}</div>
    </section>
    <div className="cw-bottom-grid">
      <section className="cw-panel cw-quick"><SectionHeading eyebrow="SNEL AAN DE SLAG" title="Direct naar"/><div className="cw-quicklinks">
        {[[ClipboardCheck,'Nieuwe werkvoorbereiding','Van intake naar inzetplan',()=>startAanvraag('gepland')], [CalendarDays,'Capaciteit & planning','Mensen, materieel en stops',()=>setRol('planning')],[ShieldCheck,'Certificaten & keuringen','Vervaldatums en blokkades',()=>setRol('compliance')],[Download,'Gegevens exporteren','JSON-back-up van alle collecties',()=>window.location.assign('/api/export')]].map(([Icon,t,d,fn])=><button onClick={fn} key={t}><IconBox icon={Icon} tone="sky"/><div><strong>{t}</strong><span>{d}</span></div><ArrowUpRight size={18}/></button>)}
      </div></section>
      <section className="cw-panel cw-activity"><SectionHeading eyebrow="ACTIVITEITENSTROOM" title="Recent bijgewerkt"/><div className="cw-timeline">{(info?.activiteit||[]).slice(0,4).map((e,i)=><div className="cw-event" key={e.id||i}><div className="cw-event-dot"/><div><p>{e.tekst}</p><small>{e.rol||'Systeem'} · {e.tijd?new Date(e.tijd).toLocaleString('nl-NL',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'zojuist'}</small></div></div>)}{!(info?.activiteit||[]).length&&<div className="cw-ok-message"><Activity size={18}/>Wijzigingen van het team verschijnen hier live.</div>}</div></section>
    </div>
    <footer className="cw-footer"><span><img src="/clearwork-symbol.svg" alt=""/> CLEARWORK / INDUSTRIE SERVICE <b>— DEMO-OMGEVING</b></span><span>Oosterhorn 30A · 9936 HD Farmsum · <a href="tel:+31596634951">0596 634 951</a></span></footer>
  </div>;
}
