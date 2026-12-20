import {structureArt,structureCSS,showStructureTrace} from '../structure-figure.js';
import {isSeries,chartAt,projectVisual} from './charts.mjs';
import {artNames,materializePage,planComposition,registerComponent} from '../index.js';
import {axisX,paintArt,pigment,sampleArt,ringStep,trackScale} from './plates.mjs';

registerComponent(structureArt);
export const editions={auto:'自动风格',...artNames,original:'基础样式'};
export const editionIds=Object.keys(editions);
export const editionOf=id=>editionIds.includes(id)?id:'auto';
export function thumbnail(id) {
  if(id==='auto')return '<svg viewBox="0 0 720 300" aria-hidden="true"><circle cx="260" cy="101" r="68" fill="#dc432c"/><path d="M192 187h138v58H192z" fill="#edaf29"/><path fill="#214fa9" d="M350 32H514V167Q350 167 350 32"/><path fill="#172321" d="M350 245L514 91V245Z"/><path fill="#247559" d="M192 252h138v24H192z"/></svg>';
  if(id==='original')return '<svg viewBox="0 0 720 300" aria-hidden="true"><path d="M120 231H610" stroke="#cacbc3" stroke-width="5"/><path d="M162 230V169H239V230M268 230V99H345V230M374 230V136H451V230M480 230V46H557V230" fill="#2846c1"/></svg>';
  return sampleArt(id);
}

