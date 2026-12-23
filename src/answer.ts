import {structureGoal} from './structure-query.js';
import { planReading, type ReadingBlock } from './reading.js';
import type { RateFacts } from './rates.js';
import { groupReply, inspectReading, requestedReading, readingDraft, requestedForm } from './material.js';
import { materializePage } from './data.js';
import { period, readFacts, type Facts } from './facts.js';
import { calculateMetric, requestedMetric, intervalOf, type Metric, type Interval } from './metrics.js';
import { isRate, partTypes, seriesProblem, seriesTypes, sequence } from './relations.js';
import { prefersText, understand, type Decision } from './understand.js';
import { readStructure, structureLines, structureTypes, edgeKey, type Structure } from './structure.js';
import { readStructureFacts } from './structure-facts.js';
import type { BoardSpec, BlockSpec } from './types.js';

export type AnswerContext = {
  question:string;
  metric?:Metric;
  interval?:Interval;
  /** Stable id, required to project one of several candidate series. */
  blockId?:string;
};
export type AnswerPlan = {
  /** Safe to draw. The original page stays in the host's history. */
  spec:BoardSpec;
  decision?:Decision;
  index?:number;
  /** Shown to the reader if a provider contradicted supplied source material. */
  notice?:string;
};

function same(a:Facts,b:Facts,rounded=false) {
  return a.items.length===b.items.length && a.items.every((x,i)=>{
    const y=b.items[i];
    const left=x.label.trim(),right=y.label.trim(),p=period(left),q=period(right);
    if (left!==right && !(p && q && p[0]===q[0] && p[1]===q[1])) return false;
    if ((x.unit??a.unit??'').replace('％','%')!==(y.unit??b.unit??'').replace('％','%')) return false;
    if (x.value===y.value) return true;
    // Reconcile a rounded provider display only when the *entire* series matches
    // the requested calculation. Never round input observations for this check.
    return rounded && !/e/i.test(String(y.value)) &&
      Number(x.value.toFixed(String(y.value).split('.')[1]?.length??0))===y.value;
  });
}
function clarification(spec:BoardSpec, reason:string):AnswerPlan {
  return {spec,decision:{action:'clarify',intent:'compare',source:'data',reason}};
}
function observations(b:BlockSpec):Facts {
  return {items:b.items,unit:b.unit,relation:b.relation,measure:b.measure};
}

function asText(spec:BoardSpec,blocks:BlockSpec[]):BoardSpec {
  const prose=blocks.filter(b=>b.type==='text');
  if (prose.length) return {blocks:prose};
  // When a provider ignored a text-only request, keep its numeric facts readable.
  const text=blocks.flatMap(b=>{
    if(b.type==='reading')return planReading(b)?.lines??[];
    if(seriesTypes.has(b.type!))return b.items.map((x:Record<string,unknown>)=>x.label+' '+x.value+(x.unit??b.unit??''));
    const graph=readStructure(b);
    if(graph)return [...graph.nodes.map(n=>[n.group,n.label,n.note].filter(Boolean).join(' · ')),...structureLines(graph)];
    return [];
  });
  if (!text.length) return spec;
  const paragraphs:BlockSpec[]=[];
  for (const line of text) {
    const last=paragraphs.at(-1);
    if (line.length>800) return spec;
    if (!last || last.text.length+line.length+1>800) paragraphs.push({type:'text',text:line});
    else last.text+='\n'+line;
  }
  return paragraphs.length<=10?{blocks:paragraphs}:spec;
}

