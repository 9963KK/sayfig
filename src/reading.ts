import { readingGoal, changes, type ChangeFocus, type ReadingGoal } from './reading-goal.js';
import { rateFacts, rateResult, rateQuestionText } from './reading-rates.js';
import {sourceFacts,sourceResult} from './reading-sources.js';
import {groupPlan} from './reading-groups.js';
import {groupLenses,groupFilter,groupResult,type GroupComparison,type GroupFilter,type GroupLens} from './groups.js';
import type {SourceComparison} from './sources.js';
import { rateLabels, rateMetrics, type RateFacts, type RateLens, type RateRank } from './rates.js';
import { compareLists, readList, matchesListFocus, listExplanation, type ListComparison, type ListLens } from './reading-lists.js';
import { sceneCue, markFor, markNames, type SceneCue, type WordMark } from './reading-scenes.js';
import { suggestReading, type ReadingRecommendation } from './reading-composition.js';
import { revisionChain, type Revision } from './reading-revision.js';
import { directionsOf, type Directions } from './reading-direction.js';
import { checkOptions, type CheckedAlternative } from './reading-options.js';
import type { BlockSpec } from './types.js';

/** Canonical input stores source clauses, never a generated interpretation. */
export const subjects = ['schedule','passage','voices','options','directions','revisions','lists','rates','sources','groups'] as const;
export type ReadingSubject = typeof subjects[number];
export const readingLenses = {
  allGroups:'全部共有',unique:'各组独有',partial:'看差异',exactly:'恰好',atLeast:'至少',
  onlyIn:'只在指定组',together:'指定组共有',except:'指定组差集',pairDifference:'两组差异',member:'查归属',containment:'包含关系',
  membership:'逐项归属',subsetOf:'它包含的组',supersetOf:'包含它的组',
  agreement:'各处写法',outlier:'单独的写法',withdrawn:'已更正项',
  countRate:'两项对照',count:'达成人数',rate:'达成比例',base:'基数',
  difference:'看差异',intersection:'两边都有',firstOnly:'仅第一份',secondOnly:'仅第二份',
  overlap:'时间重叠', wetOverlap:'雨天重叠', rain:'安排变更', venue:'共用场地',originalVenue:'原场地',
  current:'更正结果',history:'逐条核对',bearings:'逐处看方位',around:'换参照点',eligible:'符合条件', absent:'明确缺少', gaps:'待确认项', rhythm:'句子节奏', echo:'词语复现', voices:'各方原话', conditions:'附带条件', source:'原文'
};
export const readingForms = {
  weave:'经纬织谱',seals:'套色花印',nest:'嵌套色块',
  register:'对位表',clippings:'剪报栏',
  spread:'对开标尺',stems:'点线谱',
  arches:'套色拱窗',leaves:'对生叶谱',
  overprint:'双色套印', timetable:'并排时段', arcade:'按去向分组', proof:'前后对照',
  stamps:'一字一印', fans:'折扇谱', panels:'分镜', scroll:'写意长卷',
  calendar:'撕页日历',redline:'红笔校勘',rose:'罗盘图',signs:'街角路牌',doors:'门廊剪纸',matrix:'条件矩阵',portraits:'剪影群像', notation:'页边批注', transcript:'文字'
};
export type ReadingLens = keyof typeof readingLenses;
export type ReadingForm = keyof typeof readingForms;
export type LengthFocus='shortest'|'longest';
export type ReadingView = GroupFilter & { change?:ChangeFocus; lens?:ReadingLens; form?:ReadingForm; motif?:string; anchor?:string; emphasis?:LengthFocus;rank?:RateRank };
export type ReadingBlock = ReadingView & {
  expectedGroups?:number;
  type:'reading'; id?:string; subject:ReadingSubject; items:{text:string}[]; requirements?:string[]; origin?:'draft';
};
export type ScheduleEvent = {
  name:string; start:number; end:number; place?:string;
  rain?:'stay'|'move'|'cancel'|'unknown'; destination?:string;
};
export type SharedTime = {start:number; end:number; rows:number[]; place?:string};
// Keep an exact-width interval and add a fixed point cue when a short
// overlap fits in less than one stripe on the compact 212px time axis.
export function shortOverlap(s:SharedTime,span:number){
  return (s.end-s.start)*212<span*6.5;
}
export type Speech = {speaker:string; quote:string; condition?:string};
export type ReadingPlan = {
  subject:ReadingSubject; lines:string[]; lens:ReadingLens; lenses:ReadingLens[]; origin?:'draft';
  form:ReadingForm; forms:ReadingForm[]; selected:number[];
  /** A reading goal, its evidence and the visual rule are different decisions. */
  goal:ReadingGoal; change?:ChangeFocus;
  question:string; summary:string; guide:string;
  events?:ScheduleEvent[]; shared?:SharedTime[]; rain?:boolean; missing?:number[];
  recommendation?:ReadingRecommendation;
  revisions?:Revision[];
  sources?:SourceComparison;
  groups?:GroupComparison;
  comparison?:ListComparison;
  rates?:RateFacts;rank?:RateRank;
  directions?:Directions;
  options?:CheckedAlternative[];requirements?:string[];
  speeches?:Speech[]; counts?:number[]; emphasis?:LengthFocus; motif?:string; occurrences?:number[][];
  scenes?:SceneCue[]; symbol?:WordMark;
};

