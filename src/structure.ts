import type { BlockSpec } from './types.js';

export type StructureKind = 'flow' | 'tree' | 'network';
export type Link = { from:string; label?:string; directed?:boolean };
export type StructureNode = { id:string; label:string; note?:string; kind?:string; group?:string };
export type StructureEdge = Link & { to:string };
export type Diagram = {
  type:'diagram'; id?:string; title?:string; direction?:'down'|'right'; structure?:StructureKind;
  nodes:(StructureNode & { via?:Link[] })[]; edges?:StructureEdge[];
};
export type Structure = {
  kind:StructureKind;
  nodes:StructureNode[];
  edges:StructureEdge[];
  /** Only present when a request for a tree would hide a fact. */
  caution?:string;
  /** Acyclic membership facts with more than one parent for a member. */
  sharedParents?:boolean;
  /** Groups declared by layers have no implied arrows between them. */
  layered?:boolean;
};

export const structureKinds = ['flow','tree','network'] as const;
export const structureTypes = new Set(['diagram','steps','roadmap','layers']);
const filled=(v:unknown):v is string=>typeof v==='string' && !!v.trim();
const list=(a:unknown)=>Array.isArray(a)?a:[];

/** via lets one complete node carry all known incoming edges in the same chunk.
 * Explicit edges also work, including references back to an earlier node. */
export function diagramEdges(nodes:Diagram['nodes'],edges?:StructureEdge[]):StructureEdge[]{
  return [...nodes.flatMap(n=>list(n?.via).map(x=>({...x,to:n.id}))),...list(edges)];
}

// The same question can follow a set of facts in the first message or
// arrive as a follow-up. Do not turn its interrogative into an extra node.
export function dependencyQuery(q:string){
  const upstream=q.match(/^(?:谁|哪些(?:服务|组件|模块|节点|资料))(直接(?:(?:或|和|以及|、)间接)?)?(依赖|调用|引用)(.+)$/);
  const downstream=q.match(/^(.+?)(直接(?:(?:或|和|以及|、)间接)?)?(依赖|调用|引用)(?:谁|什么|哪些(?:服务|组件|模块|节点|资料)?)$/);
  if(upstream)return {mode:'in' as const,first:upstream[3],label:upstream[2],recursive:upstream[1]?.endsWith('间接')};
  if(downstream)return {mode:'out' as const,first:downstream[1],label:downstream[3],recursive:downstream[2]?.endsWith('间接')};
}

export function edgeKey(e:StructureEdge){
  const pair=[e.from,e.to];
  if(e.directed===false)pair.sort();
  return JSON.stringify([pair,e.directed!==false,e.label??'']);
}

/** Final integrity checks. Never let layout deduplication erase a fact. */
export function diagramProblem(b:BlockSpec){
  if(b.type!=='diagram')return;
  const nodes=list(b.nodes);
  const ids=new Set(nodes.map(n=>n?.id));
  if(nodes.some(n=>!filled(n?.id)||!filled(n?.label)||n.id.trim()!==n.id)||ids.size!==nodes.length)
    return '每个节点都需要名称和唯一的 ID，ID 两端不能有空格。';
  const edges=diagramEdges(nodes,b.edges);
  if(edges.length>24)return '连线总数超过 24 条，请拆成两张图。';
  const seen=new Set<string>();
  for(const edge of edges){
    if(!edge || !ids.has(edge.from)||!ids.has(edge.to))return '有连线找不到对应的节点，请检查起点和终点。';
    if(edge.from===edge.to)return '请把回到自身的动作拆成明确的两步。';
    const key=edgeKey(edge);
    if(seen.has(key))return '同一条连线重复出现，请核对两端和关系名称。';
    seen.add(key);
  }
}

/** A fork cannot by itself tell us if the children are alternatives or departments. */
export function structureIntent(q:string):StructureKind|undefined{
  // In “协作流程图” and “层级关系图” the explicit task matters more
  // than a participant word such as 协作 or a generic suffix like 关系图.
  if(/流程|工序图|先后顺序|工作流|过程画清楚|\b(?:workflow|flowchart)\b/i.test(q))return 'flow';
  if(/层级关系|从属关系|上下级关系|隶属关系|组织架构|树[形状]?图|目录树|分类树|分类层次/.test(q))return 'tree';
  if(/关系网|协作|协同|合作关系|人物关系|关系图|谁和谁|谁与谁|依赖关系|依赖图|互相|相互|社交网络|食物网|(?:^|\s)关系[：:]|\b(?:network|relationships?|dependencies)\b/i.test(q))return 'network';
  if(/组织架构|组织结构|层级|树[状形]?图|树形|家谱|谱系|从属|隶属|上下级|归属|目录树|下设|同时属于|\b(?:hierarchy|hierarchical|org chart|tree)\b/i.test(q))return 'tree';
  if(/步骤|流程|操作顺序|流转|先后顺序|分支|数据流|(?:^|\s)顺序[：:]|\b(?:steps|flow|workflow|flowchart)\b/i.test(q))return 'flow';
  // A task can also be explicit in the grammar of the facts alone.
  // Leave quantities, dated events and numeric comparisons to their readers.
  if(!/[\d%％]|日期|时间线|占比|构成比|增长率|份额|走势|趋势/.test(q)){
    if(/^\s*(?:首先|先)[^。；，,]{1,40}[，,；;]\s*(?:再|然后|随后|最后|接着|接下来)/.test(q))return 'flow';
    if(/(?:包含|包括|分为|下辖|下面有)[^。；，,?？]{1,40}、/.test(q))return 'tree';
    if(/向[^。；，,?？]{1,40}(?:投稿|交稿|反馈|交图|汇报|供稿|供货)(?=[。；，,;\n]|$)/.test(q))return 'network';
  }
}

