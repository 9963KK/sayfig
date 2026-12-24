import { plannedRows, emptyReading } from './chat/reading-preview.js';
import { readingView } from './reading-composition.js';
import {groupFilter} from './groups.js';
import { planReading, type ReadingView, type ReadingPlan } from './reading.js';
import { readingControls } from './chat/reading-controls.js';
// Registration must survive bundlers that remove imports referenced only by types.
import './element.js';
import type { GenBoard, ImageOptions, DownloadOptions } from './element.js';
import { resolvePage, type PageResult } from './page.js';
import { materializePage } from './data.js';
import { startStream, type BoardStream, type StreamOptions } from './stream.js';
import { consumeSSE, type SSEOptions } from './sse.js';
import type { BoardSpec, PageInput } from './types.js';
import { draw, editions, editionCSS, editionIds } from './chat/editions.mjs';
import { emptyTimeline } from './chat/plates.mjs';
import { esc } from './text.js';
import { styleBoard } from './chat/graphics.mjs';
import { chartNames, chartOptions } from './chat/charts.mjs';
import { planAnswer, previewPlanner, questionPreview, questionPeriods, keepQuestionPreview, type AnswerContext, type AnswerPlan } from './answer.js';
import { sequence, seriesTypes } from './relations.js';
import { period } from './facts.js';
import { prefersText } from './understand.js';
import type { Metric } from './metrics.js';
import type { StructureTrace } from './structure-query.js';
import { bindStructure } from './structure-figure.js';
import { readStructure } from './structure.js';
import { structureNames } from './structure-plan.js';
import type { CompositionOptions, CompositionPlan } from './composition.js';

export { planAnswer, type AnswerContext, type AnswerPlan };

export type { ImageOptions, DownloadOptions, BoardSpec, PageInput, PageResult, BoardStream };
export type ChartType = keyof typeof chartNames;
export type ArtStyle = keyof typeof editions;
export interface ChartView { chart?: ChartType; style?: ArtStyle; trace?: StructureTrace; reading?: ReadingView }
export interface MessageOptions extends ChartView {
  /** Opt in to choosing a composition automatically. Manual styles always use the same checks. */
  composition?: Pick<CompositionOptions,'task'|'whole'> & {
    auto?:boolean;
    /** Draw names without numbers on supported illustrations. */
    showValues?:boolean;
  };
  /** Opt in to local planning. The default remains a plain renderer. */
  context?: AnswerContext;
  /** On a new message, preview complete user-provided records before a model replies. */
  previewQuestion?:boolean;
  /** Restore per-block choices alongside a saved message. */
  views?: ChartView[];
  /** Disable the built-in selects and download button for custom host controls. */
  controls?: boolean;
  /** Pin the default colours for a page that ignores the system colour scheme. Defaults to 'auto', which follows the system. */
  scheme?: 'auto' | 'light' | 'dark';
  onViewChange?(index:number, view:ChartView):void;
  onError?(error:unknown):void;
}
export interface MessageStreamOptions extends StreamOptions {
  /** Reserve known time slots for this response only. No values are inferred. */
  periods?: readonly string[];
}

function knownPeriods(labels?:readonly string[]){
  if(!Array.isArray(labels)||labels.length<2||labels.length>12||
     !Array.from(labels).every(label=>typeof label==='string'&&label.length<=40&&period(label)))return;
  const slots=sequence(labels.map(label=>({label})));
  if(!slots.timed||slots.problem||new Set(labels.map(label=>period(label)![1])).size!==labels.length)return;
  return labels.slice();
}

