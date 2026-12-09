import {test} from 'node:test';
import assert from 'node:assert/strict';
import {conflicts,geldigeDatum,lmraVolledig,klantZichtbaar,LMRA_VRAGEN,statusTellingen} from './workspace-domain.js';
import {magOpdrachtLezen,magOvergang} from './workflow.js';

test('Datumcontrole weigert onmogelijke kalenderdagen',()=>{
 assert.equal(geldigeDatum('2026-02-29'),false);
 assert.equal(geldigeDatum('2028-02-29'),true);
 assert.equal(geldigeDatum('2026-12-04'),true);
 assert.equal(geldigeDatum('2026-13-01'),false);
 assert.equal(geldigeDatum('2026-1-2'),false);
});
test('LMRA heeft alleen volledige expliciete bevestiging als status volledig',()=>{
 const full=Object.fromEntries(LMRA_VRAGEN.map(v=>[v.id,true]));
 assert.equal(lmraVolledig(full),true);
 assert.equal(lmraVolledig({...full,vergunning:false}),false);
 assert.equal(lmraVolledig({...full,werkplek:'true'}),false);
 assert.equal(lmraVolledig(null),false);
});
test('Medewerker- en materieelconflicten worden op plandatum gesignaleerd',()=>{
 const orders=[{id:'ander',datum:'2026-12-07',medewerker_id:'monteur-1',status:'ingepland',asset_ids:['vac-1']},{id:'oud',datum:'2026-12-08',medewerker_id:'monteur-1',status:'gecontroleerd',asset_ids:['vac-1']}];
 const assets=[{id:'vac-1',naam:'Vacuümwagen',status:'beschikbaar',actief:1,keuring_tot:'2027-01-01'},{id:'hk-1',naam:'Hogedrukunit',status:'onderhoud',actief:1,keuring_tot:'2027-01-01'},{id:'kr-1',naam:'Kraan',status:'beschikbaar',actief:1,keuring_tot:'2026-12-06'}];
 assert.equal(conflicts('nieuw','2026-12-07','monteur-1',orders,assets,['vac-1']).length,2);
 assert.equal(conflicts('nieuw','2026-12-07','monteur-2',orders,assets,['hk-1','kr-1']).length,2);
 assert.deepEqual(conflicts('nieuw','2026-12-08','monteur-1',orders,assets,['vac-1']),[]);
 assert.equal(conflicts('nieuw','datum-onbekend','monteur-1',orders,assets,[]).length,1);
});
test('Klant ziet geen intern document of opdracht van ander klantaccount',()=>{
 const customer={rol:'klant',klant_id:'A'};
 assert.equal(klantZichtbaar({klant_id:'A',zichtbaar_voor_klant:1},customer),true);
 assert.equal(klantZichtbaar({klant_id:'A',zichtbaar_voor_klant:0},customer),false);
 assert.equal(klantZichtbaar({klant_id:'B',zichtbaar_voor_klant:1},customer),false);
 assert.equal(magOpdrachtLezen('klant','id1','A',{klant_id:'B'}),false);
 assert.equal(magOpdrachtLezen('buitendienst','id1',null,{medewerker_id:'id2'}),false);
 assert.equal(magOpdrachtLezen('werkvoorbereiding','id1',null,{klant_id:'B'}),true);
});
test('Statuswissels zijn gebonden aan toegestane rollen',()=>{
 assert.equal(magOvergang('voorbereid','ingepland','binnendienst'),true);
 assert.equal(magOvergang('voorbereid','ingepland','klant'),false);
 assert.equal(magOvergang('ingepland','in_uitvoering','buitendienst'),true);
 assert.equal(magOvergang('ingepland','uitgevoerd','buitendienst'),false);
 assert.deepEqual(statusTellingen([{status:'aangevraagd'},{status:'aangevraagd'},{status:'afgesloten'}]),{aangevraagd:2,afgesloten:1});
});