// A complete, named graph supplied by the reader is evidence. Match names
// only when the correspondence is one-to-one, and keep the provider's ids,
// notes and original reply available to the host. Never guess across a merge.
function declaredLinks(question:string,b:BlockSpec,g:Structure):{block:BlockSpec;notice:string}|undefined{
  if(b.type!=='diagram'||g.nodes.some(n=>n.group||n.kind)||/补全|补充|新增|纠正|请修改|删除|扩展|优化|推断|改成/.test(question))return;
  const supplied=readStructureFacts(question);
  if(!supplied||supplied.block.nodes.length!==g.nodes.length)return;
  const ids=new Map(g.nodes.map(n=>[n.label,n.id]));
  if(ids.size!==g.nodes.length||supplied.block.nodes.some(n=>!ids.has(n.label)))return;
  const mapped=new Map(supplied.block.nodes.map(n=>[n.id,ids.get(n.label)!]));
  const edges=supplied.block.edges!.map(e=>({...e,from:mapped.get(e.from)!,to:mapped.get(e.to)!}));
  const match=edges.length===g.edges.length&&edges.every(e=>g.edges.some(t=>edgeKey(e)===edgeKey(e.label?t:{...t,label:''})));
  if(supplied.kind===g.kind&&match){
    // The same DAG sent as a generic network still needs its membership
    // semantics for later questions about parents. Keep model annotations.
    if(supplied.block.structure==='tree'&&g.kind==='network'&&!g.sharedParents)
      return {block:{...b,structure:'tree'},notice:'已按提问中的多重归属保留各个上级。'};
    return;
  }
  return {block:{...b,structure:supplied.block.structure,nodes:g.nodes,edges},
    notice:'模型返回的连接与提问不一致。图中已按你的原文连线，请核对回答中的说明。'};
}

// A provider may echo the two columns as a reading, one series or several.
// Use the supplied observations exactly once. Other measures and the host's
// original blocks remain available. A partial response cannot overrule them.
function rateProjection(seed:BlockSpec,facts:RateFacts,blocks:BlockSpec[],live=false){
  const names=new Set(facts.rows.map(row=>row.name));
  const topic=facts.kind==='orders'?/下单|转化|访问|访客/:/报名|到场/;
  const matches=blocks.flatMap((b,i)=>{
    if(b.type==='reading'&&b.subject==='rates'){
      const given=planReading(b,{},live)?.rates;
      return (!given&&live||given?.kind===facts.kind&&given.rows.some(row=>names.has(row.name)))?[i]:[];
    }
    if(!seriesTypes.has(b.type!)||b.relation==='metrics'||!Array.isArray(b.items))return [];
    const title=String(b.title??'').trim();
    if(title&&!topic.test(title)&&!/^(?:各)?(?:渠道|场次|活动|组)(?:表现|比较|对比|数据|情况)?$/u.test(title))return [];
    const labels=new Set<string>();
    for(const row of b.items){
      if(!/^(?:人|%|％)?$/u.test(String(row?.unit??b.unit??'').trim()))return [];
      const label=String(row?.label??'').trim();
      if(names.has(label))labels.add(label);
      else if(!live||!facts.rows.some(r=>r.name.startsWith(label)))return [];
    }
    return live||labels.size===names.size||labels.size>0&&topic.test(title)?[i]:[];
  });
  const index=matches[0]??0;
  const id=matches.length?blocks[index].id:undefined;
  const block=id?{...seed,id}:seed;
  const changed=matches.some(i=>blocks[i].type==='reading'&&
    JSON.stringify(blocks[i].items)!==JSON.stringify(seed.items));
  const merged=matches.some(i=>blocks[i].type!=='reading');
  const notice=changed?'回答里的材料和提问有出入。画布沿用你提供的原文，请对照核实。':
    merged?'同组图表已合并。画布按你提供的人数计算，请核对回答中的说明。':undefined;
  const kept=blocks.filter((_,i)=>!matches.includes(i));
  kept.splice(index,0,block);
  return {blocks:kept,block,index,notice,matched:!!matches.length};
}

/** Interpret one *completed, validated* reply. No requests, no edits to model data.
 * A patch explicitly replaces earlier facts, so it can supersede numbers in the prompt. */