export interface ChatMessage {
  readonly board: GenBoard;
  /** Original model data, independent of client-side style and chart preferences. */
  readonly snapshot: BoardSpec | null;
  /** Visible data before chart/art preferences. May include a locally calculated series. */
  readonly plan: AnswerPlan | null;
  /** Index-aligned with plan.spec.blocks, null for plain text. Committed decisions only. */
  readonly compositions: (CompositionPlan|null)[];
  /** Index-aligned, including the applied focus and form. No provisional conclusions. */
  readonly readings: (ReadingPlan|null)[];
  setMetric(metric?:Metric): void;
  render(input: PageInput): PageResult | null;
  begin(options?: MessageStreamOptions): BoardStream;
  consume(response: Response, options?: MessageStreamOptions & SSEOptions): Promise<PageResult | null>;
  setView(block: number | string, view: ChartView): void;
  toPNG(options?: ImageOptions): Promise<Blob>;
  downloadPNG(options?: DownloadOptions): Promise<void>;
  destroy(): void;
}

function describeStyles(select:HTMLSelectElement,plan:CompositionPlan|null) {
  if(!plan)return;
  const labels:Record<string,string>=plan.structure?{...editions,...structureNames}:editions;
  select.title=plan.reason;
  for(const option of select.options) {
    const match=plan.candidates.find(c=>c.style===option.value);
    option.disabled=!!match&&!match.eligible&&plan.mode!=='fixed';
    option.title=match&&plan.mode!=='fixed'?match.reason:plan.reason;
    option.textContent=option.value==='auto'&&plan.mode==='auto'?'自动 · '+labels[plan.applied]:
      option.selected&&plan.mode==='fallback'?'已保留原图':labels[option.value];
  }
}

function toolbar(board:GenBoard, index:number, types:string[], view:ChartView, plan:CompositionPlan|null,
  change:(v:ChartView)=>void, error?:(e:unknown)=>void, reading=false){
  const container=document.createElement('span');
  container.slot='art-'+index;
  const shadow=container.attachShadow({mode:'open'});
  const css=document.createElement('style');
  css.textContent=`
    :host{display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:wrap;color:var(--gb-fg)}
    select,button{cursor:pointer;color:inherit;background:var(--gb-bg);border:1px solid var(--gb-line);border-radius:16px;font:13px/1.4 system-ui,sans-serif;padding:5px 8px;min-height:32px}
    select:focus-visible,button:focus-visible{outline:2px solid var(--gb-accent);outline-offset:2px}
    [role=status]{font:12px system-ui,sans-serif}
    [role=status]:empty{display:none}`;
  shadow.append(css);
  function menu(label:string,ids:string[],names:Record<string,string>,current:string,selectValue:(id:string)=>void){
    const select=document.createElement('select');
    select.setAttribute('aria-label',label);
    for(const id of ids)select.add(new Option(names[id],id));
    select.value=ids.includes(current)?current:'auto';
    select.onchange=()=>selectValue(select.value);
    shadow.append(select);
    return select;
  }
  if(types.length)menu('图表类型',types,chartNames,view.chart??'auto',id=>change({chart:id as ChartType}));
  const ids=plan?.structure?['auto',...plan.candidates.map(c=>c.style),'original']:editionIds;
  if(!reading)describeStyles(menu('艺术风格',ids,editions,view.style??'auto',id=>change({style:id as ArtStyle})),plan);
  const save=document.createElement('button');
  save.type='button';
  save.textContent='↓ PNG';
  save.setAttribute('aria-label','下载 PNG 图片');
  const status=document.createElement('span');
  status.setAttribute('role','status');
  save.onclick=async()=>{
    status.textContent='';
    save.disabled=true;
    try{await board.downloadPNG({block:index,filename:'sayfig-'+(index+1)})}
    catch(e){status.textContent='导出失败';error?.(e)}
    finally{save.disabled=false}
  };
  shadow.append(save,status);
  return container;
}

