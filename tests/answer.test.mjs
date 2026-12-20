import { test } from 'node:test';
import assert from 'node:assert/strict';
import {planAnswer, resolvePage, materializePage, validateSpec} from 'sayfig';
import {requestMessages} from '../server/messages.mjs';
import {rateFormatter} from '../dist/text.js';
import {chartOptions} from '../dist/chat/charts.mjs';

const amount=[126,165,148,192,205,236];
const facts='一家面包店一到六月分别卖出 126、165、148、192、205、236 个可颂。';
const ask='哪个月环比增长率最高？请画出各月增长率。';
const question=facts+ask;
const series={id:'sales',type:'trend',unit:'个',items:amount.map((value,i)=>({label:i+1+'月',value}))};
const explanation={type:'text',text:'二月的增长率最高。'};
const raw={blocks:[series,explanation]};
const check=r=>{
  assert.equal(r.decision.action,'render',r.decision.reason);
  assert.deepEqual(validateSpec(r.spec,{strict:true}),[]);
  return materializePage(r.spec).blocks[r.index];
};
const rates=[30.95,-10.30,29.73,6.77,15.12];

test('one-shot prompt negotiation keeps older clients and unrelated provider features unchanged',()=>{
  const request={question,style:'auto',search:true,history:[]};
  const original=requestMessages(request);
  assert.deepEqual(requestMessages({...request,planning:'unknown'}),original);
  const revised=requestMessages({...request,planning:'metrics-v1'});
  assert.deepEqual(revised.slice(1),original.slice(1));
  assert.match(revised[0].content,/"measure":"value"/);
  assert.match(revised[0].content,/"measure":"delta"/);
  assert.match(revised[0].content,/"measure":"growthRate"/);
});

test('the same data give the same answer through prose, raw structured blocks, typed data and rounded provider rates',()=>{
  const initial=structuredClone(raw);
  const rounded={id:'sales',type:'columns',unit:'%',items:[31,-10.3,29.7,6.8,15.1].map((value,i)=>({label:i+2+'月',value}))};
  for(const [spec,q] of [
    [raw,question],
    [{blocks:[{...series,measure:'value'},explanation]},ask],
    [{blocks:[explanation]},question],
    [{blocks:[rounded,explanation]},question],
    [{blocks:[{...rounded,measure:'growthRate'},explanation]},question],
    [{datasets:{a:{items:series.items,unit:'个'}},blocks:[{type:'columns',dataRef:'a',id:'sales'},explanation]},question]
  ]){
    const page=resolvePage(spec).spec;
    const old=structuredClone(page);
    const result=planAnswer(page,{question:q});
    const b=check(result);
    assert.equal(b.type,'columns');
    assert.equal(b.unit,'%');
    assert.deepEqual(b.items.map(x=>Number(x.value.toFixed(2))),rates);
    assert.equal(result.decision.analysis.input.length,6);
    assert.equal(result.decision.analysis.points.length,5);
    assert.deepEqual(result.spec.blocks.find(x=>x.type==='text'),explanation);
    if(spec.blocks.length>1)assert.equal(b.id,'sales');
    assert.deepEqual(check(planAnswer(page,{question:q,metric:'delta'})).items.map(x=>x.value),[39,-17,44,13,31]);
    assert.deepEqual(check(planAnswer(page,{question:q,metric:'value'})).items.map(x=>x.value),amount);
    assert.deepEqual(structuredClone(page),old);
  }
  assert.deepEqual(raw,initial);
  const formatted=rateFormatter(rates);
  assert.equal(formatted(39/126*100),'30.95');
  const distinguish=rateFormatter([10,10.00091]);
  assert.notEqual(distinguish(10),distinguish(10.00091));
});

