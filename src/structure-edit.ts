import { readStructure, diagramProblem, type StructureKind, type StructureEdge } from './structure.js';
import { validateSpec } from './tool.js';
import type { BlockSpec, BoardSpec } from './types.js';

/** An editor uses stable ids. Typed requests must resolve the visible name
 * to exactly one id before they can reach the same operations. */
export type StructureEdit =
  | {op:'rename';id:string;label:string}
  | {op:'insert';from:string;to?:string;label:string}
  | {op:'move'|'share';id:string;parent:string}
  | {op:'child';parent:string;label:string}
  | {op:'attach';anchor:string;label:string;relation:string;direction:'in'|'out'|'both'}
  | {op:'connect';from:string;to:string;label:string;directed:boolean}
  | {op:'unlink';from:string;to:string;label?:string;directed?:boolean};
export type StructureEditPlan =
  | {action:'pass'}
  | {action:'clarify';reason:string}
  | {action:'apply';spec:BoardSpec;kind:StructureKind;summary:string;edit:StructureEdit};
const pass={action:'pass'} as const;
const clarify=(reason:string):StructureEditPlan=>({action:'clarify',reason});
const trim=(s:string)=>s.trim().replace(/^[「“【]|[」”】]$/g,'').trim();
const simple=(s:string)=>!!s && !/[，。！、；：,;:()（）\n\r?!？]/.test(s)&&
  !/并且|然后|且把|改为|接着|再加|再把|顺便|同时|并(?:把|将|给|说明|标|解释)|能否|是否|要不要|请|怎么|如果|为什么|如何/.test(s);

function command(input:string,kind:StructureKind,resolve:(name:string)=>string,sharedParents=false):StructureEdit|undefined{
  if(input.length>120||/[\r\n]/.test(input))return;
  const q=input.trim().replace(/^(?:请)?(?:帮我)?/,'').replace(/[。.!！]$/,'');
  if(!q||/[?？]/.test(q))return;
  const rename=q.match(/^(?:把|将)?(.+?)(?:重命名为|改名为|更名为)(.+)$/);
  if(rename&&simple(rename[2]))return {op:'rename',id:resolve(rename[1]),label:trim(rename[2])};
  if(kind==='flow'){
    const branch=q.match(/^在(.+?)(?:新增|增加|添加)(?:一条)?分支[：:]?(.+?)(?:到|→)(.+)$/);
    if(branch&&simple(branch[2])&&simple(branch[3]))
      return {op:'attach',anchor:resolve(branch[1]),label:trim(branch[3]),relation:trim(branch[2]),direction:'out'};
    const between=q.match(/^在(.+?)(?:与|和|到|→)(.+?)之间(?:加入|加上|插入|增加|新增|加)(?:一步)?(.+)$/);
    const after=q.match(/^在(.+?)之?后(?:面)?(?:加入|加上|插入|增加|新增|加)(?:一步)?(.+)$/);
    if(between&&simple(between[3]))return {op:'insert',from:resolve(between[1]),to:resolve(between[2]),label:trim(between[3])};
    if(after&&simple(after[2]))return {op:'insert',from:resolve(after[1]),label:trim(after[2])};
  }
  if(kind==='tree'||sharedParents){
    const share=q.match(/^(?:把|让|将)?(.+?)也(?:属于|归属(?:于)?|归入|归到|归)(.+?)$/);
    if(share&&simple(share[1])&&simple(share[2]))return {op:'share',id:resolve(share[1]),parent:resolve(share[2])};
  }
  if(kind==='tree'){
    const move=q.match(/^(?:把|将)(.+?)(?:调整到|移到|移至|挪到|归到|放到|转到|划到|归入|放在)(.+?)(?:的?下(?:面|方|级)?|名下)?$/);
    const add=q.match(/^在(.+?)下(?:面|方)?(?:加入|加上|添加|增加|新增|新建|加)(?:一个)?(.+)$/);
    if(move&&simple(move[2]))return {op:'move',id:resolve(move[1]),parent:resolve(move[2])};
    if(add&&simple(add[2]))return {op:'child',parent:resolve(add[1]),label:trim(add[2])};
  }
  if(kind==='network'){
    const remove=q.match(/^(?:取消|移除)(.+?)在(.+?)的归属$/);
    if(sharedParents&&remove&&simple(remove[1])&&simple(remove[2]))
      return {op:'unlink',from:resolve(remove[2]),to:resolve(remove[1]),directed:true};
    const member=q.match(/^(?:新增|添加)(?:一个)?(?:成员|角色|节点)\s*(.+?)[，,]\s*(向|与|和)(.+?)(合作|协作|投稿|交稿|供稿|交图|汇报|反馈|供货)$/);
    if(member&&simple(member[1])&&simple(member[3])){
      const symmetric=/^(合作|协作)$/.test(member[4]);
      if((member[2]==='向')===symmetric)return;
      return {op:'attach',anchor:resolve(member[3]),label:trim(member[1]),relation:member[4],direction:symmetric?'both':'in'};
    }
  }
  if(kind==='network'||kind==='flow'){
    const tie=q.match(/^(新增|添加|加上|移除|删除|取消)(?:连线|关系)?\s*(.+?)\s*(→|->|↔|—)\s*([^:：]+?)(?:[：:](.+))?$/);
    const both=q.match(/^(?:让|新增|添加|取消|移除|删除)(.+?)(?:与|和)(.+?)(?:的)?(合作|协作|搭档|交流|合著|联系)(?:关系)?$/);
    if(tie&&(!tie[5]||simple(tie[5]))){
      const from=resolve(tie[2]),to=resolve(tie[4]),label=tie[5]?trim(tie[5]):undefined;
      const directed=tie[3]==='→'||tie[3]==='->';
      if(/^(移除|删除|取消)/.test(q))return {op:'unlink',from,to,label,directed};
      return {op:'connect',from,to,label:label??'',directed};
    }
    if(kind==='network'&&both){
      const from=resolve(both[1]),to=resolve(both[2]),label=both[3];
      return /^(取消|移除|删除)/.test(q)?{op:'unlink',from,to,label,directed:false}:{op:'connect',from,to,label,directed:false};
    }
  }
}

