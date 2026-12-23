import {readList,type NamedList} from './reading-lists.js';
import {validName} from './schema.js';
import type {ReadingBlock} from './reading.js';

export const groupLimit=6;
export const groupLenses=['allGroups','exactly','atLeast','unique','partial','together','onlyIn','except',
  'pairDifference','member','membership','containment','subsetOf','supersetOf'] as const;
export type GroupLens=typeof groupLenses[number];
export type GroupFilter={
  degree?:number;
  include?:readonly string[];
  exclude?:readonly string[];
  member?:string;
};
export type GroupQuery=GroupFilter & {lens?:GroupLens};
export type GroupList={name:string;entries:readonly string[]};
export type GroupItem={
  name:string;
  /** Offsets into lists, in the original order. */
  members:number[];
  /** Per-list offsets into entries. A null only means "not listed here". */
  positions:(number|null)[];
};
export type GroupPartition={members:number[];items:number[]};
/** Test one item's presence in one supplied list. "unlisted" describes
 * that list alone, never the item's availability in the real world. */
export type GroupCondition='listed'|'unlisted'|'either';
/** Orientation is always left compared with right. The three arrays
 * contain offsets into items, never into the source rows. */
export type GroupRelation={
  left:number;right:number;
  kind:'disjoint'|'overlap'|'equal'|'subset'|'superset';
  common:number[];leftOnly:number[];rightOnly:number[];
};
/** Equal lists share one boundary. Ancestors own all descendant items. */
export type GroupRegion={lists:number[];items:number[];children:GroupRegion[]};
export type GroupComparison={
  status:'pending'|'ready';
  lists:NamedList[];
  items:GroupItem[];
  /** Exactly one partition for each observed combination of lists. */
  partitions:GroupPartition[];
  /** In list order, for together, onlyIn and except after commit. */
  conditions?:GroupCondition[];
  /** Empty until the final list is committed. */
  relations:GroupRelation[];
  /** Only present for genuine nesting with no crossing intersections. */
  regions?:GroupRegion[];
  /** Offsets into items, never into the original lists. */
  matches:number[];
  /** Offsets into lists for group-level questions. Excludes the reference itself. */
  listMatches:number[];
  query:GroupFilter & {lens:GroupLens};
  expectedGroups?:number;
};
export type GroupInput=GroupFilter & {
  lists:readonly GroupList[];
  id?:string;
  lens?:GroupLens|'source';
  form?:'weave'|'seals'|'nest'|'transcript';
};

function namesValid(names:readonly string[]|undefined,lists:NamedList[],pending:boolean){
  return Array.isArray(names)&&names.length>0&&names.length<=groupLimit&&
    new Set(names).size===names.length&&Array.from(names).every(n=>typeof n==='string'&&n.trim()&&n.length<=16&&
      (pending||lists.some(list=>list.name===n)));
}

export function groupFilter({degree,include,exclude,member}:GroupFilter):GroupFilter{
  const copy=(names:readonly string[])=>Array.isArray(names)?names.slice():names;
  return {...(degree!==undefined?{degree}:{}),...(include!==undefined?{include:copy(include)}:{}),
    ...(exclude!==undefined?{exclude:copy(exclude)}:{}),...(member!==undefined?{member}:{})};
}

