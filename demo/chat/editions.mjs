import {isSeries,isTemperature,chartAt,composeBlock} from './charts.mjs';
import {materializePage,registerComponent} from '../../dist/index.js';
import {startStream} from '../../dist/stream.js';
import {partition} from '../art/mosaic.mjs';

// The same series can be read as a specimen plate, a painted grid, a
// landscape, a study of colour or a typographic poster. Keep the data intact.
export const editions={
  auto:'自动风格',botanic:'植物图鉴',abstract:'几何抽象',
  shanshui:'山水长卷',rhythm:'色彩律动',swiss:'瑞士平面'
};
export const editionIds=Object.keys(editions);
export const editionOf=id=>editionIds.includes(id)?id:'auto';

const red='#dc432c',blue='#214fa9',gold='#edaf29',green='#247559',black='#172321';
const colors=[red,blue,gold,green,'#cc6775','#238798','#655293','#303535'];
const sequence=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const svg=(body,view='0 0 720 300')=>'<svg viewBox="'+view+'" aria-hidden="true">'+body+'</svg>';
const group=(x,y,content,tr='')=>'<g transform="translate('+x+' '+y+') '+tr+'">'+content+'</g>';
const circle=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
const rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
const path=(d,fill,stroke='none',width=1)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>';
const line=(d,c,w)=>path(d,'none',c,w);
const point=(x,y)=>x.toFixed(2)+' '+y.toFixed(2);
const scale=items=>Math.max(...items.map(item=>item.value))||1;

function bloom(r,i) {
  const petals=[12,19,9,21,14][i%5],color=colors[i];
  const flower=sequence(petals,k=>{
    const width=108/petals;
    const d='M0 0 Q-'+width+' -15 -'+width*.45+' -29 Q0 -35 '+width*.45+' -29 Q'+width+' -18 0 0Z';
    return group(0,0,path(d,color)+line('M0 -4 Q-2 -14 0 -26','#fff3',.7),'rotate('+360*k/petals+') scale(1 '+(.93+.07*Math.sin(k*17))+')');
  });
  return '<g class="corolla">'+group(0,0,flower+circle(0,0,8,black)+circle(0,0,3,'#ffd886')+
    sequence(10,k=>group(0,0,circle(0,6,1,'#f8df9b'),'rotate('+k*36+')')),'scale('+r/32+')')+'</g>';
}

function garden(items){
  const max=scale(items),count=items.length,step=Math.min(173,630/count);
  let stems='',heads='';
  items.forEach(({value},i)=>{
    const x=360+step*(i-(count-1)/2);
    const y=count===1?100:[134,76,161,81,130,73,145,84][i];
    const r=61*Math.sqrt(value/max);
    const bx=337+(i-(count-1)/2)*12, bend=(x<360?-1:1)*48;
    const cx=(bx+x)/2+bend,cy=y+111;
    stems+=line('M'+point(bx,332)+' Q'+point(cx,cy)+' '+point(x,y),green,2);
    for(const t of [.58,.8]){
      const at=(a,b,c)=>a*(1-t)**2+2*t*(1-t)*b+c*t*t;
      const dir=(i%2?1:-1)*(t<.7?1:-1);
      stems+=group(at(x,cx,bx),at(y,cy,332),
        path('M0 0Q16 -33 78 -28Q38 8 0 0',t<.7?'#317556':'#1e5448')+
        line('M0 0Q28 -14 67 -25','#fbf6dd',.95),'scale('+dir+' 1) rotate('+(i%3*12-19)+')');
    }
    heads+=group(x,y,bloom(r,i));
  });
  return svg(stems+heads);
}

function grid(items) {
  const cuts=partition(items.map(x=>x.value),720,300);
  return svg('<g stroke="'+black+'" stroke-width="6">'+cuts.map(({day,x,y,w,h})=>
    rect(x,y,w,h,colors[day])).join('')+'</g>');
}

