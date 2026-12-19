import {test} from 'node:test';
import assert from 'node:assert/strict';
import {understand,calculateMetric,validateSpec} from 'sayfig';
import {chartOptions} from '../dist/chat/charts.mjs';

const facts=(values,unit='个',labels)=>({unit,items:values.map((value,i)=>({label:labels?.[i]??(i+1)+'月',value}))});
const sales=facts([126,165,148,192,205,236]);
const ask=(question,data=sales,metric)=>understand({question,data,metric});
const high=r=>r.analysis.highest.map(i=>r.analysis.points[i].label);
const ok=r=>{assert.equal(r.action,'render',JSON.stringify(r));assert.deepEqual(validateSpec({blocks:[r.block]},{strict:true}),[]);return r};
const round=n=>Number(n.toFixed(2));
test('the same six observations support three different comparisons, not six synthetic changes',()=>{
  const old=structuredClone(sales);
  for(const [questions,metric,unit,values,winner] of [
    [['哪个月销量最高？','比较销量','Which month had the highest sales?'],'value','个',[126,165,148,192,205,236],'6月'],
    [['哪个月比上月多卖的个数最多？','哪个月增长最多','逐月增量','largest absolute increase'],'delta','个',[39,-17,44,13,31],'4月'],
    [['哪个月环比增长率最高？','哪月环比增幅最大','月度增速','highest growth rate'],'growthRate','%',[30.95,-10.30,29.73,6.77,15.12],'2月']
  ])for(const q of questions){
    const r=ok(ask(q));
    assert.equal(r.displayedMetric,metric);
    assert.equal(r.analysis.metric,metric);
    assert.deepEqual(high(r),[winner]);
    assert.deepEqual(r.analysis.input,sales.items);
    assert.equal(r.block.unit,unit);
    assert.deepEqual(r.block.items.map(x=>round(x.value)),values);
    assert.deepEqual(r.block.items.map(x=>x.label),sales.items.slice(6-values.length).map(x=>x.label));
    r.analysis.points.forEach((p,i)=>{
      assert.deepEqual(p.rows,metric==='value'?[i]:[i,i+1]);
      assert.equal(p.value,r.block.items[i].value);
    });
    if(metric!=='value')for(const t of ['donut','mosaic','segments'])assert.ok(!chartOptions(r.block).includes(t));
  }
  assert.deepEqual(sales,old);
});
test('a combined question keeps the original trend, a change affects the two adjacent pairs',()=>{
  const r=ok(ask('画出变化趋势，哪个月增长最多？'));
  assert.equal(r.block.type,'trend');
  assert.deepEqual(r.block.items,sales.items);
  assert.equal(r.displayedMetric,'value');
  assert.equal(r.analysis.metric,'delta');
  assert.deepEqual(high(r),['4月']);
  const changed=structuredClone(sales);
  changed.items[2].value=168;
  const next=ok(ask('哪个月增量最大',changed));
  assert.deepEqual(high(next),['2月']);
  assert.deepEqual(next.block.items.map(x=>x.value),[39,3,24,13,31]);
  assert.deepEqual(next.analysis.points.flatMap((x,i)=>x.value!==r.analysis.points[i].value?[x.label]:[]),['3月','4月']);
  const growth=ok(ask('给出环比增长率的变化趋势'));
  assert.equal(growth.block.type,'trend');
  assert.equal(growth.displayedMetric,'growthRate');
  assert.equal(growth.block.items.length,5);
});
test('ambiguity, dimensions, time granularity, baseline and text preference are explicit',()=>{
  for(const q of ['增长最快的是哪月？','算一下环比','fastest growth','同时给出增量和增长率']){
    const r=ask(q);
    assert.equal(r.action,'clarify');
    assert.deepEqual(r.choices,['delta','growthRate']);
    assert.deepEqual(high(ok(ask(q,sales,'delta'))),['4月']);
    assert.deepEqual(high(ok(ask(q,sales,'growthRate'))),['2月']);
  }
  assert.equal(ask('只用文字回答哪月增长最多',sales,'delta').action,'text');
  for(const [q,source] of [
    ['计算同比增长率',sales],['比上月多几个',facts([2,4],'个',['周一','周二'])],
    ['月增量',facts([1,2],'个',['1月','3月'])],['增量',facts([2,5],'件',['A','B'])],
    ['月增量',facts([2,5],'件',['2月','一月'])],['增量',facts([2,5],'件',['1月','一月'])],
    ['月增量',{...sales,relation:'categories'}],['增量',{...sales,relation:'metrics'}],
    ['增量',{items:[{label:'1月',value:2,unit:'件'},{label:'2月',value:3,unit:'元'}]}],
    ['环比增长率',facts([0,2])],['环比增长率',facts([4,-1,2])],['环比增长率',facts([10,20],'℃')],
    ['相差几个百分点',sales],['增量',facts([1])],['相邻增量',facts([Infinity,1])],
    ['月增量',facts([1,2],'件',['2026-02-28','2026-03-02'])],
    ['增长率',facts([1,2],'件',['2026-12','2027-02'])],
  ]) assert.equal(ask(q,source).action,'clarify',q+' '+JSON.stringify(source));
  for(const labels of [['2026年12月','2027年1月'],['2026-12','2027-01'],['2024-02-28','2024-02-29'],['2026-Q4','2027-Q1'],['周日','周一']])
    assert.equal(ok(ask('增量',facts([1,2],'件',labels))).block.items[0].value,1);
  assert.equal(ok(ask('增量',{...facts([1,2],'件',['甲','乙']),relation:'ordered'})).block.items[0].value,1);
  assert.equal(ok(ask('环比增长率',facts([4,0]))).block.items[0].value,-100);
});
test('percentage points, relative change, already-derived inputs and unrounded ties',()=>{
  const data=facts([20,25],'%');
  const points=ok(ask('转化率上升了几个百分点？',data));
  assert.equal(points.block.unit,'个百分点');
  assert.equal(points.block.items[0].value,5);
  const rate=ok(ask('转化率的相对增长率',data));
  assert.equal(rate.block.unit,'%');
  assert.equal(rate.block.items[0].value,25);
  for(const metric of ['growthRate','delta']){
    const source={...facts([10,20,-1],metric==='delta'?'件':'%'),measure:metric};
    const r=ok(ask('哪月最高',source,metric));
    assert.equal(r.analysis.computed,false);
    assert.deepEqual(r.block.items,source.items);
    assert.equal(ask('换算',source,metric==='delta'?'growthRate':'delta').action,'clarify');
  }
  const report=ok(understand({question:'哪个月增长率最高？',answer:'月份,增长率(%)\n2月,18\n3月,12\n4月,6'}));
  assert.equal(report.analysis.computed,false);
  assert.equal(report.block.items.length,3);
  const tie=ok(ask('增量',facts([0.1,0.2,0.3])));
  assert.deepEqual(high(tie),['2月','3月']);
  assert.deepEqual(high(ok(ask('增长率',facts([0.1,0.11,0.121])))),['2月','3月']);
  const close=ok(ask('增长率',facts([100000,110000,121001])));
  assert.deepEqual(close.block.items.map(({value})=>round(value)),[10,10]);
  assert.deepEqual(high(close),['3月']);
});
test('fixed-seed trials compare change, ratio, source rows and winners against integer arithmetic',()=>{
  let seed=85;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed};
  for(let n=0;n<250;n++){
    const values=Array.from({length:2+random()%11},()=>1+random()%10000);
    const source=facts(values);
    for(const metric of ['delta','growthRate']){
      const r=calculateMetric(source,metric);
      assert.ok(r.ok);
      const {points,highest,lowest}=r.analysis;
      const vs=values.slice(1).map((v,i)=>metric==='delta'?v-values[i]:(v-values[i])*100/values[i]);
      assert.equal(points.length,vs.length);
      points.forEach(({value},i)=>assert.ok(Math.abs(value-vs[i])<=Math.max(1,Math.abs(vs[i]))*1e-12));
      assert.deepEqual(highest,vs.flatMap((v,i)=>v===Math.max(...vs)?[i]:[]));
      assert.deepEqual(lowest,vs.flatMap((v,i)=>v===Math.min(...vs)?[i]:[]));
    }
  }
});