function queryFor(lists:NamedList[],input:GroupQuery,pending:boolean):GroupComparison['query']|undefined{
  if(!input||typeof input!=='object'||Array.isArray(input))return;
  const {lens='allGroups',degree,include,exclude,member}=input;
  if(!groupLenses.includes(lens))return;
  const count=lens==='exactly'||lens==='atLeast';
  const relative=lens==='subsetOf'||lens==='supersetOf';
  const named=lens==='onlyIn'||lens==='together'||lens==='except'||lens==='pairDifference'||relative;
  if((degree!==undefined&&!count)||(member!==undefined&&lens!=='member')||
      (include!==undefined&&!named)||(exclude!==undefined&&lens!=='except'))return;
  if(count){
    const n=degree===undefined?2:degree;
    if(!Number.isInteger(n)||n<1||n>(pending?groupLimit:lists.length))return;
    return {lens,degree:n};
  }
  if(lens==='member'){
    if(typeof member!=='string'||!member.trim()||member.length>24||
      (!pending&&!lists.some(l=>l.entries.includes(member))))return;
    return {lens,member};
  }
  if(named){
    if(!namesValid(include,lists,pending))return;
    if(relative&&include!.length!==1)return;
    if(lens==='pairDifference'&&include!.length!==2)return;
    if(lens==='except'&&(!namesValid(exclude,lists,pending)||exclude!.some(n=>include!.includes(n))))return;
    return {lens,include:[...include!],...(exclude?{exclude:[...exclude]}:{})};
  }
  return {lens};
}

function comparePairs(lists:NamedList[],items:GroupItem[]){
  const pairs:GroupRelation[]=[];
  for(let left=0;left<lists.length;left++)for(let right=left+1;right<lists.length;right++){
    const common:number[]=[],leftOnly:number[]=[],rightOnly:number[]=[];
    items.forEach(({members},i)=>{
      const a=members.includes(left),b=members.includes(right);
      if(a&&b)common.push(i);
      else if(a)leftOnly.push(i);
      else if(b)rightOnly.push(i);
    });
    const kind=!common.length?'disjoint':!leftOnly.length?(!rightOnly.length?'equal':'subset'):
      !rightOnly.length?'superset':'overlap';
    pairs.push({left,right,kind,common,leftOnly,rightOnly});
  }
  return pairs;
}

// For a laminar family the smallest strict superset is the unique parent.
// A partial overlap would force either a duplicate item or a false parent.
function nestedRegions(lists:NamedList[],items:GroupItem[],pairs:GroupRelation[]){
  if(pairs.some(r=>r.kind==='overlap')||!pairs.some(r=>r.kind==='subset'||r.kind==='superset'))return;
  const nodes:GroupRegion[]=[],roots:GroupRegion[]=[];
  const names=(node:GroupRegion)=>lists[node.lists[0]].entries;
  const smallest=(options:GroupRegion[])=>options.sort((a,b)=>names(a).length-names(b).length)[0];
  lists.forEach((_,i)=>{
    const equal=pairs.find(r=>r.right===i&&r.kind==='equal');
    if(equal)nodes.find(node=>node.lists.includes(equal.left))!.lists.push(i);
    else nodes.push({lists:[i],items:[],children:[]});
  });
  for(const node of nodes){
    const parent=smallest(nodes.filter(candidate=>candidate!==node&&names(node).every(s=>names(candidate).includes(s))));
    if(parent)parent.children.push(node);
    else roots.push(node);
  }
  items.forEach(({members},i)=>smallest(nodes.filter(node=>members.includes(node.lists[0]))).items.push(i));
  return roots;
}