export const readingLimit = 12;
export const lineLimit = 160;
export const clockTime=(t:number)=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
export const intervalLabel=(t:{start:number;end:number})=>clockTime(t.start)+'–'+clockTime(t.end);

export function minute(s:string){
  const m=/^(\d{1,2})[:：]([0-5]\d)$/.exec(s);
  if(!m)return;
  const n=Number(m[1])*60+Number(m[2]);
  if(n<=1440)return n;
}

// Single-day wall times. Never infer a date, travel time or an overnight span.
const range=/(\d{1,2}[:：]\d\d)\s*(?:[-~～—–至到]|->)\s*(\d{1,2}[:：]\d\d)/u;
// A correction can quote the previous time many times. A schedule needs
// two independent intervals before we try to interpret a scheduling task.
export function hasTimeRanges(s:string){
  const first=range.exec(s);
  return !!first&&range.test(s.slice(first.index+first[0].length));
}
const clean=(s:string)=>s.trim().replace(/^[，、,：:\s]+|[，、,：:\s]+$/gu,'');
const shortName=(s:string)=>s.length>0&&s.length<=32&&!/[\r\n。；;<>?？]|[:：]\d|(?:星期|礼拜|周)[一二三四五六日天]|[年月日]\d|\d+[月日号]|(?:今|明|后|次|翌)天|隔日|跨天|凌晨|上午|下午|晚上|[0-9]\s*点/u.test(s);

export function readEvent(line:string):ScheduleEvent|undefined{
  if(typeof line!=='string'||line.length>lineLimit)return;
  const s=line.trim().replace(/[。；;]$/u,'');
  const m=range.exec(s);
  if(!m||/\d$/.test(s.slice(0,m.index))||/^\d/.test(s.slice(m.index+m[0].length)))return;
  const start=minute(m[1]),end=minute(m[2]);
  if(start===undefined||end===undefined||start>=end)return;
  const before=clean(s.slice(0,m.index)), after=clean(s.slice(m.index+m[0].length));
  const parts=after.split(/(?:[，,、\s]*)(?:下雨(?:时|后)?|雨天|若遇雨|如遇雨|遇雨)(?:则|时)?\s*[:：]?\s*/u);
  if(parts.length>2)return;
  const main=clean(parts[0]);
  let name=before,place='';
  const fields=main.split(/(?:\s*[，,]\s*(?:地点[：:]?\s*|在)?|\s+在|(?<=\S)在|[（(]|[ \t]+[@＠])/u);
  if(before){
    place=clean(main.replace(/^(?:地点\s*[:：]?|[在于@＠])\s*/u,'').replace(/^[（(](.+)[）)]$/u,'$1'));
  }else{
    if(fields.length>2)return;
    name=clean(fields[0]);place=clean((fields[1]??'').replace(/[）)]$/u,''));
  }
  if(!shortName(name)||/[,，]|[:：]|(?:取消|改为|推迟|延后|延期|待定|改到|暂定)/u.test(name)||
    (place&&(!shortName(place)||/[，,、；;：:]|(?:取消|改为|延期|改到|或|待定|视情况)/u.test(place))))return;
  const ev:ScheduleEvent={name,start,end,...(place?{place}:{})};
  if(parts.length===1)return ev;
  const rule=clean(parts[1]);
  if(/^(?:照常(?:进行|举行)?|原地(?:照常)?|不变|不受影响|正常进行|场地不变)$/u.test(rule))ev.rain='stay';
  else if(/^(?:取消|停办|暂停|不举行|不举办)$/u.test(rule))ev.rain='cancel';
  else if(/^(?:待定|待确认|未定|另行通知|未知)$/u.test(rule))ev.rain='unknown';
  else{
    const dest=/^(?:移至|移到|移入|改至|改到|改在|转到|转至|转入|挪到|迁至|迁入|移往)\s*(.+)$/u.exec(rule)?.[1]?.trim();
    if(!dest||!shortName(dest)||/[，,：:、]|(?:待定|可能|取消|另行|或者|或)/u.test(dest))return;
    ev.rain='move';ev.destination=dest;
  }
  return ev;
}

export function rainPlace(event:ScheduleEvent) {
  return event.rain==='stay'?event.place:event.rain==='move'?event.destination:undefined;
}

/** Constant-membership spans. Endpoints that merely touch do not overlap.
 * Group by actual venue before slicing so unrelated events never split a span. */
export function sharedTimes(events:ScheduleEvent[],venue?:'normal'|'rain'|'wetTime'){
  const groups=new Map<string,number[]>();
  events.forEach((event,i)=>{
    if(venue==='wetTime'&&event.rain!=='move'&&event.rain!=='stay')return;
    const place=!venue||venue==='wetTime'?'*':venue==='rain'?rainPlace(event):event.place;
    if(!place)return;
    if(!groups.has(place))groups.set(place,[]);
    groups.get(place)!.push(i);
  });
  const spans:SharedTime[]=[];
  for(const [place,indices] of groups){
    const points=Array.from(new Set(indices.flatMap(i=>[events[i].start,events[i].end]))).sort((a,b)=>a-b);
    for(let i=1;i<points.length;i++){
      const start=points[i-1],end=points[i];
      const rows=indices.filter(j=>events[j].start<=start&&events[j].end>=end);
      if(rows.length>=2)spans.push({start,end,rows,...(venue&&venue!=='wetTime'?{place}:{})});
    }
  }
  return spans.sort((a,b)=>a.start-b.start||a.end-b.end||a.rows[0]-b.rows[0]);
}

