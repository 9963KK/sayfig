import {groupFacts,groupLimit,readGroupLine,type GroupQuery,type GroupComparison} from './groups.js';
import type {NamedList} from './reading-lists.js';
import type {ReadingGap} from './reading-goal.js';

const gap=(reason:string):ReadingGap=>({subject:'groups',action:'clarify',reason});
const numerals='零一二三四五六七八九十';
const numberOf=(s:string)=>/^\d+$/.test(s)?Number(s):numerals.indexOf(s.replace('两','二'));
const groupName=/(?:组|端|班|队|名单|名册|清单|平台|版本|书单|俱乐部|周[一二三四五六日天])$/u;
const split=/[。；;！？!?\n]/u;
const taskCue=/包含关系|完整包含|完全包含|子集|交集|差集|差异|区别|独有|特有|共有|共同|都有|都列|归属|分别有|哪些(?:端|组|平台|名单|清单|人|项|功能)|哪几(?:份|个|组|端)|哪[一二两三四五六1-6](?:份|个|组|端|项)|恰好|至少|只在|只出现|经纬织谱|套色花印|嵌套色块|名单|清单/u;
const missing='请逐行写出 3 到 6 份完整清单，每行用「组名：名称、名称」的格式。';
const unknown='请核对组名和数量。可以比较全部共有、各组独有，或指定要包含的组。';

export function readGroups(lines:string[]):NamedList[]|string{
  const lists:NamedList[]=[];
  for(const [i,line] of lines.entries()){
    const group=readGroupLine(line);
    if(!group)return '请核对第 '+(i+1)+' 组。组名后需列出 1 到 12 个明确、不重复的名称，不能省略部分名单。';
    if(lists.some(l=>l.name===group.name))return '「'+group.name+'」重复出现，请先合并同一组的记录，或写出不同组名。';
    lists.push(group);
  }
  return lists;
}

// Only replace complete literal headings (including ordinal references).
// Unknown words are left in the question, so a missing group cannot quietly
// become the intersection of those that happened to match.
function markLists(q:string,lists:NamedList[]){
  const choices=lists.flatMap(({name},index)=>[name,...[String(index+1),numerals[index+1]].flatMap(n=>
    ['组','份'].map(unit=>'第'+n+unit))].map(value=>({value,name}))).sort((a,b)=>b.value.length-a.value.length);
  const used:string[]=[];
  let mask='',quantities=0,ambiguous=false;
  for(let i=0;i<q.length;){
    // A quoted title is always literal, even if it says “第三组”.
    const quoted=/^[「『“"]([^」』”"]+)[」』”"]/u.exec(q.slice(i));
    if(quoted){
      if(lists.some(l=>l.name===quoted[1])){used.push(quoted[1]);mask+='@'}
      else mask+='#';
      i+=quoted[0].length;continue;
    }
    const match=choices.find(c=>q.startsWith(c.value,i));
    if(!match){mask+=q[i++];continue}
    if(choices.some(c=>c.value===match.value&&c.name!==match.name))ambiguous=true;
    if(/^(?:\d+|[一二两三四五六七八九十])(?:个|份)?(?:组|队|班|端|平台|清单|名单)$/u.test(match.value))quantities++;
    used.push(match.name);mask+='@';i+=match.value.length;
  }
  return {names:used,mask,ambiguous,quantity:quantities>0&&quantities===used.length};
}

const subjects=/哪些(?:功能|名字|名称|工具|条目|项目|成员|人员|同学|人|项|书|内容|组|端)?|哪几(?:项|人|个|本书)|什么(?:功能|项目|内容)?|谁|有哪些|有哪几项|哪一些|哪一项/gu;
const removeQuestions=(q:string)=>q.replace(subjects,'').replace(/(?:的|(?<!所)有|是|吗|呢|了|项目|功能|名称|条目|成员|同名项|名字|人员|内容|项|人|书|各自|分别)/gu,'');