// Partition by the exact membership vector, not by a concatenation of
// names. Input order determines item IDs, independently of focus and art.
export function groupFacts(lists:NamedList[],input:GroupQuery={},pending=false,expected?:number):GroupComparison|undefined{
  if(lists.length>(expected??groupLimit)||lists.length<(pending?1:3)||
     new Set(lists.map(x=>x.name)).size!==lists.length)return;
  if(expected!==undefined&&(!Number.isInteger(expected)||expected<3||expected>groupLimit||!pending&&expected!==lists.length))return;
  const query=queryFor(lists,input,pending);
  if(!query)return;
  const byName=new Map<string,GroupItem>();
  lists.forEach(({entries},j)=>entries.forEach((name,i)=>{
    if(!byName.has(name))byName.set(name,{name,members:[],positions:Array(lists.length).fill(null)});
    const item=byName.get(name)!;
    item.members.push(j);
    item.positions[j]=i;
  }));
  const items=[...byName.values()];
  const map=new Map<string,GroupPartition>();
  const matches:number[]=[];
  const {lens,degree,include,exclude,member}=query;
  const indices=(names:readonly string[]=[])=>names.map(n=>lists.findIndex(l=>l.name===n));
  const yes=indices(include);
  // One predicate for both the graphic key and the comparison. In
  // particular, "only A and B" tests *every* remaining list as well.
  const conditions=!pending&&(lens==='onlyIn'||lens==='together'||lens==='except')?
    lists.map<GroupCondition>(({name})=>include!.includes(name)?'listed':
      lens==='onlyIn'||exclude?.includes(name)?'unlisted':'either'):undefined;
  items.forEach(({name,members},i)=>{
    const key=members.join('/');
    if(!map.has(key))map.set(key,{members:[...members],items:[]});
    map.get(key)!.items.push(i);
    if(pending||lens==='containment'||lens==='subsetOf'||lens==='supersetOf')return;
    const hits=members.length;
    const match=lens==='allGroups'?hits===lists.length:
      lens==='unique'?hits===1:lens==='partial'?hits<lists.length:
      lens==='exactly'?hits===degree:lens==='atLeast'?hits>=degree!:
      lens==='member'?name===member:lens==='membership'?true:
      lens==='pairDifference'?members.includes(yes[0])!==members.includes(yes[1]):
      conditions?.every((rule,index)=>rule==='either'||members.includes(index)===(rule==='listed'));
    if(match)matches.push(i);
  });
  const partitions=[...map.values()].sort((a,b)=>b.members.length-a.members.length||
    (a.members.join('/')<b.members.join('/')?-1:1));
  const relations=pending?[]:comparePairs(lists,items);
  const regions=nestedRegions(lists,items,relations);
  // Inclusion includes equality, but never the reference itself. Keep
  // listMatches in input order, just as matches preserves item order.
  const listMatches:number[]=[];
  if(!pending&&(lens==='containment'||lens==='subsetOf'||lens==='supersetOf')){
    const selected=new Set<number>();
    for(const {left,right,kind} of relations){
      if(kind==='disjoint'||kind==='overlap')continue;
      if(lens==='containment'){selected.add(left);selected.add(right);continue}
      if(left!==yes[0]&&right!==yes[0])continue;
      const smaller=kind==='subset'?left:right,larger=smaller===left?right:left;
      if(kind==='equal'||(lens==='subsetOf'?larger:smaller)===yes[0])
        selected.add(left===yes[0]?right:left);
    }
    listMatches.push(...[...selected].sort((a,b)=>a-b));
  }
  return {status:pending?'pending':'ready',lists,items,partitions,relations,...(regions?{regions}:{}),
    ...(conditions?{conditions}:{}),matches,listMatches,query,
    ...(expected!==undefined?{expectedGroups:expected}:{})};
}

export function groupLine(list:GroupList){
  return list.name+'：'+list.entries.join('、');
}

// Keep the strict list reader shared across structured calls and text
// prompts. A placeholder cannot be treated as a literal member of a set.
export function readGroupLine(line:string){
  const row=readList(line);
  if(!row||row.entries.some(s=>/未确认|待核实|待公布|暂无信息|未填写|暂不明确|不完整|名单不全|未知项|等人$|若干(?:人|项)?$|部分(?:人|成员|项目|功能)|[未暂]公布/u.test(s)))return;
  return row;
}

function checkedLists(input:readonly GroupList[]){
  if(!Array.isArray(input)||input.length<3||input.length>groupLimit)return;
  const result:NamedList[]=[];
  for(const list of input){
    if(!list||typeof list.name!=='string'||!Array.isArray(list.entries)||
       !list.entries.length||list.entries.length>12||list.entries.some((s:unknown)=>typeof s!=='string'))return;
    const row=readGroupLine(groupLine(list));
    if(!row||row.name!==list.name||row.entries.length!==list.entries.length||
       !row.entries.every((s,i)=>s===list.entries[i]))return;
    result.push(row);
  }
  return result;
}

