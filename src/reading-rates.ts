import {rateIntent,rateScope,type RateTask} from './rate-query.js';
import {rateKinds,rateName,rateRows,rateMetrics,rateLabels,rateLine,
  type RateSample,type RateKind,type RateFacts,type RateLens,type RateMetric,type RateRank} from './rates.js';
import type {ReadingGap} from './reading-goal.js';

type Field={event:string;value:number};
const groupCount='(\\d{1,3}(?:,\\d{3})+|\\d+)';
const eventName='(访问|下单|报名|到场)';
const numberFirst=new RegExp('^'+groupCount+'\\s*人\\s*'+eventName+'$','u');
const labelFirst=new RegExp('^'+eventName+'(人数)?\\s*(?:为|有|[:：])?\\s*'+groupCount+'\\s*(人)?$','u');
const amount=(s:string)=>Number(s.replaceAll(',',''));
function field(text:string):Field|undefined{
  const s=text.trim();
  const n=numberFirst.exec(s);
  if(n)return {event:n[2],value:amount(n[1])};
  const m=labelFirst.exec(s);
  if(m&&(m[2]||m[4]))return {event:m[1],value:amount(m[3])};
}

const kinds=Object.keys(rateKinds) as RateKind[];
function namedRow(line:string){
  const s=line.trim().replace(/[。；;]$/u,'');
  const named=/^([^：:，,、]{1,24})\s*[：:]\s*(.+)$/u.exec(s)??
    /^([^：:，,、]{1,24}?)\s*(?:有(?=\s*\d)|\s+(?=\d+\s*人))\s*(.+)$/u.exec(s);
  if(!named)return;
  const name=named[1].trim();
  if(!rateName(name))return;
  return {name,payload:named[2]};
}
function readRow(line:string){
  const group=namedRow(line);
  if(!group)return;
  // A comma may be part of a grouped number. Require two complete fields.
  const {name,payload}=group;
  for(const split of payload.matchAll(/[，,、]/gu)){
    const a=field(payload.slice(0,split.index)),b=field(payload.slice(split.index!+1));
    if(!a||!b)continue;
    for(const kind of kinds){
      const {base,count}=rateKinds[kind];
      if(a.event===base&&b.event===count)return {kind,sample:{name,base:a.value,count:b.value}};
      if(b.event===base&&a.event===count)return {kind,sample:{name,base:b.value,count:a.value}};
    }
  }
}

export function rateFacts(lines:string[],live=false):RateFacts|undefined{
  let kind:RateKind|undefined;
  const rows:RateSample[]=[];
  for(const line of lines){
    const row=readRow(line);
    if(!row||kind&&row.kind!==kind)return;
    kind=row.kind;
    rows.push(row.sample);
  }
  const facts=rateRows(rows,live);
  if(facts&&kind)return {...facts,kind};
}
export const rateGap='请逐行核对名称和两项人数。每组都要写访问与下单人数，或报名与到场人数。名称不能重复，后一项不能超过前一项。';
// Explain the first error only after the complete set has failed validation.
// A recognizable field in a broken record is never used as a measurement.
export function rateProblem(lines:string[],expected?:RateKind){
  if(lines.length>12)return '一次最多比较 12 组。请拆分记录后再比较。';
  if(lines.some(line=>line.length>160))return '每组请用一行写清组名与两项人数，每行最多 160 个字符。';
  const parsed=lines.map(readRow),kind=expected??parsed.find(row=>row)?.kind;
  if(!kind)return rateGap;
  const labels=rateLabels(kind),events=rateKinds[kind],names=new Set<string>();
  for(const [i,row] of parsed.entries()){
    const group=namedRow(lines[i]);
    if(!group)return '第 '+(i+1)+' 条记录不完整。请用组名、'+labels.base+'和'+labels.count+'写成一行。';
    const who='「'+group.name+'」';
    if(names.has(group.name))return who+'的组名重复。请核对是否属于同一组。';
    names.add(group.name);
    if(!row){
      const known=group.payload.split(/[，、]|,(?!\d{3}(?:\D|$))/u).map(s=>field(s)?.event);
      const missing=(['base','count'] as const).filter(key=>!known.includes(events[key])).map(key=>labels[key]);
      if(missing.length)return '请核对'+who+'的'+missing.join('和')+'，用确切的非负整数人数填写。';
      return who+'只需写一组'+labels.base+'与'+labels.count+'，请核对重复或多余的内容。';
    }
    if(row.kind!==kind)return who+'的统计口径与其他组不同。请统一使用'+labels.base+'和'+labels.count+'。';
    if(!Number.isSafeInteger(row.sample.base)||!Number.isSafeInteger(row.sample.count))return who+'的人数超出了安全整数范围。';
    if(row.sample.count>row.sample.base)return who+'的'+labels.count+'超过了'+labels.base+'，请核对人数和范围。';
  }
  return lines.length<2?'请再补充一组'+labels.base+'和'+labels.count+'。':rateGap;
}
const need=(reason:string):ReadingGap=>({subject:'rates',action:'clarify',reason});
function choices(kind:RateKind):ReadingGap{
  const {base,count,rate}=rateLabels(kind);
  return {...need('已找到'+base+'和'+count+'。你想比较哪一项？'),
    prompts:['哪一组'+count+'最多？','哪一组'+rate+'最高？','比较'+count+'和'+rate+'。']};
}

