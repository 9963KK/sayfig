import { record } from './reading-evidence.js';
import type { ReadingPlan } from './reading.js';
import { esc } from './text.js';

export function revisionsFigure(p:ReadingPlan,live:boolean){
  const revisions=p.revisions!, latest=revisions.length-1;
  const entries=revisions.map((r,i)=>{
    const current=!live&&i===latest;
    return `<section ${record(p,i)}${current?' data-latest=""':''}>
      <div class="rd-sheet"><b>${esc(r.event)}</b><strong>${esc(r.when)}</strong>
        <span>${!i?'原公告':current?'更正后':'第 '+i+' 次更正'}</span></div>
      <div class="rd-evidence"><b>原文第 ${i+1} 条</b><p>${esc(p.lines[i])}</p>
      ${r.released?' <small>'+esc(r.released)+'是发布时间</small>':''}</div></section>`;
  }).join('');
  return `<div class="${p.form==='calendar'?'rd-calendar':'rd-redline'}">${entries}</div>`;
}

export const revisionCSS=`
.rd-calendar{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(199px,100%),1fr));gap:24px 20px}
.rd-sheet{background:#fffdf8;border:1px solid #d6c7ab;box-shadow:0 3px 0 #f1e1c1,0 4px 0 #d2c3a6;position:relative;text-align:center}
.rd-sheet>*{display:block}
.rd-sheet b{color:white;background:#3a4d53;font-size:15px;line-height:1.35;padding:11px 18px}
.rd-calendar .rd-sheet b:before,.rd-calendar .rd-sheet b:after{content:"";position:absolute;top:-8px;left:12px;border:1.5px solid #182534;border-radius:8px;background:#f2deb5;width:6px;height:18px}
.rd-calendar .rd-sheet b:after{right:12px;left:auto}
.rd-sheet strong{position:relative;width:fit-content;margin:0 auto;padding:13px 8px 8px;color:#485758;text-wrap:balance;font:700 clamp(26px,6cqi,48px)/1.24 Georgia,"Songti SC","Noto Serif CJK SC",serif}
.rd-sheet span{padding:0 4px 10px;color:#465255;font-size:13px}
.rd-evidence{margin-top:18px;font-size:14px;line-height:1.7}
.rd-evidence b{color:var(--rd-muted);font-size:12px;display:block;margin-bottom:5px}
.rd-evidence small{display:inline-block;padding:2px 7px;margin-top:6px;border-radius:3px;color:#493813;background:#ffeaac}
.rd-calendar [data-latest] .rd-sheet b{background:#c2462c}
[data-hit]>.rd-evidence>b{color:#972b17}
[data-latest]>.rd-sheet strong{color:#a22e16}
.rd-redline section{display:grid;grid-template-columns:minmax(100px,33%) minmax(0,1fr);gap:22px;align-items:center;border-block:1px solid var(--rd-rule);padding:10px 0}
.rd-redline section+section{border-top:none}
.rd-redline .rd-evidence{margin:0}
.rd-redline .rd-sheet{background:none;border:none;box-shadow:none}
.rd-redline .rd-sheet b{background:none;color:inherit;padding:4px;font-size:13px}
.rd-redline .rd-sheet strong{padding:7px 0;font-size:clamp(21px,4.6cqi,34px)}
.rd-redline .rd-sheet span{padding-bottom:5px}
.rd-redline [data-latest] .rd-sheet strong{border:2px solid #b9442b;padding:2px 14px;margin-block:4px;transform:rotate(-3deg);border-radius:40%}
.rd-redline [data-record]:has(~ section) .rd-sheet strong:after{content:"";position:absolute;top:50%;left:-4%;width:108%;height:3px;background:#b9442b;transform:rotate(-12deg)}
@container (max-width:445px){
  .rd-calendar{grid-template-columns:1fr}
  .rd-calendar section{display:grid;grid-template-columns:41% minmax(0,1fr);gap:15px;align-items:center}
  .rd-calendar .rd-sheet b{font-size:13px}
  .rd-calendar .rd-evidence{margin:0}
  .rd-redline section{gap:14px}
}
`;
