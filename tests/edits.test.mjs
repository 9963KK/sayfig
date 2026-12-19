import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolvePage, materializePage, validateSpec, makeGenTool, makePatchTool, presenterPrompt,
  parsePartialJson, pageText, BoardHistory, ToolError,
} from 'sayfig';

const items = [12,18,9,23,15,28,21].map((value,i)=>({label:'周'+'一二三四五六日'[i],value}));
const week = { unit:'km', items };
const summary = {type:'hero',id:'total',value:126,unit:'km',title:'总里程'};
const data = {title:'周报',datasets:{week},blocks:[summary,{type:'trend',id:'distance',dataRef:'week'}]};
const legacy = {title:'周报',blocks:[summary,{type:'trend',id:'distance',...week}]};
const edit = (id,path,value)=>({id,path,value});
const bars = edit('distance','/type','chart');
const patch = (page,...patches)=>resolvePage({mode:'patch',patches},page).spec;
const replace = (block, page=legacy)=>resolvePage({mode:'update',blocks:[{keep:0},{replace:1,...block}]},page);
const clean = v=>JSON.parse(JSON.stringify(v));

test('existing replace switches chart using only type, with inline and named data',()=>{
  for (const page of [legacy,data]) {
    const {spec,warnings} = replace({type:'chart'},page);
    assert.deepEqual(warnings,[]);
    assert.deepEqual(clean(materializePage(spec)),{...legacy,blocks:[summary,{...legacy.blocks[1],type:'chart'}]});
    assert.equal(page.blocks[1].type,'trend');
    assert.deepEqual(clean(replace({type:'trend'},spec).spec),page);
  }
});

test('broken replacements keep the prior block in place and accept valid siblings',()=>{
  for (const b of [{type:'chart',items:[]},{type:'mystery'},{type:'diagram'},{type:'trend',dataRef:'missing'}]) {
    const x=resolvePage({mode:'update',blocks:[{replace:1,...b},{replace:0,type:'hero',title:'改好的标题'}]},data);
    assert.equal(x.spec.blocks[1].title,'改好的标题');
    assert.equal(x.spec.blocks[1].id,'total');
    assert.deepEqual(x.spec.blocks[0],data.blocks[1]);
    assert.match(x.warnings[0],/kept previous/);
  }
  assert.throws(()=>resolvePage({mode:'update',blocks:[{keep:0,replace:1}]},data));
  assert.deepEqual(replace({type:'diagram'}).spec.blocks[1],legacy.blocks[1]);
});

test('named datasets survive snapshots, tool validation, paging and atomic multi-view updates',()=>{
  const two={...data,blocks:[...data.blocks,{id:'again',type:'chart',dataRef:'week'}]};
  const show=makeGenTool();
  const snapshot=resolvePage(show.normalize(two)).spec;
  assert.equal(show.run(snapshot).shown,true);
  assert.deepEqual(clean(snapshot),two);
  assert.equal(JSON.stringify(snapshot).match(/"周六"/g).length,1);
  assert.match(pageText(snapshot),/"dataRef":"week"/);
  assert.match(pageText(snapshot),/"count":7/);
  const next = resolvePage({mode:'patch',datasets:{week:{unit:'千米',items:items.slice(5)}}},snapshot).spec;
  const expanded=materializePage(next);
  assert.equal(expanded.blocks[1].unit,'千米');
  assert.deepEqual(expanded.blocks[2].items,items.slice(5));
  assert.equal(snapshot.datasets.week.items.length,7);
  assert.throws(()=>resolvePage({mode:'patch',datasets:{week:{items:[items[0]]}}},next),/at least 2/);
  assert.throws(()=>resolvePage({mode:'patch',datasets:{week:{items:[],type:'text'}}},next),/expected/);
  assert.throws(()=>resolvePage({blocks:[{type:'chart',dataRef:'week'}]},next),/unknown dataset/);
  assert.throws(()=>resolvePage({mode:'update',datasets:{week:{items:[]}},blocks:[{keep:0},{keep:1}]},data),/at least/);
  assert.throws(()=>patch(data,edit('distance','/unit','m')),/override/);
  assert.deepEqual(validateSpec(next),[]);
});