function landscape(items) {
  const n=items.length,hi=Math.max(...items.map(v=>v.value)),lo=Math.min(...items.map(v=>v.value));
  const span=hi-lo;
  const peaks=items.map(({value},i)=>[n===1?360:43+i*634/(n-1),span?219-(value-lo)/span*154:138]);
  const ridge=(height,seed)=>'M0 300 '+sequence(121,i=>{
    const y=height+25*Math.sin(i*.11+seed)+12*Math.cos(i*.21+seed*2)+3*Math.sin(i*5)+3*Math.cos(i*2);
    return 'L'+point(i*6,y);
  })+' V300Z';
  const body='M-10 246 '+peaks.map(([x,y],i)=>{
    const prev=peaks[i-1]??[-10,246];
    const mid=(x+prev[0])/2;
    return 'C'+point(mid,prev[1])+' '+point(mid,y)+' '+point(x,y);
  }).join(' ')+' Q694 215 740 203 L740 310H-10Z';
  let art=circle(557,58,33,'#d05237')+path(ridge(145,2),'#d4d9c8')+path(ridge(164,5),'#b6c6b7')+
    path(body,'#568381')+path(ridge(262,1),'#305c5c')+path(ridge(288,3),'#163e42');
  for(const [x,y] of peaks)art+=circle(x,y,7,'#f6f1df')+circle(x,y,4,'#173f41');
  art+=line('M84 58q8 -4 15 2q4 -8 15 -8m-1 16q6 -3 11 1q5 -6 11 -6m5 -23q6 -2 11 2q4 -6 12 -6','#294c4e',1.7);
  return svg(art);
}

function rhythm(items){
  const max=scale(items);
  const n=items.length;
  const count=Math.min(3,n);
  const centers=[[],[360],[218,502],[141,384,602]][count];
  const disks=centers.map((x,k)=>{
    const start=Math.round(n*k/count),end=Math.round(n*(k+1)/count);
    const radius=count<3?134:[140,101,114][k],y=count<3?150:[150,131,171][k];
    const width=(radius-34)/(end-start);
    const arcs=items.slice(start,end).map(({value},j)=>{
      const r=radius-(j+.5)*width;
      const arc=(length,c)=>'<circle r="'+r+'" pathLength="100" stroke-dasharray="'+length+' 100" stroke-width="'+(width-2)+'" stroke="'+c+'" fill="none"/>';
      return arc(100,'#e8dfca')+arc(value/max*100,colors[start+j]);
    }).join('');
    const center=sequence(4,i=>group(0,0,path('M0 0V-32A32 32 0 0 1 32 0Z',[black,gold,red,blue][(k+i)%4]),'rotate('+i*90+')'));
    return group(x,y,arcs+center,'rotate(-90)');
  });
  return svg(disks.join(''));
}
const painters={botanic:garden,abstract:grid,shanshui:landscape,rhythm};
const sample=[6,9,3,10,5].map(value=>({value}));
export function thumbnail(id) {
  if(id==='auto')return svg(circle(260,101,68,red)+rect(192,187,138,58,gold)+path('M350 32H514V167Q350 167 350 32',blue)+
    path('M350 245L514 91V245Z',black)+rect(192,252,138,24,green));
  if(id==='swiss')return svg(rect(72,48,565,8,black)+rect(72,77,282,53,black)+rect(72,146,170,28,black)+
    rect(72,230,565,8,black)+circle(545,150,73,red));
  return painters[id](sample);
}

const visuals=new Set(['progress','diagram','steps','timeline','roadmap','layers','compare','svg']);
function draw(board,spec,turn,final) {
  // Keep the original blocks and their order. Only visuals get a style or a control.
  const page=final&&spec.datasets?materializePage(spec):spec;
  const styles=(page.blocks??[]).map((b,i)=>isSeries(b.type)||visuals.has(b.type)?editionOf(turn.artwork?.[i]??turn.style):null);
  const blocks=page.blocks.map((b,i)=>composeBlock(b,styles[i],chartAt(turn,i),final));
  board.update({...page,blocks},{final});
  if(!final)board.flush();
  board.shadowRoot.querySelectorAll('.gb > .block').forEach((block,i)=>{
    const style=styles[i];
    if(!style){
      if(block.hasAttribute('data-edition'))delete block.dataset.edition;
      return;
    }
    if(block.dataset.edition!==style)block.dataset.edition=style;
    // A change of chart type may replace the contents of this block.
    if(final&&block.firstElementChild&&!block.querySelector('slot')){
      const slot=document.createElement('slot');
      slot.name='art-'+i;
      block.append(slot);
    }
  });
}
export function showEdition(board,turn){
  draw(board,turn.page,turn,true);
}
export function streamEdition(board,turn,signal){
  return startStream(null,{
    preview:spec=>draw(board,spec,turn,false),
    close:result=>{if(result)draw(board,result.spec,turn,true);else board.reset()}
  },{signal,maxChars:40000});
}

