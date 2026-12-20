import assert from 'node:assert/strict';
import {test} from 'node:test';
import {CANVAS_THEMES,COMPONENTS,resolvePage,materializePage,validateSpec,presenterPrompt,makeGenTool} from 'sayfig';
const items=[12,18,9,23,15,28,21].map((value,i)=>({label:'周'+'一二三四五六日'[i],value}));
const original={datasets:{ride:{items,unit:'km'}},blocks:[{id:'plot',type:'trend',dataRef:'ride'}]};
test('visuals are part of both server and client contracts',()=>{
  assert.equal(CANVAS_THEMES.length,5);
  assert.equal(new Set(COMPONENTS.map(x=>x.type)).size,24);
  const show=makeGenTool();
  for(const t of ['donut','segments','radar','columns','heatmap','progress','roadmap','reading']){
    assert.match(presenterPrompt(),new RegExp(t));
    assert.ok(show.inputSchema.properties.blocks.items.properties.type.enum.includes(t));
  }
});
test('chart views reuse the complete dataset and keep ids, units and order',()=>{
  let spec=original;
  for(const value of ['columns','donut','segments','radar','heatmap','chart','trend']){
    const change={mode:'patch',patches:[{id:'plot',path:'/type',value}]};
    spec=resolvePage(change,spec).spec;
    assert.deepEqual(materializePage(spec).blocks[0],{type:value,id:'plot',unit:'km',items});
    assert.equal(spec.blocks[0].dataRef,'ride');
  }
});
test('do not coerce negative shares, missing targets, mismatching sizes or incompatible bindings',()=>{
  const negative={datasets:{ride:{items:[{label:'甲',value:-2},{label:'乙',value:5}]}},blocks:[{type:'columns',id:'plot',dataRef:'ride'}]};
  for(const type of ['donut','segments','progress','radar','roadmap']){
    assert.throws(()=>resolvePage({mode:'patch',patches:[{id:'plot',path:'/type',value:type}]},negative));
  }
  assert.deepEqual(validateSpec(negative),[]);
  assert.ok(validateSpec({blocks:[{type:'progress',items:[{value:1,label:'a',target:0}]}]}).length);
  const percent={blocks:[{type:'progress',items:[{value:12,label:'a',target:10}]}]};
  assert.deepEqual(validateSpec(percent),[]);
});