/** Compare three to six literal lists. Missing, duplicate or ambiguous
 * entries invalidate the comparison. Do not infer aliases or permissions. */
export function compareGroups(input:readonly GroupList[],query:GroupQuery={}):GroupComparison|undefined{
  const lists=checkedLists(input);
  if(lists)return groupFacts(lists,query);
}

export function groupBlock(input:GroupInput):ReadingBlock|undefined{
  if(!input||typeof input!=='object'||input.id!==undefined&&!validName(input.id))return;
  const {id,lists,lens='allGroups',form}=input;
  if(form!==undefined&&(lens==='source'?form!=='transcript':form!=='weave'&&form!=='seals'&&form!=='nest'))return;
  const facts=compareGroups(lists,{lens:lens==='source'?'allGroups':lens,...groupFilter(input)});
  if(!facts||form==='nest'&&!facts.regions)return;
  return {type:'reading',subject:'groups',...(id?{id}:{}),lens,...groupFilter(facts.query),
    expectedGroups:lists.length,...(form?{form}:{}),items:facts.lists.map(row=>({text:groupLine(row)}))};
}

export function groupInclusion(data:GroupComparison,row:number){
  const equal:number[]=[],inside:number[]=[],outside:number[]=[];
  for(const {left,right,kind} of data.relations){
    if(row!==left&&row!==right)continue;
    const peer=left===row?right:left;
    if(kind==='equal')equal.push(peer);
    if(kind==='subset'||kind==='superset'){
      if((kind==='subset')===(left===row))outside.push(peer);
      else inside.push(peer);
    }
  }
  return {equal,inside,outside};
}

function containment(data:GroupComparison){
  const selected=data.listMatches.slice(),lines:string[]=[];
  const title=(i:number)=>'「'+data.lists[i].name+'」';
  if(data.query.lens!=='containment'){
    const anchor='「'+data.query.include![0]+'」',outer=data.query.lens==='supersetOf';
    const question=outer?'哪些组完整包含'+anchor+'？':anchor+'完整包含哪些组？';
    const label=outer?'包含它的组':'它包含的组';
    const names=selected.map(title).join('、');
    const summary=data.status==='pending'?'':!selected.length?
      (outer?'没有其他组列出'+anchor+'的全部名称。':anchor+'没有完整包含其他组。'):
      outer?names+(selected.length>1?'均':'')+'列出了'+anchor+'的全部名称。':anchor+'列出了'+names+'的全部名称。';
    return {question,label,selected,summary};
  }
  data.lists.forEach((_,i)=>{
    const {equal,inside}=groupInclusion(data,i);
    if(equal.some(j=>j<i))return;
    if(equal.length)lines.push([i,...equal].map(title).join('、')+'列出的名称完全相同。');
    if(inside.length)lines.push(title(i)+'包含'+inside.map(title).join('、')+'列出的全部名称。');
  });
  return {question:'这些清单之间有哪些包含关系？',label:'包含关系',selected,
    summary:data.status==='pending'?'':lines.join('')||'没有一组列出了另一组的全部名称。'};
}

