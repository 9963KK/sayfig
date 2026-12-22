import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {understand,compareRates,rateBlock,planReading,readingEvidence,explainReading,alternateReading,
  materialBlock,planReadingFollowUp,planAnswer,validateSpec,REGISTRY,resolvePage,normalizeBlock,parsePartialJson} from '../dist/index.js';
import {questionPreview,previewPlanner,keepQuestionPreview} from '../dist/answer.js';

const rows=[{name:'渠道甲',base:1000,count:60},{name:'渠道乙',base:200,count:20}];
const block=rateBlock({rows,kind:'orders',id:'orders'});
const records=block.items.map(r=>r.text).join('\n');
const question=records+'\n哪个渠道表现更好？';
const spec=b=>({blocks:[b]});
const ask=q=>understand({question:records+'\n'+q});

test('rate regressions run through the public package entry and a hand-written answer key',()=>{
  for(const file of ['check-rates','check-rate-scope','check-rate-evidence']){
    const result=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('../examples/'+file+'.mjs',import.meta.url))]));
    assert.deepEqual(result.failed,[]);
    for(const [key,score] of Object.entries(result)){
      if(key==='failed')continue;
      const [pass,total]=score;
      assert.ok(total>0);
      assert.equal(pass,total);
    }
  }
});

test('a count and a conditional rate can have different leaders and never imply one overall winner',()=>{
  const d=understand({question});
  assert.equal(d.intent,'rates');
  assert.equal(d.source,'question');
  assert.equal(d.goal.lens,'countRate');
  assert.match(d.goal.evidence,/下单人数 ÷ 访问人数/);
  assert.deepEqual(d.reading.rates.leaders,{base:[0],count:[0],rate:[1]});
  assert.deepEqual(d.reading.rates.rows.map(r=>[r.rate,r.percent]),[[.06,'6%'],[.1,'10%']]);
  assert.match(d.reading.summary,/甲.*60 人。.*乙.*10%/);
  assert.doesNotMatch(d.reading.summary,/更好|最好|推荐|更值得|综合|优先/);
  assert.deepEqual(d.reading,planReading(block));
  const proof=readingEvidence(d.reading,1);
  assert.equal(proof.line,block.items[1].text);
  assert.match(proof.detail,/20 ÷ 200 = 10%/);
  assert.match(explainReading(d.reading).evidence,/转化率/);
  assert.deepEqual(validateSpec(spec(block),{strict:true}),[]);
  for(const lens of ['countRate','count','rate','base']){
    const initial=planReading(block,{lens});
    const alt=alternateReading(block,'form',{lens});
    assert.notEqual(alt.form,initial.form);
    for(const field of ['lines','selected','rates','summary','goal'])assert.deepEqual(alt[field],initial[field]);
    const focused=alternateReading(block,'lens',{lens});
    assert.notEqual(focused.goal.lens,lens);
    assert.deepEqual(focused.rates,initial.rates);
  }
  const pending=understand({question:records});
  assert.equal(pending.action,'clarify');
  assert.ok(pending.prompts.length>=2);
  for(const prompt of pending.prompts)assert.equal(ask(prompt).intent,'rates');
});

test('exact fractions precede formatting. A zero base never becomes a zero percent observation',()=>{
  const allZero=rows.map(r=>({...r,count:0,base:0}));
  const zero=compareRates(allZero);
  assert.deepEqual(zero.leaders,{base:[0,1],count:[0,1],rate:[]});
  assert.deepEqual(zero.rows.map(r=>[r.rate,r.percent]),[[null,'—'],[null,'—']]);
  const incomplete=rateBlock({kind:'orders',rows:[rows[0],allZero[1]],lens:'rate'});
  const p=planReading(incomplete);
  assert.deepEqual(p.selected,[]);
  assert.match(p.summary,/不足两组/);
  assert.doesNotMatch(p.summary,/最高|领先/);
  const h=REGISTRY.get('reading').render(incomplete,{live:false});
  assert.equal(h.match(/data-mark/g).length,1);
  assert.match(h,/无访问/);
  assert.doesNotMatch(h,/data-leader|NaN|Infinity|undefined/);
  const tie=compareRates([{name:'A',count:1,base:3},{name:'B',count:20,base:60},{name:'C',count:0,base:30}]);
  assert.deepEqual(tie.leaders.rate,[0,1]);
  assert.equal(tie.rows[0].percent,'≈33.33%');
  assert.equal(tie.rows[2].percent,'0%');
  const huge=Number.MAX_SAFE_INTEGER;
  const close=compareRates([{name:'A',base:huge,count:huge-1},{name:'B',base:huge-1,count:huge-2}]);
  assert.deepEqual(close.leaders.rate,[0]);
  assert.notEqual(close.rows[0].percent,close.rows[1].percent);
  const near=compareRates([{name:'A',base:100000,count:6000},{name:'B',base:100000,count:6001}]);
  assert.equal(near.rows[1].percent,'6.001%');
  assert.deepEqual(near.leaders.rate,[1]);
  assert.equal(JSON.parse(JSON.stringify(close)).rows.length,2);
});