export function planAnswer(spec:BoardSpec, context:AnswerContext, revised=false):AnswerPlan {
  const {question,metric,blockId}=context;
  const blocks=materializePage(spec).blocks??[];
  if (!blocks.length) return {spec};
  if (prefersText(question)) return {spec:asText(spec,blocks),decision:understand({question})};
  if (!metric && !context.interval) {
    const source=!revised&&!blockId?inspectReading(question):undefined;
    if(source&&'action' in source)return {spec:asText(spec,blocks),decision:understand({question})};
    const readers=blocks.flatMap((b,i)=>b.type==='reading'&&(!blockId||b.id===blockId)?[i]:[]);
    // A host may return a reading alongside its prose, even if the question
    // already supplied all the records. Use the input verbatim in this one
    // slot. Do not rewrite history, merge two replies or undo an explicit patch.
    if(source&&(readers.length<=1||source.block.subject==='rates')){
      const decision=understand({question});
      if(decision.action==='render'&&decision.reading){
        if(decision.reading.rates){
          const view=rateProjection(decision.block,decision.reading.rates,blocks);
          if(view.blocks.length>10)return clarification(spec,'画布已满，请先拆分回答。');
          return {spec:{...spec,blocks:view.blocks},index:view.index,decision:{...decision,block:view.block},
            ...(view.notice?{notice:view.notice}:{})};
        }
        if(!readers.length){
          if(blocks.length>=10)return clarification(spec,'画布已满，请先拆分回答。');
          return {spec:{...spec,blocks:[decision.block,...blocks]},index:0,decision};
        }
        const index=readers[0],given=blocks[index];
        const block:BlockSpec={...decision.block,...(given.id?{id:given.id}:{})};
        const changed=given.subject!==block.subject||
          JSON.stringify(given.items?.map((item:{text:string})=>item.text))!==JSON.stringify(decision.reading.lines)||
          JSON.stringify(given.requirements)!==JSON.stringify(block.requirements);
        return {spec:{...spec,blocks:blocks.map((b,i)=>i===index?block:b)},index,decision:{...decision,block},
          ...(changed?{notice:'回答里的材料和提问有出入。画布沿用你提供的原文，请对照核实。'}:{})};
      }
    }
    if(readers.length===1){
      const index=readers[0],given=blocks[index];
      const target=!blockId&&!revised?requestedReading(question,given as ReadingBlock):undefined;
      if(target&&'action'in target)return {spec:asText(spec,blocks),decision:{action:target.action,intent:target.subject,source:'answer',reason:target.reason}};
      const input=target?.block??given,reading=planReading(input);
      if(reading){
        const draft=!blockId&&!revised&&readingDraft(question)===reading.subject;
        const form=draft&&requestedForm(question);
        const block:BlockSpec=draft?{...input,origin:'draft',...(form&&reading.forms.includes(form)?{form}:{})}:input;
        const projection=draft||target?{...spec,blocks:blocks.map((b,i)=>i===index?block:b)}:spec;
        return {spec:projection,index,decision:{action:'render',block,goal:reading.goal,reading:draft?planReading(block):reading,intent:reading.subject,
          source:draft||target?'answer':'data',reason:reading.summary||reading.guide,selected:reading.selected}};
      }
    }
  }
  if (blocks.every(b=>b.type==='text')) {
    const decision=understand({...context,answer:blocks.map(b=>b.text).join('\n')});
    if (decision.action!=='render') return {spec,decision};
    if (decision.reading&&(blockId||revised)) return {spec};
    if (blocks.length>=10) return clarification(spec,'画布已满，请先拆分回答。');
    return {spec:{...spec,blocks:[...blocks,decision.block]},decision,index:blocks.length};
  }
  const graphs=blocks.flatMap((b,i)=>structureTypes.has(b.type!)&&(!blockId||b.id===blockId)?[i]:[]);
  if(graphs.length===1&&!metric&&!blocks.some(b=>seriesTypes.has(b.type!)&&(!blockId||b.id===blockId))){
    const index=graphs[0],block=blocks[index];
    const g=readStructure(block,{question});
    if(g&&!revised&&!blockId){
      const correction=declaredLinks(question,block,g);
      if(correction){
        const {block:fixed,notice}=correction;
        const intent=readStructure(fixed)!.kind;
        return {spec:{...spec,blocks:blocks.map((b,i)=>i===index?fixed:b)},index,notice,
          decision:{action:'render',block:fixed,intent,...structureGoal(intent,fixed,question),source:'question',reason:notice}};
      }
    }
    if(g)return {spec,index,decision:{action:'render',block,source:'data',intent:g.kind,...structureGoal(g.kind,block,revised||blockId?'':question),
      reason:g.caution??(g.kind==='flow'?'沿动作的先后和去向阅读。':g.kind==='tree'?'按归属查看层级。':'查看每对参与者之间的联系。')}};
  }
  const candidates=blocks.flatMap((b,i)=>seriesTypes.has(b.type!) && (!blockId || b.id===blockId) ? [i] : []);
  const wanted=metric??requestedMetric(question);
  if (blockId && !candidates.length) return clarification(spec,'找不到指定的数值区块，请确认区块 ID。');
  if (candidates.length!==1) return wanted && candidates.length>1 ?
    clarification(spec,'有多组数值，请先指定要比较的那一组。') : {spec};
  const index=candidates[0], b=blocks[index];
  if (b.items.some((x:Record<string,unknown>)=>x.note || x.target!==undefined) || b.relation==='metrics') return {spec};

  // The prompt can reveal an independent rate even if the model omitted its name.
  const rate=isRate([question,b.title].join(' ')) && /[%％]/.test(b.unit??b.items[0]?.unit??'');
  if (rate && (!wanted || partTypes.has(b.type!)) && (!b.measure || b.measure==='value')) {
    const tagged={...b,measure:'rate'};
    if (partTypes.has(b.type!) && seriesProblem(tagged)) tagged.type='columns';
    blocks[index]=tagged;
    spec={...spec,blocks};
  }
  if (!wanted && (!['trend','columns','chart','heatmap'].includes(b.type!) ||
      !sequence(b.items).timed || b.measure && b.measure!=='value')) return {spec};
  let data=observations(b);
  const source = revised ? undefined : readFacts(question);
  if (source===null) return clarification(spec,'提问中的记录不完整，先核对数据再计算。');
  const differs=source && !same(source,data);
  if (source && differs) {
    // The model may already have sent the requested series. Never difference it again.
    const kind=requestedMetric(question);
    const check=kind && kind!=='ambiguous' && calculateMetric(source,kind,context.interval??intervalOf(question));
    if (!check || !check.ok || !check.analysis.computed ||
        !same({items:check.analysis.points,unit:check.analysis.unit},data,kind==='growthRate'))
      return clarification(spec,'提问和图中记录不一致，已保留原图，请核对数值和单位。');
    data=source;
  }
  if (source?.measure && !data.measure) data.measure=source.measure;
  if (!wanted && !source && !data.measure) return {spec};
  if (wanted && !source && !revised && !data.measure && wanted!=='value' && wanted!=='ambiguous' && !metric) {
    return clarification(spec,'无法确认图中是原始值还是已计算的变化，已保留原图。');
  }
  const decision=understand({...context,data});
  if (decision.action!=='render') return {spec,decision,index};
  if (differs || decision.displayedMetric && decision.displayedMetric!=='value') {
    blocks[index]={...decision.block,...(b.id?{id:b.id}:{})};
    spec={...spec,blocks};
  } else if (decision.block.focusRows || decision.block.focus) {
    const focus=decision.block.focusRows ? {focusRows:decision.block.focusRows} : {focus:decision.block.focus};
    // A saved image of the raw series should explain why the marked point
    // need not be its peak. Preserve captions already supplied by the host.
    const caption=decision.block.focusRows && b.note==null && decision.block.note &&
      ['columns','trend','chart','heatmap'].includes(b.type!) ? {note:decision.block.note} : {};
    const projected={...b,...focus,...caption};
    // Row overrides take precedence in every renderer, including PNG.
    if(!revised&&!blockId&&decision.block.focus&&!decision.block.focusRows)delete projected.focusRows;
    blocks[index]=projected;
    spec={...spec,blocks};
  }
  if (source) decision.source='question';
  return {spec,decision,index};
}

