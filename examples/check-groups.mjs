// Run unchanged after installing a Sayfig tarball in an empty directory.
// Every expected answer is written by hand and uses the original names.
import * as sf from 'sayfig';
import {isDeepStrictEqual as same} from 'node:util';

const original=[
  '网页端：搜索、同步、导出、批注、外链预览',
  '桌面端：搜索、同步、导出、离线阅读、快捷键',
  '手机端：搜索、同步、批注、离线阅读、拍照识别'
];
const extra='平板端：搜索、批注、导出、分屏';
const four=[...original,extra];
const all=['搜索','同步'],pair=['导出','批注','离线阅读'],one=['外链预览','快捷键','拍照识别'];
const members=['网页端','桌面端','手机端'];
const questions=[
  ['哪些功能恰好出现在两个端？','exactly',pair],
  ['至少两端都列出了哪些功能？','atLeast',[...all,...pair]],
  ['三端都有哪些功能？','allGroups',all],
  ['这三份清单的交集是什么？','allGroups',all],
  ['各端独有的功能有哪些？','unique',one],
  ['三份清单有哪些差异？','partial',[...pair,...one]],
  ['哪些功能只在网页端和桌面端？','onlyIn',['导出']],
  ['网页端和桌面端都列出了哪些功能？','together',[...all,'导出']],
  ['桌面端有，网页端没有的功能有哪些？','except',['离线阅读','快捷键']],
  ['网页端独有哪些功能？','onlyIn',['外链预览']],
  ['哪些端列出了「离线阅读」？','member',['离线阅读']],
  ['批注属于哪些组？','member',['批注']],
  ['哪些功能恰好出现在两份清单里？','exactly',pair,[original[2],original[0],original[1]]],
  ['只在桌面端和网页端出现的功能有哪些？','onlyIn',['导出'],[original[1],original[2],original[0]]],
  ['恰好两组共有的有哪些？','exactly',['离线阅读'],four],
  ['恰好三组共有的有哪些？','exactly',['同步','导出','批注'],four],
  ['哪些功能至少出现在三组？','atLeast',['搜索','同步','导出','批注'],four],
  ['哪些功能四端都有？','allGroups',['搜索'],four],
  ['哪些只在手机端和桌面端列出？','onlyIn',['离线阅读'],four],
  ['哪些只在网页端和桌面端？','onlyIn',[],four],
  ['哪些只在网页端、桌面端和手机端？','onlyIn',['同步'],four],
  ['哪些功能是平板端独有的？','onlyIn',['分屏'],four],
  ['四端有哪些共同项？','allGroups',[],['甲端：云盘、同步','乙端：云盘、批注','丙端：会议、语音','丁端：插图、语音']],
  ['恰好两组共有的有哪些？','exactly',[],['甲组：小周、小叶','乙组：小叶、小周','丙组：小周、小叶']],
  ['三组都有哪些人？','allGroups',[],['甲组：小周、小叶','乙组：小方、小王','丙组：小林、小赵']],
  ['哪些是各组独有的？','unique',['小叶','小王'],['甲组：小周、小叶','乙组：小周、小王','丙组：小周']],
  ['哪些人恰好属于两组？','exactly',['小周','小林'],['甲组：小周、小叶','乙组：小周、小林','丙组：小林、小方']],
  ['哪些人至少属于两组？','atLeast',['小周','小林'],['甲组：小周、小叶','乙组：小周、小林','丙组：小林、小方']],
  ['第一组和第二组的交集是什么？','together',['小周'],['甲组：小周、小叶','乙组：小周、小林','丙组：小林、小方']],
  ['「批注」在哪些端出现？','member',['批注'],four]
];
const report={failed:[]};
function check(key,ok,id){
  const score=report[key]??=[0,0];
  score[1]++;
  if(ok)score[0]++;
  else report.failed.push([key,id]);
}
const matching=p=>p?.groups?.matches.map(i=>p.groups.items[i].name).sort();
const read=(lines,q,first=false)=>sf.understand({question:(first?[q,...lines]:[...lines,q]).join('\n')});
for(const [i,[q,lens,answer,lines=original]] of questions.entries()){
  const d=read(lines,q,i%2===1),p=d.reading;
  const ok=d.intent==='groups'&&p?.lens===lens&&same(p.lines,lines)&&same(matching(p),[...answer].sort());
  check('focus',ok,i);
  const alt=p?.groups&&sf.alternateReading(d.block,'form');
  check('forms',ok&&alt&&alt.form!==p.form&&same(alt.groups,p.groups)&&same(alt.goal,p.goal)&&alt.summary===p.summary,i);
}
const boundary=[
  ['五端都有哪些功能？'],['三份清单的交集是什么？',four],
  ['哪些只在网页端和电视端？'],['「播放」在哪些端出现？'],
  ['哪一个最快？'],['为什么只有手机端支持拍照识别？'],['三个端的月费相差多少？'],
  ['恰好四个端有哪些？'],['零个端支持哪些功能？'],['把清单翻译成英文。'],['只用文字列出三端交集。'],
  ['哪些功能待确认？'],['网页端和桌面端各有多少用户？'],['帮我分析三端未来规划。'],
  ['哪些功能恰好出现在两端？',[...original,'平板端：未确认']],
  ['交集是什么？',[...original,'手机端：语音、翻译']],
  ['三端有哪些共同项？',[original[0],original[1],'手机端：搜索、搜索、导出']],
  ['三组共有谁？',['甲组：小周、小叶','乙组：小周、小林','丙组：小林等']],
  ['哪些恰好出现在两组？',[...original,'平板端：']],
  ['哪些功能只在网页端和桌面端？',[...original,'还有一个端没写。']],
  ['哪些恰好出现在两组？',[original[0],original[1],'手机端：搜索、未知、批注']],
  ['哪些人至少属于两组？',['甲组：小周、小叶','乙组：小周、小王','丙组：小明、小林','名单不完整']],
  ['只在网页端和网页端的有哪些？'],['桌面端有，桌面端没有的功能有哪些？']
];
for(const [i,[q,lines=original]] of boundary.entries())check('bounds',read(lines,q).action!=='render',i);
const bare=read(original,'');
check('prompt',bare.action==='clarify'&&bare.intent==='groups'&&bare.prompts?.length>=2,'bare');
const d=read(original,questions[0][0]);
for(const [q,action,answer] of [
  ['改看至少两组','inspect',[...all,...pair]],
  ['三端都有哪些功能？','inspect',all],
  ['只看网页端和桌面端独有的','inspect',['导出']],
  ['把「导出」加入手机端','apply',['批注','离线阅读']],
  ['从手机端移除「批注」','apply',['导出','离线阅读']],
  ['从手机端删除「搜索」','apply',['搜索',...pair]],
  ['把「导出」加入网页端','clarify'],
  ['从手机端移除「导出」','clarify'],
  ['「批注」在哪些端出现？','inspect',['批注']],
  ['只看平板端独有的功能','clarify'],
  ['为什么没有批注？','pass'],
  ['翻译成日文。','pass'],
  ['现在天气怎么样？','pass']
]){
  const turn=d.reading?.groups&&sf.planReadingFollowUp(d.block,q);
  const p=turn?.spec&&sf.planReading(turn.spec.blocks[0]);
  check('turns',turn?.action===action&&(!answer||same(matching(p),[...answer].sort())),q);
}
const p=read(original,'哪些端列出了「离线阅读」？').reading?.groups;
const i=p?.items.find(t=>t.name==='离线阅读');
check('owners',p&&i&&same(i.positions,[null,3,3])&&same(i.members.map(k=>p.lists[k].name),members.slice(1)),'offline');
console.log(JSON.stringify(report,null,2));
if(report.failed.length)process.exitCode=1;
