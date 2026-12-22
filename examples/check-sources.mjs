// A handwritten answer key. Run unchanged against any installed version.
import * as sf from 'sayfig';
import {isDeepStrictEqual as same} from 'node:util';
const x='官网：开幕日期为周五。',y='海报：开幕日期为周六。',z='邀请函：开幕日期为周五。';
const update='海报更正：开幕日期从周六改为周五。';
const original=[x,y,z],fixed=[...original,update];
const time='现在能确定开幕日期吗？',who='哪一份和另外两份不同？',what='哪些原记录已被更正？';
const prompts=[
 [original,time,'agreement','conflict',[0,1,2]],
 [[z,x,y],time,'agreement','conflict',[0,1,2]],
 [original,who,'outlier','conflict',[1]],
 [[y,x,z],who,'outlier','conflict',[0]],
 [[x,y],time,'agreement','conflict',[0,1]],
 [[x,z],'两份公告一致吗？','agreement','agree',[0,1]],
 [fixed,time,'agreement','agree',[0,2,3]],
 [fixed,what,'withdrawn','agree',[1]],
 [[x,y,z,'官网更正：开幕日期从周五改为周六。'],who,'outlier','conflict',[2]],
 [[x,y,z,'海报：开幕日期为周五。'],time,'agreement','conflict',[0,1,2,3]],
 [[x,y,z,'海报更正：开幕日期从周六改为周日。'],time,'agreement','conflict',[0,2,3]],
 [[...fixed,'海报更正：开幕日期从周五改为周日。'],what,'withdrawn','conflict',[1,3]],
 [['报名页：集合地点是北门。','邀请函：集合地点为南门。'],'两份材料的集合地点一致吗？','agreement','conflict',[0,1]],
 [['邮件：会议时间为14:00。','官网：会议时间为14:30。'],'请核对各来源。','agreement','conflict',[0,1]],
 [['议程：负责人为小方。','海报：负责人为小江。','官网：负责人为小江。'],who,'outlier','conflict',[0]],
 [[x,y,z],what,'withdrawn','conflict',[]]
];
const report={failed:[]};
function check(key,ok,id){
  const score=report[key]??=[0,0];
  score[1]++;
  if(ok)score[0]++;
  else report.failed.push([key,id]);
}
const read=(lines,q)=>sf.understand({question:[...lines,q].join('\n')});
for(const [i,[lines,q,lens,status,selected]] of prompts.entries()){
  const d=read(lines,q),p=d.reading;
  check('judgment',p?.sources?.status===status&&p.lens===lens&&same(p.lines,lines)&&same(p.selected,selected),i);
  const alt=p?.sources&&sf.alternateReading(d.block,'form');
  check('forms',alt&&alt.form!==p.form&&same(alt.sources,p.sources)&&same(alt.goal,p.goal)&&same(alt.selected,p.selected)&&alt.summary===p.summary,i);
}
const unsafe=[
 [[x,y,'邀请函更正：开幕日期从周六改为周五。'],time],
 [[x,z,update],time],
 [[x,y,update,update],time],
 [[x,'海报：闭幕日期为周六。'],time],
 [[x,'海报：开幕日期待定。'],time],
 [[x,y,'邀请函：开幕日期可能为周五。'],time],
 [[x,y,'第三份没有写。'],time],
 [[x,y],who],
 [[x,y,z,'邮件：开幕日期为周五。'],who],
 [original,'哪个来源最权威？'],
 [original,'为什么日期不一样？'],
 [original,'把三条消息翻译成英文。'],
 [original,'只用文字说说开幕日期。'],
 [original,'按多数决定哪一天开幕。'],
 [original,'现在能确定开幕地点吗？'],
 [[x,y,'邀请函：开幕日期为周日。'],who],
 [original,'请比较场地费用。']
];
for(const [i,[lines,q]] of unsafe.entries())check('boundaries',read(lines,q).action!=='render',i);
const d=read(original,time);
for(const [q,action,status,lens] of [
  [who,'inspect','conflict','outlier'],
  ['补充「'+update+'」','apply','agree','agreement'],
  ['补充「官网更正：开幕日期从周六改为周五。」','clarify'],
  ['补充「海报：开幕日期为周五。」','apply','conflict','agreement'],
  ['把第二条改为「海报：开幕日期为周五。」','apply','agree','agreement'],
  ['翻译这三条消息','pass'],['换个话题，今天是星期几？','pass']
]){
  const r=d.reading?.sources&&sf.planReadingFollowUp(d.block,q);
  const p=r?.spec&&sf.planReading(r.spec.blocks[0]);
  check('turns',r?.action===action&&(!status||p?.sources?.status===status&&p.lens===lens),q);
}
console.log(JSON.stringify(report,null,2));
if(report.failed.length)process.exitCode=1;
