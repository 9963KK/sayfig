import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fitBlock, makeGenTool, resolvePage, validateSpec, materializePage, parsePartialJson, understand, REGISTRY} from 'sayfig';
import '../dist/chat/graphics.mjs';
import '../dist/chat/editions.mjs';
import {chartOptions,composeBlock} from '../dist/chat/charts.mjs';

const stores=n=>Array.from({length:n},(_,i)=>({label:'门店'+(i+1),value:i+1}));
const page=b=>({blocks:[b]});
const named=({items,unit,...b})=>({datasets:{source:{items,...(unit?{unit}:{})}},blocks:[{...b,dataRef:'source'}]});
const resolve=b=>resolvePage(page(b));
const strict=b=>validateSpec(page(b),{strict:true});
const ctx={esc:x=>String(x??''),fmt:String,num:x=>Number.isFinite(x)?x:null,list:p=>p.items,live:false};

test('all supported capacities keep every row, binding and id or report a failure',()=>{
  for(const n of [2,6,8,9,10,11,16,17,42,43,84,85]){
    for(const type of ['columns','chart','donut','trend','heatmap','stats']){
      const block={id:'sales',type,items:stores(n),unit:'个'};
      const old=structuredClone(block);
      const normalized=makeGenTool().normalize(page(block)).blocks[0];
      assert.equal(normalized.items.length,n);
      assert.equal(fitBlock(block).items.length,n);
      for(const input of [page(block),named(block)]){
        if(n>84){assert.throws(()=>resolvePage(input),/at most/);continue}
        const r=resolvePage(input);
        const [seen]=materializePage(r.spec).blocks;
        assert.deepEqual(structuredClone(seen.items),old.items,n+' '+type);
        assert.equal(seen.id,block.id);
        assert.equal(seen.unit,block.unit);
        assert.deepEqual(validateSpec(r.spec,{strict:true}),[]);
        assert.equal(!!r.adjustments,seen.type!==type);
        if(input.datasets)assert.equal(r.spec.blocks[0].dataRef,'source');
        assert.equal(seen.items.at(-1).value,n);
      }
      assert.deepEqual(block,old);
    }
  }
  const input=page({type:'columns',items:stores(85)});
  input.blocks.unshift({type:'text',text:'保留原文'});
  const r=resolvePage(input);
  assert.equal(r.spec.blocks.length,1);
  assert.ok(r.warnings.length);
});

test('no partial number, missing row, label shortening, silent target or unit loss',()=>{
  const items=stores(3);
  for(const bad of [null,{}, {label:'',value:1},{label:'A'.repeat(41),value:2},
    ...['12.5元','12.5xxx','1,2','1e99m','1,2,3','12%','9007199254740993','',null,Infinity,NaN].map(value=>({label:'A',value}))]){
    const b={type:'columns',items:[items[0],bad,items[2]]};
    assert.throws(()=>resolve(b),undefined,JSON.stringify(bad));
    assert.equal(fitBlock(b).items.length,3);
  }
  for(const value of [' 1200.5 ','1,200.5','1.2005e3'])
    assert.equal(resolve({type:'columns',items:[{label:'a',value}]}).spec.blocks[0].items[0].value,1200.5);
  const mixed=[{label:'湿度',unit:'%',value:92},{label:'气温',unit:'℃',value:12}];
  const r=resolve({type:'chart',items:mixed});
  assert.equal(r.spec.blocks[0].type,'stats');
  assert.deepEqual(structuredClone(r.spec.blocks[0].items),mixed);
  assert.throws(()=>resolve({type:'chart',items:[mixed[0],items[1]]}));
  assert.throws(()=>resolve({type:'columns',items:items.map(x=>({...x,target:10}))}));
});