test('stable ids address nested values after reorder, without rewriting siblings',()=>{
  const cards={type:'cards',id:'cards',items:[{title:'甲'},{title:'乙',body:'内容'}]};
  const base={...data,blocks:[...data.blocks,cards]};
  const order=resolvePage({mode:'update',blocks:[{keep:2},{keep:1},{keep:0}]},base).spec;
  const x=patch(order,bars,edit('cards','/items/1/title','丙'),edit('total','/title','周里程'));
  assert.deepEqual(clean(x.blocks[0].items),[{title:'甲'},{title:'丙',body:'内容'}]);
  assert.equal(x.blocks[2].title,'周里程');
  assert.equal(x.blocks[1].type,'chart');
  assert.equal(x.blocks[1].dataRef,'week');
  assert.equal(order.blocks[0].items[1].title,'乙');
  assert.equal(order.blocks[1].type,'trend');
  assert.deepEqual(clean(patch(legacy,bars).blocks[1].items),items);
  assert.match(presenterPrompt(),/patches/);
  const tool=makePatchTool(data);
  assert.deepEqual(tool.run({patches:[bars]}),patch(data,bars));
  assert.throws(()=>tool.run({patches:[{...bars,id:'missing'}]}),ToolError);
});

test('a failed transaction cannot partially commit, mutate ids, create paths or silently trim data',()=>{
  const long={...data,datasets:{week:{items:[...items,...items]}}};
  assert.equal(validateSpec(long).length,0);
  assert.throws(()=>patch(long,bars),/at most 10/);
  assert.equal(replace({type:'chart'},long).spec.blocks[1].type,'trend');
  assert.equal(long.datasets.week.items.length,14);
  const before=JSON.stringify(data);
  for(const change of [
    edit('total','/title',[]),edit('missing','/title','x'), edit('total','/title','x'.repeat(61)),
    edit('distance','/type','diagram'),edit('distance','/dataRef','toString'),
    edit('distance','/items/200/label','x'),edit('total','/id','other'),
    edit('total','/constructor/prototype/bad',true),edit('total','/__proto__/bad',true),
    edit('total','/no_such_field',true),edit('total','/unknown','x'),edit('total','/title',undefined),
  ]) assert.throws(()=>patch(data,bars,change));
  assert.equal(JSON.stringify(data),before);
  assert.equal({}.bad,undefined);
  assert.throws(()=>resolvePage({blocks:[summary,summary]}),/unique/);
  assert.throws(()=>patch(legacy,edit('distance','/items/7/value',99)),/index/);
  assert.throws(()=>resolvePage({mode:'patch',patches:[]},data),/Expected/);
  assert.throws(()=>resolvePage({mode:'patch',patches:[bars]}),/existing/);
});

test('every streaming prefix can only preview a compatible, complete chart',()=>{
  for(const input of [{mode:'patch',patches:[bars]},{mode:'update',blocks:[{keep:0},{replace:1,type:'chart'}]}]) {
    const raw=JSON.stringify(input);
    for(let i=0;i<=raw.length;i++){
      const p=resolvePage(parsePartialJson(raw.slice(0,i)),data,true);
      if(!p?.spec.blocks.length)continue;
      const rendered=materializePage(p.spec);
      assert.deepEqual(rendered.blocks[1].items,items);
      assert.ok(['trend','chart'].includes(rendered.blocks[1].type));
    }
  }
});

test('version history survives serialization, retains redo on restore, isolates snapshots and enforces limits',()=>{
  const history=new BoardHistory(3);
  const v2=patch(data,bars);
  const v3=patch(v2,edit('total','/title','周总计'));
  history.record(data);history.record(v2);history.record(v3);history.record(v3);
  assert.equal(history.length,3);
  assert.deepEqual(history.undo(),v2);
  const h=new BoardHistory(3);
  assert.deepEqual(h.restore(clean(history)),v2);
  assert.deepEqual(h.redo(),v3);
  const copy=h.checkout(0);
  copy.datasets.week.items[0].value=1000;
  assert.equal(h.current.datasets.week.items[0].value,12);
  assert.equal(h.undo(),null);
  h.record(v3);
  assert.equal(h.canRedo,false);
  h.record(v2);h.record(data);
  assert.equal(h.length,3);
  assert.deepEqual(h.checkout(0),v3);
  assert.throws(()=>h.restore({index:0,pages:[{blocks:[{type:'chart'}]}]}));
  assert.deepEqual(h.current,v3);
});
