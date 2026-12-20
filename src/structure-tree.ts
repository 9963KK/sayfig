import { treeOrder } from './structure-plan.js';
import { circle, f, ink, line, plate, tie, vertex, words, wrap, type Point, type Sheet } from './structure-marks.js';
import { textW } from './diagram.js';

const stalks=['#204f44','#136557','#365d8a','#995b39','#7d5065','#6f692b'];
const petals=['#c8391e','#df4c2c','#254eac','#b34674','#bd7211','#007661'];

function sprig(branch:number,side:number){
  const green=stalks[branch%stalks.length];
  return `<g transform="scale(${side} 1)"><path d="M0 0 Q0 -18 20 -21 Q22 -6 0 0Z" fill="${green}"/><path d="M2 -2 Q10 -10 16 -16" stroke="#f4f0d8" stroke-width="1" fill="none"/><path d="M0 0Q-2 -13 -15 -15Q-16 -3 0 0Z" fill="${green}"/></g>`;
}
function flower(branch:number,root:boolean){
  const paint=petals[branch%petals.length],n=root?14:branch%2?8:6;
  let s='';
  for(let i=0;i<n;i++)s+=`<ellipse transform="rotate(${f(360*i/n)})" ry="${root?10:8}" rx="${root?4:n===8?4.7:6}" cy="${root?-12:-9}" fill="${paint}"/>`;
  return s+circle(0,0,root?10:6,'#f0b33c')+circle(0,0,root?5:3,'#172b27');
}

export function branchPlate(o:Sheet){
  const {g,compact}=o;
  const {depth,links,outgoing,x,family,span}=treeOrder(g);
  const levels=Math.max(...depth);
  const broad=Math.max(...g.nodes.map(n=>textW(n.label,1)));
  const horizontal=compact&&span>3&&levels<=3;
  const gap=compact?Math.max(62,Math.min(104,broad*15+12)):Math.max(92,Math.min(124,610/span));
  const room=horizontal?Math.max(84,Math.min(103,296/(levels+1))):compact?105:111;
  const w=horizontal?room*(levels+1):Math.max(compact?280:480,gap*span);
  const h=horizontal?Math.max(156,span*91):98+levels*room;
  const pts:Point[]=g.nodes.map((_,i)=>horizontal?
    [room*(depth[i]+.5),h/2+(x[i]-(span-1)/2)*91-8]:
    [w/2+(x[i]-(span-1)/2)*gap,34+depth[i]*room]);
  const edges=links.map(([a,b],k)=>{
    const [u,v]=pts[a],[xx,yy]=pts[b],color=stalks[family[b]%stalks.length];
    const m=(u+xx)/2,mid=(v+yy)/2;
    const d=horizontal?`M${f(u)} ${v} C${f(m+8)} ${v} ${f(m-8)} ${yy} ${f(xx)} ${yy}`:
      `M${f(u)} ${v} C${f(u)} ${f(mid+12)} ${f(xx)} ${f(mid-12)} ${f(xx)} ${yy}`;
    const leaf=outgoing[b].length===0&&!compact?
      `<g transform="translate(${f(xx)} ${yy-9}) rotate(${u>xx?-25:25})">${sprig(family[b],u>xx?-1:1)}</g>`:'';
    return tie(o,k,line(d,color,depth[b]===1?3.8:2.3)+leaf);
  }).join('');
  const nodes=g.nodes.map((n,i)=>{
    const root=depth[i]===0;
    const mark=root||!outgoing[i].length?flower(family[i],root):
      sprig(family[i],i%2?1:-1)+circle(0,0,7,stalks[family[i]%stalks.length])+circle(0,0,3,'#f2be42');
    const size=compact?14:root?18:16;
    const available=horizontal?room:gap;
    const label=words(o,0,root?33:27,n.label,size,{back:'#f6f5e8',wrap:Math.floor((available-5)/size),weight:root?720:620});
    return vertex(o,i,pts[i],mark+label);
  }).join('');
  return plate(o,w,h+14,`<g>${edges}</g><g>${nodes}</g>`,compact?450:730);
}

