import { dependencyQuery, diagramProblem, edgeKey, hasDirectedCycle, readStructure, structureIntent,
  type StructureEdge, type StructureKind, type Diagram } from './structure.js';

export type StructureFacts = {kind:StructureKind; block:Diagram; reason:string};
const clean=(t:string)=>t.replace(/^[\s「“【]+|[\s」”】]+$/g,'');
const valid=(s:string,max=40)=>!!s&&s.length<=max&&
  !/[<>|→←↔\n。；;，,、:：？！?!\/=\[\]（）()]/.test(s)&&
  !/如果|否则|可能|也许|或许|是否|还是|不确定|尚未|暂无|没有|^(?:谁|哪些|哪个|什么|为何|怎样|如何|告诉我|为了|避免|假如|除非|假若|设想|假定|假使|计划让|准备让|我想|能否|建议|考虑|想让|假想)|(?:也许|未必|不能|并非|并没有|不用|不必|并不|应该|想要|需要)$|不(?:属于|包含|依赖|再|会|一定)|未(?:定|知|确认)|(?:并不|不|未|没|无|可能会)$|假设|比如|例如|请|帮我|画出|列出|整理成|^从|^再|^然后|^接着|^(?:and|or|if|then|maybe)\b/i.test(s)&&
  !/^[-+.\d%\s]+$/.test(s);
const arrow=/→|->|—>|=>/;
const heading=/^(?:请|帮我|请帮我)?(?:用一张|用|画一张|画一个|画出|画成|绘制|整理成|画)?[^，,。；;：:\n→↔<>]{0,16}(?:流程图?|先后顺序|流转|步骤|顺序|树[形状]?图|层级(?:结构|关系)?|组织(?:结构|架构)图?|关系(?:网|图)?|协作图|结构图|目录树|flowchart|workflow|network|hierarchy|tree)\s*[：:]\s*/i;
const hierarchy=/^(.+?)(?:下设|包括|包含|分为|下辖|下面有|下有)(.+)$/;
const partner=/^(.+?)(?:与|和|跟)(.+?)(合作|协作|搭档|合著|配合|交流|共同策划|共同创作|是同事|是朋友|互为好友|平级)$/;
const direct=/^(.+?)(依赖|负责|管理|指导|支持|汇报给|引用|关注|调用|隶属于|属于|受制于|服务于)(.+)$/;
const transfer=/^(.+?)向(.+?)(投稿|汇报|供稿|交稿|交图|反馈|提交|供货|传递|提供.+)$/;
function membersOf(t:string){
  // Only the last list item can introduce a final conjunction.
  // Keep quoted names and words such as 和平, 共和 and 参与 intact.
  const parts=t.split('、');
  const tail=parts.at(-1)!;
  if(!/[「」“”【】]/.test(tail)){
    const join=/(?<![共调])和(?![平谐睦解弦声])|(?<!参)与/;
    const index=tail.search(join);
    if(index>0&&index<tail.length-1){
      const next=tail.slice(index+1);
      if(join.test(next))return ['','']; // no silent merging of ambiguous names
      parts.splice(-1,1,tail.slice(0,index),next);
    }
  }
  return parts;
}
const skipQ=/^(?:请|帮我|能否|可以|用|画|绘|谁|哪|如何|怎么|怎样|如果|遇到|从.+?到|看|展示|标出|给我)/;

/** Parse an explicit little language, not a bag of nouns. Every clause in the
 * evidence must be understood. Natural explanations remain the model's job. */
