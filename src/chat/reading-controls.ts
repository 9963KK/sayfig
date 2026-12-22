import { explainReading } from '../reading-composition.js';
import {rateLabels} from '../rates.js';
import { readingLenses, readingForms, type ReadingPlan, type ReadingView } from '../reading.js';

/** Both the chat sample and embeddable controls use the same allowed views.
 * A source-only view has no decorative choices. Keep focus after a reflow. */
export function readingControls(index:number,plan:ReadingPlan,change:(view:ReadingView)=>void){
  const element=document.createElement('span');
  element.slot='art-'+index;
  element.setAttribute('data-reading-controls','');
  const root=element.attachShadow({mode:'open'});
  const style=document.createElement('style');
  style.textContent=`
    :host{display:grid;gap:5px;flex:1 1 240px;min-width:0;align-self:center;font:13px/1.5 system-ui,sans-serif;color:var(--gb-fg)}
    div{display:flex;flex-wrap:wrap;align-items:center;gap:3px}
    span{margin-right:7px;font-size:12px;color:var(--gb-fg2)}
    button{font:inherit;color:inherit;padding:5px 10px;border:1px solid transparent;cursor:pointer;
      white-space:normal;line-height:1.45;background:none;border-radius:15px;min-height:31px}
    button:hover{background:var(--gb-tile)}
    button[aria-pressed=true]{background:var(--gb-tile2);font-weight:600}
    div:has([data-lens=countRate]) button{padding-inline:7px}
    [data-form][aria-pressed=true]{box-shadow:inset 0 0 0 1px var(--gb-line);background:var(--gb-bg)}
    [data-form][aria-pressed=true]:before{content:"";display:inline-block;vertical-align:middle;background:#e04c26;
      border-radius:50%;width:7px;height:7px;margin-right:6px}
    button:focus-visible{outline:2px solid var(--gb-accent);outline-offset:1px}
    details{margin-top:2px;color:var(--gb-fg2);font-size:12px}
    summary{width:fit-content;cursor:pointer;padding:3px 5px}
    summary:hover,summary:focus-visible{color:var(--gb-fg)}
    dl{margin:7px 0 6px;display:grid;grid-template-columns:5em minmax(0,1fr);gap:7px 12px;
      border-inline-start:2px solid var(--gb-line);padding-left:10px}
    dt,dd{margin:0;line-height:1.7;overflow-wrap:anywhere}
    dt{font-weight:500}dd{color:var(--gb-fg)}
    @media (pointer:coarse){button{min-height:36px}}`;
  const group=<T extends string>(name:string,key:'lens'|'form'|'anchor'|'emphasis'|'rank',values:readonly T[],selected:T,labels:Record<T,string>,select:(v:T)=>void)=>{
    const row=document.createElement('div');
    row.role='group';row.setAttribute('aria-label',name);
    const label=document.createElement('span');label.textContent=name;
    row.append(label);
    for(const v of values){
      const button=document.createElement('button');
      button.type='button';
      button.dataset[key]=v;
      button.setAttribute('aria-pressed',String(selected===v));
      button.textContent=labels[v];
      button.onclick=()=>{if(selected!==v)select(v)};
      row.append(button);
    }
    root.append(row);
  };
  function update(p:ReadingPlan){
    const active=(root.activeElement as HTMLElement|null)?.dataset;
    const expanded=root.querySelector('details')?.open;
    root.replaceChildren(style);
    const labels=p.rates?{...readingLenses,...rateLabels(p.rates.kind)}:
      p.comparison?{...readingLenses,firstOnly:'仅'+p.comparison.lists[0].name,secondOnly:'仅'+p.comparison.lists[1].name}:
      p.lenses.includes('originalVenue')&&p.lenses.includes('rain')?{...readingLenses,venue:'雨天共用',originalVenue:'原场地共用'}:readingLenses;
    group('重点','lens',p.lenses,p.lens,p.change?{...labels,rain:p.goal.label}:labels,lens=>change({lens}));
    if(p.rank&&p.lens!=='source')group('标出','rank',['highest','lowest'] as const,p.rank,{highest:'最高值',lowest:'最低值'},rank=>change({rank}));
    if(p.lens==='around'&&p.directions){
      const {names,anchor}=p.directions;
      group('参照', 'anchor', names,anchor,Object.fromEntries(names.map(s=>[s,s])),anchor=>change({anchor}));
    }
    if(p.lens==='rhythm'&&new Set(p.counts).size>1)
      group('标出','emphasis',['shortest','longest'],p.emphasis??'shortest',{shortest:'最短句',longest:'最长句'},emphasis=>change({emphasis}));
    if(p.forms.length>1)group('构图','form',p.forms,p.form,readingForms,form=>change({form}));
    const notes=explainReading(p);
    if(notes&&p.lens!=='source'){
      const details=document.createElement('details');
      details.open=!!expanded;
      const heading=document.createElement('summary');
      heading.textContent='为什么这样画';
      const list=document.createElement('dl');
      const auto=notes.recommendation;
      const choice=auto.form===p.form?'选用'+readingForms[p.form]+'。':
        '当前是'+readingForms[p.form]+'，自动推荐'+readingForms[auto.form]+'。';
      for(const [name,value] of [
        ['原文',notes.material],['重点',notes.question],['依据',notes.evidence],['读图',notes.guide],['构图',choice+auto.reason]
      ]){
        const k=document.createElement('dt'),v=document.createElement('dd');
        k.textContent=name;v.textContent=value;list.append(k,v);
      }
      details.append(heading,list);
      root.append(details);
    }
    if(active){
      const name=active.form?'form':active.anchor?'anchor':active.emphasis?'emphasis':active.rank?'rank':'lens';
      const buttons=Array.from(root.querySelectorAll<HTMLButtonElement>('button'));
      const button=buttons.find(b=>b.dataset[name]===active[name])??buttons.find(b=>b.ariaPressed==='true');
      button?.focus({preventScroll:true});
    }
  }
  update(plan);
  return {element,update};
}
