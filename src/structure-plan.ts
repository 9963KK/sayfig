import type { ArtId, CompositionChoice, CompositionOptions, CompositionPlan } from './composition.js';
import { readStructure, type Structure } from './structure.js';
import { textW } from './diagram.js';
import type { BlockSpec } from './types.js';

/** The same visual families use different marks for relationships. */
export const structureNames:Record<ArtId,string>={
  swiss:'换乘线路', shanshui:'水路长卷', botanic:'枝叶谱系',
  abstract:'嵌套色版', rhythm:'星座连线', weave:'关系织谱'
};

export function connections(g:Structure){
  const index=new Map(g.nodes.map((n,i)=>[n.id,i]));
  const links=g.edges.map(e=>[index.get(e.from)!,index.get(e.to)!] as const);
  const outgoing=g.nodes.map(()=>[] as number[]), incoming=g.nodes.map(()=>[] as number[]);
  links.forEach(([a,b],i)=>{outgoing[a].push(i);incoming[b].push(i)});
  return {index,links,incoming,outgoing};
}

/** Rank the forward subgraph. Back links retain their original direction.
 * Never turn input order or a BFS discovery tree into an additional edge. */
export function rankFlow(g:Structure){
  const {incoming,outgoing,links}=connections(g);
  const state=g.nodes.map(()=>0),rank=g.nodes.map(()=>0);
  const back=new Set<number>(),order:number[]=[];
  function visit(i:number){
    if(state[i])return;
    state[i]=1;
    for(const k of outgoing[i]){
      const to=links[k][1];
      if(state[to]===1)back.add(k);
      else visit(to);
    }
    state[i]=2;
    order.push(i);
  }
  g.nodes.forEach((_,i)=>{if(!incoming[i].length)visit(i)});
  g.nodes.forEach((_,i)=>visit(i));
  for(const i of order.reverse())for(const k of outgoing[i]){
    const j=links[k][1];
    if(!back.has(k))rank[j]=Math.max(rank[j],rank[i]+1);
  }
  const columns=Array.from({length:Math.max(...rank)+1},()=>[] as number[]);
  rank.forEach((r,i)=>columns[r].push(i));
  const lanes=rank.slice();
  const track=rank.slice();
  let color=0;
  const inks:number[]=[];
  columns.forEach((col,r)=>{
    // Order branches by parent position; append new siblings in source order.
    const parents=(i:number)=>incoming[i].filter(k=>!back.has(k)).map(k=>links[k][0]);
    const center=(a:number[])=>a.reduce((n,x)=>n+lanes[x],0)/Math.max(1,a.length);
    if(r)col.sort((a,b)=>center(parents(a))-center(parents(b)));
    col.forEach((i,j)=>{
      lanes[i]=j-(col.length-1)/2;
      const from=incoming[i].find(k=>!back.has(k));
      track[i]=from===undefined?color++:inks[from];
      outgoing[i].filter(k=>!back.has(k)).forEach((k,index)=>{inks[k]=index?color++:track[i]});
    });
  });
  // A return lane may never pass through another station on its way out.
  // If neither outside margin is accessible, a row per link is clearer.
  const outside=[1,-1].find(side=>[...back].every(k=>links[k].every(i=>
    columns[rank[i]].every(j=>side*(lanes[i]-lanes[j])>=0))));
  return {rank,lanes,columns,track,inks,back,incoming,outgoing,links,outside};
}

export function treeOrder(g:Structure){
  const {incoming,outgoing,links}=connections(g);
  const roots=g.nodes.flatMap((_,i)=>incoming[i].length?[]:[i]);
  const depth=g.nodes.map(()=>0),x=depth.slice(),family=depth.slice();
  let span=0,color=0;
  function visit(i:number,d:number,branch:number){
    depth[i]=d;
    family[i]=branch;
    const children=outgoing[i].map(k=>links[k][1]);
    if(!children.length)x[i]=span++;
    else{
      for(const j of children)visit(j,d+1,d?branch:++color);
      x[i]=(x[children[0]]+x[children.at(-1)!])/2;
    }
  }
  for(const root of roots)visit(root,0,0);
  return {roots,incoming,outgoing,links,depth,x,family,span};
}

const encoding:Record<ArtId,CompositionChoice['encoding']>={
  swiss:'route',shanshui:'current',botanic:'branch',abstract:'containment',rhythm:'links',weave:'incidence'
};
const reasons:Record<ArtId,string>={
  swiss:'沿箭头找下一步，在岔口按条件选路。虚线把返工送回原处。',
  shanshui:'顺着水路往下读，分流和汇流对应不同的处理路径。',
  botanic:'沿枝干从根找到直属下级，同层成员对齐。',
  abstract:'每个色框包住它的下级，沿着外框可以逐层查找归属。',
  rhythm:'一人一席，连线只表示实际联系。箭头标出去向，无箭头表示对等联系。',
  weave:'一行只记录一对联系。找出两端的标记，就能逐条核对谁和谁相连。'
};

