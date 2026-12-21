import {displayGoal,type DisplayGoal} from './display-goal.js';
import { dependencyQuery, hasDirectedCycle, readStructure, structureLines, type Structure, type StructureKind } from './structure.js';
import { validateSpec } from './tool.js';
import type { BlockSpec, BoardSpec } from './types.js';

export type StructureTrace = {nodes:string[];edges:number[]};
export type StructureQueryPlan =
  | {action:'pass'}
  | {action:'clarify';reason:string}
  | {action:'inspect';kind:StructureKind;trace:StructureTrace;spec:BoardSpec;summary:string};
const pass={action:'pass'} as const;
const clarify=(reason:string):StructureQueryPlan=>({action:'clarify',reason});

type Query={mode:'out'|'in'|'near'|'path'|'pair'|'siblings'|'return';first:string;second?:string;label?:string;recursive?:boolean};
function parse({kind,nodes,edges,sharedParents}:Structure,s:string):Query|undefined{
  if(!s||s.length>135||/[\r\n，。；,;]./.test(s))return;
  const q=s.trim().replace(/^(?:请帮我|请|帮我)?(?:只看|查看|高亮|标出|找出)?/,'').replace(/[。！？.?!]$/,'').trim();
  const path=q.match(/^从(.+?)到(.+?)(?:怎么走|的路径|的路线|的最短路径|的最短路线|要经过哪几步|经过哪些步骤)$/);
  if(path)return {mode:'path',first:path[1],second:path[2]};
  if(kind==='tree'||sharedParents){
    const branch=q.match(/^(.+?)的?(?:全部|所有)(上级|下级|上层|子孙节点|祖先节点)(?:都有谁|有谁|有哪些|是谁|是什么)?$/);
    if(branch)return {mode:/上|祖先/.test(branch[2])?'in':'out',first:branch[1],recursive:true};
    const peers=q.match(/^谁(?:与|和|跟)(.+?)(?:同(?:属一|一|一个)?组|在同一组)$/)||
      q.match(/^(.+?)(?:与|和|跟)谁(?:同(?:属一|一|一个)?组|在同一组)$/);
    if(peers)return {mode:'siblings',first:peers[1]};
    const parent=q.match(/^(.+?)(?:的(?:直属)?(?:上级|父节点|上层)(?:是谁|是什么|是哪个组)?|(?:同时)?属于哪(?:个|一|些)(?:组|类|部门|分类)|有哪些上级|(?:归|由)哪(?:个|一)?组(?:管|负责)?)$/);
    const children=q.match(/^(.+?)(?:的(?:直属)?下级(?:有谁|有哪些|是谁)?|下设哪些(?:组|栏目|成员|部门)|包括哪些(?:成员|分类|类别)|有哪些(?:直属)?(?:下级|子节点)|的子节点有哪些)$/);
    if(parent||children)return {mode:parent?'in':'out',first:(parent??children)![1]};
  }
  if(kind==='flow'){
    // A condition is a fact on a particular edge. Check the complete
    // (step, condition) pair before claiming to know its destination.
    const back=q.match(/^(.+?)后(?:要|需要)?回(?:到)?哪(?:一)?步$/);
    if(back){
      const options=edges.filter(e=>e.directed!==false&&e.label===back[1]);
      if(options.length!==1)return;
      const edge=options[0],source=nodes.find(n=>n.id===edge.from)!,step=nodes.find(n=>n.id===edge.to)!;
      return {mode:'return',first:source.label,second:step.label,label:edge.label};
    }
    const branch=q.match(/^(.+?)后(?:去哪(?:一)?步|到哪(?:一)?步|去哪里|怎么办|下一步是什么)$/);
    if(branch){
      const terms=branch[1].replace(/[「」“”\s]/g,'');
      const options=edges.filter(e=>e.label&&(nodes.find(n=>n.id===e.from)!.label+e.label).replace(/\s/g,'')===terms);
      if(options.length===1){
        const e=options[0];
        return {mode:'out',first:nodes.find(n=>n.id===e.from)!.label,label:e.label};
      }
    }
    const after=q.match(/^(.+?)(?:的?下一步(?:是(?:什么|哪一步))?|的(?:去向|出路)|之后是(?:什么|哪一步))$/);
    const before=q.match(/^(.+?)(?:的?(?:前|上)一步(?:是(?:什么|哪一步))?|的来路|之前是(?:什么|哪一步))$/);
    if(after||before)return {mode:after?'out':'in',first:(after??before)![1]};
  }
  if(kind==='network'){
    const dependency=dependencyQuery(q);
    if(dependency)return dependency;
    const incoming=q.match(/^谁(?:向|给)(.+?)(投稿|交图|反馈|交稿|汇报|供稿|供货)$/);
    if(incoming)return {mode:'in',first:incoming[1],label:incoming[2]};
    const partners=q.match(/^谁(?:与|和|跟)(.+?)(合作|协作|配合|合著|搭档)$/)||
      q.match(/^(.+?)(?:与|和|跟)谁(合作|协作|配合|合著|搭档)$/);
    if(partners)return {mode:'near',first:partners[1],label:partners[2]};
    const pair=q.match(/^(.+?)(?:与|和|跟)(.+?)(?:之间)?(?:的关系|有什么(?:直接)?(?:关系|联系)|有直接联系吗)$/);
    const nearby=q.match(/^谁(?:与|和|跟)(.+?)(?:有直接联系|直接相连)$/)||
      q.match(/^(.+?)(?:和谁有直接联系|与谁有直接联系|的直接联系|的相邻节点|直接连着谁)$/);
    if(nearby)return {mode:'near',first:nearby[1]};
    if(pair)return {mode:'pair',first:pair[1],second:pair[2]};
  }
}

