// Pure domain rules, independently testable without HTTP/database dependencies.
export const FLOW = Object.freeze({
  aangevraagd:['in_beoordeling'],
  in_beoordeling:['voorbereid','afgewezen'],
  voorbereid:['ingepland'],
  ingepland:['in_uitvoering','voorbereid'],
  in_uitvoering:['uitgevoerd'],
  uitgevoerd:['gecontroleerd','in_uitvoering'],
  gecontroleerd:['afgesloten','in_uitvoering'],
  afgesloten:[],afgewezen:[],
});
export const DOOR = Object.freeze({
  in_beoordeling:['binnendienst','werkvoorbereiding'],
  voorbereid:['werkvoorbereiding'],
  afgewezen:['binnendienst'],
  ingepland:['binnendienst'],
  in_uitvoering:['buitendienst'],
  uitgevoerd:['buitendienst'],
  gecontroleerd:['werkvoorbereiding'],
  afgesloten:['binnendienst','management'],
});
export function magOvergang(huidig,volgende,rol){return Boolean(FLOW[huidig]?.includes(volgende) && DOOR[volgende]?.includes(rol));}
export function magOpdrachtLezen(rol,userId,klantId,opdracht){
  if(!opdracht)return false;
  if(rol==='klant')return Boolean(klantId && opdracht.klant_id===klantId);
  if(rol==='buitendienst')return Boolean(userId && opdracht.medewerker_id===userId);
  return ['binnendienst','werkvoorbereiding','management'].includes(rol);
}
