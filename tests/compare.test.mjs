import test from 'node:test';
import assert from 'node:assert/strict';
import {comparePeriods,compareBases,periodFigure} from 'sayfig';
import {comparisonPair,periodReading,asSeries,samples,equality} from '../demo/compare/read.mjs';

const data=(values=samples.coffee.values)=>({
  unit:'杯',items:values.map((value,i)=>({label:i+1+'月',value}))
});
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);

test('one set of dated inputs, three different conclusions; each point stays in its original column',()=>{
  const raw=data(),saved=structuredClone(raw),p=comparePeriods(raw);
  assert.equal(p.ok,true);
  assert.deepEqual(p.highest,{value:[5],delta:[3],growthRate:[1]});
  assert.deepEqual(p.columns[0],{label:'1月',value:40});
  assert.deepEqual(p.columns.map(c=>c.delta),[undefined,32,8,44,-14,38]);
  assert.equal(p.columns[1].growthRate,80);
  approx(p.columns[3].growthRate,55);
  assert.equal(equality(p.columns[3].growthRate,'55%'),' = ');
  assert.match(periodReading(p,3),/44 ÷ 80 = 55%/);
  assert.deepEqual(raw,saved);
  assert.deepEqual(comparisonPair(p),[1,3]);
  const plain=compareBases(p,[1,3]),scaled=compareBases(p,[1,3],true);
  assert.equal(plain.rows[0].from,40);
  assert.equal(plain.rows[1].from,80);
  assert.equal(scaled.rows[0].start,scaled.rows[1].start);
  const gain=r=>r.end-r.start;
  assert.ok(gain(plain.rows[0])<gain(plain.rows[1]));
  assert.ok(gain(scaled.rows[0])>gain(scaled.rows[1]));
  approx(gain(scaled.rows[0])/gain(scaled.rows[1]),80/55);
  assert.ok(gain(compareBases(p,[4,5]).rows[0])<0);
  for(const pair of [[0,4],[2,2],[2,7],[2,2.5]])assert.equal(compareBases(p,pair),undefined);
});

test('changes propagate only to the edited period and adjacent pairs, ties survive and the first period has no baseline',()=>{
  const first=comparePeriods(data()),changed=comparePeriods(data([40,72,65,124,110,148]));
  for(let i=0;i<6;i++){
    assert.equal(first.columns[i].value!==changed.columns[i].value,i===2);
    for(const metric of ['delta','growthRate'])assert.equal(first.columns[i][metric]!==changed.columns[i][metric],i===2||i===3);
  }
  assert.deepEqual(changed.highest.growthRate,[3]);
  const p=comparePeriods(data([5,5,5,5]));
  assert.deepEqual(p.highest,{value:[0,1,2,3],delta:[1,2,3],growthRate:[1,2,3]});
  assert.equal(compareBases(p,[2,3],true).detail,undefined);
  assert.match(periodReading(p),/并列/);
  const z=comparePeriods(data([0,0,0]));
  assert.equal(z.ok,true);
  assert.equal(z.growthIssue.includes('基期'),true);
  assert.deepEqual(z.highest.growthRate,[]);
  assert.ok(z.columns.every(c=>c.growthRate===undefined));
  assert.equal(compareBases(z,[1,2],true),undefined);
  assert.doesNotMatch(periodFigure(z),/NaN|Infinity|data-metric="growthRate"/);
});

test('large differences keep a common length scale; near differences get separately labelled position bounds',()=>{
  const p=comparePeriods(data(samples.bakery.values));
  const {detail,rows}=compareBases(p,comparisonPair(p),true);
  assert.deepEqual([detail.low,detail.high],[29,32]);
  assert.ok(detail.positions[0]>detail.positions[1]);
  for(let i=0;i<2;i++)approx(detail.low+detail.positions[i]*(detail.high-detail.low),rows[i].change);
  assert.ok(Math.abs(rows[0].end-rows[1].end)<.01);
  assert.ok(Math.abs(detail.positions[0]-detail.positions[1])>.4);
  assert.equal(compareBases(comparePeriods(data()),[1,3],true).detail,undefined);
  assert.match(periodReading(p,1),/≈ 30.95%/);
});

