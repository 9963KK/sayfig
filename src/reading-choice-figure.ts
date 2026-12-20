import { record } from './reading-evidence.js';
import type { ReadingPlan } from './reading.js';
import type { Availability, RequirementCheck } from './reading-options.js';
import { esc } from './text.js';

const result={present:'符合',absent:'有缺项',unknown:'待确认'};
const labels={present:'有',absent:'缺少',unknown:'待确认'};

function door(state:Availability){
  const arch='M29 117V60A51 51 0 0 1 131 60V117Z';
  const scene=state==='present'?`<path d="${arch}" fill="#173f42"/><path d="M40 117V60A40 40 0 0 1 120 60V117Z" fill="#aedde2"/>
    <circle cx="83" cy="51" r="16" fill="#ffb826"/><path d="M40 117V73L67 57L104 90L119 72V117Z" fill="#388264"/>
    <path d="M40 117V97Q62 101 86 88Q106 78 120 77V117Z" fill="#125043"/>
    <path d="M80 117Q54 98 83 88Q68 103 104 117Z" fill="#ffead5"/>
    <path d="M40 117V53L17 37V108ZM120 117V53L143 37V108Z" fill="#087157"/>
    <path d="M17 51L40 67V73L17 57ZM120 67L143 51V57L120 73Z" fill="#e6c449"/>`:
    state==='absent'?`<path d="${arch}" fill="#852e22"/><path d="M39 117V60A41 41 0 0 1 121 60V117Z" fill="#db5932"/>
      <path d="M80 19V117M49 61V117M111 61V117" fill="none" stroke="#9a3322" stroke-width="3"/>
      <circle cx="80" cy="42" r="14" fill="#ffb62c"/><path d="M12 62H148V82H12Z" fill="#152d3b"/>
      <g fill="#f5e9cb"><circle cx="26" cy="72" r="3"/><circle cx="134" cy="72" r="3"/></g>`:
    `<path d="${arch}" fill="#f8eed5" stroke="#745633" stroke-width="3" stroke-dasharray="6 5"/>
      <path d="M61 52A20 20 0 1 1 89 70Q80 72 80 83" fill="none" stroke="#765330" stroke-width="10"/>
      <circle cx="80" cy="96" r="5" fill="#765330"/>`;
  return `<svg viewBox="0 0 160 120" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${scene}
    <path d="M4 116H156V120H4Z" fill="#182f37"/></svg>`;
}
const glyph=(c:RequirementCheck)=>`<span class="rd-status" data-state="${c.state}"><i aria-hidden="true"></i>${labels[c.state]}</span>`;
export function alternativesFigure(p:ReadingPlan){
  const options=p.options!,required=p.requirements!;
  const head=`<div class="rd-terms">必须具备 <b>${required.map(esc).join('、')}</b></div>`;
  if(p.form==='doors')return head+`<div class="rd-doors">${options.map((o,i)=>
    `<section ${record(p,i)} data-state="${o.state}">${door(o.state)}
      <b>${esc(o.name)}</b><strong>${result[o.state]}</strong>
      ${required.length>1?`<div class="rd-door-checks">${o.checks.map(c=>
        `<div>${glyph(c)}<span>${esc(c.term)}</span></div>`).join('')}</div>`:''}
      <p>${esc(o.description)}</p>
      ${p.lens==='gaps'&&required.length===1&&o.checks.some(c=>c.state==='unknown')?'<small>待问 · '+o.checks.filter(c=>c.state==='unknown').map(c=>esc(c.term)).join('、')+'</small>':''}</section>`
  ).join('')}</div>`;
  return head+`<div class="rd-matrix${required.length<=2?' rd-compact':''}" style="--terms:${required.length}">
    <div class="rd-head"><b>选项</b>${required.map(t=>'<b>'+esc(t)+'</b>').join('')}<b class="rd-source-label">原文</b></div>
    ${options.map((o,i)=>`<div ${record(p,i)}>
      <b>${esc(o.name)}<small>${result[o.state]}</small></b>
      ${o.checks.map(c=>`<div><span>${esc(c.term)}</span>${glyph(c)}</div>`).join('')}
      <p>${esc(o.description)}</p></div>`).join('')}
  </div>`;
}
export const choiceCSS=`
.rd-terms{font-size:14px;line-height:1.65;margin:0 0 18px}
.rd-terms b{margin-left:6px;color:#163d35}
.rd-doors{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(144px,100%),1fr));gap:20px 12px}
.rd-doors section{text-align:center}
.rd-doors svg{max-width:164px;margin:0 auto 12px}
.rd-doors b{margin-right:7px}
.rd-door-checks{display:grid;gap:8px;margin:12px auto;text-align:left;width:fit-content}
.rd-door-checks>div,.rd-door-checks .rd-status{display:flex;align-items:center;gap:8px;font-size:13px}
.rd-door-checks .rd-status{font-size:0;gap:0}
.rd-door-checks span{min-width:0}
.rd-door-checks i{flex:none}
.rd-doors [data-state=present] strong{color:#136046}
.rd-doors [data-state=absent] strong{color:#99351e}
.rd-doors [data-state=unknown] strong{color:#70522f}
.rd-doors p,.rd-matrix p{font-size:14px;line-height:1.7;margin:5px 0}
.rd-matrix>div{display:grid;align-items:center;gap:6px 12px;grid-template-columns:minmax(90px,1.35fr) repeat(var(--terms), minmax(0,1fr));border-top:1px solid var(--rd-rule);padding:10px 0}
.rd-matrix p{grid-column:1/-1;color:#465457;margin:0}
.rd-matrix [data-record]>div>span:first-child{display:none}
.rd-matrix .rd-head{font-size:13px;font-weight:500;color:#485956;border-top:2px solid #172d39}
.rd-matrix small{display:block}
.rd-matrix .rd-status{display:inline-flex;flex-flow:row wrap;align-items:center;gap:6px;font-size:13px}
.rd-matrix [data-hit]>b{border-left:3px solid #245045;padding-left:8px}
.rd-status i{display:grid;place-items:center;width:23px;height:23px;font-style:normal;font-size:14px;line-height:1;color:white;background:#14664b;border-radius:50%}
.rd-status[data-state=present] i:after{content:"";width:10px;height:5px;border:solid white;border-width:0 0 2px 2px;transform:translateY(-1px) rotate(-45deg)}
.rd-status[data-state=absent] i{background:#b94325;border-radius:3px}
.rd-status[data-state=absent] i:after{content:"";width:12px;height:2px;background:white}
.rd-status[data-state=unknown] i{background:none;color:#714514;border:1.5px dashed currentColor}
.rd-status[data-state=unknown] i:after{content:"?";font-weight:700}
.rd-source-label{display:none}
@container (min-width:575px){
  :host(:not([data-first-look])) .rd-matrix.rd-compact>div{grid-template-columns:minmax(87px,1fr) repeat(var(--terms),minmax(66px,.92fr)) minmax(120px,2fr)}
  :host(:not([data-first-look])) .rd-matrix.rd-compact p{grid-column:auto}
  :host(:not([data-first-look])) .rd-matrix.rd-compact .rd-source-label{display:block}
}
@container (max-width:490px){
  .rd-doors{grid-template-columns:1fr;gap:17px}
  .rd-doors section{display:grid;grid-template-columns:34% minmax(0,1fr) auto;text-align:left;align-items:baseline;column-gap:7px}
  .rd-doors svg{grid-row:1/4;margin:0;align-self:center}
  .rd-doors p,.rd-doors section small,.rd-door-checks{grid-column:2/4}
  .rd-door-checks{margin:7px 0;display:flex;flex-wrap:wrap;width:auto;gap:6px 14px}
  .rd-door-checks>div{gap:4px}
  .rd-doors strong{font-size:14px}
  .rd-matrix .rd-head{display:none}
  .rd-matrix>div{grid-template-columns:1fr}
  .rd-matrix [data-record]>div{display:grid;grid-template-columns:1fr 86px;gap:10px;align-items:center;font-size:14px}
  .rd-matrix [data-record]>div>span:first-child{display:block}
  .rd-matrix small{display:inline;margin-left:8px}
}
`;