test('validation, automatic fallback, the view menu and art enforce the same relations',()=>{
  const days=['2026-12-30','2027-01-01'].map((label,i)=>({label,value:i+2}));
  for(const [type,info] of [
    ['donut',{unit:'°C'}],['segments',{unit:'℃'}],['donut',{unit:'%',title:'渠道转化率',items:[{label:'甲',value:35},{label:'乙',value:65}]}],
    ['mosaic',{unit:'%'}],['donut',{items:[...stores(2),{label:'合计',value:3}]}],
    ['trend',{items:days}],['trend',{relation:'categories'}],
    ['trend',{items:['2026-12','2027-02'].map((label,i)=>({label,value:i}))}],
  ]){
    const b={type,id:'test',items:stores(2),...info};
    assert.ok(strict(b).length);
    assert.throws(()=>makeGenTool().run(page(b)));
    assert.ok(!chartOptions(b).includes(type));
    for(const input of [page(b),named(b)]){
      const r=resolvePage(input);
      assert.equal(r.adjustments[0].to,'columns');
      const [v]=materializePage(r.spec).blocks;
      assert.deepEqual(structuredClone(v.items),b.items);
      assert.ok(!chartOptions(v).includes(type));
      assert.throws(()=>resolvePage({mode:'patch',patches:[{id:'test',path:'/type',value:type}]},r.spec));
      const art=composeBlock(v,type==='trend'?'shanshui':'abstract','auto',true);
      assert.equal(art.type,v.type);
      assert.deepEqual(art.items,v.items);
      const html=REGISTRY.get(art.type).render(art,ctx);
      assert.doesNotMatch(html,/<svg/);
    }
  }
  const decision=understand({question:'比较转化率',answer:'搜索 30%，广告 70%。'});
  assert.ok(decision.block);
  assert.ok(!chartOptions(decision.block).includes('donut'));
});

test('a streaming number is pending through its last digit, and only sealed at a delimiter',()=>{
  for(const number of ['126','-12.66','1.23e-10','-0.000028']){
    const start='{"blocks":[{"type":"columns","items":[{"label":"A","value":12},{"label":"B","value":';
    for(let n=0;n<=number.length;n++){
      const partial=parsePartialJson(start+number.slice(0,n));
      assert.equal(partial.blocks[0].items[0].value,12);
      assert.equal(partial.blocks[0].items[1].value,undefined);
    }
    assert.equal(parsePartialJson(start+number+'}').blocks[0].items[1].value,Number(number));
  }
});

test('quoted numbers only become numbers once the final payload is complete',()=>{
  const input='{"blocks":[{"type":"columns","items":[{"label":"A","value":"';
  for(const prefix of ['1','12','126','126元']){
    const preview=resolvePage(parsePartialJson(input+prefix),null,true);
    assert.equal(typeof preview.spec.blocks[0].items[0].value,'string');
  }
  assert.equal(resolvePage(JSON.parse(input+'126"}]}]}')).spec.blocks[0].items[0].value,126);
  assert.throws(()=>resolvePage(JSON.parse(input+'126元"}]}]}')));
});

test('agent tools expose semantics and changing geometry preserves them even when rates sum to 100',()=>{
  const props=makeGenTool().inputSchema.properties.blocks.items.properties;
  assert.deepEqual(props.measure.enum,['value','rate','delta','growthRate']);
  assert.deepEqual(props.relation.enum,['ordered','categories','parts','metrics']);
  const block={type:'columns',id:'c',unit:'%',measure:'rate',relation:'categories',
    items:[{label:'自然',value:40},{label:'推荐',value:60}]};
  assert.ok(strict({...block,measure:'unknown'}).length);
  assert.ok(strict({...block,relation:'unknown'}).length);
  for(const input of [page(block),named(block)]){
    const old=resolvePage(input).spec;
    const next=resolvePage({mode:'update',blocks:[{replace:0,type:'chart'}]},old);
    assert.deepEqual(structuredClone(materializePage(next.spec).blocks[0]),{...block,type:'chart'});
    for(const change of [{type:'donut'},{type:'trend'},{type:'donut',measure:'value',relation:'parts'},
      ...(input.datasets?[{type:'donut',dataRef:'source'}]:[])]){
      const result=resolvePage({mode:'update',blocks:[{replace:0,...change}]},next.spec);
      assert.deepEqual(result.spec.blocks,next.spec.blocks);
      assert.match(result.warnings[0],/kept previous/);
    }
  }
});