export function groupResult(data:GroupComparison){
  const {lists,items,query,matches}=data;
  const {lens,include=[],exclude=[],degree,member}=query;
  if(lens==='containment'||lens==='subsetOf'||lens==='supersetOf')return containment(data);
  const titles=(names:readonly string[])=>names.map(n=>'「'+n+'」').join(names.length===2?'和':'、');
  const names=matches.map(i=>items[i].name).join('、');
  const selected=items.filter((_,i)=>matches.includes(i));
  const owners=(item:GroupItem)=>item.members.map(j=>lists[j].name).join('、');
  // For a named pair the other columns remain available for context.
  // They have no vote in which side(s) of that pair differ.
  const rows=lists.flatMap((list,i)=>selected.some(t=>t.positions[i]!==null)&&
    (lens!=='pairDifference'||include.includes(list.name))?[i]:[]);
  const count=(n:number)=>'零一两三四五六'[n]+(data.status==='ready'&&lists.every(l=>l.name.endsWith('端'))?'端':'组');
  const n=data.status==='ready'?count(lists.length):'所有组';
  const which=titles(include),missing=titles(exclude);
  const required=which+(include.length>1?'都':'')+'列出';
  const label=lens==='member'?'查归属':lens==='membership'?'逐项归属':lens==='allGroups'?'全部共有':
    lens==='exactly'?'恰好 '+degree+' 组':lens==='atLeast'?'至少 '+degree+' 组':
    lens==='unique'?'各组独有':lens==='partial'?'看差异':lens==='pairDifference'?'两组差异':
    lens==='onlyIn'?'仅指定组':lens==='except'?'排除指定组':'指定组共有';
  const question=lens==='member'?'「'+member+'」出现在哪些组？':
    lens==='membership'?'每一项分别属于哪些组？':
    lens==='allGroups'?n+'都列出了哪些项？':lens==='unique'?'哪些只出现在一组？':
    lens==='partial'?'哪些项没有在所有组中出现？':
    lens==='pairDifference'?include.map(n=>'「'+n+'」').join('和')+'有哪些不同？':
    lens==='exactly'||lens==='atLeast'?'哪些项'+(lens==='exactly'?'恰好':'至少')+'出现在'+count(degree!)+'？':
    lens==='onlyIn'?'哪些项只出现在'+which+'？':
    lens==='together'?required+'了哪些项？':required+'、'+missing+'未列出的有哪些？';
  let summary='';
  if(data.status==='ready'){
    if(lens==='membership'){
      const byDegree=lists.flatMap((_,i)=>{
        const n=lists.length-i,amount=items.filter(t=>t.members.length===n).length;
        return amount?[amount+' 项出现在'+count(n)]:[];
      });
      summary='共 '+items.length+' 个不同名称。'+byDegree.join('，')+'。';
    }else if(lens==='pairDifference'){
      summary=!selected.length?which+'列出的名称完全相同。':include.map(name=>{
        const index=lists.findIndex(list=>list.name===name);
        const side=selected.filter(t=>t.members.includes(index)).map(t=>t.name);
        return side.length?'「'+name+'」多列了'+side.join('、')+'。':'';
      }).join('');
    }
    else if(!selected.length){
      summary=lens==='partial'?'所有组列出的名称完全相同。':
        lens==='unique'?'没有只出现在一组的名称。':
        lens==='onlyIn'?'没有只在'+which+'出现的名称。':
        lens==='together'?which+'没有共同列出的名称。':
        lens==='except'?'没有符合这些条件的名称。':
        lens==='allGroups'?n+'没有共同列出的名称。':
        '没有'+(lens==='exactly'?'恰好':'至少')+'出现在'+count(degree!)+'的名称。';
    }
    else if(lens==='member')summary='「'+member+'」列在'+owners(selected[0])+'。';
    else if(lens==='unique')summary=lists.flatMap(({name},i)=>{
      const only=selected.filter(t=>t.members[0]===i).map(t=>t.name);
      return only.length?['只有「'+name+'」列出了'+only.join('、')+'。']:[];
    }).join('');
    else if(lens==='partial')summary=names+(selected.length>1?'都':'')+'只在部分清单中出现。';
    else if(lens==='except')summary=required+'了'+names+'，'+missing+(exclude.length>1?'均':'')+'未列出。';
    else if(lens==='allGroups')summary=n+'都列出了'+names+'。';
    else if(lens==='together')summary=required+'了'+names+'。';
    else if(lens==='onlyIn')summary='仅'+which+'列出了'+names+'。';
    else summary=names+(selected.length>1?'都':'')+(lens==='exactly'?'恰好':'至少')+'出现在'+count(degree!)+'。';
  }
  return {question,label,summary,selected:rows};
}
