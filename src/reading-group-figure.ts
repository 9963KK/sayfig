import {esc} from './text.js';
import type {ReadingPlan} from './reading.js';
import type {GroupComparison,GroupRegion} from './groups.js';

// Each ink keeps its original list index. Neither drawing needs those inks
// to be distinct. Knots use column position, petals use angle.
const inks=['#cf3924','#1949ad','#08725a','#a45b05','#714087','#176777'];
const total=(g:GroupComparison)=>g.expectedGroups??Math.max(3,g.lists.length);
function condition(g:GroupComparison,j:number){
  const rule=g.conditions?.[j];
  if(!rule)return '';
  const text=rule==='listed'?'列出':rule==='unlisted'?'未列':'不限';
  return `<small data-condition="${rule}">${text}</small>`;
}
function header(g:GroupComparison,j:number){
  if(g.status!=='ready')return '';
  const {lens,include}=g.query;
  const selected=include?.includes(g.lists[j].name);
  if(lens==='pairDifference'&&selected)return ' data-pair=""';
  if(lens!=='subsetOf'&&lens!=='supersetOf')return '';
  return selected?' data-reference=""':g.listMatches.includes(j)?' data-included=""':'';
}

function mark(g:GroupComparison,i:number){
  const item=g.items[i],key='data-record="term-'+i+'"';
  if(g.status==='pending')return key;
  const source=g.lists.map((list,j)=>{
    const at=item.positions[j];
    return list.name+' · '+(at===null?'未列出':'第 '+(at+1)+' 项');
  }).join('　');
  const label=esc('「'+item.name+'」　'+source);
  return `${key}${g.query.lens!=='membership'&&g.matches.includes(i)?' data-hit=""':''} data-term="${esc(item.name)}"
    role="button" tabindex="0" aria-pressed="false" aria-label="核对${label}" data-original="${label}"`;
}

const knot=`<svg aria-hidden="true" data-knot="" viewBox="0 0 60 46" xmlns="http://www.w3.org/2000/svg">
  <path fill="currentColor" d="M30 0h5v5h6v5h6v5h6v5h6v6h-6v5h-6v5h-6v5h-6v5H25v-5h-6v-5h-6v-5H7v-5H1v-6h6v-5h6v-5h6V5h6V0Z"/>
  <path fill="none" stroke="#fff3d5" stroke-width="2" d="M10 23h7v-5h6v-5h5M50 23h-7v5h-6v5h-5"/>
  <path fill="#ffdf8b" d="M30 15l9 8-9 8-9-8z"/><path fill="#142f33" d="M30 19l5 4-5 4-5-4z"/>
</svg>`;

function weave(g:GroupComparison){
  const columns=Array.from({length:total(g)},(_,j)=>j);
  const title=(j:number)=>g.lists[j]?esc(g.lists[j].name):'…';
  const key=(j:number)=>String.fromCharCode(65+j);
  const long=g.lists.some(l=>Array.from(l.name).length>6);
  const legend=columns.map(j=>`<div${header(g,j)}><b style="color:${inks[j]}">${key(j)}</b>${title(j)}</div>`).join('');
  const heads=columns.map(j=>`<b${header(g,j)} style="--ink:${inks[j]}"><span>${title(j)}</span><i>${key(j)}</i>${condition(g,j)}</b>`).join('');
  const lines=g.items.map((item,i)=>{
    const cells=columns.map(j=>{
      const at=item.positions[j];
      return `<span style="--ink:${inks[j]}" aria-hidden="true">${at===undefined?'<i data-wait=""></i>':at===null?'<i></i>':knot}</span>`;
    }).join('');
    return `<div ${mark(g,i)}><b>${esc(item.name)}</b>${cells}</div>`;
  }).join('');
  return `<div class="rd-weave" style="--columns:${columns.length}"${long?' data-long=""':''}${columns.length>4?' data-dense=""':''}>
    <aside class="rd-warp-key">${legend}</aside>
    <div class="rd-warp">${g.conditions?'<small class="rd-condition">查找条件</small>':'<i aria-hidden="true"></i>'}${heads}</div>${lines}
    <div class="rd-fringe" aria-hidden="true"><i></i>${columns.map(j=>'<i style="--ink:'+inks[j]+'"></i>').join('')}</div></div>`;
}

