import {calculateMetric} from '../dist/index.js';
import {sequence} from '../dist/relations.js';
import {rateFormatter} from '../dist/text.js';
import {emphasis} from '../dist/metrics.js';

export const metricNames={value:'原值',delta:'增量',growthRate:'增长率'};
function cell(row,tag,text){
  const e=document.createElement(tag);
  e.textContent=text;
  row.append(e);
  return e;
}
function format(value,unit){
  if(value==null)return '—';
  const short=Number(value.toFixed(2)) || (value ? Number(value.toPrecision(3)) : 0);
  return (short===value?'':'≈ ')+short+unit;
}

// Derive all columns from the same verified observations; never from the formatted DOM.
export function metricTable(parent,analysis,focus,comparison){
  if(analysis.interval)return;
  if (!analysis.computed && !sequence(analysis.input).timed)return;
  const data={items:analysis.input,unit:analysis.inputUnit,relation:'ordered'};
  const delta=calculateMetric(data,'delta'),rate=calculateMetric(data,'growthRate');
  if(!delta.ok || !analysis.computed && analysis.metric!=='value')return;
  const rateLabel=rate.ok && rateFormatter(rate.analysis.points.map(p=>p.value));
  const wrap=cell(parent,'div','');
  wrap.className='basis-table';
  const table=cell(wrap,'table','');
  table.setAttribute('aria-label','原始记录与相邻变化');
  const head=table.createTHead().insertRow(),body=table.createTBody();
  const headers=['记录','原值',delta.analysis.unit==='个百分点'?'百分点变化':'增量'];
  if(rate.ok)headers.push('增长率');
  for(const title of headers)cell(head,'th',title).scope='col';
  const highlight=emphasis(analysis.points.map(p=>p.value),focus);
  const marked=new Set(analysis.points.filter(p=>highlight(p.value)).map(p=>p.rows.at(-1)));
  data.items.forEach(({label,value},i)=>{
    const row=body.insertRow();
    cell(row,'th',label).scope='row';
    const add=(metric,amount,unit)=>{
      const td=cell(row,'td',metric==='growthRate' && amount!=null ?
        (Number(rateLabel(amount))===amount?'':'≈ ')+rateLabel(amount)+unit:format(amount,unit));
      if(amount!=null)td.title=String(amount)+unit;
      if(comparison?comparison.highest[metric].includes(i):analysis.metric===metric && marked.has(i))td.dataset.winner='true';
    };
    add('value',value,analysis.inputUnit);
    add('delta',delta.analysis.points[i-1]?.value,delta.analysis.unit);
    if(rate.ok)add('growthRate',rate.analysis.points[i-1]?.value,'%');
  });
  const note=cell(wrap,'small','首期没有上期记录。'+(rate.ok?'增长率按上期原值计算，比较时使用未取整的结果。':rate.reason));
  note.className='basis-hint';
}