/** A date scaffold is explicit evidence about order, never a series of zeroes. */
export function questionPeriods({question:q,metric,blockId,interval}:AnswerContext):string[]|undefined {
  if(blockId||interval||metric&&metric!=='value'||prefersText(q)||readFacts(q)!==undefined||
    !/趋势|走势|折线图|柱[状形]图|时间序列|按[周月日季].{0,6}画/.test(q)||
    /占比|步骤|流程|时间线|预测区间|百分比|增长率|增量|[、，,]\s*[+\-]?\d/.test(q))return;
  const matches=[...q.matchAll(/(?:周|星期)([一二三四五六日天])\s*(?:到|至|–|~|～|-)\s*(?:周|星期)([一二三四五六日天])|(?<![\d一二三四五六七八九十])([\d一二三四五六七八九十]{1,2})月?\s*(?:到|至|–|~|～|-)\s*([\d一二三四五六七八九十]{1,2})月|Q([1-4])\s*(?:到|至|–|~|～|-)\s*Q([1-4])/gi)];
  if(matches.length!==1)return;
  const [,a,b,c,d,e,f]=matches[0];
  const label=(i:number)=>a?'周'+'一二三四五六日'[i-1]:c?i+'月':'Q'+i;
  const start=period(a?'周'+a:c?c+'月':'Q'+e)?.[1],end=period(a?'周'+b:c?d+'月':'Q'+f)?.[1];
  if(!start||!end||end<=start||end-start>11)return;
  return Array.from({length:end-start+1},(_,i)=>label(start+i));
}

