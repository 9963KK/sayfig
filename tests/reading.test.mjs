import { test } from 'node:test';
import assert from 'node:assert/strict';
import { understand, planAnswer, materialBlock, readingDraft, planReading, alternateReading, explainReading, planReadingFollowUp, readingFromQuestion, readEvent, readSpeech, readingEvidence, readingForms,
  sharedTimes, revisionChain, directionsOf, readDirection, checkOptions, validateSpec, resolvePage, parsePartialJson,
  fitBlock, REGISTRY, readingBlock } from '../dist/index.js';
import { questionPreview, keepQuestionPreview } from '../dist/answer.js';
import { readAlternative } from '../dist/reading-options.js';
import { materials, samplesBySubject, materialPrompt, creativePrompts, readingPrompt, readingScene, readingRoute } from '../demo/catalog/readings.mjs';
import { requestMessages } from '../server/messages.mjs';

const blockFor=(subject)=>readingFromQuestion(materialPrompt(subject)).block;
const pageFor=block=>({blocks:[block]});
const subjects=Object.keys(materials);
const read=(subject,view={})=>planReading(blockFor(subject),view);
const raw=(subject,...lines)=>({type:'reading',subject,items:lines.map(text=>({text}))});
const prompt=(subject,query)=>materials[subject].text+'\n'+query;

test('the task, evidence, focus, compatible artwork and source remain distinct for every material',()=>{
  for(const subject of subjects){
    const decision=understand({question:materialPrompt(subject)});
    assert.equal(decision.action,'render',subject);
    assert.equal(decision.intent,subject);
    assert.equal(decision.source,'question');
    assert.deepEqual(decision.reading,planReading(decision.block));
    assert.deepEqual(validateSpec(pageFor(decision.block),{strict:true}),[]);
    assert.deepEqual(validateSpec(pageFor(materialBlock({subject,...samplesBySubject[subject]})),{strict:true}),[]);
    const text=decision.block.items.map(row=>row.text),before=JSON.stringify(decision.block);
    for(const lens of decision.reading.lenses){
      const focus=planReading(decision.block,{lens});
      assert.ok(focus,lens);
      assert.deepEqual(focus.lines,text);
      const pictures=new Set();
      for(const form of focus.forms){
        const view={lens,form};
        const art=planReading(decision.block,view);
        assert.deepEqual(art.selected,focus.selected);
        assert.equal(art.summary,focus.summary);
        const saved=readingBlock(art);
        assert.deepEqual(planReading(saved),art);
        const html=REGISTRY.get('reading').render(saved,{live:false});
        assert.ok(html.includes('data-form="'+form+'"'),form);
        assert.ok(!html.includes('NaN')&&!html.includes('undefined'));
        pictures.add(html.replace(/data-form="[^"]+"/g,''));
      }
      assert.equal(pictures.size,focus.forms.length);
    }
    assert.equal(JSON.stringify(decision.block),before);
    const follow=planReadingFollowUp(decision.block,materials[subject].example);
    assert.ok(follow.spec,subject+' · '+materials[subject].example);
    assert.deepEqual(validateSpec(follow.spec,{strict:true}),[]);
    assert.equal(JSON.stringify(decision.block),before);
  }
});

test('same schedule has different answers for overlapping time, moving, cancelling and sharing a venue',()=>{
  const d=read('schedule');
  assert.deepEqual(d.shared,[{start:930,end:960,rows:[0,1]}]);
  assert.deepEqual(d.selected,[0,1]);
  assert.deepEqual(read('schedule',{lens:'rain'}).selected,[0,2]);
  assert.deepEqual(read('schedule',{lens:'originalVenue'}).shared,[]);
  const shared=read('schedule',{lens:'venue'});
  assert.deepEqual(shared.shared,[{start:930,end:960,rows:[0,1],place:'长廊'}]);
  assert.match(shared.summary,/旧书市集、版画课同时使用长廊，重叠 30 分钟/);
  assert.doesNotMatch(shared.summary,/人数|容量/);
  const text='朗读 10:00-11:00 在客厅，雨天照常。舞蹈 10:30–11:30 在客厅。绘画 10:00–11:00 在客厅，雨天取消。';
  const mixed=materialBlock({text,subject:'schedule'});
  assert.deepEqual(planReading(mixed,{lens:'venue'}).missing,[1]);
  assert.deepEqual(planReading(mixed,{lens:'venue'}).shared,[]);
  assert.equal(planReading(mixed,{lens:'originalVenue'}).shared.length,2);
  assert.deepEqual(planReading(mixed,{lens:'rain'}).selected,[2]);
  assert.match(planReading(mixed,{lens:'rain'}).summary,/1 场安排未确认/);
  const back=planReadingFollowUp(blockFor('schedule'),'把版画课的时间改为16:00-17:00。',{lens:'venue',form:'timetable'});
  assert.equal(back.action,'apply');
  const p=planReading(back.spec.blocks[0]);
  assert.deepEqual(p.shared,[]);
  assert.equal(p.form,'timetable');
  assert.equal(p.events[1].rain,'stay');
  assert.equal(planReadingFollowUp(blockFor('schedule'),'把展览改成16:00-14:00').action,'clarify');
  assert.equal(planReadingFollowUp(blockFor('schedule'),'把版画课改成24:00-24:30').action,'clarify');
  assert.equal(readEvent('9:05-10:15 晨读在书房，雨天照常').place,'书房');
  assert.equal(readEvent('10:00~10:45 寻宝，遇雨移至礼堂').destination,'礼堂');
  assert.equal(readEvent('阅读 23:00–24:00').end,1440);
  assert.equal(understand({question:'展览 10:00-12:00 在厂房，工作坊 11:00-12:00 在北厅，时间有冲突吗？'}).intent,'schedule');
  for(const line of ['休息 10:00-10:00','甲 9:76-11:00','甲 24:01-25:00','会谈 23:00—01:00','周五晚上 9:00–10:00',
     '明天 09:00-10:30','市集 14:00-18:00，雨天可能取消','朗读 10:00-11:00 或 12:00-13:00','问答 9:30-10:00 在广场，雨天改到桥头或西门'])
    assert.equal(readEvent(line),undefined,line);
  assert.equal(materialBlock({text:'发言 9:00-10:00。发言 10:00-11:00。',subject:'schedule'}),undefined);
});

test('sweep agrees with minute-by-minute membership, including triple intersections and independent venues',()=>{
  let seed=417021;
  const next=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)%n);
  for(let k=0;k<180;k++){
    const events=Array.from({length:2+next(11)},(_,i)=>{
      const start=next(60);
      return {start,end:start+1+next(15),name:'项目'+i,place:['A','B',undefined][next(3)],
        rain:['cancel','move','stay','unknown',undefined][next(5)],destination:'C'};
    });
    for(const mode of [undefined,'normal','rain']){
      const spans=sharedTimes(events,mode);
      for(let t=0;t<75;t++){
        const expected={};
        events.forEach((e,i)=>{
          const place=mode==='normal'?e.place:mode==='rain'?e.rain==='stay'?e.place:e.rain==='move'?e.destination:undefined:'all';
          if(place&&e.start<=t&&t<e.end)(expected[place]??=[]).push(i);
        });
        const active=spans.filter(s=>s.start<=t&&t<s.end).map(s=>[s.place??'all',s.rows]).sort();
        assert.deepEqual(active,Object.entries(expected).filter(([,rows])=>rows.length>=2).sort());
      }
    }
  }
});

