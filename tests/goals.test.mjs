import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {understand,planAnswer,readingFromQuestion,materialBlock,planReading,readingView,readingForms,
  planReadingFollowUp,readingEvidence,alternateReading,validateSpec,REGISTRY} from '../dist/index.js';
import {questionPreview,previewPlanner} from '../dist/answer.js';
import {materials,meeting,readingPrompt,readingScene,readingRoute} from '../demo/catalog/readings.mjs';
import {structures} from '../demo/catalog/structures.mjs';

const ask=(text,q)=>understand({question:text+'\n'+q});
const page=(...blocks)=>({blocks});
const schedule=materials.schedule.text;
const prose={type:'text',text:'请核对原文。'};

test('replay fixed questions, withheld drawings and same-source follow-ups',()=>{
  const path=fileURLToPath(new URL('../examples/check-goals.mjs',import.meta.url));
  const result=JSON.parse(execFileSync(process.execPath,[path],{encoding:'utf8'}));
  assert.deepEqual(result,{initial:[23,23],followUp:[37,37],noDrawing:[16,16],failed:[]});
});

test('source rows alone are not a request, and offered questions round trip without dropping the last rule',()=>{
  for(const [subject,lenses] of Object.entries({lists:['difference','intersection'],schedule:['overlap','originalVenue','rain'],
      revisions:['current','history'],directions:['bearings','around'],voices:['voices','conditions']})){
    const {text}=materials[subject];
    const d=understand({question:text});
    assert.equal(d.action,'clarify',subject);
    assert.equal(d.intent,subject);
    assert.equal(d.goal,undefined);
    assert.equal(questionPreview({question:text}),undefined);
    const decisions=d.prompts.map(q=>ask(text,q));
    assert.deepEqual(decisions.map(d=>d.reading?.lens),lenses);
    for(const a of decisions){
      assert.deepEqual(a.goal,a.reading.goal);
      assert.deepEqual(a.reading.lines,text.split('\n'));
      assert.ok(a.goal.question&&a.goal.evidence&&a.goal.label);
    }
  }
  assert.equal(understand({question:materials.passage.text}).action,'text');
  assert.equal(understand({question:materials.options.text}).action,'clarify');
  const timed='备份 09:00–10:00。\n归档 10:00–11:00。';
  assert.equal(understand({question:timed}).prompts.length,1);
  for(const q of ['下雨后谁要换场地？','哪些活动雨天取消？','哪些活动时间重叠？']){
    const first=understand({question:q+'\n'+schedule});
    const last=ask(schedule,q);
    assert.deepEqual(first.goal,last.goal);
    assert.deepEqual(first.reading.lines,schedule.split('\n'));
    assert.deepEqual(first.selected,last.selected);
  }
});

test('time, shared place, confirmed events and cancelled events have distinct evidence',()=>{
  const text='设计 09:00–10:00 在甲室，雨天移到乙室。\n验收 09:15–09:45 在丙室，雨天照常。\n复核 09:30–10:00 在甲室，雨天取消。\n归档 09:30–10:15 在乙室。';
  const overlap=ask(text,'如果下雨，哪些活动时间重叠？').reading;
  assert.deepEqual(overlap.selected,[0,1]);
  assert.deepEqual(overlap.shared,[{start:555,end:585,rows:[0,1]}]);
  assert.deepEqual(overlap.missing,[3]);
  assert.match(readingEvidence(overlap,2).detail,/取消/);
  assert.match(readingEvidence(overlap,3).detail,/未确认/);
  const places=ask(text,'如果下雨，哪些活动共用同一场地？').reading;
  assert.deepEqual(places.selected,[]);
  assert.deepEqual(places.missing,[3]);
  assert.deepEqual(ask(text,'按原计划，哪些活动共用同一场地？').selected,[0,2]);
  assert.deepEqual(ask(text,'下雨后谁还没确认？').selected,[3]);
  assert.deepEqual(ask(text,'不考虑雨天，哪些活动共用同一场地？').selected,[0,2]);
  const a=ask(meeting.text,meeting.task);
  assert.deepEqual(a.reading.shared,[{place:'松厅',start:585,end:600,rows:[0,2]}]);
  assert.match(a.reading.summary,/需求评审、版本复盘同时使用松厅，重叠 15 分钟/);
  assert.doesNotMatch(a.reading.summary,/容量/);
  const next=planReadingFollowUp(a.block,meeting.example);
  assert.equal(next.action,'apply');
  const p=planReading(next.spec.blocks[0]);
  assert.deepEqual(p.goal,a.goal);
  assert.deepEqual(p.shared,[]);
  assert.deepEqual(alternateReading(a.block,'lens').selected,[0,1,2]);
});

