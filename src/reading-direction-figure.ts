import { compass,type Bearing,type Landmark } from './reading-direction.js';
import { esc } from './text.js';
import { record } from './reading-evidence.js';
import type { ReadingPlan } from './reading.js';
const colors=['#cf4628','#a96413','#1954ab','#644698','#136549','#992355','#203742','#0c6474'];
const color=(b:Bearing)=>colors[compass.indexOf(b)];
const arrows=['↑','↗','→','↘','↓','↙','←','↖'];

/** A constant radius explicitly prevents distance from being inferred.
 * Names stay outside the medallion so collocated labels cannot collide. */
function rose(links:Landmark[]){
  const active=new Set(links.map(l=>l.bearing));
  const needles=compass.map((b,i)=>`<g transform="rotate(${i*45} 96 96)">
    <path d="M96 20V33" fill="none" stroke="#31565c" stroke-width="1.3"/>
    ${active.has(b)?`<g data-bearing="${b}"><path d="M96 96L80 58L96 24L112 58Z" fill="${colors[i]}"/>
    <path d="M96 96L96 24L112 58Z" fill="#fff" opacity=".24"/><circle cx="96" cy="45" r="4" fill="#ffedc7"/></g>`:
    '<path d="M96 96L91 67L96 50L101 67Z" fill="#a0bfb3"/>'}</g>`).join('');
  return `<svg viewBox="0 0 192 192" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <circle cx="96" cy="96" r="86" fill="#f4e8cb"/>
    <circle cx="96" cy="96" r="74" fill="#fff9e7" stroke="#213d45" stroke-width="1.3"/>
    <circle cx="96" cy="96" r="50" fill="none" stroke="#b2c8b4" stroke-dasharray="2 3"/>
    ${needles}<circle cx="96" cy="96" r="12" fill="#132e3b"/><circle cx="96" cy="96" r="6" fill="#f5b234"/>
    <text x="96" y="17" text-anchor="middle" font-size="13" font-weight="700" fill="#182f37">北</text></svg>`;
}

export function directionFigure(p:ReadingPlan){
  const facts=p.directions!;
  const rows=p.lens==='around'?facts.links:facts.landmarks.map((v,row)=>({...v,row,reversed:false}));
  if(!rows.length)return '<span>正在查找参照点…</span>';
  const signs=p.form==='signs';
  const groups=Array.from(new Set(rows.map(row=>row.reference)));
  return `<div class="${signs?'rd-signposts':'rd-roses'}">${groups.map(name=>{
    const matches=rows.filter(r=>r.reference===name);
    return `<section>${signs?'':rose(matches)}
      <div><h4>以${esc(name)}为参照</h4>${matches.map(m=>`<div ${record(p,m.row)} style="--needle:${color(m.bearing)}">
      <i aria-hidden="true">${arrows[compass.indexOf(m.bearing)]}</i><b>${m.bearing}侧</b>
      <span>${esc(m.place)}${m.reversed?' <small>反向读</small>':''}</span></div>`).join('')}</div></section>`;
  }).join('')}</div>`;
}

export const directionCSS=`
.rd-roses,.rd-signposts{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(min(215px,100%),1fr))}
.rd-roses section{text-align:center}
.rd-roses svg{max-width:190px;margin:0 auto 8px}
.rd-roses h4,.rd-signposts h4{margin:0 0 10px;font-size:16px}
.rd-roses [data-record],.rd-signposts [data-record]{display:grid;grid-template-columns:30px 60px 1fr;align-items:center;gap:7px;padding:7px 0;text-align:left}
.rd-roses [data-record]{border-top:1px solid var(--rd-rule)}
.rd-roses i,.rd-signposts i{font:700 21px/1.4 system-ui,sans-serif;color:white;text-align:center;font-style:normal}
.rd-roses i{background:var(--needle);border-radius:50%}
.rd-roses b{color:var(--needle)}
.rd-signposts section{border-left:5px solid #202f37;padding:8px 0}
.rd-signposts h4{padding-left:14px}
.rd-signposts [data-record]{color:#fff;background:var(--needle);margin:5px 0;padding:10px 16px 10px 7px;border-radius:0 19px 19px 0}
.sf-reading .rd-signposts [data-record]>span,.sf-reading .rd-roses [data-record]>span{font-size:15px;color:inherit}
.rd-signposts small{color:inherit}
@container (max-width:485px){
  .rd-roses section{display:grid;grid-template-columns:30% minmax(0,1fr);align-items:center;gap:12px;text-align:left}
  .rd-roses h4{font-size:14px}
  .rd-roses [data-record]{font-size:14px;grid-template-columns:23px 45px 1fr}
  .rd-roses i{font-size:16px}
}
`;