function namedIntent(mask:string,names:string[]):GroupQuery|ReadingGap|undefined{
  if(new Set(names).size!==names.length)return gap('同一组不能重复指定，也不能同时包含和排除。');
  // "A 和 B 有什么不同" asks for both sides, even when C also
  // contains one of those terms. Never guess an order for "差集".
  if(names.length===2&&/^@[和与、及]@(?:之间|间)?[，,]?(?:的|有何|有什么|有哪些|哪些|有什么样的)?(?:功能|项目|项|成员|名字|名称|条目)?(?:差异|差别|不同|区别)(?:是什么|有哪些|的|在哪里)?$/u.test(mask))
    return {lens:'pairDifference',include:names};
  if(/差集|差异|差别|不同|区别/u.test(mask))return gap('可以问两组有哪些不同，或明确指定哪一组列出、哪一组没有列出的名称。');
  const q=mask.replace(subjects,'').replace(/(功能|项目|名称|人员|成员|条目|同名项|名字|内容|[项人])/gu,'');
  const except=/^(?:在)?(@(?:[和与、及]@)*)(?:里|中)?(?:都有|有|都?列出|包含|出现)(?:了)?[、，,]?(?:但|而|在)*(@(?:[和与、及]@)*)(?:里|中)?(?:没有|未列出|没列出|不含|没有列出|没出现|未出现)(?:的|有|是|呢)*$/u.exec(q);
  if(except){
    const first=except[1].split('@').length-1;
    return {lens:'except',include:names.slice(0,first),exclude:names.slice(first)};
  }
  const core=removeQuestions(mask).replace(/(?:名单|清单|列表|名册|组中|组里)/gu,'').replace(/共$/u,'共同').replace(/^同时在/u,'在');
  if(!/^(?:(?:只|仅|仅仅)?(?:出现|列出|列)?(?:在|由)?|只|仅)?@(?:[、与和及或]@)*(?:都|共同|同时|也|中|里|上|中都|里都|才|共有|交集|独|特|独有|特有|列出|出现|包含|覆盖|支持|参加|共同点|共有的|两组|两端|两个端)*$/u.test(core)){
    if(/只在|独有|仅在|未列出|没有/.test(mask))return gap(unknown);
    return;
  }
  if(core.includes('或'))return gap('请确认是要找共同列出的名称，还是任意一组列出的名称。');
  if(/只|仅|独有|特有|才有/.test(mask))return {lens:'onlyIn',include:names};
  if(/交集|都|共同|共有|同时|列出|包含/.test(mask))return {lens:'together',include:names};
}

function itemIntent(q:string,lists:NamedList[],live:boolean){
  const where=/^(.+?)(?:出现|列|都|属于|归属)?(?:在|于)?哪([一二两三四五六1-6])(?:个|份)?(?:组|端|平台|名单|清单)(?:里|中|上)?(?:出现|列出|有)?$/u.exec(q);
  const a=/^有?(?:哪些|哪几(?:个|份)?)(?:组|端|平台|清单|名单|队|班)(?:里|中)?(?:包含|有|支持|列出|包括|出现)(?:了)?(.+)$/u.exec(q);
  const b=/^(.+?)(?:出现|列|都|属于|归属|归|出现过|所在)?(?:在|于)?(?:哪些|哪几(?:个|份)?)(?:组|端|平台|清单|名单|队|班)(?:里|中|上)?(?:出现|有|列出|出现过)?$/u.exec(q);
  const name=(where?.[1]??a?.[1]??b?.[1])?.trim();
  if(!name)return;
  const count=lists.filter(l=>l.entries.includes(name)).length;
  if(!live&&count&&where&&numberOf(where[2])!==count)
    return gap('原文中有 '+count+' 组列出了「'+name+'」，与问题中的组数不符。可以改问它出现在哪些组。');
  if(count)return {lens:'member',member:name} as const;
  return gap('清单中没有找到「'+name+'」这个完整名称，请核对原文。');
}

// Resolve complete-list references before looking for an item with the
// same name. A phrase such as "列在 A 中" needs a subject ("每一项").
function inclusionIntent(mask:string,names:string[]):GroupQuery|undefined{
  if(names.length!==1)return;
  if(/^(?:下面)?(?:哪一|哪些|哪几)(?:个|份)?(?:组|版本|清单|名单|端)(?:的每一项都列在@中|是@的子集)$/u.test(mask)||
     /^@(?:完整|完全)包含(?:哪些|哪几)(?:个|份)?(?:组|版本|清单|名单|端)$/u.test(mask))
    return {lens:'subsetOf',include:names};
  if(/^(?:哪些|哪几)(?:个|份)?(?:组|版本|清单|名单|端)(?:完整|完全)包含@$/u.test(mask)||
     /^@(?:是哪些组的子集|的全部名称都在哪些组出现)$/u.test(mask))
    return {lens:'supersetOf',include:names};
}