test('a form may change the arrangement, never the task or its selected evidence',()=>{
  const base=materialBlock({subject:'schedule',text:schedule,lens:'overlap'});
  for(const [q,change,selected] of [['下雨后谁换地方？','move',[0]],['谁照常？','stay',[1]],['下雨后谁取消？','cancel',[2]],['雨天哪些活动待确认？','unknown',[]]]){
    const {block,reading:p}=ask(schedule,q);
    assert.equal(p.change,change,q);
    assert.deepEqual(p.selected,selected);
    assert.deepEqual(validateSpec(page(block),{strict:true}),[]);
    assert.equal(p.form,'proof');
    for(const form of p.forms){
      const art=planReading(block,{form});
      const drawn=REGISTRY.get('reading').render({...block,form},{live:false});
      assert.doesNotMatch(drawn,/rd-arch\b|rd-token|<svg/);
      assert.equal(drawn.split('data-hit=').length-1,selected.length);
      assert.deepEqual(art.goal,p.goal);
      assert.deepEqual(art.selected,p.selected);
      const copy=readingFromQuestion(readingPrompt(art,readingForms));
      assert.deepEqual(planReading(copy.block).goal,p.goal);
      const link=readingRoute(readingScene(art),planReading(base));
      assert.deepEqual(planReading(base,link).goal,p.goal);
      assert.deepEqual(alternateReading(base,'form',readingView(art)).goal,p.goal);
    }
    assert.equal(planReading(block,{lens:'overlap'}).change,undefined);
    const after=planReadingFollowUp(block,'哪些活动时间重叠？');
    assert.equal(after.spec.blocks[0].change,undefined);
    assert.equal(planReadingFollowUp(block,'换成并排时段').action,'clarify');
    assert.equal(planReadingFollowUp(block,'换成按去向分组').spec.blocks[0].change,change);
  }
  assert.equal(planReading({...base,change:'cancel'}),undefined);
  for(const change of ['constructor','toString','__proto__','false',true,null,['cancel']]){
    assert.equal(planReading({...base,lens:'rain',change}),undefined);
  }
});

test('a provider cannot flash a competing drawing when the question is unsupported',()=>{
  const block=materialBlock({subject:'schedule',text:schedule,lens:'overlap'});
  const original=page(block,prose),before=structuredClone(original);
  for(const query of [schedule,schedule+'\n请只用文字回答，谁换场地？',schedule+'\n谁没换场地？',
    schedule+'\n哪些活动没有取消？',schedule+'\n长廊能坐得下所有人吗？',
    materials.options.text+'\n必须有投影，哪间租金最低？',materials.directions.text+'\n以书店为中心，哪家最近？',
    materials.lists.text+'\n两版的速度有什么不同？']){
    const context={question:query};
    assert.equal(readingFromQuestion(query),undefined,query);
    assert.equal(questionPreview(context),undefined,query);
    assert.deepEqual(previewPlanner(context)(original),page(prose),query);
    const result=planAnswer(original,context);
    assert.notEqual(result.decision.action,'render',query);
    assert.deepEqual(result.spec,page(prose),query);
  }
  const question=meeting.text+'\n哪间会议室能容纳这些人？';
  assert.deepEqual(planAnswer(original,{question},true).spec,original);
  assert.deepEqual(planAnswer(original,{question,blockId:'given'}).spec,original);
  assert.deepEqual(original,before);
});

