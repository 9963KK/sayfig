import {calculateMetric} from '../../dist/index.js';
import {readFacts,period} from '../../dist/facts.js';
import {rateFormatter} from '../../dist/text.js';

const questions=[
  ['value','销量最高','哪个月卖得最多？','#1938c6'],
  ['delta','增量最大','哪个月比上月多卖的个数最多？','#ce391e'],
  ['growthRate','增长率最高','哪个月环比增长率最高？','#087751']
];
const ns='http://www.w3.org/2000/svg';
const svgNode=(parent,name,props)=>{
  const node=document.createElementNS(ns,name);
  for(const [k,v] of Object.entries(props))node.setAttribute(k,v);
  parent.append(node);
  return node;
};

// Small multiples share the same zero convention. Curves fit inside the encoded
// height, even for short bars. Empty first periods never become zeroes.
function bars(svg,analysis,color){
  const count=analysis.input.length;
  const values=analysis.points.map(x=>x.value);
  const high=Math.max(0,...values),low=Math.min(0,...values);
  const factor=72/(high-low||1),base=4+high*factor;
  const shape=analysis.metric;
  if(svg.childElementCount!==count+1){
    svg.replaceChildren();
    svgNode(svg,'line',{x1:0,x2:150,stroke:'#b6b7ae','stroke-width':1});
    for(let i=0;i<count;i++)svgNode(svg,'path',{});
  }
  svg.firstChild.setAttribute('y1',base);
  svg.firstChild.setAttribute('y2',base);
  [...svg.querySelectorAll('path')].forEach((path,j)=>{
    const i=j+values.length-count,value=values[i];
    if(value==null){path.setAttribute('d','');return}
    const step=150/count,x=j*step+2,w=step-4,h=Math.abs(value)*factor,y=base-value*factor;
    const r=Math.min(w/2,h),dy=value<0?-r:r;
    const d=shape==='value'?
      'M'+x+' '+base+' V'+(y+dy)+' Q'+x+' '+y+' '+(x+r)+' '+y+' H'+(x+w-r)+' Q'+(x+w)+' '+y+' '+(x+w)+' '+(y+dy)+' V'+base+' Z':
      shape==='delta'?'M'+x+' '+base+' V'+y+' h'+w+' V'+base+' Z':
      'M'+x+' '+base+' V'+(y+dy)+' Q'+x+' '+y+' '+(x+r)+' '+y+' H'+(x+w)+' V'+base+' Z';
    path.setAttribute('fill',analysis.highest.includes(i)?color:value<0?'#888b84':'#cecfc7');
    path.setAttribute('d',d);
  });
}

export function comparison(host,select,current=false) {
  const views=(current?[
    ['value','原值最高','哪一期原值最高？','#1938c6'],
    ['delta','增量最大','哪一期增量最大？','#ce391e'],
    ['growthRate','增长率最高','哪一期增长率最高？','#087751']
  ]:questions).map(([metric,label,q,color])=>{
    const button=document.createElement('button');
    button.style.setProperty('--paint',color);
    button.dataset.metric=metric;
    button.title=q;
    button.onclick=()=>select(q);
    const title=document.createElement('span');
    title.textContent=label;
    const number=document.createElement('b'),caption=document.createElement('em');
    button.append(title,number,caption);
    const svg=svgNode(button,'svg',{viewBox:'0 0 150 80','aria-hidden':'true',preserveAspectRatio:'xMinYMid meet'});
    host.append(button);
    return {metric,color,button,number,caption,svg};
  });
  return (raw,result)=>{
    const data=typeof raw==='string'?readFacts(raw):raw;
    host.hidden=true;
    if(!data||data.items.length<3||data.items.length>12||!current&&(data.items.length!==6||
       data.items.some((x,i)=>x.unit!=='个'||period(x.label)?.[0]!=='month'||period(x.label)[1]!==i+1)))return;
    const plans=views.map(({metric})=>calculateMetric(data,metric));
    if(plans.some(plan=>!plan.ok))return;
    host.hidden=false;
    views.forEach(({metric,color,button,number,caption,svg},i)=>{
      const {analysis}=plans[i];
      const top=analysis.points[analysis.highest[0]];
      const format=rateFormatter(analysis.points.map(x=>x.value));
      number.textContent=(i && top.value>0?'+':'')+(metric==='growthRate'?format(top.value):String(top.value));
      const unit=document.createElement('small');
      unit.textContent=analysis.unit;
      number.append(unit);
      caption.textContent=analysis.highest.length>2?analysis.highest.length+(current?' 期并列':' 个月并列'):
        analysis.highest.map(j=>analysis.points[j].label).join('、')+(analysis.highest.length===2?' 并列':'');
      button.setAttribute('aria-pressed',result.displayedMetric===metric && result.intent!=='trend');
      bars(svg,analysis,color);
    });
  };
}