const sourceHint=(s:string)=>/\d/u.test(s)&&/(?:访问|下单|报名|到场)/.test(s);
const splitRows=(s:string)=>(s.match(/[^。；;！？!?\n]+[。；;！？!?]*/gu)??[]).map(row=>row.trim()).filter(Boolean);
const intro=/^(?:根据以下数据|渠道数据|各渠道数据|数据|记录|报名情况)(?:如下)?\s*[：:]\s*/u;
type RateMatch=RateTask & {lines:string[];query:string;source:'question'|'answer'};

export function rateQuestion(question:string,answer=''):RateMatch|ReadingGap|undefined{
  const text=question.replace(/\r\n?/gu,'\n').trim().replace(intro,'');
  let raw=text,query='',source:'question'|'answer'='question';
  // A provider may supply exactly the labelled rows for a standalone request.
  // Do not extract two convenient numbers from an explanatory paragraph.
  if(!sourceHint(text)&&answer&&text.length<=240&&/转化率|下单人数|报名人数|到场率|到场人数|渠道表现/.test(text)){
    raw=answer.trim().replace(intro,'');
    query=text;
    source='answer';
  }
  if(!sourceHint(raw)||raw.length>6000)return;
  if(!query){
    const prefix=/^([^\n：:。；;？?]{2,95})[：:]\s*([\s\S]+)$/u.exec(raw);
    if(prefix&&!sourceHint(prefix[1])&&/比较|对比|哪|谁|分别|看看/.test(prefix[1])&&sourceHint(prefix[2].split(/[。；;\n]/u)[0])&&
      /[:：]/u.test(prefix[2].split(/[。；;\n]/u)[0])){
      query=prefix[1];
      raw=prefix[2];
    }
  }
  const lines=splitRows(raw);
  // A final comma may introduce the question. Split only when the part
  // before it is already a complete record.
  if(!query&&lines.length&&lines.at(-1)!.length<=320){
    const last=lines.at(-1)!;
    for(const part of last.matchAll(/[，,]\s*(?=哪|谁|只看|比较|对比|请问)/gu)){
      if(!readRow(last.slice(0,part.index)))continue;
      lines[lines.length-1]=last.slice(0,part.index);
      lines.push(last.slice(part.index!+part[0].length));
      break;
    }
  }
  if(lines.length<2||lines.length>16)return;
  const candidates=lines.filter(s=>sourceHint(s)&&/[:：]|有\s*\d|\s+\d+\s*人/.test(s));
  if(!candidates.length||!candidates.some(s=>s.length<=160&&readRow(s))&&
    !(candidates.length>=2&&/访问/.test(raw)&&/下单/.test(raw)&&/转化率/.test(text)))return;
  if(!query){
    const request=(s:string)=>!sourceHint(s)&&!/[：:]\s*\S|未提供|未知|没写|未写|待定|待确认|少量|大约|约有|不足|[一二三四五六七八九十百千万]人/u.test(s);
    const before:string[]=[],after:string[]=[];
    while(lines.length&&request(lines[0]))before.push(lines.shift()!);
    while(lines.length&&request(lines.at(-1)!))after.unshift(lines.pop()!);
    query=[...before,...after].join('，');
  }
  const facts=lines.length<=12&&lines.every(s=>s.length<=160)&&rateFacts(lines);
  if(!facts)return source==='question'?need(rateProblem(lines)):undefined;
  if(!query){
    const conflict=rateScope(facts);
    return conflict?need(conflict):choices(facts.kind);
  }
  const target=rateIntent(query,facts);
  if(!target)return source==='question'?choices(facts.kind):undefined;
  if('action' in target)return target;
  return {lines,...target,query,source};
}

