/** A bearing is not a street, a route, or a distance. Each input statement
 * stays a binary relation. A reverse lookup may invert it, never chain it. */
export const compass=['北','东北','东','东南','南','西南','西','西北'] as const;
export type Bearing=typeof compass[number];
export type Landmark={place:string;reference:string;bearing:Bearing};
export type BearingView=Landmark & {row:number;reversed:boolean};
export type Directions={landmarks:Landmark[];names:string[];anchor:string;links:BearingView[]};
const nameOk=(s:string)=>/^[\p{L}\p{N}·_（）() ]{1,18}$/u.test(s)&&
  !/如果|可能|没有|不是|不在|或|以及|还有|同时|大约|附近的|分别|位于|米$|公里|朝向|向东|向西|向北|向南|无论|应该|似乎|听说|据说|位在|(?:也|就|不|仍|都|还|没|想|并|常|将|只|约|大概|说|原本|以前|曾)$/.test(s);
export function readDirection(line:string):Landmark|undefined{
  if(typeof line!=='string'||line.length>90)return;
  const s=line.trim().replace(/[。；;，,]$/u,'').trim();
  const m=/^(.+?)\s*(?:位于|坐落在|位在|在)\s*(.+?)\s*(?:的|以)?(?:正)?(东北|东南|西北|西南|东|西|南|北)(?:侧|边|方|面|部|角)?$/u.exec(s);
  const r=!m?/^(.+?)\s*(?:的)?(?:正)?(东北|东南|西北|西南|东|西|南|北)(?:侧|边|方|面|部|角)?\s*(?:有|是|为)\s*(.+)$/u.exec(s):undefined;
  if(!m&&!r)return;
  const place=(m?m[1]:r![3]).trim(),reference=(m?m[2]:r![1]).trim(),bearing=(m?m[3]:r![2]) as Bearing;
  if(!nameOk(place)||!nameOk(reference)||place===reference||/[在和与及]/u.test(place+reference))return;
  return {place,reference,bearing};
}
export function directionLines(rows:string[]){
  return rows.flatMap(s=>s.split(/[，,]/u).map(x=>x.trim()));
}
export const opposite=(bearing:Bearing)=>compass[(compass.indexOf(bearing)+4)%8];

function cyclic(pairs:[string,string][]){
  const edges=new Map<string,string[]>();
  for(const [x,y] of pairs)edges.set(x,[...edges.get(x)??[],y]);
  const open=new Set<string>(),seen=new Set<string>();
  function visit(n:string):boolean{
    if(open.has(n))return true;
    if(seen.has(n))return false;
    open.add(n);
    const cycle=edges.get(n)?.some(visit)??false;
    open.delete(n);seen.add(n);return cycle;
  }
  return [...edges.keys()].some(visit);
}
// Contradictions include "east of" cycles containing several intermediaries.
// Two differently described bearings for the same pair also require confirmation.
export function directionsOf(lines:string[],focus?:string,live=false):Directions|undefined{
  if(focus!==undefined&&(typeof focus!=='string'||!nameOk(focus)))return;
  const landmarks:Landmark[]=[],names:string[]=[],pairs=new Set<string>();
  const east:[string,string][]=[],north:[string,string][]=[];
  for(const line of lines){
    const item=readDirection(line);
    if(!item)return;
    const {reference:a,place:b,bearing:v}=item;
    const pair=[a,b].sort().join('\u0001');
    if(pairs.has(pair))return;
    pairs.add(pair);
    landmarks.push(item);
    for(const key of [a,b])if(!names.includes(key))names.push(key);
    if(v.includes('东'))east.push([a,b]);
    if(v.includes('西'))east.push([b,a]);
    if(v.includes('北'))north.push([a,b]);
    if(v.includes('南'))north.push([b,a]);
  }
  if(!landmarks.length||cyclic(east)||cyclic(north))return;
  if(focus&&!names.includes(focus)&&!live)return;
  const anchor=focus??names[0];
  const links:BearingView[]=[];
  landmarks.forEach((v,row)=>{
    if(v.reference===anchor)links.push({...v,row,reversed:false});
    else if(v.place===anchor)links.push({reference:anchor,place:v.reference,bearing:opposite(v.bearing),row,reversed:true});
  });
  return {landmarks,names,anchor,links};
}
export function anchorOf(q:string){
  const raw=q.match(/(?:以|用)[「“『"]?([^，。！？?、；：:「」“”『』"]{1,18}?)[」”』"]?(?:为|作|作为)(?:中心|参照物?|原点|起点|基准)/u)?.[1]??
    q.match(/(?:站在|从|围绕|看一看)[「“『"]?([^，。！？?、；：:「」“”『』"]{1,18}?)[」”』"]?(?:看|出发|周围|四周|附近|往外看)/u)?.[1];
  return raw?.trim();
}