/** Mount exactly one assistant message. The host owns transport, history and authentication. */
export function mountMessage(host:HTMLElement,options:MessageOptions={}):ChatMessage {
  const board=document.createElement('gen-board');
  board.setAttribute('theme','classic');
  if(options.scheme==='light'||options.scheme==='dark')board.setAttribute('scheme',options.scheme);
  styleBoard(board);
  const skin=document.createElement('style');
  skin.textContent=':host{--board-padding:0;--board-gap:17px}'+editionCSS;
  board.shadowRoot!.append(skin);
  host.append(board);
  const unbind=bindStructure(board.shadowRoot!);
  let page:BoardSpec|null=null, active:BoardStream|undefined, disposed=false;
  let views=structuredClone(options.views??[]);
  let plan:AnswerPlan|null=null;
  let compositions:(CompositionPlan|null)[]=[];
  let readings:(ReadingPlan|null)[]=[];
  const readers=new Map<number,ReturnType<typeof readingControls>>();
  let context=options.context && {...options.context};
  let edited=false, incomplete=false;
  const defaults={chart:options.chart??'auto',style:options.style??'auto'};
  const ensure=()=>{if(disposed)throw Error('This message was destroyed')};
  function paint(spec:BoardSpec,final:boolean,dates?:string[]){
    const source=final&&spec.blocks?.some(b=>b.type==='reading')?materializePage(spec):spec;
    const plans=(source.blocks??[]).map((block,i)=>final&&block.type==='reading'?
      planReading(block,views[i]?.reading??options.reading)??planReading(block)??null:null);
    const visible=plans.some(Boolean)?{...source,blocks:source.blocks!.map((block,i)=>{
      const p=plans[i];
      if(!p)return block;
      const {change,degree,include,exclude,member,...base}=block;
      return {...base,...readingView(p)};
    })}:source;
    const result=draw(board,visible,{...defaults,charts:views.map(v=>v?.chart),artwork:views.map(v=>v?.style),traces:visible.blocks?.map((_,i)=>views[i]?.trace??(final&&plan?.index===i?plan?.decision?.trace:undefined)),
      composition:{...options.composition,compact:board.clientWidth>0&&board.clientWidth<530},dates,question:context?.question,decision:final?plan?.decision:undefined,
      target:final?plan?.index:undefined},final);
    if(final){compositions=result;readings=plans}
  }
  function controls(){
    if(options.controls===false)return;
    readers.clear();
    board.replaceChildren();
    if(!plan)return;
    const blocks=materializePage(plan.spec).blocks!;
    board.shadowRoot!.querySelectorAll('.gb > .block').forEach((block,i)=>{
      if(!block.querySelector('slot'))return;
      const reading=readings[i];
      if(reading){
        const ui=readingControls(i,reading,r=>setView(i,{reading:r}));
        readers.set(i,ui);board.append(ui.element);
      }
      const menu=toolbar(board,i,chartOptions(blocks[i]),{...defaults,...views[i]},compositions[i],v=>setView(i,v),options.onError,!!reading);
      board.append(menu);
    });
  }
  function setView(block:number|string,view:ChartView){
    ensure();
    if(active||!plan)throw Error('Wait for a complete answer before switching charts');
    const blocks=materializePage(plan.spec).blocks!;
    const index=typeof block==='number'?block:blocks.findIndex(b=>b.id===block);
    const section=board.shadowRoot!.querySelectorAll('.gb > .block')[index];
    if(!Number.isInteger(index)||!section?.hasAttribute('data-edition'))throw new RangeError('Unknown visual block');
    if(view.style!==undefined&&!editionIds.includes(view.style))throw new RangeError('Unknown art style');
    if(view.chart!==undefined&&view.chart!=='auto'&&!chartOptions(blocks[index]).includes(view.chart))throw new RangeError('Incompatible chart');
    const current=readings[index];
    if(current){
      if(!view.reading||view.style||view.chart||view.trace)throw new RangeError('Use a reading lens or form for this block');
      const {lens=current.lens,motif=current.motif,anchor=current.directions?.anchor,emphasis=current.emphasis}=view.reading;
      const form=view.reading.form??(lens===current.lens?current.form:undefined);
      const change=view.reading.change??(lens==='rain'?current.change:undefined);
      const rank=view.reading.rank??current.rank;
      const group=current.groups&&lens===current.lens?groupFilter(current.groups.query):
        current.groups?.query.degree&&(lens==='exactly'||lens==='atLeast')?{degree:current.groups.query.degree}:{};
      const next=planReading(blocks[index],{lens,motif,form,anchor,emphasis,change,rank,...group,...groupFilter(view.reading)});
      if(!next)throw new RangeError('Incompatible reading');
      view={reading:readingView(next)};
    }else if(view.reading)throw new RangeError('This block has no source rows');
    const previous=views[index];
    views[index]={...previous,...view};
    try{paint(plan.spec,true)}catch(e){views[index]=previous;throw e}
    if(readings[index])readers.get(index)?.update(readings[index]!);
    else if(options.controls!==false){
      const selects=board.querySelector('[slot="art-'+index+'"]')?.shadowRoot?.querySelectorAll('select');
      const state={...defaults,...views[index]};
      if(selects?.length){
        if(selects.length===2)selects[0].value=state.chart;
        selects[selects.length-1].value=state.style;
        describeStyles(selects[selects.length-1],compositions[index]);
      }
    }
    options.onViewChange?.(index,structuredClone(views[index]));
  }
  function commit(result:PageResult|null, replan=false){
    const old={page,plan,views,edited,incomplete};
    try{
      if(result){
        page=structuredClone(result.spec);
        edited=result.mode!=='new';
        incomplete=!!result.warnings.length;
      }
      if(page && (result||replan)){
        plan=context && !incomplete ? planAnswer(page,context,edited) : {spec:page};
        const previous=old.plan?.spec.blocks;
        // Match named blocks before falling back to positions for legacy messages.
        if(previous)views=(plan.spec.blocks??[]).map((block,i)=>{
          const at=block.id ? previous.findIndex(b=>b.id===block.id) : !previous[i]?.id?i:-1;
          const saved=at<0?{}:old.views[at]??{};
          // A trace is positional within one exact set of links. A patch
          // can preserve all node ids while changing what edge 0 means.
          if(saved.reading&&JSON.stringify(previous[at])!==JSON.stringify(block))return {};
          if(saved.trace&&JSON.stringify(previous[at])!==JSON.stringify(block)){
            const {trace,...preferences}=saved;
            return preferences;
          }
          return saved;
        });
      }
      if(plan)paint(plan.spec,true);
      else board.reset();
      controls();
    }catch(e){
      ({page,plan,views,edited,incomplete}=old);
      if(plan)paint(plan.spec,true);
      else board.reset();
      controls();
      throw e;
    }
    return result;
  }
  function begin(opts:MessageStreamOptions={}){
    ensure();
    active?.cancel();
    if(options.controls!==false)board.replaceChildren();
    const preview=previewPlanner(context);
    const seed=options.previewQuestion&&context&&!page?questionPreview(context):undefined;
    const dates=!seed&&['auto','trend','columns'].includes(defaults.chart)&&!prefersText(context?.question??'')?
      knownPeriods(opts.periods)??(options.previewQuestion&&context&&!page?questionPeriods(context):undefined):undefined;
    const writing=options.previewQuestion&&context&&!page&&!seed&&!dates&&!prefersText(context.question)?plannedRows(context.question):undefined;
    let axis:HTMLElement|undefined;
    function clearWriting(){
      delete board.dataset.expectedLines;
      board.style.removeProperty('--rd-slots');
    }
    const clearAxis=()=>{axis?.remove();axis=undefined};
    let provisional=seed;
    // Count the provider's numeric prefix, not the question preview, a local
    // calculation or an estimated token count. Only advertise a denominator
    // while the known dates still match this one sequence.
    function progress(spec?:BoardSpec){
      delete board.dataset.received;
      delete board.dataset.expected;
      delete board.dataset.nodes;
      delete board.dataset.edges;
      delete board.dataset.lines;
      const sources=spec?.blocks?.filter(b=>b.type==='reading');
      if(sources?.length===1){
        const reading=planReading(sources[0],{},true);
        if(reading){
          board.dataset.lines=String(reading.lines.length);
          if(writing&&(writing.subject!==reading.subject||writing.count<reading.lines.length))clearWriting();
        }
      }
      const graphs=spec?.blocks?.flatMap(b=>readStructure(b,{question:context?.question,live:true})??[]);
      if(graphs?.length===1){
        board.dataset.nodes=String(graphs[0].nodes.length);
        board.dataset.edges=String(graphs[0].edges.length);
      }
      const groups=spec?.blocks?.filter(b=>seriesTypes.has(b.type!));
      if(groups?.length!==1||!Array.isArray(groups[0].items))return;
      const rows=groups[0].items;
      let n=0;
      for(const row of rows){
        if(!Number.isFinite(row?.value)||typeof row.label!=='string'||!row.label.trim())break;
        n++;
      }
      if(!n)return;
      board.dataset.received=String(n);
      if(dates&&n<=dates.length&&rows.slice(0,n).every((r,i)=>r.label===dates[i]))
        board.dataset.expected=String(dates.length);
    }
    function startPreview(){
      clearAxis();
      provisional=seed;
      if(seed){
        board.dataset.preview='question';
        paint({blocks:[seed]},false);
      }else if(writing){
        board.reset();
        board.dataset.preview='writing';
        board.dataset.expectedLines=String(writing.count);
        board.style.setProperty('--rd-slots',String(writing.count));
        axis=emptyReading(writing);
        board.shadowRoot!.prepend(axis);
      }else if(dates){
        board.reset();
        axis=document.createElement('figure');
        axis.className='date-preview';
        axis.innerHTML=emptyTimeline(dates,{esc});
        const caption=document.createElement('figcaption');
        caption.textContent=dates[0]+' 至 '+dates.at(-1)+' · 等待数据';
        axis.append(caption);
        board.dataset.preview='periods';
        board.shadowRoot!.prepend(axis);
      }
    }
    const stream=startStream(page,{
      preview:spec=>{
        const next=preview(spec);
        if(next.blocks?.some(b=>b.type!=='text'))progress(next.blocks.some(b=>b.type==='reading'&&b.subject==='groups')?next:spec);
        else progress();
        const kept=provisional&&keepQuestionPreview(provisional,next);
        if(kept){paint(kept,false);return}
        provisional=undefined;
        if(axis){
          const ready=next.blocks?.some(b=>b.type==='text'?!!b.text:
            writing&&b.type==='reading'?!!board.dataset.lines:
            !['trend','columns','chart','stats'].includes(b.type??'')?!!b.type:
              Array.isArray(b.items)&&b.items.some(x=>x?.label&&Number.isFinite(x.value)));
          if(!ready)return;
          if(writing&&!board.dataset.lines)clearWriting();
          clearAxis();
        }
        board.dataset.preview='response';
        if(next.blocks?.length)paint(next,false,dates);
      },
      retry(){
        progress();
        delete board.dataset.preview;
        if(seed||dates||writing)startPreview();
        else if(plan)paint(plan.spec,true);
        else board.reset();
      },
      close:result=>{active=undefined;clearAxis();if(writing)clearWriting();progress();delete board.dataset.preview;if(!disposed)commit(result)}
    },opts);
    if(!stream.closed){
      active=stream;
      try{startPreview()}catch(err){stream.cancel();throw err}
    }
    return stream;
  }
  let compact=board.clientWidth>0&&board.clientWidth<530;
  const resize=new ResizeObserver(()=>{
    const now=board.clientWidth>0&&board.clientWidth<530;
    if(now===compact)return;
    compact=now;
    if(!disposed&&!active&&plan&&compositions.some(c=>c?.structure))paint(plan.spec,true);
  });
  resize.observe(board);
  return {
    board,
    get snapshot(){return structuredClone(page)},
    get plan(){return structuredClone(plan)},
    get compositions(){return structuredClone(compositions)},
    get readings(){return structuredClone(readings)},
    setMetric(metric){
      ensure();
      if(active || !page || !context || incomplete)throw Error('A completed answer with context is required');
      const previous=context;
      context={...context,metric};
      try{commit(null,true)}catch(error){context=previous;throw error}
    },
    render(input){ensure();active?.cancel();return commit(resolvePage(input,page))},
    begin,
    consume(response,{toolIndex,onSearch,...opts}={}){return consumeSSE(response,begin(opts),{toolIndex,onSearch})},
    setView,
    toPNG(opts){ensure();return board.toPNG(opts)},
    downloadPNG(opts){ensure();return board.downloadPNG(opts)},
    destroy(){
      if(disposed)return;
      disposed=true;
      resize.disconnect();
      unbind();
      active?.cancel();
      board.reset();
      board.replaceChildren();
      board.remove();
      page=null;
      plan=null;
      compositions=[];
      readings=[];
      readers.clear();
    }
  };
}
export type {DisplayGoal} from './display-goal.js';
export { understand, type Decision, type InformationInput } from './understand.js';
export { planComposition, artNames, artIds, type ArtId, type ArtTask, type ArtPreference,
  type CompositionOptions, type CompositionPlan, type CompositionChoice } from './composition.js';
