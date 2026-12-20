import {test} from 'node:test';
import assert from 'node:assert/strict';
import {comparePeriods,periodSummary,planFollowUp,planAnswer,understand,validateSpec} from 'sayfig';
import {sharedSeries,trialSeries} from '../demo/catalog/series.mjs';

const facts=(values=[126,165,148,192,205,236],unit='个',labels)=>
  ({items:values.map((value,i)=>({label:labels?.[i]??i+1+'月',value})),unit,measure:'value',relation:'ordered'});
const sales=facts();
const apply=(source,request)=>{
  const plan=planFollowUp(source,request);
  assert.equal(plan.action,'apply',JSON.stringify(request));
  assert.deepEqual(validateSpec(plan.spec,{strict:true}),[]);
  return plan;
};

test('one correction creates a reversible raw snapshot, with both neighboring differences recomputed',()=>{
  const initial=structuredClone(sales);
  const change=apply(sales,'请把三月改成 168 个。');
  const next=change.spec.blocks[0];
  assert.deepEqual(change.edits,[{label:'3月',before:148,value:168}]);
  assert.deepEqual(next.items.map(r=>r.value),[126,165,168,192,205,236]);
  assert.equal(next.measure,'value');
  assert.match(change.summary,/6月原值最高（236个），2月增量最高（39个），2月增长率最高（30.95%）/);
  const delta=apply(next,'改成增量');
  const rate=apply(delta.spec.blocks[0],'那增长率呢？');
  const back=apply(rate.spec.blocks[0],'看原始数据');
  for(const [plan,metric] of [[delta,'delta'],[rate,'growthRate'],[back,'value']]){
    assert.equal(plan.metric,metric);
    const rendered=planAnswer(plan.spec,{question:'比较各期记录',metric});
    assert.equal(rendered.decision.action,'render');
    assert.equal(rendered.decision.displayedMetric,metric);
    assert.deepEqual(rendered.decision.analysis.input,next.items);
    if(metric==='delta')assert.deepEqual(rendered.spec.blocks[0].items.map(r=>r.value),[39,3,24,13,31]);
    assert.deepEqual(plan.spec.blocks[0].items,next.items);
    assert.notEqual(plan.spec.blocks[0].items,next.items);
  }
  assert.match(rate.summary,/^2月增长率最高（30.95%）/);
  assert.deepEqual(initial,sales);
  assert.equal(periodSummary(comparePeriods(sales,{live:true})),'');
});

test('local follow-ups require a single continuous series, explicit units when supplied and a unique period',()=>{
  const week=facts([10,9,18,20,15,21,12],'本',['星期一','星期二','星期三','星期四','星期五','星期六','星期天']);
  assert.equal(apply(week,'周日更正为 24 本').edits[0].label,'星期天');
  assert.equal(apply(week,'哪一天增量最大？').metric,'delta');
  assert.equal(apply(facts([.1,.2,.4],'元'),'3月调整为0.3元').summary.includes('并列最高（0.1元）'),true);
  assert.equal(apply(facts([1,2,3],'元',['2026-01','2026-02','2026-03']),'2026年2月改为4元').edits[0].value,4);
  assert.equal(apply(facts([1,2,3],'台',['Q1','Q2','Q3']),'q3改成8').edits[0].value,8);
  for(const q of ['把三月改成168元','七月改成 9','3月改为-1','3月改成148个','3月改为123456789012345.67']){
    const plan=planFollowUp(sales,q);
    assert.equal(plan.action,'clarify',q);
    assert.ok(plan.reason);
  }
  for(const q of ['哪个月增长最快','改成柱状图','帮我联网核实三月','如果把三月改成168个，会怎样？','三月改成168个可以吗',
    '不要把三月改成168个','3月改为1 68个','3月改为168个，解释原因','只要文字','哪一年增长率最高？','3月和4月交换','增量和增长率呢？'])
    assert.equal(planFollowUp(sales,q).action,'pass',q);
  for(const invalid of [facts([1,2]),facts([1,2,3],'%'),facts([1,2,3],'°C'),facts([1,2,-1]),
    facts([12,45,12],'个',['一月','二月','四月']),facts([1,3,4],'元',['今天','明天','后天']),
    {...sales,measure:'delta'},{...sales,relation:'parts'},{...sales,items:[...sales.items,{label:'7月',value:11,unit:'元'}]}])
    assert.equal(planFollowUp(invalid,'3月改为88').action,'pass');
});

