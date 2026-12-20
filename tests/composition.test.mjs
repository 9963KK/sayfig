import test from 'node:test';
import assert from 'node:assert/strict';
import {artIds,planComposition,REGISTRY} from 'sayfig';
import {esc,num,list,fmt} from '../dist/text.js';
import {projectVisual} from '../dist/chat/charts.mjs';
import '../dist/chat/editions.mjs';
import {tileRects,ringStep,wovenScale} from '../dist/chat/plates.mjs';
import {samples,tasks,examine,available} from '../demo/composition/model.mjs';
import {rounds} from '../demo/composition/rounds.mjs';

const {books}=samples;
const record=(values=books.initial,options={})=>({type:'columns',unit:'本',relation:'ordered',
  items:values.map((value,i)=>({value,label:books.labels[i]??'店'+i})),...options});
const overview={task:'overview',whole:true};
const apply=(b,style,options={})=>planComposition(b,{style,...options}).applied;
function render(b,style,options={},live=false){
  const v=projectVisual(b,style,'auto',!live,{...options,auto:true});
  assert.equal(v.block.type,'composition',style+' '+v.plan.reason);
  assert.equal(v.block.edition,style);
  const html=REGISTRY.get('composition').render(v.block,{esc,num,list,fmt,live});
  assert.doesNotMatch(html,/NaN|undefined|Infinity|<script|<iframe/);
  return html;
}
const fits=p=>p.candidates.filter(c=>c.eligible).map(c=>c.style).sort();
const close=(a,b,eps=.001)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b);
const rows=svg=>svg.split(/<g data-row="\d+"[^>]*>/).slice(1);
const attr=(s,key)=>Number(s.match(new RegExp('\\b'+key+'="([^"]+)"'))[1]);

test('one source, six questions, six preferred compositions with the correct evidence',()=>{
  const expected={trend:'shanshui',share:'abstract',compare:'swiss',change:'weave',collection:'botanic',rhythm:'rhythm'};
  const input=structuredClone(books);
  for(const [task,id] of Object.entries(expected)){
    const {plan,block}=examine(books,books.initial,task);
    assert.equal(plan.recommended,id);
    assert.equal(plan.applied,id);
    assert.equal(plan.mode,'auto');
    assert.deepEqual(plan.selected,[task==='change'?4:5]);
    assert.equal(block.items[plan.selected[0]].value,task==='change'?65:153);
    assert.equal(plan.candidates.length,6);
    for(const c of plan.candidates){
      assert.ok(c.reason);
      assert.equal(c.eligible,c.encoding!=='none');
    }
  }
  assert.deepEqual(input,books);
  assert.deepEqual(fits(examine(books,books.initial,'overview').plan),[...artIds].sort());
  assert.deepEqual(fits(examine(books,books.initial,'share').plan),['abstract','rhythm','swiss']);
  assert.deepEqual(fits(examine(books,books.initial,'change').plan),['swiss','weave']);
  assert.deepEqual(examine(books,books.initial,'change').block.items.map(x=>x.value),[54,-32,16,-4,65,-24]);
});

test('neighboring changes keep the same zero line but answer a different question from growth rates',()=>{
  const bakery=samples.bakery;
  const delta=examine(bakery,bakery.initial,'change');
  const growth=examine(bakery,bakery.initial,'growth');
  for(const r of [delta,growth]){
    assert.equal(r.plan.recommended,'weave');
    assert.equal(r.block.items.length,5);
    assert.equal(r.block.items[0].label,'2月');
    assert.deepEqual(r.data.items.map(row=>row.value),bakery.initial);
    assert.equal(r.opts.whole,false);
  }
  assert.equal(delta.plan.selected[0],2);
  assert.equal(growth.plan.selected[0],0);
  assert.equal(delta.block.unit,'个');
  assert.equal(growth.block.unit,'%');
  assert.match(growth.block.title,/增长率/);
  assert.equal(growth.fact,'2月增长率最高，+30.95%');
  assert.equal(examine(bakery,bakery.initial,'growth',true).block.note,undefined);
  assert.match(examine(bakery,[126,0,148,192,205,236],'growth').error,/基期/);
  assert.ok(!available(samples.climate,'growth'));
});