/** A provisional drawing of facts explicitly supplied by the user. Kept out of
 * the model transcript and the committed page, even on retry or cancellation. */
export function questionPreview(context:AnswerContext) {
  if(context.blockId)return;
  const d=understand({question:context.question,metric:context.metric,interval:context.interval});
  if(d.action==='render'&&d.source==='question'&&d.reading)return d.reading.form===d.reading.forms[0]?d.block:{...d.block,form:d.reading.form};
  if(d.action==='render'&&d.source==='question'&&structureTypes.has(d.block.type!))return d.block;
  if(d.action!=='render'||d.source!=='question'||d.intent==='metrics'||!seriesTypes.has(d.block.type!)||
    !Array.isArray(d.block.items)||d.block.items.length<2||d.block.relation==='metrics')return;
  const {note,focusRows,focus,...block}=d.block;
  return block;
}

/** Do not shrink a seven-day input preview back to one point as its matching
 * echo arrives. Yield to the actual answer on disagreement or completion. */
export function keepQuestionPreview(seed:BlockSpec,spec:BoardSpec):BoardSpec|undefined {
  const blocks=spec.blocks?.slice()??[];
  if(seed.type==='reading'){
    if(seed.subject==='rates'){
      const facts=planReading(seed)?.rates;
      if(!facts)return;
      const view=rateProjection(seed,facts,blocks,true);
      return view.blocks.length<=10?{...spec,blocks:view.blocks}:undefined;
    }
    const readers=blocks.flatMap((b,i)=>b.type==='reading'?[i]:[]);
    if(!readers.length&&blocks.length<10)return {...spec,blocks:[seed,...blocks]};
    if(readers.length===1){
      const i=readers[0];
      blocks[i]={...seed,...(blocks[i].id?{id:blocks[i].id}:{})};
      return {...spec,blocks};
    }
    return;
  }
  if(structureTypes.has(seed.type!)){
    if(blocks.every(b=>b.type==='text'))return {blocks:[seed,...blocks]};
    const i=blocks.findIndex(b=>structureTypes.has(b.type!));
    if(i<0||blocks.some((b,j)=>i!==j&&b.type!=='text'))return;
    const given=readStructure(seed)!;
    const current=readStructure(blocks[i],{live:true});
    // Keep a complete explicit prompt visible while the same nodes are
    // echoed. Yield to any new label, note, link, direction or changed kind.
    if(current){
      if(current.kind!==given.kind||current.nodes.length>given.nodes.length||
        current.nodes.some(n=>n.note||n.group||!given.nodes.some(x=>x.label===n.label)))return;
      const lines=structureLines(given);
      if(structureLines(current).some(x=>!lines.includes(x))||
         current.edges.length>=given.edges.length&&current.nodes.length>=given.nodes.length)return;
    }
    blocks[i]={...seed,id:blocks[i].id};
    return {...spec,blocks};
  }
  const charts=blocks.flatMap((b,i)=>seriesTypes.has(b.type!)?[i]:[]);
  if(charts.length>1||blocks.some(b=>b.type&&b.type!=='text'&&!seriesTypes.has(b.type)))return;
  if(!charts.length)return {blocks:[seed,...blocks]};
  const i=charts[0],b=blocks[i];
  if(b.dataRef||b.relation==='metrics')return;
  const items=Array.isArray(b.items)?b.items.filter(r=>Number.isFinite(r?.value)&&r?.label):[];
  if(items.length>=seed.items.length || items.some((r,j)=>r.label!==seed.items[j].label||
    r.value!==seed.items[j].value||(r.unit??b.unit)!=null&&(r.unit??b.unit)!==(seed.items[j].unit??seed.unit)))return;
  blocks[i]=seed;
  return {...spec,blocks};
}