// Preserve speech as a quotation. Descriptive verbs never imply a vote.
const verb=/^([\p{Script=Han}A-Za-z.\d·_-]{1,14}?)(希望|建议|担忧|担心|支持|反对|表示|提出|同意|主张|强调|指出|提醒|要求|承诺|质疑|计划|不同意|不支持|不反对|未同意|没有反对|赞成|不赞成|提议|明确反对|愿意|坚持|想要|认为)(.+)$/u;
const directSpeaker=/^([^。！？!?；;:：\n，,]{1,18})\s*[:：]\s*(.+)$/u;
export const hasSpeakerLabel=(text:string)=>directSpeaker.test(text)&&!/^[^:：]*\d[:：]\d\d/u.test(text);
// A temporal noun or a limiting quantity is not a prerequisite. For
// ambiguous particles, require the second half of the construction.
function speechCondition(quote:string){
  const intro=/(?:如果|除非|倘若|前提是|(?<![仿宛犹倘恍])若(?!干|无其事|有若无|隐若现)|一旦|只有|只要|(?<![应适相正妥担充])当(?!前|时|下|然|地|务|初|场|天|年|月|局|中|代|作|成|心|家))[^，,。！？；\n]{1,48}?(?=[，,。；！？」”]|才|则|就|否则|$)|在[^，。！？；\n]{1,36}?(?:的情况下|的前提下|(?<![小当同计])时(?=[，。；]|才|再|可|将|愿|试行|启动|允许|开放|考虑|生效|$)|后(?=才))/gu;
  for(const hit of quote.matchAll(intro)){
    const phrase=hit[0];
    const next=quote.slice(hit.index!+phrase.length).split(/[。！？；\n]/u,1)[0];
    if(phrase.startsWith('当')&&!/(?:时|之后|以后|的情况下)$/u.test(phrase)&&!/(?:才|就|则)/u.test(next))continue;
    if(phrase.startsWith('只有')&&!/才/u.test(next))continue;
    if(phrase.startsWith('只要')&&!/(?:就|则|便|即可|可以|能够|愿意|会|才)/u.test(next)&&
       (!/^[，,]\s*\S/u.test(next)||/^只要[一二两三四五六七八九十几\d]/u.test(phrase)))continue;
    return phrase;
  }
}
export function readSpeech(line:string):Speech|undefined{
  if(typeof line!=='string'||line.length>lineLimit)return;
  const s=line.trim();
  const direct=hasSpeakerLabel(s)?directSpeaker.exec(s):null;
  const match=direct??verb.exec(s);
  if(!match)return;
  const quote=(direct?match[2]:match[2]+match[3]).trim();
  const speaker=direct&&/^[“「『"]/u.test(quote)?match[1].trim().replace(/(?<=.)(?:回答道|说道|问道|说)$/u,''):match[1].trim();
  if(!speaker||!quote||/^(?:方案|观点|流程|条件|备注|说明|材料|以下|时间|地点|标题|原文|注意|首先|其次|如果|请|怎么|如何|是否|这段|例如|请问|你|最后)|[，,？?]|(?:已经|正在|非常|很|可能|也|却|尚未|没有|并不|并非|并未|仍|还|不|只|最|未|没|都|明确|无法|不再|想|一再|强烈|坚决|可以|曾|的)$/u.test(speaker)||
    !/[\p{L}\p{N}]/u.test(quote))return;
  const condition=speechCondition(quote);
  return {speaker,quote,...(condition?{condition}:{})};
}

export const isGlyph=(ch:string)=>/[\p{L}\p{N}]/u.test(ch);
export const countLetters=(line:string)=>Array.from(line).filter(isGlyph).length;
const rowLabels=(rows:number[])=>rows.map(i=>i+1).join('、');
const questions:Record<ReadingLens,string>={
  allGroups:'各组都列出了哪些项？',unique:'哪些只出现在一组？',partial:'哪些项没有在所有组中出现？',containment:'哪些组完全包含另一组？',
  exactly:'哪几项恰好出现在指定数量的组中？',atLeast:'哪几项达到指定组数？',
  together:'指定的组都列出了哪些项？',onlyIn:'哪些项只在指定组出现？',except:'哪些项一边有、另一边未列出？',
  pairDifference:'两组各多列出了哪些项？',member:'哪些组列出了这一项？',
  membership:'每一项分别属于哪些组？',subsetOf:'它包含哪些组？',supersetOf:'哪些组包含它？',
  agreement:'各来源的写法一致吗？',outlier:'哪一份和另外两份不同？',withdrawn:'哪些原记录已被更正？',
  countRate:'人数和比例分别谁领先？',count:'哪一组达成人数最多？',base:'哪一组基数最大？',rate:'哪一组比例最高？',
  difference:'两份清单有哪些不同？',intersection:'两份清单都列出了哪些项？',firstOnly:'哪些只在第一份？',secondOnly:'哪些只在第二份？',
  originalVenue:'原计划中，哪些活动会同时使用同一场地？',overlap:'哪些活动时间重叠？',wetOverlap:'下雨后，哪些活动仍在同一时段举行？',rain:'下雨时，哪些安排有变化？',venue:'哪些活动会同时使用同一场地？',
  current:'更正后按哪一天或几点安排？',history:'哪一条更正了原安排？',
  bearings:'各个地点相对谁，在哪一侧？',around:'从这里看，哪些方位有直接依据？',
  eligible:'哪些选项已满足全部条件？',absent:'哪些选项明确有缺项？',gaps:'哪些条件还需要确认？',
  rhythm:'哪一句收短了，哪一句展开了？',echo:'同一个词出现在哪里？',
  voices:'各方分别说了什么？',conditions:'哪些话带有前提？',source:'原文写了什么？'
};
const guides:Record<ReadingForm,string>={
  weave:'每列是一组。沿着名称往右看，织结表示组内列出了这一项。',
  nest:'从里向外读。内层列出的项也属于包住它的每一层。并列的色块互不相交，面积不表示数量。',
  seals:'按上方图例认方向，一片实心花瓣代表一组。同一枚花印下的名称归属相同。',
  register:'一行一条记录。同列表示写法相同，斜线划去已更正的原记录。',
  clippings:'每栏一种当前写法。',
  spread:'从零起看每列的长度。',stems:'从零起看每组圆点的高度。',
  arches:'两扇拱窗重叠处是同名项，两侧各放一份清单独有的项。只核对列出的名称。',
  leaves:'每行一项。叶片长在哪边，就在哪份清单里。两边都有叶片表示同名。',
  overprint:'同一时轴上，斜纹标出两场或多场活动的共同时间。',timetable:'沿竖直刻度比较开始和结束时间。',
  arcade:'按调整后的地点分组，取消和未确认的活动单列。',proof:'从左到右核对原安排和调整结果。箭头指向新地点，叉号表示取消。',
  stamps:'每个字母、数字或汉字对应一印，标点与空格不计。',fans:'每字一片，所有折扇的半径与单片角度相同。',
  panels:'按句分镜，花的位置对应原词所在的句子。',scroll:'沿长卷读原句，有花的地方是原词所在句。山水为写意。',
  calendar:'每页是一版安排。事件日期写在页中，公告的发布时间另注。',redline:'划掉被更正的安排，圈出最后一条明确更正。保留各版原文。',
  rose:'有颜色的指针只表示方向。半径相同，实际距离未知。',signs:'每块路牌只保留一对地点的方向关系。距离和通行路线未知。',
  doors:'敞开代表全部满足，横闩代表明确缺项，虚线代表仍需确认。',matrix:'每项条件单独核对。勾表示有，横线表示明确缺少，问号表示待确认。',
  portraits:'同一位发言人使用同一剪影，原话并排保留。',notation:'高亮原文中的条件词句，保留上下文。',
  transcript:'沿原文逐句核对。'
};
const choices:Record<ReadingLens,ReadingForm[]>={
  allGroups:['weave','seals'],unique:['seals','weave'],partial:['weave','seals'],containment:['weave','seals'],
  exactly:['seals','weave'],atLeast:['seals','weave'],onlyIn:['weave','seals'],
  together:['weave','seals'],except:['weave','seals'],pairDifference:['weave','seals'],member:['weave','seals'],
  membership:['weave','seals'],subsetOf:['weave','seals'],supersetOf:['weave','seals'],
  agreement:['register','clippings'],outlier:['register','clippings'],withdrawn:['register','clippings'],
  countRate:['spread','stems'],count:['spread','stems'],rate:['spread','stems'],base:['spread','stems'],
  difference:['arches','leaves'],intersection:['leaves','arches'],firstOnly:['arches','leaves'],secondOnly:['arches','leaves'],
  originalVenue:['overprint','timetable'],overlap:['overprint','timetable'],wetOverlap:['overprint','timetable'],rain:['proof','arcade'],venue:['overprint','timetable'],
  rhythm:['stamps','fans'],echo:['panels','scroll'],voices:['portraits','notation'],
  current:['calendar','redline'],history:['redline','calendar'],
  bearings:['rose','signs'],around:['rose','signs'],
  eligible:['doors','matrix'],absent:['matrix','doors'],gaps:['matrix','doors'],
  conditions:['notation','portraits'],source:['transcript']
};

export function validMotif(word:unknown):word is string {
  return typeof word==='string'&&/^[\p{L}\p{N}·-]{1,12}$/u.test(word)&&isGlyph(word);
}
export function positions(line:string,word:string){
  const out:number[]=[];
  if(!word)return out;
  for(let i=line.indexOf(word);i>=0;i=line.indexOf(word,i+word.length))out.push(i);
  return out;
}

export function planReading(block:BlockSpec,view:ReadingView={},live=false):ReadingPlan|undefined{
  if(block?.type!=='reading'||!subjects.includes(block.subject)||!Array.isArray(block.items))return;
  const subject=block.subject as ReadingSubject, items=block.items;
  if(block.origin!==undefined&&block.origin!=='draft')return;
  if(items.length>readingLimit||items.length<(live?1:2))return;
  const lines:string[]=[];
  for(const item of items){
    if(!item||typeof item.text!=='string'||!item.text.trim()||item.text.length>lineLimit||/[\x00-\x08\x0b-\x1f]/u.test(item.text))return;
    lines.push(item.text);
  }
  if(subject!=='options'&&block.requirements!==undefined)return;
  if(subject!=='groups'&&(block.expectedGroups!==undefined||Object.keys(groupFilter(block as ReadingBlock)).length||Object.keys(groupFilter(view)).length))return;
  const anchor=view.anchor??block.anchor;
  if(anchor!==undefined&&subject!=='directions')return;
  const motif=view.motif??block.motif;
  if(motif!==undefined&&(subject!=='passage'||!validMotif(motif)))return;
  const emphasis=view.emphasis??block.emphasis;
  if(emphasis!==undefined&&(subject!=='passage'||!['shortest','longest'].includes(emphasis)))return;
  const target:ReadingLens|undefined=view.lens??block.lens;
  const rank=view.rank??block.rank;
  if(rank!==undefined&&(subject!=='rates'||rank!=='highest'&&rank!=='lowest'))return;
  const change:ChangeFocus|undefined=view.change??(view.lens&&view.lens!=='rain'?undefined:block.change);
  if(change!==undefined&&(subject!=='schedule'||target!=='rain'||typeof change!=='string'||!Object.hasOwn(changes,change)))return;
  let lenses:ReadingLens[], selected:number[]=[],summary='';
  const facts:Partial<ReadingPlan>={};
  if(subject==='groups'){
    if(block.origin!==undefined)return;
    const lens=target??'allGroups';
    if(lens!=='source'&&!groupLenses.includes(lens as GroupLens))return;
    const counting=(key:unknown)=>key==='exactly'||key==='atLeast';
    const defaults=view.lens===undefined||view.lens===block.lens?groupFilter(block as ReadingBlock):
      counting(view.lens)&&counting(block.lens)?groupFilter({degree:block.degree}):{};
    const filter={...defaults,...groupFilter(view)};
    const data=groupPlan(lines,{lens:lens==='source'?'allGroups':lens as GroupLens,...filter},live,block.expectedGroups);
    if(!data)return;
    facts.groups=data;
    lenses=['allGroups','exactly','atLeast','unique','partial','membership','containment'];
    if(!lenses.includes(lens)&&lens!=='source')lenses.push(lens);
    if(lens!=='source'&&!live){
      const result=groupResult(data);
      selected=result.selected;
      summary=result.summary;
    }
  }else if(subject==='sources'){
    if(block.origin!==undefined)return;
    const data=sourceFacts(lines,live);
    if(typeof data==='string')return;
    facts.sources=data;
    lenses=['agreement'];
    if(data.outlier!==undefined||live&&target==='outlier')lenses.push('outlier');
    lenses.push('withdrawn');
    if(!live&&target!=='source'){
      if(target==='outlier'&&data.outlier===undefined)return;
      if(target&&target!=='agreement'&&target!=='outlier'&&target!=='withdrawn')return;
      const outcome=sourceResult(data,target??'agreement');
      selected=outcome.selected;
      summary=outcome.summary;
    }
  }else if(subject==='rates'){
    if(block.origin!==undefined)return;
    const rates=rateFacts(lines,live);
    if(!rates)return;
    facts.rates=rates;
    facts.rank=rank??'highest';
    lenses=['countRate','count','rate','base'];
    if(target&&target!=='source'&&!lenses.includes(target))return;
    if(!live&&target!=='source'){
      const result=rateResult(rates,(target??'countRate') as RateLens,facts.rank);
      selected=result.selected;
      summary=result.summary;
    }
  }else if(subject==='lists'){
    if(block.origin!==undefined)return;
    lenses=['difference','intersection','firstOnly','secondOnly'];
    if(target&&target!=='source'&&!lenses.includes(target))return;
    if(live&&lines.length===1){
      if(!readList(lines[0]))return;
    }else{
      const comparison=compareLists(lines);
      if(!comparison)return;
      if(!live){
        facts.comparison=comparison;
        if(target!=='source'){
          const goal=(target??'difference') as ListLens;
          summary=listExplanation(comparison,goal).summary;
          const matches=comparison.items.filter(item=>matchesListFocus(item.group,goal));
          selected=[0,1].filter(i=>matches.some(item=>item.positions[i]!==null));
        }
      }
    }
  }else if(subject==='schedule'){
    const events:ScheduleEvent[]=[];
    for(const text of lines){
      const e=readEvent(text);
      if(!e||events.some(x=>x.name===e.name))return;
      events.push(e);
    }
    const rain=events.some(e=>e.rain!==undefined);
    const place=events.some(e=>e.place||e.destination);
    facts.events=events;
    lenses=['overlap'];
    if(place||live&&target==='venue')lenses.push('venue');
    if(events.some(e=>e.place)&&rain||live&&target==='originalVenue'||target==='originalVenue'&&place)lenses.push('originalVenue');
    if(rain||live&&target==='wetOverlap')lenses.push('wetOverlap');
    if(rain||live&&target==='rain')lenses.push('rain');
    if(target==='rain'){
      if(change)facts.change=change;
      selected=events.flatMap((e,i)=>(change?(e.rain??'unknown')===change:e.rain==='cancel'||e.rain==='move')?[i]:[]);
      const unknown=events.filter(e=>!e.rain||e.rain==='unknown').length;
      const moved=events.filter(e=>e.rain==='move').length,cancel=events.filter(e=>e.rain==='cancel').length;
      if(change){
        const describe=(e:ScheduleEvent)=>e.name+(change==='move'?'移到'+e.destination:changes[change]);
        summary=selected.length?selected.map(i=>describe(events[i])).join('，')+'。':
          change==='unknown'?'各场活动的安排都有说明。':'没有明确写明'+changes[change]+'的活动。';
        if(unknown&&change!=='unknown')summary+='另有 '+unknown+' 场安排未确认。';
      }else summary=[moved+' 场换地点',cancel+' 场取消',unknown?unknown+' 场安排未确认':''].filter(Boolean).join('，')+'。';
    }else if(target!=='source'){
      const byPlace=target==='venue'||target==='originalVenue',wet=target==='wetOverlap'||rain&&target==='venue';
      const spans=sharedTimes(events,byPlace?(wet?'rain':'normal'):wet?'wetTime':undefined);
      facts.shared=spans;
      selected=[...new Set(spans.flatMap(span=>span.rows))].sort((a,b)=>a-b);
      if(byPlace||wet){
        facts.rain=wet;
        facts.missing=events.flatMap((e,i)=>(!byPlace?!e.rain||e.rain==='unknown':
          wet?e.rain!=='cancel'&&!rainPlace(e):!e.place)?[i]:[]);
      }
      if(byPlace){
        const first=spans[0];
        summary=(wet?'按已确认的雨天安排，':target==='originalVenue'?'按原定场地，':'')+
          (spans.length===1?first.rows.map(i=>events[i].name).join('、')+'同时使用'+first.place+'，重叠 '+(first.end-first.start)+' 分钟。':
           spans.length?selected.length+' 场活动在 '+spans.length+' 段时间内共用场地。':
           facts.missing!.length?'现有记录未显示同时共用场地。':'没有同时共用场地的活动。')+
          (facts.missing!.length?'另有 '+facts.missing!.length+' 场的地点待确认。':'');
      }else{
        const duration=spans.reduce((n,s)=>n+s.end-s.start,0);
        summary=(wet?'按已确认的雨天安排，':'')+(duration?'有 '+duration+' 分钟至少两场活动同时进行。':'没有时间重叠。')+
          (facts.missing?.length?'另有 '+facts.missing.length+' 场安排待确认。':'');
      }
    }
  }else if(subject==='revisions'){
    const revisions=revisionChain(lines);
    if(!revisions)return;
    lenses=['current','history'];
    facts.revisions=revisions;
    const item=revisions.at(-1)!;
    selected=target==='history'?revisions.flatMap((_,i)=>i?[i]:[]):[lines.length-1];
    summary=target==='history'?'从'+revisions[0].when+'更正到'+item.when+'，共 '+(lines.length-1)+' 次更正。':
      '按第 '+lines.length+' 条更正，'+item.event+'改为'+item.when+'。';
  }else if(subject==='directions'){
    const directions=directionsOf(lines,anchor,live);
    if(!directions)return;
    facts.directions=directions;
    lenses=['bearings','around'];
    if(target==='around'){
      selected=directions.links.map(l=>l.row);
      summary='与'+directions.anchor+'直接相关的方位有 '+selected.length+' 条。'+
        (directions.links.some(l=>l.reversed)?'标为「反向读」的条目交换了参照点和方位。':'');
    }else summary='原文给出 '+directions.names.length+' 个地点和 '+lines.length+' 条方位关系。';
  }else if(subject==='options'){
    const options=checkOptions(lines,block.requirements);
    if(!options)return;
    facts.options=options;
    facts.requirements=[...block.requirements];
    lenses=['eligible','absent','gaps'];
    const gaps=target==='gaps',absent=target==='absent';
    selected=options.flatMap((row,i)=>(gaps?row.checks.some(x=>x.state==='unknown'):
      row.state===(absent?'absent':'present'))?[i]:[]);
    const names=selected.map(i=>options[i].name).join('、');
    summary=absent?(names?names+'明确缺少至少一项必要条件。':'原文没有明确写出缺项。'):gaps?(names?names+'有待确认项。':'各项条件在原文中都有明确说明。'):
      (names?names+'已满足全部条件。':'暂时没有可以确认满足全部条件的选项。');
    if(options.some(row=>row.checks.some(x=>x.state==='unknown')))summary+='原文未说明或说法不一的项目需再核实。';
  }else if(subject==='passage'){
    const counts=lines.map(countLetters);
    if(counts.some(x=>x===0))return;
    facts.counts=counts;
    if(emphasis)facts.emphasis=emphasis;
    lenses=['rhythm'];
    if(motif){
      facts.motif=motif;
      facts.occurrences=lines.map(line=>positions(line,motif));
      if(!live&&!facts.occurrences.some(indices=>indices.length))return;
      lenses.push('echo');
    }
    if(target==='echo'&&facts.occurrences){
      facts.scenes=lines.map(sceneCue);
      facts.symbol=markFor(motif!);
      selected=facts.occurrences.flatMap((indices,i)=>indices.length?[i]:[]);
      const n=facts.occurrences.reduce((s,l)=>s+l.length,0);
      summary='「'+motif+'」出现 '+n+' 次，见第 '+rowLabels(selected)+' 句。';
    }else{
      const min=Math.min(...counts),max=Math.max(...counts);
      const shortest=counts.flatMap((count,i)=>count===min?[i]:[]);
      const longest=counts.flatMap((count,i)=>count===max?[i]:[]);
      selected=emphasis==='longest'?longest:shortest;
      const brief='第 '+rowLabels(shortest)+' 句最短，'+min+' 字。';
      const extended='第 '+rowLabels(longest)+' 句最长，'+max+' 字。';
      summary=min===max?'每句都是 '+min+' 字。':emphasis==='longest'?extended+brief:brief+extended;
    }
  }else{
    const speeches:Speech[]=[];
    for(const text of lines){
      const speech=readSpeech(text);
      if(!speech)return;
      speeches.push(speech);
    }
    facts.speeches=speeches;
    const conditional=speeches.flatMap((s,i)=>s.condition?[i]:[]);
    lenses=['voices'];
    if(conditional.length||live&&target==='conditions')lenses.push('conditions');
    if(target==='conditions'){
      selected=conditional;
      summary='第 '+rowLabels(selected)+' 条发言带有条件。条件是否满足，需要另行核实。';
    }else summary=new Set(speeches.map(s=>s.speaker)).size+' 位发言人，保留其原话与限定。';
  }
  lenses.push('source');
  const lens=target??lenses[0];
  if(!lenses.includes(lens))return;
  if(lens==='source'){summary=''; selected=[]}
  const question=facts.rates&&lens!=='source'?rateQuestionText(facts.rates.kind,lens as RateLens,facts.rank):
    facts.comparison&&lens!=='source'?listExplanation(facts.comparison,lens as ListLens).question:
    lens==='echo'?'「'+motif+'」在哪几句出现？':lens==='rhythm'&&emphasis?(emphasis==='longest'?'哪一句最长？':'哪一句最短？'):
    lens==='current'&&facts.revisions?facts.revisions[0].event+'时间改到什么时候了？':questions[lens];
  const goal=readingGoal(lens,readingLenses[lens],question,facts);
  const forms=choices[goal.lens].filter(form=>{
    if(form==='register')return new Set(facts.sources!.rows.map(r=>r.value)).size<=4;
    if(form==='fans')return Math.max(...facts.counts!)<=32;
    if(form==='scroll')return lines.length<=8;
    return true;
  });
  if(lens!=='source'&&facts.groups?.regions)forms.unshift('nest');
  const preferred:ReadingForm|undefined=view.form??(view.lens!==undefined&&view.lens!==block.lens?undefined:block.form);
  if(preferred!==undefined&&!forms.includes(preferred)&&!live)return;
  const recommendation=live?undefined:suggestReading(goal,facts,lines,forms);
  const waiting=facts.groups&&live&&(!facts.groups.expectedGroups||facts.groups.expectedGroups>4)&&forms.includes('weave');
  const form=preferred&&forms.includes(preferred)?preferred:recommendation?.form??(waiting?'weave':forms[0]);
  let guide=guides[form];
  if(facts.groups&&lens!=='source'&&form!=='nest'){
    if(live)guide+='清单陆续到达，收齐后再判断归属。';
    else if(facts.groups.conditions){
      guide+=form==='weave'?'「列出」要有织结':'「列出」要有实心花瓣';
      if(facts.groups.conditions.includes('unlisted'))guide+='，「未列」要留空心';
      if(facts.groups.conditions.includes('either'))guide+='，「不限」可以跳过';
      guide+='。';
    }
    else if(lens==='pairDifference')guide+=form==='weave'?'只看指定的两列，找一边有织结、另一边为空心的行。':
      '只看指定的两个方向，找一瓣实心、另一瓣空心的花印。';
    else if(lens==='containment'||lens==='subsetOf'||lens==='supersetOf')guide+=form==='weave'?'一列有织结的每一行，在另一列也都有织结，后一组就包含前一组。':
      '一个方向有实心花瓣时，另一个方向也总是实心，后一组就包含前一组。';
    else guide+='空心只表示清单中未列出。';
  }
  if(form==='nest'&&facts.groups?.conditions){
    guide+='在标有「列出」的每个色块里找';
    if(facts.groups.conditions.includes('unlisted'))guide+='，跳过「未列」的色块和它的内层';
    guide+='。';
  }
  if(!live&&(lens==='subsetOf'||lens==='supersetOf'))guide+='方框标参照组，下划线标结果。清单相同也计入。';
  if(facts.sources&&form==='clippings'&&facts.sources.links.length)guide+='下方按更正顺序列出原话和改后的写法。';
  if(facts.sources&&lens!=='source')guide+=live?'收齐后再核对。':'只核对所给原文，实际安排请向发布方确认。';
  if(facts.rates&&lens!=='source'){
    const labels=rateLabels(facts.rates.kind);
    guide=form==='spread'?(lens==='countRate'?'从中线向两侧读，左右各用一把标尺。':'横条越长，'+labels[lens as RateLens]+'越'+(lens==='rate'?'高。':'多。')):
      (lens==='countRate'?'上、下排分开比较，点位越高，数值越大。':'点位越高，数值越大。');
    if(lens==='rate'||lens==='countRate')guide+=labels.rate+' = '+labels.count+' ÷ '+labels.base+'。';
    const rows=facts.rates.rows;
    const metrics=rateMetrics(lens as RateLens);
    if(metrics.some(m=>rows.some(row=>row[m]===0)))guide+='空心标记表示 0。';
    if(!live&&metrics.some(m=>{
      const values=rows.filter(row=>row[m]!==null).map(row=>row[m]!).sort((a,b)=>b-a);
      return values.some((value,i)=>i>0&&value!==values[i-1]&&values[i-1]-value<values[0]*.01);
    }))guide+='有些标记很接近，细微差别请核对数字。';
    if(live)guide+='收齐后再比较。';
  }
  if(facts.events&&facts.shared){
    const span=Math.max(...facts.events.map(e=>e.end))-Math.min(...facts.events.map(e=>e.start));
    const place=lens==='venue'||lens==='originalVenue';
    guide=(form==='timetable'?'从上往下读时间。':'从左往右读时间。')+
      (place?'斜纹标出同时使用同一地点的时段。':'斜纹标出两场或多场活动的共同时间。');
    if(facts.shared.some(s=>shortOverlap(s,span)))guide+='菱形提示短暂交叠，大小不表示时长。';
  }
  if(form==='doors'&&facts.requirements!.length>1)
    guide='敞开表示全部满足，门闩表示有缺项，虚线门表示还不能确定。逐项看，勾表示有，横线表示没有，问号表示待确认。';
  if(lens==='voices'&&form==='notation')guide='按发言顺序读原话，右侧注明是否找到明确前提。';
  if(lens==='conditions'&&form==='portraits')guide='剪影对应发言人。带折角的发言含有明确前提，原话中用黄色标出。';
  if(lens==='echo'){
    const symbol=markNames[facts.symbol!];
    guide=(form==='scroll'?'从左到右，每个山尖对应一句，高度与字数成正比。':'一格一句，场景为写意。')+symbol+'标出含「'+motif+'」的句子。';
    if(facts.occurrences!.some(indices=>indices.length>1))
      guide+='小点按字排列，菱形标出原词的起点。';
  }
  if(live&&subject==='lists')guide=lines.length===1?'等第二份清单到齐，再核对同名项。':'两份清单已到，等待提交。';
  return {...facts,...(block.origin?{origin:block.origin}:{}),subject,lines,lens,lenses,form,forms,goal,question:goal.question,recommendation,guide,
    summary:live?'':summary,selected:live?[]:selected};
}

/** Compare the same facts. A form comparison changes only the encoding.
 * A lens comparison keeps the original records, including missing evidence. */
export function alternateReading(block:BlockSpec,change:'lens'|'form',view:ReadingView={}):ReadingPlan|undefined{
  const p=planReading(block,view);
  if(!p||p.lens==='source')return;
  const common={motif:p.motif,anchor:p.directions?.anchor,emphasis:p.emphasis,rank:p.rank};
  if(change==='form'){
    const form=p.forms.find(f=>f!==p.form);
    return form?planReading(block,{...common,...(p.groups?groupFilter(p.groups.query):{}),lens:p.lens,form,change:p.change}):undefined;
  }
  if(change!=='lens')return;
  const pairs:Partial<Record<ReadingLens,ReadingLens>>={
    exactly:'atLeast',atLeast:'exactly',allGroups:'unique',unique:'allGroups',partial:'allGroups',containment:'partial',
    onlyIn:'together',together:'onlyIn',except:'together',pairDifference:'together',member:'membership',
    membership:'allGroups',subsetOf:'supersetOf',supersetOf:'subsetOf',
    agreement:p.sources?.outlier===undefined?'withdrawn':'outlier',outlier:'agreement',withdrawn:'agreement',
    count:'rate',rate:'count',countRate:'rate',base:'count',
    difference:'intersection',intersection:'difference',firstOnly:'secondOnly',secondOnly:'firstOnly',
    overlap:'originalVenue',rain:'venue',wetOverlap:'venue',venue:'originalVenue',originalVenue:'venue'
  };
  const wanted=pairs[p.lens];
  const lens=p.lens==='overlap'&&p.lenses.includes('venue')&&!p.lenses.includes('originalVenue')?'venue':
    p.lens==='venue'&&!p.lenses.includes('originalVenue')?'overlap':wanted&&(p.groups||p.lenses.includes(wanted))?wanted:p.lenses.find(l=>l!==p.lens&&l!=='source');
  // Build a fresh view so an explicitly selected form can't leak across questions.
  const {form,degree,include,exclude,member,...source}=block;
  const next=p.groups?.query;
  return lens?planReading(source,{...common,lens,
    ...(next?.degree?{degree:next.degree}:{}),...(next?.include?{include:next.include}:{})}):undefined;
}