test('an editor applies a checked group atomically, with no silent overwrite or made-up rates',()=>{
  const next=apply(sales,[{label:'三月',before:148,value:0},{label:'4月',before:192,value:208}]);
  assert.equal(next.edits.length,2);
  assert.match(next.summary,/不能统一比较增长率/);
  assert.doesNotMatch(next.summary,/增长率最高|NaN|Infinity/);
  assert.equal(planFollowUp(next.spec.blocks[0],'增长率呢？').action,'clarify');
  assert.equal(apply(next.spec.blocks[0],'看增量').metric,'delta');
  for(const edit of [{label:'3月',value:111},{label:'4月',before:200,value:201},
    {label:'九月',value:87},{label:'4月',value:Infinity},{label:'4月',value:-5}]){
    const result=planFollowUp(sales,[{label:'三月',value:168},edit]);
    assert.equal(result.action,'clarify');
    assert.equal(sales.items[2].value,148);
    assert.equal(sales.items[3].value,192);
  }
});

test('a request for three distinct maxima carries all three winners without picking just one',()=>{
  const question='请画出走势，同时比较各期的原值、增量和增长率，分别在哪一期最高？';
  const d=understand({question,data:sales});
  assert.equal(d.action,'render');
  assert.deepEqual(d.block.items,sales.items);
  assert.deepEqual(d.comparison.highest,{value:[5],delta:[3],growthRate:[1]});
  assert.equal(d.choices,undefined);
  assert.equal(d.focus,'none');
  assert.match(d.reason,/4月增量最高（44个）/);
  const q=sharedSeries().text+question;
  for(const spec of [{blocks:[{type:'text',text:'三项的答案不同。'}]},{blocks:[{type:'trend',...sales}]}]){
    const answer=planAnswer(spec,{question:q});
    assert.deepEqual(answer.decision.comparison.highest,d.comparison.highest);
    assert.equal(answer.spec.blocks[answer.index].items.length,6);
  }
  assert.equal(understand({question:'只用文字回答，'+question,data:sales}).action,'text');
  assert.equal(understand({question:'要看原值、增量和增长率，还是只看最高？',data:sales}).action,'clarify');
  assert.equal(understand({question:'哪期增长最快？',data:sales}).action,'clarify');
  assert.equal(understand({question,data:facts([1,2,4],'%')}).action,'clarify');
});

test('the four catalog entries share confirmed rows while a conversation and public sample stay independent',()=>{
  const example=sharedSeries(), source=facts([3.2,7.1,6.5],'公里',['周五','周六','周日']);
  const current=sharedSeries(source);
  let count=0;
  const release=current.observe(()=>count++);
  assert.deepEqual(current.normalize(current.text),[3.2,7.1,6.5]);
  current.update([3.2,7.1]);
  current.update([3.2,NaN,6.5]);
  current.update([3.2,-3,6.5]);
  assert.equal(count,0);
  current.update([3.2,8.5,6.5]);
  assert.equal(count,1);
  assert.deepEqual(current.edits,[{label:'周六',before:7.1,value:8.5}]);
  assert.equal(source.items[1].value,7.1);
  assert.equal(example.values[1],165);
  release();
  current.update(current.sample.initial);
  assert.equal(count,1);
  assert.equal(current.changed,false);
});

test('only a validated continuous record can replace the sample between activities',()=>{
  const custom=trialSeries('周五 3.1 公里，周六 8.5 公里，周日 5 公里。');
  assert.deepEqual(custom.values,[3.1,8.5,5]);
  assert.equal(custom.unit,'公里');
  for(const raw of [undefined,'','家庭 13 元，商店 34 元，公园 4 元。','1月 3 个，2月 5 个，4月 2 个。',
    facts([22,30,32],'%'),facts([8,11,12],'℃'),facts([1,2,-1]),facts([1,2]),{...sales,measure:'delta'}])
    assert.equal(trialSeries(raw),undefined);
  const sample=sharedSeries();
  assert.equal(sample.normalize(sample.text.replace('148','-1')),undefined);
  assert.deepEqual(trialSeries(sample.text.replace('148','2.5')).values,[126,165,2.5,192,205,236]);
  assert.equal(sample.values[2],148);
});