test('check every pair of small subset counts, including ties, missing bases and order reversals',()=>{
  let cases=0;
  for(let a=0;a<=10;a++)for(let b=0;b<=10;b++)for(let c=0;c<=a;c++)for(let d=0;d<=b;d++){
    const source=[{name:'North',base:a,count:c},{name:'South',base:b,count:d}];
    const answer=compareRates(source);
    const expected=(first,second)=>first>second?[0]:first<second?[1]:[0,1];
    assert.deepEqual(answer.leaders.base,expected(a,b));
    assert.deepEqual(answer.leaders.count,expected(c,d));
    assert.deepEqual(answer.leaders.rate,a&&b?expected(c*b,d*a):[]);
    assert.deepEqual(answer.lowest.base,expected(b,a));
    assert.deepEqual(answer.lowest.count,expected(d,c));
    assert.deepEqual(answer.lowest.rate,a&&b?expected(d*a,c*b):[]);
    cases++;
  }
  assert.equal(cases,4356);
});

test('malformed, mixed or incomplete evidence never reduces to the valid subset',()=>{
  for(const invalid of [null,{},[],[rows[0]],[rows[0],rows[0]],...[
    {name:' '},{base:1},{base:Infinity},{base:null},{count:undefined},{count:-1},{count:1.2},
    {count:'10'},{count:300},{base:2**53},{name:' 渠道甲 '}
  ].map(change=>[rows[0],{...rows[1],...change}])]){
    assert.equal(compareRates(invalid),undefined);
    assert.equal(rateBlock({kind:'orders',rows:invalid}),undefined);
  }
  for(const change of [{kind:'__proto__'},{form:'timetable'},{id:' '},{lens:'eligible'},{lens:'source',form:'stems'},
    {rows:[rows[0],{...rows[1],name:'<b>乙</b>'}]},{rows:Array.from({length:13},(_,i)=>({...rows[0],name:'X'+i}))}])
    assert.equal(rateBlock({kind:'orders',rows,...change}),undefined);
  for(const change of [{origin:'draft'},{form:'doors'},{lens:'overlap'},{requirements:['投影']},{anchor:'渠道甲'}])
    assert.ok(validateSpec(spec({...block,...change}),{strict:true}).length);
  for(const bad of ['丙：30 人访问，40 人下单。','丙：5,00 人访问，20 人下单。','丙：80 人访问，未写人数。','丙：50 人访问，20 次下单。',
    '丙：70 次访问，3 笔订单。','丙：50 人访问，15 人下单，转化率 40%。','乙：约 90 人报名，45 人到场。']){
    const d=understand({question:records+'\n'+bad+'\n比较转化率。'});
    assert.equal(d.action,'clarify',bad);
    assert.equal(d.block,undefined);
  }
});

test('direct, requested and provider readings agree on the same group-specific denominators',()=>{
  const request='谁的转化率最高？';
  for(const prompt of [request+'\n'+records,records.replaceAll('\n','')+request,
      '请比较转化率：'+records.replaceAll('。','；'),records.replaceAll('：','有')+'\n'+request,
      '渠道甲：下单 60 人，访问 1,000 人；渠道乙：访问人数 200，下单人数 20。'+request]){
    const d=understand({question:prompt});
    assert.equal(d.reading?.lens,'rate',prompt);
    assert.deepEqual(d.selected,[1]);
    assert.deepEqual(d.reading.rates.rows.map(r=>r.rate),[.06,.10]);
  }
  const provider=understand({question:request,answer:records});
  assert.equal(provider.source,'answer');
  assert.deepEqual(provider.selected,[1]);
  assert.notEqual(understand({question:request,answer:records+'\n以上仅为示例。'}).action,'render');
  const source=spec({...block,lens:'count'});
  const copy=structuredClone(source);
  const plan=planAnswer(source,{question:request});
  assert.equal(plan.spec.blocks[0].lens,'rate');
  assert.deepEqual(plan.decision.selected,[1]);
  assert.deepEqual(source,copy);
  const seed=questionPreview({question});
  assert.equal(seed.subject,'rates');
  const wrong=spec({...block,items:[block.items[0],{text:'渠道乙：100 人访问，90 人下单。'}]});
  const corrected=planAnswer(wrong,{question});
  assert.ok(corrected.notice);
  assert.deepEqual(corrected.spec.blocks[0].items,block.items);
  assert.equal(corrected.spec.blocks[0].id,block.id);
  assert.deepEqual(keepQuestionPreview(seed,wrong).blocks[0].items,block.items);
  assert.equal(previewPlanner({question:request})(source).blocks[0].lens,'rate');
  assert.equal(planAnswer(wrong,{question},true).decision.reading.rates.rows[1].percent,'90%');
  assert.equal(planAnswer(source,{question:'只用文字。'}).spec.blocks[0].type,'text');
});