test('fixed language matrix and near-neighbour controls',async()=>{
  const {evaluate}=await import('../examples/evaluate.mjs');
  assert.deepEqual(evaluate({understand}).filter(row=>!row.pass),[]);
  assert.equal(ok(ask('每月销量占总数的百分之几？')).block.type,'segments');
  assert.equal(ok(ask('比上月多卖了百分之几？')).analysis.metric,'growthRate');
  assert.equal(ok(ask('哪月新增用户最多？')).analysis.metric,'value');
  assert.equal(ok(ask('不要只用文字，画出趋势。')).block.type,'trend');
  assert.equal(ask('不要画图，文字解释增量。').action,'text');
  assert.equal(ask('只需要文字说明哪月最高。').action,'text');
  assert.equal(ok(ask('哪月总销量最低？')).focus,'lowest');
});

test('explicit endpoints keep their direction and origin, separate from ordinary adjacent changes',()=>{
  for(const q of ['从三月到六月增长多少？','6月比3月多卖了多少？','3月和6月的销量差额']){
    const result=ok(ask(q));
    assert.deepEqual(result.analysis.points,[{label:'3月 → 6月',value:88,rows:[2,5]}]);
    assert.equal(result.block.type,'stats');
  }
  assert.equal(round(ok(ask('六月比三月增长了百分之几？')).analysis.points[0].value),59.46);
  assert.equal(round(ok(ask('三月比六月的变化率')).analysis.points[0].value),-37.29);
  assert.equal(ask('从三月到七月增长了多少？').action,'clarify');
  assert.equal(ask('年增长率最高的月份').action,'clarify');
  assert.equal(ok(ask('一月到六月分别卖出126、165、148、192、205、236个。增量最大的是哪月？')).analysis.points.length,5);
  assert.equal(ok(ask('一月到六月逐月增长率最高的是哪月？')).analysis.points.length,5);
  const typed=calculateMetric(sales,'delta',{from:'1月',to:'5月'});
  assert.ok(typed.ok);
  assert.deepEqual(typed.analysis.points[0],{label:'1月 → 5月',value:79,rows:[0,4]});
  assert.ok(!calculateMetric(sales,'delta',{from:'1月',to:'一月'}).ok);
  const custom={...facts([12,13,20],'页',['开学','期中','期末']),relation:'ordered'};
  const result=ok(understand({question:'读书进展',metric:'delta',interval:{from:'开学',to:'期末'},data:custom}));
  assert.equal(result.analysis.points[0].value,8);
});

