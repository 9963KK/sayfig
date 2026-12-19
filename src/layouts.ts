// 版式只负责组织已渲染的区块。原始数据、区块 ID 和正在进行的流均由画布管理。
import { fmt, esc, list } from './text.js';
import type { BlockSpec } from './types.js';

export const CANVAS_LAYOUTS = [
  { id:'flow', name:'文档', hint:'按内容顺序连续阅读', icon:'M3 3h18v5H3zM3 12h18M3 16h18M3 20h12' },
  { id:'dashboard', name:'看板', hint:'并排查看摘要、图表和关键指标', icon:'M3 3h6v11H3zM13 3h8v11h-8zM3 18h18v3H3z' },
  { id:'magazine', name:'杂志', hint:'大标题、分栏图文和数据旁注', icon:'M3 3h18v3H3zM3 10h10v11H3zM17 10h4M17 15h4M17 20h4' },
  { id:'slides', name:'演示', hint:'逐页讲解，可用左右方向键翻页', icon:'M2 4h20v13H2zM12 17v4M8 21h8M10 8l5 2.5-5 2.5z' },
] as const;
export type CanvasLayout = typeof CANVAS_LAYOUTS[number]['id'];

export type Panel = { el: HTMLElement; data: BlockSpec };
const plots = new Map([
  ['trend','折线图'],['columns','柱状图'],['chart','条形图'],['segments','占比条'],['donut','环形图'],
  ['heatmap','热力图'],['radar','雷达图'],['progress','目标进度'],['compare','方案对比'],['diagram','流程图'],
  ['roadmap','路线图'],['timeline','时间线'],['svg','示意图']
]);
const isSeries = (b:BlockSpec) => ['trend','chart','columns','donut','segments','heatmap','radar'].includes(b.type ?? '');
function series(b:BlockSpec) {
  return list(b).filter(x=>Number.isFinite(x.value));
}
function node(tag:string, cls:string, text='') {
  const e=document.createElement(tag);
  e.className=cls;
  if(text)e.textContent=text;
  return e;
}
// 沿用未变化的 DOM 节点，连续写入不会反复卸载图表和按钮。
function place(parent:HTMLElement, children:HTMLElement[]) {
  for (const [i,child] of children.entries()) {
    if(parent.children[i]!==child) parent.insertBefore(child,parent.children[i]??null);
  }
  while(parent.children.length>children.length)parent.lastElementChild!.remove();
}
function groups(items:Panel[]){
  const out:Panel[][]=[];
  for(const entry of items){
    const last=out.at(-1);
    if(last && (entry.data.type==='actions' || last.at(-1)?.data.type==='heading')) last.push(entry);
    else out.push([entry]);
  }
  return out;
}
function main(group:Panel[]){
  return group.find(p=>!['heading','actions'].includes(p.data.type??''))??group[0];
}

