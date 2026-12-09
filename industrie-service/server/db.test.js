import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDb } from './db.js';

test('SQLite: collecties, bijlagen en reset',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'clearwork-db-'));
 const db=openDb(dir);
 try {
  assert.equal(db.zet('aanvragen',[{nr:'AV-DEMO-1'}]),1);
  assert.equal(db.zet('aanvragen',[{nr:'AV-DEMO-1'},{nr:'AV-DEMO-2'}]),2);
  assert.equal(db.alles().data.aanvragen.length,2);
  const bytes=Buffer.from('%PDF-1.7\ntest');
  db.zetBijlage('id1','application/pdf','werkinstructie.pdf',bytes);
  assert.equal(db.bijlage('id1').naam,'werkinstructie.pdf');
  assert.deepEqual(Buffer.from(db.bijlage('id1').data),bytes);
  db.reset();
  assert.equal(db.bijlage('id1'),undefined);
  assert.deepEqual(db.alles().data,{});
 } finally {db.sluit();fs.rmSync(dir,{recursive:true,force:true});}
});
