import {readClaim,named,fieldName} from './source-claim.js';
import {reconcile,type SourceClaim,type SourceComparison,type SourceLens} from './sources.js';
import {revisionChain} from './reading-revision.js';
import type {ReadingGap} from './reading-goal.js';

const vocabulary=new RegExp('^'+fieldName+'$','u');
const gap=(reason:string):ReadingGap=>({subject:'sources',action:'clarify',reason});
export function sourceFacts(lines:string[],live=false){
  const claims:SourceClaim[]=[];
  for(const [i,line] of lines.entries()){
    const row=readClaim(line);
    if(!row)return '请核对第 '+(i+1)+' 条的来源、事项和明确写法。更正须写清同一来源原来的说法。';
    claims.push(row);
  }
  return reconcile(claims,live);
}

export function sourceIntent(q:string,facts:SourceComparison,live=false):SourceLens|'source'|ReadingGap|undefined{
  if(!q||q.length>180)return;
  let query=q.replace(/\s+/gu,'').replace(/[，。？！?!；;]+$/u,'')
    .replace(/^(?:请)?(?:用|换成|切换到|改用)(?:对位表|剪报栏)[，,]?/u,'');
  if(/^(?:请)?(?:查看|核对|看)?(?:这些来源|各来源|这组来源)?原文$/u.test(query))return 'source';
  if(/为什么|权威|多数|投票|原因|可靠|谁对|谁错|该信|应该相信|谁说得对|猜测|预测/.test(query))
    return {subject:'sources',action:'text',reason:'原文只能核对各处的写法和更正关系，无法据此判断哪个来源更可信。'};
  // Strip only the field supported by the records. A different field must
  // remain visible to the grammar so changing the question cannot reuse it.
  const field=facts.field.replace(/\s+/gu,'');
  query=query.replace(/[「」]/gu,'').replace('关于'+field,'').replace(field,'');
  const focus=query.replace(/^(?:请)?(?:查看|找出|核对|只看|看|标出|查)?/u,'');
  const previous=focus.replace(/^(?:哪些|哪一?|哪几)?(?:条|份)?(?:的)?(?:原始?|旧)?(?:记录|说法|写法|消息)?/u,'');
  if(/^(?:已经|已)?被?(?:明确)?(?:更正|改正|替代|更正过|更正记录|更正项)(?:了|的|的记录)?$/u.test(previous))
    return 'withdrawn';
  const other=focus.replace(/^(?:哪一?|谁)(?:份|家|处|个)?(?:来源|材料|公告|通知|说法)?(?:的写法|的说法|写的|的)?/u,'');
  if(focus==='单独的写法'||(other!==focus&&
    /^(?:和|与)?(?:另外|另|其他|其余)?(?:两|2)(?:处|份|个|家)(?:来源)?(?:写的|写法|说法)?(?:不一样|不同|不一致|有差异)$/u.test(other))){
    if(!live&&facts.outlier===undefined)return gap('需要三处各有一种当前写法，并且其中两处相同，才能找出单独的一处。');
    return 'outlier';
  }
  const count=/([两一二三四五六七八九十]+|\d+)(?:份|处|家|个来源)/u.exec(query);
  if(count&&!live){
    const written=['','一','二','三','四','五','六','七','八','九','十','十一','十二'];
    const n=/^\d+$/u.test(count[1])?Number(count[1]):written.indexOf(count[1].replace('两','二'));
    if(n!==new Set(facts.rows.map(row=>row.source)).size)return gap('来源数量和提问不一致，请核对要比较的材料。');
  }
  const rest=query.replace(/^(?:请|帮我)?(?:比较|对比|对照|核对|查看|检查|确认|只看|看|找出)?/u,'')
    .replace(/^(?:这|各|所有)?(?:[两一二三四五六七八九十\d]+(?:份|处|家|个(?=来源)))?(?:材料|来源|公告|通知|说法|记录|信息|处)?/u,'')
    .replace(/^(?:给出的|写的|的)?(?:写法|说法|内容|信息)?(?:现在|目前|仍然|仍|还)?/u,'');
  if(/^(?:能|可以|是否|有无|有没有|有|存在|还有|是否有)?(?:确定|确认|一致|相同|一样|冲突|分歧|不一致|矛盾|不同|差异|出入|对得上)?(?:吗|呢|了)?$/u.test(rest)&&
      /核对|比较|对比|对照|分歧|一致|相同|一样|冲突|矛盾|不同|差异|确定|确认|出入|对得上/u.test(query))return 'agreement';
  if(/时间|日期|截止日/u.test(facts.field)&&/^(?:现在)?(?:到底|究竟)?(?:哪天|哪一天|周几|几点)(?:开幕|开始|集合|报到|截止|开会|见面)?$/u.test(query))return 'agreement';
}

const sourceCue=new RegExp(String.raw`^[^：:。\n]{1,26}[：:]\s*`+fieldName,'u');
export function sourceQuestion(question:string){
  if(!/[：:]/u.test(question)||question.length>6000)return;
  const lines=(question.match(/[^。；;！？!?\n]+[。；;！？!?]*/gu)??[]).map(s=>s.trim()).filter(Boolean);
  if(lines.length<2||!lines.some(s=>sourceCue.test(s)))return;
  // Require identifiable evidence from at least two labelled lines, or
  // one clear statement and a second attempted source. Preserve every row.
  if(lines.filter(s=>named.test(s)).length<2||!lines.some(s=>{
    const row=readClaim(s);
    return row&&vocabulary.test(row.field);
  }))return;
  let query='';
  if(!named.test(lines[0]))query=lines.shift()!;
  else if(!named.test(lines.at(-1)!))query=lines.pop()!;
  if(revisionChain(lines))return; // One explicit series of amendments has its own reader.
  if(lines.length>12||lines.some(s=>s.length>160))return gap('请提供 2 到 12 条来源记录，每条最多 160 字。');
  const facts=sourceFacts(lines);
  if(typeof facts==='string')return gap(facts);
  if(!query)return {...gap('已找到多处关于「'+facts.field+'」的说法。你想核对什么？'),
    prompts:['各来源的写法一致吗？',...(facts.outlier!==undefined?['哪一份和另外两份不同？']:[]),'哪些原记录已被更正？']};
  const task=sourceIntent(query,facts);
  if(!task)return gap('这些记录可以核对「'+facts.field+'」的写法和更正关系。请确认要比较的事项。');
  if(typeof task==='object')return task;
  return {lines,lens:task,query};
}

export function sourceResult(facts:SourceComparison,lens:SourceLens){
  if(lens==='withdrawn'){
    const summary=facts.links.map(({from,to})=>'第 '+(from+1)+' 条由同一来源的第 '+(to+1)+' 条更正。').join('');
    return {selected:facts.withdrawn,summary:summary||'材料中没有明确的更正。同一来源后写的内容也可能与前文并存。'};
  }
  if(lens==='outlier'){
    const i=facts.outlier!,row=facts.rows[i];
    return {selected:[i],summary:'只有「'+row.source+'」写的是「'+row.value+'」。请向发布方确认。'};
  }
  const summary=facts.status==='agree'?'各处目前都将「'+facts.field+'」写作「'+facts.groups[0].value+'」。':
    '「'+facts.field+'」仍有 '+facts.groups.length+' 种写法。'+
    (facts.groups.length<=3?facts.groups.map(group=>group.rows.map(i=>facts.rows[i].source).join('、')+'写「'+group.value+'」').join('，')+'。':'');
  return {selected:facts.active,summary};
}
