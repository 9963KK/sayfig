import { explainReading } from '../reading-composition.js';
import {rateLabels} from '../rates.js';
import { readingLenses, readingForms, type ReadingPlan, type ReadingView } from '../reading.js';
import type {GroupComparison} from '../groups.js';

// Keep group predicates explicit: an unselected group may still contain
// the item. "Only" excludes all of them, not just the named exceptions.
function groupPicker(data:GroupComparison,change:(view:ReadingView)=>void){
  const panel=document.createElement('details');
  panel.className='groups';
  const heading=document.createElement('summary');
  heading.textContent='指定组别';
  const ok=document.createElement('button'),only=document.createElement('button'),pair=document.createElement('button');
  const inside=document.createElement('button'),outside=document.createElement('button');
  const note=document.createElement('small');
  const names=data.lists.map(l=>l.name);
  const {query}=data;
  const values:number[]=names.map(s=>query.include?.includes(s)?1:query.exclude?.includes(s)?2:0);
  const initial=values.slice();
  const selected=(n:number)=>names.filter((_,i)=>values[i]===n);
  const update=()=>{
    const yes=selected(1),no=selected(2);
    const same=initial.every((v,i)=>v===values[i]);
    ok.disabled=!yes.length;
    only.hidden=no.length>0||yes.length===names.length;
    pair.hidden=yes.length!==2||no.length>0;
    inside.hidden=outside.hidden=yes.length!==1||no.length>0;
    only.disabled=ok.disabled;
    ok.textContent=no.length?'按条件查看':yes.length===1?'该组列出':'同时列出';
    only.textContent=yes.length===1?'该组独有':'仅这些组';
    ok.ariaPressed=String(same&&(query.lens==='together'||query.lens==='except'||query.lens==='onlyIn'&&only.hidden));
    only.ariaPressed=String(same&&query.lens==='onlyIn'&&!only.hidden);
    pair.ariaPressed=String(same&&query.lens==='pairDifference');
    inside.ariaPressed=String(same&&query.lens==='subsetOf');
    outside.ariaPressed=String(same&&query.lens==='supersetOf');
    note.textContent=!yes.length?'先选要比较的组。选两组可以看各自多了什么。':no.length?
      '所选组都列出、排除组都未列出的项。其余组不限。':only.hidden?'查看全部共有的名称。':
      yes.length===1?'「该组独有」会去掉其他组也列出的项。还可以查看整组的包含关系。':
      '「仅这些组」会去掉其他组也列出的项。'+(!pair.hidden?'「对比差异」分别找出两边多列的项。':'');
  };
  panel.append(heading);
  names.forEach((name,index)=>{
    const row=document.createElement('div');
    row.role='group';row.ariaLabel=name;
    const title=document.createElement('b');
    title.textContent=name;
    row.append(title);
    const choices=['不限','选中','排除'].map((label,value)=>{
      const b=document.createElement('button');
      b.type='button';b.textContent=label;
      b.ariaPressed=String(value===values[index]);
      b.onclick=()=>{
        values[index]=value;
        choices.forEach((button,i)=>button.ariaPressed=String(i===value));
        update();
      };
      row.append(b);
      return b;
    });
    panel.append(row);
  });
  ok.type=only.type=pair.type='button';
  ok.onclick=()=>{
    const include=selected(1),exclude=selected(2);
    change(exclude.length?{lens:'except',include,exclude}:{lens:'together',include});
  };
  only.onclick=()=>change({lens:'onlyIn',include:selected(1)});
  pair.textContent='对比差异';
  pair.onclick=()=>change({lens:'pairDifference',include:selected(1)});
  inside.type=outside.type='button';
  inside.textContent='它包含谁';
  outside.textContent='谁包含它';
  inside.onclick=()=>change({lens:'subsetOf',include:selected(1)});
  outside.onclick=()=>change({lens:'supersetOf',include:selected(1)});
  panel.append(note,ok,only,pair,inside,outside);
  update();
  return panel;
}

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
    .groups{max-width:365px;container-type:inline-size}
    .groups div{display:grid;grid-template-columns:minmax(0,1fr) repeat(3,4.7em);border-bottom:1px solid var(--gb-line);padding-block:4px}
    .groups b{overflow-wrap:anywhere;white-space:pre-wrap;color:var(--gb-fg);font:500 13px/1.5 system-ui,sans-serif}
    .groups small{display:block;font-size:12px;margin:9px 0}
    .groups button{padding-inline:3px}
    .groups>button{margin:0 5px 4px 0;border-color:var(--gb-line);padding-inline:10px;color:var(--gb-fg)}
    .groups button:disabled{opacity:.55;cursor:default}
    .groups button[aria-pressed=true]{color:var(--gb-fg)}
    @container(max-width:262px){.groups div{grid-template-columns:repeat(3,1fr)}.groups b{grid-column:1/-1}}
    @media (pointer:coarse){button{min-height:36px}}`;
  const group=<T extends string>(name:string,key:'lens'|'form'|'anchor'|'emphasis'|'rank'|'degree',values:readonly T[],selected:T,labels:Record<T,string>,select:(v:T)=>void)=>{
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
    const expanded=root.querySelector<HTMLDetailsElement>('details:not(.groups)')?.open;
    root.replaceChildren(style);
    const labels=p.rates?{...readingLenses,...rateLabels(p.rates.kind)}:
      p.comparison?{...readingLenses,firstOnly:'仅'+p.comparison.lists[0].name,secondOnly:'仅'+p.comparison.lists[1].name}:
      p.lenses.includes('originalVenue')&&p.lenses.includes('rain')?{...readingLenses,venue:'雨天共用',originalVenue:'原场地共用'}:readingLenses;
    const degree=p.groups?.query.degree;
    group('重点','lens',p.lenses,p.lens,p.change?{...labels,rain:p.goal.label}:labels,lens=>
      change(degree&&(lens==='exactly'||lens==='atLeast')?{lens,degree}:{lens}));
    if(p.groups&&degree){
      const numbers=p.groups.lists.map((_,i)=>String(i+1));
      group('组数','degree',numbers,String(degree),Object.fromEntries(numbers.map(n=>[n,n+' 组'])),n=>change({degree:Number(n)}));
    }
    if(p.rank&&p.lens!=='source')group('标出','rank',['highest','lowest'] as const,p.rank,{highest:'最高值',lowest:'最低值'},rank=>change({rank}));
    if(p.lens==='around'&&p.directions){
      const {names,anchor}=p.directions;
      group('参照', 'anchor', names,anchor,Object.fromEntries(names.map(s=>[s,s])),anchor=>change({anchor}));
    }
    if(p.lens==='rhythm'&&new Set(p.counts).size>1)
      group('标出','emphasis',['shortest','longest'],p.emphasis??'shortest',{shortest:'最短句',longest:'最长句'},emphasis=>change({emphasis}));
    if(p.forms.length>1)group('构图','form',p.forms,p.form,readingForms,form=>change({form}));
    if(p.groups)root.append(groupPicker(p.groups,change));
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
      const name=active.form?'form':active.anchor?'anchor':active.emphasis?'emphasis':active.rank?'rank':active.degree?'degree':'lens';
      const buttons=Array.from(root.querySelectorAll<HTMLButtonElement>('button'));
      const button=(active[name]&&buttons.find(b=>b.dataset[name]===active[name]))||buttons.find(b=>b.ariaPressed==='true');
      button?.focus({preventScroll:true});
    }
  }
  update(plan);
  return {element,update};
}