test('unknown provenance, disagreement and multiple series never silently change the requested quantity',()=>{
  const conflict=structuredClone(raw);
  conflict.blocks[0].items[2].value=149;
  const wrong={blocks:[{...series,unit:'%',items:rates.map((value,i)=>({label:i+2+'月',value:i?value:38}))}]};
  const many={blocks:[series,{...series,id:'b',unit:'元'},explanation]};
  for(const [spec,q] of [[raw,ask],[conflict,question],[wrong,question],[many,question]]){
    const plan=planAnswer(spec,{question:q});
    assert.equal(plan.decision.action,'clarify');
    assert.deepEqual(plan.spec.blocks,spec.blocks);
  }
  const targeted=planAnswer(many,{question,blockId:'sales'});
  assert.equal(check(targeted).items.length,5);
  assert.deepEqual(targeted.spec.blocks.slice(1),many.blocks.slice(1));
  const r=planAnswer(raw,{question:'只要文字，告诉我涨幅。'});
  assert.deepEqual(r.spec.blocks,[explanation]);
  assert.equal(r.decision.action,'text');
});

test('a revised dataset recalculates from original rows, without compounding percentages',()=>{
  const data={datasets:{s:{items:series.items,unit:'个'}},blocks:[{id:'plot',type:'trend',dataRef:'s'},explanation]};
  const q={question:facts+'哪月的增量最大？'};
  const first=planAnswer(data,q);
  assert.deepEqual(check(first).items.map(x=>x.value),[39,-17,44,13,31]);
  const changed=structuredClone(data.datasets);
  changed.s.items[2].value=168;
  const next=resolvePage({mode:'patch',datasets:changed},data);
  const result=planAnswer(next.spec,q,true);
  assert.deepEqual(check(result).items.map(x=>x.value),[39,3,24,13,31]);
  assert.deepEqual(result.decision.analysis.highest,[0]);
  assert.equal(data.datasets.s.items[2].value,148);
  assert.equal(next.spec.blocks[0].dataRef,'s');
  assert.equal(next.spec.datasets.s.items.length,6);
});

test('context prevents normalizing conversion rates that happen to sum to 100%',()=>{
  const page={blocks:[{type:'donut',unit:'%',items:[{label:'自然',value:40},{label:'推广',value:60}]}]};
  const r=planAnswer(page,{question:'比较渠道转化率'});
  assert.equal(r.spec.blocks[0].type,'columns');
  assert.ok(!chartOptions(r.spec.blocks[0]).includes('donut'));
  assert.equal(page.blocks[0].type,'donut');
});

test('every JSON prefix draws only sealed pairs, without final conclusions or a temporary raw curve',async()=>{
  const {previewPlanner}=await import('../dist/answer.js');
  const {parsePartialJson}=await import('sayfig');
  const body=JSON.stringify({blocks:[{type:'trend',id:'sales',measure:'value',unit:'个',items:series.items},explanation]});
  const project=previewPlanner({question});
  const counts=new Set();
  for(let i=0;i<=body.length;i++){
    const input=resolvePage(parsePartialJson(body.slice(0,i)),null,true);
    if(!input?.spec.blocks?.length)continue;
    const preview=project(input.spec).blocks[0];
    if(!preview.items)continue;
    assert.equal(preview.type,'columns');
    assert.equal(preview.note,undefined);
    const vs=preview.items.map(x=>+x.value.toFixed(2));
    assert.deepEqual(vs,rates.slice(0,vs.length));
    counts.add(vs.length);
  }
  assert.deepEqual([...counts],[0,1,2,3,4,5]);
  const text=previewPlanner({question:'只要文字，哪个月最多？'})(raw);
  assert.deepEqual(text.blocks,[explanation]);
});

test('ordinary legacy charts remain readable and long text-only replies preserve all numeric rows',()=>{
  assert.equal(planAnswer(raw,{question:'请画趋势。'}).decision,undefined);
  assert.equal(planAnswer(raw,{question,blockId:'absent'}).decision.action,'clarify');
  const long={blocks:[{type:'heatmap',unit:'个',items:Array.from({length:84},(_,i)=>({label:'第'+(i+1)+'个门店的总销量',value:i+1}))}]};
  const {spec}=planAnswer(long,{question:'请只用文字告诉我每家门店的数据。'});
  assert.ok(spec.blocks.every(b=>b.type==='text'));
  assert.equal(spec.blocks.flatMap(b=>b.text.split('\n')).length,84);
  assert.deepEqual(validateSpec(spec,{strict:true}),[]);
  const independent={blocks:[{type:'donut',measure:'value',unit:'%',items:[{label:'甲',value:40},{label:'乙',value:60}]}]};
  assert.equal(planAnswer(independent,{question:'转化率占比'}).spec.blocks[0].type,'columns');
});

