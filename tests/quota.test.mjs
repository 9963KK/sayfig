import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {makeQuota} from '../server/quota.mjs';

test('daily visitor and site limits survive restart and use Shanghai midnight',t=>{
  const folder=mkdtempSync(join(tmpdir(),'sayfig-quota-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const filename=join(folder,'limits.db');
  const before=new Date('2026-12-18T15:59:59Z');
  const after=new Date('2026-12-18T16:00:00Z');
  let reserve=makeQuota(filename);
  for(let i=1;i<=10;i++)assert.equal(reserve('192.0.2.1',before),i);
  reserve=makeQuota(filename);
  assert.equal(reserve('192.0.2.1',before),null);
  for(let i=2;i<=91;i++)assert.equal(reserve('192.0.2.'+i,before),1);
  assert.equal(reserve('192.0.2.92',before),null);
  assert.equal(reserve('192.0.2.1',after),1);
});
