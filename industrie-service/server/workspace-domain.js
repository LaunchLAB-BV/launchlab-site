// Domeinregels van de afgeschermde Clearwork-werkruimte; bewust zonder webframework.
export const STATUS_GEPLAND = ['ingepland', 'in_uitvoering'];
export const LMRA_VRAGEN = Object.freeze([
  { id: 'werkplek', vraag: 'Is de werkplek beoordeeld en veilig toegankelijk?' },
  { id: 'pbm', vraag: 'Zijn de vereiste PBM en veiligheidsvoorzieningen aanwezig?' },
  { id: 'risicos', vraag: 'Zijn de actuele risico’s en beheersmaatregelen besproken?' },
  { id: 'vergunning', vraag: 'Is de vergunningstatus gecontroleerd en is het werk vrijgegeven door de bevoegde persoon?' },
]);
export function geldigeDatum(value) {
  if(typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y,m,d]=value.split('-').map(Number);
  const dt=new Date(Date.UTC(y,m-1,d));
  return dt.getUTCFullYear()===y && dt.getUTCMonth()===m-1 && dt.getUTCDate()===d;
}
export function lmraVolledig(answers) {
  return Boolean(answers && typeof answers==='object' && LMRA_VRAGEN.every(q => answers[q.id]===true));
}
export function klantZichtbaar(bestand, gebruiker) {
  return gebruiker.rol!=='klant' || (bestand.zichtbaar_voor_klant===1 && bestand.klant_id===gebruiker.klant_id);
}
export function conflicts(opdrachtId, datum, medewerkerId, orders, assets=[], chosenAssets=[]) {
  if(!geldigeDatum(datum)) return ['Geen geldige uitvoeringsdatum'];
  const blocking=orders.filter(o=>o.id!==opdrachtId && o.datum===datum && STATUS_GEPLAND.includes(o.status));
  const issues=[];
  if(medewerkerId && blocking.some(o=>o.medewerker_id===medewerkerId)) issues.push('Medewerker heeft op deze datum al een ingeplande opdracht');
  for(const a of chosenAssets){
    const resource=assets.find(x=>x.id===a);
    if(!resource || resource.actief===0) issues.push('Geselecteerd materieel is niet beschikbaar');
    else if(resource.status!=='beschikbaar') issues.push(`${resource.naam} staat op status ${resource.status}`);
    else if(resource.keuring_tot && resource.keuring_tot<datum) issues.push(`${resource.naam}: keuring verlopen op uitvoeringsdatum`);
    if(blocking.some(o=>Array.isArray(o.asset_ids)&&o.asset_ids.includes(a)))issues.push(`${resource?.naam||'Materieel'} is al ingepland op deze datum`);
  }
  return [...new Set(issues)];
}
export function statusTellingen(orders){
  return orders.reduce((acc,o)=>{acc[o.status]=(acc[o.status]||0)+1;return acc;},{});
}