// An expanded branch is a set of *actual* edges, including joins and
// cycles. Group each endpoint by its shortest distance only for the text.
function traceBranch(g:Structure,start:string,query:Query){
  const reverse=query.mode==='in';
  const depth=new Map([[start,0]]);
  const levels:string[][]=[],links:number[]=[];
  const queue=[start];
  for(const id of queue){
    const d=depth.get(id)!;
    g.edges.forEach((edge,k)=>{
      if(edge.directed===false||query.label&&edge.label!==query.label)return;
      if((reverse?edge.to:edge.from)!==id)return;
      links.push(k);
      const next=reverse?edge.from:edge.to;
      if(depth.has(next))return;
      depth.set(next,d+1);
      queue.push(next);
      (levels[d]??=[]).push(g.nodes.find(n=>n.id===next)!.label);
    });
  }
  const cycle=hasDirectedCycle(g.nodes,links.map(k=>g.edges[k]));
  return {levels,links,cycle};
}

/** Answer only closed-world, unambiguous graph queries. Paths follow the
 * arrows, except for explicitly symmetric links. No weight or probability
 * can be inferred. The result always carries the complete original graph. */
export function planStructureQuery(block:BlockSpec,request:string,options:{question?:string}={}):StructureQueryPlan{
  const g=readStructure(block,options);
  if(!g||validateSpec({blocks:[block]},{strict:true}).length)return pass;
  const query=parse(g,request);
  if(!query)return pass;
  const {kind,edges,nodes}=g;
  const find=(name:string)=>nodes.filter(n=>n.label.trim()===name.trim().replace(/^[「“]|[」”]$/g,'').trim());
  const a=find(query.first),b=query.second?find(query.second):[];
  if(!a.length||query.second&&!b.length)return pass;
  if(a.length!==1||b.length>1)return clarify('名称重复，请在图中点选具体节点。');
  const start=a[0].id,end=b[0]?.id;
  if(start===end)return clarify('请指定两个不同的节点。');
  if(query.mode==='siblings'&&edges.filter(e=>e.to===start).length>1)
    return clarify('这项同时属于多个组，请指定想查看的组，再问它有哪些下级。');
  const seen=new Set<string>([start]);
  const links:number[]=[];
  const branch=query.recursive?traceBranch(g,start,query):undefined;
  if(branch)links.push(...branch.links);
  else if(query.mode==='return'){
    const go=edges.findIndex(e=>e.from===start&&e.to===end&&e.directed!==false&&e.label===query.label);
    const back=edges.flatMap((e,i)=>e.from===end&&e.to===start&&e.directed!==false?[i]:[]);
    if(go<0||back.length!==1)return pass;
    links.push(go,back[0]);
  }else if(query.mode==='path'){
    const queue=[start],via=new Map<string,{at:string;k:number}>();
    for(const id of queue){
      if(id===end)break;
      edges.forEach((e,k)=>{
        const to=e.from===id?e.to:e.directed===false&&e.to===id?e.from:undefined;
        if(to&&!via.has(to)&&to!==start){queue.push(to);via.set(to,{at:id,k})}
      });
    }
    let pos=end;
    while(via.has(pos)){
      const step=via.get(pos)!;
      links.unshift(step.k);
      pos=step.at;
    }
  }else if(query.mode==='siblings'){
    const parent=edges.find(e=>e.to===start)?.from;
    if(parent)edges.forEach((e,k)=>{if(e.from===parent)links.push(k)});
  }else{
    edges.forEach((e,k)=>{
      if(query.label&&(query.label!==e.label||query.mode!=='near'&&e.directed===false))return;
      const from=e.from===start,to=e.to===start;
      if(query.mode==='out'?from:query.mode==='in'?to:query.mode==='near'?from||to:
        (from&&e.to===end||to&&e.from===end))links.push(k);
    });
  }
  for(const i of links){seen.add(edges[i].from);seen.add(edges[i].to)}
  if(end)seen.add(end);
  const lines=structureLines(g);
  const first='「'+a[0].label+'」';
  // A graph may use a synonym for the action or omit labels entirely. A
  // literal miss is insufficient evidence for a negative answer.
  if(query.label&&!links.length)return pass;
  const purpose=query.mode==='path'?'按图中方向，经过连线最少的一条路径是':
    query.mode==='near'?'与'+first+'直接相连的有':query.mode==='pair'?'图中这两者之间的联系是':
      kind==='tree'||g.sharedParents?(query.mode==='in'?first+'的直属上级是':first+'的直属成员有'):
      first+(query.mode==='in'?'可以从以下步骤到达':'之后有以下去向');
  let summary:string;
  if(branch?.levels.length){
    const verb=query.label;
    const heading=verb?(query.mode==='in'?'直接或间接'+verb+first+'的有':first+'直接或间接'+verb+'的有'):
      first+'的各级'+(query.mode==='in'?'上级':'下级');
    const rows=branch.levels.map((items,i)=>{
      const where=verb?(i?'经 '+(i+1)+' 条连线':'直接'+verb):'第 '+(i+1)+' 层';
      return '- '+where+' · '+items.join('、');
    });
    summary=heading+'\n\n'+rows.join('\n');
    if(branch.cycle)summary+='\n\n图中有循环，按最短路径列出每项一次。';
  }else if(query.mode==='return'){
    summary='「'+query.label+'」后先到「'+b[0].label+'」，再回到'+first+'。';
  }else if(query.label){
    const names=links.map(k=>nodes.find(n=>n.id===(edges[k].from===start?edges[k].to:edges[k].from))!.label);
    const other=[...new Set(names)].map(name=>'「'+name+'」').join('、');
    if(kind==='flow')summary=first+'这一步如果是「'+query.label+'」，接下来就是'+other+'。';
    else if(query.mode==='near')summary=first+'与'+other+query.label+'。';
    else if(query.mode==='out')summary=first+'直接'+query.label+other+'。';
    else if(/^(依赖|调用|引用)$/.test(query.label))summary=other+'直接'+query.label+first+'。';
    else summary=other+'向'+first+query.label+'。';
  }else if(query.mode==='siblings'){
    const parent=nodes.find(n=>n.id===edges[links[0]]?.from);
    const peers=links.map(k=>nodes.find(n=>n.id===edges[k].to)!).filter(n=>n.id!==start);
    summary=parent&&peers.length?first+'和'+peers.map(n=>'「'+n.label+'」').join('、')+'同属「'+parent.label+'」。':
      '图中没有标出与'+first+'同组的其他成员。';
  }else if(!links.length)summary=query.mode==='path'?'按当前图中的方向，找不到连接这两个节点的路径。':'当前图里没有标出这项直接联系。';
  else if((kind==='tree'||g.sharedParents)&&!query.label&&['in','out'].includes(query.mode)){
    const members=links.map(k=>nodes.find(n=>n.id===(query.mode==='in'?edges[k].from:edges[k].to))!.label);
    summary=purpose+members.join('、')+'。';
  }else summary=purpose+'\n\n'+links.map(k=>'- '+lines[k]).join('\n');
  // Very large annotated graphs are still inspectable interactively. Do not
  // truncate a list of neighbors or turn arbitrary text into Markdown links.
  if(summary.length>800||/[*\x60\[\]<>]/.test(summary))return pass;
  const source=structuredClone(block);
  if(source.type==='diagram'&&!source.structure)source.structure=kind;
  return {action:'inspect',kind,trace:{nodes:[...seen],edges:links},summary,spec:{blocks:[source,{type:'text',text:summary}]}};
}

