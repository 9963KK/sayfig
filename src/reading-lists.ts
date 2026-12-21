/** A contrast between two named lists. Positions are zero-based offsets
 * in each source list. Null means "not listed here", never "doesn't exist". */
export type NamedList={name:string;entries:string[]};
export type ListItem={name:string;group:'first'|'both'|'second';positions:[number|null,number|null]};
export type ListComparison={lists:[NamedList,NamedList];items:ListItem[]};
export type ListLens='difference'|'intersection'|'firstOnly'|'secondOnly';
export const listLimit=12;

const title=/^[\p{L}\p{N}][\p{L}\p{N} .·_-]{0,15}$/u;
const item=/^[\p{L}\p{N}][\p{L}\p{N} .·_+#&/-]{0,23}$/u;
const unclear=/待定|待确认|暂定|未定|不确定|未公布|未提供|不详|未知|可能|等$|其他|其它|例如|比如|但不限定|部分名单|部分清单|暂缺|省略|尚未|^暂无|^没有|^未列|^还没|^不含|^(?:无|空|有|缺|未|另|其余|暂无数据|待补|另行通知)$|^(?:缺少|不支持|不提供|提供|配有|支持).+/u;

/** The parser only accepts enumerations. It cannot tell apart two
 * different people with the same display name or resolve aliases. */
export function readList(text:string):NamedList|undefined{
  if(typeof text!=='string'||text.length>160||/[\r\n]/u.test(text))return;
  const s=text.trim().replace(/[。；;]$/u,'').trim();
  const parts=/^([^：:]{1,18})\s*[：:]\s*(.+)$/u.exec(s)??
    /^((?:新|旧|上|下)版|第[一二12]版|[甲乙AB]组|周[一二三四五六日天])有(.+)$/u.exec(s);
  if(!parts)return;
  const name=parts[1].trim(),entries=parts[2].split(/[、，,]/u).map(t=>t.trim());
  if(!title.test(name)||/^(?:备注|时间|题目|资料|说明|原文|材料|提示|示例|比如|例如|注意|条件|要求|待定)|部分|不完整/u.test(name))return;
  if(entries.length>listLimit||new Set(entries).size!==entries.length||
    entries.some(s=>!item.test(s)||!/\p{L}/u.test(s)||unclear.test(s)||s.endsWith('.')))return;
  if(entries.every(s=>/^[有无]/u.test(s))&&entries.some(s=>s.startsWith('有'))&&entries.some(s=>s.startsWith('无')))return;
  return {name,entries};
}

export function compareLists(lines:readonly string[]):ListComparison|undefined{
  if(!Array.isArray(lines)||lines.length!==2)return;
  const a=readList(lines[0]),b=readList(lines[1]);
  if(!a||!b||a.name===b.name)return;
  // Keep the first source order, then the second list's unmatched entries.
  const items=[...new Set([...a.entries,...b.entries])].map((name):ListItem=>{
    const i=a.entries.indexOf(name),j=b.entries.indexOf(name);
    return {name,group:i<0?'second':j<0?'first':'both',positions:[i<0?null:i,j<0?null:j]};
  });
  return {lists:[a,b],items};
}

export function matchesListFocus(group:ListItem['group'],lens:ListLens){
  return lens==='intersection'?group==='both':lens==='difference'?group!=='both':
    lens==='firstOnly'?group==='first':group==='second';
}
export function listExplanation(c:ListComparison,lens:ListLens){
  const [a,b]=c.lists.map(l=>l.name);
  const inGroup=(g:ListItem['group'])=>c.items.filter(x=>x.group===g).map(x=>x.name).join('、');
  const only=(label:string,values:string)=>values?'只有「'+label+'」列出了'+values+'。':'「'+label+'」的每一项，另一份也列出了。';
  const first=inGroup('first'),second=inGroup('second'),both=inGroup('both');
  const question=lens==='intersection'?'两份清单都列出了什么？':lens==='difference'?'两份清单有哪些不同？':
    '哪些只出现在「'+(lens==='firstOnly'?a:b)+'」？';
  const summary=lens==='intersection'?(both?'两边都列出了'+both+'。':'两份清单没有同名项。'):
    lens==='firstOnly'?only(a,first):lens==='secondOnly'?only(b,second):
    !first&&!second?'两份清单列出的项目相同。':only(a,first)+only(b,second);
  return {question,summary};
}

// A short heading may also be the prefix of another one. Require a
// grammatical boundary and prefer the longer heading at the same position.
function namedSide(q:string,c:ListComparison){
  const candidates=c.lists.flatMap((l,i)=>[l.name,i?'第二份':'第一份'].map(name=>({name,i})))
    .sort((a,b)=>b.name.length-a.name.length);
  const hits=new Set<number>();
  for(const m of q.matchAll(/(?:只|仅)(?:(?:列|出现)?在|有|看)?/gu)){
    const part=q.slice(m.index!+m[0].length);
    const candidate=candidates.find(({name})=>part.startsWith(name)&&
      /^(?:$|的|列出|有|里|中|出现|独有|特有|才有|包括|[，,]|名单|名册|清单)/u.test(part.slice(name.length)));
    if(candidate)hits.add(candidate.i);
  }
  for(const {name,i} of candidates)if(['独有','特有','才有'].some(word=>q.includes(name+word)))hits.add(i);
  if(hits.size===1)return hits.has(0)?'firstOnly' as const:'secondOnly' as const;
}

// A heading can be any literal text. Everything else must describe an
// operation on membership. If the query adds a different object (the two
// versions' prices, performance, an item's meaning...), leave it to chat.
// Consume only known chunks, without compiling user text into a RegExp.
const taskWords=[
  /^(?:请|帮我|我想|想|再|换成|切换到|看看|看下|查看|看|核对|找出|对比|比较|对照|显示|展示|说说|查|标出|列出|一下|用|对生叶谱|套色拱窗)/u,
  /^(?:两个版本|新旧版本?|两份|两组|两版|两边|两天|两次|两者|两侧|第一份|第二份|一边|一侧|一份|清单|名单|列表|名册|版本)/u,
  /^(?:哪几[个人项]|哪些|哪个|哪项|哪|谁|成员|项目|功能|名称|名字|条目|内容|部分|人员|人|项)/u,
  /^(?:不一样|不同|区别|差别|差异|异同|对称差|各自|分别|独有|特有|才有|相同|一样|交集|共有|共同|同时|相较于|相比|相对|新增|新加入|多了|多出|保留|包括|包含|出现|列在|支持|参加|来)/u,
  /^(?:有何|什么|之处|之间|只|仅|在|有|都|还|和|与|比|也|里|中|是|的|了|这|那|把|点|[ ，,])/u
];
function withinScope(query:string,c:ListComparison){
  let rest=query;
  while(rest){
    let take=0;
    for(const {name} of c.lists)if(rest.startsWith(name))take=Math.max(take,name.length);
    for(const rule of taskWords)take=Math.max(take,rule.exec(rest)?.[0].length??0);
    if(!take)return false;
    rest=rest.slice(take);
  }
  return true;
}

export function listFocus(query:string,c:ListComparison,follow=false):ListLens|undefined{
  const q=query.trim().replace(/[「」“”"『』]/gu,'').replace(/[。！？?]+$/u,'');
  if(!q||q.length>100||!withinScope(q,c))return;
  if(follow&&/[、，,]/u.test(q.replace(/^(?:请)?用(?:对生叶谱|套色拱窗)[，,]?/u,'')))return;
  const side=namedSide(q,c);
  const different=/差异|差别|不同|异同|对称差|各自独有|分别有哪些独有|各自多出|只在一(?:侧|边|份)|不一样|区别/u.test(q);
  const both=/(?:两版|两个版本|两份清单|两边)(?:都)?保留|交集|共有|共同|都(?:在|有|来|包含|支持|参加|出现|列出)|相同|一样|同时(?:在|出现在)/u.test(q.replace(/不一样/gu,'不同'));
  if(both&&different||side&&(different||both))return;
  if(side)return side;
  if(both)return 'intersection';
  if(different)return 'difference';
  const next=c.lists.findIndex(l=>l.name==='新版');
  if(next!==-1&&c.lists[1-next].name==='旧版'&&/新版(?:(?:比|相比|相对|相较于)旧版)?(?:新增|新加入|多了|保留了)/u.test(q)){
    if(/保留/.test(q))return 'intersection';
    return next===0?'firstOnly':'secondOnly';
  }
  if(/(?:比较|核对|对照|对比).{0,8}(?:清单|名单|列表|名册|两版|两个版本|新旧版)|(?:新旧版|两版).{0,2}(?:比较|对比|对照)/u.test(q))return 'difference';
}

/** A request can precede or follow the lists. No scanning an arbitrary
 * paragraph for two useful lines. A third line of data rules the pair out. */
export function listQuestion(text:string){
  if(!text||text.length>600||!/[：:有]/u.test(text))return;
  const split=(s:string)=>(s.match(/[^。；;！？?\n]+[。；;！？?]*/gu)??[]).map(t=>t.trim()).filter(Boolean);
  const parts=split(text);
  const tryPair=(query:string,lines:string[])=>{
    if(/[：:\n]/u.test(query)||!query)return;
    const c=compareLists(lines);
    if(!c||!c.lists.some(l=>l.entries.length>1)&&!/清单|名单|名册/u.test(query))return;
    const lens=/^(?:请)?核对这两份清单原文[。！？?]?$/u.test(query)?'source' as const:listFocus(query,c);
    if(lens)return {lens,lines,query};
  };
  if(parts.length===3)return tryPair(parts[2],parts.slice(0,2))??tryPair(parts[0],parts.slice(1));
  const intro=/^([^：:\n。；;！?？]{2,90})[：:]\s*([\s\S]+)$/u.exec(text.trim());
  if(intro&&/清单|名单|名册|交集|比较|对比|两版/.test(intro[1])){
    const pair=tryPair(intro[1],split(intro[2]));
    if(pair)return pair;
  }
  // In one-line, unlabelled prose require both named lists, with 有 as
  // a separator. A comma inside a colon-labelled row stays part of that row.
  const compact=text.trim().match(/^([^，,。；;\n]+有[^，,。；;\n]+)[，,]([^，,。；;\n]+有[^，,。；;\n]+)[，,](.+)$/u);
  if(compact)return tryPair(compact[3],compact.slice(1,3));
}
