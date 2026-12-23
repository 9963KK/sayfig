import assert from 'node:assert/strict';
import {understand,compareRates,rateBlock,compareSources,sourceBlock,planReading,validateSpec,planReadingFollowUp,
  groupBlock,compareGroups,readingBlock} from 'sayfig';

assert.equal(typeof document,'undefined');
const rows=[{name:'甲',base:1000,count:60},{name:'乙',base:200,count:20}];
const result=compareRates(rows);
assert.deepEqual(result.leaders,{base:[0],count:[0],rate:[1]});
const block=rateBlock({rows,kind:'orders',id:'channels'});
assert.deepEqual(validateSpec({blocks:[block]},{strict:true}),[]);
assert.deepEqual(planReading(block).rates.rows,result.rows);
const schedule=understand({question:'评审 09:00–10:00 在松厅。\n演示 09:45–10:30 在松厅。\n哪两场同时使用同一间会议室？'});
assert.deepEqual(schedule.reading.shared,[{place:'松厅',start:585,end:600,rows:[0,1]}]);
const edit=planReadingFollowUp(schedule.block,'把演示改到10:00–10:45');
assert.deepEqual(planReading(edit.spec.blocks[0]).shared,[]);
const lists=understand({question:'旧版：搜索、导出、分享。\n新版：搜索、分享、同步。\n哪些只在新版出现？'});
assert.equal(lists.reading.lens,'secondOnly');
assert.match(lists.reading.summary,/同步/);
const chart=understand({question:'一到六月分别卖出 126、165、148、192、205、236 个面包。哪个月增量最大？'});
assert.equal(chart.analysis.points[chart.selected[0]].label,'4月');
const tree=understand({question:'画一张组织架构图。编辑部下设内容组、视觉组。内容组下设访谈、专题。视觉组下设摄影、插画。插画由哪组负责？'});
assert.equal(tree.intent,'tree');
assert.equal(tree.trace.edges.length,1);
const statements=[{source:'页面',field:'集合地点',value:'北门'},{source:'邮件',field:'集合地点',value:'南门'}];
assert.equal(compareSources(statements).status,'conflict');
const draft=sourceBlock({rows:statements,form:'register'});
const correction=planReadingFollowUp(draft,'补充「邮件更正：集合地点从南门改为北门。」');
assert.equal(correction.action,'apply');
assert.deepEqual(planReading(correction.spec.blocks[0]).sources.links,[{from:1,to:2}]);
assert.equal(planReading(draft).sources.status,'conflict');
const teams=[
  {name:'设计组',entries:['阿宁','唐可','小林']},
  {name:'编辑组',entries:['小林','阿宁']},
  {name:'摄影组',entries:['阿宁','唐可']}
];
const paired=groupBlock({lists:teams,lens:'onlyIn',include:['设计组','摄影组']});
const checked=planReading(paired);
assert.deepEqual(checked.groups.matches,[1]);
assert.deepEqual(checked.groups.conditions,['listed','unlisted','listed']);
assert.deepEqual(checked.groups.items[1].positions,[1,null,1]);
assert.deepEqual(compareGroups(teams,{lens:'together',include:['设计组','摄影组']}).matches,[0,1]);
const broad=readingBlock(planReading(paired,{lens:'atLeast',degree:2}));
assert.equal(broad.include,undefined);
assert.deepEqual(validateSpec({blocks:[broad]},{strict:true}),[]);
assert.deepEqual(planReading(broad).groups.matches,[0,1,2]);