test('letters, occurrence locations and ties can be verified without interpreting emotion',()=>{
  const p=read('passage');
  assert.deepEqual(p.occurrences,[[5],[],[11]]);
  assert.deepEqual(p.counts,[8,3,12]);
  assert.deepEqual(p.selected,[0,2]);
  const sample=raw('passage','A23！','开 门……','𠀀雨。');
  assert.deepEqual(planReading(sample).counts,[3,2,2]);
  assert.deepEqual(planReading(sample).selected,[1,2]);
  const repeated={...raw('passage','风来风去。','无言。','风。'),motif:'风',lens:'echo'};
  assert.deepEqual(planReading(repeated).occurrences,[[0,2],[],[0]]);
  assert.equal(planReading(repeated,{motif:'水'}),undefined);
  assert.equal(planReading(raw('passage','我'.repeat(33),'你。')).forms.includes('fans'),false);
  const short=read('passage',{lens:'rhythm',form:'fans'});
  for(const [form,part] of [['fans','leaf'],['stamps','print']]){
    const html=REGISTRY.get('reading').render({...blockFor('passage'),lens:'rhythm',form},{live:false});
    assert.equal(html.split('data-'+part+'=').length-1,short.counts.reduce((a,b)=>a+b,0));
  }
  assert.equal(planReadingFollowUp(repeated,'「星星」出现几次？').action,'clarify');
  assert.equal(planReadingFollowUp(repeated,'雨出现了几次？').action,'clarify');
  assert.equal(planReadingFollowUp(repeated,'哪些句子最长？').spec.blocks[0].lens,'rhythm');
  assert.equal(planReadingFollowUp(blockFor('passage'),'她伤心吗？').action,'pass');
  assert.equal(understand({question:'比较句子长短：天黑了。远处的灯还亮着。'}).intent,'passage');
  assert.equal(understand({question:'短文：灯还亮着。雨停了。灯暗了。寻找「风」的意象在哪里？'}).reading,undefined);
});

