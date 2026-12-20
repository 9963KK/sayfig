import {esc} from './text.js';
import type {ReadingPlan} from './reading.js';
import {matchesListFocus,readList,type ListComparison,type ListLens,type ListItem} from './reading-lists.js';

const coral='#be4027',blue='#2548b8',dark='#132e3c';
const typeName={first:'仅第一份',both:'两边都有',second:'仅第二份'};

// A single item key links the same name across drawings. Original row
// indices alone cannot distinguish two different names in the same list.
function record(c:ListComparison,i:number,lens:ListLens){
  const {name,positions,group}=c.items[i];
  const source=c.lists.map((list,j)=>list.name+' · '+(positions[j]===null?'未列出':'第 '+(positions[j]!+1)+' 项')).join('　');
  return `data-record="term-${i}" data-membership="${group}"${matchesListFocus(group,lens)?' data-hit=""':''}
    role="button" tabindex="0" aria-pressed="false" aria-label="${esc(name+'，'+typeName[group]+'。核对出处')}"
    data-original="${esc('「'+name+'」　'+source)}" data-term="${esc(name)}"`;
}

// Two paper shapes, printed once each. Their shared region spans exactly
// the middle third. Curves meet at (300, 120 - 60 sqrt(3)) on both ellipses.
const vault=`<svg class="rd-arch-top" viewBox="0 0 600 120" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
  <path d="M0 120A200 120 0 0 1 400 120Z" fill="${coral}"/>
  <path d="M200 120A200 120 0 0 1 600 120Z" fill="${blue}"/>
  <path d="M200 120A200 120 0 0 1 300 16.077A200 120 0 0 1 400 120Z" fill="${dark}"/>
  <g stroke="#ffedca" stroke-width="1.25" fill="none" opacity=".68">${[12,21,30].map(d=>
    `<path d="M${d} 120A${200-d} ${120-d*.6} 0 0 1 ${400-d} 120M${200+d} 120A${200-d} ${120-d*.6} 0 0 1 ${600-d} 120"/>`).join('')}</g></svg>`;

function arches(c:ListComparison,lens:ListLens){
  const labels={first:'仅'+c.lists[0].name,both:'两边都有',second:'仅'+c.lists[1].name};
  function zone(group:ListItem['group'],color:string){
    const rows=c.items.map(({name,group:g},i)=>g===group?
      `<div ${record(c,i,lens)}><b>${esc(name)}</b></div>`:'').join('');
    return `<section${rows?'':' data-empty=""'} style="--print:${color}" data-zone="${group}"${matchesListFocus(group,lens)?' data-target=""':''}>
      <h4>${esc(labels[group])}</h4>${rows||'<p>没有</p>'}</section>`;
  }
  return `<div class="rd-arches">${vault}${zone('first',coral)}${zone('both',dark)}${zone('second',blue)}</div>`;
}

// One leaf per membership. All leaves use the same template, length and
// height. Absence leaves the paper blank even if both inks look identical.
function leaf(second:boolean){
  return `<svg viewBox="0 0 140 40" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" data-leaf="${second?'second':'first'}">
    <g${second?' transform="translate(140 0) scale(-1 1)"':''}>
      <path fill="${second?'#0b655d':coral}" d="M0 1C40 0 91 1 119 20C90 44 33 40 0 1Z"/>
      <path fill="${second?'#094046':'#912619'}" d="M0 1Q40 18 119 20C90 44 33 40 0 1Z"/>
      <path d="M11 5Q51 19 119 20M35 12L46 24M59 16L46 6M78 18L65 9M97 19L83 12M63 17L78 30M88 19L96 25" fill="none" stroke="#f8e3a1" stroke-width="1.1"/>
      <path d="M119 20H140" stroke="#435247" stroke-width="1.1"/>
    </g></svg>`;
}

function leaves(c:ListComparison,lens:ListLens){
  const [a,b]=c.lists;
  return `<div class="rd-leaves"><div class="rd-sides"><b>${esc(a.name)}</b><i></i><b>${esc(b.name)}</b></div>${
    c.items.map(({name,positions},i)=>`<div ${record(c,i,lens)}>${positions[0]!==null?leaf(false):''}
      <b>${esc(name)}</b>${positions[1]!==null?leaf(true):''}</div>`).join('')}</div>`;
}

export function listFigure(p:ReadingPlan){
  if(!p.comparison){
    // Until commit, show only intact source rows. Do not place a term in
    // an exclusive region while a matching row can still arrive.
    return `<div class="rd-arriving">${p.lines.map((line,i)=>{
      const list=readList(line)!;
      return `<div data-record="${i}"><b>${esc(list.name)}</b><p>${list.entries.map(esc).join('、')}</p></div>`;
    }).join('')}</div>`;
  }
  const lens=p.lens as ListLens;
  const sources=p.lines.map((line,i)=>`<span hidden data-list="${i}">${esc(line)}</span>`).join('');
  return (p.form==='arches'?arches(p.comparison,lens):leaves(p.comparison,lens))+sources;
}

