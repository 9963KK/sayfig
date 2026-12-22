import {claimLine,readClaim} from './source-claim.js';
import {validName} from './schema.js';
import type {ReadingBlock} from './reading.js';

/** One literal statement. A correction only supersedes an active statement
 * from this same source about the same field with the specified old value. */
export type SourceClaim={source:string;field:string;value:string;replaces?:string};
export type SourceLink={from:number;to:number};
export type SourceComparison={
  field:string;
  rows:SourceClaim[];
  active:number[];
  withdrawn:number[];
  links:SourceLink[];
  /** One group per distinct active value. All positions index rows. */
  groups:{value:string;rows:number[]}[];
  status:'pending'|'agree'|'conflict';
  /** Only for three sources, each with a single unambiguous active value. */
  outlier?:number;
};
export type SourceLens='agreement'|'outlier'|'withdrawn';
export type SourceInput={
  rows:readonly SourceClaim[];
  id?:string;lens?:SourceLens|'source';form?:'register'|'clippings'|'transcript';
};

const nonempty=(s:string)=>typeof s==='string'&&s.length>0&&s===s.trim();
const problem=(i:number)=>'第 '+(i+1)+' 条';
export function reconcile(input:readonly SourceClaim[],live=false):SourceComparison|string{
  if(!Array.isArray(input)||!input.length)return '请提供两处说明同一事项的原话。';
  const open=new Map<string,Map<string,number>>();
  const rows:SourceClaim[]=[],links:SourceLink[]=[];
  for(const [i,row] of input.entries()){
    if(!row||![row.source,row.field,row.value].every(nonempty)||
        row.replaces!==undefined&&!nonempty(row.replaces))return problem(i)+'请写清来源、要核对的事项和明确的写法。';
    const {source,field,value,replaces}=row;
    if(i&&field!==rows[0].field)return problem(i)+'写的是「'+field+'」，请统一核对「'+rows[0].field+'」。';
    const values=open.get(source)??new Map<string,number>();
    if(replaces!==undefined){
      const from=values.get(replaces);
      if(from===undefined)return problem(i)+'的更正缺少依据。请先提供「'+source+'」将「'+field+'」写成「'+replaces+'」的原文。';
      if(value===replaces)return problem(i)+'更正前后的写法相同，请核对。';
      values.delete(replaces);
      links.push({from,to:i});
    }
    if(values.has(value))return problem(i)+'与「'+source+'」已有说法重复，请确认来源和内容。';
    values.set(value,i);
    open.set(source,values);
    rows.push({source,field,value,...(replaces!==undefined?{replaces}:{})});
  }
  if(!live&&open.size<2)return '目前只有一处来源。请补充另一处材料，或用公告更正查看改期过程。';
  const closed=new Set(links.map(link=>link.from));
  const active:number[]=[],withdrawn:number[]=[],values=new Map<string,number[]>();
  for(const [i,row] of rows.entries()){
    if(closed.has(i)){withdrawn.push(i);continue}
    active.push(i);
    if(!values.has(row.value))values.set(row.value,[]);
    values.get(row.value)!.push(i);
  }
  const groups=Array.from(values,([value,rows])=>({value,rows}));
  const outlier=!live&&active.length===3&&open.size===3&&groups.length===2?
    groups.find(g=>g.rows.length===1)?.rows[0]:undefined;
  return {field:rows[0].field,rows,active,withdrawn,links,groups,
    status:live?'pending':groups.length===1?'agree':'conflict',...(outlier!==undefined?{outlier}:{})};
}

/** Literal comparison only. No majority vote or implicit source priority. */
export function compareSources(rows:readonly SourceClaim[]):SourceComparison|undefined{
  const result=reconcile(rows);
  if(typeof result!=='string')return result;
}

function roundTrips(row:SourceClaim){
  const decoded=readClaim(claimLine(row));
  return decoded?.source===row.source&&decoded.field===row.field&&decoded.value===row.value&&decoded.replaces===row.replaces;
}

/** Produce canonical, replayable rows for a host that already has the evidence. */
export function sourceBlock(input:SourceInput):ReadingBlock|undefined{
  if(!input||!Array.isArray(input.rows)||input.rows.length>12||
    input.id!==undefined&&!validName(input.id))return;
  const {rows,id,lens='agreement',form}=input;
  const facts=compareSources(rows);
  if(!facts||!rows.every(roundTrips)||
    !['agreement','outlier','withdrawn','source'].includes(lens)||lens==='outlier'&&facts.outlier===undefined||
    form!==undefined&&(lens==='source'?form!=='transcript':!['register','clippings'].includes(form))||
    form==='register'&&new Set(rows.map(r=>r.value)).size>4)return;
  return {type:'reading',subject:'sources',...(id?{id}:{}),lens,...(form?{form}:{}),
    items:rows.map(row=>({text:claimLine(row)}))};
}