test('the intent points at the question, even when showing the original series for context',()=>{
  const text='一到六月分别卖出 126、165、148、192、205、236 个面包。';
  const top=ask(text,'哪个月销量最高？');
  assert.equal(top.goal.label,'最高值');
  assert.deepEqual(top.selected,[5]);
  const growth=ask(text,'画出变化趋势，哪个月增长最多？');
  assert.equal(growth.displayedMetric,'value');
  assert.equal(growth.goal.label,'增量');
  assert.deepEqual(growth.block.focusRows,[3]);
  const rate=ask(text,'哪个月增长率最高？');
  assert.equal(rate.goal.label,'增长率');
  assert.match(rate.goal.evidence,/上期/);
  assert.deepEqual(rate.selected,[0]);
  const request={question:text+'\n为什么销量变化？'};
  const bad=page(top.block,prose);
  assert.deepEqual(previewPlanner(request)(bad),page(prose));
  assert.deepEqual(planAnswer(bad,request).spec,page(prose));
  for(const q of ['为什么销量变化？','预测下个月会卖多少？','帮我算一下这些数的总和。'])assert.equal(ask(text,q).action,'text');
  assert.equal(ask(text,'画出销量趋势，并解释原因。').action,'render');
});

test('the first question can single out an actual branch, a parent or direct edges, even after provider reordering',()=>{
  for(const [kind,indices] of Object.entries({flow:[3,4],tree:[5],network:[0,1,3]})){
    const question=structures[kind].prompt;
    const decision=understand({question});
    assert.equal(decision.intent,kind);
    assert.deepEqual(decision.trace.edges,indices);
    assert.equal(decision.goal.question,question.split('。').at(-1));
    const b=decision.block,echo={...b,edges:b.edges.slice().reverse()};
    const response=planAnswer(page(echo,prose),{question});
    assert.deepEqual(response.decision.goal,decision.goal);
    assert.deepEqual(response.decision.trace.edges.map(i=>echo.edges[i]).sort((a,b)=>a.from.localeCompare(b.from)),
      indices.map(i=>b.edges[i]).sort((a,b)=>a.from.localeCompare(b.from)));
    assert.equal(planAnswer(page(echo),{question},true).decision.trace,undefined);
  }
});

test('scope exclusions, explicit negatives and missing facts must not invert the question',()=>{
  for(const [q,lens] of [
    ['只看时间重叠，不用看会议室冲突。','overlap'],
    ['场地冲突先不看，谁的时间重叠？','overlap'],
    ['哪两场会议抢了同一间会议室？','venue'],
    ['几点到几点会议室被重复预订？','venue']
  ]){
    assert.equal(ask(meeting.text,q).reading?.lens,lens,q);
    assert.equal(planReadingFollowUp(ask(meeting.text,meeting.task).block,q).spec?.blocks[0].lens,lens,q);
  }
  assert.equal(ask(schedule,'如果下雨，时间上重叠就算冲突，不要求同一场地。').reading.lens,'wetOverlap');
  const {text}=materials.options;
  const base=ask(text,'必须有投影，哪些符合？').block;
  for(const [q,lens,selection] of [['哪些符合？','eligible',[1]],['哪些不具备？','absent',[0]],['哪些仍不确定？','gaps',[2]]]){
    const d=ask(text,'必须有投影，'+q);
    assert.equal(d.reading.lens,lens);
    assert.deepEqual(d.selected,selection);
    assert.deepEqual(planReading(planReadingFollowUp(base,q).spec.blocks[0]).selected,selection);
    assert.ok(d.goal.question.includes('投影'));
  }
  assert.notEqual(ask(text,'必须有投影，哪个场地更安静？').action,'render');
  assert.equal(ask(materials.directions.text,'用广场作参照，看周围方位。').reading.directions.anchor,'广场');
  assert.notEqual(ask(materials.directions.text,'以广场为中心哪家走过去快？').action,'render');
  assert.notEqual(ask(materials.voices.text,'谁没有附带条件？').action,'render');
  const p=ask(materials.passage.text,materials.passage.task);
  assert.equal(planReadingFollowUp(p.block,'换成折扇谱').action,'clarify');
});