export function groupIntent(question:string,lists:NamedList[],live=false):GroupQuery|{lens:'source'}|ReadingGap|undefined{
  if(!question||question.length>180||question.includes('@'))return;
  const validTotal=(n:number)=>n>=3&&n<=groupLimit&&(live?lists.length<=n:n===lists.length);
  const wording=question.trim().replace(/[。？！?!；;]+$/u,'')
    .replace(/^(?:请)?(?:用|改用|换成|切换到)(?:经纬织谱|套色花印|嵌套色块)[，,]?/u,'')
    .replace(/^(?:请|帮我|我想|请帮我)?(?:只看|改看|再看|看看|看|核对|查看|列出|找出|找|标出|比较|对比|对照|显示|展示|判断)?/u,'')
    .trim();
  const raw=wording.replace(/[「」“”『』"]/gu,'').trim();
  if(/^(?:这几份清单|所有组|各组|多组清单|这些清单)?原文$/u.test(raw))return {lens:'source'};
  const request=wording.replace(/[「『“"]([^」』”"]+)[」』”"]/gu,(s,name)=>
    lists.some(row=>row.name===name||row.entries.includes(name))?'#':s);
  if(/为什么|原因|价格|费用|付费|月费|多少|人数|最快|成本|概率|效率|含义|如何|怎么|分配|安排|推荐|帮我|证明|是否真的|未提供|不完整|缺失|不支持|待确认|翻译|联网|天气|预测|写一|解释|计算|排序|并集|最多|最少|以上且|是否一定/u.test(request))return;
  // A total is a constraint, not an instruction to ignore extra lists.
  const containment=/^(?:(?:这|在这?)?([零一二两三四五六七八九十]|\d+)(?:份(?:清单|名单)?|个?(?:端|组|平台|版本|班|队))(?:中|里|之间)?[，,]?)?(?:(?:这些|各|多组|哪些|几份)?(?:组|清单|名单|版本)?(?:之间)?(?:是否)?(?:存在|有|有哪些)?包含关系|(?:哪些|哪几)(?:个|份)?(?:清单|组|版本|端)?(?:完全|完整)包含另一(?:组|份|版|端)|哪些(?:组|清单)是其他(?:组|清单)的子集)$/u.exec(raw.replace(/\s+/gu,''));
  if(containment){
    if(containment[1]&&!validTotal(numberOf(containment[1])))return gap(unknown);
    return {lens:'containment'};
  }
  if(/^(?:(?:每一?|各)(?:项|个)(?:功能|项目|名称|条目|成员)?(?:分别|都)?(?:属于|列在)哪些(?:组|端|清单|版本)(?:中)?|(?:逐项(?:查看|核对)?|各项的?|每一?项的?|这些清单的?)?归属(?:关系)?(?:是什么)?)$/u.test(raw))
    return {lens:'membership'};
  const {mask,names,ambiguous,quantity}=markLists(wording,lists);
  if(ambiguous)return gap('组名与行号不一致。请用「」括起要查的完整组名。');
  const scope=inclusionIntent(mask.replace(/\s+/gu,''),names);
  if(scope)return scope;
  const item=itemIntent(raw,lists,live);
  if(item)return item;
  // The word 三组 in “三组的交集” is a total, even for lists named
  // 一组、二组、三组. “一组和三组” still identifies two headings.
  const collective=quantity&&(names.length===1||/恰好|至少|正好|刚好/u.test(raw));
  if(collective&&/独有|特有|只在|仅在/u.test(raw)&&!/(?:每|各)/u.test(raw))
    return gap('这里的组名和组数相同。请给组名加上「」，或改问恰好出现在几组。');
  if(names.length&&!collective)return namedIntent(mask.replace(/\s+/gu,''),names);
  if(/独有|特有|只在|仅在/.test(raw)&&!/(?:各|每|一|1|单|两|三|四|五|六|[2-6])(?:个|份)?(?:组|端|边|清单|平台|名单)|各自/u.test(raw))return gap(unknown);
  let q=removeQuestions(raw.replace(/\s+/gu,''));
  // A named total ("这四份清单中") must match the evidence, whereas an
  // exact degree ("恰好两组") is a predicate on each individual item.
  const size=/^(?:这|在这?)?([零一二两三四五六七八九十]|\d+)(?:份(?:清单|名单|列表)?|个?(?:端|组|平台|队|班))(?:中|里|之?间)?[，,]?/u.exec(q);
  if(size){
    if(!validTotal(numberOf(size[1])))return gap('原文有 '+lists.length+' 组。请核对要比较的组数或补齐缺少的清单。');
    q=q.slice(size[0].length);
  }
  q=q.replace(/^同时在/u,'在');
  const total=/^在([三四五六3-6])(?:个|份)?(?:端|组|名单|清单|平台)(?:中|里|上)?(?:都)?出现$/u.exec(q);
  if(total)return validTotal(numberOf(total[1]))?{lens:'allGroups'}:gap(unknown);
  const count=/^(?:其中)?(恰好|正好|刚好|仅仅|仅|只|至少)(?:出现|同时出现|列出|列|属于|归属)?(?:在|于|被|由)?(?:其中|任意)?([零一二两三四五六七八九十]|\d+)(?:份(?:清单|名单|列表)?|个?(?:端|组|平台|队|班))(?:中|里|上)?(?:都|共同|同时|共|交集|列出|出现|包含|支持|参加|独)*$/u.exec(q);
  if(count){
    const degree=numberOf(count[2]);
    if(!degree||degree>(live?groupLimit:lists.length))return gap('给出的清单只有 '+lists.length+' 组，无法核对这个组数。');
    if((count[1]==='仅'||count[1]==='只')&&degree===1)return {lens:'unique'};
    return {lens:count[1]==='至少'?'atLeast':'exactly',degree};
  }
  q=q.replace(/^(?:这|这些)?(?:各|每一|每个|每|全部|全部的|所有|所有的|多)?(?:组|端|平台|清单|名单|列表|队|班|几份清单)?(?:中|里|之间)?/u,'');
  if(/^(?:交集|共同|共同点|共同列出|共|都|都共同|都列出|全都列出|同时出现|都出现|都包含|都支持|相同|共同具备)$/u.test(q))return {lens:'allGroups'};
  if(/^(?:独|特|各独|独特)$/u.test(q))return {lens:'unique'};
  if(/^(?:区别|差别|差异|不同|不一样|没在所有组中出现|不全相同|并非都列出|没被全部列出|未被全部列出)$/u.test(q))return {lens:'partial'};
  if(taskCue.test(raw))return gap(unknown);
}
export function groupQuestion(text:string){
  if(!text||text.length>6000||!/[：:]/u.test(text)||!split.test(text))return;
  const parts=text.split(/(?<=[。；;！？!?])|\n/u).map(s=>s.trim().replace(/^[•*]\s+|^[-+]\s+|^\d{1,2}[.、]\s*/u,'')).filter(Boolean);
  if(parts.length<3)return;
  const labelled=(s:string)=>/^.{1,18}?[：:]/u.test(s);
  const lines=parts.slice();
  let query='';
  if(!labelled(lines[0]))query=lines.shift()!;
  else if(!labelled(lines.at(-1)!))query=lines.pop()!;
  const rows=lines.filter(labelled);
  if(rows.length<2||!rows.some(s=>readGroupLine(s)))return;
  if(rows.length<3&&!(/(?:[三四五六3-6](?:份|组|端)|恰好|至少)/u.test(query)&&taskCue.test(query)))return;
  const headings=rows.map(line=>line.split(/[：:]/u)[0]);
  const grouped=headings.every(h=>groupName.test(h));
  const enumerated=rows.filter(s=>/[、,，]/u.test(s)).length;
  if(!grouped&&!enumerated&&(!query||!taskCue.test(query)))return;
  if(query&&/必须|需要具备|必要条件|场地|符合|要求|待确认|谁(?:说|提到|附带)|发言|观点|发言人|哪几句/u.test(query))return;
  if(query&&!taskCue.test(query)&&!/原文|差别|不同|哪些|哪几|未列出|都[有列]|属于|共同|一个组|共有/u.test(query))return;
  if(!query&&!grouped&&rows.filter(s=>s.includes('、')).length<2)return;
  if(!query&&rows.some(s=>/希望|支持|反对|认为|建议|我想|我喜欢|同意|担心|提议|要求|必须|未确认|[0-9]\s*(?:人|次|元)/u.test(s)))return;
  if(lines.length<3||lines.length>groupLimit||lines.length!==rows.length)return gap(missing);
  const lists=readGroups(lines);
  if(typeof lists==='string')return gap(lists);
  if(!query)return {...gap('已找到 '+lists.length+' 份清单。你想核对什么？'),prompts:[
    '每一项分别属于哪些组？','哪些项恰好出现在两组？','哪些项至少出现在两组？','哪些是各组独有的？','所有组都列出了哪些项？']};
  const target=groupIntent(query,lists);
  if(!target)return gap(unknown);
  if('action' in target)return target;
  return {lines,query,target};
}

export function groupPlan(lines:string[],query:GroupQuery,live=false,expected?:number):GroupComparison|undefined{
  const lists=readGroups(lines);
  if(typeof lists==='string')return;
  return groupFacts(lists,query,live,expected);
}