const visuals=new Set(['progress','diagram','steps','timeline','roadmap','layers','compare','svg']);
// A transport may deliver several rows together. Draw them on the current frame,
// staggering only their entrance. Neither text nor commit waits for animation.
const arrivals=new WeakMap();
function enterMarks(board,block,index,style){
  const svg=block.querySelector('.edition svg');
  if(!svg||!svg.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const marks=svg.querySelectorAll('[data-row]');
  const state=arrivals.get(board)??[];
  const offset=state[index]?.style===style?state[index].count:0;
  state[index]={count:marks.length,style};
  arrivals.set(board,state);
  if(marks.length<=offset)return;
  const n=marks.length-offset;
  const timing={duration:225,easing:'cubic-bezier(.2,.7,.3,1)',fill:'backwards'};
  if(style==='shanshui'&&!offset&&n>1&&!svg.querySelector('[data-date]')){
    svg.animate({clipPath:['inset(0 96% 0 0)','inset(0 0% 0 0)']},{...timing,duration:490});
    return;
  }
  for(let i=offset;i<marks.length;i++){
    const delay=(i-offset)*Math.min(47,310/n);
    marks[i].animate({opacity:[0,1],translate:['0 6px','0 0']},{...timing,delay});
  }
}
export function draw(board,spec,turn,final) {
  if(final)arrivals.delete(board);
  const page=final&&spec.datasets?materializePage(spec):spec;
  const styles=page.blocks.map((b,i)=>isSeries(b.type)||visuals.has(b.type)?editionOf(turn.artwork?.[i]??turn.style):null);
  const views=page.blocks.map((b,i)=>{
    if(!styles[i])return {block:b,plan:null};
    const target=turn.target===i || turn.target===undefined && styles.filter(Boolean).length===1;
    const opts={...turn.composition,question:target?turn.question:undefined,intent:target?turn.decision?.intent:undefined};
    if(turn.decision?.action==='clarify')opts.auto=false;
    const focus=target&&turn.decision?.focus;
    const source=focus&&!b.focus&&!b.focusRows?{...b,focus}:b;
    const projection=projectVisual(source,styles[i],chartAt(turn,i),final,opts);
    if(!final&&target&&turn.dates&&projection.plan.applied==='shanshui')
      projection.block={...projection.block,dates:turn.dates};
    return projection;
  });
  board.update({...page,blocks:views.map(v=>v.block)},{final});
  if(!final)board.flush();
  board.shadowRoot.querySelectorAll('.gb > .block').forEach((block,i)=>{
    const style=styles[i],plan=views[i]?.plan;
    if(page.blocks[i]?.type==='reading'){
      block.dataset.edition='reading';
      delete block.dataset.artPreference;
    }else if(!style || !plan){
      delete block.dataset.edition;
      delete block.dataset.artPreference;
      return;
    }else{
      const skin=plan.applied!=='original'?plan.applied:style==='original'||plan.mode==='fallback'?'auto':style;
      if(block.dataset.edition!==skin)block.dataset.edition=skin;
      block.dataset.artPreference=style;
      if(!final&&plan.applied!=='original')enterMarks(board,block,i,skin);
      if(final&&plan.structure)showStructureTrace(block,turn.traces?.[i]);
    }
    if(final&&block.firstElementChild&&!block.querySelector('slot')){
      const slot=document.createElement('slot');
      slot.name='art-'+i;
      block.append(slot);
    }
  });
  return views.map(v=>v.plan);
}

function legend(items,unit,id,ctx,selected,plan,encoding,showValues,dates) {
  const sum=items.reduce((s,d)=>s+d.value,0);
  const press=id==='swiss'&&items.length>8;
  const abbreviate=items.some(x=>Array.from(x.label).length>3);
  if(!showValues&&!press&&!abbreviate)return '';
  const {base,points}=trackScale(items.map(x=>x.value),plan.showShares?'share':encoding);
  // An explicit grid keeps a partial response in the same date slots as
  // the ridge. Do not add placeholder rows, even for accessibility tools.
  const n=dates?.length??items.length;
  const compact=n<=7&&items.every(d=>ctx.fmt(d.value).length+2*Array.from(unit??'').length<=5);
  let axis='';
  if(id==='shanshui'&&n>=2&&!abbreviate){
    const inset=axisX(0,n),step=axisX(1,n)-inset,cell=Math.min(step,2*inset);
    axis=' data-axis="'+(compact?'short':'wide')+'" style="--count:'+n+
      ';--cell:'+100*cell/720+'%;--gap:'+100*(step-cell)/720+'%"';
  }
  return '<ol class="'+(press?'press':'keyline')+'"'+axis+'>'+items.map(({label,value},i)=>{
    const swatch=press?'<i style="left:'+(Math.min(base,points[i])*100)+'%;width:'+
        (Math.abs(points[i]-base)*100)+'%"'+(encoding==='position'?' class="dot"':'')+'></i>':
      id==='botanic'?'<i style="--pigment:'+pigment(i)+'"></i>':'';
    const index=press||Array.from(label).length>3?'<small>'+String(i+1).padStart(2,'0')+'</small>':'';
    const percentage=plan.showShares&&!/[%％]/.test(unit??'')?'<em>'+(value/sum*100).toFixed(1)+'%</em>':'';
    const num=showValues?'<b>'+ctx.fmt(value)+'<small>'+ctx.esc(unit)+'</small></b>'+percentage:'';
    return '<li data-row="'+i+'"'+(selected.has(i)?' data-selected="true"':'')+'>'+index+
      '<span>'+ctx.esc(label)+'</span>'+num+swatch+'</li>';
  }).join('')+'</ol>';
}

registerComponent({
  type:'composition',usage:'客户端的艺术排版',
  schema:{type:'object',required:['edition','items'],properties:{
    edition:{type:'string',enum:Object.keys(artNames)},title:{type:'string'},note:{type:'string'},unit:{type:'string'},
    items:{type:'array',minItems:1,maxItems:42,items:{type:'object',required:['label','value'],
      properties:{label:{type:'string'},value:{type:'number'}}}}
  }},
  render(p,ctx){
    const id=editionOf(p.edition);
    const items=ctx.list(p).filter(d=>typeof d?.label==='string'&&d.label.trim()&&Number.isFinite(d.value));
    if(!items.length)return '';
    // Use the host's growth-rate precision, increasing it only to avoid false ties.
    const values=new Set(items.map(d=>d.value));
    if(new Set([...values].map(v=>ctx.fmt(v))).size!==values.size)ctx={...ctx,fmt:String};
    const plan=planComposition({...p,items,type:p.sourceType??'columns'},{style:id,task:p.reading,whole:p.whole,live:ctx.live});
    const selected=new Set(ctx.live?[]:plan.selected);
    const draw=plan.applied!=='original' && !(id==='swiss'&&items.length>8);
    const choice=plan.candidates.find(c=>c.style===id);
    const encoding=choice?.encoding;
    const showValues=p.showValues!==false||plan.applied==='original';
    const peak=Math.max(...items.map(x=>x.value));
    const hint=id==='rhythm'&&encoding==='rings'&&showValues?
      '一整圈表示 '+ctx.fmt(ringStep(peak))+ctx.esc(p.unit)+'，外圈转过的角度表示余量。':choice?.reason;
    const title=p.title?'<strong>'+ctx.esc(p.title)+'</strong>':'';
    const dates=ctx.live&&Array.isArray(p.dates)&&p.dates.length<=12&&items.length<=p.dates.length&&
      items.every((d,i)=>d.label===p.dates[i])?p.dates:undefined;
    const art=draw?paintArt(id,items,{selected,ctx,encoding,share:plan.showShares,showValues,dates}):'';
    const guide=ctx.live?'数据仍在更新':plan.applied!=='original'?ctx.esc(hint):'';
    const note=showValues&&p.note&&!ctx.live?'<figcaption class="art-note">'+ctx.esc(p.note)+'</figcaption>':'';
    return '<figure class="edition ui'+(id==='swiss'&&draw?' press-poster':'')+'">'+title+art+
      legend(items,p.unit,draw?id:'swiss',ctx,selected,plan,encoding,showValues,dates)+
      (guide?'<figcaption class="art-guide">'+guide+'</figcaption>':'')+note+'</figure>';
  }
});

export const editionCSS=structureCSS+`
  .date-preview{margin:0;color:#536055;padding:clamp(12px,3.6cqi,26px);background:#f6f1df;border-radius:4px}
  .date-preview svg{width:100%;display:block;height:auto}
  .date-preview figcaption{margin-top:12px;font-size:13px;text-align:center}
  .block[data-edition=weave]{--ground:#faf3e3;--print:#205459;--edge:0}
  .block[data-edition=weave] .stick{border-radius:0;background:repeating-linear-gradient(45deg,#235954 0 6px,#40867e 6px 8px)}
  .block[data-edition=weave] .stick.max{background:#ad442c}
  .block[data-edition=botanic]{--ground:#f6f5e8;--print:#236343}
  .block[data-edition=abstract]{--edge:0;--ground:#faf8f1;--print:#141b20}
  .block[data-edition=shanshui]{--edge:4px;--ground:#f6f1df;--print:#23504b}
  .block[data-edition=rhythm]{--ground:#fbf4de;--print:#244fa4}
  .block[data-edition=swiss]{--edge:0;--ground:#f7f6f1;--print:#d8331e}
  .block[data-edition]:where(:not([data-edition=auto],[data-edition=reading])){
    --gb-accent:var(--print);--gb-ink:var(--print);--gb-tile:var(--ground);
    --serif:Georgia,"Songti SC","Noto Serif CJK SC",serif;
    padding:clamp(16px,3.4cqi,28px);border-radius:var(--edge,17px);background:var(--ground);
    color:#18231f;overflow:hidden
  }
  .block[data-edition]:where(:not([data-edition=auto],[data-edition=reading])):has(slot){padding-bottom:10px}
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
  .press li em{grid-column:3;text-align:right}
  .edition .press li i{position:absolute;bottom:-2px;left:0;height:5px;background:var(--print)}
  .edition .press li i.dot{background:none}
  .edition .press li i.dot:after{content:"";position:absolute;width:10px;height:10px;border-radius:50%;right:0;top:-2px;background:var(--print)}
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
  .block[data-edition=shanshui] .edition ol:not(.press,[data-axis]){justify-content:space-around}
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
  .edition .keyline{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,72px),1fr));gap:8px 6px}
  .edition .keyline[data-axis]{grid-template-columns:repeat(var(--count),var(--cell));justify-content:center;gap:0 var(--gap)}
  @container(width < 590px){
    .edition .keyline[data-axis=wide]{grid-template-columns:repeat(auto-fill,minmax(min(100%,72px),1fr));gap:8px 6px}
    .edition .keyline[data-axis=short] li{font-size:clamp(11px,3.15cqi,14px)}
  }
  @container(width < 480px){
    .edition .keyline[data-axis=short]{margin-inline:-6px}
  }
  .edition .keyline li{display:flex;flex-direction:column;gap:0;padding:5px 0;align-items:center;text-align:center;position:relative;overflow-wrap:anywhere;line-height:1.5}
  .edition .keyline li>*{max-width:100%}
  .edition .keyline li i{position:absolute;top:0;width:20px;height:2px;border-radius:0}
  .edition .keyline li>small{font-size:10px;color:#4b514e}
  .edition li[data-selected]{background:#171b1c0c;color:var(--print);box-shadow:inset 0 -2px currentColor}
  .edition li[data-selected] span{font-weight:650}
  .edition svg text{font-family:system-ui,sans-serif}
  .edition .art-guide{color:#5a6057}
  .edition .art-note{color:#1b2521;font-weight:600;font-size:14px}
  .edition .art-guide+.art-note{margin-top:-5px}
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
