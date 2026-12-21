// Reuse exactly the same source for different questions. Test the selected
// facts and the question the canvas answers, before scoring any aesthetics.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {isDeepStrictEqual as same} from 'node:util';

const lib=await import(process.argv[2]?pathToFileURL(resolve(process.argv[2])).href:'../dist/index.js');
const {understand,planReading,planReadingFollowUp}=lib;
const fair='旧书市集 14:00–16:00 在草坪，雨天移到长廊。\n版画课 15:30–16:30 在长廊，雨天照常。\n诗歌朗读 17:00–18:00 在草坪，雨天取消。';
const reviews='需求评审 09:00–10:00 在松厅。\n接口联调 09:20–10:20 在竹厅。\n版本复盘 09:45–10:30 在松厅。';
const cases=[
  [fair,[
    ['哪些活动时间重叠？','overlap',[0,1]],
    ['按原计划，哪两场共用同一场地？','originalVenue',[]],
    ['下雨后哪两场撞场？','venue',[0,1]],
    ['如果下雨，哪些活动时间重叠？','wetOverlap',[0,1]],
    ['下雨时，哪些安排有变化？','rain',[0,2]],
    ['下雨后谁要换场地？','rain',[0],'move'],
    ['哪些活动雨天取消？','rain',[2],'cancel'],
    ['下雨后哪些活动照常？','rain',[1],'stay'],
    ['雨天哪些活动的安排还没确认？','rain',[],'unknown'],
    ['',null],['为什么下雨要取消朗读？',null],['长廊能容纳这么多人吗？',null],
    ['下雨会影响客流量吗？',null],['下雨后票价会变吗？',null]
  ]],
  [reviews,[
    ['哪些会议在时间上重叠？','overlap',[0,1,2]],
    ['哪两场同时使用同一间会议室？','venue',[0,2]],
    ['哪些安排有会议室冲突？','venue',[0,2]],
    ['哪间会议室坐得下所有人？',null],['如果下雨谁换地点？',null],['',null]
  ]],
  ['甲馆：有投影，白板待确认。\n乙馆：有投影，有白板。\n丙馆：有投影，没有白板。',[
    ['必须有投影和白板，哪些场地可以确定？','eligible',[1]],
    ['必须有投影和白板，哪些场地还要确认？','gaps',[0]],
    ['必须有投影，哪家租金最低？',null],['必须有白板，哪家离地铁最近？',null]
  ]],
  ['书店在广场东侧。\n剧场在书店北侧。',[
    ['以书店为参照，标出相对方位。','around',[0,1]],
    ['以书店为参照，哪家最近？',null],['以广场为中心，步行几分钟？',null]
  ]],
  ['旧版：搜索、导出、分享。\n新版：搜索、分享、同步。',[
    ['两版有哪些不同？','difference',[0,1]],['哪些只在新版出现？','secondOnly',[1]],
    ['两版速度有什么不同？',null]
  ]],
  ['原公告写着周五开幕。\n周三发布的更正公告把开幕日改为周六。',[
    ['现在应该按哪天安排？','current',[1]],['逐条核对更正记录。','history',[1]],
    ['为什么改期后要增加预算？',null]
  ]],
  ['居民：希望延长阅览室开放时间。\n馆长：只有志愿者到岗，才同意试行。',[
    ['谁的意见有前提？','conditions',[1]],['各方分别说了什么？','voices',[]],
    ['各方为什么有这样的观点？',null]
  ]],
  ['上车前请刷卡。\n车到站了。\n下车也要刷卡。',[
    ['「刷卡」在哪几句出现？','echo',[0,2]],['哪一句最短？','rhythm',[1]],
    ['为什么要重复出现「刷卡」？',null]
  ]]
];
const results={initial:[0,0],followUp:[0,0],noDrawing:[0,0],failed:[]};
for(const [source,items] of cases){
  const request=q=>understand({question:source+(q?'\n'+q:'')});
  const base=request(items[0][0]).block;
  for(const [q,lens,rows,change] of items){
    const matches=p=>p?.lens===lens&&p.change===change&&same(p.selected,rows)&&same(p.lines,source.split('\n'));
    const d=request(q),category=lens?'initial':'noDrawing';
    const ok=lens?matches(d.reading):d.action!=='render';
    results[category][1]++;
    if(ok)results[category][0]++;else results.failed.push([category,q||source.slice(0,4)+'原文',d.reading?.lens??d.action]);
    if(!q)continue;
    const next=base&&planReadingFollowUp(base,q);
    const p=next?.spec&&planReading(next.spec.blocks[0]);
    results.followUp[1]++;
    if(lens?matches(p):next?.action==='pass'||next?.action==='clarify')results.followUp[0]++;
    else results.failed.push(['followUp',q,p?.lens??next?.action]);
  }
}
console.log(JSON.stringify(results,null,2));
if(!process.argv[2]&&results.failed.length)process.exitCode=1;