test('conditional statements retain the original wording, attribution and negation',()=>{
  const q='居民希望延长阅览室开放时间，值班员担心夜间人手不足。馆长同意在志愿者到岗时试行。哪些人支持延时开放，有什么前提？';
  const d=understand({question:q});
  assert.deepEqual(d.selected,[2]);
  assert.equal(d.reading.speeches[1].quote,'担心夜间人手不足。');
  assert.equal(d.reading.speeches[2].condition,'在志愿者到岗时');
  assert.equal(readSpeech('陈先生不同意加班。').quote,'不同意加班。');
  assert.equal(readSpeech('甲：我没有反对。').speaker,'甲');
  assert.equal(readSpeech('馆长：在门口等一小时。').condition,undefined);
  assert.equal(readSpeech('志愿者：目前没有意见。').condition,undefined);
  const follow=planReadingFollowUp(d.block,'把第二条改为「如果人员到齐，我会开门。」');
  assert.deepEqual(planReading(follow.spec.blocks[0]).selected,[1,2]);
  assert.equal(planReading(follow.spec.blocks[0]).speeches[1].speaker,'值班员');
  assert.equal(planReadingFollowUp(d.block,'谁反对？').action,'pass');
  assert.equal(planReadingFollowUp(d.block,'是否已经延期？').action,'pass');
  assert.equal(understand({question:'比较各方的发言。',answer:materials.voices.text}).source,'answer');
});

test('only explicit positive features qualify and missing evidence is preserved even in an excluded row',()=>{
  const rows=['甲馆没有投影。','乙馆有投影和白板。','丙馆的设备情况未知。','丁馆：有投影幕。','一楼：有投影，但投影暂不可用。','二楼：有投影、投影暂不可用。','三楼：可能有投影。','四楼：投影或白板。','五楼：有投影，没有白板。'];
  assert.deepEqual(checkOptions(rows,['投影']).map(r=>r.state),['absent','present','unknown','unknown','unknown','unknown','unknown','unknown','present']);
  const options=checkOptions(rows,['投影','白板']);
  assert.equal(options[0].state,'absent');
  assert.deepEqual(options[0].checks.map(c=>c.state),['absent','unknown']);
  assert.equal(options[1].state,'present');
  assert.equal(options.at(-1).state,'absent');
  const b={...raw('options',...rows),requirements:['投影','白板']};
  assert.deepEqual(planReading(b).selected,[1]);
  assert.ok(planReading(b,{lens:'gaps'}).selected.includes(0));
  assert.equal(planReadingFollowUp(b,'把条件改成白板').spec.blocks[0].requirements[0],'白板');
  assert.equal(planReadingFollowUp(b,'把条件换成投影或白板').action,'clarify');
  assert.equal(readAlternative('乙馆：有投影。').name,'乙馆');
  assert.equal(checkOptions(['甲：有投影。','甲：没有投影。'],['投影']),undefined);
  for(const query of ['必须有投影或白板，选哪个？','必须有投影且不能临街，选哪个？','最好有投影，推荐一个。']){
    assert.equal(understand({question:prompt('options',query)}).reading,undefined,query);
  }
});

test('direction changes invert stated pairs without inventing routes or double counting facts',()=>{
  const b=blockFor('directions');
  const p=planReading(b,{lens:'around',anchor:'书店'});
  assert.deepEqual(p.selected,[0,1]);
  assert.deepEqual(p.directions.links.map(l=>[l.place,l.bearing,l.reversed]),[['广场','西',true],['戏院','北',false]]);
  assert.deepEqual(readDirection('剧院位于广场的东北侧。'),{place:'剧院',reference:'广场',bearing:'东北'});
  assert.deepEqual(readDirection('广场的东北侧是剧院。'),{place:'剧院',reference:'广场',bearing:'东北'});
  assert.equal(readDirection('广场在车站以南。').reference,'车站');
  assert.equal(planReadingFollowUp(b,'以河岸为参照，标出方位。').spec.blocks[0].anchor,'河岸');
  assert.equal(planReadingFollowUp(b,'以山谷为参照，标出方位。').action,'clarify');
  assert.equal(directionsOf(['甲在乙东侧。','乙在甲东侧。']),undefined);
  assert.equal(directionsOf(['甲在乙北侧。','乙在丙北侧。','丙在甲北侧。']),undefined);
  assert.equal(directionsOf(['甲在乙西北侧。','乙在丙北侧。','丙在甲东北侧。']),undefined);
  for(const s of ['甲不在乙东侧。','甲可能在乙西侧。','甲在乙附近。','甲在乙北侧 100 米。'])assert.equal(readDirection(s),undefined,s);
});