export { calculateMetric, type Metric, type Interval, type Focus, type Measure, type Analysis, type MetricPoint, type MetricResult } from './metrics.js';
export { comparePeriods, compareBases, periodSummary, type ComparisonOptions, type ComparisonResult,
  type PeriodColumn, type PeriodComparison } from './compare.js';
export { mountComparison, type PeriodViewOptions } from './period-view.js';
export { planFollowUp, type PeriodEdit, type FollowUpPlan } from './followup.js';
export { readStructure, structureLines, type Structure, type StructureKind, type StructureEdge,
  type StructureNode, type Link, type Diagram } from './structure.js';
export { structureNames, planStructure } from './structure-plan.js';
export { planStructureEdit, type StructureEdit, type StructureEditPlan } from './structure-edit.js';
export { readingEvidence, type ReadingEvidence } from './reading-evidence.js';
export {compareRates,rateBlock,type RateSample,type RatePoint,type RateComparison,type RateKind,type RateMetric,
  type RateLens,type RateFacts,type RateInput,type RateRank} from './rates.js';
export type {ReadingGoal,ChangeFocus} from './reading-goal.js';
export { readingView, readingBlock, explainReading, type ReadingRecommendation } from './reading-composition.js';
export { revisionChain, type Revision } from './reading-revision.js';
export {compareGroups,groupBlock,type GroupList,type GroupLens,type GroupFilter,type GroupQuery,type GroupInput,
  type GroupItem,type GroupPartition,type GroupRegion,type GroupRelation,type GroupComparison,type GroupCondition} from './groups.js';
