// Keep a third (and sometimes fourth) list in view. A and B can disagree
// on something that C has too. Comparing them must not mean "unique in A".
import * as sf from 'sayfig';
import {isDeepStrictEqual as same} from 'node:util';

const three=['甲组：安、波、才、冬','乙组：安、波、山、云','丙组：安、才、山、星'];
const four=[...three,'丁组：波、冬、云、星'];
const code=['甲：C、C++、C#','乙：C++、Rust','丙：C、C++、Rust'];
const editions=['基础版：搜索、同步','增强版：搜索、同步、导出','团队版：导出、批注','入门版：同步、搜索'];
const report={failed:[]};
function check(key,ok,id){
  const score=report[key]??=[0,0];score[1]++;
  if(ok)score[0]++;
  else report.failed.push([key,id]);
}
const read=(q,lines=three)=>sf.understand({question:[...lines,q].join('\n')});
const hits=p=>p?.groups?.matches.map(i=>p.groups.items[i].name).sort();
const compare=[
  ['甲组和乙组的差异是什么？',['甲组','乙组'],['才','冬','山','云'],['安','波']],
  ['甲组与乙组有什么不同？',['甲组','乙组'],['才','冬','山','云'],['安','波'],four],
  ['对比乙组和甲组，哪些项不同？',['乙组','甲组'],['才','冬','山','云'],['安','波'],four],
  ['第一组和第三组有哪些差别？',['甲组','丙组'],['波','冬','山','星'],['安','才']],
  ['请看甲和乙的区别。',['甲','乙'],['C','C#','Rust'],['C++'],code],
  ['基础版和增强版有何不同？',['基础版','增强版'],['导出'],['搜索','同步'],editions],
  ['增强版与团队版的差异有哪些？',['增强版','团队版'],['搜索','同步','批注'],['导出'],editions],
  ['团队版和入门版有什么区别？',['团队版','入门版'],['导出','批注','同步','搜索'],[],editions],
  ['基础版和入门版有哪些不同？',['基础版','入门版'],[],['搜索','同步'],editions],
];
for(const [i,[q,pair,expected,shared,lines=three]] of compare.entries()){
  const d=read(q,lines),p=d.reading;
  const ok=p?.lens==='pairDifference'&&same(hits(p),[...expected].sort())&&same(p.groups.query.include,pair);
  check('pairs',ok,i);
  const follow=ok&&sf.alternateReading(d.block,'lens');
  check('intersection',follow?.lens==='together'&&same(follow.groups.query.include,pair)&&
    same(hits(follow),[...shared].sort()),i);
  const again=ok&&read(p.goal.question,lines).reading;
  check('replay',again&&same(again.groups.query,p.groups.query)&&same(hits(again),hits(p)),i);
}
const positive=[
  ['找出恰好出现在任意两组的成员。','exactly',['波','才','山']],
  ['哪些项只被其中两组列出？','exactly',['波','才','山']],
  ['哪些人至少在其中两组里出现？','atLeast',['安','波','才','山']],
  ['恰好有两组共同列出的有哪些？','exactly',['波','才','山']],
  ['三组间有哪些差异？','partial',['波','才','冬','山','云','星']],
  ['有哪几个组列出「安」？','member',['安']],
  ['哪些清单里有「波」？','member',['波']],
  ['甲组和乙组都有但丙组没有的有哪些？','except',['波']],
  ['同时在甲组和乙组的成员有哪些？','together',['安','波']],
  ['只在甲组和乙组出现的成员有哪些？','onlyIn',['波']]
];
for(const [i,[q,lens,expected]] of positive.entries()){
  const d=read(q),p=d.reading;
  check('coverage',p?.lens===lens&&same(hits(p),[...expected].sort()),i);
}
for(const q of [
  '三组都没有列出哪些项？',
  '甲组和乙组的差集是什么？','甲组和乙组的差异大吗？','甲组和乙组的差异有多少？',
  '甲组和乙组的差异为什么这么大？','甲组和乙组的人数差异？','甲组和乙组有哪些相同和不同？',
  '甲组和乙组或丙组有哪些不同？','甲组和丁组有哪些差异？','甲组和甲组的区别？',
  '甲组与乙组的交集以外还有哪些人？','这些组有没有能力差异？','甲组或乙组有，丙组没有的有哪些？',
  '甲组和乙组的差异与丙组有关吗？','甲组有什么不同？','只在某两组的成员有哪些？',
  '哪些人在甲组和乙组均未出现？','只有甲组和乙组有差异吗？','三组的差异与共性是什么？'
])check('scope',read(q).action!=='render',q);

console.log(JSON.stringify(report,null,2));
if(report.failed.length)process.exitCode=1;
