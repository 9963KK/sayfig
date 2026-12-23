import { groupFigure } from './reading-group-figure.js';
import { listFigure } from './reading-list-figure.js';
import { rateFigure } from './reading-rate-figure.js';
import { requirementLimit } from './reading-options.js';
import { revisionsFigure } from './reading-revision-figure.js';
import {sourceFigure} from './reading-source-figure.js';
import { directionFigure } from './reading-direction-figure.js';
import { alternativesFigure } from './reading-choice-figure.js';
import { record } from './reading-evidence.js';
import type { GenComponent } from './types.js';
import { esc } from './text.js';
import { paint, profile, paperFan, echoPanel, echoScroll } from './reading-marks.js';
import { planReading, readingForms, readingLenses, subjects, lineLimit, readingLimit, intervalLabel, rainPlace,
  shortOverlap, clockTime, isGlyph, type ReadingPlan, type ScheduleEvent } from './reading.js';

const pct=(n:number,total:number)=>Number((100*n/total).toFixed(5))+'%';
const time=(e:ScheduleEvent)=>`<time>${intervalLabel(e)}</time>`;
const rainLabel=(e:ScheduleEvent)=>e.rain==='cancel'?'取消':e.rain==='stay'?'照常':
  e.rain==='move'?'移到'+e.destination:e.rain==='unknown'?'待确认':'原文未写';
function label(p:ReadingPlan,e:ScheduleEvent){
  const place=p.rain?rainPlace(e):e.place;
  const status=place??(p.rain&&e.rain==='cancel'?'已取消':p.lens==='wetOverlap'&&(!e.rain||e.rain==='unknown')?'安排待确认':p.lens==='venue'||p.lens==='originalVenue'?'地点待确认':'');
  return `<div class="rd-label"><div><b>${esc(e.name)}</b>
    ${status?'<span>'+esc(status)+'</span>':''}${time(e)}</div></div>`;
}

function schedule(p:ReadingPlan,live:boolean){
  const events=p.events!, spans=p.shared!;
  const lo=Math.min(...events.map(e=>e.start)),hi=Math.max(...events.map(e=>e.end));
  const span=hi-lo, vertical=p.form==='timetable';
  const ticks=[lo,...Array.from({length:Math.ceil(span/60)},(_,i)=>Math.ceil(lo/60)*60+i*60)
    .filter(t=>t-lo>=span*.2&&hi-t>=span*.2),hi];
  const every=Math.max(1,Math.ceil((ticks.length-2)/3));
  const coords=(start:number,end:number)=>'--a:'+pct(start-lo,span)+';--w:'+pct(end-start,span);
  const axis=`<div class="rd-axis" aria-hidden="true">${ticks.filter((_,i)=>!i||i===ticks.length-1||(i-1)%every===0)
      .map(t=>`<time style="--a:${pct(t-lo,span)}">${clockTime(t)}</time>`).join('')}</div>`;
  const slots=events.map((e,i)=>{
    const unknown=p.missing?.includes(i),cancel=p.rain&&e.rain==='cancel';
    const absent=unknown||cancel;
    const together=spans.filter(s=>s.rows.includes(i));
    const bar=`<div class="rd-rail"${vertical&&!live?' data-rail="'+i+'"':''} aria-hidden="true">
      ${absent?'':`<i data-slot="" style="${coords(e.start,e.end)};--color:${paint(i)}"></i>`}
      ${together.map(s=>`<i data-shared="" style="${coords(s.start,s.end)}"></i>`).join('')}
      ${together.filter(s=>shortOverlap(s,span)).map(s=>
        `<em data-short="" style="--mid:${pct((s.start+s.end)/2-lo,span)}"></em>`).join('')}
      ${absent?'<span>'+(cancel?'取消':'待确认')+'</span>':''}
      ${vertical?'<b>'+(i+1)+'</b>':''}</div>`;
    return vertical?bar:`<div class="rd-band" ${record(p,i)}>${label(p,e)}${bar}</div>`;
  }).join('');
  const plot=vertical?`<div class="rd-upright" style="--count:${events.length}">${axis}${slots}</div>
    <div class="rd-columns">${events.map((e,i)=>`<div ${record(p,i)}><i style="background:${paint(i)}">${i+1}</i>${label(p,e)}</div>`).join('')}</div>`:
    `<div class="rd-flat">${slots}${axis}</div>`;
  const details=!live&&spans.length?`<div class="rd-notes">${spans.map(s=>
    `<div data-span=""><b>${intervalLabel(s)} <small>${s.end-s.start} 分钟</small></b>
    <span>${s.place?esc(s.place)+' · ':''}${s.rows.map(j=>esc(events[j].name)).join('、')}</span></div>`).join('')}</div>`:'';
  return plot+details;
}

