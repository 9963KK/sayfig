import { rankFlow } from './structure-plan.js';
import { textW } from './diagram.js';
import { arrow, badge, circle, f, ink, line, pigment, plate, tie, vertex, words, wrap, type Point, type Sheet } from './structure-marks.js';

function station(river:boolean,hub:boolean,color:string,first:boolean,last:boolean){
  if(river){
    // A flower marks a choice or a confluence. The concentric ripples are
    // confined to their own landing and never lead to another node.
    const petals=Array.from({length:6},(_,i)=>`<path transform="rotate(${i*60})" d="M0 0Q-9 -8 0 -17Q9 -8 0 0" fill="${color}"/>`).join('');
    const ripple=line('M-18 1C-26 10 19 12 16 3M-12 12Q-1 15 8 13',color,1.3,'opacity=".65"');
    return hub?petals+circle(0,0,5,'#f7de98'):
      ripple+circle(0,0,12,'#f6f1df')+circle(0,0,9.5,first?'#ae3926':last?'#132f31':color)+circle(0,0,3.4,'#fff4df');
  }
  if(hub)return `<path d="M0 -17 17 0 0 17 -17 0Z" fill="${ink}"/><path d="M0 -10 10 0 0 10 -10 0Z" fill="#f7f6f1"/>`;
  if(first)return circle(0,0,14,color)+circle(0,0,6,'#fbfaf5');
  if(last)return `<rect x="-12" y="-12" width="24" height="24" fill="${ink}"/><rect x="-5" y="-5" width="10" height="10" fill="#fbfaf5"/>`;
  return circle(0,0,11,'#f7f6f1',`stroke="${color}" stroke-width="5"`);
}

// Two variable-width banks and fine parallel currents follow one actual
// directed edge. Offsets taper to the same endpoints, never adding forks.
function stream([x,y]:Point,[u,v]:Point,paint:string,paper:string,bend:number,join:boolean){
  const dy=v-y;
  const slope=join?(u-x)*.29:0;
  const a=x+bend,b=u-slope-bend*.42,va=y+dy*.48,vb=y+dy*.63;
  const xy=(x:number,y:number)=>f(x)+' '+f(y);
  const curve=(i:number)=>`M${xy(x,y)} C${xy(a+i*1.3,va)} ${xy(b+i*.7,vb)} ${xy(u,v)}`;
  const band=(left:number,right:number)=>curve(left)+` C${xy(b+right*.7,vb)} ${xy(a+right*1.3,va)} ${xy(x,y)}Z`;
  const fill=(l:number,r:number,opacity:number)=>`<path d="${band(l,r)}" fill="${paint}" opacity="${opacity}"/>`;
  return fill(-19,20,.13)+fill(-11,12,.36)+fill(-8,5,.91)+
    line(curve(-14),paint,1.15,'opacity=".64"')+line(curve(9),paint,1.5,'opacity=".7"')+
    line(curve(2),paper,1.5)+line(curve(-5),paint,3.4);
}