test('revision tracks a single explicit chain, separate from publication date',()=>{
  assert.deepEqual(read('revisions').revisions,[{event:'开幕',when:'周五'},{event:'开幕',when:'周六',replaces:'周五',released:'周三'}]);
  const chain=samplesBySubject.revisions.text.split('\n');
  assert.equal(revisionChain(chain).at(-1).when,'6月19日');
  const time=revisionChain(['原安排：讲座时间为08:30。','调整通知：讲座时间改为09:40。']);
  assert.equal(time.at(-1).when,'09:40');
  for(const rows of [
    ['旧公告写着周五开幕。','更正公告把闭幕日改为周六。'],
    ['旧通知：开幕日为周六。','新通知：开幕日为周日。'],
    ['原公告：开幕日为周六。','更正公告：开幕日可能改为周日。'],
    ['原公告：开幕日为周六。','更正公告：开幕日由周五改为周日。'],
    ['原公告：开幕日为周六。','更正公告：开幕日改为周日。','更正公告：开幕日改为周一。'],
    ['原公告：开幕日为2月9日。','更正公告：开幕日改为2月30日。']
  ])assert.equal(revisionChain(rows),undefined,rows.join(''));
});

test('incomplete objects do not emit records or conclusions, including escaped UTF-16',()=>{
  for(const subject of subjects){
    const block=blockFor(subject);
    const {items,...head}=block;
    const open='{"blocks":['+JSON.stringify(head).slice(0,-1)+',"items":[';
    let raw=open;
    for(let i=0;i<items.length;i++){
      const row=(i?',':'')+JSON.stringify(items[i]).replace(/[^\x00-\x7f]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
      for(let end=1;end<=row.length;end++){
        const partial=resolvePage(parsePartialJson(raw+row.slice(0,end)),null,true)?.spec?.blocks[0];
        const n=i+(end===row.length?1:0);
        assert.equal(partial?.items?.length??0,n,subject+' row '+i+' byte '+end);
        const plan=partial&&planReading(partial,{},true);
        if(!n)continue;
        assert.equal(plan?.summary,'',subject+' row '+i);
        assert.deepEqual(plan.selected,[]);
      }
      raw+=row;
    }
    const committed=resolvePage(JSON.parse(raw+']}]}'));
    assert.deepEqual(committed.warnings,[]);
    assert.deepEqual(committed.spec.blocks[0],block);
  }
});

test('bad or partial source input does not turn into a plausible, truncated picture',()=>{
  const b=blockFor('passage');
  const bad=[
    {...b,items:[...b.items,...b.items,...b.items,...b.items,...b.items]},
    {...b,items:[{text:'甲'.repeat(161)},{text:'乙'}]},
    {...b,items:[{text:''},{text:'乙'}]},
    {...b,form:'overprint'}, {...b,lens:'rain'}, {...b,subject:'constructor'},
    {...b,motif:'<script>'},{...b,requirements:['test']},{...b,items:[{text:'甲',value:2},{text:'乙'}]}
  ];
  for(const x of bad){
    assert.deepEqual(fitBlock(x),x);
    assert.ok(validateSpec(pageFor(x)).length,JSON.stringify(x).slice(0,60));
    assert.throws(()=>resolvePage(pageFor(x)));
  }
  const script=raw('passage','<img src=x onerror=alert(1)>。','小猫 & 小狗。');
  const html=REGISTRY.get('reading').render({...script,lens:'source'},{live:false});
  assert.ok(!html.includes('<img'));assert.match(html,/&lt;img/);assert.match(html,/&amp;/);
  for(const q of ['这首歌很好听。旋律很美。怎么改善节奏？','我想练跑步。我喜欢体育。如何训练节奏？',
    '咖啡馆换了招牌。那周客流增加了，附近也新开了一条步行街。能断定是新招牌带来了更多顾客吗？',
    '需要写一份简单的周会发言，请润色。','甲馆很安静。乙馆很明亮。比较一下哪家好？']){
    assert.equal(understand({question:q}).reading,undefined,q);
  }
  assert.equal(understand({question:'这段话的节奏有什么变化？'}).action,'text');
});

test('the host keeps provider prose immutable and a provisional reading out of history',()=>{
  const context={question:materialPrompt('schedule')},original={blocks:[{id:'a',type:'text',text:'馆内人数还需要核实。'}]};
  const seed=questionPreview(context);
  assert.equal(seed.type,'reading');
  assert.deepEqual(keepQuestionPreview(seed,original).blocks,[seed,...original.blocks]);
  const plan=planAnswer(original,context);
  assert.deepEqual(plan.spec.blocks,[seed,...original.blocks]);
  assert.equal(original.blocks.length,1);
  assert.equal(plan.decision.source,'question');
  const typed=pageFor(seed);
  assert.equal(planAnswer(typed,{question:''}).decision.intent,'schedule');
  assert.equal(planAnswer(typed,{question:'只用文字回答'}).spec.blocks[0].type,'text');
  assert.equal(questionPreview({question:context.question+'只用文字回答。'}),undefined);
  assert.equal(questionPreview({...context,blockId:'target'}),undefined);
  assert.equal(planAnswer(original,{question:'分析这段话的节奏。'}).decision?.reading,undefined);
  assert.equal(understand({question:'分析这段话的节奏。',answer:'今天天晴了。她出门了。'}).reading,undefined);
  const mixed={blocks:[{type:'text',text:'回答。'},{type:'callout',text:'提示。'}]};
  assert.equal(planAnswer(mixed,context).spec.blocks.length,3);
});

test('older hosts keep their prompt, only a literal source projection asks the model to avoid duplicate diagrams',()=>{
  const query={question:materialPrompt('passage'),history:[],search:true,style:'auto',structures:'links-v1',planning:'metrics-v1'};
  const normal=requestMessages(query),other=requestMessages({...query,reading:'not-supported'});
  assert.deepEqual(normal,other);
  const extra=requestMessages({...query,reading:'source-v1'});
  assert.match(extra[0].content,/按用户提供的原文绘制/);
  assert.deepEqual(extra.slice(1),normal.slice(1));
});

test('automatic form follows the information density and task without trampling a manual view',()=>{
  const one=blockFor('options');
  const many={...one,requirements:['投影','白板']};
  assert.equal(planReading(one).form,'doors');
  assert.equal(planReading(many).form,'matrix');
  assert.equal(planReading(one,{lens:'gaps'}).form,'matrix');
  const forced=planReading(many,{form:'doors'});
  assert.equal(forced.form,'doors');
  assert.equal(forced.recommendation.form,'matrix');
  assert.deepEqual(forced.selected,planReading(many).selected);
  assert.equal(planReading(raw('passage','小雨。','潮水一次次漫过石头。')).form,'fans');
  assert.equal(planReading(raw('passage','湖水。','小舟。')).form,'stamps');
  assert.equal(planReading(raw('passage','小雨。','一'.repeat(40))).form,'stamps');
  assert.equal(planReading(blockFor('passage'),{},true).recommendation,undefined);
  const familiar=blockFor('schedule');
  assert.equal(planReading(familiar,{lens:'rain'}).form,'proof');
  assert.equal(planReading(familiar,{lens:'rain',form:'timetable'}),undefined);
  assert.equal(planReading(raw('directions','甲在乙东侧','丙在丁北侧','戊在己西边','庚在辛南侧')).form,'signs');
  assert.equal(planReading(blockFor('revisions')).form,'calendar');
  assert.equal(planReading(materialBlock({subject:'revisions',...samplesBySubject.revisions})).form,'redline');
});

test('a reader can check the exact original without inferring indirect overlaps or missing links',()=>{
  const source=raw('schedule','A 8:00–9:00','B 8:40–10:10','C 10:00–11:00','D 11:00–11:45');
  const p=planReading(source);
  assert.deepEqual([0,1,2,3].map(i=>readingEvidence(p,i).related),[[1],[0,2],[1],[]]);
  assert.equal(readingEvidence(p,1).line,source.items[1].text);
  assert.equal(readingEvidence(p,-1),undefined);
  assert.equal(readingEvidence(planReading(source,{},true),0),undefined);
  assert.equal(readingEvidence(planReading(source,{lens:'source'}),0),undefined);
  for(const subject of subjects){
    for(const lens of read(subject).lenses.filter(l=>l!=='source')){
      const plan=read(subject,{lens});
      for(const i of plan.lines.keys()){
        const proof=readingEvidence(plan,i);
        if(lens==='around'&&!plan.selected.includes(i)){ assert.equal(proof,undefined);continue }
        assert.ok(proof.detail.length>0,subject+' '+lens);
        assert.equal(proof.line,plan.lines[i]);
        assert.ok(!proof.related.includes(i));
      }
    }
  }
});

test('every preset focus and composition survives a readable draft and a source-free public link',()=>{
  let count=0;
  for(const subject of subjects){
    for(const alt of [false,true]){
      const block=alt?materialBlock({subject,...samplesBySubject[subject],
        ...(subject==='passage'?{motif:'风',lens:'echo'}:{})}):blockFor(subject);
      const base=planReading(block);
      for(const lens of base.lenses){
        for(const form of planReading(block,{lens}).forms){
          for(const anchor of lens==='around'?base.directions.names:[undefined]){
            const p=planReading(block,{lens,form,anchor});
            const q=readingPrompt(p,readingForms),d=understand({question:q});
            const actual=d.reading;
            assert.equal(actual?.lens,p.lens,q+' '+d.reason);
            assert.equal(actual.form,p.form,q);
            assert.deepEqual(actual.lines,p.lines,q);
            assert.deepEqual(actual.requirements,p.requirements,q);
            assert.deepEqual(actual.selected,p.selected,q);
            assert.equal(actual.motif,p.motif,q);
            if(anchor)assert.equal(actual.directions.anchor,anchor,q);
            const hash=readingScene(p,alt);
            assert.match(hash,/^[a-z0-9-]{1,52}$/);
            const reopened=planReading(block,readingRoute(hash,base));
            assert.equal(reopened.lens,lens,hash);
            assert.equal(reopened.form,form,hash);
            assert.equal(reopened.directions?.anchor,p.directions?.anchor,hash);
            count++;
          }
        }
      }
    }
  }
  assert.ok(count>=80);
});

test('a projected user record and its slot outrank a partial or contradictory provider echo, not a later patch',()=>{
  const context={question:materialPrompt('passage')};
  const seed=questionPreview(context),caption={id:'m',type:'text',text:'原文如下。'};
  const echo={...seed,id:'p',items:seed.items.slice(0,1)};
  const kept=keepQuestionPreview(seed,{blocks:[caption,echo]});
  assert.deepEqual(kept.blocks,[caption,{...seed,id:'p'}]);
  const typed={blocks:[caption,{...echo,items:[...echo.items,{text:'模型添加的一句。'}]}]};
  const save=JSON.stringify(typed);
  const projected=planAnswer(typed,context);
  assert.deepEqual(projected.spec.blocks,kept.blocks);
  assert.equal(projected.index,1);
  assert.equal(projected.decision.source,'question');
  assert.match(projected.notice,/原文/);
  assert.equal(planAnswer(kept,context).notice,undefined);
  assert.deepEqual(planAnswer(typed,context,true).spec,typed);
  assert.deepEqual(planAnswer(typed,{...context,blockId:'p'}).spec,typed);
  assert.equal(JSON.stringify(typed),save);
  const prose={blocks:[caption]};
  assert.deepEqual(planAnswer(prose,context,true).spec,prose);
  assert.deepEqual(planAnswer(prose,{...context,blockId:'m'}).spec,prose);
});

test('task wording and conditions must agree with the material',()=>{
  const plain='小组会 10:00-11:00 在大厅。\n导览 10:30-12:00 在大厅。';
  assert.equal(understand({question:plain+'\n雨天还会有场地冲突吗？'}).reading,undefined);
  const dry=readingFromQuestion(plain+'\n有哪些时段重叠？').block;
  assert.equal(planReadingFollowUp(dry,'下雨后会有场地冲突吗？').action,'clarify');
  assert.equal(understand({question:prompt('schedule','哪些活动同时共用场地？')}).reading.lens,'originalVenue');
  assert.equal(understand({question:prompt('schedule','雨天会有场地冲突吗？')}).reading.lens,'venue');
  assert.equal(understand({question:'请整理日程：\n'+materials.schedule.text+'\n下雨后哪些活动要改？'}).reading.lens,'rain');
  assert.deepEqual(understand({question:'空地在楼梯西侧。草坪在空地北面。站在空地看四周。'}).selected,[0,1]);
  assert.equal(understand({question:'甲：有车辆。乙：可能有车辆。必须有车辆，哪些还需要确认？'}).reading.lens,'gaps');
  assert.equal(checkOptions(['东：如果事先预约，可以借用。','西：只要登记，有电源。'],['电源'])[1].state,'unknown');
  for(const quote of ['我们若干年前讨论过。','我觉得应当开放。','当然可以。','我们当场同意了。'])
    assert.equal(readSpeech('发言人：'+quote).condition,undefined,quote);
  assert.equal(readSpeech('一方：若登记通过，就借给你。').condition,'若登记通过');
  assert.equal(planReading(blockFor('passage'),{lens:'rhythm',motif:'干旱'}),undefined);
});

test('a question can move emphasis to every tied long sentence without altering the word or the drawing rule',()=>{
  const text='窗边有灯。雨歇。树间有灯。';
  const long=understand({question:text+'哪一句最长？'});
  assert.deepEqual(long.selected,[0,2]);
  const p=long.reading;
  assert.equal(p.emphasis,'longest');
  assert.equal(p.lens,'rhythm');
  assert.match(p.summary,/第 1、3 句最长/);
  const shorter=planReadingFollowUp(long.block,'哪句字数最少？').spec.blocks[0];
  assert.deepEqual(planReading(shorter).selected,[1]);
  assert.equal(planReading(shorter).form,p.form);
  assert.deepEqual(planReading(shorter).lines,p.lines);
  assert.equal(understand({question:readingPrompt(p,readingForms)}).reading.emphasis,'longest');
  assert.equal(readingRoute(readingScene(p,false),p).emphasis,'longest');
  assert.equal(planReading(blockFor('options'),{emphasis:'longest'}),undefined);
  const flat=understand({question:'日出。风来。哪句最长？'}).reading;
  assert.deepEqual(flat.selected,[0,1]);
  assert.equal(flat.summary,'每句都是 2 字。');
});

test('each art decision keeps the question, observed rows, key and recommendation separate',()=>{
  for(const subject of subjects){
    const block=blockFor(subject);
    assert.equal(explainReading(planReading(block,{},true)),undefined);
    for(const lens of planReading(block).lenses){
      const p=planReading(block,{lens});
      const recommendation=explainReading(p);
      assert.ok(recommendation.material);
      for(const form of p.forms){
        const plan=planReading(block,{lens,form});
        const details=explainReading(plan);
        assert.equal(details.material,recommendation.material);
        assert.equal(details.question,recommendation.question);
        assert.equal(details.guide,plan.guide);
        assert.equal(details.form,form);
        assert.equal(details.recommendation.form,p.form);
      }
    }
  }
  const example={...raw('passage','一盏灯。','灯，灯，灯。','𠮷灯。'),motif:'灯',lens:'echo'};
  for(const form of ['panels','scroll']){
    const html=REGISTRY.get('reading').render({...example,form},{live:false});
    assert.equal((html.match(/data-occurrence/g)??[]).length,5);
    assert.equal((html.match(/<mark>灯<\/mark>/g)??[]).length,5);
  }
});

test('inventing a proposal requires a drawing request, is never parsed as existing evidence, and survives local edits',()=>{
  for(const [id,{text:question}] of Object.entries(creativePrompts)){
    const subject=id.slice(5);
    assert.equal(readingDraft(question),subject);
    assert.equal(readingFromQuestion(question),undefined);
    assert.equal(questionPreview({question}),undefined);
    assert.equal(understand({question}).action,'text');
    const reply=pageFor(blockFor(subject));
    const drawn=planAnswer(reply,{question});
    assert.equal(drawn.decision.source,'answer');
    assert.equal(drawn.spec.blocks[0].origin,'draft');
    assert.equal(reply.blocks[0].origin,undefined);
    const local=planReadingFollowUp(drawn.spec.blocks[0],materials[subject].example);
    assert.equal(local.spec.blocks[0].origin,'draft');
    const messages=requestMessages({question,style:'auto',history:[],reading:subject+'-v1'});
    assert.ok(messages[0].content.includes('"subject":"'+subject+'"'));
    assert.ok(messages[0].content.includes('"origin":"draft"'));
  }
  for(const q of [...Object.values(materials).map(s=>s.text+'\n'+s.task),'写一段春天的小故事。',
    '请联网查询明天的日程，画出时间重叠。','仅用文字，拟一份日程，不用画图。','把下面一段短文用分镜重写。',
    '请按以下日程安排，画出场次的重叠。','请以「回家」为题写一段短文，仅用文字标出灯出现的位置。'])
    assert.equal(readingDraft(q),undefined,q);
  assert.equal(planReading({...blockFor('passage'),origin:'system'}),undefined);
});

test('48 labelled situations include deliberate refusals and an ordinary numerical question',async()=>{
  const {cases}=await import('./fixtures/reading-prompts.mjs');
  assert.equal(cases.length,48);
  for(const {question,subject,lens,selected,detail} of cases){
    const d=understand({question});
    if(lens){
      assert.equal(d.reading?.subject,subject,question);
      assert.equal(d.reading.lens,lens,question);
      assert.deepEqual(d.reading.selected,selected,question);
      if(detail)assert.ok(d.reading.summary.includes(detail),question);
    }else if(question==='今天 26 人。明天 29 人。看一下增长节奏。'){
      assert.equal(d.reading,undefined);
      assert.equal(d.block.unit,'人');
      assert.deepEqual(d.block.items.map(x=>x.value),[26,29]);
    }else assert.notEqual(d.action,'render',question);
  }
});

test('story panels have a literal cue or fall back to paper, and the ridge follows actual letter counts',()=>{
  const b={...raw('passage','灯，一盏盏亮了。','巷子很窄。','脚步声在墙与墙之间来回。','巷口那盏灯还亮着。','这是想象。'),motif:'灯',lens:'echo',form:'panels'};
  const p=planReading(b);
  assert.deepEqual(p.scenes.map(s=>s.kind),['window','lane','steps','house','paper']);
  for(const [i,s] of p.scenes.entries())if(s.word)assert.ok(p.lines[i].includes(s.word));
  assert.match(readingEvidence(p,1).detail,/巷子/);
  const panels=REGISTRY.get('reading').render(b,{live:false});
  assert.equal((panels.match(/data-word-mark=/g)??[]).length,2);
  const strip=REGISTRY.get('reading').render({...b,form:'scroll'},{live:false});
  assert.equal((strip.match(/data-word-mark=/g)??[]).length,2);
  const levels=[...strip.matchAll(/data-peak="([\d.]+)" data-letters="(\d+)"/g)];
  assert.equal(levels.length,p.lines.length);
  const factor=72/Math.max(...p.counts);
  for(const [i,[,y,n]] of levels.entries()){
    assert.equal(Number(n),p.counts[i]);
    assert.ok(Math.abs(88-Number(y)-p.counts[i]*factor)<.006);
  }
});

test('only an explicit number of newly requested sentences or events can reserve space',async()=>{
  const {plannedRows}=await import('../dist/chat/reading-preview.js');
  for(const [key,c] of [['passage',4],['schedule',3]]){
    assert.deepEqual(plannedRows(creativePrompts['read-'+key].text),{subject:key,count:c});
    assert.equal(plannedRows(materialPrompt(key)),undefined);
  }
  for(const q of ['写一段短文，第一句和最后一句含有「树」，绘制分镜。','写一段至少三句的短文，画出分镜。','写一段三到四句的短文，配上分镜。','设计一份十二场活动的日程，画出重叠。'])
    assert.equal(plannedRows(q),undefined,q);
});

test('attributed paragraphs stay together through punctuation, quotation and local edits',()=>{
  const original=['居民说：“窗外太暗。我们想添两盏。”','馆长：我想先问问。只有人值班，才开门。','店主：他是个当家人。'];
  const p=understand({question:original.join('\n')+'\n谁的话带有条件？'});
  assert.deepEqual(p.reading.lines,original);
  assert.deepEqual(p.reading.speeches.map(s=>s.speaker),['居民','馆长','店主']);
  assert.deepEqual(p.selected,[1]);
  assert.equal(p.reading.speeches[1].condition,'只有人值班');
  const edit=planReadingFollowUp(p.block,'把第一条改成「我愿意值班。」');
  assert.equal(edit.action,'apply');
  assert.equal(planReading(edit.spec.blocks[0]).speeches[0].speaker,'居民');
  const explicit=planReadingFollowUp(p.block,'把第一条改成「小陈：我周五可以来。」');
  assert.equal(planReading(explicit.spec.blocks[0]).speeches[0].speaker,'小陈');
  const q='甲：“她说「乙：我愿意。」我也愿意。”乙：我在10:20到门口。丙：按时开门。各方原话分别是什么？';
  const nested=understand({question:q}).reading;
  assert.deepEqual(nested.speeches.map(s=>s.speaker),['甲','乙','丙']);
  assert.equal(nested.lines[0],'甲：“她说「乙：我愿意。」我也愿意。”');
  assert.equal(readSpeech('我会在10:10出发。'),undefined);
  for(const s of ['他们家只有两盏灯。','他是个当家人。','我只要一杯水。','房子只有一层，我担心不够。'])
    assert.equal(readSpeech('发言人：'+s).condition,undefined,s);
  for(const s of ['只要天气好，大家都去。','只有申请完毕才可以入场。','当灯亮起时，请开门。'])
    assert.ok(readSpeech('甲：'+s).condition,s);
});

test('paired readings keep source rows fixed and separate changing the task from changing the encoding',()=>{
  for(const subject of Object.keys(materials)){
    const block=blockFor(subject),snapshot=structuredClone(block);
    for(const lens of planReading(block).lenses){
      const first=planReading(block,{lens});
      for(const form of first.forms){
        const p=planReading(block,{lens,form});
        const byForm=alternateReading(block,'form',{lens,form});
        const byTask=alternateReading(block,'lens',{lens,form});
        if(lens==='source'){assert.equal(byForm,undefined);assert.equal(byTask,undefined);continue}
        assert.equal(byForm.lens,p.lens);
        assert.equal(byForm.question,p.question);
        assert.deepEqual(byForm.selected,p.selected);
        assert.deepEqual(byForm.lines,p.lines);
        assert.notEqual(byForm.form,p.form);
        assert.notEqual(byTask.lens,p.lens);
        assert.notEqual(byTask.lens,'source');
        assert.deepEqual(byTask.lines,p.lines);
      }
    }
    assert.deepEqual(block,snapshot);
  }
  const original={...blockFor('passage'),origin:'draft',form:'panels'};
  const rhythm=alternateReading(original,'lens');
  assert.equal(rhythm.origin,'draft');
  assert.equal(rhythm.lens,'rhythm');
  assert.equal(rhythm.form,'fans');
  const noRepeat=raw('passage','春天。','好日子。');
  assert.equal(alternateReading(noRepeat,'lens'),undefined);
  assert.equal(alternateReading({...noRepeat,items:[{text:'风'.repeat(33)},{text:'雨。'}]},'form'),undefined);
  assert.equal(alternateReading(blockFor('schedule'),'lens',{lens:'venue'}).lens,'originalVenue');
});
