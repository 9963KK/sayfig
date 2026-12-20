import { connections } from './structure-plan.js';
import { arrow, badge, circle, f, ink, line, pigment, plate, tie, vertex, words, wrap, type Point, type Sheet } from './structure-marks.js';
import { textW } from './diagram.js';

/** Each participant gets an equal-sized cut-paper disc. The pattern is a key,
 * never a value, status or implicit direction. */
function disc(i:number,r:number){
  const a=pigment(i),b=pigment(i+2);
  const wedge=`<path d="M0 0 h${r}A${r} ${r} 0 0 0 0 -${r}Z" fill="${b}"/>`;
  const white='#fff9e9';
  const halves=`<path d="M-${r} 0A${r} ${r} 0 0 0 ${r} 0Z" fill="${b}"/>`;
  const shapes=[
    wedge+circle(0,0,r/2,white)+circle(0,0,r/4,ink),
    halves+circle(0,-r/2,r*.32,white)+circle(0,r/2,r*.32,ink),
    wedge+`<g transform="rotate(180)">${wedge}</g>`+circle(0,0,r*.32,white),
    halves+circle(-r/2,0,r/2,ink)+circle(r/2,0,r/2,white)
  ];
  return circle(0,0,r,a)+`<g transform="rotate(${Math.floor(i/4)*90})">${shapes[i%4]}</g>`;
}

type Box=[number,number,number,number];
const touches=(a:Box,b:Box)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
const box=(x:number,y:number,w:number,h:number):Box=>[x-w/2,y-h/2,x+w/2,y+h/2];
const blend=(a:Point,b:Point,t:number):Point=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];

/** Crossing reduction for a small undirected projection. Keep the first
 * participant fixed and prefer source order in a tie. */
function ringOrder(n:number,links:readonly (readonly [number,number])[]){
  const order=Array.from({length:n},(_,i)=>i);
  function score(p:number[]){
    const between=(a:number,b:number,x:number)=>Math.min(a,b)<x&&x<Math.max(a,b);
    let cost=0;
    links.forEach(([a,b],k)=>{
      const A=p.indexOf(a),B=p.indexOf(b);
      for(const [u,v] of links.slice(k+1)){
        if(u===a||v===b||u===b||v===a)continue;
        if(between(A,B,p.indexOf(u))!==between(A,B,p.indexOf(v)))cost++;
      }
    });
    return cost;
  }
  let best=score(order);
  for(let pass=0;best&&pass<2;pass++)for(let i=1;i<n;i++)for(let j=i+1;j<n;j++){
    const next=order.slice();
    [next[i],next[j]]=[next[j],next[i]];
    const cost=score(next);
    if(cost<best){best=cost;order.splice(0,n,...next)}
  }
  return order;
}

export function constellationPlate(o:Sheet){
  const {g,compact}=o;
  const {links}=connections(g);
  const n=g.nodes.length;
  const r=compact?17:24;
  const w=compact?322:600,h=compact?n>4?362:308:n>4?400:340;
  const cx=w/2,cy=h/2;
  const rx=cx-(compact?55:92),ry=cy-(compact?65:70);
  const order=ringOrder(n,links);
  const paper='#fbf4de';
  const places:Box[]=[];
  const pts:Point[]=g.nodes.map((_,i)=>{
    // A fourth participant can take the remaining seat without rotating
    // the first three. Recenter for a completed smaller group.
    const seats=o.live&&n<4?4:n;
    const angle=order.indexOf(i)*Math.PI*2/seats-Math.PI;
    return [cx+Math.cos(angle)*rx,cy+Math.sin(angle)*ry];
  });
  const nodes=g.nodes.map((node,i)=>{
    const [x,y]=pts[i];
    const up=y<cy-16;
    const size=compact?14:16;
    const lines=wrap(node.label,compact?5:7);
    const dy=up?-r-16-(lines.length-1)*size*1.22:r+16;
    const lWidth=textW(lines.reduce((a,b)=>a.length>b.length?a:b,''),size)*1.12;
    places.push(box(x,y,2*r+14,2*r+14),box(x,y+dy+(lines.length-1)*size*.61,lWidth+8,lines.length*size*1.25+6));
    return vertex(o,i,[x,y],disc(i,r)+words(o,0,dy,node.label,size,{wrap:compact?5:7,back:paper}));
  }).join('');
  // Keep captions away from endpoints, crossing lines and earlier captions.
  const samples=links.map(([a,b])=>Array.from({length:19},(_,i)=>blend(pts[a],pts[b],(i+1)/20)));
  const labels:string[]=[];
  const edges=links.map(([a,b],k)=>{
    const A=pts[a],B=pts[b],e=g.edges[k];
    const dx=B[0]-A[0],dy=B[1]-A[1],len=Math.hypot(dx,dy);
    const end=blend(A,B,1-(r+4)/len);
    const angle=Math.atan2(dy,dx)*180/Math.PI;
    const directed=e.directed!==false;
    const base=blend(A,B,1-(r+(directed?11:2))/len);
    const color=directed?'#223231':'#16685b';
    const path=`M${f(A[0])} ${f(A[1])} L${f(base[0])} ${f(base[1])}`;
    if(e.label){
      const size=compact?12:14,width=textW(e.label,size)*1.12+13;
      let best:Point=blend(A,B,.5),least=Infinity;
      for(const t of [.5,.37,.63,.27,.73]){
        const [x,y]=blend(A,B,t);
        for(const v of [0,18,-18,30,-30,42,-42]){
          const p:Point=[x+v*dy/len,y-v*dx/len];
          const extent=box(...p,width+4,size*1.65+4);
          if(extent[0]<0||extent[2]>w||extent[1]<0||extent[3]>h)continue;
          let loss=places.filter(b=>touches(b,extent)).length*1000+Math.abs(v)+Math.abs(.5-t)*80;
          samples.forEach((row,i)=>{if(k!==i&&row.some(([sx,sy])=>touches(extent,box(sx,sy,5,5))))loss+=100});
          if(loss<least){least=loss;best=p}
        }
      }
      places.push(box(...best,width,size*1.65));
      labels.push(`<g data-caption="${k}">${badge(o,...best,e.label,paper,color,compact?12:14)}</g>`);
    }
    return tie(o,k,line(path,paper,9)+line(path,color,directed?2.7:3,'')+(directed?arrow(end,angle,color,10):''));
  }).join('');
  return plate(o,w,h,`<g>${edges}</g><g>${labels.join('')}</g><g>${nodes}</g>`,compact?430:726);
}

