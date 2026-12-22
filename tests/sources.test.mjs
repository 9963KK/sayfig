import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {alternateReading,compareSources,normalizeBlock,parsePartialJson,planAnswer,planReading,
  planReadingFollowUp,readingEvidence,readingForms,sourceBlock,understand,validateSpec,REGISTRY} from 'sayfig';
import {readingScene,readingRoute,readingPrompt} from '../demo/catalog/readings.mjs';
const f=(source,value,replaces)=>({source,field:'开幕日期',value,...(replaces?{replaces}:{})});
const rows=[f('官网','周五'),f('海报','周六'),f('邀请函','周五')];
const resolve=f('海报','周五','周六'),again=f('海报','周日','周五');
const block=sourceBlock({id:'show',rows});
const lines=['官网：开幕日期为周五。','海报：开幕日期为周六。','邀请函：开幕日期为周五。'];
const read=q=>understand({question:lines.join('\n')+'\n'+q});
const check=b=>assert.deepEqual(validateSpec({blocks:[b]},{strict:true}),[]);

test('the source exercises run unchanged on the installed package',()=>{
  for(const file of ['check-sources','check-source-scope']){
    const output=execFileSync(process.execPath,[fileURLToPath(new URL('../examples/'+file+'.mjs',import.meta.url))]);
    const {failed,...counts}=JSON.parse(output);
    assert.deepEqual(failed,[]);
    for(const [pass,total] of Object.values(counts))assert.ok(total>0&&pass===total);
  }
});

test('neither arrival order nor frequency establishes which statement is right',()=>{
  const permute=seq=>seq.length?seq.flatMap((item,i)=>permute(seq.filter((_,j)=>i!==j)).map(rest=>[item,...rest])):[[]];
  const input=structuredClone(rows);
  for(const permutation of permute(rows)){
    const c=compareSources(permutation);
    assert.equal(c.status,'conflict');
    assert.equal(c.rows[c.outlier].source,'海报');
    assert.deepEqual(c.active,[0,1,2]);
    assert.deepEqual(c.links,[]);
    assert.deepEqual(c.groups.map(g=>g.rows.length).sort(),[1,2]);
    const p=planReading(sourceBlock({rows:permutation}));
    assert.match(p.summary,/2 种写法/);
    assert.match(p.summary,/海报写「周六」/);
    assert.doesNotMatch(p.summary,/应按|实际是|已确定|以.+为准/);
    for(const form of p.forms){
      const alt=planReading(sourceBlock({rows:permutation,form,lens:'outlier'}));
      assert.deepEqual(alt.selected,[c.outlier]);
      assert.deepEqual(alt.sources,c);
    }
  }
  assert.deepEqual(rows,input);
  const repeated=compareSources([...rows,f('海报','周五')]);
  assert.equal(repeated.status,'conflict');
  assert.equal(repeated.outlier,undefined);
  assert.deepEqual(repeated.withdrawn,[]);
  assert.equal(compareSources([f('__proto__','北门'),f('constructor','南门')]).status,'conflict');
});

test('all 27 three-source combinations and 162 single changes preserve the precise identities and links',()=>{
  const values=['甲','乙','丙'];
  let cases=0;
  for(const a of values)for(const b of values)for(const c of values){
    const current=[a,b,c];
    const statements=current.map((v,i)=>f('来信'+i,v));
    const check=(input,expected,indices)=>{
      const result=compareSources(input);
      const different=new Set(expected).size;
      assert.equal(result.status,different===1?'agree':'conflict');
      const odd=expected.findIndex((v,i)=>expected.every((w,j)=>i===j||w!==v));
      assert.equal(result.outlier,different===2?indices[odd]:undefined);
      assert.deepEqual(result.active,indices.slice().sort());
      assert.deepEqual(result.groups.flatMap(g=>g.rows).sort(),indices.slice().sort());
      result.groups.forEach(g=>g.rows.forEach(i=>assert.equal(input[i].value,g.value)));
      cases++;
    };
    check(statements,current,[0,1,2]);
    for(let i=0;i<3;i++)for(const v of values){
      if(v===current[i])continue;
      const updated=[...statements,f('来信'+i,v,current[i])];
      check(updated,current.with(i,v),[0,1,2].with(i,3));
      assert.deepEqual(compareSources(updated).links,[{from:i,to:3}]);
    }
  }
  assert.equal(cases,189);
});

test('an explicit change preserves the previous quote and does not overwrite other sources',()=>{
  const first=sourceBlock({rows:[...rows,resolve],lens:'withdrawn'});
  check(first);
  const p=planReading(first);
  assert.deepEqual(p.sources.active,[0,2,3]);
  assert.deepEqual(p.selected,[1]);
  assert.equal(p.sources.status,'agree');
  assert.deepEqual(readingEvidence(p,1).related,[3]);
  assert.match(readingEvidence(p,1).line,/周六/);
  assert.equal(readingEvidence(p,3).related.includes(1),true);
  const chain=planReading(sourceBlock({rows:[...rows,resolve,again],lens:'withdrawn'}));
  assert.deepEqual(chain.sources.links,[{from:1,to:3},{from:3,to:4}]);
  assert.deepEqual(chain.selected,[1,3]);
  assert.deepEqual(readingEvidence(chain,3).related,[1,4]);
  assert.deepEqual(readingEvidence(chain,4).related,[3]);
  assert.equal(chain.sources.status,'conflict');
  assert.deepEqual(readingEvidence(chain,1).related,[3]);
  assert.equal(alternateReading(first,'lens').lens,'agreement');
  assert.equal(alternateReading(block,'lens').lens,'outlier');
  assert.equal(alternateReading(block,'form').form,'register');
});

