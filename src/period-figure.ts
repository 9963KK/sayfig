import type { PeriodComparison } from './compare.js';
import type { Metric } from './metrics.js';
import { esc, rateFormatter } from './text.js';

export type PeriodFigureOptions = {
  showValues?: boolean;
  /** Zero-based index of the period being inspected. */
  active?: number;
  title?: string;
  /** Render a narrower page with each row label above the marks. */
  compact?: boolean;
};
const ink='#192c2a',dark='#164844',red='#c63b23',blue='#224ca3',paper='#fffdf6';
const fx=(n:number)=>+n.toFixed(4);
const pair=(x:number,y:number)=>fx(x)+' '+fx(y);
const txt=(x:number,y:number,t:string,size:number,color=ink,weight=500,anchor='middle')=>
  '<text x="'+fx(x)+'" y="'+fx(y)+'" fill="'+color+'" font-size="'+fx(size)+'" font-weight="'+weight+
  '" text-anchor="'+anchor+'">'+esc(t)+'</text>';
const rect=(x:number,y:number,w:number,h:number,c:string,attr='')=>
  '<rect x="'+fx(x)+'" y="'+fx(y)+'" width="'+fx(w)+'" height="'+fx(h)+'" fill="'+c+'" '+attr+'/>';
const circ=(x:number,y:number,r:number,c:string,attr='')=>
  '<circle cx="'+fx(x)+'" cy="'+fx(y)+'" r="'+r+'" fill="'+c+'" '+attr+'/>';
const line=(d:string,c:string,width=1,extra='')=>
  '<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+width+'" '+extra+'/>';
const fill=(d:string,c:string)=>'<path d="'+d+'" fill="'+c+'"/>';
const times=(n:number,draw:(i:number)=>string)=>Array.from({length:n},(_,i)=>draw(i)).join('');

/** A woven strip bounded by the exact zero and value positions.
 * Clipping is geometric, so screenshots, SVGs and multiple instances need no shared ids. */
function ribbon(x:number,y:number,zero:number,w:number,highlight:boolean){
  const h=Math.abs(y-zero),sign=y<=zero?-1:1,l=x-w/2,r=x+w/2;
  if(h===0)return line('M'+pair(l,zero)+'H'+fx(r),ink,2);
  const main=sign<0?dark:'#a13e2c',gold=sign<0?'#edc976':'#f7c698';
  let cloth=rect(l,Math.min(y,zero),w,h,main);
  const stripe=(d:number)=>zero+sign*d;
  for(let j=0;j+6<h;j+=10){
    const curve='M'+pair(l,stripe(j+1))+'L'+pair(x,stripe(j+5))+'L'+pair(r,stripe(j+1));
    cloth+=line(curve,j%20?gold:'#f5efe18c',1.8);
  }
  cloth+=times(6,i=>line('M'+pair(l+w*(i+1)/7,zero)+'V'+fx(y),'#fff8e442',.75));
  return cloth+line('M'+pair(l,y)+'H'+fx(r),highlight?red:main,highlight?3:1);
}

function hills(coords:number[][],start:number,end:number,bottom:number){
  const d=coords.map(([x,y],i)=>{
    if(!i)return 'M'+pair(x,y);
    const [x0,y0]=coords[i-1],mid=(x+x0)/2;
    return 'C'+pair(mid,y0)+' '+pair(mid,y)+' '+pair(x,y);
  }).join('');
  const wash='M'+pair(start,bottom)+'V'+fx(coords[0][1])+'L'+d.slice(1)+'H'+fx(end)+'V'+bottom+'Z';
  const layer=(k:number,c:string)=>'<g transform="translate(0 '+fx(bottom*(1-k))+') scale(1 '+k+')">'+fill(wash,c)+'</g>';
  return layer(1.095,'#b0c9b9')+fill(wash,'#5a8f84')+line(d,dark,2.3)+
    layer(.74,'#357166')+layer(.50,'#225750')+layer(.28,'#153e3a')+
    times(7,i=>{
      const k=1-.07*(i+1);
      return '<g transform="translate(0 '+fx(bottom*(1-k))+') scale(1 '+fx(k)+')">'+line(d,'#163c3642',1)+'</g>';
    });
}