test('every available sample/goal keeps all rows and uses only the geometries it advertises',()=>{
  let count=0;
  for(const sample of Object.values(samples))for(const task of Object.keys(tasks)){
    if(!available(sample,task))continue;
    const {block,opts,plan,error}=examine(sample,sample.initial,task);
    assert.equal(error,undefined,task+' '+sample.name);
    const old=structuredClone(block);
    for(const style of artIds){
      const view=projectVisual(block,style,'auto',true,opts);
      assert.equal(view.plan.applied===style,fits(plan).includes(style),[task,style,sample.name].join(' '));
      if(view.plan.applied===style){
        const html=render(block,style,opts);
        assert.equal(rows(html).length,block.items.length);
        assert.equal((html.match(/<li /g)??[]).length,block.items.length);
        assert.ok(html.includes(block.title));
        if(block.note)assert.ok(html.includes(block.note));
        count++;
      }else assert.equal(view.block,block);
    }
    assert.deepEqual(block,old);
  }
  assert.ok(count>100);
  assert.match(examine(books,Array(7).fill(0),'share').error,/合计/);
});

test('unit, missing time, independent denominators, signs and capacity constrain manual art too',()=>{
  const b=record(), rate=record([24,26,18,32],{unit:'%',measure:'rate',relation:'categories'});
  assert.equal(apply(b,'abstract'),'original');
  assert.equal(apply(b,'abstract',{whole:true}),'abstract');
  assert.equal(apply({...b,relation:'parts'},'abstract',{whole:false}),'original');
  for(const other of [rate,{...rate,measure:'value',title:'各店转化率'},record([30,70],{unit:'℃'}),
    record([50,-8,15]),record([10,0,2]),record([2,3,2],{measure:'delta'}),record([1,200,100]),record([30,40],{unit:'%'})]){
    assert.equal(apply(other,'abstract',overview),'original');
  }
  assert.deepEqual(fits(planComposition(rate,{whole:true})),['swiss','weave']);
  assert.equal(planComposition(rate,{task:'share',whole:true}).showShares,false);
  assert.equal(apply({...rate,measure:'value'},'abstract',{question:'各渠道转化率',whole:true}),'original');
  assert.equal(apply({...b,relation:'categories'},'shanshui'),'original');
  const missing=record([2,4,6]);missing.items[1].label='周四';
  assert.equal(apply(missing,'shanshui'),'original');
  const mixed=record([1,2,3]);mixed.items[0].unit='元';
  for(const other of [mixed,{...b,relation:'metrics'},{...b,type:'steps'},record([83]),record([1,2,NaN]),record([1,2,Infinity]),
    record([], {items:[{label:'总计',value:10},{label:'甲',value:10}]}),record([],{items:[{label:'甲',value:2},{label:'甲',value:5}]})]){
    assert.equal(fits(planComposition(other)).length,0);
    assert.equal(apply(other,'swiss'),'original');
  }
  assert.equal(apply(record([0,0,0],{type:'trend'}),'auto'),'swiss');
  const near=planComposition(record([199,200,198],{type:'trend'}));
  assert.equal(near.applied,'swiss');
  assert.equal(near.candidates[0].encoding,'position');
  for(const n of [8,9,16,17,42,43,84]){
    const items=Array.from({length:n},(_,i)=>({label:'门店'+i,value:i+10}));
    const p=planComposition({...b,items},overview);
    assert.equal(fits(p).length,n<=8?6:n<=16?3:n<=42?1:0);
    if(n<=42)assert.equal((render({...b,items},'swiss',overview).match(/<li /g)??[]).length,n);
  }
});