function measures(data:BlockSpec){
  const rows=series(data);
  if(rows.length<2)return '';
  const lo=rows.reduce((a,b)=>a.value<=b.value?a:b);
  const hi=rows.reduce((a,b)=>a.value>=b.value?a:b);
  const mean=rows.reduce((n,r)=>n+r.value/rows.length,0);
  if(!Number.isFinite(mean))return '';
  const unit=esc(data.unit);
  const cells:[string, number, string, string][]=[
    ['最高值',hi.value,hi.label,'M4 16 16 4M6 4h10v10'],
    ['平均值',mean,rows.length+' 项','M3 7h14M3 13h14'],
    ['最低值',lo.value,lo.label,'M4 4l12 12M6 16h10V6']
  ];
  return cells.map(([label,v,name,d])=>
    '<div><span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="'+d+'"/></svg>'+label+'</span><strong>'+fmt(v)+'<small>'+unit+'</small></strong><em>'+esc(name)+'</em></div>'
  ).join('');
}
function ledger(b:BlockSpec){
  const rows=series(b);
  if(rows.length<2||rows.length>12)return '';
  return '<div class="lc-rubric">数据明细</div><dl>'+rows.map(r=>'<div><dt>'+esc(r.label)+'</dt><dd>'+fmt(r.value)+' '+esc(b.unit)+'</dd></div>').join('')+'</dl>';
}
// 封面纹样使用当前图表的数据。负值以零为基线，不把任意序列相加。
function coverArt(data?:BlockSpec) {
  if(!data)return '';
  const vs=series(data).map(x=>x.value);
  if(vs.length<2||vs.length>24)return '';
  const hi=Math.max(0,...vs), lo=Math.min(0,...vs), span=hi-lo;
  if(!Number.isFinite(span)||span<=0)return '';
  const y=(n:number)=>190-(n-lo)/span*180;
  const w=300/vs.length;
  return '<svg viewBox="0 0 300 200" aria-hidden="true">'+vs.map((n,i)=>
    '<rect x="'+(i*w+w*.11)+'" y="'+y(Math.max(n,0))+'" width="'+w*.78+'" height="'+Math.max(1,Math.abs(n)/span*180)+'" rx="'+Math.min(7,w/4)+'" opacity="'+(n===hi?1:.2+.48*i/vs.length)+'"/>'
  ).join('')+'</svg>';
}