export {compareSources,sourceBlock,type SourceClaim,type SourceLink,type SourceComparison,type SourceInput,type SourceLens} from './sources.js';
export { readDirection, directionsOf, type Directions, type Bearing, type Landmark } from './reading-direction.js';
export { compareLists, readList, type NamedList, type ListItem, type ListComparison, type ListLens } from './reading-lists.js';
export { checkOptions, readAlternative, type Availability, type RequirementCheck, type CheckedAlternative } from './reading-options.js';
export { planReading, alternateReading, readingForms, readingLenses, readEvent, readSpeech, sharedTimes,
  type ReadingSubject, type ReadingLens, type LengthFocus, type ReadingForm, type ReadingView, type ReadingBlock,
  type ReadingPlan, type ScheduleEvent, type SharedTime, type Speech } from './reading.js';
export { materialBlock, readingFromQuestion, readingDraft, planReadingFollowUp, type MaterialInput,
  type ReadingMatch, type ReadingFollowUp } from './material.js';
export { planStructureQuery, type StructureTrace, type StructureQueryPlan } from './structure-query.js';

export { startEvaluation, evaluate, aestheticReasons, type AestheticReason, type EvaluationSet,
  type EvaluationStep, type EvaluationResponse, type EvaluationSession, type EvaluationOutcome,
  type EvaluationMeasure, type EvaluationReport } from './evaluation.js';