test('an explicit chart, question, lock, caption, source and focus rows are respected',()=>{
  const b=record(),old=structuredClone(b);
  for(const style of artIds){
    const v=projectVisual(b,style,'columns',true,{auto:true});
    assert.equal(v.block.type,'columns');
    assert.equal(v.plan.mode,'fixed');
    assert.deepEqual(v.block.items,b.items);
    const selected=render({...b,focusRows:[2,4],focus:'highest'},style,overview);
    assert.deepEqual([...selected.matchAll(/<g data-row="(\d+)" data-selected/g)].map(m=>Number(m[1])),[2,4]);
  }
  assert.deepEqual(b,old);
  assert.equal(projectVisual(b,'auto','auto',true).block,b);
  assert.equal(apply(b,'auto',{question:'画一张柱状图'}),'original');
  assert.equal(apply(b,'original',overview),'original');
  assert.deepEqual(planComposition(record([12,20,20],{focus:'highest'})).selected,[1,2]);
  assert.deepEqual(planComposition(b,{question:'哪天最少'}).selected,[0]);
  assert.deepEqual(planComposition({...b,focus:'none'},{question:'哪天最高'}).selected,[]);
  const hostile=record([7,9,5],{title:'<script>alert(1)</script>',note:'<iframe src="bad">'});
  hostile.items[0].label='<a>';
  const html=render(hostile,'swiss');
  assert.ok(html.includes('&lt;a&gt;') && html.includes('&lt;script&gt;'));
  assert.ok(render(record([1000.001,1000.002]),'swiss').includes('1000.001'));
});

// Decode what is actually drawn. Ignore all text, highlights, colour and data-* values.
function measure(row,id) {
  const rect=row.match(/<rect\b[^>]*>/)?.[0];
  if(id==='shanshui')return -attr(row.match(/<circle\b[^>]*>/)[0],'cy');
  if(id==='botanic'){
    const stalk=row.match(/<path d="M[^"]+? ([\d.]+)"/)[1];
    return 247-Number(stalk);
  }
  if(id==='weave')return attr(rect,'height');
  if(id==='swiss')return attr(rect,'width');
  if(id==='abstract')return attr(rect,'width')*attr(rect,'height');
  if(id==='rhythm')return [...row.matchAll(/stroke-dasharray="([\d.]+) 100"/g)].reduce((s,m)=>s+Number(m[1])/100,0);
}
function decode(style,values) {
  const b=record(values,{focus:'none'});
  const html=render(b,style,{...overview,showValues:false});
  assert.doesNotMatch(html,/data-selected|<b>|<em>|<li /);
  const groups=rows(html);
  assert.equal(groups.length,values.length);
  return groups.map((row,i)=>{
    assert.ok(row.includes('>'+b.items[i].label+'<'));
    assert.doesNotMatch(row,/<text\b[^>]*>[^<]*\d/);
    return measure(row,style);
  });
}
test('each of 42 one-day edits moves that day’s mark even with numbers and answer cues removed',()=>{
  for(const id of artIds){
    const start=decode(id,books.initial);
    for(let i=0;i<7;i++){
      const altered=books.initial.slice();
      altered[i]+=11;
      const shape=decode(id,altered);
      // An endpoint or the tallest bar can stay put after rescaling. Its
      // distance to a reference in the same panel must still change.
      const scaled=xs=>xs.map(x=>(x-Math.min(...xs))/(Math.max(...xs)-Math.min(...xs)));
      const a=scaled(start),b=scaled(shape);
      assert.ok(b.some((x,j)=>Math.abs((x-b[i])-(a[j]-a[i]))>.001),id+' '+i);
    }
  }
});

test('all pairwise comparisons are recoverable from the actual SVG without colour, numbers or focus',()=>{
  const cases=[...Array.from({length:7},(_,i)=>books.initial.slice(i).concat(books.initial.slice(0,i))),
    [90,90,90,90,90,90,90],[23,130,60,117,41,117,130],[135,135,66,77,91,80,99]];
  for(const id of artIds)for(const values of cases){
    const actual=decode(id,values);
    for(let i=0;i<values.length;i++)for(let j=0;j<i;j++){
      const d=actual[i]-actual[j];
      const tolerance=id==='abstract'?1:.003;
      const sign=Math.abs(d)<tolerance?0:Math.sign(d);
      assert.equal(sign,Math.sign(values[i]-values[j]),id+' '+values[i]+' '+values[j]);
    }
  }
});