/** Only create a new turn when all requested changes have one meaning.
 * Unrelated questions still go to the host. Calling this never mutates input. */
export function planStructureEdit(source:BlockSpec,request:string|StructureEdit,options:{question?:string}={}):StructureEditPlan{
  const g=readStructure(source,options);
  if(!g||validateSpec({blocks:[source]},{strict:true}).length)return pass;
  const {kind,nodes,edges}=g;
  let problem='';
  function resolve(name:string){
    const matches=nodes.filter(n=>n.label.trim()===trim(name));
    if(matches.length!==1)problem=matches.length?'有重名节点，请在图下选定要修改的那一项。':
      '图中没有找到「'+trim(name)+'」，请核对名称。';
    return matches[0]?.id??'';
  }
  const edit=typeof request==='string'?command(request,kind,resolve,g.sharedParents):structuredClone(request);
  if(!edit)return pass;
  if(problem)return clarify(problem);
  const byId=new Map(nodes.map(n=>[n.id,n]));
  const name=(id:string)=>byId.get(id)!.label;
  if(['id','parent','from','to','anchor'].some(key=>{
    const id=(edit as Record<string,unknown>)[key];
    return id!==undefined&&!byId.has(String(id));
  }))return clarify('目标已变化，请重新选择图中的节点。');
  const label='label' in edit&&typeof edit.label==='string'?edit.label.trim():'';
  if(label.length>40||/[\r\n]/.test(label))return clarify('请用 40 字以内的单行名称。');
  const naming=['child','rename','insert','attach'].includes(edit.op);
  if(naming&&(!label||nodes.some(n=>n.label.trim()===label)))
    return clarify('新名称为空或已经存在，请给新节点取一个能区分的名字。');

  const original=structuredClone(source);
  const sequence=source.type==='steps'||source.type==='roadmap';
  const membership=g.sharedParents&&['rename','unlink','share'].includes(edit.op);
  const block:BlockSpec=source.type==='diagram'?{...original,structure:membership?'tree':kind,nodes,edges}:original;
  const idAt=(id:string)=>nodes.findIndex(n=>n.id===id);
  // Layer groups are intentionally independent. Moving a member never
  // fabricates a parent for the layers, nor drops a group's own note.
  const layers=new Map<string,{group:number;item?:number}>();
  if(g.layered){
    let i=0;
    for(const [group,l] of original.layers.entries()){
      layers.set(nodes[i++].id,{group});
      for(const [item] of (l.items??[]).entries())layers.set(nodes[i++].id,{group,item});
    }
  }
  function create(){
    let next=1;
    while(byId.has('added'+next))next++;
    const id='added'+next;
    nodes.push({id,label});
    return id;
  }
  let summary='';
  switch(edit.op){
    case 'rename':{
      const i=idAt(edit.id);
      if(i<0)return clarify('请选择要改名的节点。');
      summary='把「'+name(edit.id)+'」改名为「'+label+'」';
      if(sequence)block.items[i].title=label;
      else if(g.layered){
        const {group,item}=layers.get(edit.id)!;
        if(item===undefined)block.layers[group].name=label;
        else block.layers[group].items[item]=label;
      }else nodes[i].label=label;
      break;
    }
    case 'insert':{
      const {from,to}=edit;
      if(kind!=='flow'||!byId.has(from))return clarify('请指定流程中的上一步。');
      const choices=edges.filter(e=>e.from===from&&(!to||e.to===to));
      if(choices.length>1)return clarify('这里有多条出路，请指明要插在哪两步之间。');
      if(to&&!choices.length)return clarify('这两步没有直接相连，请检查先后顺序。');
      const target=choices[0];
      summary='在「'+name(from)+'」'+(target?'和「'+name(target.to)+'」之间':'之后')+'加入「'+label+'」';
      if(sequence)block.items.splice(idAt(from)+1,0,{title:label});
      else{
        const id=create();
        if(target){
          // A condition belongs at the branch. The second leg is unconditional.
          edges.splice(edges.indexOf(target),1,{...target,to:id},{from:id,to:target.to});
        }else edges.push({from,to:id});
      }
      break;
    }
    case 'share':{
      const {parent,id}=edit;
      if((kind!=='tree'&&!g.sharedParents)||g.layered||!byId.has(parent)||!byId.has(id)||!edges.some(e=>e.to===id))
        return clarify('请给已有上级的成员指定另一个上级。');
      if(edges.some(e=>e.to===id&&e.from===parent))return clarify('该成员已属于这个上级。');
      edges.push({from:parent,to:id});
      if(!readStructure(block)?.sharedParents)return clarify('这样会形成循环，不能把自己或下级设为上级。');
      summary='保留原有归属，让「'+name(id)+'」也属于「'+name(parent)+'」';
      break;
    }
    case 'child':
    case 'move':{
      const parent=edit.parent;
      if(kind!=='tree'||!byId.has(parent))return clarify('只能在层级图里调整归属。');
      if(edit.op==='child'){
        if(g.layered){
          const p=layers.get(parent)!;
          if(p.item!==undefined)return clarify('分层图只能往已有的层里添加成员。');
          (block.layers[p.group].items??=[]).push(label);
        }else edges.push({from:parent,to:create()});
        summary='在「'+name(parent)+'」下新增「'+label+'」';
      }else{
        const {id}=edit;
        const edge=edges.find(e=>e.to===id);
        if(!edge)return clarify('根节点没有上级，不能把它移到其他成员下面。');
        if(edge.from===parent)return clarify('这项已经在选定的上级下面。');
        if(g.layered){
          const p=layers.get(parent)!,item=layers.get(id)!;
          if(p.item!==undefined||item.item===undefined)return clarify('分层图只能把成员移到另一层。');
          const prev=block.layers[item.group];
          prev.items.splice(item.item,1);
          (block.layers[p.group].items??=[]).push(name(id));
        }else{
          edge.from=parent;
          if(readStructure(block)?.kind!=='tree')return clarify('这样会形成循环，不能把一个节点移到自己或它的下级之下。');
        }
        summary='把「'+name(id)+'」移到「'+name(parent)+'」下面';
      }
      break;
    }
    case 'attach':{
      const {anchor,direction}=edit;
      const relation=typeof edit.relation==='string'?edit.relation.trim():'';
      if(sequence||kind==='tree'||!byId.has(anchor))return clarify('请在流程或关系图中选择已有节点。');
      if(kind==='flow'?direction!=='out':!['in','out','both'].includes(direction))return clarify('请核对要连接的方向。');
      if(!relation||relation.length>30||/[\n\r]/.test(relation))return clarify('请用 30 字以内说明分支条件或关系。');
      const id=create(),reverse=direction==='in';
      edges.push({from:reverse?id:anchor,to:reverse?anchor:id,label:relation,...(direction==='both'?{directed:false}:{})});
      summary='新增'+(reverse?label:name(anchor))+(direction==='both'?' ↔ ':' → ')+(reverse?name(anchor):label)+'（'+relation+'）';
      break;
    }
    case 'connect':
    case 'unlink':{
      const {from,to,directed}=edit;
      if(kind==='tree'||sequence||!byId.has(from)||!byId.has(to)||from===to)
        return clarify('请在流程图或关系图中选择两个不同的节点。');
      if(label.length>30)return clarify('关系名称最多 30 个字。');
      if(kind==='flow'&&directed===false)return clarify('请标出流程的方向。');
      const links=edges.filter(e=>(e.from===from&&e.to===to||e.directed===false&&e.to===from&&e.from===to)&&
        (directed===undefined||directed===(e.directed!==false))&&(!label||e.label===label));
      if(edit.op==='unlink'){
        if(links.length!==1)return clarify('找不到唯一的联系，请核对方向和关系名称。');
        edges.splice(edges.indexOf(links[0]),1);
      }else{
        if(typeof directed!=='boolean')return clarify('请选择单向或对等联系。');
        const edge:StructureEdge={from,to,...(directed?{}:{directed:false}),...(label?{label}:{})};
        edges.push(edge);
      }
      const relation=edit.op==='unlink'?links[0]:edges.at(-1)!;
      summary=(edit.op==='unlink'?'移除':'新增')+name(from)+(relation.directed===false?' ↔ ':' → ')+name(to)+
        (relation.label?'（'+relation.label+'）':'');
      break;
    }
    default:return pass;
  }
  const error=diagramProblem(block);
  if(error)return clarify(error);
  const spec={blocks:[block]};
  const checked=readStructure(block);
  if(validateSpec(spec,{strict:true}).length||!checked)
    return clarify('这次修改会超出当前图的容量，请简化名称或先拆分。');
  return {action:'apply',kind:checked.kind,spec,summary,edit};
}
