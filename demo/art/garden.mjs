import {mosaic,pigments} from './mosaic.mjs';
const sum=ns=>ns.reduce((acc,x)=>acc+x,0);
export const weekdays=['周一','周二','周三','周四','周五','周六','周日'];
export const colors=['#224c99','#d84226','#eb9b18','#157568','#224c99','#d84226','#eb9b18'];
// 固定每公里的步长，留出周六再增加四公里的空间。
export const capacity=130;
const maps=new Map();
export const views={
  route:{name:'一线骑完',question:'一周骑了多远？',caption:'地图构图 · 每个点代表一公里，颜色标出每天的起止。路线仅作示意。',colors},
  flowers:{name:'一周花事',question:'哪天骑得最远？',caption:'植物图谱 · 一天一朵花，一公里一片花瓣。花朵的面积随里程增大，花心标出公里数。',colors},
  mosaic:{name:'七日构成',question:'周末占了多少？',caption:'几何抽象 · 每块面积与当天的里程成正比。红色部分表示周末里程占已记录总里程的比例。',colors:pigments},
  all:{name:'一起看',question:'同一周，三种读法',caption:'用路线看累计，用花朵比较每天的里程，用红色面积看周末占比。播放时，三幅图会同步更新。',colors}
};
export function garden(km,view,narrow,reading=false){
 const unitName=reading?'页':'公里', abbreviated=reading?'页':'km';
 const peak=reading?'单日最多':'单日最远';
 const [W,H]=narrow?[356,458]:[760,512];
 const days=weekdays, total=sum(km);
  const ink='var(--ink)',stem='var(--stem)',quiet='var(--fine)',paper='var(--paper)';
  const palette=colors;
  const NS='http://www.w3.org/2000/svg',pi=Math.PI;
  const point=(x,y)=>x.toFixed(2)+','+y.toFixed(2);
  const polar=(r,a)=>point(r*Math.cos(a),r*Math.sin(a));
  const circle=(x,y,r,color,attrs='')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color+'" '+attrs+'/>';
  const line=(d,c,sw=1,op=1)=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+sw+'" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="'+op+'"/>';
  const paint=(d,c,op=1)=>'<path d="'+d+'" fill="'+c+'" opacity="'+op+'"/>';
  function label(x,y,s,size,anchor='middle',color=ink,weight=500,cls=''){
    return '<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+color+'" class="'+cls+'">'+s+'</text>';
  }
  function block(x,y,draw,trans=''){
    return '<g transform="translate('+point(x,y)+') '+trans+'">'+draw+'</g>';
  }
  function headline(w){
    const max=Math.max(0,...km);
    const weekend=sum(km.slice(5));
    const isMosaic=view==='mosaic',isFlower=view==='flowers';
    const title=isMosaic?'周末占比':isFlower?peak:reading?'七日阅读':'七日骑行';
    const value=isMosaic?(weekend?(100*weekend/total).toFixed(1):'—'):isFlower?max:total;
    const unit=isMosaic?(weekend?'%':''):abbreviated;
    const legend=isMosaic?(weekend?'周末 '+weekend+' / '+total+' '+abbreviated:'等待周末记录'):
      isFlower?(max?days[km.indexOf(max)]+' · ':'')+'一瓣一'+unitName:reading?'一点一页':'一点一公里 · 示意路径';
    const small=w<635,pad=small?16:26, sz=small?44:Math.min(w*.089,68),y=small?29:39;
    const bike=circle(6,11,4.8,'none','stroke="'+ink+'" stroke-width="1.4"')+
      circle(23,11,4.8,'none','stroke="'+ink+'" stroke-width="1.4"')+
      line('M6 11 11 3.5 15 11H6M15 11 20 3.5H11L9 1H7M23 11 19 .5H22',ink,1.3);
    const book=line('M2 1Q8 -1 14 3Q20 -1 26 1V16Q20 14 14 18Q8 14 2 16ZM14 3V18',ink,1.5);
    return block(pad,y-14,reading?book:bike)+label(pad+37,y,title,small?14:17,'start',ink,650)
      +label(pad-2,y+sz*.95,value+'<tspan dx="5" font-size="'+(small?15:19)+'">'+unit+'</tspan>',sz,'start',ink,500,'digit')
      +label(pad,y+sz*.95+(small?22:26),legend,small?11.5:14,'start',quiet);
  }
  function flower(i,r,details){
    const n=km[i], pigment=palette[i], hole=Math.max(11.3,r*.28),base=hole*.88;
    const twist=[.065,-.08,.015,.12,-.05,.045,-.014][i];
    let result='';
    for(let j=0;j<n;j++){
      const a=pi*2*j/n+.09*i, l=r*(.96+.045*Math.sin(2.29*j+i));
      const da=pi/n, curl=twist+.016*Math.cos(j*1.81);
      const p=(rr,angle)=>polar(rr,a+angle);
      const petal='M'+p(base,-da*.78)+' C'+p(l*.55,curl*.44-da*.82)+' '+p(l*.86,curl-da*1.18)+' '+p(l*.96,curl-da*.72)+' Q'+p(l*1.09,curl)+' '+p(l*.96,curl+da*.74)+' C'+p(l*.73,curl+da*1.14)+' '+p(l*.42,da*.76)+' '+p(base,da*.55)+' Z';
      result+='<g data-petal="'+i+'" style="--wait:'+Math.round(j/n*494+240)+'ms">'+paint(petal,pigment,.84+.15*Math.cos(j*2.07));
      if(j%3!==1)result+=line('M'+p(hole+2,0)+' Q'+p(l*.5,curl/2)+' '+p(l*.79,curl),paper,.68,.51);
      result+='</g>';
    }
    result+=circle(0,0,hole+.4,paper);
    for(let j=0;j<n;j++){
      const a=j*pi*2/n,rr=hole+Math.min(3.5,r*.06);
      result+=circle(rr*Math.cos(a),rr*Math.sin(a),.81,ink);
    }
    return result+(details?label(0,Math.max(4.5,hole*.35+1),n,Math.min(hole*1.16,24),'middle',ink,600,'digit'):circle(0,0,hole*.8,ink));
  }
  function herbarium(w,h,opt){
    const narrow=w<510, ratio=w/710;
    const pos=narrow?[[.13,.387],[.43,.341],[.15,.667],[.714,.177],[.425,.606],[.8,.481],[.735,.779]]:
      [[.094,.699],[.247,.46],[.347,.707],[.454,.25],[.58,.581],[.756,.262],[.876,.65]];
    const size=narrow?Math.min(w/322,1.17):Math.min(ratio,1.16);
    let stalks='',leaves='',blooms='';
    pos.slice(0,km.length).forEach(([fx,fy],i)=>{
      const x=fx*w,y=fy*h,r=Math.sqrt(km[i])*(narrow?10.6:15), low=h+14,bx=w*(.50+(i-3)*.02);
      const bend=(i%2===0?1:-1)*w*.052, cx=x+bend,cy=y+(h-y)*.5;
      const p=(t)=>([(1-t)*(1-t)*x+2*(1-t)*t*cx+t*t*bx,(1-t)*(1-t)*y+2*(1-t)*t*cy+t*t*low]);
      stalks+='<g class="sprout">'+line('M'+point(bx,low)+' Q'+point(cx,cy)+' '+point(x,y),stem,1.7*size+.45)+'</g>';
      for(const k of [0,1]){
        const t=Math.max(.46,r/(low-y)+.12)+.22*k;
        const [lx,ly]=p(t),sign=(i+k)%2?1:-1;
        if(ly>h+3)continue;
        const length=(narrow?40:66)*size*(.84+.25*Math.cos(i+k));
        const thick=length*.21;
        const d='M0 0 Q'+point(length*.29,-thick*1.6)+' '+point(length,0)+' Q'+point(length*.53,thick)+' 0 0Z';
        leaves+='<g class="leaf">'+block(lx,ly,paint(d,stem,k?.86:1)+line('M0 0 Q'+point(length*.42,-thick*.39)+' '+point(length*.88,-.5),paper,.84,.85),'scale('+sign+',1) rotate('+(-37+(i%3)*11)+')')+'</g>';
      }
      const name=opt.labels?'<rect x="-16" y="'+(-r-21)+'" width="32" height="17" fill="'+paper+'"/>'+label(0,-r-8,days[i],narrow?11.8:15,'middle',quiet,550):'';
      blooms+='<g class="bloom" data-day="'+i+'">'+block(x,y,circle(0,0,r*1.02,paper)+flower(i,r,opt.labels)+'<g class="stamp">'+name+'</g>')+'</g>';
    });
    return '<g class="stalks">'+stalks+'</g><g class="leaves">'+leaves+'</g><g class="blooms">'+blooms+'</g>';
  }
  function mapGeometry(w,h){
    const small=w<615, pp=(x,y)=>point(x*w,y*h);
    let d='M'+pp(.094,.385)+' C'+pp(.246,.48)+' '+pp(.248,.065)+' '+pp(.541,.119)+' S'+pp(.996,.318)+' '+pp(.797,.4)+' C'+pp(.637,.466)+' '+pp(.435,.252)+' '+pp(.354,.446)+' C'+pp(.28,.625)+' '+pp(.858,.542)+' '+pp(.889,.735)+' C'+pp(.929,.983)+' '+pp(.661,.848)+' '+pp(.42,.777)+' S'+pp(.028,.649)+' '+pp(.149,.876);
    if(small)d='M'+pp(.11,.319)+' C'+pp(.377,.46)+' '+pp(.528,.022)+' '+pp(.761,.11)+' S'+pp(.933,.395)+' '+pp(.678,.395)+' C'+pp(.42,.395)+' '+pp(.093,.483)+' '+pp(.128,.601)+' C'+pp(.183,.765)+' '+pp(.691,.45)+' '+pp(.855,.614)+' S'+pp(.714,.96)+' '+pp(.497,.831)+' S'+pp(.093,.715)+' '+pp(.168,.918);
    const path=document.createElementNS(NS,'path');path.setAttribute('d',d);
    const len=path.getTotalLength(),step=len/capacity,mark=step*.335;
    const at=f=>path.getPointAtLength(f*step), marks=Array.from({length:capacity},(_,k)=>at(k+.5));
    let ground='';
    for(const [x,y,s] of [[1.009,-.023,.79],[-.07,.877,1.14],[.562,1.15,1.09]]){
      for(let j=1;j<=13;j++){
        let ridge='';
        for(let k=0;k<=120;k++){
          const a=k/120*2*pi,dist=(j*6.6+22)*s*(.84+.25*Math.sin(3*a+.2+j*.018)+.08*Math.cos(6*a));
          ridge+=(k?' L':'M')+point(w*x+dist*1.93*Math.cos(a),h*y+dist*Math.sin(a));
        }
        ground+=line(ridge+' Z',stem,.7,.18);
      }
    }
    return {d,mark,marks,at,ground};
  }
  function journey(w,h){
    if(!maps.has(w))maps.set(w,mapGeometry(w,h));
    const {d,mark,marks,at,ground}=maps.get(w);
    const small=w<615;
    let foot='',text='';
    const taken=[[0,0,small?137:201,small?108:148]];
    let start=0;
    km.forEach((n,i)=>{
      foot+='<g data-trail="'+i+'">';
      for(let k=0;k<n;k++){
        const pt=marks[start+k];
        foot+=circle(pt.x,pt.y,mark,palette[i],'data-km="'+(start+k+1)+'" style="--wait:'+Math.round(k/n*690)+'ms"');
      }
      if(n){
        const bw=small?53:75,bh=small?20:25;
        let best={cost:Infinity};
        for(const fraction of [.5,.38,.62,.27,.73]){
          const base=at(start+n*fraction);
          for(let dist=small?22:29;dist<113;dist+=6){
            for(let a=0;a<2*pi-.001;a+=pi/12){
              const x=base.x+Math.cos(a)*dist,y=base.y+Math.sin(a)*dist;
              const l=x-bw/2,t=y-bh/2,r=x+bw/2,b=y+bh/2;
              if(l<4||r>w-4||t<6||b>h-6)continue;
              if(taken.some(v=>l<v[2]+6&&r>v[0]-6&&t<v[3]+6&&b>v[1]-6))continue;
              const clear=marks.every(p=>p.x<l-mark-3||p.x>r+mark+3||p.y<t-mark-4||p.y>b+mark+4);
              if(!clear)continue;
              const cost=dist+Math.abs(fraction-.5)*62+Math.abs(Math.cos(a))*8;
              if(cost<best.cost)best={x,y,base,cost,rect:[l,t,r,b]};
            }
          }
        }
        if(best.rect){
          const {x,y,base,rect}=best;
          taken.push(rect);
          const dx=base.x-x,dy=base.y-y;
          const q=Math.min((bw*.5)/Math.abs(dx),(bh*.55)/Math.abs(dy));
          text+=line('M'+point(x+q*dx,y+q*dy)+' L'+point(x+dx*.74,y+dy*.74),quiet,.92,.82);
          text+=label(x,y+(small?4:5),days[i]+'  '+n,small?12:15,'middle',ink,580);
        }
      }
      foot+='</g>';start+=n;
    });
    const first=at(0),last=at(total),prev=at(Math.max(0,total-.5));
    const angle=Math.atan2(last.y-prev.y,last.x-prev.x)*180/pi;
    // 收齐七天后，把引导线收在最后一个点旁。
    const length=km.length===7?total:capacity;
    const guide='<path d="'+d+'" pathLength="'+capacity+'" stroke-dasharray="'+length+' '+capacity+'" stroke="'+quiet+'" opacity=".36" stroke-width=".82" fill="none"/>';
    const startPin=circle(first.x,first.y,mark*.73,ink);
    const endPin=km.length===7?'<g class="finish">'+block(last.x,last.y,paint('M0 -4L7 0 0 4Z',ink),'rotate('+angle+')')+'</g>':'';
    return '<g>'+ground+guide+startPin+'</g><g class="dots">'+foot+'</g><g class="labels">'+text+'</g>'+endPin;
  }
  const layout=views[view];
  const summary=km.map((n,i)=>days[i]+n+' '+unitName).join('，');
  const metric=view==='flowers'&&km.length?peak+' '+Math.max(...km)+' '+unitName+'，':
    view==='mosaic'&&km.length>5?'周末占比 '+(100*sum(km.slice(5))/total).toFixed(1)+'%，':'';
  const alt=(reading&&view==='route'?'一线读完':layout.name)+'，'+metric+'合计 '+total+' '+unitName+'，'+summary;
  const drawing=view==='route'?journey(W,H):view==='flowers'?herbarium(W,H,{labels:true}):mosaic(km,W,H,days);
  return '<svg viewBox="0 0 '+W+' '+H+'" data-art="'+view+'" role="img" aria-label="'+alt+'">'+
    drawing+headline(W)+'</svg>';
}
