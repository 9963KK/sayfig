import {readStructure,planStructureQuery} from '../../dist/chat.js';

// Suggestions must be answerable from this exact drawing. This also keeps
// a renamed node or a changed route from leaving behind a stale shortcut.
export function graphQuestions(block,story){
  const g=readStructure(block);
  if(!g?.edges.length)return [];
  const {kind,nodes,edges,sharedParents}=g;
  const count=id=>edges.filter(e=>e.from===id||kind==='network'&&e.to===id).length;
  const hub=nodes.reduce((best,n)=>count(n.id)>count(best.id)?n:best);
  const first=nodes.find(n=>!edges.some(e=>e.to===n.id));
  const last=nodes.find(n=>!edges.some(e=>e.from===n.id));
  const shared=sharedParents&&nodes.find(n=>edges.filter(e=>e.to===n.id).length>1);
  const questions=[story?.inspect,story?.explore];
  if(shared)questions.push('「'+shared.label+'」属于哪些组？','「'+shared.label+'」的所有上级有哪些？');
  else if(kind==='flow'){
    if(first&&last&&first!==last)questions.push('从「'+first.label+'」到「'+last.label+'」怎么走？');
    questions.push('「'+hub.label+'」的下一步是什么？');
  }else if(kind==='tree'){
    questions.push('「'+hub.label+'」的下级有哪些？');
    if(first)questions.push('「'+first.label+'」的全部下级有哪些？');
  }else{
    const root=first&&edges.find(e=>e.from===first.id&&/^(依赖|调用|引用)$/.test(e.label));
    if(root)questions.push('「'+first.label+'」直接或间接'+root.label+'谁？');
    questions.push('谁和「'+hub.label+'」有直接联系？');
  }
  const suggestions=[],seen=new Set();
  for(const text of questions){
    if(!text||text.length>36)continue;
    const answer=planStructureQuery(block,text);
    if(answer.action!=='inspect'||!answer.trace.edges.length)continue;
    const key=answer.trace.edges.slice().sort().join(',');
    if(seen.has(key))continue;
    seen.add(key);
    suggestions.push({text,answer});
    if(suggestions.length===2)break;
  }
  return suggestions;
}