export function readStructureFacts(raw:string,goal?:StructureKind,fromAnswer=false):StructureFacts|undefined{
  if(!raw||raw.length>12000||/~~~|\x60\x60\x60|https?:\/\/|无法(?:确认|判断)|不确定/.test(raw))return;
  const text=raw.trim().replace(heading,'');
  const indented=/\n[ \t　]+[^\s]/.test(text);
  const hint=goal??structureIntent(raw);
  const kind:StructureKind|undefined=hint??(/下设|下辖|隶属于/.test(text)?'tree':
    /↔|(?:与|和).{1,16}(?:合作|协作)|依赖/.test(text)?'network':arrow.test(text)?'flow':undefined);
  if(!kind)return;
  const nodes:Diagram['nodes']=[],edges:StructureEdge[]=[];
  const names=new Map<string,string>();
  const node=(s:string)=>{
    const label=clean(s);
    if(!names.has(label)){
      const id='n'+names.size;
      names.set(label,id);
      nodes.push({id,label});
    }
    return names.get(label)!;
  };
  const link=(a:string,b:string,label?:string,both=false)=>{
    const e:StructureEdge={from:node(a),to:node(b)};
    if(label)e.label=clean(label);
    if(both)e.directed=false;
    edges.push(e);
  };

  // A fully marked sequence is safe to join. Conditional, parallel or
  // recurring tasks need explicit endpoints or a structured model reply.
  const ordered=kind==='flow'&&/^(?:首先|先)/.test(text)&&
    !/如果|则|否则|或|回到|同时|一边|并行|分支|通过后|再决定|之后再|→|->/.test(text);
  if(ordered){
    const parts=text.replace(/[。；;.]$/,'').split(/[。；;\n，,]+/).map(t=>t.trim());
    if(parts.length<2||parts.length>16)return;
    const actions:string[]=[];
    for(const [i,part] of parts.entries()){
      const match=part.match(i===0?/^(?:首先|先)(.+)$/:/^(?:接下来|接着|然后|再|随后|最后)(.+)$/);
      if(!match||part.startsWith('最后')&&i!==parts.length-1)return;
      const task=clean(match[1]);
      if(actions.includes(task))return;
      actions.push(task);
      if(i)link(actions[i-1],task);
    }
  }else if(kind==='tree' && indented && !/→|->|下设|包含|分为|包括/.test(text)){
    const stack:{level:number;label:string}[]=[];
    const depths:number[]=[];
    for(const line of text.split(/\r?\n/).filter(s=>s.trim())){
      const level=line.match(/^\s*/)![0].replace(/\t|　/g,'  ').length;
      const label=clean(line.replace(/^\s*(?:[-*•]\s*)?/,''));
      if(names.has(label))return;
      while(stack.length&&level<=stack.at(-1)!.level)stack.pop();
      if(!stack.length&&nodes.length)return;
      if(depths[stack.length]!==undefined&&depths[stack.length]!==level)return;
      depths[stack.length]=level;
      if(stack.length)link(stack.at(-1)!.label,label);
      else node(label);
      stack.push({level,label});
    }
  }else{
    const lines=text.split(/[。；;\n，,]+/).map(l=>l.trim().replace(/^[-*•]\s+/, '').trim()).filter(Boolean);
    if(!lines.length||lines.length>26)return;
    for(const [i,line] of lines.entries()){
      if(i===0&&lines.length>1&&/^(?:请|帮我)?(?:画|绘制|整理)[^→↔<>、]{1,24}(?:图|树|网)$/.test(line))continue;
      if(!fromAnswer&&kind==='network'&&i===lines.length-1&&edges.length){
        const query=dependencyQuery(line.replace(/[?？]$/,''));
        if(query){
          const id=names.get(clean(query.first));
          if(!id||!edges.some(e=>e.label===query.label&&(query.mode==='in'?e.to:e.from)===id))return;
          continue;
        }
      }
      if((i===0||i===lines.length-1)&&lines.length>1&&(skipQ.test(line)||/[谁哪何].*[?？]$/.test(line))&&
        !arrow.test(line)&&!/[↔]|下设|包含|分为|依赖|属于/.test(line)&&
        (/[？?]$/.test(line)||/图|画|解释|梳理/.test(line)))continue;
      const [body,caption,...rest]=line.split(/\s*[:：]\s*/);
      if(rest.length||caption==='')return;
      const relation=body.match(partner);
      const members=body.match(hierarchy);
      const shared=body.match(/^(.+?)(同时|也)(?:属于|归属(?:于)?)(.+)$/);
      const action=body.match(direct);
      const send=body.match(transfer);
      if(kind==='tree'&&shared&&!caption){
        const children=membersOf(shared[1]),owners=membersOf(shared[3]);
        if(children.length>1&&owners.length>1)return;
        if(shared[2]==='也'&&!names.has(clean(shared[1])))return;
        for(const owner of owners)for(const child of children)link(owner,child);
      }else if(kind==='tree'&&members&&!caption){
        if(membersOf(members[1]).length!==1)return;
        for(const child of membersOf(members[2]))link(members[1],child);
      }else if(kind==='tree'&&action&&/属于/.test(action[2])&&!caption){
        if(membersOf(action[3]).length!==1)return;
        for(const child of membersOf(action[1]))link(action[3],child);
      }else if(kind==='network'&&/↔|—|--/.test(body)&&!arrow.test(body)){
        const halves=body.split(/\s*(?:↔|—|--)\s*/);
        if(halves.length!==2)return;
        link(halves[0],halves[1],caption,true);
      }else if(arrow.test(body)){
        const chain=body.split(/\s*(?:→|->|—>|=>)\s*/);
        if(caption&&chain.length!==2)return;
        for(let j=0;j+1<chain.length;j++){
          const leg=chain[j].match(/^(.+?)\s*(?:[—–]|-\[)([^\]]+)\]?$/);
          if(leg&&(caption||j>0))return;
          link(leg?leg[1]:chain[j],chain[j+1],leg?.[2]??caption);
        }
      }else if(kind==='network'&&!caption&&(relation||action||send)){
        if(relation){
          // A group activity does not imply every pair knows one another.
          if([relation[1],relation[2]].some(name=>membersOf(name).length!==1||/^(?:和|与|跟)|(?:和|与|跟)$/.test(name)))return;
          link(relation[1],relation[2],relation[3],true);
        }else{
          const verb=send?send[3]:action![2];
          const dependency=/^(依赖|调用|引用)$/.test(verb);
          const source=(send??action)![1];
          if(dependency&&source.endsWith('间接'))return; // missing intermediate edges
          const actor=dependency?source.replace(/直接$/,''):source;
          const targets=membersOf(send?send[2]:action![3]);
          const group=membersOf(actor.replace(/(?:分别|都|均)$/,''));
          const distributed=group.length>1?/(?:分别|都|均)$/.test(actor):targets.length>1&&actor.endsWith('分别');
          const actors=distributed?group:[actor];
          if(actors.length>1&&targets.length>1)return;
          if(group.length>1&&!distributed)return;
          if(targets.length>1&&!distributed&&!dependency)return;
          for(const source of actors)for(const target of targets)link(source,target,verb);
        }
      }else if(kind==='tree'&&caption){
        for(const child of caption.split('、'))link(body,child);
      }else return;
    }
  }
  if(!edges.length||nodes.length<2||nodes.length>16||nodes.some(n=>!valid(n.label))||
    edges.some(e=>e.label!==undefined&&!valid(e.label,30)))return;
  const block:Diagram={type:'diagram',structure:kind,direction:'down',nodes,edges};
  if(diagramProblem(block))return;
  // A bare repeated action in prose might denote two occurrences. Ask for
  // names or a return condition instead of collapsing occurrences to a cycle.
  // A fork that rejoins can have just as many edges, without a cycle.
  if(kind==='flow'&&!edges.some(e=>e.label)&&
    (hasDirectedCycle(nodes,edges) || fromAnswer && /\n/.test(text)&&edges.length===nodes.length-1 &&
     new Set(edges.map(e=>e.from)).size===edges.length))return;
  const checked=readStructure(block)!;
  if(checked.sharedParents&&(/(?:同时|也)(?:属于|归属)/.test(text)||arrow.test(text)))
    return {kind:'network',block,reason:'同一成员有多个上级，按明确的归属保留每一条连线。'};
  if(checked.caution)return;
  return {kind,block,reason:kind==='flow'?'按明确写出的去向连接各步，保留每个分支条件。':
    kind==='tree'?'按原文的归属逐层展开，同一个上级的成员放在一起。':
    '一条线对应一对参与者。箭头保留传递方向，双向协作只连线。'};
}

export function sameStructure(a:StructureFacts,b:StructureFacts){
  function signature(s:StructureFacts){
    const name=(id:string)=>s.block.nodes.find(n=>n.id===id)!.label;
    return JSON.stringify(s.block.edges!.map(e=>edgeKey({...e,from:name(e.from),to:name(e.to)})).sort());
  }
  return a.kind===b.kind&&signature(a)===signature(b);
}
