import { registerComponent } from '../index.js';
import { partition } from './partition.mjs';

const pigments=['#e94627','#204eb6','#e9aa1f','#127965','#8461af','#d56573','#0083a1','#232327'];
const total=items=>items.reduce((sum,x)=>sum+x.value,0);

function flowers(items,unit,ctx) {
  const high=Math.max(...items.map(item=>item.value));
  return '<div class="bouquet">'+items.map(({label,value},i)=>{
    const angle=i%2?8:-7;
    const r=39*Math.sqrt(value/high);
    const y=130-76*value/high;
    const ink=pigments[i];
    const count=12+i%5;
    const petals=Array.from({length:count},(_,j)=>
      '<ellipse transform="rotate('+j*360/count+')" cy="-.55" rx="'+(2.58/count)+'" ry=".45" fill="'+ink+'"/>'
    ).join('');
    return '<div class="flower"><svg aria-hidden="true" viewBox="0 0 96 196">'+
      '<g transform="rotate('+angle+' 48 104)"><path d="M48 205Q35 153 48 '+y+'" fill="none" stroke="#14463a" stroke-width="2.3"/>'+
      '<path d="M42 168Q8 164 7 134Q37 140 42 168M42 188Q43 156 82 150Q77 176 42 188" fill="#13745c"/>'+
      '<g transform="translate(48 '+y+') scale('+r+')">'+petals+'<circle r=".26" fill="#1c2220"/><circle r=".12" fill="#fff1a6"/></g></g></svg>'+
      '<b>'+ctx.fmt(value)+' '+ctx.esc(unit)+'</b><span>'+ctx.esc(label)+'</span></div>';
  }).join('')+'</div>';
}

function mosaic(items,unit,ctx) {
  const sum=total(items);
  const rects=partition(items.map(d=>d.value),720,300);
  const blocks=rects.map(({day,x,y,w,h})=>{
    const pct=(items[day].value*100/sum).toFixed(1)+'%';
    return '<g><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+pigments[day]+'" stroke="#191a1d" stroke-width="4"/>'+
      (w>111&&h>48?'<text x="'+(x+12)+'" y="'+(y+h-13)+'" font-size="26" font-weight="700" fill="'+(day===2?'#191a1d':'#fff')+'">'+pct+'</text>':'')+'</g>';
  }).join('');
  const key=items.map(({label,value},i)=>'<li><i style="background:'+pigments[i]+'"></i>'+ctx.esc(label)+' <b>'+ctx.fmt(value)+ctx.esc(unit)+'</b> · '+(value*100/sum).toFixed(1)+'%</li>').join('');
  return '<svg viewBox="0 0 720 300" aria-hidden="true">'+blocks+'</svg><ul>'+key+'</ul>';
}

for(const [type,paint] of Object.entries({flowers,mosaic})){
  registerComponent({
    type,usage:'正值数据的艺术构图',
    schema:{type:'object',required:['items'],properties:{
      title:{type:'string',maxLength:80},unit:{type:'string',maxLength:12},
      items:{type:'array',minItems:type==='flowers'?1:2,maxItems:8,items:{type:'object',required:['label','value'],
        properties:{label:{type:'string',maxLength:40},value:{type:'number',minimum:Number.MIN_VALUE}}}}
    }},
    render(p,ctx){
      const items=ctx.list(p).filter(d=>Number.isFinite(d.value)&&d.value>0&&typeof d.label==='string').slice(0,8);
      if(!items.length || !Number.isFinite(total(items)))return '';
      return '<figure class="print ui">'+(p.title?'<strong>'+ctx.esc(p.title)+'</strong>':'')+paint(items,p.unit,ctx)+'</figure>';
    }
  });
}

// New values change every flower's position. Move the existing flowers
// from their on-screen positions as the next one opens.
export function paintFrame(board,stream) {
  const flowers=()=>board.shadowRoot.querySelectorAll('.flower');
  const positions=[...flowers()].map(node=>[node,node.getBoundingClientRect()]);
  stream.flush();
  if(!positions.length||flowers().length===positions.length)return;
  for(const [node,previous] of positions){
    if(!node.isConnected)continue;
    node.getAnimations().find(a=>a.id==='arrange')?.cancel();
    const current=node.getBoundingClientRect();
    const dx=previous.left-current.left+(previous.width-current.width)/2,dy=previous.top-current.top;
    if(Math.abs(dx)<1&&Math.abs(dy)<1)continue;
    node.animate([{translate:dx+'px '+dy+'px'},{translate:'0 0'}],
      {id:'arrange',duration:300,easing:'cubic-bezier(.2,.8,.24,1)'});
  }
}

export function styleBoard(board) {
  const style=document.createElement('style');
  style.textContent=`
    .print{margin:0;background:#f8f6ec;border:1px solid #f1eee2;border-radius:19px;padding:22px;color:#191a1d;overflow:hidden}
    .print strong{display:block;margin-bottom:12px}
    .print svg{display:block;width:100%;height:auto}
    .print ul{margin:16px 0 0;display:flex;flex-wrap:wrap;gap:6px 20px;list-style:none;padding:0;font-size:14px}
    .print li{overflow-wrap:anywhere}
    .print li i{display:inline-block;width:11px;height:11px;margin-right:6px}
    .bouquet{display:flex;align-items:end;justify-content:space-evenly;gap:5px}
    .flower{flex:1;text-align:center;min-width:0;max-width:125px;display:grid;grid-template-rows:auto auto minmax(1.6em,auto)}
    .flower b{border-top:1px solid #a6aa99;padding-top:10px;font-size:clamp(12px,2.4cqi,17px)}
    .flower span{font-size:clamp(11px,2cqi,14px);line-height:1.35}
    .flower svg{height:clamp(105px,24cqi,185px)}
    .gb p,:is(.text,.callout) li{line-height:1.85}
    .text{font-size:1em}
    .rt-caret:after{width:.42em;height:.42em;margin-left:.25em;vertical-align:.1em;background:#25262b;border-radius:50%}
    .gb:has(.block:not([data-type="text"]):last-child) .rt-caret:after{display:none}
    :host([restored]) *{animation:none!important}
    @container(width < 480px){
      .print{padding:15px 12px}
      .bouquet:has(.flower:nth-child(5)){display:grid;grid-template-columns:repeat(4,minmax(0,1fr));row-gap:12px}
      .print ul{font-size:13px}
      .flower svg{height:clamp(108px,35cqi,142px)}
    }
    @media(prefers-reduced-motion:no-preference){
      .flower g g{transform-origin:center;transform-box:fill-box;animation:open-bloom .4s cubic-bezier(.2,.8,.3,1) both}
      @keyframes open-bloom{from{opacity:0;scale:.64}}
      .print rect{transition:x .3s,y .3s,width .3s,height .3s}
    }
  `;
  board.shadowRoot.append(style);
}