export const listCSS=`
.sf-reading[data-subject=lists]{--brick:${coral};--jade:#0b655d}
.rd-arches{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:start;text-align:center;isolation:isolate}
.sf-reading .rd-arch-top{grid-column:1/-1;display:block;margin-bottom:-1px}
.rd-arches section{background:var(--print);color:#fffaf0;padding-bottom:10px;display:grid;grid-template-columns:minmax(0,1fr)}
.sf-reading .rd-arches h4,.rd-arches [data-record],.rd-arches p{padding:8px clamp(4px,1cqi,10px);min-height:38px;display:grid;align-items:center;margin:0;line-height:1.4}
.sf-reading .rd-arches h4{font-size:clamp(12px,3.5cqi,14px);font-weight:500;margin-bottom:5px;position:relative;padding-top:0}
.rd-arches h4:after{content:"";height:1px;position:absolute;inset:auto 10% 0;background:#fff7de66}
:host(:not([data-first-look])) .rd-arches [data-target] h4:after{height:3px;background:#ffda73}
.rd-arches [data-record]{font-size:clamp(14px,4cqi,17px)}
.rd-arches [data-empty]{padding-bottom:0}
.sf-reading .rd-arches [data-empty] p{min-height:0;padding:5px 3px;color:var(--print);font-size:13px;line-height:1.45;background:var(--rd-paper)}
.rd-arches b,.rd-arches h4,.rd-leaves b{text-wrap:balance;white-space:pre-wrap;overflow-wrap:anywhere}
.sf-reading .rd-arches [data-record]:is(:focus-visible,[aria-pressed=true]){outline:2px solid #fff6cd;outline-offset:-4px;background:#0002}
.sf-reading .rd-arches [data-record]:hover{background:#0002}
.rd-leaves{max-width:500px;margin:0 auto;isolation:isolate;position:relative;background:linear-gradient(#465c52,#465c52) center / 1px 100% no-repeat;padding-bottom:8px}
.rd-leaves .rd-sides,.rd-leaves [data-record]{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,41%) minmax(0,1fr);align-items:center;text-align:center;min-height:42px}
.rd-leaves b{line-height:1.42;font-size:clamp(14px,4.4cqi,17px)}
.rd-leaves [data-record] b{grid-column:2;grid-row:1;z-index:1;background:var(--rd-paper);padding:4px 7px;max-width:100%;justify-self:center}
.rd-leaves [data-leaf]{grid-row:1;width:100%;max-width:147px;justify-self:end}
.rd-leaves [data-leaf=second]{grid-column:3;justify-self:start}
.rd-leaves [data-leaf=first]{grid-column:1}
.rd-leaves [data-record]:has([data-leaf=first])::before,.rd-leaves [data-record]:has([data-leaf=second])::after{
  content:"";grid-row:1;grid-column:2;width:51%;height:1px;background:#596a5b;justify-self:start}
.rd-leaves [data-record]:has([data-leaf=second])::after{justify-self:end}
@container (max-width:350px){
  .rd-leaves .rd-sides,.rd-leaves [data-record]{grid-template-columns:minmax(0,1fr) minmax(0,51%) minmax(0,1fr)}
  .rd-leaves [data-record] b{padding-inline:5px}
  .rd-leaves [data-leaf]{transform:scaleY(1.45)}
}
.rd-leaves .rd-sides{margin-bottom:8px}
.rd-leaves .rd-sides b{color:var(--brick)}
.rd-leaves .rd-sides b:last-child{color:var(--jade)}
.rd-sides i{background:#183a39;width:10px;height:10px;justify-self:center;border-radius:50%}
:host(:not([data-first-look])) .rd-leaves [data-hit] b{background:linear-gradient(transparent 65%,#ffe1a0 65% 88%,transparent 88%) var(--rd-paper)}
.rd-arriving>div{padding:8px 0 8px 16px;border-left:6px solid var(--brick);margin-bottom:8px}
.rd-arriving>div+div{border-color:var(--jade)}
@media(prefers-reduced-motion:no-preference){
  .rd-arriving [data-record].rt-enter,.rd-leaves [data-leaf]{animation:sf-list-in .28s ease-out both}
  .rd-leaves [data-leaf=first]{transform-origin:right bottom}
  .rd-leaves [data-leaf=second]{transform-origin:left bottom}
  @keyframes sf-list-in{from{opacity:0;transform:scale(.87)}}
}
`;
