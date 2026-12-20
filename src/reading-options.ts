/** Evidence for required features. A missing statement and an explicit
 * negative are distinct. No scores, ranks, imputation or inferred priority. */
export type Availability='present'|'absent'|'unknown';
export type Alternative={name:string;description:string};
export type RequirementCheck={term:string;state:Availability;quote?:string};
export type CheckedAlternative=Alternative & {checks:RequirementCheck[];state:Availability};
export const requirementLimit=4;
export const validRequirement=(s:unknown):s is string=>
  typeof s==='string'&&/^[\p{L}\p{N}·-]{1,16}$/u.test(s)&&
  !/或|可选|以及|并且|除非|不能|必须|需要|不得|未知|暂无|(?:^无|^不|^没有|^有)/u.test(s);
export function validRequirements(terms:unknown):terms is string[]{
  return Array.isArray(terms)&&terms.length>0&&terms.length<=requirementLimit&&
    Array.from(terms).every(validRequirement)&&new Set(terms).size===terms.length;
}

export function requirementsOf(q:string){
  if(/优先|尽量|最好|不是必须|并非必须|不一定(?:要求|必须)|不要求|不需要|不必|排除|不能|不得|禁止|低于|高于|大于|小于|超过|至少|至多|以上|以下/u.test(q))return;
  const clause=q.match(/(?:必须(?:同时)?(?:有|支持|提供|配有|具备|配备)?|硬性条件(?:是|为|[:：])?|要求(?:同时)?(?:有|支持|提供|配有|具备|配备)|(?:都|两者都)需要有|(?:把|将)?(?:筛选)?条件(?:改成|改为|换为|换成|设为)(?:有|支持|提供|配有|具备|配备)?)\s*([^，,。！？?!；;\n]{1,72})/u)?.[1];
  if(!clause||/或者|或|任选|其一|之一|至少|可替代/u.test(clause))return;
  const terms=clause.split(/(?:、|以及|并且|和|与|且|[+＋&])\s*(?:还要|要)?(?:有|支持|提供|配有|具备|配备)?/u)
    .map(x=>x.trim().replace(/^[「“『"]|[」”』"]$/gu,''));
  if(validRequirements(terms))return terms;
}

export function readAlternative(line:string):Alternative|undefined {
  if(!line||line.length>160)return;
  const s=line.trim();
  const m=/^([^:：。，,；;！？\n]{1,22})\s*[:：]\s*(.+)$/u.exec(s)??
    /^(.{1,13}?(?:馆|厅|楼|室|库|场|中心|教室|酒店|剧院|公园|影院|店|基地|团队|场地|地点|方案|套餐|版本|产品|房间|校区|空间|场馆))([^。；;!?]+[。；;]?)$/u.exec(s)??
    /^([甲乙丙丁戊己庚辛壬癸A-Z]|(?:方案|套餐|机型|场地|选项|房间)[甲乙丙丁戊己庚辛壬癸A-Z\d]{1,3})((?:没|有|可|未|提供|支持|具备|配备|不|无|的|需|含|仅).+)$/u.exec(s);
  if(!m)return;
  const name=m[1].trim(),description=m[2].trim().replace(/^的(?=.{2,})/u,'');
  if(!name||!description||/[\n，。?？；;:：,<>]|^(?:有|没有|如果|备注|时间|地点|注|说明|原文|材料|可用|未知|不支持|支持|适合|要求|必须|需要|不能|场地要求|配备)/u.test(name)||
    !/[\p{L}\p{N}]/u.test(description)||/^\d{1,2}[:：]\d{2}/u.test(description))return;
  return {name,description};
}

/** Preserve commas within a speaker's/option's evidence. Only split
 * before a new named option. Avoid parsing an unrecognised part as a row. */
export function optionLines(rows:string[]){
  return rows.flatMap(row=>{
    const parts=row.split(/([，,])/u),out:string[]=[];
    for(let i=0;i<parts.length;i+=2){
      const part=parts[i].trim();
      if(out.length&&!readAlternative(part))out[out.length-1]+=parts[i-1]+parts[i];
      else out.push(part);
    }
    return out;
  });
}

function testClause(clause:string,term:string):Availability{
  // Evaluate whole attributes only. A projector *screen* is not a projector.
  // Disjunctions, temporary faults and hedged offers need confirmation.
  const s=clause.replace(/^(?:也|并且|还|同时|且|但|已|可|目前|场内|现场|仅|是|的)/u,'').trim()
    .replace(/[。；;！]+$/u,'').trim();
  if(/暂不可用|暂时不可|暂时不能|暂不开放|不让使用|不能用|未知|不详|未写|未提|需确认|待确认|待定|不清楚|不确定|尚未确定|不一定|不保证|可能|据说|预计|计划|似乎|或者|或|如需|若|如果|只要|除非|租借|另付|额外|故障|维修|损坏|疑似|\?|？/u.test(s))return 'unknown';
  if(s===term||s==='只有'+term||s==='很'+term||s===term+'可用'||s===term+'齐全'||s===term+'正常'||s===term+'可使用')return 'present';
  if(s===term+'不可用'||s===term+'缺失'||s===term+'无法使用'||s==='不'+term||s==='不够'+term)return 'absent';
  const fact=/^(暂无|没有|缺少|不含|无|没|不支持|未提供|不提供|未配备|未配置|不具备|缺|不能提供|有|配有|备有|提供|含有|含|具备|带有|配置|配备|支持|设有|自带|可用|安装了|拥有)(.+)$/u.exec(s);
  if(!fact)return 'unknown';
  const list=fact[2].trim().split(/\s*(?:、|和|与|以及|[+＋])\s*/u);
  if(!list.includes(term)||list.some(part=>part!==term&&part.includes(term)))return 'unknown';
  return /^(?:暂|没|未|不|无|缺)/u.test(fact[1])?'absent':'present';
}
function evaluate(description:string,term:string):RequirementCheck{
  // A prerequisite can be in the previous clause. Don't promote its
  // consequent to an unconditional offer.
  if(/(?:如果|倘若|只要|只有|一旦|除非|若|须先|需先|另付|额外付|事先预约)[^。；;]*[，,]/u.test(description))
    return {term,state:'unknown'};
  const clauses=description.split(/(?:[，,。；;]|但是|但|不过|并且|而且|且|却)/u).map(s=>s.trim()).filter(s=>s.includes(term));
  if(!clauses.length)return {term,state:'unknown'};
  const states=clauses.map(clause=>testClause(clause,term));
  const state=states.every(v=>v===states[0])?states[0]:'unknown';
  return {term,state,...(state!=='unknown'?{quote:clauses[0]}:{})};
}
export function checkOptions(lines:string[],requirements:string[]):CheckedAlternative[]|undefined {
  if(!validRequirements(requirements))return;
  const out:CheckedAlternative[]=[];
  for(const line of lines){
    const row=readAlternative(line);
    if(!row||out.some(item=>item.name===row.name))return;
    const checks=requirements.map(term=>evaluate(row.description,term));
    const state=checks.some(c=>c.state==='absent')?'absent':
      checks.every(c=>c.state==='present')?'present':'unknown';
    out.push({...row,checks,state});
  }
  return out;
}