/** An incidence diagram with one row per fact, including parallel and
 * reciprocal ties. Only a marked endpoint belongs to a horizontal strand. */
export function weavePlate(o:Sheet){
  const {g,compact}=o;
  const {links}=connections(g);
  const n=g.nodes.length;
  const wide=g.nodes.some(x=>textW(x.label,1)>6)||n>(compact?4:9)||g.edges.some(e=>textW(e.label??'',1)>6);
  const paper='#faf3e3';
  const gap=compact?42:48;
  const w=compact?308:648;
  const size=compact?13:15;
  const ruler=g.edges.some(e=>e.label)?Math.min(compact?76:120,
    Math.max(52,...g.edges.map(e=>textW(e.label??'',size)+20))):0;
  const space=(w-ruler)/n;
  const col=(i:number)=>ruler+(i+.5)*space;
  if(wide){
    // A narrow screen or a long label calls for a literal relation index.
    // Write out both endpoints on every row, never clip the headers.
    const units=compact?6:12,middle=w/2;
    let y=4;
    const rows=links.map(([a,b],i)=>{
      const e=g.edges[i],t=e.label??'';
      const label=g.nodes[a].label,other=g.nodes[b].label;
      const lines=Math.max(wrap(label,units).length,wrap(other,units).length,wrap(t,units-1).length);
      const labelRows=wrap(t,units-1).length;
      const hh=Math.max(gap+12,lines*size*1.28+32);
      const baseline=y+Math.max(hh/2+7,16+labelRows*(size-1)*1.25);
      const dst=middle+(compact?37:73),src=w-dst;
      const path=`M${src} ${baseline}H${dst}`;
      const row=line(`M0 ${y}H${w}`,'#d4cdb9',1)+
        words(o,5,y+19,label,size,{anchor:'start',wrap:units})+words(o,w-5,y+19,other,size,{anchor:'end',wrap:units})+
        words(o,middle,y+14,t,size-1,{wrap:units-1,weight:500})+
        line(path,ink,2.4)+circle(src,baseline,6,pigment(a))+
        (e.directed===false?circle(dst,baseline,6,pigment(b)):arrow([dst,baseline],0,pigment(b),10));
      y+=hh;
      return tie(o,i,row);
    });
    const cols=compact?2:3;
    const cw=w/cols;
    let yy=8;
    const badges:string[]=[];
    for(let start=0;start<n;start+=cols){
      const units=Math.floor((cw-38)/size);
      let row=0;
      g.nodes.slice(start,start+cols).forEach((node,j)=>{
        row=Math.max(row,wrap(node.label,units).length);
        badges.push(vertex(o,start+j,[cw*j+12,yy+9],disc(start+j,8)+words(o,15,0,node.label,size,{wrap:units,anchor:'start'})));
      });
      yy+=row*size*1.23+13;
    }
    return plate(o,w,y+yy,`<g>${badges.join('')}</g><g transform="translate(0 ${yy})">${rows.join('')}</g>`);
  }
  const units=Math.max(2,Math.floor((space-4)/size));
  const top=58+Math.max(...g.nodes.map(x=>wrap(x.label,units).length))*size*1.25;
  const h=top+links.length*gap+6;
  const columns=g.nodes.map((node,i)=>{
    const paint=pigment(i);
    const x=col(i);
    return vertex(o,i,[x,18],line(`M0 8V${h-24}`,paint,compact?9:14,'opacity=".12"')+
      line(`M0 8V${h-24}`,paint,1.25,'opacity=".56"')+
      disc(i,12)+words(o,0,30,node.label,size,{wrap:units,back:paper}));
  }).join('');
  const rows=links.map(([a,b],i)=>{
    const e=g.edges[i],y=top+(i+.5)*gap;
    const src=col(a),dst=col(b);
    const paint=pigment(a);
    const direction=src<dst?1:-1;
    const d=`M${f(src)} ${f(y)}H${f(dst-direction*7)}`;
    const label=words(o,3,y-((e.label?.length??0)>4&&compact?7:0),e.label??'',size-1,{anchor:'start',weight:530,wrap:compact?4:7});
    return tie(o,i,line(`M0 ${y-gap/2}H${w}`,'#d7d1be',1)+label+
      line(d,paper,12)+line(d,paint,6)+circle(src,y,8,paint)+circle(src,y,3,paper)+
      (e.directed===false?circle(dst,y,8,paint)+circle(dst,y,3,paper):arrow([dst+direction*5,y],direction===1?0:180,paint,14)));
  }).join('');
  return plate(o,w,h,`<g>${columns}</g><g>${rows}</g>`,compact?440:784);
}