test('coverage is proportional to the actual common denominator, with no overlap or lost slivers',()=>{
  const values=books.initial,sum=700;
  const {opts,block}=examine(books,values,'share',true);
  const pictures=['abstract','rhythm','swiss'].map(id=>rows(render(block,id,opts)));
  for(const [i,v] of values.entries()){
    const tile=pictures[0][i].match(/<rect\b[^>]*>/)[0];
    close(attr(tile,'width')*attr(tile,'height')/(720*300),v/sum,.00001);
    const arcs=[...pictures[1][i].matchAll(/stroke-dasharray="([\d.]+) 100"/g)].map(m=>Number(m[1]));
    assert.equal(arcs[0],100);
    close(arcs[1]/100,v/sum,.00001);
    const [rail,fill]=pictures[2][i].match(/<rect\b[^>]*>/g);
    close(attr(fill,'width')/attr(rail,'width'),v/sum,.00001);
  }
  for(let n=2;n<=8;n++)for(let seed=0;seed<32;seed++){
    const vs=Array.from({length:n},(_,i)=>3+((i+7)*(seed+3))%91);
    const total=vs.reduce((s,x)=>s+x);
    const tiles=tileRects(vs);
    assert.equal(tiles.length,n);
    for(const [j,a] of tiles.entries()){
      assert.equal(a.i,j);
      close(a.w*a.h/(720*300),vs[j]/total,1e-9);
      assert.ok(a.x>=0&&a.y>=0&&a.x+a.w<720.0001&&a.y+a.h<300.0001);
      for(const b of tiles.slice(0,j))assert.ok(a.x+a.w<=b.x+1e-8||a.y+a.h<=b.y+1e-8||
        b.x+b.w<=a.x+1e-8||b.y+b.h<=a.y+1e-8);
    }
  }
});

test('sign, size and zero survive as geometry, including close quantities and equal values',()=>{
  for(const values of [[54,-32,16,-4,65,-24],[0,0,0],[-12,-10,-8],[100,0,-10],[.05,2.81,-4.1]]){
    const b=record(values,{measure:'delta'});
    const svg=render(b,'weave',{showValues:false});
    const bar=rows(render(b,'swiss',{showValues:false}));
    const {base,ys}=wovenScale(values);
    const span=Math.max(...values,0)-Math.min(...values,0)||1;
    const zero=107+(-Math.min(...values,0)/span)*578;
    rows(svg).forEach((row,i)=>{
      const band=row.match(/<rect\b[^>]*>/)[0],x=bar[i].match(/<rect\b[^>]*>/)[0];
      close(base-ys[i],values[i]/span*225);
      close(attr(band,'y'),Math.min(base,ys[i]));
      close(attr(band,'height'),Math.abs(values[i])/span*225);
      close(attr(x,'x'),zero+Math.min(0,values[i])/span*578);
      close(attr(x,'width'),Math.abs(values[i])/span*578);
    });
  }
  const near=render(record([999,1001,1000]),'swiss',{showValues:false});
  assert.deepEqual(rows(near).map(r=>attr(r,'cx')),[107,685,396]);
  for(const peak of [153,1,0.082,36,400,90000,8e6]){
    const step=ringStep(peak);
    assert.ok(step>0&&step*6>=peak&&step<=peak);
  }
});

test('no preview reports a winner, displays a final note or invents a part of an unfinished whole',()=>{
  const b=record(books.initial.slice(0,3),{note:'最后的结论',focus:'highest'});
  for(const style of artIds){
    for(const task of ['share','overview']){
      const view=projectVisual(b,style,'auto',false,{task,whole:true});
      assert.deepEqual(view.plan.selected,[]);
      assert.equal(view.plan.showShares,false);
      assert.equal(view.plan.recommended,'original');
      if(style==='abstract'||task==='share')assert.equal(view.block,b);
      else assert.doesNotMatch(render(b,style,overview,true),/data-selected|最后的结论|<em>/);
    }
  }
});

test('blind trials have one correct day per question and separate peak sales from peak gain',()=>{
  for(let i=0;i<=60;i++){
    let state=i;
    const random=()=>i===0?0:(state=state*16807%2147483647)/2147483647;
    for(const task of ['highest','rise']){
      const cases=rounds(random,task);
      assert.deepEqual(cases.map(c=>c.style).sort(),[...artIds,'original'].sort());
      assert.equal(new Set(cases.map(c=>c.correct)).size,task==='rise'?6:7);
      for(const {values,correct} of cases){
        const peak=values.indexOf(Math.max(...values));
        if(task==='highest'){assert.equal(correct,peak);continue}
        const gains=values.slice(1).map((x,j)=>x-values[j]);
        assert.equal(correct,gains.indexOf(Math.max(...gains))+1);
        assert.notEqual(correct,peak);
        assert.equal(gains.filter(x=>x===Math.max(...gains)).length,1);
      }
    }
  }
});