test('one provider reading follows the question before the first completed row and after commit',()=>{
  const source=materialBlock({subject:'schedule',text:schedule,lens:'rain',form:'arcade',change:'move'});
  const typed={...source,id:'schedule'};
  const original=page(typed,prose),snapshot=structuredClone(original);
  const context={question:'下雨后哪两场撞场？'};
  const preview=previewPlanner(context);
  for(let n=1;n<=typed.items.length;n++){
    const spec=preview(page({...typed,items:typed.items.slice(0,n)},prose));
    const b=spec.blocks[0],p=planReading(b,{},true);
    assert.equal(p.lens,'venue');
    assert.equal(p.goal.label,'雨天共用场地');
    assert.equal(p.summary,'');
    assert.deepEqual(p.selected,[]);
    assert.equal(b.id,typed.id);
    assert.equal(b.change,undefined);
    assert.equal(spec.blocks[1],prose);
  }
  const final=planAnswer(original,context);
  assert.equal(final.decision.source,'answer');
  assert.deepEqual(final.decision.selected,[0,1]);
  assert.deepEqual(final.decision.goal,ask(schedule,context.question).goal);
  assert.equal(final.spec.blocks[0].id,typed.id);
  const narrow=planAnswer(original,{question:'谁雨天取消？'});
  assert.deepEqual(narrow.decision.selected,[2]);
  assert.equal(narrow.decision.reading.change,'cancel');
  assert.equal(narrow.spec.blocks[0].form,'arcade');
  assert.deepEqual(planAnswer(original,context,true).spec,original);
  assert.deepEqual(planAnswer(original,{...context,blockId:typed.id}).spec,original);
  for(const question of ['长廊能坐得下这些人吗？','下雨后，哪场没有换场地？']){
    assert.deepEqual(planAnswer(original,{question}).spec,page(prose));
    assert.deepEqual(previewPlanner({question})(original),page(prose));
  }
  const dry=page(materialBlock({subject:'schedule',text:meeting.text}),prose);
  assert.equal(planAnswer(dry,context).decision.action,'clarify');
  assert.deepEqual(preview(dry),page(prose));
  const options=materialBlock({subject:'options',text:materials.options.text,requirements:['白板'],lens:'eligible'});
  const checked=planAnswer(page(options),{question:'必须有投影，哪些还不确定？'});
  assert.equal(checked.decision.reading.lens,'gaps');
  assert.deepEqual(checked.decision.reading.requirements,['投影']);
  assert.deepEqual(checked.decision.selected,[2]);
  assert.deepEqual(original,snapshot);
});

test('a request for a trend alone does not invent a winning period',()=>{
  const values='一到六月分别卖出 126、165、148、192、205、236 个面包。';
  const draw=block=>REGISTRY.get('trend').render(block,{live:false,list:b=>b.items,num:Number,fmt:String,esc:s=>s});
  for(const q of ['看销量的走势。','画出增长率的变化趋势。','画出增量趋势。']){
    const d=ask(values,q);
    assert.equal(d.action,'render',q);
    assert.deepEqual(d.selected,[]);
    assert.equal(d.focus,'none');
    assert.doesNotMatch(draw(d.block),/tr-pt peak/);
    assert.match(d.goal.question,/变化/);
    assert.doesNotMatch(d.reason+d.goal.question,/最高|最多/);
  }
  const raw=ask(values,'看销量的走势。').block;
  const provider={...raw,measure:'value',focus:'highest',focusRows:[2]};
  const corrected=planAnswer(page(provider),{question:values+'看销量的走势。'}).spec.blocks[0];
  assert.doesNotMatch(draw(corrected),/tr-pt peak/);
  assert.deepEqual(provider.focusRows,[2]);
  assert.match(draw(ask(values,'画出走势，哪一个月销量最高？').block),/tr-pt peak[^>]*><b>236个/);
  assert.deepEqual(ask(values,'画出增长率趋势，哪个月的增长率最高？').selected,[0]);
  assert.equal(ask(materials.lists.text,'两版保留了哪些功能？').reading.lens,'intersection');
});

