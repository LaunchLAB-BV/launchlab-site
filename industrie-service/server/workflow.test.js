import test from 'node:test';
import assert from 'node:assert/strict';
import {FLOW,magOvergang,magOpdrachtLezen} from './workflow.js';
test('de keten eindigt na een afgesloten opdracht',()=>{
  assert.deepEqual(FLOW.afgesloten,[]);
  assert.equal(magOvergang('afgesloten','aangevraagd','management'),false);
  assert.equal(magOvergang('aangevraagd','in_beoordeling','binnendienst'),true);
  assert.equal(magOvergang('aangevraagd','ingepland','binnendienst'),false);
});
test('alleen de vakrol mag voortgang overzetten',()=>{
  assert.equal(magOvergang('in_beoordeling','voorbereid','werkvoorbereiding'),true);
  assert.equal(magOvergang('in_beoordeling','voorbereid','klant'),false);
  assert.equal(magOvergang('voorbereid','ingepland','binnendienst'),true);
  assert.equal(magOvergang('in_uitvoering','uitgevoerd','buitendienst'),true);
  assert.equal(magOvergang('in_uitvoering','uitgevoerd','management'),false);
  assert.equal(magOvergang('gecontroleerd','afgesloten','management'),true);
});
test('klanten en uitvoerders zien alleen hun eigen opdrachten',()=>{
  const opdracht={klant_id:'klant-A',medewerker_id:'monteur-1'};
  assert.equal(magOpdrachtLezen('klant','id-x','klant-A',opdracht),true);
  assert.equal(magOpdrachtLezen('klant','id-x','klant-B',opdracht),false);
  assert.equal(magOpdrachtLezen('buitendienst','monteur-1',null,opdracht),true);
  assert.equal(magOpdrachtLezen('buitendienst','monteur-2',null,opdracht),false);
  assert.equal(magOpdrachtLezen('werkvoorbereiding','id-x',null,opdracht),true);
  assert.equal(magOpdrachtLezen('klant','id-x',null,opdracht),false);
});