function rain(p:ReadingPlan){
  const events=p.events!;
  const row=(i:number)=>{
    const e=events[i],state=e.rain??'unknown';
    const mark={stay:'＝',move:'→',cancel:'×',unknown:'?'}[state];
    return `<div ${record(p,i)} data-change="${state}">
      <div class="rd-original"><b>${esc(e.name)}</b>${time(e)}</div>
      <div class="rd-delta"><span>${esc(e.place??'地点未注明')}</span>
        <i aria-hidden="true">${mark}</i><strong>${esc(rainLabel(e))}</strong></div>
    </div>`;
  };
  if(p.form==='proof')return `<div class="rd-proof">${events.map((_,i)=>row(i)).join('')}</div>`;
  // Keep the original "arcade" id for saved conversations. A shared
  // destination gets one heading, the source and result stay on the same row.
  const groups=new Map<string,{title:string;rows:number[]}>();
  events.forEach((e,i)=>{
    const place=rainPlace(e),title=place??(e.rain==='cancel'?'取消':e.rain==='stay'?'原地照常':'待确认');
    const key=place?'to:'+place:'status:'+title;
    if(!groups.has(key))groups.set(key,{title,rows:[]});
    groups.get(key)!.rows.push(i);
  });
  return `<div class="rd-arcade">${Array.from(groups.values(),g=>`<section>
    <h4>${esc(g.title)}</h4><div>${g.rows.map(row).join('')}</div></section>`).join('')}</div>`;
}

function marked(line:string,key:string){
  return line.split(key).map(esc).join('<mark>'+esc(key)+'</mark>');
}

function rhythm(p:ReadingPlan){
  const counts=p.counts!, max=Math.max(...counts), tied=max===Math.min(...counts);
  const fans=p.form==='fans', step=Math.min(15,156/max);
  const body=p.lines.map((line,i)=>{
    const warm=!tied&&p.selected.includes(i);
    const stamps=()=>`<div class="rd-stamps" aria-hidden="true">${Array.from(line,ch=>
      isGlyph(ch)?`<i data-print="">${esc(ch)}</i>`:'<span>'+esc(ch)+'</span>').join('')}</div>`;
    return `<div ${record(p,i)} style="--press:${paint(warm?1:0)}">
      ${fans?paperFan(counts[i],step,warm):stamps()}
      <span>第 ${i+1} 句 <b>${counts[i]} 字</b></span><p>${esc(line)}</p></div>`;
  }).join('');
  return `<div class="${fans?'rd-fans':'rd-press'}">${body}</div>`;
}

// A scene answers “which sentence?”. If a sentence contains the word more
// than once, a row of letter marks also shows exactly where each hit starts.
function wordLine(p:ReadingPlan,row:number){
  if(!p.occurrences!.some(matches=>matches.length>1))return '';
  const markers=new Set(p.occurrences![row]);
  let offset=0,marks='';
  for(const c of p.lines[row]){
    if(isGlyph(c))marks+=markers.has(offset)?'<i data-occurrence=""></i>':'<i></i>';
    offset+=c.length;
  }
  return '<span class="rd-letter-marks" aria-hidden="true">'+marks+'</span>';
}

function echo(p:ReadingPlan){
  const symbol=p.symbol!, strip=p.form==='scroll';
  const hits=p.occurrences!.map(a=>!!a.length);
  const art=strip?echoScroll(hits,symbol,p.counts!)+'<div class="rd-page-numbers" aria-hidden="true">'+
    hits.map((v,i)=>'<span data-rail="'+i+'"'+(v?' data-term=""':'')+'>'+(i+1)+'</span>').join('')+'</div>':'';
  return `<div class="${strip?'rd-scroll':'rd-panels'}" style="--panels:${p.lines.length}">${art}${p.lines.map((line,i)=>
    `<div ${record(p,i)}>${strip?'':echoPanel(p.scenes![i].kind,symbol,hits[i])}
    <span>第 ${i+1} 句</span><div>${wordLine(p,i)}<p>${marked(line,p.motif!)}</p></div></div>`).join('')}</div>`;
}

function quotes(p:ReadingPlan){
  const speeches=p.speeches!,heads=[...new Set(speeches.map(s=>s.speaker))],people=p.form==='portraits';
  return `<div class="${people?'rd-people':'rd-comments'}">${speeches.map((s,i)=>{
    const index=heads.indexOf(s.speaker);
    const excerpt=p.lens==='conditions'&&s.condition?marked(s.quote,s.condition):esc(s.quote);
    return `<div ${record(p,i)} style="--who:${paint(index)}">${people?profile(index):''}
      <b>${esc(s.speaker)}</b><p>${excerpt}</p>${people?'':`<span>${s.condition?'有明确前提':'未标出前提'}</span>`}</div>`;
  }).join('')}</div>`;
}

