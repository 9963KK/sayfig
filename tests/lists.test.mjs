import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  readList,compareLists,understand,materialBlock,planReading,planReadingFollowUp,
  planAnswer,readingFromQuestion,readingEvidence,REGISTRY,validateSpec
} from '../dist/index.js';

const lines=['旧版：搜索、批注、导出、分享、书签。','新版：搜索、分享、同步、协作、书签。'];
const question=lines.join('\n')+'\n两版有哪些不同？';
const block={type:'reading',subject:'lists',items:lines.map(text=>({text}))};

test('two named enumerations retain position, order, case and exact labels',()=>{
  const c=compareLists(['桌面版：导出、批量导出、A、a。','移动版：a、导出、无障碍模式。']);
  assert.deepEqual(c.items,[
    {name:'导出',group:'both',positions:[0,1]},
    {name:'批量导出',group:'first',positions:[1,null]},
    {name:'A',group:'first',positions:[2,null]},
    {name:'a',group:'both',positions:[3,0]},
    {name:'无障碍模式',group:'second',positions:[null,2]}
  ]);
  const ref=compareLists(lines);
  for(const entry of ref.items){
    for(const i of [0,1]){
      if(entry.positions[i]!==null)assert.equal(ref.lists[i].entries[entry.positions[i]],entry.name);
      else assert.equal(ref.lists[i].entries.includes(entry.name),false);
    }
  }
  assert.equal(understand({question}).reading.comparison.items.length,7);
  assert.equal(readList('A: Dark Mode, C++, SwiftUI').entries[0],'Dark Mode');
});

test('reject partial, anonymous or ambiguous lists before drawing',()=>{
  for(const bad of [[],[lines[0]],[...lines,'后记：同步、导出'],[lines[0],lines[0]],
    ['甲：朱、朱','乙：朱、任'],['甲：小周、小赵等','乙：小周、小吴'],
    ['甲：待确认','乙：小周'],['甲：A、、B','乙：A、B'],['甲：<i>、A','乙：A、B'],
    ['甲：A、B','乙：无'],['甲：A、B','乙：A\n丙：B'],['甲：A、B',null],
    ['甲：'+Array.from({length:13},(_,i)=>'人'+i).join('、'),'乙：人0']]){
    assert.equal(compareLists(bad),undefined);
    assert.equal(planReading({...block,items:bad.map(text=>({text}))}),undefined);
  }
  assert.equal(materialBlock({subject:'lists',text:lines.join('\n'),lens:'rain'}),undefined);
  assert.equal(planReading({...block,origin:'draft'}),undefined);
  assert.equal(understand({question:lines.join('\n')+'\n只用文字比较两份清单。'}).action,'text');
  assert.equal(readingFromQuestion('两份名单的交集是什么？',lines.join('\n')),undefined);
});

test('highlighted terms and source rows answer the selected question, including empty groups',()=>{
  const text=(rows,lens)=>planReading({...block,items:rows.map(text=>({text}))},{lens});
  assert.deepEqual(text(lines,'secondOnly').selected,[1]);
  assert.deepEqual(text(lines,'firstOnly').selected,[0]);
  assert.equal(text(lines,'difference').form,'arches');
  assert.equal(text(lines,'intersection').form,'leaves');
  const disjoint=text(['甲：导出、批注','乙：同步、分享'],'intersection');
  assert.deepEqual(disjoint.selected,[]);
  assert.match(disjoint.summary,/没有同名项/);
  const same=text(['甲：导出、批注','乙：批注、导出'],'difference');
  assert.deepEqual(same.selected,[]);
  assert.match(same.summary,/相同/);
  assert.deepEqual(readingEvidence(same,1).related,[0]);
  assert.deepEqual(readingEvidence(disjoint,0).related,[]);
  const flipped=understand({question:lines.slice().reverse().join('\n')+'\n新版新增了哪些功能？'});
  assert.deepEqual(flipped.selected,[0]);
  assert.match(flipped.reading.summary,/同步、协作/);
  assert.doesNotMatch(flipped.reading.summary,/下线|删除|不支持/);
});

test('a list comparison waits for a complete pair and keeps the host response unchanged',()=>{
  const html=REGISTRY.get('reading').render;
  for(const n of [1,2]){
    const partial={...block,items:block.items.slice(0,n)};
    assert.equal(planReading(partial,{},true).comparison,undefined);
    const result=html(partial,{live:true});
    assert.doesNotMatch(result,/data-membership|data-hit|<strong>|tabindex/);
    assert.equal(result.match(/data-record/g).length,n);
  }
  const host={blocks:[{type:'text',text:'请核对这两份资料。'}]};
  const result=planAnswer(host,{question});
  assert.equal(result.spec.blocks[0].subject,'lists');
  assert.deepEqual(result.spec.blocks[1],host.blocks[0]);
  assert.equal(host.blocks.length,1);
  assert.deepEqual(validateSpec(result.spec,{strict:true}),[]);
});

test('turns keep the source and explicit drawing, and re-evaluate both sides after a list edit',()=>{
  const original=structuredClone(block);
  const add=planReadingFollowUp(block,'把「导出」加入新版',{form:'leaves'});
  assert.equal(add.action,'apply');
  const next=add.spec.blocks[0];
  assert.equal(next.form,'leaves');
  assert.equal(planReading(next).comparison.items.find(i=>i.name==='导出').group,'both');
  const remove=planReadingFollowUp(next,'从旧版移除「导出」');
  assert.equal(remove.action,'apply');
  assert.equal(planReading(remove.spec.blocks[0]).comparison.items.find(i=>i.name==='导出').group,'second');
  for(const q of ['把「导出」加入旧版','把「导出」加入第三版','从新版删除批注','把导出、撤销加入新版'])
    assert.equal(planReadingFollowUp(block,q).action,'clarify',q);
  for(const q of ['为什么要取消导出','翻译成英文','今天的天气怎么样'])
    assert.equal(planReadingFollowUp(block,q).action,'pass',q);
  assert.deepEqual(block,original);
  const shared=planReadingFollowUp(block,'哪些功能两边都有？');
  assert.equal(shared.action,'inspect');
  assert.equal(shared.spec.blocks[0].lens,'intersection');
  assert.equal(planReadingFollowUp(shared.spec.blocks[0],'换成套色拱窗').spec.blocks[0].form,'arches');
});

test('list comparison fixtures exercise header reversals, edits and unrelated follow-ups',async()=>{
  const {execFileSync}=await import('node:child_process');
  const {fileURLToPath}=await import('node:url');
  const out=execFileSync(process.execPath,[fileURLToPath(new URL('../examples/check-lists.mjs',import.meta.url))]);
  const r=JSON.parse(out);
  assert.deepEqual(r.variants,{total:384,recognized:384,edited:384});
  assert.deepEqual(r.followUps,{refocused:[8,8],passedThrough:[10,10]});
  assert.deepEqual(r.scope,{difference:[7,7],intersection:[11,11],secondOnly:[3,3],pass:[16,16]});
  assert.deepEqual(r.recognized,[12,12]);
  assert.deepEqual(r.avoided,[12,12]);
  assert.deepEqual(r.failed,[]);
});