function legend(items,unit,edition,ctx) {
  const total=items.reduce((sum,item)=>sum+item.value,0);
  const share=edition==='abstract'&&total>0;
  return '<ol>'+items.map(({label,value},i)=>
    '<li><i style="--pigment:'+colors[i%8]+'"></i><span>'+ctx.esc(label)+'</span><b>'+ctx.fmt(value)+
    '<small>'+ctx.esc(unit)+'</small></b>'+(share?'<em>'+(value/total*100).toFixed(1)+'%</em>':'')+'</li>').join('')+'</ol>';
}
function typePoster(items,unit,ctx) {
  const max=Math.max(...items.map(({value})=>Math.abs(value)))||1;
  const signed=items.some(d=>d.value<0);
  const width=value=>Math.abs(value)/max*(signed?50:100);
  return '<ol class="press">'+items.map(({value,label},i)=>
    '<li><small>'+String(i+1).padStart(2,'0')+'</small><span>'+ctx.esc(label)+'</span><b>'+ctx.fmt(value)+'<small>'+ctx.esc(unit)+'</small></b>'+
    '<i style="left:'+(signed?50-(value<0?width(value):0):0)+'%;width:'+width(value)+'%"></i></li>').join('')+'</ol>';
}
registerComponent({
  type:'composition',usage:'客户端的艺术排版',
  schema:{type:'object',required:['edition','items'],properties:{
    edition:{type:'string',enum:editionIds.slice(1)},title:{type:'string'},note:{type:'string'},unit:{type:'string'},
    items:{type:'array',minItems:1,maxItems:42,items:{type:'object',required:['label','value'],
      properties:{label:{type:'string'},value:{type:'number'}}}}
  }},
  render(p,ctx){
    const id=editionOf(p.edition);
    const items=ctx.list(p).filter(d=>typeof d?.label==='string'&&Number.isFinite(d.value)).slice(0,42);
    if(!items.length)return '';
    const positive=items.every(d=>d.value>0);
    const supports=id==='shanshui'?items.length<=16:
      items.length<=8&&positive&&!isTemperature(p.unit)&&Number.isFinite(items.reduce((n,d)=>n+d.value,0));
    const art=supports&&painters[id];
    const hint={botanic:'花冠大小对应数值',abstract:'色块面积对应占比',shanshui:'依次看山脊上的圆点，越高数值越大',rhythm:'从左到右、由外向内读色环，满圈对应最大值'};
    const title=p.title?'<strong>'+ctx.esc(p.title)+'</strong>':'';
    const content=art?art(items)+'<figcaption>'+hint[id]+'</figcaption>'+legend(items,p.unit,id,ctx):typePoster(items,p.unit,ctx);
    const note=p.note?'<figcaption>'+ctx.esc(p.note)+'</figcaption>':'';
    return '<figure class="edition ui">'+title+content+note+'</figure>';
  }
});