const panels=['#f5f1e7','#224eac','#d64025','#ebae25','#146d59','#efc7bf','#193333'];
function stamp(i:number,r:number,paint:string){
  if(i%3===0)return circle(0,0,r,paint);
  if(i%3===1)return `<path d="M-${r} -${r}H${r}V${r}A${2*r} ${2*r} 0 0 1 -${r} -${r}Z" fill="${paint}"/>`;
  return `<path d="M-${r} ${r}L${r} -${r}V${r}Z" fill="${paint}"/>`;
}

/** Containment carries parentage. Each child consumes one equal column, or
 * one row on a narrow screen. No area is derived from an invented quantity. */
export function nestedPlate(o:Sheet){
  const {g,compact}=o;
  const {roots,outgoing,links,depth,incoming}=treeOrder(g);
  const width=compact?304:666,cell=compact?124:144;
  const n=g.nodes.length;
  const boxes=Array<string>(n).fill(''),nodes=boxes.slice(),ties=g.edges.map(()=>'');
  const maxDepth=Math.max(...depth);
  function group(i:number,x:number,y:number,w:number):number{
    const children=outgoing[i].map(k=>links[k][1]),has=children.length>0;
    const d=depth[i],root=d===0&&!g.layered;
    const colorIndex=root?0:1+(i+5)%6;
    const color=has?panels[colorIndex]:'#fffbef';
    const fg=has&&[1,2,4,6].includes(colorIndex)?'#fffefa':ink;
    const pad=Math.min(compact?8:12,Math.max(3,Math.floor((w-96)/(2*(maxDepth-d+1)))));
    const size=compact?14:root?21:has?18:16;
    const marker=root?11:8;
    const label=g.nodes[i].label;
    const k=incoming[i][0];
    const link=g.edges[k]?.label;
    const units=Math.max(2,(w-pad*2-marker*2-15)/size/1.1);
    const lines=wrap(label,units);
    const edgeHeight=link?wrap(link,units).length*16+4:0;
    const header=Math.max(root?56:compact?44:52,18+edgeHeight+lines.length*size*1.24);
    let height=header;
    if(has){
      const cols=Math.max(1,Math.min(children.length,Math.floor((w-2*pad)/cell)));
      const cw=(w-2*pad)/cols;
      for(let j=0;j<children.length;j+=cols){
        const row=children.slice(j,j+cols);
        const sizes=row.map((id,ii)=>group(id,x+pad+ii*cw,y+height,cw));
        height+=Math.max(...sizes);
      }
      height+=pad;
    }
    const rect=`<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(height)}" stroke="${ink}" stroke-width="2" fill="${color}"/>`;
    if(k!==undefined)ties[k]=tie(o,k,rect);
    boxes[i]=k===undefined?rect:ties[k];
    const tx=marker+10;
    const edgeWord=link?words(o,tx,-header/2+18,link,12,{anchor:'start',color:fg,weight:500,wrap:units}):'';
    const headline=words(o,tx,edgeHeight/2-(lines.length-1)*size*.61,label,size,{anchor:'start',color:fg,wrap:units,weight:has?700:580});
    nodes[i]=vertex(o,i,[x+pad+marker+3,y+header/2],
      `<rect x="${-pad-marker-2}" y="${f(1-header/2)}" width="${f(w-2)}" height="${f(header-2)}" fill="transparent"/>`+
      stamp(i,marker,has?root?'#de4326':fg:panels[colorIndex])+edgeWord+headline);
    return height;
  }
  let y=3;
  for(const i of roots)y+=group(i,3,y,width-6)+6;
  // Source order is not necessarily preorder. Paint containers before children.
  const backgrounds=depth.map((_,i)=>i).sort((a,b)=>depth[a]-depth[b]).map(i=>boxes[i]).join('');
  return plate(o,width,y-3,`<g>${backgrounds}</g><g>${nodes.join('')}</g>`);
}