export function planStructure(b:BlockSpec,o:CompositionOptions={}):CompositionPlan|undefined{
  const g=readStructure(b,o);
  if(!g)return;
  const {nodes,edges,kind}=g;
  const live=!!o.live,n=nodes.length;
  const broad=nodes.some(x=>textW(x.label,1)>6.4);
  const long=edges.some(x=>textW(x.label??'',1)>4.6);
  const shared=nodes.some(n=>n.group||n.kind==='main')?'原图还标有分组或重点节点。':
    !live&&!edges.length&&!g.layered?'没有给出连线，保留原来的节点。':undefined;
  const avoid:Partial<Record<ArtId,string>>={};
  let order:ArtId[];
  const why={...reasons};
  if(kind==='flow'){
    const {back,columns,links,rank,lanes,outside}=rankFlow(g);
    const lanesUsed=Math.max(...columns.map(c=>c.length));
    const multi=links.some(([a,b],k)=>links.findIndex(([x,y])=>a===x&&b===y)!==k);
    const jumping=links.some(([a,b],i)=>!back.has(i)&&rank[b]!==rank[a]+1);
    const crosses=links.some(([a,b],i)=>!back.has(i)&&links.some(([c,d],j)=>
      !back.has(j)&&rank[a]===rank[c]&&(lanes[a]-lanes[c])*(lanes[b]-lanes[d])<0));
    const isolated=lanesUsed>3&&!!edges.length;
    const crowded=edges.some((edge,i)=>textW(edge.label??'',1)>(back.has(i)?10:4.6))||
      multi||jumping||crosses||isolated||back.size>1||outside===undefined;
    if(crowded)avoid.swiss=avoid.shanshui='连线会穿过别的节点或互相遮挡，逐行保留每条路径。';
    if(columns.length>6||broad)avoid.swiss='横向线路放不下全部步骤和名称。';
    if((broad||columns.length>12)&&(lanesUsed>1||back.size>0))avoid.shanshui='名称或路径过长，单列阅读更清楚。';
    if(lanesUsed===1&&!back.size){
      why.swiss='站点依次相连，箭头标出下一步。站距不代表时长。';
      why.shanshui='顺流从上往下读，一处停靠对应一步。';
    }else if(!back.size)why.swiss='沿箭头找下一步，分岔处保留条件，汇合处共用一个站点。';
    if(back.size)why.shanshui='沿水路向下读，外侧的虚线标出返回哪一步。';
    why.weave='沿每行的箭头核对去向，经过同一步的路径使用相同的站点标记。';
    order=nodes.some(x=>x.note)||columns.length>5||broad?['shanshui','swiss','weave']:['swiss','shanshui','weave'];
  }else if(kind==='tree'){
    const t=treeOrder(g);
    if(g.layered||t.span>6||Math.max(...t.depth)>5||broad||edges.some(e=>e.label))
      avoid.botanic='用嵌套保留完整归属、分组或关系名称。';
    if(g.layered)why.abstract='每一层包住自己的成员，保留原来的层次顺序。';
    order=/归到|归属|属于|包含哪些|包含关系|收纳|分区/.test(o.question??'')?['abstract','botanic']:['botanic','abstract'];
  }else{
    const pairs=new Set(edges.map(e=>JSON.stringify([e.from,e.to].sort())));
    if(broad||long||n>7||n<3&&!live||edges.length>Math.min(n+1,7)||pairs.size<edges.length)
      avoid.rhythm='节点、关系文字或同一对之间的连线不适合挤在一个圆周上。';
    const directed=edges.some(e=>e.directed!==false),paired=edges.some(e=>e.directed===false);
    why.rhythm='等大的标记代表不同成员。'+(directed&&paired?'箭头标出去向，无箭头表示对等联系。':
      directed?'沿箭头读出谁指向谁。':'每条连线代表一对有直接联系的成员。');
    order=/逐条|核对|所有联系|全部关系|分别和谁|清单/.test(o.question??'')?['weave','rhythm']:['rhythm','weave'];
  }
  const candidates=order.map(style=>{
    const issue=shared||avoid[style];
    return {style,eligible:!issue,encoding:issue?'none' as const:encoding[style],reason:issue??why[style]};
  });
  const auto=candidates.find(c=>c.eligible);
  const requested=o.style??'auto';
  const chosen=requested==='auto'?auto:candidates.find(c=>c.style===requested&&c.eligible);
  const mode=requested==='original'?'original':!chosen?'fallback':live?'preview':requested==='auto'?'auto':'manual';
  const reason=chosen?.reason??shared??(requested==='original'?'保留原图和文字。':
    (avoid[requested as ArtId]??'这项风格无法表达当前关系。')+'已保留原图。');
  return {task:'structure',structure:kind,mode,candidates,selected:[],showShares:false,
    applied:chosen?.style??'original',recommended:auto?.style??'original',reason:(g.caution??'')+reason};
}