const titles:Record<Metric,string>={value:'原值',delta:'增量',growthRate:'增长率'};
const names:Metric[]=['value','delta','growthRate'];
export function periodFigure(plan:PeriodComparison,options:PeriodFigureOptions={}):string {
  const {columns,highest,received,live,unit}=plan;
  const n=columns.length,compact=!!options.compact,show=options.showValues!==false;
  // Model-provided headings may already name the winner. Keep them out of blind readings.
  const title=!show&&options.title?'一图三问':options.title??'';
  const rate=rateFormatter(columns.flatMap(c=>c.growthRate===undefined?[]:[c.growthRate]));
  const display=(k:Metric,v:number)=>(k!=='value'&&v>0?'+':'')+(k==='growthRate'?rate(v)+'%':String(v));
  // State the unit once on narrow screens. Keep the screen reader description complete.
  const printed=(k:Metric,v:number)=>compact&&k==='growthRate'?rate(v):display(k,v);
  const needed=show?Math.max(...columns.flatMap(c=>names.map(k=>c[k]==null?0:printed(k,c[k]!).length))):0;
  const chars=Math.max(needed,...columns.map(c=>Array.from(c.label).reduce((s,t)=>s+(/[\u3000-\u9fff]/.test(t)?2:1),0)));
  const stem=compact?10:138;
  const pitch=Math.max(compact?48:88,(compact?350:675)/n,Math.min(176,(compact?6.35:8)*chars+(compact?5:10)));
  const width=Math.ceil(stem+n*pitch+(compact?10:16)),right=stem+n*pitch;
  const header=title?56:0,rowHeight=compact?163:148,height=header+48+3*rowHeight+10;
  const at=(i:number)=>stem+pitch*(i+.5);
  const active=options.active??-1;
  const chosen=Number.isInteger(active)&&active>=0&&active<received&&!live;
  const selected=(m:Metric,i:number)=>show&&!live&&highest[m].includes(i);
  const unitLine=unit?'单位 '+unit:'当期记录';
  const desc=[unitLine,'本期 − 上期',compact?'增量 ÷ 上期 · 单位 %':'增量 ÷ 上期'];
  const wrap=(metric:Metric,i:number,content:string)=>'<g data-metric="'+metric+'" data-period="'+i+'"'+
    (selected(metric,i)?' data-highest="true"':'')+'>'+content+'</g>';
  const number=(k:Metric,i:number,y:number)=>{
    if(!show||i>=received)return '';
    const v=columns[i][k],s=v===undefined?'—':printed(k,v);
    const size=Math.min(compact?13:16,(pitch-3)/(.61*s.length));
    return txt(at(i),y,s,size,v==null?'#74796b':selected(k,i)?red:ink,selected(k,i)?760:520);
  };
  const parts=names.map((metric,row)=>{
    const y=header+44+rowHeight*row,start=y+(compact?32:10),bottom=y+rowHeight-33;
    const top=start+12,base=bottom-8;
    const values=columns.slice(0,received).flatMap(c=>c[metric]===undefined?[]:[c[metric]!]);
    const hi=Math.max(0,...values),lo=Math.min(0,...values);
    const markBefore=metric==='value'?0:1;
    const span=hi-lo;
    const position=(v:number)=>Number.isFinite(span)?(v-lo)/(span||1):
      (v/2-lo/2)/(hi/2-lo/2);
    const pos=(v:number)=>base-position(v)*(base-top);
    const zero=pos(0);
    let band=rect(stem,start-5,n*pitch,bottom-start+5,['#f6f0dc','#f7f3e7','#f1f4f1'][row]);
    const x=compact?stem:14,legendY=compact?y+17:y+62;
    band+=txt(x,legendY,titles[metric],compact?14:23,ink,730,'start')+
      txt(compact?x+66:x,compact?legendY:legendY+24,desc[row],compact?11:13,'#606760',440,'start');
    if(!row){
      const min=Math.min(...values),range=Math.max(hi-min,hi*.15,Number.MIN_VALUE);
      const coords=values.map((v,i)=>[at(i),hi===0?base:top+6+(.5+(hi-min)/range/2-(v-min)/range)*(base-top-20)]);
      band+=hills(coords,stem,stem+received*pitch,bottom);
      for(let i=0;i<received;i++){
        const [px,py]=coords[i],winner=selected(metric,i);
        band+=wrap(metric,i,line('M'+pair(px,py)+'V'+bottom,'#fffdf37a')+
          circ(px,py,winner?7:4.5,winner?red:ink,'stroke="'+paper+'" stroke-width="2"')+
          (winner?circ(px,py-16,5.5,red):'')+number(metric,i,y+rowHeight-10));
      }
    }else if(metric==='growthRate'&&plan.growthIssue){
      band+=txt((stem+right)/2,(top+base)/2+4,plan.growthIssue.includes('基期')?'上期为零，无法统一比较增长率':'增长率超出范围，请检查单位',compact?12:16,'#6f4536');
    }else{
      const unavailable=rect(stem,start-5,pitch,bottom-start+5,paper)+
        txt(at(0),(top+base)/2+4,'无上期',compact?11:14,'#737769');
      band+=unavailable;
      const axis='M'+pair(stem+pitch,zero)+'H'+fx(stem+received*pitch);
      if(received>1){
        if(metric==='growthRate')for(const t of [.25,.50,.75]){
          const yy=top+(base-top)*t;
          band+=line('M'+pair(stem+pitch,yy)+'H'+fx(stem+received*pitch),'#d6ddd5',1,'stroke-dasharray="3 5"');
        }
        band+=line(axis,'#465653',1.25);
      }
      for(let i=markBefore;i<received;i++){
        const v=columns[i][metric]!,x=at(i),py=pos(v),win=selected(metric,i);
        const c=win?red:blue;
        const glyph=metric==='delta'?ribbon(x,py,zero,Math.min(pitch*.54,55),win):
          line('M'+pair(x,zero)+'V'+fx(py),c,compact?2.3:3)+
          circ(x,py,compact?5.5:8,c,'stroke="'+paper+'" stroke-width="1.5"')+
          (win?circ(x,py,compact?8.5:11.5,'none','stroke="'+c+'" stroke-width="1.3"'):'');
        band+=wrap(metric,i,glyph+number(metric,i,y+rowHeight-10));
      }
    }
    for(let i=received;i<n;i++)band+=line('M'+pair(at(i),top)+'V'+fx(base),'#bdc4b2',1.1,'stroke-dasharray="2 5"');
    return '<g data-band="'+metric+'">'+band+'</g>';
  }).join('');
  const head=title?txt(16,35,title,Math.min(compact?18:23,(width-38)/Array.from(title).length),ink,720,'start'):'';
  const labels=columns.map((c,i)=>{
    const size=Math.min(compact?13:17,(pitch-5)/Array.from(c.label).reduce((a,x)=>a+(/[^\x00-\x7F]/.test(x)?1:.62),0));
    return txt(at(i),header+28,c.label,size,i>=received?'#727568':ink,640);
  }).join('');
  const box=chosen?rect(stem+active*pitch+.5,header+5,pitch-1,3*rowHeight+39,'none',
    'stroke="#233c38" stroke-width="1.6" rx="6"'):'';
  const hits=times(n,i=>rect(stem+i*pitch,header,pitch,3*rowHeight+44,'transparent','data-hit="'+i+'"'));
  const summary=columns.slice(0,received).map(c=>c.label+(show?names.flatMap(m=>c[m]===undefined?[]:
    [' '+titles[m]+display(m,c[m]!)+(m==='growthRate'?'':unit)]).join(''):'')).join('。');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+
    '" font-family="Inter, Arial, PingFang SC, Noto Sans CJK SC, sans-serif" role="img" aria-label="'+
    esc((title||'原值、增量与增长率')+'。'+summary)+'" style="display:block;width:100%;height:auto;font-variant-numeric:tabular-nums">'+
    rect(0,0,width,height,paper)+head+labels+parts+box+hits+'</svg>';
}