/** One planner per response. The prefix may grow but may never announce an extremum. */
export function previewPlanner(context?:AnswerContext):(spec:BoardSpec)=>BoardSpec {
  if (!context) return spec=>spec;
  const {question,metric,blockId}=context;
  const sourceIntent=!metric&&!context.interval&&!blockId?inspectReading(question):undefined;
  if (prefersText(question)||sourceIntent&&'action'in sourceIntent) return spec=>({blocks:spec.blocks?.filter(b=>b.type==='text')});
  if(sourceIntent?.block.subject==='rates'){
    const seed=sourceIntent.block,facts=planReading(seed)?.rates;
    if(facts)return spec=>{
      const view=rateProjection(seed,facts,spec.blocks??[],true);
      return view.matched?{...spec,blocks:view.blocks}:spec;
    };
  }
  const wanted=metric??requestedMetric(question);
  if (!wanted || wanted==='value' || wanted==='ambiguous'){
    if(!question||metric||context.interval||blockId||sourceIntent)return spec=>spec;
    return spec=>{
      const blocks=spec.blocks??[];
      if(blocks.length&&blocks.length<10&&blocks.every(b=>b.type==='text')&&!readingDraft(question)){
        const reading=groupReply(question,blocks.map(b=>b.text).join('\n'),true);
        if(reading)return {...spec,blocks:[...blocks,reading]};
      }
      const readers=blocks.filter(b=>b.type==='reading');
      if(readers.length!==1)return spec;
      const target=requestedReading(question,readers[0] as ReadingBlock,true);
      if(!target)return spec;
      if('action'in target)return {...spec,blocks:blocks.filter(b=>b!==readers[0])};
      return {...spec,blocks:blocks.map(b=>b===readers[0]?target.block:b)};
    };
  }
  const source=readFacts(question);
  return spec=>{
    const blocks=spec.blocks?.slice()??[];
    const selected=blocks.flatMap((b,i)=>seriesTypes.has(b.type!) && (!blockId || b.id===blockId) ? [i] : []);
    if (selected.length!==1) return spec;
    const i=selected[0], b=blocks[i];
    if (b.dataRef!==undefined || b.relation==='metrics' || !Array.isArray(b.items)) return spec;
    const items=[];
    for (const row of b.items) {
      if (!Number.isFinite(row?.value) || typeof row.label!=='string' || !row.label.trim()) break;
      items.push(row);
    }
    const data={...observations(b),items};
    const known = source ? same({...source,items:source.items.slice(0,items.length)},data) :
      source!==null && (b.measure==='value' || b.measure==='rate' || b.measure===wanted || !!metric);
    const plan=known && items.length>=2 && understand({...context,data});
    if (plan && plan.action==='render' && plan.analysis) {
      const {note:_,focusRows:__,...chart}=plan.block;
      blocks[i]={...chart,id:b.id};
    } else blocks[i]={type:'columns',id:b.id,items:[]};
    return {...spec,blocks};
  };
}
