import { materializePage } from './data.js';
import { period, readFacts, type Facts } from './facts.js';
import { calculateMetric, requestedMetric, intervalOf, type Metric, type Interval } from './metrics.js';
import { isRate, partTypes, seriesProblem, seriesTypes, sequence } from './relations.js';
import { prefersText, understand, type Decision } from './understand.js';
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
  const text=blocks.flatMap(b=>seriesTypes.has(b.type!) ?
    b.items.map((x:Record<string,unknown>)=>x.label+' '+x.value+(x.unit??b.unit??'')) : []);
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

/** Interpret one *completed, validated* reply. No requests, no edits to model data.
 * A patch explicitly replaces earlier facts, so it can supersede numbers in the prompt. */
export function planAnswer(spec:BoardSpec, context:AnswerContext, revised=false):AnswerPlan {
  const {question,metric,blockId}=context;
  const blocks=materializePage(spec).blocks??[];
  if (!blocks.length) return {spec};
  if (prefersText(question)) return {spec:asText(spec,blocks),decision:understand({question})};
  if (blocks.every(b=>b.type==='text')) {
    const decision=understand({...context,answer:blocks.map(b=>b.text).join('\n')});
    if (decision.action!=='render') return {spec,decision};
    if (blocks.length>=10) return clarification(spec,'画布已满，请先拆分回答。');
    return {spec:{...spec,blocks:[...blocks,decision.block]},decision,index:blocks.length};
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
    blocks[index]={...b,...focus,...caption};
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
  if(d.action!=='render'||d.source!=='question'||d.intent==='metrics'||!seriesTypes.has(d.block.type!)||
    !Array.isArray(d.block.items)||d.block.items.length<2||d.block.relation==='metrics')return;
  const {note,focusRows,focus,...block}=d.block;
  return block;
}

/** Do not shrink a seven-day input preview back to one point as its matching
 * echo arrives. Yield to the actual answer on disagreement or completion. */
export function keepQuestionPreview(seed:BlockSpec,spec:BoardSpec):BoardSpec|undefined {
  const blocks=spec.blocks?.slice()??[];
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
  if (prefersText(question)) return spec=>({blocks:spec.blocks?.filter(b=>b.type==='text')});
  const wanted=metric??requestedMetric(question);
  if (!wanted || wanted==='value' || wanted==='ambiguous') return spec=>spec;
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