// A complete rosette is divided into fixed radial slots. A filled petal is
// one membership, never a weight. Outline and blank slots are distinct.
function seal(n:number,members:number[],received:number){
  const w=n===3?27:n===4?22:n===5?17:14;
  const leaf=`M0 -7C-7 -9 -${w} -20 -${w} -35Q-${w} -47 -${w*.5} -47Q0 -63 ${w*.5} -47Q${w} -47 ${w} -35C${w} -20 7 -9 0 -7Z`;
  const petals=Array.from({length:n},(_,j)=>{
    const ink=inks[j],solid=members.includes(j),waiting=j>=received;
    const shape=solid?`<path data-petal="" d="${leaf}" fill="${ink}"/>
      <path d="M0 -11V-37M0 -26l-${w*.5} -10M0 -26l${w*.5} -10" stroke="#fff0cb" stroke-width="1.6" fill="none"/>
      <circle cy="-42" r="2.4" fill="#fbd980"/>`:
      `<path d="${leaf}" fill="none" stroke="${waiting?'#c1beb2':'#918f81'}" stroke-width="1.7"${waiting?' stroke-dasharray="4 5"':''}/>`;
    return `<g transform="rotate(${j*360/n})">${shape}</g>`;
  }).join('');
  return `<svg aria-hidden="true" viewBox="-57 -57 114 114" xmlns="http://www.w3.org/2000/svg">${petals}
    <circle r="9" fill="#16383a"/><circle r="4" fill="#f6c349"/></svg>`;
}
function seals(g:GroupComparison){
  const n=total(g),received=g.lists.length;
  const heads=Array.from({length:n},(_,j)=>`<div${header(g,j)}>${seal(n,j<received?[j]:[],received)}<b>${g.lists[j]?esc(g.lists[j].name):'…'}</b>${condition(g,j)}</div>`).join('');
  const rows=new Map<number,string[]>();
  for(const {members,items} of g.partitions){
    const size=members.length;
    if(!rows.has(size))rows.set(size,[]);
    const names=items.map(i=>`<b ${mark(g,i)}>${esc(g.items[i].name)}</b>`).join('');
    rows.get(size)!.push(`<section>${seal(n,members,received)}<div>${names}</div></section>`);
  }
  return `<div class="rd-seals">
    <div class="rd-seal-key" style="--columns:${n}">${heads}</div>
    ${[...rows.values()].map(series=>'<div class="rd-print-row">'+series.join('')+'</div>').join('')}</div>`;
}

// Enclosure carries the subset relation. A leaf is printed once, even
// when it belongs to every ancestor. Size accommodates text only.
function nest(g:GroupComparison){
  const print=(regions:GroupRegion[],depth=0):string=>`<div class="rd-layers">${regions.map((node,i)=>{
    const tone=(depth+2*i)%6;
    const heads=node.lists.map(j=>'<span'+header(g,j)+'>'+esc(g.lists[j].name)+condition(g,j)+'</span>').join('<i>＝</i>');
    const terms=node.items.map(j=>`<b ${mark(g,j)}>${esc(g.items[j].name)}</b>`).join('');
    return `<section class="rd-layer" data-tone="${tone}">
      <h4>${heads}</h4>${terms?'<div class="rd-block-terms">'+terms+'</div>':''}
      ${node.children.length?print(node.children,depth+1):''}</section>`;
  }).join('')}</div>`;
  return `<div class="rd-nest">${print(g.regions!)}</div>`;
}

export function groupFigure(p:ReadingPlan){
  const data=p.groups!;
  const originals=data.status==='ready'?p.lines.map((line,i)=>'<span hidden data-list="'+i+'">'+esc(line)+'</span>').join(''):'';
  return (p.form==='weave'?weave(data):p.form==='nest'?nest(data):seals(data))+originals;
}

