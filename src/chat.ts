import { GenBoard, type ImageOptions, type DownloadOptions } from './element.js';
import { resolvePage, type PageResult } from './page.js';
import { materializePage } from './data.js';
import { startStream, type BoardStream, type StreamOptions } from './stream.js';
import { consumeSSE } from './sse.js';
import type { BoardSpec, PageInput } from './types.js';
import { draw, editions, editionCSS, editionIds } from './chat/editions.mjs';
import { styleBoard } from './chat/graphics.mjs';
import { chartNames, chartOptions } from './chat/charts.mjs';
import { planAnswer, previewPlanner, type AnswerContext, type AnswerPlan } from './answer.js';
import type { Metric } from './metrics.js';

export { planAnswer, type AnswerContext, type AnswerPlan };

export type { ImageOptions, DownloadOptions, BoardSpec, PageInput, PageResult, BoardStream };
export type ChartType = keyof typeof chartNames;
export type ArtStyle = keyof typeof editions;
export interface ChartView { chart?: ChartType; style?: ArtStyle }
export interface MessageOptions extends ChartView {
  /** Opt in to local planning. The default remains a plain renderer. */
  context?: AnswerContext;
  /** Restore per-block choices alongside a saved message. */
  views?: ChartView[];
  /** Disable the built-in selects and download button for custom host controls. */
  controls?: boolean;
  onViewChange?(index:number, view:ChartView):void;
  onError?(error:unknown):void;
}
export interface ChatMessage {
  readonly board: GenBoard;
  /** Original model data, independent of client-side style and chart preferences. */
  readonly snapshot: BoardSpec | null;
  /** Visible data before chart/art preferences. May include a locally calculated series. */
  readonly plan: AnswerPlan | null;
  setMetric(metric?:Metric): void;
  render(input: PageInput): PageResult | null;
  begin(options?: StreamOptions): BoardStream;
  consume(response: Response, options?: StreamOptions & {toolIndex?: number}): Promise<PageResult | null>;
  setView(block: number | string, view: ChartView): void;
  toPNG(options?: ImageOptions): Promise<Blob>;
  downloadPNG(options?: DownloadOptions): Promise<void>;
  destroy(): void;
}

function toolbar(board:GenBoard, index:number, types:string[], view:ChartView, change:(v:ChartView)=>void, error?:(e:unknown)=>void){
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
  }
  if(types.length)menu('图表类型',types,chartNames,view.chart??'auto',id=>change({chart:id as ChartType}));
  menu('艺术风格',editionIds,editions,view.style??'auto',id=>change({style:id as ArtStyle}));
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
  styleBoard(board);
  const skin=document.createElement('style');
  skin.textContent=':host{--board-padding:0;--board-gap:17px}'+editionCSS;
  board.shadowRoot!.append(skin);
  host.append(board);
  let page:BoardSpec|null=null, active:BoardStream|undefined, disposed=false;
  let views=structuredClone(options.views??[]);
  let plan:AnswerPlan|null=null;
  let context=options.context && {...options.context};
  let edited=false, incomplete=false;
  const defaults={chart:options.chart??'auto',style:options.style??'auto'};
  const ensure=()=>{if(disposed)throw Error('This message was destroyed')};
  function paint(spec:BoardSpec,final:boolean){
    draw(board,spec,{...defaults,charts:views.map(v=>v?.chart),artwork:views.map(v=>v?.style)},final);
  }
  function controls(){
    if(options.controls===false)return;
    board.replaceChildren();
    if(!plan)return;
    const blocks=materializePage(plan.spec).blocks!;
    board.shadowRoot!.querySelectorAll('.gb > .block').forEach((block,i)=>{
      if(!block.querySelector('slot'))return;
      const menu=toolbar(board,i,chartOptions(blocks[i]),{...defaults,...views[i]},v=>setView(i,v),options.onError);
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
    const previous=views[index];
    views[index]={...previous,...view};
    try{paint(plan.spec,true)}catch(e){views[index]=previous;throw e}
    if(options.controls!==false){
      const selects=board.querySelector('[slot="art-'+index+'"]')?.shadowRoot?.querySelectorAll('select');
      const state={...defaults,...views[index]};
      if(selects?.length){
        if(selects.length===2)selects[0].value=state.chart;
        selects[selects.length-1].value=state.style;
      }
    }
    options.onViewChange?.(index,{...views[index]});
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
          return at<0?{}:old.views[at]??{};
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
  function begin(opts:StreamOptions={}){
    ensure();
    active?.cancel();
    if(options.controls!==false)board.replaceChildren();
    const preview=previewPlanner(context);
    const stream=startStream(page,{
      preview:spec=>{
        const next=preview(spec);
        if(next.blocks?.length)paint(next,false);
      },
      close:result=>{active=undefined;if(!disposed)commit(result)}
    },opts);
    if(!stream.closed)active=stream;
    return stream;
  }
  return {
    board,
    get snapshot(){return structuredClone(page)},
    get plan(){return structuredClone(plan)},
    setMetric(metric){
      ensure();
      if(active || !page || !context || incomplete)throw Error('A completed answer with context is required');
      const previous=context;
      context={...context,metric};
      try{commit(null,true)}catch(error){context=previous;throw error}
    },
    render(input){ensure();active?.cancel();return commit(resolvePage(input,page))},
    begin,
    consume(response,{toolIndex,...opts}={}){return consumeSSE(response,begin(opts),{toolIndex})},
    setView,
    toPNG(opts){ensure();return board.toPNG(opts)},
    downloadPNG(opts){ensure();return board.downloadPNG(opts)},
    destroy(){
      if(disposed)return;
      disposed=true;
      active?.cancel();
      board.reset();
      board.replaceChildren();
      board.remove();
      page=null;
      plan=null;
    }
  };
}
export { understand, type Decision, type InformationInput } from './understand.js';
export { calculateMetric, type Metric, type Interval, type Focus, type Measure, type Analysis, type MetricPoint, type MetricResult } from './metrics.js';