export function rateQuestionText(kind:RateKind,lens:RateLens,rank?:RateRank){
  const labels=rateLabels(kind);
  const count=rank==='lowest'?'最少':'最多',rate=rank==='lowest'?'最低':'最高';
  return lens==='countRate'?'谁的'+labels.count+count+'？谁的'+labels.rate+rate+'？':
    '哪一组'+labels[lens]+(lens==='rate'?rate:count)+'？';
}
export function rateEvidence(kind:RateKind,lens:RateLens){
  const labels=rateLabels(kind);
  return lens==='base'||lens==='count'?'直接比较各组的'+labels[lens]+'，并列时全部保留。':
    (lens==='countRate'?'两项分开比较。':'')+labels.rate+' = '+labels.count+' ÷ '+labels.base+'。分母为零时不参与比例比较。';
}
export const rateValue=(row:RateFacts['rows'][number],metric:RateMetric)=>
  metric==='rate'?row.percent:row[metric]+' 人';
export function rateResult(facts:RateFacts,lens:RateLens,rank?:RateRank){
  const {kind,rows}=facts,labels=rateLabels(kind),low=rank==='lowest';
  const selected=new Set<number>();
  const summaries=rateMetrics(lens).map(metric=>{
    const best=(low?facts.lowest:facts.leaders)[metric];
    for(const i of best)selected.add(i);
    const label=labels[metric];
    if(!best.length)return '能算出'+label+'的记录不足两组，暂不排名。';
    const value=rateValue(rows[best[0]],metric);
    const names=best.map(i=>rows[i].name).join('、');
    if(best.length===rows.length)return '各组'+label+'相同，均为 '+value+'。';
    const extremum=metric==='rate'?(low?'最低':'最高'):(low?'最少':'最多');
    return names+'的'+label+(best.length>1?'并列':'')+extremum+'，'+(best.length>1?'均为 ':'')+value+'。';
  });
  if(lens==='countRate'||lens==='rate'){
    const missing=rows.filter(row=>!row.base).map(row=>row.name);
    if(missing.length)summaries.push(missing.join('、')+'的'+labels.base+'为 0，无法计算'+labels.rate+'。');
  }
  return {summary:summaries.join(''),selected:[...selected].sort((a,b)=>a-b)};
}

// Alter only a named cell. A derived rate is never a writable observation.
export function rateEdit(q:string,facts:RateFacts){
  const match=/^(?:请)?(?:把|将)?[「“"]?(.{1,24}?)[」”"]?(?:的)?\s*(访问人数|下单人数|报名人数|到场人数|转化率|到场率)\s*(?:改为|改成|调整到|改到|更正为)\s*(.+)$/u.exec(q);
  if(!match)return;
  const [,name,metric,n]=match,labels=rateLabels(facts.kind);
  const i=facts.rows.findIndex(r=>r.name===name.trim());
  if(i<0)return {reason:'请使用原文中的完整组名。'};
  if(metric!==labels.base&&metric!==labels.count)return {reason:'请修改原始的'+labels.base+'或'+labels.count+'，比例会随之重算。'};
  if(!/^(?:\d{1,3}(?:,\d{3})+|\d+)\s*人?$/u.test(n))return {reason:'请只填写一个非负整数人数。'};
  const row={...facts.rows[i],[metric===labels.base?'base':'count']:amount(n.replace(/\s*人$/u,''))};
  if(!Number.isSafeInteger(row.count)||!Number.isSafeInteger(row.base)||row.count>row.base)
    return {reason:'请核对人数，'+labels.count+'不能超过'+labels.base+'。'};
  return {i,text:rateLine(facts.kind,row)};
}