test('comparison never converts unsupported or incomplete input into extra facts',()=>{
  const invalid=[
    {...data(),measure:'delta'},{...data(),measure:'rate'},{...data(),measure:'growthRate'},
    {...data(),relation:'metrics'},{...data(),relation:'parts'},{...data(),unit:'%'},{...data(),unit:'°C'},
    data([-10,15,20]),data([1,NaN]),data([1,Infinity]),data([5]),data([]),data(Array(13).fill(20)),
    {items:[{label:'1月',value:3},{label:'3月',value:4}]},
    {items:[{label:'1月',value:3},{label:'1月',value:4}]},
    {items:[{label:'1月',value:3,unit:'本'},{label:'2月',value:4,unit:'人'}]},
    {items:[{label:'1月',value:3,target:6},{label:'2月',value:4}]},
    {items:[{label:'西边',value:3},{label:'东边',value:4}]}
  ];
  for(const input of invalid)assert.equal(comparePeriods(input).ok,false,JSON.stringify(input));
  assert.ok(asSeries({type:'trend',...data()}));
  assert.equal(asSeries({type:'trend',...data(),title:'月增长率'}),undefined);
  assert.equal(asSeries({type:'trend',...data([31,22])}),undefined);
  assert.equal(asSeries({type:'trend',...data(),measure:'value',title:'留存率'}),undefined);
  const decimal=comparePeriods(data([1.2345,2.2346,3.4567]));
  assert.match(periodFigure(decimal),/>1\.2345<.*>\+1\.0001</);
  const blind=periodFigure(decimal,{showValues:false,title:'最高的是3月，销量 3.4567'});
  assert.doesNotMatch(blind,/最高|1\.2345|3\.4567|data-highest/);
});

test('streaming reserves only named slots, emits no final emphasis and keeps original numbers independent of rounding',()=>{
  const all=data();
  const periods=all.items.map(r=>r.label);
  for(let k=1;k<=periods.length;k++) {
    const input={...all,items:all.items.slice(0,k)},p=comparePeriods(input,{live:true,periods});
    assert.equal(p.received,k);
    assert.equal(p.columns.length,6);
    assert.deepEqual(p.highest,{value:[],delta:[],growthRate:[]});
    assert.equal(compareBases(p,[1,3]),undefined);
    for(const row of p.columns.slice(k))assert.deepEqual(Object.keys(row),['label']);
    const svg=periodFigure(p);
    assert.doesNotMatch(svg,/NaN|Infinity|data-highest/);
    assert.equal(svg.match(/data-metric=/g).length,3*k-2);
  }
  const diverged=comparePeriods({...all,items:all.items.slice(1,4)},{live:true,periods});
  assert.equal(diverged.columns.length,3);
  const untrusted=comparePeriods({relation:'ordered',items:[{label:'<script>',value:1},{label:'b" onload="x',value:2}],unit:'<&'});
  assert.doesNotMatch(periodFigure(untrusted,{title:'<img onerror="alert()"/>'}),/<img |<script| onload="x/);
});

// Decode the shapes instead of reading text, color, selected indices or ranking metadata.
function heights(svg,name){
  const groups=[...svg.matchAll(new RegExp('<g data-metric="'+name+'" data-period="(\\d+)"[^>]*>(.*?)</g>','g'))];
  const band=svg.split('data-band="'+name+'"')[1];
  const zero=Number(band.match(/d="M[\d.]+ ([\d.]+)H[\d.]+" fill="none" stroke="#465653"/)?.[1]);
  return groups.map(([,index,g])=>{
    if(name==='delta'){
      const bar=g.match(/<rect x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)"/);
      if(!bar)return {i:+index,x:undefined,h:0};
      const [,x,y,w,h]=bar.map(Number);
      assert.ok(Math.min(Math.abs(y-zero),Math.abs(y+h-zero))<.001);
      return {i:+index,x:x+w/2,h:y<zero-.001?h:-h};
    }
    const [,x,y]=g.match(/<circle cx="([-\d.]+)" cy="([-\d.]+)"/).map(Number);
    return {i:+index,x,h:name==='value'?-y:zero-y};
  });
}
test('unlabelled geometry preserves order, direction and date alignment under permutations, ties and small differences',()=>{
  const xs=[40,72,80,124,110,148];
  const cases=[...xs.map((_,i)=>xs.slice(i).concat(xs.slice(0,i))),
    [6,6,6,6,6,6],[200,201,199,204,203,206],[100,75,60,50,35,10],samples.bakery.values];
  let comparisons=0;
  for(const raw of cases)for(const compact of [true,false]){
    const p=comparePeriods(data(raw)),svg=periodFigure(p,{showValues:false,compact});
    assert.doesNotMatch(svg,/data-highest|NaN|Infinity/);
    const marks=heights(svg,'value');
    for(const name of ['value','delta','growthRate']){
      const observed=heights(svg,name);
      const truth=raw.map((v,i)=>name==='value'?v:(v-raw[i-1])/(name==='growthRate'?raw[i-1]:1));
      assert.equal(observed.length,name==='value'?6:5);
      for(const a of observed){
        if(a.x!==undefined)assert.ok(Math.abs(a.x-marks[a.i].x)<.001);
        if(name!=='value')assert.equal(Math.sign(a.h),Math.sign(truth[a.i]));
        for(const b of observed)if(a.i<b.i){
          assert.equal(Math.sign(a.h-b.h),Math.sign(truth[a.i]-truth[b.i]),name+' '+raw+' '+a.i+' '+b.i);
          comparisons++;
        }
      }
    }
  }
  assert.equal(comparisons,700);
});
