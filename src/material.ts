import { listFocus, listQuestion, readList } from './reading-lists.js';
import { directionLines, anchorOf } from './reading-direction.js';
import { optionLines, requirementsOf } from './reading-options.js';
import { planReading, readEvent, readSpeech, hasSpeakerLabel, validMotif, isGlyph, readingLimit, lineLimit,
  readingForms, type ReadingBlock, type ReadingForm, type ReadingSubject, type ReadingLens, type ReadingView } from './reading.js';

export type MaterialInput={subject:ReadingSubject; text:string;requirements?:string[]; origin?:'draft'} & ReadingView;
const sentence=/[^。！？!?\n]+[。！？!?]*[”」』’]*/gu;
const line=/[^。；;\n]+[。；;]*[”」』’]*/gu;
const strip=(t:string)=>t.trim().replace(/^[•*]\s+|^[-+]\s+|^\d{1,2}[.、]\s*/u,'').trim();
const ticks=(s:string)=>(s.match(/\d{1,2}[:：]\d{2}/gu)??[]).length;
const quoted=(s:string)=>s.match(/[「“『"]([^「」“”『”』"\n]{1,12})[」”』"]/u)?.[1];

function intent(q:string,subject?:ReadingSubject):ReadingLens|undefined {
  if(/(?:看|读|核对|展示)(?:这段短文|这份日程|这组发言|这些选项|这组方位|这组公告)?原文|查看原句|看原句|^原文$/u.test(q))return 'source';
  if(/哪(?:一)?条.{0,9}更正|哪份公告|查看修订|看更正过程|逐条核对|修改了几次|更正了几次|版本变化|对照公告|更正记录/u.test(q))return 'history';
  if(/(?:更正|改期|调整|变更|修订|勘误|改动)后|(?:应该|以|现在|目前).{0,6}(?:哪|几点|几号|周几).{0,7}(?:为准|安排)|改到什么时候|最终.{0,8}(?:哪天|哪一天|时间|几号|几点|周几)/u.test(q))return 'current';
  if(/方位|相对位置|参照点|哪个方向|在哪一侧|四周|以.{1,20}为(?:中心|参照|基准|原点)/u.test(q)||subject==='directions'&&anchorOf(q))
    return anchorOf(q)||/参照点|四周/.test(q)?'around':'bearings';
  if(/待确认项|哪些条件.{0,8}(?:还需|需要|没写|未知|确认)|哪些.{0,12}(?:要核实|待确认|没写明|信息不全|还需(?:要)?确认|需要确认|要确认|尚未确认)/u.test(q)&&
    (subject==='options'||requirementsOf(q)))return 'gaps';
  if(subject==='options'&&/满足|硬性条件|可以确定|筛选/.test(q)||requirementsOf(q))return 'eligible';
  if(/(?:原计划|原安排|原日程|常规|晴天|没(?:有)?下雨|没(?:有)?雨|不下雨|未下雨).{0,16}(?:共用|场地|地点|冲突)|(?:共用|场地).{0,8}(?:原计划|晴天|正常情况)/.test(q))return 'originalVenue';
  if(/同[一时]+.{0,8}(?:场地|地点)|共用|挤得下|够不够用|容量|容得下|容纳|坐得下|场地冲突|同一场地|场地够/.test(q))return 'venue';
  if(/雨天|下雨|遇雨|如果有雨|改了场地|换地点|哪些活动改|哪些(?:活动)?取消|雨案/.test(q))return 'rain';
  if(/撞(?:场|期|时间)|时间.{0,6}(?:重[合叠]|冲突|相撞|交叉)|重[合叠].{0,6}时间|时段|日程|同时进行|时间安排|时间表|场次冲突|安排.{0,5}冲突|哪.{0,6}场.{0,4}冲突/.test(q)||
     subject==='schedule'&&/重[合叠]|冲突|重合多久|看时间/.test(q))return 'overlap';
  // Don't interpret general questions about a theme or pacing as a count.
  const interpretation=/为什么|原因|含义|意思|用意|寓意|象征|意象|隐喻|作用|情绪|情节|主题|叙事|首尾呼应|写作手法/u.test(q);
  if(!interpretation&&(subject==='passage'&&/^(?:看|换成|看看|按)?(?:节奏|停顿)[。！?？]?$/u.test(q)||
     /(?:句子?|行文|文字|这段话|这段文字|短文|段落).{0,4}(?:节奏|停顿)|句长|长短句|最[长短]的.{0,3}句|哪(?:一|些|几)?句.{0,3}字(?:数)?最[多少]|哪(?:一|些|几)?句.{0,5}[长短]|句子.{0,6}(?:字数|长短)|一字一印|折扇谱/.test(q)))return 'rhythm';
  if(/词语复现|在哪几句|在哪些句|出现在哪|出现了?几次|追踪[「“"『]/.test(q)||
     !interpretation&&/(?:重复|反复)出现/u.test(q)&&/词|字|句|[「“"『]/u.test(q))return 'echo';
  if(/谁.{0,12}(?:前提|条件)|什么(?:前提|条件)|哪些(?:前提|条件)|(?:试行|实施|附带|生效)条件|哪些话.{0,6}条件|哪些发言.{0,6}(?:条件|前提)|标出.{0,6}(?:条件|前提)/.test(q)||
    subject==='voices'&&/前提|条件/.test(q))return 'conditions';
  if(/各方|各自的原话|看原话|原话分别|[三两双几]方|谁.{0,6}(?:说|支持|反对|担心)|(?:观点|立场|发言|意见|看法|各自).{0,8}(?:不同|一样|对比|分别|分歧)|会议纪要|议事记录|发言人|(?:对比|比较|整理|看看|梳理).{0,10}(?:立场|原话|看法|发言|观点|意见)/.test(q))return 'voices';
}
function lengthFocus(q:string){
  const longer=/最长|字数最多|字最多/.test(q),shorter=/最短|字数最少|字最少/.test(q);
  return longer===shorter?undefined:longer?'longest':'shortest';
}
const subjectsByLens:Partial<Record<ReadingLens,ReadingSubject>>={
  originalVenue:'schedule',current:'revisions',history:'revisions',bearings:'directions',around:'directions',eligible:'options',gaps:'options',venue:'schedule',rain:'schedule',overlap:'schedule',echo:'passage',rhythm:'passage',voices:'voices',conditions:'voices'
};
const formNames=Object.entries(readingForms) as [ReadingForm,string][];
export function requestedForm(q:string):ReadingForm|undefined {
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

export function materialBlock({text,subject,lens,form,motif,anchor,requirements,emphasis,origin}:MaterialInput):ReadingBlock|undefined{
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
  const block:ReadingBlock={type:'reading',subject,items,...(origin?{origin}:{}),...(emphasis?{emphasis}:{}),...(anchor?{anchor}:{}),...(requirements?{requirements}:{}),...(lens?{lens}:{}),...(form?{form}:{}),...(motif?{motif}:{})};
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
const rainQuery=(q:string)=>/雨天|下雨|遇雨|如果有雨|雨案|雨后/.test(q);
const ask=(s:string)=>!ticks(s)&&!!s&&s.length<=135&&
  (/[?？]$|^(?:请|试试|能否|帮我|看|找|追踪|保留原词|哪些?|有[何没]|画|标出|对比|分析|比较|梳理|展示|读一读|判断|按|用|以|从|站在|围绕|说说|更正|最终|现在|逐条|(?:这|那)段|谁|如果下雨|下雨|雨天|日程)/u.test(s)||!!requestedForm(s)||!!requirementsOf(s));
function separate(question:string){
  const text=question.replace(/\r\n?/g,'\n').trim();
  const rows=(text.match(sentence)??[]).map(s=>s.trim()).filter(Boolean);
  const last=rows.at(-1)??'',first=rows[0]??'';
  const prefix=text.match(/^([^：:\n。！？；;]{2,75})[：:]\s*([\s\S]+)$/u);
  // A heading can itself look like a short request. A separate, explicit
  // question at the end takes priority over such a heading.
  if(prefix&&rows.length>2&&ask(last)&&intent(last))
    return {query:last,raw:text.slice(0,text.lastIndexOf(last)).trim()};
  if(prefix&&ask(prefix[1])&&intent(prefix[1])&&!/\d$/.test(prefix[1])&&!/^日程(?:表)?$/u.test(prefix[1]))
    return {query:prefix[1],raw:prefix[2]};
  if(ticks(last)>=2){
    const split=last.match(/[，,]\s*([^，,。]+[。？?]?)$/u);
    if(split&&ask(split[1])&&intent(split[1]))
      return {query:split[1],raw:text.slice(0,text.lastIndexOf(last)+split.index!).trim()};
  }
  if(rows.length>2&&/^(?:依据|根据|原文|证据|请(?:同时|一并)?说明依据)/u.test(last)&&ask(rows.at(-2)!)&&intent(rows.at(-2)!)){
    const pos=text.lastIndexOf(rows.at(-2)!,text.lastIndexOf(last)-1);
    return {query:text.slice(pos),raw:text.slice(0,pos).trim()};
  }
  if(ask(last)&&intent(last))return {query:last,raw:text.slice(0,text.lastIndexOf(last)).trim()};
  if(ask(first)&&intent(first))return {query:first,raw:text.slice(first.length).trim()};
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

export type ReadingMatch = {block:ReadingBlock; source:'question'|'answer'};
/** Select only when the task and the complete source agree. The parser does
 * not select fragments from unsupported prose to make a more persuasive picture. */
export function readingFromQuestion(question:string,answer=''):ReadingMatch|undefined{
  if(!question||question.length>12000||answer.length>12000||/~~~|\x60\x60\x60/.test(question+answer))return;
  if(readingDraft(question))return;
  const pair=listQuestion(question);
  if(pair){
    const {lines,lens,query}=pair;
    const form=lens==='source'?undefined:requestedForm(query);
    const block:ReadingBlock={type:'reading',subject:'lists',lens,items:lines.map(text=>({text})),...(form?{form}:{})};
    return planReading(block)?{block,source:'question'}:undefined;
  }
  const {raw,query}=separate(question);
  const lens=intent(query);
  const subject=(lens&&subjectsByLens[lens])||(lens==='source'?
    (/短文原文/.test(query)?'passage':/发言原文/.test(query)?'voices':/日程原文/.test(query)?'schedule':
     /选项原文/.test(query)?'options':/方位原文/.test(query)?'directions':/公告原文/.test(query)?'revisions':undefined):undefined)||(ticks(raw)>=4?'schedule':undefined);
  if(!subject||subject==='passage'&&(/增长率|柱状图|销售|销量|股价|趋势图|成交额|生产节奏|心率|播放量|客流|收入|销售额|心跳|音乐节奏|舞步|旋律节奏|运动节奏|学习节奏|游戏节奏|代码/.test(query)||
      /\d+\s*(?:元|%|％|万|次|人|小时|分钟|公里|件|kg|km)/u.test(raw)&&!/句|短文|段落|散文|原词|字数|文中|意象/.test(query)))return;
  // A question about a topic is not a passage. Require user-supplied text
  // for literary readings so a model's discussion won't become a quotation.
  const provider=!raw&&!!answer&&subject!=='passage'&&subject!=='revisions';
  const text=leadIn(provider?answer.trim():raw,subject);
  if(!text||subject==='schedule'&&ticks(text)<4)return;
  if(subject==='passage'&&!/句|短文|散文|段落|行文|写作|叙事|意象/u.test(query)&&
    /歌曲|跑步|鼓点|节拍|一首歌|这首歌|旋律|工作节奏/.test(text))return;
  const motif=subject==='passage'?motifOf(query,text.match(sentence)??[]):undefined;
  if(lens==='echo'&&!motif)return;
  const requested=requestedForm(query);
  const requirements=subject==='options'?requirementsOf(query):undefined;
  const anchor=subject==='directions'?anchorOf(query):undefined;
  const emphasis=lens==='rhythm'?lengthFocus(query):undefined;
  const block=materialBlock({subject,text,lens,motif,requirements,anchor,emphasis});
  if(!block)return;
  const plan=planReading(block)!;
  if(lens==='venue'&&rainQuery(query)&&!plan.rain)return;
  // Use the original rooms unless this question actually mentions rain.
  if(lens==='venue'&&plan.rain&&!rainQuery(query)&&plan.lenses.includes('originalVenue'))block.lens='originalVenue';
  if(requested&&plan.forms.includes(requested))block.form=requested;
  return {block,source:provider?'answer':'question'};
}

/** A non-quantitative comparison should never ask for a numeric unit. */
export const qualitativeQuestion=(q:string)=>/句子|这段(?:文字|话|散文|诗|小说|对话)|意象|叙事|语气|情绪|这篇|节奏|(?:[各三两双]方|双方的).{0,10}(?:看法|立场|观点|分歧)|观点|立场|意见|前提条件|时间重叠|日程安排|活动安排|雨天安排|共用场地|更正公告|更正通知|相对位置|方位|必须具备|必须有|硬性条件/u.test(q);

export type ReadingFollowUp=
  |{action:'apply'|'inspect';spec:{blocks:[ReadingBlock]};summary:string}
  |{action:'clarify';reason:string}|{action:'pass'};

export function planReadingFollowUp(block:ReadingBlock,q:string,current:ReadingView={}):ReadingFollowUp{
  const ask=q.trim().replace(/[。！?!？]+$/u,'');
  const previous=planReading(block,current);
  const pass={action:'pass'} as const;
  if(!previous||!ask||q.length>280||/[\n]|仅用文字|只用文字|不要画|翻译|改写|续写|总结|帮我写|联网|搜一下|天气预报/.test(ask))return pass;
  const {subject,lines}=previous;
  const items=lines.map(text=>({text}));
  const next:ReadingBlock={type:'reading',subject,items,lens:previous.lens,
    ...(previous.origin?{origin:previous.origin}:{}),
    ...(previous.emphasis?{emphasis:previous.emphasis}:{}),
    ...(previous.directions?{anchor:previous.directions.anchor}:{}),
    ...(previous.requirements?{requirements:previous.requirements}:{}),
    ...(block.id?{id:block.id}:{}),...(previous.motif?{motif:previous.motif}:{})};
  const clarify=(reason:string)=>({action:'clarify' as const,reason});
  let edited=false;
  const slot=/^(?:请)?(?:把|将)?(.{1,32}?)(?:的)?(?:时段|时间)?(?:改成|改到|改为|调到|挪到|换成)\s*(\d{1,2}[:：]\d{2}\s*[-~～—–至到]\s*\d{1,2}[:：]\d{2})$/u.exec(ask);
  const replace=/^(?:请)?(?:把|将)?第([一二三四五六七八九十]{1,2}|\d{1,2})(句|条|行)(?:话|发言|记录)?(?:改成|改为|换成)\s*(.+)$/u.exec(ask);
  const insert=subject==='lists'?ask.match(/^(?:请)?(?:把|将)(.+?)(?:加到|放到|加入|添加到)(.+)$/u):null;
  const remove=subject==='lists'?ask.match(/^(?:请)?从(.+?)(?:移除|删去|删除|去掉)(.+)$/u):null;
  if((insert||remove)&&previous.comparison){
    const plain=(s:string)=>s.trim().replace(/^[「“『"]|[」”』"]$/gu,'');
    const name=plain(insert?insert[2]:remove![1]),value=plain(insert?insert[1]:remove![2]);
    const index=previous.comparison.lists.findIndex(l=>l.name===name);
    if(index<0){
      if(!previous.comparison.items.some(item=>item.name===value))return pass;
      return clarify('请用第一行或第二行冒号前的完整清单名。');
    }
    const list=previous.comparison.lists[index],has=list.entries.includes(value);
    if(insert&&has)return clarify('「'+name+'」已经列出了「'+value+'」。');
    if(remove&&!has)return clarify('「'+name+'」里没有这个名称，请核对原文。');
    const entries=insert?[...list.entries,value]:list.entries.filter(x=>x!==value);
    if(!entries.length)return clarify('这会清空一份清单，目前需要两份都有内容的清单。');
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
  }else if(subject==='lists'&&previous.comparison){
    const form=requestedForm(ask);
    const lens=/^(?:请)?(?:核对|查看|看看|看)?(?:这两份清单)?原文$/u.test(ask)?'source':
      listFocus(ask,previous.comparison,true);
    if(!lens&&(!form||!['arches','leaves'].includes(form)||!/^(?:换成|请用|改成|用|切换到|换|看)?(?:套色拱窗|对生叶谱)$/u.test(ask)))return pass;
    if(lens)next.lens=lens;
    else if(previous.lens==='source')next.lens='difference';
    if(form&&next.lens!=='source')next.form=form;
  }else{
    if(ask.length>56||/[？?！!。]|怎么玩|怎么办|怎么做|怎么去|能不能去|去哪里|天气|预报|预警|情感|表达了|象征|反对|支持|态度|同意|期待|有道理|谁对|有没有道理|旅游|机票|出行|详细|结合|解释|预测|写一下|帮我做|排个|另一个|哪个月|股票|股市|代码|音乐|舞蹈|游戏|生产|学习|，.{2,}(?:再|然后|同时|顺便)|以及|并且|为什么|原因|对比上|能否帮|如何安排|推荐|新增|删除|加上|另外|换一天|下周|明天|明年/.test(ask))return pass;
    const form=requestedForm(ask);
    let lens=intent(ask,subject);
    const word=literalIn(ask);
    if(form&&!lens&&!previous.forms.includes(form)){
      lens=previous.lenses.find(candidate=>planReading(block,{...current,lens:candidate,form})?.form===form);
    }
    if(subject==='schedule'&&lens==='venue'){
      if(rainQuery(ask)&&!previous.lenses.includes('rain'))return clarify('这份日程没有雨天安排，请先补充雨天方案。');
      if(!rainQuery(ask)&&previous.lenses.includes('originalVenue')&&!['rain','venue'].includes(previous.lens))lens='originalVenue';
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
    if(!form&&!edited&&lens!=='originalVenue'&&!(word&&lens==='echo')&&!/^(?:更正|逐条|最终|现在|以|从|站在|想看|查看|分别|核对|条件|必须|筛选|待确认|请|能否|换|改|用|找|标|看|那|再|去|读|谁|哪|下雨|如果下雨|雨天|若下雨|有|时[间段]|[共附]用|这些|各方|追踪|句子|原文|日程|场地|活动|共用|复现|这段|试行|是否|重叠|在|发生)/.test(ask))return pass;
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
  if(edited&&next.motif&&!items.some(i=>i.text.includes(next.motif!))){
    delete next.motif;
    if(next.lens==='echo')next.lens='rhythm';
  }
  if(edited&&next.anchor&&!items.some(i=>i.text.includes(next.anchor!)))delete next.anchor;
  const planned=planReading(next);
  if(!planned&&subject==='lists')return clarify('请检查两份清单。每行先写清单名和冒号，用顿号分开，名称不能重复。');
  if(!planned)return clarify(edited?'修改后无法完整读取，请检查原文、活动名称和起止时间。':'当前材料缺少这种读法所需的信息，请核对原文。');
  if(!next.form&&previous.lens===planned.lens&&planned.forms.includes(previous.form))next.form=previous.form;
  return {action:edited?'apply':'inspect',spec:{blocks:[next]},summary:planned.summary||planned.question};
}