export function createComposer(root:HTMLElement,heading:HTMLElement){
  let layout:CanvasLayout='flow';
  let panels:Panel[]=[],live=false,index=0,slideCount=0;
  let active:HTMLElement|undefined;
  const cache=new Map<string,HTMLElement>();
  const content=new WeakMap<HTMLElement,string>();
  function part(key:string,cls:string,tag='div'){
    let el=cache.get(key);
    if(!el){el=node(tag,cls);cache.set(key,el);}
    if(el.className!==cls) el.className=cls;
    return el;
  }
  function extra(key:string,cls:string,html:string){
    const el=part(key,cls+' ui');
    if(content.get(el)!==html){el.innerHTML=html;content.set(el,html);}
    return el;
  }
  function dashboard(sections:Panel[][]){
    const children=[heading];
    const datasets=sections.filter(g=>isSeries(main(g).data));
    const wide=sections.map(g=>['stats','compare'].includes(main(g).data.type??''));
    for(let i=0;i<wide.length;i++){
      if(wide[i])continue;
      if(i+1===wide.length||wide[i+1])wide[i]=true;
      else i++;
    }
    const group=part('dashboard','lc-grid');
    const boxes:HTMLElement[]=[];
    for(const [i,g] of sections.entries()){
      const b=main(g).data;
      const type=b.type??'';
      const full=wide[i];
      const box=part('tile'+i,'lc-tile'+(full?' lc-wide':'')+(type==='hero'?' lc-summary':''));
      const body=g.map(item=>item.el);
      if(plots.has(type)&&!b.title&&g[0]===main(g)){
        const label=part('tile-title'+i,'lc-label ui');
        label.textContent=plots.get(type)!;
        body.unshift(label);
      }
      place(box,body);
      boxes.push(box);
    }
    // 多张图表可能来自不同量纲。只有一个数列时才显示汇总。
    if(datasets.length===1&&!live){
      const html=measures(main(datasets[0]).data);
      if(html)boxes.push(extra('metrics','lc-metrics lc-wide',html));
    }
    group.classList.toggle('lc-paired',sections.length===2&&main(sections[0]).data.type==='hero'&&!wide[0]);
    place(group,boxes);
    children.push(group);
    return children;
  }
  function magazine(sections:Panel[][]){
    const visuals=sections.filter(g=>plots.has(main(g).data.type??''));
    const header=extra('mast','lc-mast','<span>'+(visuals.length?'图表与记录':'阅读手记')+'</span><i></i><span>'+String(sections.length).padStart(2,'0')+' 节</span>');
    const children=[header,heading];
    let fig=0;
    for(const [i,g] of sections.entries()){
      const b=main(g).data, type=b.type??'';
      const block=part('chapter'+i,'lc-chapter','section');
      const body=g.map(p=>p.el);
      if(plots.has(type)){
        const legend=part('legend'+i,'lc-legend ui');
        legend.textContent='图 '+String(++fig).padStart(2,'0')+'　'+plots.get(type);
        body.push(legend);
      }
      const article=part('column'+i,'lc-column');
      place(article,body);
      const details=isSeries(b)&&!live?ledger(b):'';
      place(block,details?[article,extra('ledger'+i,'lc-ledger',details)]:[article]);
      children.push(block);
    }
    return children;
  }
  const nav=node('nav','lc-navigation ui');
  nav.setAttribute('aria-label','演示翻页');
  function control(label:string,step:number){
    const button=document.createElement('button');
    button.type='button';
    button.textContent=label;
    button.onclick=()=>go(index+step);
    return button;
  }
  const prev=control('‹ 上一页',-1),next=control('下一页 ›',1),counter=node('span','lc-page');
  counter.setAttribute('aria-live','polite');
  nav.append(prev,counter,next);
  const keys=(e:KeyboardEvent)=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.defaultPrevented)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      go(index+(e.key==='ArrowLeft'?-1:1));
    }
  };
  nav.onkeydown=keys;
  function go(n:number){
    if(layout!=='slides'||!slideCount||live||!Number.isFinite(n))return;
    index=Math.max(0,Math.min(slideCount-1,Math.floor(n)));
    active=main(groups(panels)[index]).el;
    paint();
    root.dispatchEvent(new CustomEvent('canvas-slide',{detail:{index,count:slideCount},bubbles:true,composed:true}));
  }
  function slides(sections:Panel[][]){
    slideCount=sections.length;
    const old=sections.findIndex(g=>main(g).el===active);
    index=live?slideCount-1:Math.max(old,0);
    if(!live)active=main(sections[index]).el;
    const viewer=part('stage','lc-stage');
    viewer.tabIndex=0;
    viewer.onkeydown=keys;
    viewer.setAttribute('role','group');
    viewer.setAttribute('aria-label','第 '+(index+1)+' 页，共 '+slideCount+' 页，左右方向键翻页');
    const items=sections.map((g,i)=>{
      const cover=main(g).data.type==='hero';
      const slide=part('slide'+i,'lc-slide'+(cover?' lc-cover':''));
      const body=g.map(p=>p.el);
      if(cover){
        const art=coverArt(panels.find(p=>isSeries(p.data))?.data);
        if(art)body.push(extra('art'+i,'lc-art',art));
      }
      place(slide,body);
      slide.hidden=i!==index;
      return slide;
    });
    place(viewer,items);
    prev.disabled=live||index===0;
    next.disabled=live||index===slideCount-1;
    counter.textContent=String(index+1).padStart(2,'0')+' / '+String(slideCount).padStart(2,'0');
    nav.hidden=slideCount<2;
    return [heading,viewer,nav];
  }
  function paint(){
    root.dataset.layout=layout;
    if(!panels.length||layout!=='slides'){active=undefined;index=slideCount=0;}
    if(!panels.length||layout==='flow'){
      place(root,[heading,...panels.map(p=>p.el)]);
      return;
    }
    const sections=groups(panels);
    place(root,layout==='slides'?slides(sections):layout==='magazine'?magazine(sections):dashboard(sections));
  }
  return {
    render(items:Panel[],pending:boolean){panels=items;live=pending;paint();},
    setLayout(id:string|null){
      const next=CANVAS_LAYOUTS.find(l=>l.id===id)?.id??'flow';
      if(next===layout)return;
      layout=next;
      if(panels.length)paint();
    },
    reset(){panels=[];cache.clear();index=slideCount=0;active=undefined;live=false;},
    go, get slideIndex(){return index;}, get slideCount(){return slideCount;}
  };
}
