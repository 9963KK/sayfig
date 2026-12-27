import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSpec,resolvePage,validateSpec,REGISTRY} from '../dist/index.js';

const days=['12/25','12/26','12/27'];
const points=values=>values.map((value,i)=>({label:days[i],value}));
const text={type:'text',text:'周六最冷。'};

test('a chart written with several series becomes one chart per series, or stays refused as a whole',()=>{
  const two={type:'trend',id:'week',unit:'℃',note:'来源：气象台',series:[{label:'最高气温',items:points([7,2,5])},{label:'最低气温',points:points([0,-1,1])}]};
  const page=resolvePage({blocks:[two,text]});
  assert.deepEqual(page.warnings,[]);
  assert.deepEqual(page.spec.blocks.map(b=>b.type),['trend','trend','text']);
  assert.deepEqual(page.spec.blocks.map(b=>b.items?.map(x=>x.value)),[[7,2,5],[0,-1,1],undefined]);
  // The reader can tell the two lines apart, and no two blocks share an id.
  assert.deepEqual(page.spec.blocks.map(b=>b.note),['最高气温 · 来源：气象台','最低气温 · 来源：气象台',undefined]);
  assert.deepEqual(page.spec.blocks.map(b=>b.id),['week',undefined,undefined]);
  assert.deepEqual(validateSpec(page.spec,{strict:true}),[]);
  const columns=resolvePage({blocks:[{type:'columns',series:[{label:'2025年',unit:'万元',items:points([1,2,3])},{label:'2026年',unit:'万元',data:points([2,3,4])}]}]});
  assert.deepEqual(columns.spec.blocks.map(b=>[b.title,b.unit]),[['2025年','万元'],['2026年','万元']]);
  // A series without rows, an update of an existing block and a page with no room keep the earlier behaviour.
  for(const broken of [{...two,series:[two.series[0],{label:'最低气温'}]},{...two,series:[]},{...two,series:'最高气温'},
    {...two,series:Array.from({length:11},(_,i)=>({label:'线'+i,items:points([1,2,3])}))}]){
    const result=resolvePage({blocks:[broken,text]});
    assert.deepEqual(result.spec.blocks.map(b=>b.type),['text'],JSON.stringify(broken.series).slice(0,60));
    assert.match(result.warnings[0],/items/);
  }
  assert.equal(normalizeSpec({blocks:[{...two,items:points([1,2,3])}]}).blocks.length,1);
  assert.equal(normalizeSpec({blocks:[{...two,replace:0}]}).blocks.length,1);
  // While streaming, a series is drawn once its first row has arrived.
  assert.equal(normalizeSpec({blocks:[{...two,series:[two.series[0],{label:'最低'}]}]},true).blocks.length,1);
  assert.deepEqual(normalizeSpec({blocks:[{...two,series:[{label:'最高'}]}]},true).blocks[0].series,[{label:'最高'}]);
});

test('an entry named with "label" is read as its title only where a title is required and missing',()=>{
  for(const type of ['timeline','steps','roadmap']){
    const fields=REGISTRY.get(type).schema.properties.items.items;
    assert.ok(fields.required.includes('title')&&!('label' in fields.properties),type);
    const items=[{when:'2019年',label:'成立'},{when:'2021年',title:'上市',label:'里程碑'}];
    const page=resolvePage({blocks:[{type,items}]});
    assert.deepEqual(page.warnings,[]);
    assert.deepEqual(page.spec.blocks[0].items.map(x=>[x.title,x.label]),[['成立',undefined],['上市','里程碑']]);
  }
  // Charts keep their labels, and an entry with neither name is still refused.
  assert.equal(normalizeSpec({blocks:[{type:'chart',items:[{label:'东店',value:3}]}]}).blocks[0].items[0].label,'东店');
  const missing=resolvePage({blocks:[{type:'timeline',items:[{when:'2019年'}]},text]});
  assert.deepEqual(missing.spec.blocks.map(b=>b.type),['text']);
  assert.match(missing.warnings[0],/title/);
});

test('a timeline of up to twice the limit continues in a second block with every entry in order',()=>{
  const entries=n=>Array.from({length:n},(_,i)=>({when:1990+i+'年',title:'事件'+(i+1)}));
  for(const [n,sizes] of [[12,[12]],[13,[7,6]],[15,[8,7]],[24,[12,12]]]){
    const page=resolvePage({blocks:[{type:'timeline',id:'history',items:entries(n)},text]});
    assert.deepEqual(page.warnings,[],String(n));
    const parts=page.spec.blocks.filter(b=>b.type==='timeline');
    assert.deepEqual(parts.map(b=>b.items.length),sizes);
    assert.deepEqual(parts.flatMap(b=>b.items.map(x=>x.title)),entries(n).map(x=>x.title));
    assert.deepEqual(parts.map(b=>b.id),['history',undefined].slice(0,sizes.length));
    assert.equal(page.adjustments,undefined);
    assert.deepEqual(validateSpec(page.spec,{strict:true}),[]);
  }
  // Too many for two blocks, no room on the page, another fault in an entry, or numbered steps: refused as before.
  const refused=[
    [{type:'timeline',items:entries(25)},text],
    [{type:'timeline',items:entries(13)},...Array.from({length:9},()=>text)],
    [{type:'timeline',items:[...entries(12),{when:'2002年'}]},text],
    [{type:'steps',items:Array.from({length:9},(_,i)=>({title:'第'+(i+1)+'步'}))},text]
  ];
  for(const blocks of refused){
    const page=resolvePage({blocks});
    assert.ok(page.spec.blocks.every(b=>b.type==='text'),blocks[0].type+' '+blocks[0].items.length);
    assert.ok(page.warnings.length>0);
  }
});
