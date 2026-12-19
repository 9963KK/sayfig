import type { Ctx, GenComponent, Props } from './types.js';
import { chartEmphasis } from './metrics.js';
import type { JSONSchema } from './schema.js';

const str=(maxLength:number):JSONSchema=>({type:'string',maxLength});
const nonnegative:JSONSchema={type:'number',minimum:0};
const scale=(x:number)=>Number(x.toFixed(3));
const swatch=(i:number)=>'var(--series-'+(i%8+1)+')';
const points=(p:Props,c:Ctx)=>c.list(p).filter(x=>c.num(x.value)!==null);
const full=(x:Props,p:Props,c:Ctx)=>c.esc(x.label)+' · '+c.fmt(x.value)+c.esc(p.unit);
const frame=(p:Props,c:Ctx,html:string)=>
  '<figure class="visual"><b class="viz-title">'+c.esc(p.title)+'</b>'+html+'<figcaption>'+c.esc(p.note)+'</figcaption></figure>';
function numeric(type:string,description:string,min:number,max:number,render:GenComponent['render'],extra:Record<string,JSONSchema>={}):GenComponent{
  const value:JSONSchema=type==='columns'||type==='heatmap'?{type:'number'}:nonnegative;
  const fields:Record<string,JSONSchema>={label:str(40),value};
  if(type==='progress') fields.target={type:'number',minimum:Number.MIN_VALUE};
  return {type,usage:'{title?, items:[{label, value(number)'+(type==='progress'?', target(positive number)':'')+'}], unit?, note?'+(type==='radar'?', max?':'')+'} '+description+' ('+min+'–'+max+' items)',
    schema:{type:'object',required:['items'],properties:{title:str(60),note:str(100),unit:str(12),...extra,
      items:{type:'array',minItems:min,maxItems:max,items:{type:'object',properties:fields,required:Object.keys(fields)}}}},
    empty:(p,c)=>points(p,c).length<min,skeleton:'<div class="viz-sk sk"></div>',
    render:(p,c)=>frame(p,c,render(p,c))};
}
function columns(p:Props,c:Ctx){
  const xs=points(p,c),lo=Math.min(0,...xs.map(x=>x.value)),hi=Math.max(0,...xs.map(x=>x.value));
  const span=hi-lo||1,base=scale(-100*lo/span);
  const highlight=chartEmphasis(xs.map(x=>x.value),p);
  const measure=p.measure==='growthRate'?'rate':p.measure==='delta'?'delta':'value';
  const width=Math.max(35,...xs.map(x=>c.fmt(x.value).length*7+10));
  return `<div class="col-scroll" data-metric="${measure}"><div class="col-graph${lo===0?' positive':''}" style="--n:${xs.length};--zero:${base}%;--pitch:${width}px">`+
    xs.map((x,i)=>{
      const size=scale(Math.abs(x.value)/span*100);
      const pos=x.value<0?base-size:base;
      const edge=x.value<0?'top:calc(100% - '+pos+'% + 5px)':'bottom:calc('+scale(pos+size)+'% + 5px)';
      return `<div class="col-cell" title="${full(x,p,c)}"><i class="stick ${!c.live&&highlight(x.value,i)?'max':''}" style="height:${size}%;bottom:${pos}%;--i:${i}"></i><b style="${edge}">${c.fmt(x.value)}</b><span>${c.esc(x.label)}</span></div>`;
    }).join('')+'</div></div>'+unit(p,c);
}
function unit(p:Props,c:Ctx){return p.unit?'<span class="vis-unit">单位　'+c.esc(p.unit)+'</span>':''}
function shares(p:Props,c:Ctx,ring:boolean){
  const xs=points(p,c);
  const sum=xs.reduce((s,x)=>s+Math.max(0,x.value),0);
  if(!sum || !Number.isFinite(sum))return '<p class="no-share">合计为零或超出数值范围，无法展示占比。</p>';
  let pos=0;
  const arcs=xs.map((x,i)=>{
    const pct=Math.max(0,x.value)/sum*100;
    const offset=pos;pos+=pct;
    if(pct===0)return '';
    if(!ring)return `<i style="background:${swatch(i)};width:${pct}%" title="${full(x,p,c)}"></i>`;
    return `<circle cx="60" cy="60" r="50" fill="none" stroke="${swatch(i)}" stroke-width="15" pathLength="100" stroke-dasharray="${pct} 100" stroke-dashoffset="${-offset}" transform="rotate(-90 60 60)"><title>${full(x,p,c)}</title></circle>`;
  }).join('');
  const graph=ring?`<div class="ring-wrap"><svg viewBox="0 0 120 120" aria-hidden="true">${arcs}</svg><div><small>合计</small><strong>${c.fmt(sum)}</strong><small>${c.esc(p.unit)}</small></div></div>`:`<div class="ribbon">${arcs}</div>`;
  return `<div class="${ring?'ring':'parts'}">${graph}<ol class="key">`+xs.map((x,i)=>
    `<li><i style="background:${swatch(i)}"></i><span>${c.esc(x.label)}</span><b>${c.fmt(x.value)} ${c.esc(p.unit)}</b><small>${(100*x.value/sum).toFixed(1)}%</small></li>`).join('')+'</ol></div>';
}
function radar(p:Props,c:Ctx){
  const xs=points(p,c),n=xs.length;
  const max=Math.max(c.num(p.max)??0,...xs.map(x=>x.value))||1;
  function pt(i:number,r:number){
    const a=i*2*Math.PI/n;
    return [scale(110+Math.sin(a)*r),scale(110-Math.cos(a)*r)];
  }
  const poly=(r:number)=>xs.map((x,i)=>pt(i,r).join(',')).join(' ');
  const mesh=[20,40,60,80].map(r=>`<polygon points="${poly(r)}"/>`).join('');
  const axes=xs.map((x,i)=>{const [a,b]=pt(i,80),[t,u]=pt(i,96);
    return `<line x1="110" y1="110" x2="${a}" y2="${b}"/><text x="${t}" y="${u}">${i+1}</text>`}).join('');
  const coords=xs.map((x,i)=>pt(i,80*(Math.max(0,x.value)/max)));
  const dots=coords.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.2"/>`).join('');
  const rows=xs.map((x,i)=>`<li><small>${i+1}</small><span>${c.esc(x.label)}</span><b>${c.fmt(x.value)} ${c.esc(p.unit)}</b></li>`).join('');
  return `<div class="radar"><svg viewBox="0 0 220 220" aria-hidden="true">${mesh}${axes}<polygon class="area" points="${coords.map(x=>x.join(',')).join(' ')}"/>${dots}</svg><div><ol class="key">${rows}</ol><small>刻度　0 – ${c.fmt(max)} ${c.esc(p.unit)}</small></div></div>`;
}
function heatmap(p:Props,c:Ctx){
  const xs=points(p,c),vs=xs.map(x=>x.value),lo=Math.min(...vs),hi=Math.max(...vs);
  const highlight=!c.live && (p.focus || p.focusRows) && chartEmphasis(vs,p);
  const cells=xs.map((x,i)=>{
    const w=hi===lo ? 0.4 : (x.value-lo)/(hi-lo);
    return `<div class="tile${highlight && highlight(x.value,i)?' selected':''}" title="${full(x,p,c)}" style="--amount:${Math.round(w<.67?6+61*w:79+21*w)}%;color:var(--gb-${w>=.67?'contrast':'fg'})"><small>${c.esc(x.label)}</small><b>${c.fmt(x.value)}</b></div>`;
  }).join('');
  const wide=xs.some(x=>String(x.label).length>3 || c.fmt(x.value).length>4);
  return `<div class="heat${wide?' wide':''}">${cells}</div><div class="heat-scale"><small>${c.fmt(lo)}</small><i></i><small>${c.fmt(hi)} ${c.esc(p.unit)}</small></div>`;
}
function progress(p:Props,c:Ctx){
  return '<div class="meters">'+points(p,c).map((x,i)=>{
    const target=c.num(x.target);
    if(!target||target<=0)return '';
    const pct=x.value/target*100;
    return `<div class="meter"><span>${c.esc(x.label)}</span><small>${c.fmt(x.value)} / ${c.fmt(target)} ${c.esc(p.unit)}</small><b>${c.fmt(pct)}%</b><progress value="${Math.min(target,x.value)}" max="${target}" aria-label="${c.esc(x.label)}" style="--accent:${swatch(i)}"></progress></div>`;
  }).join('')+'</div>';
}
export const VISUALS:GenComponent[]=[
  numeric('columns','vertical bars for comparing values over time, including negative numbers',1,16,columns),
  numeric('donut','ring chart for nonnegative parts of one total',2,8,(p,c)=>shares(p,c,true)),
  numeric('segments','stacked share bar with a legend, nonnegative parts of one total',2,8,(p,c)=>shares(p,c,false)),
  numeric('radar','nonnegative dimensions on a common scale, max optional',3,8,radar,{max:{type:'number',minimum:Number.MIN_VALUE}}),
  numeric('heatmap','seven cells per row showing intensity over ordered observations',1,84,heatmap),
  numeric('progress','nonnegative completed amounts against individual positive targets',1,10,progress),
  {type:'roadmap',usage:'{items:[{title, when?, detail?}]} 2–6 milestones or phases in a horizontal sequence',
    schema:{type:'object',required:['items'],properties:{items:{type:'array',minItems:2,maxItems:6,
      items:{type:'object',required:['title'],properties:{title:str(50),when:str(24),detail:str(100)}}}}},
    render:(p,c)=>'<ol class="road">'+c.list(p).map((x,i)=>`<li><i class="ui">0${i+1}</i><small>${c.esc(x.when)}</small><b>${c.esc(x.title)}</b><p>${c.esc(x.detail)}</p></li>`).join('')+'</ol>'}
];