export function readingFigure(p:ReadingPlan,live=false){
  const body=p.form==='transcript'?`<ol class="rd-source">${p.lines.map((line,i)=>
    `<li ${record(p,i)}>${esc(line)}</li>`).join('')}</ol>`:
    p.groups?groupFigure(p):p.sources?sourceFigure(p):p.rates?rateFigure(p):p.subject==='lists'?listFigure(p):p.revisions?revisionsFigure(p,live):p.directions?directionFigure(p):p.options?alternativesFigure(p):p.lens==='rain'?rain(p):p.events?schedule(p,live):p.speeches?quotes(p):p.lens==='echo'?echo(p):rhythm(p);
  const caption=(text:string)=>p.rates?text.split(/(?<=[。？])/u).map(s=>'<span>'+esc(s)+'</span>').join(''):esc(text);
  return `<figure class="sf-reading ui" data-lens="${p.lens}" data-form="${p.form}" data-subject="${p.subject}">
    <h3>${live&&p.groups?'已收到 '+p.lines.length+(p.groups.expectedGroups?' / '+p.groups.expectedGroups:'')+' 份清单':caption(p.question)}</h3>${body}
    <figcaption>${p.summary?'<strong>'+caption(p.summary)+'</strong>':''}
      <small>${p.origin==='draft'?(p.subject==='schedule'?'拟议日程，实际安排待确认。':'创作草稿。'):''}${caption(p.guide)}</small></figcaption>${!live&&p.lens!=='source'?'<output aria-live="polite"></output>':''}</figure>`;
}

export const readingComponent:GenComponent={
  type:'reading',
  usage:'{subject, lens?, form?, motif?, items:[{text}]} literal source rows only. schedule (same day, unique event name HH:mm–HH:mm, optional 在地点 and 雨天移到/照常/取消), passage (one sentence per row), voices (speaker：statement). Never invent a condition, a motive or a missing venue. For options provide requirements (1–4 exact mandatory terms) and named rows. For directions provide one explicit bearing per row and optionally an anchor. For revisions supply the original announcement and explicit corrections of the same event. For lists use two complete named enumerations (one name：item、item per row, 1–12 distinct terms each). For groups use 3–6 fully named lists in the same format. Provide expectedGroups. Use membership for an overview and containment for subset relations. Use subsetOf or supersetOf with one reference list in include. Use pairDifference with two names in include for both sides. Use allGroups, unique, partial, exactly or atLeast with degree, onlyIn or together with include, except with include and exclude, or member with the exact member. An omission only means not listed. For sources use exact named statements on the same subject, one per row, e.g. 官网：集合地点为北门。 Only an explicit correction from that source replaces the specified value. Never vote on which source is right. For rates use one group per row (e.g. 渠道甲：1000 人访问，60 人下单。 or 场次甲：120 人报名，90 人到场。). Use only complete pairs of people for the same task. For echo provide the exact original motif. Omit form to choose automatically.',
  schema:{type:'object',required:['subject','items'],additionalProperties:false,properties:{
    origin:{type:'string',enum:['draft']},subject:{type:'string',enum:[...subjects]},lens:{type:'string',enum:Object.keys(readingLenses)},
    form:{type:'string',enum:Object.keys(readingForms)},motif:{type:'string',minLength:1,maxLength:12},
    anchor:{type:'string',minLength:1,maxLength:18},emphasis:{type:'string',enum:['shortest','longest']},
    change:{type:'string',enum:['move','cancel','stay','unknown']},
    expectedGroups:{type:'integer',minimum:3,maximum:6},degree:{type:'integer',minimum:1,maximum:6},
    include:{type:'array',minItems:1,maxItems:6,items:{type:'string',minLength:1,maxLength:16}},
    exclude:{type:'array',minItems:1,maxItems:6,items:{type:'string',minLength:1,maxLength:16}},
    member:{type:'string',minLength:1,maxLength:24},
    rank:{type:'string',enum:['highest','lowest']},
    requirements:{type:'array',minItems:1,maxItems:requirementLimit,items:{type:'string',minLength:1,maxLength:16}},
    items:{type:'array',minItems:2,maxItems:readingLimit,items:{type:'object',required:['text'],additionalProperties:false,
      properties:{text:{type:'string',minLength:1,maxLength:lineLimit}}}}
  }},
  render(block,c){
    const p=planReading(block,{},c.live);
    return p?readingFigure(p,c.live):c.live?'<div class="rd-wait ui">正在核对原文…</div>':'';
  }
};