export function flowPlate(o:Sheet){
  const {g,compact}=o;
  const river=o.style==='shanshui';
  const {rank,lanes,columns,track,inks,back,incoming,outgoing,links,outside=1}=rankFlow(g);
  const levels=columns.length;
  const count=Math.max(...columns.map(c=>c.length));
  const vertical=river||compact||levels<=2&&count>1;
  const straight=count===1;
  const paper=river?'#f6f1df':'#f7f6f1';
  const palette=['#145f60','#597c52','#156c89','#ac4a30'];
  const color=(i:number)=>river?palette[i%palette.length]:pigment(i);
  const long=straight&&g.nodes.some(n=>textW(n.label,1)>6.4);
  const size=compact?15:16;
  const measure=compact?12:17;
  const lines=long?Math.max(...g.nodes.map(n=>wrap(n.label,measure).length)):1;
  const roomy=g.nodes.some(n=>textW(n.label,1)>3.5)||count>2;
  const step=vertical?straight?88+(lines-1)*18:count>2?132:113:roomy?148:124;
  const side=vertical?(compact?104:140):116;
  const loop=back.size?links[[...back][0]]:undefined;
  const loopLabel=back.size?g.edges[[...back][0]].label??'':'';
  const reserve=loop?(vertical?Math.min(95,42+loopLabel.length*7):54):0;
  const offset=outside<0?reserve:0;
  const w=vertical?Math.max(compact?304:438,(count-1)*side+(compact?194:282))+reserve:
    Math.max(4,levels)*step;
  const top=long?Math.max(42,lines*size*.68+13):42;
  const h=vertical?top*2+(count>2?28:10)+(levels-1)*step:(straight?152:122+(count-1)*side)+reserve;
  const cx=(w-reserve)/2+offset,cy=(h-reserve)/2+offset-8;
  const pts:Point[]=g.nodes.map((_,i)=>{
    const r=rank[i];
    if(!vertical)return [o.live&&levels<4?(r+.5)*step:w/2+(r-(levels-1)/2)*step,cy+lanes[i]*side];
    const amplitude=long?16:straight?(compact?38:72):compact?9:32;
    const wave=river?Math.cos(r*1.32+.35)*amplitude:0;
    return [(long?(compact?51:74):cx)+lanes[i]*side+wave,top+r*step];
  });

  const edges=links.map(([a,b],k)=>{
    const [x,y]=pts[a],[u,v]=pts[b];
    const returning=back.has(k),paint=returning?'#b93824':color(inks[k]);
    const label=g.edges[k].label;
    const depart=outgoing[a].filter(i=>!back.has(i)).length>1;
    const join=incoming[b].filter(i=>!back.has(i)).length>1;
    if(returning){
      const s=outside,margin=vertical?s>0?w-18:18:s>0?h-25:25;
      const d=vertical?`M${f(x)} ${f(y)} H${margin-s*16} q${s*16} 0 ${s*16} -16 V${v+16} q0 -16 ${-s*16} -16 H${f(u+s*24)}`:
        `M${x} ${y} V${margin-s*16} q0 ${s*16} -16 ${s*16} H${u+16} q-16 0 -16 ${-s*16} V${v+s*24}`;
      const length=textW(label??'',1),limit=vertical?5:6;
      const value=wrap(label??'',length>limit?Math.ceil(length/2):limit);
      const txt=value.map((t,j)=>vertical?badge(o,margin-s*(reserve/2-14),(y+v)/2+(j-(value.length-1)/2)*17,t,paper,paint):
        badge(o,(x+u)/2,margin+(j-(value.length-1)/2)*17,t,paper,paint)).join('');
      return tie(o,k,line(d,paint,3.2,'stroke-dasharray="7 6"')+
        arrow(vertical?[u+s*19,v]:[u,v+s*19],vertical?s>0?180:0:-90*s,paint,11)+txt);
    }

    // At a merge, separate incoming arrowheads and keep each condition
    // on its own approach. The words sit near the more crowded end.
    let body:string,tip:Point,angle:number,lx:number,ly:number;
    if(vertical){
      const delta=u-x,lead=join?21:18;
      const slope=join?Math.atan2(delta*.74,v-y-22):0;
      const end:Point=[u-Math.sin(slope)*(lead+7),v-Math.cos(slope)*(lead+7)];
      tip=[u-Math.sin(slope)*lead,v-Math.cos(slope)*lead];
      angle=90-slope*180/Math.PI;
      if(river){
        const bend=straight?(rank[a]%2?1:-1)*(long?14:compact?28:48):0;
        body=stream([x,y],end,paint,paper,bend,join);
      }else{
        const d=`M${x} ${y} V${y+21} L${f(end[0])} ${join?f(end[1]):v-37}`+(join?'':` V${f(end[1])}`);
        body=line(d,paint,delta?6:7);
      }
      const weight=join?.13:depart?.87:.5;
      lx=x+delta*weight;
      ly=y+(v-y)*(join?.42:depart?.6:.5);
      if(straight&&river){
        // Keep the main current visible under the name of the transfer.
        lx=Math.min(w-52,(x+u)/2+54);
      }
    }else{
      const dy=v-y,align=Math.min(Math.abs(dy),u-x-(join?28:55));
      const slope=join&&dy?Math.atan2(dy,align):0;
      const lead=join?21:18;
      tip=[u-Math.cos(slope)*lead,v-Math.sin(slope)*lead];
      angle=slope*180/Math.PI;
      const first=join?u-align:x+Math.max(19,Math.min(u-x-align-36,(u-x)*.48-align/2));
      const d=join&&dy?`M${x} ${y} H${f(first)} L${f(u-Math.cos(slope)*(lead+7))} ${f(v-Math.sin(slope)*(lead+7))}`:
        !align?`M${x} ${y} H${u-lead-6}`:`M${x} ${y} H${f(first)} L${f(first+align)} ${v} H${u-lead-6}`;
      body=line(d,paint,7.5);
      lx=depart?u-47:join?x+47:(u+x)/2;
      ly=(depart?v:join?y:v)-19;
    }
    return tie(o,k,body+arrow(tip,angle,paint,join?10:12)+badge(o,lx,ly,label,paper,ink,compact?13:14));
  }).join('');

  const nodes=g.nodes.map((n,i)=>{
    const hub=incoming[i].length>1 || outgoing[i].length>1;
    const [x]=pts[i];
    const beside=vertical&&(straight||count<3);
    const touchesLoop=loop?.includes(i);
    const left=long?false:touchesLoop?outside>0:straight?x>cx+.5:lanes[i]<0;
    const align=!beside?'middle':left?'end':'start';
    const junction=vertical||touchesLoop?0:incoming[i].length>1?1:outgoing[i].length>1?-1:0;
    const tx=beside?(left?-26:26):junction*Math.min(26,textW(n.label,size)/2-2);
    const ty=beside?0:!vertical&&touchesLoop?-outside*32:junction?39:32;
    const width=long?measure:compact&&beside?(textW(n.label,1)>4?3.5:4):undefined;
    const label=words(o,tx,ty-(width?(wrap(n.label,width).length-1)*size*.61:0),n.label,size,
      {anchor:align,back:paper,weight:670,wrap:width});
    const dot=station(river,hub,color(track[i]),!incoming[i].length&&!o.live,!outgoing[i].length&&!o.live);
    return vertex(o,i,pts[i],dot+label);
  }).join('');
  return plate(o,w,h,`<g>${edges}</g><g>${nodes}</g>`,vertical?compact?440:Math.min(600,w*1.16):820);
}