test('bad links, ambiguous units of comparison, missing statements and unsupported claims do not silently pass',()=>{
  for(const input of [[],[rows[0]],[rows[1],resolve],rows.concat(rows[1]),rows.concat(f('官网','周三','周六')),
    [...rows,resolve,resolve],[...rows,f('海报','周六','周六')],[...rows,{...resolve,field:'闭幕日期'}],
    [null,rows[0]],[rows[0],{...rows[1],value:12}],[rows[0],{...rows[1],value:''}]]){
    assert.equal(compareSources(input),undefined);
    assert.equal(sourceBlock({rows:input}),undefined);
  }
  for(const input of [{form:'spread'},{id:' '},{lens:'count'},{lens:'source',form:'register'},
    {rows:[rows[0],rows[1]],lens:'outlier'},{rows:[rows[0],f('海报','待确认')]},
    {rows:[rows[0],f('海报','有可能为周四')]},{rows:[rows[0],f('海报','<svg>')]}])
    assert.equal(sourceBlock({rows,...input}),undefined);
  for(const extra of [{origin:'draft'},{rank:'lowest'},{motif:'开幕'},{lens:'eligible'},{form:'doors'}])
    assert.ok(validateSpec({blocks:[{...block,...extra}]},{strict:true}).length);
  const many=Array.from({length:7},(_,i)=>f('来源'+i,'地点'+i));
  assert.equal(sourceBlock({rows:many,form:'register'}),undefined);
  assert.deepEqual(planReading(sourceBlock({rows:many})).forms,['clippings']);
  assert.equal(read('现在哪天开幕？').reading.sources.status,'conflict');
  assert.notEqual(read('哪个来源更权威？').action,'render');
  assert.notEqual(read('能确定闭幕日期吗？').action,'render');
});

test('goals and links round-trip through both shared views, typed edits and host projections',()=>{
  const q='哪一份和另外两份不同？';
  const d=read(q);
  for(const lens of ['outlier','withdrawn','source','agreement']){
    for(const form of lens==='source'?['transcript']:['register','clippings']){
      const p=planReading(d.block,{lens,form});
      const text=readingPrompt(p,readingForms);
      const restored=understand({question:text});
      assert.equal(restored.reading?.form,form,text);
      assert.equal(restored.reading?.lens,lens,text);
      assert.deepEqual(restored.reading?.lines,lines);
      const scene=readingScene(p,false);
      const choice=readingRoute(scene,planReading(d.block));
      assert.equal(planReading(d.block,choice).form,form);
    }
  }
  const old=structuredClone(d.block);
  const update=planReadingFollowUp(d.block,'补充「海报更正：开幕日期从周六改为周五。」');
  assert.equal(update.action,'apply');
  assert.deepEqual(d.block,old);
  const p=planReading(update.spec.blocks[0]);
  assert.equal(p.lens,'agreement');
  assert.equal(p.sources.status,'agree');
  const e=planReadingFollowUp(update.spec.blocks[0],'只看已更正项');
  assert.deepEqual(planReading(e.spec.blocks[0]).selected,[1]);
  const original={blocks:[block,{type:'text',text:'核对原文。'}]};
  const hosted=planAnswer(original,{question:q});
  assert.equal(hosted.decision.reading.lens,'outlier');
  assert.equal(hosted.spec.blocks[0].id,'show');
  assert.deepEqual(hosted.spec.blocks[1],original.blocks[1]);
  const inconsistent={blocks:[sourceBlock({id:'note',rows:[...rows,resolve]})]};
  const corrected=planAnswer(inconsistent,{question:lines.join('\n')+'\n'+q});
  assert.deepEqual(corrected.decision.reading.sources.active,[0,1,2]);
  assert.ok(corrected.notice);
  assert.equal(corrected.spec.blocks[0].id,'note');
  assert.equal(planAnswer(inconsistent,{question:q},true).decision.reading.sources.status,'agree');
});

test('a streamed correction has no effect until closed, and no finding precedes the final commit',()=>{
  for(const form of ['clippings','register']){
    const final=sourceBlock({rows:[...rows,resolve],form});
    const encoded=JSON.stringify(final);
    const prefix=encoded.slice(0,encoded.lastIndexOf('{"text":'));
    for(let n=prefix.length;n<encoded.length;n++){
      const part=normalizeBlock(parsePartialJson(encoded.slice(0,n)),true);
      const plan=planReading(part,{},true);
      assert.equal(plan.sources.status,'pending');
      assert.deepEqual(plan.selected,[]);
      assert.equal(plan.summary,'');
      assert.equal(plan.form,form);
      assert.equal(plan.lines.length,n<encoded.length-2?3:4);
      assert.deepEqual(plan.sources.withdrawn,n<encoded.length-2?[]:[1]);
      const output=REGISTRY.get('reading').render(part,{live:true});
      assert.equal((output.match(/data-record="/gu)??[]).length,plan.lines.length);
      assert.doesNotMatch(output,/data-hit|data-note|<strong>/);
    }
    assert.equal(planReading(final).sources.status,'agree');
  }
});