test('each completed row is visible with no early winners, prompts or incomplete fields',()=>{
  const prefix='{"type":"reading","subject":"rates","items":[';
  const first=JSON.stringify(block.items[0]);
  const last=JSON.stringify(block.items[1]);
  for(let index=0;index<=last.length;index++){
    const raw=normalizeBlock(parsePartialJson(prefix+first+','+last.slice(0,index)),true);
    const b=previewPlanner({question:'比较转化率。'})({blocks:[raw]}).blocks[0];
    const p=planReading(b,{},true);
    assert.equal(p.lines.length,index===last.length?2:1);
    assert.equal(p.summary,'');
    assert.deepEqual(p.selected,[]);
    assert.deepEqual(p.rates.leaders,{base:[],count:[],rate:[]});
    assert.equal(p.recommendation,undefined);
    const html=REGISTRY.get('reading').render(b,{live:true});
    assert.doesNotMatch(html,/data-leader|data-hit|<strong>|data-note/);
  }
});

test('typed and natural edits recompute one row, retain the question, reject invalid revisions and leave history unchanged',()=>{
  const old=structuredClone(block);
  const edit=planReadingFollowUp(block,'把渠道乙的访问人数改为400人',{form:'stems',lens:'rate'});
  const next=edit.spec.blocks[0];
  assert.equal(next.lens,'rate');
  assert.equal(next.id,block.id);
  assert.equal(next.form,'stems');
  assert.deepEqual(next.items[0],block.items[0]);
  assert.deepEqual(planReading(next).selected,[0]);
  const revised=resolvePage({mode:'patch',patches:[{id:block.id,path:'/items/1/text',value:'渠道乙：400 人访问，20 人下单。'}]},spec(block));
  assert.equal(planReading(revised.spec.blocks[0]).rates.rows[1].percent,'5%');
  assert.throws(()=>resolvePage({mode:'patch',patches:[{id:block.id,path:'/items/1/text',value:'渠道乙：1 人访问，20 人下单。'}]},spec(block)));
  for(const q of ['把渠道甲的下单人数改为-1人','把渠道乙的转化率改为96%','把第二条改为「渠道甲：40 人访问，20 人下单。」'])
    assert.equal(planReadingFollowUp(block,q).action,'clarify',q);
  assert.equal(planReadingFollowUp(next,'看原文').spec.blocks[0].lens,'source');
  assert.equal(planReadingFollowUp(next,'换成对开标尺').spec.blocks[0].form,'spread');
  assert.deepEqual(block,old);
  assert.equal(materialBlock({subject:'rates',text:records}).items.length,2);
});

