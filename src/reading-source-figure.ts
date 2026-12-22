import {esc} from './text.js';
import {record} from './reading-evidence.js';
import type {ReadingPlan} from './reading.js';

// Columns include the old statements. A correction changes the mark in the
// original cell, never the value under which that source used to appear.
export function sourceFigure(plan:ReadingPlan){
  const {rows,withdrawn,groups,links}=plan.sources!;
  const entries=Array.from(new Set(rows.map(row=>row.value)));
  const attrs=(i:number)=>record(plan,i)+' data-statement="'+(withdrawn.includes(i)?'withdrawn':'open')+'"';
  const byline=(i:number)=>{
    const row=rows[i];
    return '<b>'+esc(row.source)+'</b>'+(withdrawn.includes(i)?'<small>已更正</small>':row.replaces?'<small>更正后</small>':'');
  };
  if(plan.form==='register'){
    const header='<b>来源</b>'+entries.map(value=>
      '<b'+(groups.some(g=>g.value===value)?'':' data-old=""')+'>'+esc(value)+'</b>').join('');
    const lines=rows.map((row,i)=>{
      const cells=entries.map((value,col)=>'<span data-col="'+col+'">'+
        (value===row.value?'<i aria-hidden="true"></i>':'')+'</span>').join('');
      return '<div '+attrs(i)+'><div>'+byline(i)+'</div>'+cells+'</div>';
    }).join('');
    return `<div class="rd-register" style="--columns:${entries.length}">
      <div class="rd-register-head">${header}</div>${lines}</div>`;
  }
  // Keep the ink of a value when another group disappears. Each old quote
  // has one target in the correction history, beyond the current groups.
  const strips=entries.map((value,tone)=>{
    const group=groups.find(g=>g.value===value);
    if(!group)return '';
    return `<section data-tone="${tone%3}"><h4>${esc(value)}</h4>${group.rows.map(i=>
      '<div '+attrs(i)+'>'+byline(i)+'</div>').join('')}</section>`;
  }).join('');
  const changes=links.map(({from,to})=>`<div ${attrs(from)}>
    <div>${byline(from)}</div><del>${esc(rows[from].value)}</del>
    <i aria-hidden="true">→</i><ins>${esc(rows[to].value)}</ins></div>`).join('');
  return `<div class="rd-clippings" style="--columns:${Math.min(groups.length,3)}">
    ${strips}${changes?'<div class="rd-amendments">'+changes+'</div>':''}</div>`;
}