test('edits never silently change the question if a required fact disappears',()=>{
  const cases=[
    ['schedule','评审 09:00–10:00 在松厅，雨天移到竹厅。\n复盘 09:30–10:30 在竹厅。','下雨后哪些活动共用场地？','把第1条改为「评审 09:00–10:00 在松厅。」'],
    ['directions','松厅在广场东侧。\n竹厅在广场西侧。','以松厅为参照，标出方位。','把第1条改为「礼堂在广场南侧。」'],
    ['passage','请刷卡。\n请下车。','「刷卡」在哪几句出现？','把第1句改成「请排队。」']
  ];
  for(const [subject,text,q,edit] of cases){
    const start=ask(text,q);
    assert.equal(start.intent,subject);
    const d=planReadingFollowUp(start.block,edit);
    assert.equal(d.action,'clarify');
    assert.ok(d.reason.includes(start.goal.label));
    assert.equal(d.spec,undefined);
    const source=planReadingFollowUp(start.block,edit,{lens:'source'});
    assert.equal(source.action,'apply');
    assert.equal(planReading(source.spec.blocks[0]).lens,'source');
  }
  const meetingPlan=ask(meeting.text,meeting.task);
  const addRain=planReadingFollowUp(meetingPlan.block,'把第1条改为「需求评审 09:00–10:00 在松厅，雨天取消。」');
  assert.equal(addRain.action,'apply');
  const revised=planReading(addRain.spec.blocks[0]);
  assert.equal(revised.lens,'originalVenue');
  assert.deepEqual(revised.selected,[0,2]);
});

test('a requirement or landmark cannot answer a request to rank by another fact',()=>{
  for(const [subject,query,reason] of [
    ['options','必须有白板，哪间面积最大？',/面积/],
    ['options','必须有白板，哪间最安静？',/比较标准/],
    ['directions','以书店为参照，哪个地方去起来最方便？',/路线/]
  ]){
    const {text,task}=materials[subject],d=ask(text,query);
    const first=ask(text,task);
    assert.equal(d.action,'clarify',query);
    assert.match(d.reason,reason);
    assert.equal(planReadingFollowUp(first.block,query).action,'clarify');
    const supplied=page(first.block,prose);
    assert.deepEqual(planAnswer(supplied,{question:query}).spec,page(prose));
    assert.deepEqual(previewPlanner({question:query})(supplied),page(prose));
  }
});

test('schedule adjustments, room conflicts and time intersections survive alternative separators',()=>{
  const text='运维交接 08:05–08:45 在东厅，雨天移到西厅。\n部门晨会 08:20–09:00 在西厅，雨天照常。\n合同归档 08:30–08:45 在东厅，雨天取消。';
  const base=ask(text,'哪些时段重叠？').block;
  for(const [query,lens,selected] of [
    ['改动后哪两场会撞场？','venue',[0,1]],
    ['同一时段有没有重复预订会议室？','originalVenue',[0,2]],
    ['下雨后，哪些活动时间重叠？','wetOverlap',[0,1]],
    ['下雨时调整了活动地点吗？','rain',[0]]
  ]){
    const follow=planReadingFollowUp(base,query);
    assert.equal(follow.spec?.blocks[0].lens,lens,query);
    for(const sep of ['。\n','。','；','; ','\n']){
      const d=understand({question:text.replaceAll('。\n',sep).replace(/。$/u,sep)+query});
      assert.equal(d.reading?.lens,lens,query+sep);
      assert.deepEqual(d.selected,selected,query+sep);
      assert.equal(d.reading.events.length,3);
    }
  }
  assert.equal(ask(text,'哪些场次被调整，哪些照常？').action,'text');
  assert.equal(ask(materials.lists.text,'两份清单有何不同？').reading.lens,'difference');
  assert.equal(ask(materials.voices.text,'每个人说了什么？').reading.lens,'voices');
});

test('several wall times in a correction still refer to one event',()=>{
  const source='原公告：开馆时间为08:00。更正通知：开馆从08:00改为09:00。调整通知：开馆由09:00改为09:30。';
  const bare=understand({question:source});
  assert.equal(bare.intent,'revisions');
  assert.equal(bare.action,'clarify');
  for(const [q,lens] of [['逐条核对更正记录。','history'],['最终几点开馆？','current']]){
    const result=ask(source,q);
    assert.equal(result.reading?.lens,lens);
    assert.equal(result.reading.revisions.at(-1).when,'09:30');
  }
});