/** Resolve a focused question against the actual edge order. Never reuse
 * indices from the prompt on a differently ordered provider graph. */
export function structureGoal(kind:StructureKind,block:BlockSpec,question:string):{goal:DisplayGoal;trace?:StructureTrace}{
  const goal=displayGoal(kind);
  const clauses=question.split(/[。；;！!\n]/u).map(s=>s.trim()).filter(Boolean);
  const questions=clauses.filter(s=>/[?？]$/u.test(s));
  if(questions.length>1)return {goal};
  const ask=questions[0]??clauses.at(-1);
  if(!ask||ask.length>135||/[→↔]|->/.test(ask))return {goal};
  const result=planStructureQuery(block,ask,{question});
  if(result.action!=='inspect')return {goal};
  const evidence=/路径|怎么走/.test(ask)?'只沿允许的方向查找，按经过的连线数选择最短路径。':
    /全部|所有|间接/.test(ask)?'沿原文记录的方向逐层查找，每个节点只记录一次。':
    kind==='flow'?'只标出符合提问条件和方向的步骤及连接。':
    kind==='tree'?'按直接归属核对成员及上级，保留多重归属。':
    '按提问中的对象、方向和关系名称核对连线。';
  return {goal:{...goal,question:ask.replace(/[?？]$/u,'')+'？',evidence},trace:result.trace};
}
