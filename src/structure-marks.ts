import { esc } from './text.js';
import { textW } from './diagram.js';
import { structureLines, type Structure } from './structure.js';
import type { ArtId } from './composition.js';

export const ink='#192526';
export const pigments=['#214da5','#e9472c','#107b61','#e69e16','#7a4b92','#b9466c','#287b95'];
export const pigment=(i:number)=>pigments[i%pigments.length];
export type Point=[number,number];
export type Sheet={g:Structure;compact:boolean;live:boolean;mini:boolean;style:ArtId};
export const f=(n:number)=>Math.round(n*10)/10;
export const at=([x,y]:Point)=>`translate(${f(x)} ${f(y)})`;
export function circle(x:number,y:number,r:number,color:string,more=''){
  return `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${color}" ${more}/>`;
}
export function line(d:string,stroke:string,width:number,extra=''){
  return `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="none"${extra.includes('stroke-dasharray')?'':' pathLength="1"'} stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
}
/** Explicit triangles avoid foreign marker ids and survive exporting several
 * SVG illustrations with independent scales on the same page. */
export function arrow(p:Point,angle:number,color:string,size=9){
  return `<path transform="${at(p)} rotate(${f(angle)})" fill="${color}" d="M0 0l-${size} -${size*.64}v${size*1.28}z"/>`;
}
export function wrap(s:string,units:number){
  const lines:string[]=[];
  let t='';
  for(const ch of String(s)){
    if(t&&textW(t+ch,1)>units){lines.push(t);t=''}
    t+=ch;
  }
  if(t)lines.push(t);
  return lines;
}
export function words(o:Sheet,x:number,y:number,value:string,size=16,opts:{
  anchor?:'start'|'end'|'middle';color?:string;weight?:number;wrap?:number;back?:string;
}={}){
  if(o.mini||!value)return '';
  const lines=opts.wrap?wrap(value,opts.wrap):[value];
  const more=opts.back?` stroke="${opts.back}" stroke-width="6" stroke-linejoin="round" paint-order="stroke"`:'';
  return lines.map((t,i)=>
    `<text x="${f(x)}" y="${f(y+i*size*1.22+size*.33)}" text-anchor="${opts.anchor??'middle'}" font-size="${size}" font-weight="${opts.weight??600}" fill="${opts.color??ink}"${more}>${esc(t)}</text>`).join('');
}
export function badge(o:Sheet,x:number,y:number,label:string|undefined,ground:string,color=ink,size=13){
  if(o.mini||!label)return '';
  const w=Math.ceil(textW(label,size)*1.11+10);
  return `<g transform="${at([x,y])}"><rect x="${-w/2}" y="${-size*.82}" width="${w}" height="${size*1.64}" rx="5" fill="${ground}"/>${words(o,0,0,label,size,{color,weight:540})}</g>`;
}

export function vertex(o:Sheet,i:number,p:Point,body:string){
  const n=o.g.nodes[i];
  const interactive=o.mini||o.live?'':` tabindex="0" role="button" aria-pressed="false" aria-label="${esc([n.label,n.note].filter(Boolean).join(' · '))}"`;
  const pad=o.style==='abstract'?'':'<rect x="-21" y="-21" width="42" height="42" fill="transparent" pointer-events="all"/>';
  return `<g data-node="${i}" data-id="${esc(n.id)}" transform="${at(p)}"${interactive}>${pad}${body}</g>`;
}
export function tie(o:Sheet,k:number,body:string){
  const e=o.g.edges[k];
  const i=o.g.nodes.findIndex(n=>n.id===e.from),j=o.g.nodes.findIndex(n=>n.id===e.to);
  return `<g data-edge="${k}" data-from="${i}" data-to="${j}" data-directed="${e.directed!==false}">${body}</g>`;
}

export function plate(o:Sheet,w:number,h:number,guts:string,limit=820){
  const role=o.mini?'aria-hidden="true"':`role="group" aria-label="${esc(structureLines(o.g).join('。')||'等待连接')}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(w)} ${Math.ceil(h)}" style="max-width:${limit}px" ${role}>${guts}</svg>`;
}
