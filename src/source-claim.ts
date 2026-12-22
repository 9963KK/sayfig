import type {SourceClaim} from './sources.js';

export const fieldName=String.raw`[^\s：:，,。]{0,14}?(?:时间|日期|地点|会场|集合点|入口|负责人|截止日)`;
const plain=new RegExp('^('+fieldName+')\\s*(?:为|是|在|[：:])\\s*(.+)$','u');
const correction=new RegExp('^('+fieldName+')\\s*(?:从|由)\\s*(.+?)\\s*(?:改为|改到|更正为)\\s*(.+)$','u');
export const named=/^([^：:]{1,26}?)(更正)?\s*[：:]\s*(.+)$/u;

const valid=(s:string)=>s===s.trim()&&/^[\p{L}\p{N}·_《》][\p{L}\p{N} _·《》./:：-]{0,23}$/u.test(s);
const uncertain=/(?:可能|或|还是|不清楚|不确定|未定|待定|暂定|拟定|未知|听说|据说|尚未|暂无|预计|不详|传闻|另行通知|以.+为准|没有(?:日期|时间|说明)|(?:待|未)(?:确认|核实|提供|说明|注明|通知|公布)|(?:改|更正)为)/u;
function literalClaim(row:SourceClaim){
  return valid(row.source)&&!/[：:]|更正$/.test(row.source)&&valid(row.field)&&!/[：:]/.test(row.field)&&
    valid(row.value)&&!uncertain.test(row.value)&&
    (row.replaces===undefined||valid(row.replaces)&&!uncertain.test(row.replaces));
}
export function claimLine({source,field,value,replaces}:SourceClaim){
  return source+(replaces?'更正':'')+'：'+field+'：'+(replaces?replaces+' → ':'')+value+'。';
}

const literal=(s:string)=>s.trim().replace(/[。；;]$/u,'').trim();
export function readClaim(line:string):SourceClaim|undefined{
  const parts=named.exec(literal(line));
  if(!parts)return;
  const [,name,changed,text]=parts;
  // Canonical data separates the field with a colon. A time such as
  // 14:30 in a natural-language value is not a field separator.
  const typed=/^([^：:]{1,24})[：:]\s*(.+)$/u.exec(text);
  let row:SourceClaim|undefined;
  if(changed){
    const match=correction.exec(text);
    const pair=typed?.[2].split(/\s*→\s*/u);
    if(match)row={source:name.trim(),field:match[1],replaces:match[2].trim(),value:match[3].trim()};
    else if(typed&&pair?.length===2)row={source:name.trim(),field:typed[1].trim(),replaces:pair[0],value:pair[1]};
  }else{
    const natural=plain.exec(text);
    // Field names supplied by a host can themselves contain e.g. “地点是”.
    // Keep the full field, except when the first colon belongs to a clock.
    const clock=natural&&/^[^：:]*\d[：:]\d{2}/u.test(natural[2]);
    const match=typed&&!clock?typed:natural;
    if(match)row={source:name.trim(),field:match[1].trim(),value:match[2].trim()};
  }
  return row&&literalClaim(row)?row:undefined;
}