test('an original trend can point at a change even when raw values coincide',()=>{
  const source={...series,measure:'value'};
  for(const [values,expected] of [[amount,[3]],[[10,20,20,19,20,20],[1]],[[10,8,6,6,3,3],[]]]){
    const b={...source,items:source.items.map((x,i)=>({...x,value:values[i]}))};
    const r=planAnswer({blocks:[b,explanation]},{question:'画出销量趋势，哪个月增长最多？'});
    assert.deepEqual(check(r).focusRows,expected);
    assert.equal(check(r).note,r.decision.block.note);
    assert.deepEqual(r.spec.blocks[0].items,b.items);
    assert.deepEqual(r.spec.blocks[1],explanation);
    assert.ok(!Object.hasOwn(b,'focusRows'));
    assert.deepEqual(r.decision.selected.map(i=>r.decision.analysis.points[i].rows.at(-1)),expected);
  }
});

test('an input preview requires unambiguous, complete user records and no provisional conclusions',async()=>{
  const {questionPreview,keepQuestionPreview}=await import('../dist/answer.js');
  const preview=questionPreview({question:'书店从周一到周日每天售出 54、108、76、92、88、153、129 本书。画出每天的销量走势。'});
  assert.equal(preview.unit,'本');
  assert.deepEqual(preview.items.map(x=>x.value),[54,108,76,92,88,153,129]);
  assert.deepEqual(preview.items.map(x=>x.label),Array.from('一二三四五六日',x=>'周'+x));
  assert.equal(preview.note,undefined);
  assert.equal(preview.focusRows,undefined);
  const partial={...preview,items:preview.items.slice(0,2)};
  assert.equal(keepQuestionPreview(preview,{blocks:[partial]}).blocks[0].items.length,7);
  assert.equal(keepQuestionPreview(preview,{blocks:[preview]}),undefined);
  assert.equal(keepQuestionPreview(preview,{blocks:[{...partial,unit:'元'}]}),undefined);
  assert.equal(keepQuestionPreview(preview,{blocks:[{...partial,items:[{label:'周一',value:105}]}]}),undefined);
  for(const question of [
    '周一到周五分别售出 12、17、18 本。画趋势。',
    '周一到周五每天 12、17、18、19、21、22 本。画趋势。',
    '周一到周三一共 200 本。画趋势。',
    '周一到周三分别 12、20、30 本。只用文字回答。',
    '周一到周三分别 12、20、30 本。周四到周六分别 21、30、87 本。画趋势。',
    '查一下杭州天气。','周一 12 本，周二 10 元。画趋势。'
  ])assert.equal(questionPreview({question}),undefined,question);
});

test('an explicitly requested time window can be prepared without guessing dates or missing observations',async()=>{
  const {questionPeriods}=await import('../dist/answer.js');
  const dates=question=>questionPeriods({question});
  assert.deepEqual(dates('周一到周日画销量走势'),['周一','周二','周三','周四','周五','周六','周日']);
  assert.deepEqual(dates('请画2月到六月的趋势'),['2月','3月','4月','5月','6月']);
  assert.deepEqual(dates('Q1–Q4 走势'),['Q1','Q2','Q3','Q4']);
  for(const q of ['画一周的走势','从周四到周二的趋势','从11月至2月的趋势','Q1至Q3的增长率趋势',
    '只要文字，周一到周日的走势','1月至4月和7月至9月的走势','给我写一首周一到周日的诗',
    '一到六月分别卖出 10、12 个，画趋势'])assert.equal(dates(q),undefined,q);
});
