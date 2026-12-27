// What the reader ends up seeing for one model reply. The same steps a chat
// client takes with the package: resolve the page, then plan the answer.
// Used by live runs and by replays of saved replies, so both score alike.

// A heading, a highlighted remark, a quotation or follow-up buttons are still prose.
const prose=new Set(['text','heading','callout','quote','actions']);
const describe=blocks=>({types:blocks.map(b=>b.type),blocks,
  text:blocks.filter(b=>b.type==='text'&&typeof b.text==='string').map(b=>b.text).join('\n')});

/** reply: {page, format, searched, sources} from a profile. page may be null. */
export function seen(api,reply,question){
  const errors=[];
  let resolved;
  if(!reply.page)errors.push(reply.problem??'The model did not send a page');
  else try{resolved=api.resolvePage(structuredClone(reply.page),null)}catch(error){errors.push(String(error?.message??error))}
  const spec=resolved?.spec??{blocks:[]};
  if(resolved)errors.push(...resolved.warnings,...api.validateSpec(spec,{strict:true}));
  // A page with rejected blocks is shown as it is, without planning, as the chat client does.
  const plan=resolved&&!resolved.warnings.length?api.planAnswer(structuredClone(spec),{question},resolved.mode!=='new'):{spec};
  const blocks=api.materializePage(plan.spec).blocks??[];
  const numeric=b=>Array.isArray(b.items)&&b.items.some(x=>Number.isFinite(x?.value));
  // Links may be written on the nodes or in a list. Read them the way the package does, by name.
  const graph=blocks.map(b=>{try{return api.readStructure(b)}catch{}}).find(Boolean);
  const name=id=>graph.nodes.find(n=>n.id===id)?.label??id;
  const links=graph?graph.edges.map(e=>({from:name(e.from),to:name(e.to),...(e.label?{label:e.label}:{})})):null;
  return JSON.parse(JSON.stringify({
    reply:{valid:!errors.length,errors,format:reply.format,...describe(spec.blocks??[])},
    final:{...describe(blocks),visual:blocks.find(b=>!prose.has(b.type))??null,series:blocks.find(numeric)??null,
      links,action:plan.decision?.action??null,intent:plan.decision?.intent??null,reason:plan.decision?.reason??null,notice:plan.notice??null},
    searched:!!reply.searched,sources:reply.sources??0,
    // Not part of the assertion paths. Kept so the next turn can quote this one.
    page:plan.notice?plan.spec:spec
  }));
}
