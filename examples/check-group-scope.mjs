// A second, independently labelled set. Reword the questions, mix pair
// scopes with larger totals, and deliberately leave some questions open.
import * as sf from 'sayfig';
import {isDeepStrictEqual as same} from 'node:util';

const sample=['甲组：乙、安、舟、辛','乙组：乙、安、乐、果','丙组：乙、舟、乐、橙'];
const larger=[...sample,'丁组：乙、安、橙、树'];
const code=['基础版：C、C++、C#、Editor Pro','基础版二：C++、Editor','企业版：C、C++、Editor Pro'];
const other=['图书馆：摄影、电影、音乐','文化馆：摄影、舞蹈、戏剧','展览馆：摄影、舞蹈、绘画'];
const one=['辛','果','橙'],two=['安','舟','乐'],common=['乙'];
const cases=[
  ['所有组都列出了哪些项？','allGroups',common],
  ['三组都有哪些共同成员？','allGroups',common],
  ['这三组中，哪些人同时在三组中出现？','allGroups',common],
  ['每一组都有谁？','allGroups',common],
  ['这三组中，哪些人恰好属于两组？','exactly',two],
  ['有哪几个人正好在2组？','exactly',two],
  ['至少有两组列出的项目有哪些？','atLeast',[...common,...two]],
  ['哪些成员至少在三组出现？','atLeast',['乙','安'],larger],
  ['只属于一个组的有谁？','unique',one],
  ['各组分别有哪些独有成员？','unique',one],
  ['哪些项没有在所有组中出现？','partial',[...one,...two]],
  ['三组的差异有哪些？','partial',[...one,...two]],
  ['甲组和乙组共有的成员有哪些？','together',['乙','安']],
  ['只出现在第一组和第三组的人有哪些？','onlyIn',['舟']],
  ['仅甲组与乙组共有的项目有哪些？','onlyIn',['安']],
  ['甲组和乙组都有，丙组没有的是谁？','except',['安']],
  ['甲组有，但乙组没有的人有哪些？','except',['舟','辛']],
  ['甲组和乙组列出、丙组未列出的有哪些？','except',['安'],larger],
  ['甲组列出、乙组和丙组未列出的有哪些？','except',['辛'],larger],
  ['哪些组包含「乙」？','member',['乙']],
  ['「辛」属于哪几个组？','member',['辛']],
  ['「C++」出现在哪些组？','member',['C++'],code],
  ['哪些组列出了「C#」？','member',['C#'],code],
  ['Editor Pro 属于哪些组？','member',['Editor Pro'],code],
  ['基础版和基础版二都列出了哪些项？','together',['C++'],code],
  ['仅在基础版和企业版出现的有哪些？','onlyIn',['C','Editor Pro'],code],
  ['哪几组有「摄影」？','member',['摄影'],other],
  ['用经纬织谱看哪些只在文化馆和展览馆？','onlyIn',['舞蹈'],other],
  ['请用套色花印，看看至少两组都有哪些？','atLeast',['摄影','舞蹈'],other]
];
const reject=[
  '哪些人不在甲组和乙组？','甲组和乙组并不共有的成员有哪些？','四组都列出了哪些项目？',
  '最多两组的人有哪些？','哪些人至少两组但不到三组？','哪些人不只在甲组？',
  '甲组和乙组或丙组的交集有哪些？','甲组和丁组的交集有哪些？',
  '「安安」属于哪些组？','哪些成员只在甲组和甲组？','哪些人恰好出现在零组？',
  '甲组和乙组共同成员为什么更多？','甲组有哪些人可能属于丙组？','甲组与乙组的并集是什么？',
  '甲组和乙组的差集是什么？','哪些成员属于甲组或乙组？','甲组有，丁组没有的有哪些？',
  '乙组列出、乙组没有的有哪些？','哪些人不是三组共有的也不是独有的？',
  '只有甲组的人来了多少次？','哪些在甲组，另外两组还没公布？',
  '「辛」有没有资格进甲组？','哪些人有两份以上名单的权限？','所有组都没有的人有哪些？',
  '哪组成员最多？','甲组和乙组中至少一组出现的有谁？','哪些成员恰好在两组或三组？'
];
const report={failed:[]};
function check(key,ok,id){
  const score=report[key]??=[0,0];score[1]++;
  if(ok)score[0]++;
  else report.failed.push([key,id]);
}
const read=(q,lines=sample)=>sf.understand({question:[...lines,q].join('\n')});
const names=p=>p?.groups?.matches.map(i=>p.groups.items[i].name).sort();
for(const [i,[q,lens,expected,lines]] of cases.entries()){
  const d=read(q,lines),p=d.reading;
  const ok=d.action==='render'&&p?.lens===lens&&same(names(p),[...expected].sort());
  check('variation',ok,i);
  const replay=ok&&read(p.goal.question,lines).reading;
  check('question',replay&&same(replay.groups?.query,p.groups.query)&&same(names(replay),names(p)),i);
}
for(const [i,q] of reject.entries())check('scope',read(q).action!=='render',i);
for(const [i,lines] of [
  [...sample,'丁组：未确认'],[...sample,'丁组：待公布、松'],[...sample,'丁组：若干人'],
  [...sample,'丁组：小陈等人'],[...sample,'丁组：可能有小陈'],[...sample,'丁组：小陈、…'],
  [...sample,'丁组：部分成员'],[...sample,'丁组：小陈、小陈'],[...sample,'丁组：'],
  [...sample,'还有两组没给。']
].entries())check('incomplete',read('恰好两组有哪些？',lines).action!=='render',i);
for(const [i,lines] of [
  ['小李：我喜欢春天，因为很温暖。','小王：我更喜欢秋天，因为凉爽。','小赵：下雪也挺好。'],
  ['渠道甲：到访 50 人，成交 6 人','渠道乙：到访 80 人，成交 3 人','渠道丙：到访 70 人，成交 5 人'],
  ['北区：计划扩建，尚未开放。','南区：暂时关闭，仍在维护。','西区：正常开放。'],
  ['官网：集合地点为北门。','海报：集合地点为南门。','邀请函：集合地点为北门。'],
  ['小李：我先走了。','小马：好的。','小林：等等我。']
].entries())check('unrelated',read('',lines).intent!=='groups',i);
console.log(JSON.stringify(report,null,2));
if(report.failed.length)process.exitCode=1;
