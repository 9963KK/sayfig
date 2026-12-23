import {prefersText} from './display-goal.js';
import {sourceFacts,sourceIntent,sourceQuestion} from './reading-sources.js';
import {groupFilter,groupLimit} from './groups.js';
import {groupQuestion,groupIntent,readGroups} from './reading-groups.js';
import {rateQuestion,rateEdit,rateGap,rateProblem} from './reading-rates.js';
import {rateIntent,rateScope} from './rate-query.js';
import {readingView} from './reading-composition.js';
import {revisionChain} from './reading-revision.js';
import {scheduleIntent, wetQuery, changeFocus, requestedScope, evidenceGap, type ReadingGap} from './reading-goal.js';
import { compareLists, listFocus, listQuestion, readList } from './reading-lists.js';
import { directionsOf, directionLines, anchorOf } from './reading-direction.js';
import { optionLines, readAlternative, requirementsOf } from './reading-options.js';
import { planReading, readEvent, readSpeech, hasTimeRanges, hasSpeakerLabel, validMotif, isGlyph, readingLimit, lineLimit,
  readingForms, type ReadingBlock, type ReadingForm, type ReadingPlan, type ReadingSubject, type ReadingLens, type ReadingView } from './reading.js';

export type MaterialInput={subject:ReadingSubject; text:string;requirements?:string[]; origin?:'draft'} & ReadingView;
const sentence=/[^。！？!?\n]+[。！？!?]*[”」』’]*/gu;
const line=/[^。；;\n]+[。；;]*[”」』’]*/gu;
const strip=(t:string)=>t.trim().replace(/^[•*]\s+|^[-+]\s+|^\d{1,2}[.、]\s*/u,'').trim();
const ticks=(s:string)=>(s.match(/\d{1,2}[:：]\d{2}/gu)??[]).length;
const quoted=(s:string)=>s.match(/[「“『"]([^「」“”『”』"\n]{1,12})[」”』"]/u)?.[1];

function intent(q:string,subject?:ReadingSubject):ReadingLens|undefined {
  if(/(?:看|读|核对|展示)(?:这段短文|这份日程|这组发言|这些选项|这组方位|这组公告)?原文|查看原句|看原句|^原文$/u.test(q))return 'source';
  // An adjustment within a timetable is not a separate revision history.
  if(subject==='schedule')return scheduleIntent(q,true);
  if(/哪(?:一)?条.{0,9}更正|哪(?:一)?条(?:通知|公告).{0,6}改(?:了|动)|哪份公告|查看修订|看更正过程|逐条核对|修改了几次|更正了几次|版本变化|对照公告|更正记录/u.test(q))return 'history';
  if(/(?:更正|改期|调整|变更|修订|勘误|改动)后|(?:应该|以|现在|目前).{0,6}(?:哪|几点|几号|周几).{0,7}(?:为准|安排)|改到什么时候|最终.{0,8}(?:哪天|哪一天|时间|几号|几点|周几)|哪(?:一)?天.{0,5}最终的.{0,8}(?:日|时间)/u.test(q))return 'current';
  if(/方位|相对位置|参照点|哪个方向|在哪一侧|四周|以.{1,20}为(?:中心|参照|基准|原点)/u.test(q)||subject==='directions'&&anchorOf(q))
    return anchorOf(q)||/参照点|四周/.test(q)?'around':'bearings';
  if(/明确有缺项|不具备|不满足|不符合|明确缺少|缺了|哪些.{0,8}没有(?:以下|相应|这些|指定)?(?:条件|设备|功能)/u.test(q)&&
    (subject==='options'||requirementsOf(q)))return 'absent';
  if(/待确认项|哪些条件.{0,8}(?:还需|需要|没写|未知|确认)|哪些.{0,12}(?:要核实|待确认|没写明|信息不全|还需(?:要)?确认|需要确认|要确认|尚未确认|还未确定|尚未确定|不确定|未说明|未确认|没确认|没写清楚|没写清|没提到|要补问|待核实|不明确)/u.test(q)&&
    (subject==='options'||requirementsOf(q)))return 'gaps';
  if(subject==='options'&&/满足|硬性条件|可以确定|筛选|哪些符合|谁符合/.test(q)||requirementsOf(q))return 'eligible';
  if(!subject){
    const task=scheduleIntent(q);
    if(task)return task;
  }
  // Don't interpret general questions about a theme or pacing as a count.
  const interpretation=/为什么|原因|含义|意思|用意|寓意|象征|意象|隐喻|作用|情绪|情节|主题|叙事|首尾呼应|写作手法/u.test(q);
  if(!interpretation&&(subject==='passage'&&/^(?:看|换成|看看|按)?(?:节奏|停顿)[。！?？]?$/u.test(q)||
     /(?:句子?|行文|文字|这段话|这段文字|短文|段落).{0,4}(?:节奏|停顿)|句长|长短句|最[长短]的.{0,3}句|哪(?:一|些|几)?句.{0,3}字(?:数)?最[多少]|哪(?:一|些|几)?句.{0,5}[长短]|句子.{0,6}(?:字数|长短)/.test(q)))return 'rhythm';
  if(/词语复现|在哪几句|在哪些句|出现在哪|出现了?几次|追踪[「“"『]/.test(q)||
     !interpretation&&/(?:重复|反复)出现/u.test(q)&&/词|字|句|[「“"『]/u.test(q))return 'echo';
  if(/谁.{0,12}(?:前提|条件)|什么(?:前提|条件)|哪些(?:前提|条件)|(?:试行|实施|附带|生效)条件|哪些话.{0,6}条件|哪些发言.{0,6}(?:条件|前提)|标出.{0,6}(?:条件|前提)/.test(q)||
    subject==='voices'&&/前提|条件/.test(q))return 'conditions';
  if(/各方|每个(?:人|发言人).{0,4}说了什么|各自的原话|看原话|原话分别|[三两双几]方|谁.{0,6}(?:说|支持|反对|担心)|(?:观点|立场|发言|意见|看法|各自).{0,8}(?:不同|一样|对比|分别|分歧)|会议纪要|议事记录|发言人|(?:对比|比较|整理|看看|梳理).{0,10}(?:立场|原话|看法|发言|观点|意见)/.test(q))return 'voices';
}
function lengthFocus(q:string){
  const longer=/最长|字数最多|字最多/.test(q),shorter=/最短|字数最少|字最少/.test(q);
  return longer===shorter?undefined:longer?'longest':'shortest';
}
const subjectsByLens:Partial<Record<ReadingLens,ReadingSubject>>={
  agreement:'sources',withdrawn:'sources',outlier:'sources',
  countRate:'rates',count:'rates',rate:'rates',base:'rates',
  wetOverlap:'schedule',originalVenue:'schedule',current:'revisions',history:'revisions',bearings:'directions',around:'directions',eligible:'options',absent:'options',gaps:'options',venue:'schedule',rain:'schedule',overlap:'schedule',echo:'passage',rhythm:'passage',voices:'voices',conditions:'voices'
};
const formNames=Object.entries(readingForms) as [ReadingForm,string][];
export function requestedForm(q:string):ReadingForm|undefined {
  if(q.includes('剪纸拱廊'))return 'arcade';
  return formNames.find(([key,label])=>key!=='transcript'&&q.includes(label))?.[0];
}

export function motifOf(q:string,lines:string[]):string|undefined {
  const named=literalIn(q);
  if(named&&!/^(?:哪个词|这个词|原词|那个词|它|该词|词语|意象|哪个字|这个字|哪一个词)$/u.test(named)){
    if(validMotif(named)&&lines.some(s=>s.includes(named)))return named;
    return;
  }
  if(/[「“『"]/u.test(q))return;
  return inferredMotif(lines);
}
function literalIn(q:string){
  return quoted(q)??q.match(/(?:^|[？?。！，\s])(?:找出|追踪|看看|找找|再看|请找出|请标出|标出)?([\p{L}\p{N}]{1,12}?)(?:出现了?几次|在哪些句|在哪几句|分别在哪|出现在哪)/u)?.[1];
}
function inferredMotif(lines:string[]){
  // Only infer a single literal repeat. Never conflate synonyms or infer an emotion.
  const once=new Set<string>(),repeated=new Set<string>();
  for(const l of lines){
    for(const ch of new Set(l)){
      if(!isGlyph(ch)||/[的了过着和或不也是到在就都把才上下中一二三个位这那每可仍只又还时很有来去之与从他她它你我们]/u.test(ch))continue;
      if(once.has(ch))repeated.add(ch);
      once.add(ch);
    }
  }
  return repeated.size===1?[...repeated][0]:undefined;
}

// Quotation marks can enclose several sentences or another quoted speaker.
// For a labelled line, keep the entire turn until a new label or line break.
function speechLines(source:string){
  const result:string[]=[];
  const endQuote:Record<string,string>={'“':'”','「':'」','『':'』','‘':'’','"':'"'};
  for(const row of source.split('\n').map(strip).filter(Boolean)){
    if(!hasSpeakerLabel(row)){
      for(const sentence of row.match(line)??[]){
        const parts=sentence.split(/[，,]\s*/u);
        if(parts.length>1&&parts.every(part=>readSpeech(part)))result.push(...parts.map(strip));
        else result.push(strip(sentence));
      }
      continue;
    }
    const nesting:string[]=[];
    let start=0;
    for(let i=0;i<row.length;i++){
      const ch=row[i];
      if(ch===nesting.at(-1))nesting.pop();
      else if(endQuote[ch])nesting.push(endQuote[ch]);
      if(nesting.length||!/[。！？!?；;，,」』”"]/u.test(ch))continue;
      if(hasSpeakerLabel(row.slice(i+1).trimStart())){
        result.push(row.slice(start,i+(/[，,]/u.test(ch)?0:1)).trim());
        start=i+1;
      }
    }
    result.push(row.slice(start).trim());
  }
  return result;
}

export function materialBlock({text,subject,lens,form,motif,anchor,requirements,emphasis,change,origin,rank,...filters}:MaterialInput):ReadingBlock|undefined{
  if(typeof text!=='string'||text.length>6000||!text.trim()||/~~~|\x60\x60\x60/.test(text))return;
  const s=text.trim().replace(/\r\n?/g,'\n');
  let lines=(s.match(subject==='passage'?sentence:line)??[]).map(t=>subject==='passage'?t.trim():strip(t)).filter(Boolean);
  if(subject==='schedule')lines=lines.flatMap(row=>{
    if(ticks(row)<4)return [row];
    const pieces:string[]=[];
    for(const fragment of row.split(/([，,])/u)){
      if(ticks(fragment)===2)pieces.push(fragment.trim());
      else if(pieces.length)pieces[pieces.length-1]+=fragment;
      else return [row];
    }
    return pieces.map(s=>s.replace(/[，,]$/u,'').trim());
  });
  if(subject==='voices')lines=speechLines(s);
  if(subject==='options')lines=optionLines(lines);
  if(subject==='directions')lines=directionLines(lines);
  if(lines.length<2||lines.length>readingLimit||lines.some(t=>t.length>lineLimit))return;
  const items=lines.map(text=>({text}));
  const block:ReadingBlock={type:'reading',subject,items,...(change!==undefined?{change}:{}),...(origin?{origin}:{}),...(emphasis?{emphasis}:{}),...(anchor?{anchor}:{}),...(requirements?{requirements}:{}),...(lens?{lens}:{}),...(form?{form}:{}),...(motif?{motif}:{})};
  if(rank!==undefined)block.rank=rank;
  if(subject==='groups')block.expectedGroups=lines.length;
  Object.assign(block,groupFilter(filters));
  return planReading(block)?block:undefined;
}

function leadIn(s:string,kind:ReadingSubject){
  if(kind==='passage')return s.replace(/^(?:(?:以下|这段|下面|这是一段|以下是|下面是)?(?:文字|短文|散文|片段|原文|句子|材料|段落|正文)(?:如下)?|《[^》\n]{1,24}》)\s*[：:]\s*/u,'')
    .replace(/^[「“『"]([\s\S]+)[」”』"]$/u,'$1');
  if(kind==='revisions')return s.replace(/^(?:公告|材料|通知|原文|记录)(?:如下)?\s*[：:]\s*/u,'');
  if(kind==='directions')return s.replace(/^(?:方位|地标|位置|方位关系|材料|地点)(?:如下)?\s*[:：]\s*/u,'');
  if(kind==='options')return s.replace(/^(?:场地|候选|备选|选项|候选场地|备选场地|材料|方案)(?:如下)?\s*[:：]\s*/u,'');
  const prefix=kind==='schedule'?/^(?:.{0,28}(?:日程表?|活动安排|议程|时间表|安排如下|日程如下|时刻表)|安排|资料|原文)\s*[：:。\n]\s*/u:
    /^(?:.{0,24}(?:会议记录|议事记录|会议纪要|各方发言)|发言|资料|原文)\s*[：:。\n]\s*/u;
  return s.replace(prefix,m=>ticks(m)||/[。；\n]/.test(m.slice(0,-2))?m:'');
}
const ask=(s:string)=>!ticks(s)&&!!s&&s.length<=135&&
  (/[?？]$|^(?:请|试试|能否|帮我|看|找|追踪|保留原词|哪些?|有[何没]|画|标出|对比|分析|比较|梳理|展示|读一读|判断|按|用|以|从|站在|围绕|说说|更正|最终|现在|逐条|(?:这|那)段|谁|如果下雨|若下雨|如果有雨|下雨|雨天|日程|只看|为什么|为何)/u.test(s)||!!requestedForm(s)||!!requirementsOf(s));
function separate(question:string){
  const text=question.replace(/\r\n?/g,'\n').trim();
  const isSchedule=hasTimeRanges(text);
  const rows=(text.match(sentence)??[]).flatMap(s=>isSchedule?s.split(/(?<=[；;])/u):[s]).map(s=>s.trim()).filter(Boolean);
  const last=rows.at(-1)??'',first=rows[0]??'';
  const prefix=text.match(/^([^：:\n。！？；;]{2,75})[：:]\s*([\s\S]+)$/u);
  // A heading can itself look like a short request. A separate, explicit
  // question at the end takes priority over such a heading.
  const task=(s:string)=>ask(s)&&(intent(s)||isSchedule&&!/^(?:日程表?|安排|会议排期)[：:]?$/u.test(s));
  if(prefix&&rows.length>2&&task(last))
    return {query:last,raw:text.slice(0,text.lastIndexOf(last)).trim()};
  if(prefix&&ask(prefix[1])&&intent(prefix[1])&&!/\d$/.test(prefix[1])&&!/^日程(?:表)?$/u.test(prefix[1]))
    return {query:prefix[1],raw:prefix[2]};
  // Never peel off an actual adjustment (e.g. “，雨天取消”) as if it
  // were a question. A comma can also introduce a question on the same line.
  if(ticks(last)>=2&&!readEvent(strip(last))){
    const split=last.match(/[，,]\s*([^，,。]+[。？?]?)$/u);
    if(split&&task(split[1])&&(!/^雨天/.test(split[1])||/[？?]|哪|谁/.test(split[1])))
      return {query:split[1],raw:text.slice(0,text.lastIndexOf(last)+split.index!).trim()};
  }
  if(rows.length>2&&/^(?:依据|根据|原文|证据|请(?:同时|一并)?说明依据)/u.test(last)&&ask(rows.at(-2)!)&&intent(rows.at(-2)!)){
    const pos=text.lastIndexOf(rows.at(-2)!,text.lastIndexOf(last)-1);
    return {query:text.slice(pos),raw:text.slice(0,pos).trim()};
  }
  if(task(last))return {query:last,raw:text.slice(0,text.lastIndexOf(last)).trim()};
  if(task(first))return {query:first,raw:text.slice(first.length).trim()};
  return {query:'',raw:text};
}

/** Opt in to a new, clearly labelled draft only when asked both to invent
 * material and to draw it. A request to analyse a supplied passage, look up
 * a real schedule, or write plain prose must not activate this mode. */
export function readingDraft(question:string):'passage'|'schedule'|undefined{
  const q=question.trim();
  if(!q||q.length>320||/[\n\r]|[{}]|~~~|\x60\x60\x60|翻译|续写|改写|重写|润色|不要|不用|无需|只[用要需]|纯文字|仅用|别画|不必|搜索|联网|查询|核实|查一下|最新|真实|实际|官网|今天|已有|基于原文|如下|以下|上面|上文|附件|资料|这份|这段|上述|下面|整理|分析原文|根据|给出的|刚才|之前|原计划|原公告|不想/.test(q)||ticks(q)>=2)return;
  if(/(?:写|创作|编写|拟|生成|设计|编一)[^。！？?]{0,25}(?:短文|小故事|故事|微小说|小诗|散文|几句话|[两二三四五六七八九\d]句话)/u.test(q)&&
     /分镜|折扇|一字一印|长卷|句子?节奏|标出.+(?:在|出现)|画出.+(?:句|位置|意象|节奏)|逐句(?:画|配图|绘制)/.test(q))return 'passage';
  if(/(?:设计|拟(?:定)?|编一|安排|生成|写|规划|策划|制定|做一|排一)[^。！？?]{0,35}(?:日程|活动安排|时间表|场次|排期)/u.test(q)&&
     /重叠|同时进行|场地冲突|雨天方案|雨天安排|预案|并行|并排时段|套印|拱廊|画出|可视化|绘制/u.test(q))return 'schedule';
}

// Complete source rows can identify a material without establishing the
// reader's purpose. Offer only questions we can check against these rows.
// Never treat arbitrary prose as an invitation to count words or draw a scene.
function pendingGoal(text:string):ReadingGap|undefined{
  if(text.length>2400||!/[。；;\n]/.test(text))return;
  const rows=(text.match(line)??[]).map(strip).filter(Boolean);
  if(rows.length<2||rows.length>readingLimit||rows.some(t=>t.length>lineLimit))return;
  const ask=(subject:ReadingSubject,name:string,prompts:string[]):ReadingGap=>
    ({action:'clarify',subject,reason:'已识别'+name+'，想核对什么？',prompts});
  // A performance question with two feature lists is not a membership query.
  if(rows.length===3){
    for(const i of [0,2]){
      const data=rows.filter((_,n)=>n!==i);
      if(data.every(t=>t.includes('、'))&&compareLists(data)){
        const gap=evidenceGap('lists',rows[i]);
        if(gap)return gap;
      }
    }
  }
  if(/[?？]/.test(text))return;
  if(rows.every(t=>t.includes('、'))&&compareLists(rows))
    return ask('lists','两份清单',['两份清单有哪些不同？','两份清单的交集是什么？']);
  if(/改为|更正|改到|改期|推迟/.test(text)&&revisionChain(rows))
    return ask('revisions','更正记录',['现在该按哪一天安排？','逐条核对更正记录。']);
  if(/[东西南北]/.test(text)){
    const directions=directionsOf(directionLines(rows));
    if(directions)return ask('directions','方位关系',['按方位展示每一对地点。','以'+directions.anchor+'为参照，标出方位。']);
  }
  if(!rows.every(t=>/[：:]/u.test(t)))return;
  if(/希望|担心|支持|反对|同意|认为|建议|我想|主张|提议|只有.{1,30}才/.test(text)&&rows.every(t=>readSpeech(t))){
    const prompts=['各方分别说了什么？'];
    if(rows.some(t=>readSpeech(t)?.condition))prompts.push('谁的话带有条件？');
    return ask('voices','多方发言',prompts);
  }
  if(/有|提供|具备|配备|待确认/.test(text)&&rows.every(t=>readAlternative(t))&&
     rows.every(t=>/^(?:.{1,16}(?:馆|场|厅|店|室|校区|方案|团队|场地|套餐)|(?:选项|方案).{1,5})[：:]/.test(t)))
    return {action:'clarify',subject:'options',reason:'想核对哪些必要条件？请写明必须具备的项目。'};
}

export type ReadingMatch = {block:ReadingBlock; source:'question'|'answer'};

// A text-only host can expose newline-terminated records too. Require
// explicit evidence of enumeration and reject extra prose wholesale.
// Until the last commit the number of columns is unknown, so use position
// rather than changing the angle assigned to an existing list.
export function groupReply(question:string,answer:string,live=false):ReadingBlock|undefined{
  if(!answer||answer.length>6000||question.length>180||/[:：\r\n]/u.test(question)||
    !/(?:组|清单|名单|端|平台|版本|交集|独有|共有|包含关系|子集|哪几队|哪些班)/u.test(question))return;
  const rows=answer.split(/\r?\n/u);
  if(live)rows.pop();
  const lines=rows.map(t=>t.trim()).filter(Boolean);
  if(lines.length<(live?1:3)||lines.length>groupLimit||!lines.some(s=>/[、，,]/u.test(s))||
     !lines.every(s=>/^[^：:]{1,16}[：:]/u.test(s))||
     /希望|认为|建议|表明|待确认|担心|我想|预计|应当|[0-9]\s*(?:人|次|元)/u.test(lines.join('\n')))return;
  const lists=readGroups(lines);
  if(typeof lists==='string')return;
  const task=groupIntent(question,lists,live);
  if(!task||'action' in task||task.lens==='source')return;
  const form=live?'weave':requestedForm(question);
  const block:ReadingBlock={type:'reading',subject:'groups',...task,...(!live?{expectedGroups:lines.length}:{}),
    ...(form?{form}:{}),items:lines.map(text=>({text}))};
  return planReading(block,{},live)?block:undefined;
}

/** Select only when the task and the complete source agree. The parser does
 * not select fragments from unsupported prose to make a more persuasive picture. */
export function readingFromQuestion(question:string,answer=''):ReadingMatch|undefined{
  const result=inspectReading(question,answer);
  if(result&&'block' in result)return result;
}
export function inspectReading(question:string,answer=''):ReadingMatch|ReadingGap|undefined{
  if(!question||question.length>12000||answer.length>12000||/~~~|\x60\x60\x60/.test(question+answer))return;
  if(prefersText(question)||readingDraft(question))return;
  const sources=sourceQuestion(question);
  if(sources){
    if('action' in sources)return sources;
    const {lines,lens,query}=sources;
    const form=lens==='source'?undefined:requestedForm(query);
    const block:ReadingBlock={type:'reading',subject:'sources',lens,
      ...(form==='register'||form==='clippings'?{form}:{}),items:lines.map(text=>({text}))};
    return planReading(block)?{block,source:'question'}:
      {action:'clarify',subject:'sources',reason:'当前写法过多，请改用剪报栏核对。'};
  }
  const rate=rateQuestion(question,answer);
  if(rate){
    if('action' in rate)return rate;
    const {lines,lens,query,source}=rate;
    const form=lens==='source'?undefined:requestedForm(query);
    const block:ReadingBlock={type:'reading',subject:'rates',lens,...(rate.rank?{rank:rate.rank}:{}),
      ...(form==='spread'||form==='stems'?{form}:{}),items:lines.map(text=>({text}))};
    return planReading(block)?{block,source}:undefined;
  }
  const multi=groupQuestion(question);
  if(multi){
    if('action' in multi)return multi;
    const {lines,query,target}=multi;
    const form=target.lens==='source'?undefined:requestedForm(query);
    const block:ReadingBlock={type:'reading',subject:'groups',...target,expectedGroups:lines.length,
      ...(form?{form}:{}),items:lines.map(text=>({text}))};
    return planReading(block)?{block,source:'question'}:
      {action:'clarify',subject:'groups',reason:form==='nest'?
        '嵌套色块只适合有完整包含关系、没有部分交叉的清单。可以用经纬织谱核对每一项。':'请核对要看的组别和原始清单。'};
  }
  const reply=groupReply(question,answer);
  if(reply)return {block:reply,source:'answer'};
  const pair=listQuestion(question);
  if(pair){
    const {lines,lens,query}=pair;
    const gap=evidenceGap('lists',query);
    if(gap)return gap;
    const form=lens==='source'?undefined:requestedForm(query);
    const block:ReadingBlock={type:'reading',subject:'lists',lens,items:lines.map(text=>({text})),...(form?{form}:{})};
    return planReading(block)?{block,source:'question'}:undefined;
  }
  const {raw,query:task}=separate(question);
  const query=requestedScope(task);
  const schedule=hasTimeRanges(raw);
  if(!task&&!schedule)return pendingGoal(raw);
  const lens=intent(query,schedule?'schedule':undefined);
  const subject=(lens&&subjectsByLens[lens])||(lens==='source'?
    (/短文原文/.test(query)?'passage':/发言原文/.test(query)?'voices':/日程原文/.test(query)?'schedule':
     /选项原文/.test(query)?'options':/方位原文/.test(query)?'directions':/公告原文/.test(query)?'revisions':undefined):undefined)||(schedule?'schedule':undefined);
  if(!subject||subject==='passage'&&(/增长率|柱状图|销售|销量|股价|趋势图|成交额|生产节奏|心率|播放量|客流|收入|销售额|心跳|音乐节奏|舞步|旋律节奏|运动节奏|学习节奏|游戏节奏|代码/.test(query)||
      /\d+\s*(?:元|%|％|万|次|人|小时|分钟|公里|件|kg|km)/u.test(raw)&&!/句|短文|段落|散文|原词|字数|文中|意象/.test(query)))return;
  // A question about a topic is not a passage. Require user-supplied text
  // for literary readings so a model's discussion won't become a quotation.
  const provider=!raw&&!!answer&&subject!=='passage'&&subject!=='revisions';
  const text=leadIn(provider?answer.trim():raw,subject);
  if(!text||subject==='schedule'&&!hasTimeRanges(text))return;
  if(subject==='passage'&&!/句|短文|散文|段落|行文|写作|叙事|意象/u.test(query)&&
    /歌曲|跑步|鼓点|节拍|一首歌|这首歌|旋律|工作节奏/.test(text))return;
  const gap=evidenceGap(subject,query);
  if(gap)return gap;
  const clarify=(reason:string):ReadingGap=>({action:'clarify',subject,reason});
  if(subject==='schedule'&&!lens){
    const records=materialBlock({subject,text,lens:'source'});
    if(!records)return;
    const prompts=['哪些活动时间重叠？'];
    const lenses=planReading(records)!.lenses;
    if(lenses.includes('venue'))prompts.push('哪些活动会同时使用同一场地？');
    if(lenses.includes('rain'))prompts.push('下雨后，哪些安排有变化？');
    return {...clarify(task?'还不能用这份日程判断你问的内容。':'已识别日程，想核对什么？'),...(!task?{prompts}:{})};
  }
  const motif=subject==='passage'?motifOf(query,text.match(sentence)??[]):undefined;
  if(lens==='echo'&&!motif)return;
  const requested=requestedForm(query);
  const requirements=subject==='options'?requirementsOf(query):undefined;
  const anchor=subject==='directions'?anchorOf(query):undefined;
  const emphasis=lens==='rhythm'?lengthFocus(query):undefined;
  const change=lens==='rain'?changeFocus(query):undefined;
  const block=materialBlock({subject,text,lens,motif,requirements,anchor,emphasis,change});
  if(!block){
    if(subject==='schedule'&&materialBlock({subject,text,lens:'source'}))
      return clarify(lens==='rain'||lens==='wetOverlap'?'请补充各场活动的雨天安排。':'请补充每场活动使用的场地。');
    return;
  }
  const plan=planReading(block)!;
  if(lens==='venue'&&wetQuery(query)&&!plan.rain)return clarify('请补充雨天安排，才能核对调整后的地点。');
  // Use the original rooms unless this question actually mentions rain.
  if(lens==='venue'&&plan.rain&&!wetQuery(query)&&plan.lenses.includes('originalVenue'))block.lens='originalVenue';
  if(requested&&plan.forms.includes(requested))block.form=requested;
  return {block,source:provider?'answer':'question'};
}

/** A provider can supply the rows and an unrelated default view. Resolve
 * only a single, explicit question. Keep the original block, ids and item
 * order intact, and don't commit a partial interpretation during a stream. */
export function requestedReading(question:string,input:ReadingBlock,live=false):ReadingMatch|ReadingGap|undefined{
  const q=question.trim();
  if(!q||q.length>280||/[\r\n]/u.test(q)||readingDraft(q)||prefersText(q))return;
  const {subject}=input;
  if(subject==='groups'){
    const facts=planReading(input,{},live)?.groups;
    if(!facts)return;
    const task=groupIntent(q,facts.lists,live);
    // A named list might still be in flight. No conclusion is drawn
    // from a missing title or partially transmitted name.
    if(live&&(!task||'action' in task))return;
    if(!task)return {subject,action:'clarify',reason:'请说明想比较哪几组，或指定要核对的名称。'};
    if('action' in task)return task;
    const {lens,form,degree,include,exclude,member,...base}=input;
    const selected=requestedForm(q)??(task.lens===lens?form:undefined);
    const block:ReadingBlock={...base,...task,...(selected?{form:selected}:{})};
    if(planReading(block,{},live))return {block,source:'answer'};
    return {subject,action:'clarify',reason:'现有记录不足以核对指定组别或名称。'};
  }
  const scope=requestedScope(q);
  const gap=evidenceGap(subject,scope);
  if(gap)return gap;
  let lens=intent(scope,subject);
  let rank=input.rank;
  if(subject==='sources'){
    const facts=planReading(input,{},live)?.sources;
    if(!facts)return;
    const task=sourceIntent(q,facts,live);
    if(!task)return {subject,action:'clarify',reason:'请确认是要核对各处写法，还是追溯明确更正。'};
    if(typeof task==='object')return task;
    lens=task;
  }
  if(subject==='rates'){
    const rates=planReading(input,{},live)?.rates;
    if(!rates)return;
    const target=rateIntent(q,rates,live);
    if(target&&'action' in target)return target;
    if(!target)return {subject,action:'clarify',reason:'请确认要比较人数还是比例，以及要看最高值还是最低值。'};
    lens=target.lens;
    rank=target.rank??'highest';
  }
  if(subject==='lists'&&lens!=='source'){
    const comparison=planReading(input,{},live)?.comparison;
    if(comparison)lens=listFocus(scope,comparison);
    // A list needs both complete headers before a side can be resolved.
    if(live&&!comparison)return;
  }
  if(!lens||lens!=='source'&&subject!=='lists'&&subjectsByLens[lens]!==subject)return;
  const {form,change,...source}=input;
  const block:ReadingBlock={...source,lens};
  if(rank)block.rank=rank;
  if(lens==='rain'){
    const focus=changeFocus(scope);
    if(focus)block.change=focus;
  }
  if(lens==='around')block.anchor=anchorOf(scope)??input.anchor;
  if(lens==='echo')block.motif=literalIn(scope)??input.motif;
  if(lens==='rhythm')block.emphasis=lengthFocus(scope)??input.emphasis;
  if(subject==='options')block.requirements=requirementsOf(scope)??input.requirements;
  const plan=planReading(block,{},live);
  if(!plan)return {action:'clarify',subject,reason:'现有记录不足以核对你问的内容。'};
  if(lens==='venue'){
    if(wetQuery(scope)&&!plan.rain)return {action:'clarify',subject,reason:'请补充雨天安排，才能核对调整后的地点。'};
    if(!wetQuery(scope)&&plan.rain&&plan.lenses.includes('originalVenue'))block.lens='originalVenue';
  }
  const preferred=requestedForm(scope)??(lens===input.lens?form:undefined);
  if(preferred&&plan.forms.includes(preferred))block.form=preferred;
  return {block,source:'answer'};
}

/** A non-quantitative comparison should never ask for a numeric unit. */
export const qualitativeQuestion=(q:string)=>/句子|这段(?:文字|话|散文|诗|小说|对话)|意象|叙事|语气|情绪|这篇|节奏|(?:[各三两双]方|双方的).{0,10}(?:看法|立场|观点|分歧)|观点|立场|意见|前提条件|时间重叠|日程安排|活动安排|雨天安排|共用场地|更正公告|更正通知|相对位置|方位|必须具备|必须有|硬性条件/u.test(q);

export type ReadingFollowUp=
  |{action:'apply'|'inspect';spec:{blocks:[ReadingBlock]};summary:string}
  |{action:'clarify';reason:string}|{action:'pass'};

/** Replacing the source can invalidate the question. A different form may
 * fit, but never swap a missing reference, keyword or weather scenario. */
export function recheckReading(next:ReadingBlock,previous:ReadingPlan){
  if(next.subject!==previous.subject)return;
  const {form,...view}=readingView(previous);
  const {lens,anchor,motif,emphasis,change,rank,degree,include,exclude,member,form:unused,...source}=next;
  if(view.motif&&view.lens!=='echo'&&!source.items.some(row=>row.text.includes(view.motif!)))delete view.motif;
  if(view.lens!=='around')delete view.anchor;
  const evaluate=()=>planReading(source,{...view,form})??planReading(source,view);
  let plan=evaluate();
  if(previous.rates&&(!plan?.rates||previous.rates.kind!==plan.rates.kind||
    previous.lens!=='source'&&rateScope(plan.rates)))return;
  if(previous.lens==='venue'&&plan?.rain!==previous.rain){
    if(previous.rain||!plan?.lenses.includes('originalVenue'))return;
    view.lens='originalVenue';
    plan=evaluate();
  }
  if(plan)return {block:{...source,...readingView(plan)},plan};
}

export function planReadingFollowUp(block:ReadingBlock,q:string,current:ReadingView={}):ReadingFollowUp{
  const ask=q.trim().replace(/[。！?!？]+$/u,'');
  const previous=planReading(block,current);
  const pass={action:'pass'} as const;
  if(!previous||!ask||q.length>280||prefersText(ask)||/[\n]|仅用文字|只用文字|不要画|翻译|改写|续写|总结|帮我写|联网|搜一下|天气预报/.test(ask))return pass;
  const {subject,lines}=previous;
  const items=lines.map(text=>({text}));
  const next:ReadingBlock={type:'reading',subject,items,lens:previous.lens,
    ...(previous.groups?{expectedGroups:items.length,...groupFilter(previous.groups.query)}:{}),
    ...(previous.rank?{rank:previous.rank}:{}),
    ...(previous.change?{change:previous.change}:{}),
    ...(previous.origin?{origin:previous.origin}:{}),
    ...(previous.emphasis?{emphasis:previous.emphasis}:{}),
    ...(previous.directions?{anchor:previous.directions.anchor}:{}),
    ...(previous.requirements?{requirements:previous.requirements}:{}),
    ...(block.id?{id:block.id}:{}),...(previous.motif?{motif:previous.motif}:{})};
  const clarify=(reason:string)=>({action:'clarify' as const,reason});
  let edited=false;
  const scope=requestedScope(ask);
  const gap=subject!=='lists'?evidenceGap(subject,scope):undefined;
  const cell=previous.rates&&rateEdit(ask,previous.rates);
  const slot=/^(?:请)?(?:把|将)?(.{1,32}?)(?:的)?(?:时段|时间)?(?:改成|改到|改为|调到|挪到|换成)\s*(\d{1,2}[:：]\d{2}\s*[-~～—–至到]\s*\d{1,2}[:：]\d{2})$/u.exec(ask);
  const replace=/^(?:请)?(?:把|将)?第([一二三四五六七八九十]{1,2}|\d{1,2})(句|条|行)(?:话|发言|记录)?(?:改成|改为|换成)\s*(.+)$/u.exec(ask);
  const selection=previous.groups??previous.comparison;
  const insert=selection?ask.match(/^(?:请)?(?:把|将)(.+?)(?:加到|放到|加入|添加到)(.+)$/u):null;
  const remove=selection?ask.match(/^(?:请)?从(.+?)(?:移除|删去|删除|去掉)(.+)$/u):null;
  const addGroup=previous.groups&&/^(?:请)?(?:新增|补充|追加|加上)(?:一组|一份)?[「『“"](.+)[」』”"]$/u.exec(ask);
  const append=previous.sources&&/^(?:请)?(?:新增|补充|追加|加上)(?:一条|一份)?[「『“"](.+)[」』”"]$/u.exec(ask);
  if(addGroup){
    if(items.length>=groupLimit)return clarify('本次最多核对 '+groupLimit+' 组。');
    items.push({text:addGroup[1]});
    next.expectedGroups=items.length;
    edited=true;
  }else if(append){
    if(items.length>=readingLimit)return clarify('最多核对 12 条记录。');
    items.push({text:append[1]});
    edited=true;
  }else if(cell){
    if(cell.reason)return clarify(cell.reason);
    if(cell.i===undefined)return clarify(rateGap);
    items[cell.i]={text:cell.text};
    edited=true;
  }else if((insert||remove)&&selection){
    const plain=(s:string)=>s.trim().replace(/^[「“『"]|[」”』"]$/gu,'');
    const name=plain(insert?insert[2]:remove![1]),value=plain(insert?insert[1]:remove![2]);
    const index=selection.lists.findIndex(l=>l.name===name);
    if(index<0){
      if(!selection.items.some(item=>item.name===value))return pass;
      if(previous.groups)return clarify('请使用冒号前的完整组名。');
      return clarify('请用第一行或第二行冒号前的完整清单名。');
    }
    const list=selection.lists[index],has=list.entries.includes(value);
    if(insert&&has)return clarify('「'+name+'」已经列出了「'+value+'」。');
    if(remove&&!has)return clarify('「'+name+'」里没有这个名称，请核对原文。');
    const entries=insert?[...list.entries,value]:list.entries.filter(x=>x!==value);
    if(!entries.length)return clarify('这会清空一份清单，请为每份清单保留至少一个名称。');
    const text=name+'：'+entries.join('、');
    const test=readList(text);
    if(!test||test.entries.length!==entries.length||test.entries.some((x,i)=>x!==entries[i]))
      return clarify('一次请改一项。每份清单最多十二项，名称要明确。');
    items[index]={text};
    edited=true;
  }else if(slot&&previous.events){
    const name=slot[1].replace(/^[「“『"]|[」”』"]$/gu,'');
    const i=previous.events.findIndex(e=>e.name===name);
    if(i<0)return clarify('请用原日程里的完整活动名称。');
    items[i].text=lines[i].replace(/\d{1,2}[:：]\d{2}\s*(?:[-~～—–至到]|->)\s*\d{1,2}[:：]\d{2}/u,slot[2]);
    edited=true;
  }else if(replace){
    const index=/^\d+$/.test(replace[1])?Number(replace[1])-1:['一','二','三','四','五','六','七','八','九','十','十一','十二'].indexOf(replace[1]);
    if(!items[index])return clarify('请核对原文中要替换的序号。');
    let word=replace[3].trim().replace(/^[「“『"]([\s\S]+)[」”』"]$/u,'$1');
    if(subject==='passage'&&/[。！？?!].+/u.test(word))return clarify('一次只修改一个句子。');
    if(subject==='voices'&&!hasSpeakerLabel(word))word=previous.speeches![index].speaker+'：'+word;
    if(!/[。！？?!；;]$/u.test(word))word+=lines[index].match(/[。！？?!；;]$/u)?.[0]??'';
    items[index]={text:word};
    edited=true;
  }else if(previous.groups){
    const form=requestedForm(ask);
    const task=groupIntent(ask,previous.groups.lists);
    if(task&&'action' in task)return clarify(task.reason);
    if(!task&&(!form||!/^(?:请)?(?:换成|改成|切换到|用|看|换)?(?:经纬织谱|套色花印|嵌套色块)$/u.test(ask)))return pass;
    if(task){
      delete next.degree;delete next.include;delete next.exclude;delete next.member;
      Object.assign(next,task);
    }else if(previous.lens==='source')return clarify('先选择要核对的归属，再换构图。');
    if(form&&next.lens!=='source')next.form=form;
  }else if(previous.sources){
    const form=requestedForm(ask);
    const task=sourceIntent(ask,previous.sources);
    if(task&&typeof task==='object')return task.action==='text'?pass:clarify(task.reason);
    if(!task&&(!form||!/^(?:请)?(?:换成|改成|切换到|用|看)?(?:对位表|剪报栏)$/u.test(ask)))return pass;
    if(task)next.lens=task;
    if(form)next.form=form;
  }else if(previous.rates){
    if(ask.length>100||/[\d：:]/u.test(ask))return pass;
    const form=requestedForm(ask);
    const direction=/^(?:请)?(?:只看|换成|改看|切换到|看|标出)?(最高|最低|最多|最少)值?$/u.exec(ask);
    const task=direction&&previous.lens!=='source'?{lens:previous.lens,rank:/最高|最多/.test(direction[1])?'highest' as const:'lowest' as const}:
      rateIntent(ask,previous.rates);
    if(task&&'action' in task){
      if(task.action==='text'||!/渠道|哪[组个场边]|谁|访问|下单|转化率|到场|报名/.test(ask))return pass;
      return clarify(task.reason);
    }
    if(!task&&(!form||!/^(?:请)?(?:换成|改成|切换到|用|看)?(?:对开标尺|点线谱)$/u.test(ask)))return pass;
    if(task){
      next.lens=task.lens;
      if(task.rank)next.rank=task.rank;
    }
    if(form)next.form=form;
    else if(next.lens!=='source'&&previous.lens!=='source')next.form=previous.form;
  }else if(gap){
    return gap.action==='text'?pass:clarify(gap.reason);
  }else if(subject==='lists'&&previous.comparison){
    const form=requestedForm(ask);
    const lens=/^(?:请)?(?:核对|查看|看看|看)?(?:这两份清单)?原文$/u.test(ask)?'source':
      listFocus(ask,previous.comparison,true);
    if(!lens&&(!form||!['arches','leaves'].includes(form)||!/^(?:换成|请用|改成|用|切换到|换|看)?(?:套色拱窗|对生叶谱)$/u.test(ask)))return pass;
    if(lens)next.lens=lens;
    else if(previous.lens==='source')return clarify('请先选择要核对的清单内容。');
    if(form&&next.lens!=='source')next.form=form;
  }else{
    if(ask.length>56||/[？?！!。]|怎么玩|怎么办|怎么做|怎么去|能不能去|去哪里|天气|预报|预警|情感|表达了|象征|反对|支持|态度|同意|期待|有道理|谁对|有没有道理|旅游|机票|出行|详细|结合|解释|预测|写一下|帮我做|排个|另一个|哪个月|股票|股市|代码|音乐|舞蹈|游戏|生产|学习|，.{2,}(?:再|然后|同时|顺便)|以及|并且|为什么|原因|对比上|能否帮|如何安排|推荐|新增|删除|加上|另外|换一天|下周|明天|明年/.test(ask))return pass;
    const form=requestedForm(ask);
    let lens=intent(scope,subject);
    const word=literalIn(ask);
    if(form&&!lens&&!previous.forms.includes(form))
      return clarify('这种构图无法表达当前重点。请先说明想核对什么。');
    if(subject==='schedule'&&lens==='venue'){
      if(wetQuery(scope)&&!previous.lenses.includes('rain'))return clarify('这份日程没有雨天安排，请先补充雨天方案。');
      if(!wetQuery(scope)&&previous.lenses.includes('originalVenue')&&!['rain','venue','wetOverlap'].includes(previous.lens))lens='originalVenue';
    }
    if(subject==='schedule'&&lens){
      delete next.change;
      if(lens==='rain')next.change=changeFocus(scope);
    }
    if(subject==='directions'&&lens==='around'){
      const anchor=anchorOf(ask);
      if(anchor&&!previous.directions?.names.includes(anchor))return clarify('请用原文出现的地点作参照。');
      if(anchor)next.anchor=anchor;
    }
    if(subject==='options'&&/条件(?:改成|改为|换成|换为|设为)/u.test(ask)){
      const terms=requirementsOf(ask);
      if(!terms)return clarify('请列出一到四项必须具备的条件，用顿号隔开。');
      next.requirements=terms;edited=true;
    }
    if(lens&&lens!=='source'&&subjectsByLens[lens]!==subject)return pass;
    if(!form&&!lens)return pass;
    if(!form&&!edited&&lens!=='originalVenue'&&!(word&&lens==='echo')&&!/^(?:更正|逐条|最终|现在|以|从|站在|想看|查看|分别|核对|条件|必须|筛选|待确认|请|能否|换|改|用|找|标|看|那|再|去|读|谁|哪|只看|按原计划|改动后|调整后|变更后|下雨|如果(?:下雨|遇雨|有雨)|雨天|若下雨|几[时点]|同一时[间段]|每个|还|能|忽略|有|时[间段]|[共附]用|这些|各方|追踪|句子|原文|日程|场地|活动|共用|复现|这段|试行|是否|重叠|在|发生)/.test(ask))return pass;
    if(lens==='echo'){
      const key=word&&!/^(?:这个词|那个词|该词|原词|它)$/.test(word)?word:
        /[「“『"]/u.test(ask)?undefined:previous.motif??motifOf(ask,lines);
      if(!validMotif(key)||!lines.some(s=>s.includes(key)))return clarify('请用引号标出原文里出现过的词。');
      next.motif=key;
    }
    if(lens==='rhythm'&&lengthFocus(ask))next.emphasis=lengthFocus(ask);
    if(lens)next.lens=lens;
    if(form)next.form=form;
  }
  if(edited){
    if(previous.groups){
      const lists=readGroups(items.map(row=>row.text));
      if(typeof lists==='string')return clarify(lists);
      if(!planReading(next))return clarify('改动后找不到原来指定的组或名称，请先核对原文。');
    }
    if(previous.sources){
      const facts=sourceFacts(items.map(row=>row.text));
      if(typeof facts==='string')return clarify(facts);
      if(facts.field!==previous.sources.field)return clarify('修改后核对的事项变了，请检查原文。');
      if(previous.lens==='outlier'&&facts.outlier===undefined){
        const review=planReading({...next,lens:'agreement'});
        if(review)return {action:'apply',spec:{blocks:[{...next,...readingView(review)}]},summary:review.summary};
      }
    }
    const updated=recheckReading(next,previous);
    if(updated)return {action:'apply',spec:{blocks:[updated.block]},summary:updated.plan.summary||updated.plan.question};
    if(previous.rates){
      const rates=planReading(next)?.rates;
      return clarify(rates&&rateScope(rates)||rateProblem(items.map(r=>r.text),previous.rates.kind));
    }
    const source=planReading({type:'reading',subject,items,requirements:next.requirements,lens:'source'});
    if(source)return clarify('改完后缺少核对「'+previous.goal.label+'」的依据。请补充原文，或先切回原文再改。');
    return clarify(subject==='lists'?'请检查两份清单。每行写清单名、冒号和不重复的名称。':'修改后无法完整读取，请检查原文、活动名称和起止时间。');
  }
  const planned=planReading(next);
  if(!planned&&subject==='lists')return clarify('请检查两份清单。每行先写清单名和冒号，用顿号分开，名称不能重复。');
  if(!planned)return clarify('当前材料缺少这种读法所需的信息，请核对原文。');
  if(!next.form&&previous.lens===planned.lens&&planned.forms.includes(previous.form))next.form=previous.form;
  return {action:'inspect',spec:{blocks:[next]},summary:planned.summary||planned.question};
}