export const groupCSS=`
.rd-weave,.rd-seals{--paper:var(--rd-paper);--fiber:#1b363940;--thread:#556b671f}
.rd-weave{max-width:700px;margin:auto}
.rd-weave>div{display:grid;grid-template-columns:minmax(67px,30%) repeat(var(--columns),minmax(0,1fr));align-items:stretch}
.rd-weave b,.rd-seals b{white-space:pre-wrap;overflow-wrap:anywhere;text-wrap:balance;font-size:clamp(13px,3.65cqi,16px);line-height:1.46;min-width:0}
.rd-weave [data-record]>b{align-self:center;padding:7px 10px 7px 0}
.rd-warp-key,.rd-warp b i{display:none}
.rd-warp-key{grid-template-columns:repeat(auto-fit,minmax(min(100%,114px),1fr));gap:5px 10px;margin-bottom:12px;
  font-size:13px;line-height:1.45;overflow-wrap:anywhere}
.rd-warp-key div{display:grid;grid-template-columns:1.4em minmax(0,1fr);white-space:pre-wrap}
.rd-warp-key b{font-size:inherit}
.rd-warp-key [data-pair],.rd-warp [data-pair],.rd-seal-key [data-pair] b{background:#ffe3a1;border-radius:4px}
.rd-warp [data-pair]{color:#132c35}
.sf-reading [data-condition],.rd-warp .rd-condition{
  font:600 12px/1.48 system-ui,sans-serif;letter-spacing:0;color:#526661}
.sf-reading [data-condition]{display:block;width:3.6em;max-width:100%;margin-inline:auto;
  text-align:center;white-space:normal;overflow-wrap:anywhere;border:1.5px solid transparent;border-radius:2px}
.sf-reading [data-condition=listed]{background:#17363a;color:#fffbed}
.sf-reading [data-condition=unlisted]{color:#17363a;border:1.5px dashed;background:var(--rd-paper)}
.rd-warp [data-condition],.rd-layer [data-condition]{margin-top:5px}
.rd-warp .rd-condition{align-self:end;padding-bottom:11px}
.rd-layer [data-condition=listed]{border-color:#fffbed}
.rd-layer [data-condition=either]{color:inherit}
.rd-seal-key:has([data-condition]){align-items:stretch}
.rd-seal-key>div:has([data-condition]){grid-template-rows:auto 1fr auto}
.sf-reading [data-reference]{outline:1.5px solid currentColor;outline-offset:2px;border-radius:1px}
.sf-reading .rd-warp [data-reference],.sf-reading .rd-seal-key [data-reference]{outline-offset:-1px}
:host(:not([data-first-look])) .sf-reading [data-included]{
  text-decoration:underline var(--marker,#d99b16) .2em;text-underline-offset:.19em;text-decoration-skip-ink:none}
.rd-warp span{white-space:pre-wrap}
.rd-warp b{text-align:center;padding:0 3px 10px;color:var(--ink);align-content:end;position:relative}
.rd-warp b:after{content:"";position:absolute;bottom:0;left:calc(50% - 10px);width:20px;height:4px;background:var(--ink)}
.rd-weave [data-record]{border-top:1px solid var(--thread);min-height:clamp(37px,8cqi,47px)}
.rd-weave [data-record]>span,.rd-fringe i+i{display:grid;place-items:center;color:var(--ink);isolation:isolate;position:relative}
.rd-weave [data-record]>span:before,.rd-fringe i+i:before{content:"";position:absolute;inset:-1px 0 0;z-index:-1;opacity:.56;
  background:repeating-linear-gradient(to right,currentColor 0 1px,transparent 1px 3px) center/10px 100% no-repeat}
.rd-weave [data-record]>span:after{content:"";position:absolute;left:0;right:0;height:5px;z-index:-2;background:linear-gradient(var(--fiber) 0 1px,transparent 1px 4px,var(--fiber) 4px)}
.rd-weave span i{display:block;width:8px;height:8px;border-radius:50%;border:1px solid #84928c;background:var(--paper);box-shadow:0 0 0 2px var(--paper)}
.rd-weave span i[data-wait]{border-style:dashed}
.sf-reading .rd-weave svg{width:min(90%,52px);height:100%;max-height:41px;align-self:center;overflow:visible}
.rd-fringe i+i{height:15px;border-top:3px solid currentColor}
.rd-fringe i+i:before{opacity:.95;inset:0 0 0;clip-path:polygon(0 0,100% 0,100% 50%,50% 98%,0 50%)}
.rd-seal-key{display:grid;align-items:start;grid-template-columns:repeat(var(--columns),minmax(0,1fr));text-align:center;padding-bottom:10px;border-bottom:1px solid var(--rd-rule)}
.rd-seal-key>div{display:grid;justify-items:center;align-items:center;gap:4px;padding:0 2px;min-width:0}
.sf-reading .rd-seal-key svg{width:min(100%,40px)}
.rd-seal-key b{font-size:clamp(12px,3cqi,14px)}
.rd-print-row{display:flex;justify-content:center;flex-wrap:wrap;padding-block:10px;row-gap:12px;align-items:flex-start}
.rd-print-row+.rd-print-row{border-top:1px dashed var(--rd-rule)}
.rd-print-row section{flex:1 1 25%;display:grid;grid-template-columns:minmax(0,1fr);min-width:0;text-align:center;justify-items:center}
.sf-reading .rd-print-row svg{width:min(100%,clamp(64px,20cqi,104px));height:auto}
.rd-print-row section>div{display:flex;justify-content:center;flex-wrap:wrap;gap:0 4px;width:100%;align-items:flex-start}
.rd-print-row b{padding:3px 5px;display:block;max-width:100%}
:host(:not([data-first-look])) .rd-print-row [data-hit],:host(:not([data-first-look])) .rd-weave [data-hit] b{
  text-decoration:underline #edb331 .23em;text-underline-offset:.14em;text-decoration-skip-ink:none}
.sf-reading :is(.rd-weave,.rd-seals) [data-record][tabindex]:is(:hover,[aria-pressed=true]){background-color:#f2e9d3}
.rd-nest{max-width:680px;margin:auto}
.rd-layers{display:flex;flex:1;gap:clamp(7px,1.5cqi,14px);flex-wrap:wrap}
.rd-layer{
  display:flex;flex-direction:column;justify-content:center;align-items:stretch;
  min-width:0;flex:1 1 154px;padding:clamp(8px,4cqi,31px) clamp(7px,3.5cqi,30px) clamp(9px,2.2cqi,19px);
  overflow-wrap:anywhere;white-space:pre-wrap;text-align:center;gap:clamp(7px,2.5cqi,18px);
  color:#fffbed;--rule:#fffbed;--marker:#ffdf83;outline:1.5px solid #faf7eecc;outline-offset:-1px;
  background:#173655
}
.rd-layer[data-tone="1"]{background:#ad3723}
.rd-layer[data-tone="2"]{background:#ffcd57;color:#212934;--rule:#212934;--marker:#942d16}
.rd-layer[data-tone="3"]{background:#126255}
.rd-layer[data-tone="4"]{background:#f5e7bc;color:#212934;--rule:#212934;--marker:#942d16}
.rd-layer[data-tone="5"]{background:#214da2}
.rd-layer h4{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px;
  color:inherit;font:700 clamp(17px,4cqi,24px)/1.45 Georgia,"Songti SC","Noto Serif CJK SC",serif;letter-spacing:.035em}
.rd-layer h4 span{min-width:0}
.rd-layer h4 i{font:500 15px/1 system-ui,sans-serif}
.rd-block-terms{display:flex;gap:4px 14px;flex-wrap:wrap;justify-content:center}
.rd-block-terms b{font:500 clamp(13px,3.3cqi,16px)/1.55 system-ui,sans-serif;
  max-width:100%;border-top:1px solid var(--rule);padding:4px 2px}
:host(:not([data-first-look])) .rd-block-terms [data-hit]{text-decoration:underline var(--marker) .22em;text-underline-offset:.15em}
.sf-reading .rd-layer [data-record][tabindex]:is(:focus-visible,:hover,[aria-pressed=true]){
  outline:2px solid currentColor;outline-offset:1px;background:none}
@container(max-width:604px){
  .rd-weave[data-long] .rd-warp-key{display:grid}
  .rd-weave[data-long] .rd-warp b span{display:none}
  .rd-weave[data-long] .rd-warp b i{display:inline;font-style:normal}
}
@container(max-width:455px){
  .rd-weave[data-dense] .rd-warp-key{display:grid}
  .rd-weave[data-dense] .rd-warp b span{display:none}
  .rd-weave[data-dense] .rd-warp b i{display:inline;font-style:normal}
  .rd-print-row section{flex-basis:33.333%}
  .rd-weave [data-record]>b{padding-right:5px}
  .rd-print-row b{padding-inline:3px}
  .rd-warp b{font-size:12px}
}
@container(max-width:335px){
  .rd-seal-key:has(>div:nth-child(5)){grid-template-columns:repeat(3,minmax(0,1fr));row-gap:6px}
  .rd-warp b{padding-inline:1px}
}
@media(prefers-reduced-motion:no-preference){
  .rd-weave [data-knot],.rd-print-row path[data-petal]{animation:sf-thread .32s ease-out both;transform-box:fill-box;transform-origin:center}
  @keyframes sf-thread{from{transform:scale(.62);opacity:.1}}
}
`;