test('ordering survives a view change, a single-cell revision and a shareable prompt',async()=>{
  const {readingPrompt,readingRoute,readingScene}=await import('../demo/catalog/readings.mjs');
  const {readingForms,readingView}=await import('sayfig');
  const low=ask('谁的转化率最低？');
  const before=low.reading;
  assert.equal(before.rank,'lowest');
  assert.deepEqual(before.selected,[0]);
  assert.equal(ask('哪个渠道的下单人数最少？').selected.join(),'1');
  assert.match(before.summary,/渠道甲.*最低.*6%/);
  const alternative=alternateReading(low.block,'form');
  assert.deepEqual(before.goal,alternative.goal);
  assert.deepEqual(before.rates,alternative.rates);
  assert.equal(alternative.rank,'lowest');
  assert.deepEqual(alternative.selected,[0]);
  const scene=readingScene(alternative,false);
  assert.equal(scene,'rate-stems-lowest');
  const view=readingRoute(scene,planReading(block));
  const restored=planReading(block,view);
  assert.deepEqual(readingView(restored),readingView(alternative));
  const roundtrip=understand({question:readingPrompt(restored,readingForms)});
  assert.deepEqual(roundtrip.reading.selected,before.selected);
  assert.equal(roundtrip.reading.rank,'lowest');
  const edited=planReadingFollowUp(block,'把渠道乙的访问人数改为 500 人',view);
  const plan=planReading(edited.spec.blocks[0]);
  assert.deepEqual(plan.selected,[1]);
  assert.equal(plan.form,'stems');
  assert.match(plan.summary,/乙.*最低.*4%/);
  const focus=planReadingFollowUp(edited.spec.blocks[0],'改看最高值');
  assert.deepEqual(planReading(focus.spec.blocks[0]).selected,[0]);
  const target=planAnswer(spec(block),{question:'哪一组转化率最低？'});
  assert.equal(target.decision.reading.rank,'lowest');
  assert.equal(target.spec.blocks[0].rank,'lowest');
  const live=planReading(low.block,{},true);
  assert.deepEqual(live.rates.lowest,{base:[],count:[],rate:[]});
  assert.doesNotMatch(REGISTRY.get('reading').render(low.block,{live:true}),/data-lowest/);
  assert.equal(REGISTRY.get('reading').render(low.block,{live:false}).match(/data-lowest/g).length,1);
  assert.ok(validateSpec(spec({...block,rank:'__proto__'}),{strict:true}).length);
  assert.equal(rateBlock({kind:'orders',rows,rank:'wrong'}),undefined);
});

test('one drawing for the supplied groups, including streamed series, with prose, ids, units and history preserved',()=>{
  const chart={type:'columns',id:'ratechart',title:'转化率',unit:'%',items:[{label:'渠道乙',value:35},{label:'渠道甲',value:65}]};
  const same={...chart,id:'counts',title:'下单人数',unit:'人'};
  const other={...chart,id:'costs',unit:'元',title:'成本'};
  const related={...chart,id:'repeat',title:'复购率'};
  const otherReading=rateBlock({rows,kind:'attendance',id:'other'});
  const prose={type:'text',text:'模型的说明。'};
  const result={blocks:[prose,chart,same,block,related,other,otherReading]};
  const copy=structuredClone(result);
  assert.deepEqual(validateSpec(result,{strict:true}),[]);
  const view=planAnswer(result,{question});
  assert.equal(view.index,1);
  assert.match(view.notice,/合并/);
  assert.equal(view.decision.block.id,'ratechart');
  assert.deepEqual(view.decision.reading.rates.rows.map(r=>r.percent),['6%','10%']);
  assert.deepEqual(view.spec.blocks,[prose,{...block,id:chart.id},related,other,otherReading]);
  assert.deepEqual(validateSpec(view.spec,{strict:true}),[]);
  assert.deepEqual(result,copy);
  const data={datasets:{source:{items:chart.items,unit:'%'}},blocks:[{type:'columns',dataRef:'source',id:'ratechart'}]};
  assert.deepEqual(planAnswer(data,{question}).spec.blocks,view.spec.blocks.slice(1,2));
  assert.deepEqual(planAnswer(result,{question},true).spec,result);
  const scoped=planAnswer(result,{question,blockId:chart.id}).spec;
  assert.deepEqual(scoped.blocks[1],{...chart,measure:'rate'});
  assert.deepEqual(scoped.blocks.slice(2),result.blocks.slice(2));
  const seed=questionPreview({question});
  const project=previewPlanner({question});
  for(const items of [[],[{label:'渠'}],chart.items.slice(0,1),chart.items]){
    const partial={blocks:[prose,{...chart,items},other]};
    for(const interim of [project(partial),keepQuestionPreview(seed,partial),keepQuestionPreview(seed,project(partial))]){
      assert.deepEqual(interim.blocks.map(b=>b.type),['text','reading','columns']);
      assert.deepEqual(interim.blocks[1].items,block.items);
      assert.deepEqual(interim.blocks[2],other);
    }
  }
});

test('serializing a typed reading streams the selected measure, rank and form before the first item',()=>{
  const named=[{...rows[0],name:'自有2店'},{...rows[1],name:'分部 3 人组'}];
  const typed=rateBlock({kind:'orders',rows:named,lens:'rate',rank:'lowest',form:'stems',id:'test'});
  const json=JSON.stringify(typed);
  const raw=normalizeBlock(parsePartialJson(json.slice(0,json.indexOf('},{')+1)),true);
  const p=planReading(raw,{},true);
  assert.deepEqual([p.lens,p.rank,p.form,p.lines.length],['rate','lowest','stems',1]);
  assert.deepEqual(p.selected,[]);
  assert.deepEqual(planReading(typed).rates.rows.map(r=>r.name),named.map(r=>r.name));
});
