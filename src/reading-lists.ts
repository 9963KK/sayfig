/** A contrast between two named lists. Positions are zero-based offsets
 * in each source list. Null means "not listed here", never "doesn't exist". */
export type NamedList={name:string;entries:string[]};
export type ListItem={name:string;group:'first'|'both'|'second';positions:[number|null,number|null]};
export type ListComparison={lists:[NamedList,NamedList];items:ListItem[]};
export type ListLens='difference'|'intersection'|'firstOnly'|'secondOnly';
export const listLimit=12;

const title=/^[\p{L}\p{N}][\p{L}\p{N} .·_-]{0,15}$/u;
const item=/^[\p{L}\p{N}][\p{L}\p{N} .·_+#/-]{0,23}$/u;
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
  const only=(label:string,values:string)=>values?'只在「'+label+'」列出'+values+'。':'「'+label+'」没有单独列出的项。';
  const first=inGroup('first'),second=inGroup('second'),both=inGroup('both');
  const question=lens==='intersection'?'两份清单都列出了哪些项？':lens==='difference'?'两份清单有哪些不同？':
    '哪些项只在「'+(lens==='firstOnly'?a:b)+'」列出？';
  const summary=lens==='intersection'?(both?'两边都列出了'+both+'。':'两份清单没有同名项。'):
    lens==='firstOnly'?only(a,first):lens==='secondOnly'?only(b,second):
    !first&&!second?'两份清单列出的项目相同。':only(a,first)+only(b,second);
  return {question,summary};
}

// Resolve a named side against the actual headings, not time or input order.
export function listFocus(query:string,c:ListComparison):ListLens|undefined{
  const q=query.trim().replace(/[「」“”"『』]/gu,'').replace(/[。！？?]+$/u,'');
  if(!q||q.length>100||/翻译|改写|不要|不用|仅用|只用|别画|无需|纯文字|为什么|为何|原因|推荐|分析利弊|是否|价格|差多少|增长率|多少[个项人]|重复次数|重名|同名不同|模糊匹配|忽略大小写|别名|按.{0,5}排序|解释|优劣|价值|哪一个好|评价|预测|合并|并集/u.test(q))return;
  const both=/交集|共有|共同|两(?:份|组|边|版|天|次|个版本).{0,8}(?:都[在有来]|都(?:参加|出现|列出)|相同|一样)|同时(?:在|出现在)|都有的|都参加|都来了|都在的/u.test(q);
  const different=/差异|不同|对称差|各自独有|各自多出|只在一(?:侧|边|份)|不一样|区别/u.test(q);
  if(both&&different)return;
  if(both)return 'intersection';
  if(different)return 'difference';
  const sides=c.lists.map(({name},i)=>[name,'第'+(i?'二':'一')+'份'].some(other=>
    ['只在','仅在','只出现在','仅出现在','只有','仅有','只看'].some(prefix=>q.includes(prefix+other))||
    q.includes(other+'独有')||q.includes(other+'特有')||q.includes(other+'才有')));
  if(sides[0]!==sides[1])return sides[0]?'firstOnly':'secondOnly';
  const next=c.lists.findIndex(l=>l.name==='新版');
  if(next!==-1&&c.lists[1-next].name==='旧版'&&/新增|新增加|新加入|多了什么|保留了/u.test(q)){
    if(/保留/.test(q))return 'intersection';
    return next===0?'firstOnly':'secondOnly';
  }
  if(/(?:比较|核对|对照|对比).{0,8}(?:清单|名单|名册|两版|两个版本)|^看差别$/u.test(q))return 'difference';
}

/** A request can precede or follow the lists. No scanning an arbitrary
 * paragraph for two useful lines. A third line of data rules the pair out. */
export function listQuestion(text:string){
  if(!text||text.length>600||!/清单|两份|两版|两天|两边|名单|名册|交集|各自|独有|共有|新版|旧版|两个版本|请核对|对生叶谱|套色拱窗/u.test(text))return;
  const split=(s:string)=>(s.match(/[^。；;！？?\n]+[。；;！？?]*/gu)??[]).map(t=>t.trim()).filter(Boolean);
  const parts=split(text);
  const tryPair=(query:string,lines:string[])=>{
    if(/[：:\n]/u.test(query)||!query)return;
    const c=compareLists(lines);
    if(!c||!c.lists.some(l=>l.entries.length>1))return;
    const lens=/核对这两份清单原文/u.test(query)?'source' as const:listFocus(query,c);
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
