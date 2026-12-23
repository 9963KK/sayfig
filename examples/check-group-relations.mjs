// Group-to-group questions are different from counting an item's owners.
// The test runs against a real installation, with the answers given below.
import * as sf from 'sayfig';
import {isDeepStrictEqual as same} from 'node:util';
const editions=[
  '基础版：检索、导出',
  '编辑版：检索、导出、批注、版本对比',
  '团队版：检索、导出、批注、版本对比、共享空间、审阅',
  '审阅版：共享空间、审阅'
];
const equal=['甲组：林青、阿宁','乙组：阿宁、林青','丙组：阿宁、林青、陆一'];
const separate=['甲组：订阅','乙组：语音','丙组：视频'];
const crossing=['甲组：订阅、语音','乙组：语音、视频','丙组：订阅、语音、视频'];
const pairs=[
  [editions,['subset','subset','disjoint','subset','disjoint','superset'],true],
  [equal,['equal','subset','subset'],true],
  [separate,['disjoint','disjoint','disjoint'],false],
  [crossing,['overlap','subset','subset'],false],
  [['甲组：一','乙组：一','丙组：一'],['equal','equal','equal'],false],
  [['甲组：一、三','乙组：一、二','丙组：二、三'],['overlap','overlap','overlap'],false]
];
const report={failed:[]};
function check(key,ok,id){
  const score=report[key]??=[0,0];score[1]++;
  if(ok)score[0]++;
  else report.failed.push([key,id]);
}
const ask=(lines,q)=>sf.understand({question:lines.join('\n')+'\n'+q});
for(const [i,[lines,kinds,nests]] of pairs.entries()){
  const p=ask(lines,'这些清单之间有哪些包含关系？').reading;
  const g=p?.groups;
  check('pairs',p?.lens==='containment'&&same(g?.relations?.map(r=>r.kind),kinds),i);
  check('art',!!g&&p.forms.includes('nest')===nests&&p.form===(nests?'nest':'weave'),i);
  const t=ask(lines,'用嵌套色块，哪些组完全包含另一组？');
  check('eligibility',nests?t.reading?.form==='nest':t.action!=='render',i);
}
for(const [i,q] of [
  '哪几份清单完整包含另一份？','看包含关系','四个版本中，哪些完整包含另一版？',
  '哪些组是其他组的子集？','清单之间是否存在包含关系？','哪些清单之间有包含关系？'
].entries()){
  const x=ask(editions,q);
  check('questions',x.reading?.lens==='containment'&&x.reading.form==='nest',i);
}
for(const [i,q] of [
  '谁的价格最低？','这说明编辑版有团队版权限吗？','这些清单是否暗含上下级关系？',
  '编辑版包含手机端吗？','基础版的这些功能是谁开发的？','三组之间有哪些包含关系？',
  '哪些版本值得推荐？','这些清单是什么原因导致了包含关系？'
].entries())check('scope',ask(editions,q).action!=='render',i);
const start=ask(editions,'看包含关系');
const edit=start.reading?.lens==='containment'&&sf.planReadingFollowUp(start.block,'把「批注」加入审阅版');
const changed=edit?.spec&&sf.planReading(edit.spec.blocks[0]);
check('edit',edit?.action==='apply'&&changed?.lens==='containment'&&changed.form==='weave'&&
  !changed.forms.includes('nest')&&changed.groups.relations[4].kind==='overlap','crossing');
const restore=changed&&sf.planReadingFollowUp(edit.spec.blocks[0],'从审阅版移除「批注」');
const updated=restore?.spec&&sf.planReading(restore.spec.blocks[0]);
check('edit',updated?.forms.includes('nest')&&same(updated.groups,start.reading?.groups),'restore');
// A specific edition can be the inner or outer set. Keep the direction
// explicit even when its name is also a prefix of another list.
for(const [q,lens,expected,rows=editions] of [
  ['下面哪一组的每一项都列在「编辑版」中？','subsetOf',[0]],
  ['哪些组是编辑版的子集？','subsetOf',[0]],
  ['团队版完整包含哪些组？','subsetOf',[0,1,3]],
  ['哪些版本完全包含基础版？','supersetOf',[1,2]],
  ['基础版是哪些组的子集？','supersetOf',[1,2]],
  ['审阅版的全部名称都在哪些组出现？','supersetOf',[2]],
  ['哪些清单完全包含第三组？','supersetOf',[]],
  ['基础版完整包含哪些清单？','subsetOf',[]],
  ['甲组完整包含哪些组？','subsetOf',[1],equal],
  ['哪几组完全包含「乙组」？','supersetOf',[0,2],equal],
  ['丙组完整包含哪些组？','subsetOf',[0,1],crossing],
  ['哪些组完整包含甲组？','supersetOf',[2],crossing]
]){
  const p=ask(rows,q).reading;
  const ok=p?.lens===lens&&same(p.groups.listMatches,expected)&&same(p.selected,expected)&&
    p.groups.matches.length===0&&p.form===(rows===crossing?'weave':'nest');
  check('direction',ok,q);
  const replay=ok&&ask(rows,p.question).reading;
  check('replay',replay&&same(replay.groups.query,p.groups.query)&&same(replay.selected,expected),q);
}
for(const q of ['各项的归属关系','每一项分别属于哪些组？','每项功能分别属于哪些端？',
  '逐项查看归属','这些清单的归属关系是什么？']){
  const p=ask(editions,q).reading;
  check('overview',p?.lens==='membership'&&p.groups.matches.length===6&&p.form==='weave',q);
}
for(const q of ['哪些组完整包含免费版？','哪些版本完全不包含基础版？','哪些组是未知组的子集？',
  '哪些组是编辑版的真子集？','哪两组包含团队版和编辑版？','哪些功能属于所有人？',
  '哪些版本包含免费试用？','「检索」在哪两组中出现？','哪些组并非编辑版的子集？'])
  check('premise',ask(editions,q).action!=='render',q);
console.log(JSON.stringify(report,null,2));
if(report.failed.length)process.exitCode=1;