export const editionCSS=`
  .block[data-edition=botanic]{--ground:#f6f5e8;--print:#236343}
  .block[data-edition=abstract]{--edge:0;--ground:#faf8f1;--print:#141b20}
  .block[data-edition=shanshui]{--edge:4px;--ground:#f6f1df;--print:#23504b}
  .block[data-edition=rhythm]{--ground:#fbf4de;--print:#244fa4}
  .block[data-edition=swiss]{--edge:0;--ground:#f7f6f1;--print:#d8331e}
  .block[data-edition]:where(:not([data-edition=auto])){
    --gb-accent:var(--print);--gb-ink:var(--print);--gb-tile:var(--ground);
    --serif:Georgia,"Songti SC","Noto Serif CJK SC",serif;
    padding:clamp(16px,3.4cqi,28px);border-radius:var(--edge,17px);background:var(--ground);
    color:#18231f;overflow:hidden
  }
  .block[data-edition]:where(:not([data-edition=auto])):has(slot){padding-bottom:10px}
  .block[data-edition] slot{display:flex;justify-content:flex-end;gap:6px;flex-wrap:wrap;margin-top:9px}
  .block[data-type=trend] .trend,.block[data-type=columns] .visual{min-height:clamp(244px,36cqi,270px)}
  .block[data-type=trend] .tr-plot{height:clamp(184px,29cqi,220px);margin-top:14px}
  /* Fixed chart types retain their axes and geometry when the art changes. */
  .block[data-edition]:where(:not([data-edition=auto])){
    --series-1:var(--print);--series-2:#dc432c;--series-3:#edaf29;--series-4:#214fa9;
    --series-5:#247559;--series-6:#cc6775;--series-7:#238798;--series-8:#655293;
    --track:color-mix(in srgb,var(--print) 11%,var(--ground))
  }
  .block[data-edition]:not([data-edition=auto]) .bar i{background:var(--track)}
  .block[data-edition=botanic] :is(.stick,.bar s){border-radius:70% 5% 0 0;background:#52825b}
  .block[data-edition=botanic] .stick.max{background:#bd4932}
  .block[data-edition=botanic] .tr-pt:before{width:12px;height:12px;border-radius:80% 5%;background:#52825b;transform:translate(-2px,-2px)}
  .block[data-edition=abstract] :is(.col-cell,.bar,.tr-pt){--paint:#214fa9}
  .block[data-edition=abstract] :is(.col-cell,.bar,.tr-pt):nth-of-type(3n+1){--paint:#dc432c}
  .block[data-edition=abstract] :is(.col-cell,.bar,.tr-pt):nth-of-type(3n+2){--paint:#edaf29}
  .block[data-edition=abstract] :is(.stick,.bar s),.block[data-edition=abstract] .tr-pt:before{border-radius:0;background:var(--paint);box-shadow:inset 0 0 0 1.5px #191b1c}
  .block[data-edition=abstract] .tr-area,.block[data-edition=swiss] .tr-area{fill:none}
  .block[data-edition=shanshui] .stick{border-radius:55% 55% 0 0/26px 26px 0 0;background:linear-gradient(#215851,#62948d 56%,#d4decb)}
  .block[data-edition=shanshui] .tr-area{fill:#719a8b66}
  .block[data-edition=shanshui] .tr-line{stroke-width:1.5px}
  .block[data-edition=rhythm] .stick{border-radius:40px 40px 0 0;background:repeating-linear-gradient(to top,#244fa4 0 13px,#fbf4de 13px 15px)}
  .block[data-edition=rhythm] .stick.max{background:#c1432a}
  .block[data-edition=rhythm] .tr-pt:before{border-radius:50%;background:#edaf29;box-shadow:0 0 0 3px #244fa4}
  .block[data-edition=rhythm] .tr-pt:nth-child(even):before{background:#dc432c}
  .block[data-edition=swiss]{--series-2:#191b1c}
  .block[data-edition=swiss] :is(.stick,.bar s){border-radius:0;background:#191b1c}
  .block[data-edition=swiss] .stick.max{background:var(--print)}
  .block[data-edition=swiss] .tr-line{stroke:#191b1c;stroke-width:3px}
  .block[data-edition=swiss] .tr-pt:before{background:var(--print)}
  .edition{margin:0;display:grid;gap:12px}
  .edition strong{font-size:1.12em;line-height:1.4}
  .edition svg{display:block;width:100%;height:auto}
  .edition figcaption{font-size:12px;color:#606258}
  .edition ol{margin:0;padding:0;list-style:none;display:flex;gap:9px 20px;flex-wrap:wrap}
  .edition li{display:flex;align-items:baseline;gap:6px;font-size:14px;min-width:0;max-width:100%;font-variant-numeric:tabular-nums}
  .edition li i{background:var(--pigment);width:11px;height:11px;flex:none}
  .edition small{font-size:.8em;margin-left:.24em;font-weight:500}
  .edition em{font-style:normal;font-size:.9em;color:#535450}
  .edition .press{display:grid;grid-template-columns:minmax(0,1fr);gap:0;border-top:3px solid var(--print)}
  .press li{display:grid;grid-template-columns:auto 1fr auto;align-items:baseline;padding:8px 0;position:relative;border-bottom:1px solid #171a1b40}
  .press li>small{color:var(--print);align-self:start;margin:4px 10px 0 0}
  .press li span{font-weight:600;font-size:clamp(14px,2.6cqi,20px)}
  .press li b{font-size:clamp(20px,4.6cqi,38px);letter-spacing:-.04em;line-height:1.25;max-width:46cqi}
  .press li b small{font-size:.47em;letter-spacing:0}
  .edition .press li i{position:absolute;bottom:-1px;left:0;height:3px;background:var(--print)}
  /* Keep mixed units separate. Shared row sizes keep the following prose in place. */
  .block[data-edition][data-type=stats]{padding:0 0 10px;border:0}
  .block[data-type=stats] slot{display:flex;padding-right:12px}
  .block[data-type=stats] .stats{grid-template-columns:repeat(auto-fit,minmax(min(132px,100%),1fr));grid-auto-rows:minmax(122px,auto);gap:0}
  .block[data-type=stats] .stat{min-width:0;min-height:0;align-content:center;padding:12px clamp(12px,3cqi,24px)}
  .block[data-edition=auto] .stat{margin:4px}
  .block[data-edition]:not([data-edition=auto]) .stat{border-radius:0}
  .block[data-edition]:not([data-edition=auto]) .stat .v:not(.long){font-size:clamp(26px,5cqi,40px)}
  .block[data-edition=botanic] .stat{color:#245638}
  .block[data-edition=botanic] .stat .t{order:-1;display:flex;align-items:center;gap:7px}
  .block[data-edition=botanic] .stat .t:before{content:"";flex:none;width:12px;height:16px;border-radius:85% 5%;background:#548055}
  .block[data-edition=botanic] .stat:nth-child(even) .t:before{background:#c55237;transform:scaleX(-1)}
  .block[data-edition=abstract] .stats{outline:3px solid #191b1c;outline-offset:-3px}
  .block[data-edition=abstract] .stat{border:1px solid #191b1c}
  .block[data-edition=abstract] .stat:nth-child(4n+1){background:#bf3926;color:white}
  .block[data-edition=abstract] .stat:nth-child(4n+3){background:#f4c034}
  .block[data-edition=abstract] .stat:nth-child(4n){background:#204894;color:white}
  .block[data-edition=abstract] .stat :is(small,.note){color:inherit}
  .block[data-edition=shanshui] .stat{text-align:center;color:var(--print)}
  .block[data-edition=shanshui] .stat .t{justify-self:center;border:1px solid #af4b39;color:#973627;padding:0 6px;font-size:13px}
  .block[data-edition=rhythm] .stat{text-align:center}
  .block[data-edition=rhythm] .stat .v{color:var(--print)}
  .block[data-edition=rhythm] .stat:nth-child(even) .v{color:#af3b26}
  .block[data-edition=rhythm] .stat:before{content:"";justify-self:center;width:28px;height:14px;border-radius:28px 28px 0 0;background:radial-gradient(circle at bottom,#dc432c 36%,#edaf29 37% 62%,#214fa9 63%)}
  .block[data-edition=rhythm] .stat:nth-child(even):before{transform:rotate(180deg)}
  .block[data-edition=swiss] .stat{box-shadow:inset 0 5px #191b1c}
  .block[data-edition=swiss] .stat .t{border-top:1px solid #191b1c;padding-top:5px}
  .block[data-edition=swiss] .stat:first-child .v{color:#c53220}
  .block[data-edition=botanic] .edition svg{border-bottom:1px solid #35643b44}
  .block[data-edition=botanic] :is(.edition strong,.steps,.tl,.stats){font-family:var(--serif)}
  .block[data-edition=botanic] .edition li i{border-radius:70% 8%}
  .block[data-edition=botanic] .steps i{border-radius:70% 8%;font-family:var(--serif)}
  .block[data-edition=abstract]{border:3px solid #191b1c;border-radius:0}
  .block[data-edition=abstract] .steps{grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));border:1px solid #14191d}
  .block[data-edition=abstract] .steps li{grid-template-columns:1fr;padding:13px;gap:7px;border:1px solid #14191d}
  .block[data-edition=abstract] .steps i{border-radius:0;background:#dc432c}
  .block[data-edition=abstract] .steps li:nth-child(even) i{background:#214fa9}
  .block[data-edition=abstract] .steps li:before,.block[data-edition=swiss] .steps li:before{display:none}
  .block[data-edition=shanshui]{font-family:var(--serif);border-radius:4px}
  .block[data-edition=shanshui] .edition svg{border-radius:3px}
  .block[data-edition=shanshui] .edition ol:not(.press){justify-content:space-around}
  .block[data-edition=shanshui] .edition ol:not(.press) li{flex-direction:column;gap:1px;align-items:center}
  .block[data-edition=shanshui] .edition ol:not(.press) li i{display:none}
  .block[data-edition=shanshui] .steps li{grid-template-columns:42px 1fr;gap:15px}
  .block[data-edition=shanshui] .steps i{border-radius:4px;background:none;border:1px solid #ae3b29;color:#ae3b29}
  .block[data-edition=rhythm] .edition ol:not(.press) li i{border-radius:50%}
  .block[data-edition=rhythm] .steps li:nth-child(even){padding-left:28px}
  .block[data-edition=rhythm] .steps li:nth-child(even) i{background:#d34630}
  .block[data-edition=rhythm] .steps li:before{display:none}
  .block[data-edition=swiss]{border-radius:0;padding-top:20px;border-top:6px solid #1a1b19}
  .block[data-edition=swiss] .steps li{border-top:1px solid #292929;grid-template-columns:18% 1fr;padding-top:10px}
  .block[data-edition=swiss] .steps i{background:none;color:var(--print);font-size:2.1em;font-weight:bold;justify-content:start}
  .block[data-edition=swiss] .steps i:before{content:'0'}
  .block[data-edition=swiss] .dg-node rect,.block[data-edition=abstract] .dg-node rect{rx:0;stroke-width:2}
  .block[data-edition=botanic] .dg-node rect,.block[data-edition=rhythm] .dg-node rect{rx:22}
  @media(prefers-reduced-motion:no-preference){
    .edition svg .rt-enter{animation:none!important}
    .edition .corolla{animation:open-bloom .35s var(--gb-ease)}
    .edition :is(rect,circle){transition:x .22s,y .22s,width .22s,height .22s,r .22s,stroke-dasharray .28s}
    .edition .press i{transition:width .28s}
  }
  @container(width > 580px){
    .block[data-edition=botanic] .edition:has(svg){grid-template-columns:minmax(0,1fr) minmax(135px,25%);align-items:center;gap:12px 24px}
    .block[data-edition=botanic] .edition strong{grid-column:1/-1}
    .block[data-edition=botanic] .edition ol:not(.press){grid-column:2;grid-row:1/span 2;display:grid;gap:7px}
    .block[data-edition=botanic] .edition:has(strong) ol:not(.press){grid-row:2/span 2}
    .block[data-edition=botanic] .edition li b{margin-left:auto}
    .block[data-edition=botanic] .edition figcaption{grid-column:1}
  }
  @container(width < 600px){
    .block[data-type=stats] .stats{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:minmax(112px,auto)}
    .block[data-type=stats] .stat:last-child:nth-child(odd){grid-column:1/-1}
    .block[data-type=stats] .stat .t{font-size:13px}
  }
  @container(width < 480px){
    .edition ol{gap:6px 14px}
    .edition li{font-size:13px}
    .edition svg{margin:0 -6px;width:calc(100% + 12px)}
  }
`;