export function hasDirectedCycle(nodes:StructureNode[],edges:StructureEdge[]){
  const seen=new Set<string>(),path=new Set<string>();
  function circular(id:string):boolean{
    if(path.has(id))return true;
    if(seen.has(id))return false;
    seen.add(id);path.add(id);
    for(const e of edges)if(e.directed!==false&&e.from===id&&circular(e.to))return true;
    path.delete(id);
    return false;
  }
  return nodes.some(n=>circular(n.id));
}

function treeIssue(nodes:StructureNode[],edges:StructureEdge[],live:boolean){
  if(hasDirectedCycle(nodes,edges))return {caution:'连接形成闭环，无法确定单一上级。'};
  const parent=new Map<string,string>();
  for(const e of edges){
    if(parent.has(e.to)){
      if(parent.get(e.to)!==e.from)return {caution:'存在多重归属，箭头从上级指向成员。',sharedParents:true};
      return {caution:'同一对节点有多种联系，保留每条连线。'};
    }
    parent.set(e.to,e.from);
  }
  if(!live&&parent.size!==nodes.length-1)return {caution:'没有共同的根，保留各自的连接。'};
}

/** Project one materialized block without changing its snapshot or inventing a
 * relationship. Explicit structure wins over a prompt. Topology can veto it. */
export function readStructure(b:BlockSpec,options:{question?:string;live?:boolean}={}):Structure|undefined{
  const live=!!options.live;
  if(!structureTypes.has(b?.type??''))return;
  const nodes:StructureNode[]=[],edges:StructureEdge[]=[];
  if(b.type==='steps'||b.type==='roadmap'){
    const items=list(b.items);
    if(items.length>8||items.some(x=>!filled(x?.title)||x.when||x.date))return;
    for(const item of items){
      const id='step'+nodes.length;
      if(nodes.length)edges.push({from:nodes.at(-1)!.id,to:id});
      nodes.push({id,label:item.title,...(item.detail?{note:item.detail}:{})});
    }
    if(nodes.length<(live?1:2))return;
    return {kind:'flow',nodes,edges};
  }
  if(b.type==='layers'){
    if(list(b.layers).length>6)return;
    for(const layer of list(b.layers)){
      if(!filled(layer?.name)||list(layer.items).length>8)return;
      const root='group'+nodes.length;
      nodes.push({id:root,label:layer.name,...(layer.note?{note:layer.note}:{})});
      for(const label of list(layer.items)){
        if(!filled(label))return;
        const id='item'+nodes.length;
        nodes.push({id,label});
        edges.push({from:root,to:id});
      }
    }
    if(nodes.length<(live?1:2))return;
    return {kind:'tree',layered:true,nodes,edges};
  }
  const raw=list(b.nodes);
  if(raw.length>16 || !live && (raw.length<2 || diagramProblem(b)))return;
  const ids=new Set<string>();
  for(const node of raw){
    if(!filled(node?.id)||!filled(node.label)||ids.has(node.id))break;
    ids.add(node.id);
    const {via,...rest}=node;
    nodes.push(rest);
  }
  if(!nodes.length)return;
  for(const edge of diagramEdges(raw,b.edges)){
    if(edges.length>=24)break;
    if(edge && edge.from!==edge.to && ids.has(edge.from)&&ids.has(edge.to))edges.push({...edge});
  }
  const requested:StructureKind=structureKinds.includes(b.structure)?b.structure:
    structureIntent(options.question??'')??'flow';
  const issue=requested!=='network'&&edges.some(e=>e.directed===false)?
    {caution:'存在没有方向的联系，不能标成先后或上下级。'}:requested==='tree'?treeIssue(nodes,edges,live):undefined;
  return {kind:issue?'network':requested,nodes,edges,...issue};
}

/** Text equivalent for screen readers, copying, and explicitly text-only replies. */
export function structureLines(g:Structure){
  const byId=new Map(g.nodes.map(n=>[n.id,n.label]));
  return g.edges.map(e=>byId.get(e.from)+(e.label?' · '+e.label:'')+
    (e.directed===false?' — ':g.kind==='tree'?' › ':' → ')+byId.get(e.to));
}