test('negative changes, no declines and zero do not highlight a positive maximum as a drop',()=>{
  const low=ok(ask('跌幅最大的是哪月？'));
  assert.equal(low.focus,'lowest');
  assert.match(low.reason,/3月/);
  const down=ok(ask('哪些月的增量为负？',facts([100,80,95,70,70])));
  assert.equal(down.focus,'negative');
  assert.match(down.reason,/2月、4月/);
  const none=ok(ask('哪月跌幅最大？',facts([6,7,8])));
  assert.equal(none.focus,'none');
  assert.match(none.reason,/没有出现下降/);
});

test('untagged percentages with no clear baseline are not silently transformed twice',()=>{
  const percent=facts([12,16,22],'%');
  assert.equal(ask('哪个月增长率最高？',percent).action,'clarify');
  assert.equal(ok(ask('哪个月增长率最高？',{...percent,measure:'growthRate'})).analysis.computed,false);
  assert.equal(ok(ask('哪个月增长率最高？',{...percent,measure:'rate'})).analysis.computed,true);
});

test('filter direction before ranking, including ties, flat months, and empty selections',()=>{
  const changes=facts([50,40,39,39,45,44,50]);
  const select=(q,d=changes)=>{
    const r=ok(ask(q,d));
    return r.selected.map(i=>r.analysis.points[i].label);
  };
  assert.deepEqual(select('哪月跌幅最小？'),['6月']);
  assert.deepEqual(select('哪月跌幅最小？',facts([50,40,39])),['3月']);
  assert.deepEqual(select('哪个月下降最少？'),['3月','6月']);
  assert.deepEqual(select('哪个月增长最少？'),['5月','7月']);
  assert.deepEqual(select('哪些月有增长？'),['5月','7月']);
  assert.deepEqual(select('哪些月销量下降了？'),['2月','3月','6月']);
  assert.deepEqual(select('哪几个月销量和上个月持平？'),['4月']);
  assert.deepEqual(select('哪月卖得最少？'),['3月','4月']);
  const falling=facts([50,40,39,39]);
  assert.deepEqual(select('哪个月增长最多？',falling),[]);
  assert.deepEqual(select('哪个月增量最高？',falling),['4月']);
  assert.deepEqual(select('哪个月增长率最高？',falling),['4月']);
  assert.deepEqual(select('哪个月增长幅度最大？',sales),['2月']);
  assert.match(ask('哪个月增加最多？',falling).reason,/没有出现增长/);
  assert.equal(ask('哪月增长率最高？请只给数字').action,'text');
  assert.equal(ask('哪个月卖得最多？只说结果就行').action,'text');
  assert.equal(ask('平均每月增加多少个？').action,'text');
  assert.equal(ok(ask('画出每月的平均销量走势')).analysis.metric,'value');
});
