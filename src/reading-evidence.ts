import { esc } from './text.js';
import {groupInclusion} from './groups.js';
import {rateLabels} from './rates.js';
import { intervalLabel, rainPlace, type ReadingPlan } from './reading.js';

export type ReadingEvidence={row:number;line:string;detail:string;related:number[]};
/** A trace is limited to the current question and the original row indices.
 * In particular A overlaps B and B overlaps C does not connect A to C. */
export function readingEvidence(p:ReadingPlan,row:number):ReadingEvidence|undefined{
  if(!p.recommendation||p.lens==='source'||!Number.isInteger(row)||!p.lines[row])return;
  const line=p.lines[row];
  let detail='',related:number[]=[];
  if(p.sources){
    const {rows,links,active}=p.sources,r=rows[row];
    const from=links.find(l=>l.to===row)?.from,to=links.find(l=>l.from===row)?.to;
    detail=r.source+'将「'+r.field+'」写作「'+r.value+'」。';
    if(from!==undefined){related.push(from);detail+='更正了第 '+(from+1)+' 条。'}
    if(to!==undefined){related.push(to);detail+='已被同一来源的第 '+(to+1)+' 条更正。'}
    if(to===undefined){
      const peers=active.filter(i=>i!==row&&rows[i].value===r.value);
      related.push(...peers);
      if(peers.length)detail+='当前写法与第 '+peers.map(i=>i+1).join('、')+' 条相同。';
    }
  }else if(p.rates){
    const {kind,rows}=p.rates,labels=rateLabels(kind),r=rows[row];
    detail=labels.count+' '+r.count+' 人，'+labels.base+' '+r.base+' 人。'+
      (r.base?labels.rate+' = '+r.count+' ÷ '+r.base+' '+(r.percent.startsWith('≈')?'':'= ')+r.percent+'。':
        '分母为 0，'+labels.rate+'无法计算。');
  }else if(p.events){
    const e=p.events[row];
    if(p.lens==='rain'){
      const place=rainPlace(e);
      if(place)related=p.events.flatMap((a,i)=>rainPlace(a)===place?[i]:[]);
      detail=place?'雨天地点为'+place+'。':e.rain==='cancel'?'原文明确写了取消。':
        e.rain==='stay'?'活动照常，地点没有写明。':'无法从原文确认雨天安排。';
    }else{
      const shared=p.shared?.filter(s=>s.rows.includes(row))??[];
      related=shared.flatMap(s=>s.rows);
      detail=shared.map(s=>intervalLabel(s)+' 与'+s.rows.filter(i=>i!==row).map(i=>p.events![i].name).join('、')+
        (s.place?'共用'+s.place:'时间重叠')).join('。');
      if(!detail)detail=p.missing?.includes(row)?p.lens==='wetOverlap'?'安排尚未确认。':'缺少已确认的场地。':p.rain&&e.rain==='cancel'?'雨天已取消。':
        p.lens==='overlap'||p.lens==='wetOverlap'?'与其他已知场次没有重叠。':'没有查到同时共用场地的记录。';
    }
  }else if(p.groups){
    const data=p.groups;
    if(p.lens==='containment'||p.lens==='subsetOf'||p.lens==='supersetOf'){
      const {equal,inside,outside}=groupInclusion(data,row);
      const label=(ids:number[])=>ids.map(i=>'「'+data.lists[i].name+'」').join('、');
      related=[...equal,...inside,...outside];
      if(equal.length)detail+='与'+label(equal)+'列出的名称相同。';
      if(inside.length)detail+='包含'+label(inside)+'列出的全部名称。';
      if(outside.length)detail+='本组的每一项都列在'+label(outside)+'中。';
      if(!detail)detail='与其他组没有完整包含关系。';
    }else if(p.lens==='pairDifference'){
      const pair=data.query.include!;
      related=data.lists.flatMap((l,i)=>pair.includes(l.name)?[i]:[]);
      const extra=data.matches.map(i=>data.items[i]).filter(item=>item.positions[row]!==null);
      detail=!related.includes(row)?'此组仅供参照，未参与本次比较。':
        extra.length?'与另一组相比，多列了'+extra.map(t=>t.name).join('、')+'。':'这一组的名称，另一组也都列出了。';
    }else{
      const selected=data.matches.map(i=>data.items[i]).filter(item=>item.positions[row]!==null);
      related=selected.flatMap(item=>item.members);
      detail=selected.length?'这一组列出的匹配项有'+selected.map(t=>t.name).join('、')+'。':'这一组没有匹配项。';
    }
  }else if(p.comparison){
    const items=p.comparison.items.filter(x=>x.positions[row]!==null);
    const common=items.filter(x=>x.group==='both').map(x=>x.name);
    related=common.length?[1-row]:[];
    detail=common.length?'另一份清单也列出了'+common.join('、')+'。':'另一份清单没有同名项。';
  }else if(p.options){
    const status={present:'有',absent:'明确缺少',unknown:'待确认'};
    detail=p.options[row].checks.map(c=>c.term+' · '+status[c.state]+(c.quote?'（'+c.quote+'）':'')).join('，');
  }else if(p.revisions){
    const r=p.revisions[row];
    related=row?[row-1]:[];
    detail=(r.released?'通知发布于'+r.released+'。':'')+r.event+(r.replaces?'从'+r.replaces+'改为':'原定于')+r.when+'。';
  }else if(p.directions){
    const d=p.directions;
    const m=p.lens==='around'?d.links.find(l=>l.row===row):d.landmarks[row];
    if(!m)return;
    const inverse=p.lens==='around'&&d.links.some(l=>l.row===row&&l.reversed);
    detail=(inverse?'交换参照点，方向反转。':'')+m.place+'在'+m.reference+m.bearing+'侧。';
  }else if(p.speeches){
    const s=p.speeches[row];
    related=p.speeches.flatMap((v,i)=>v.speaker===s.speaker?[i]:[]);
    detail=s.condition?'明确提到的前提是「'+s.condition+'」。':'本条没有标出明确前提。';
  }else if(p.lens==='echo'&&p.occurrences){
    const n=p.occurrences[row].length;
    if(n)related=p.selected;
    const cue=p.scenes?.[row]?.word;
    detail='这句中「'+p.motif+'」出现 '+n+' 次。'+(p.form==='scroll'?'这座山的高度对应 '+p.counts![row]+' 个字。':
      cue?'画面取自原句里的「'+cue+'」。':'此处用抽象色块，不推测具体场景。');
  }else if(p.counts){
    detail='按字母、汉字和数字计，共 '+p.counts[row]+' 字。';
  }
  return {row,line,detail,related:[...new Set(related)].filter(i=>i!==row)};
}

export function record(p:ReadingPlan,i:number){
  const base=`data-record="${i}"${p.selected.includes(i)?' data-hit=""':''}`;
  const note=readingEvidence(p,i);
  if(!note)return base;
  const source=(p.origin==='draft'?'草稿第 ':'原文第 ')+(i+1)+' 条 · '+note.line;
  return base+` role="button" tabindex="0" aria-pressed="false" aria-label="核对${esc(source)}" data-original="${esc(source)}" data-note="${esc(note.detail)}" data-related="${note.related.join(' ')}"`;
}

export function bindReading(root:HTMLElement){
  function choose(e:Event){
    const target=e.target as Element;
    const figure=target?.closest<HTMLElement>('.sf-reading');
    if(!figure)return;
    const key=(e as KeyboardEvent).key;
    if(key&&!['Enter',' ','Escape'].includes(key))return;
    const rail=target.closest<HTMLElement>('[data-rail]')?.dataset.rail;
    const rows=Array.from(figure.querySelectorAll<HTMLElement>('[data-record][tabindex]'));
    const node=rail===undefined?target.closest<HTMLElement>('[data-record][tabindex]'):rows.find(r=>r.dataset.record===rail);
    if(!node)return;
    if(!key&&document.getSelection()?.toString())return;
    if(key)e.preventDefault();
    const on=key!=='Escape'&&node.ariaPressed!=='true';
    const linked=on?node.dataset.related?.split(' '):undefined;
    for(const row of rows){
      row.ariaPressed=String(on&&row===node);
      row.toggleAttribute('data-linked',!!linked?.includes(row.dataset.record!));
    }
    for(const bar of figure.querySelectorAll<HTMLElement>('[data-rail]'))
      bar.toggleAttribute('data-linked',on&&(bar.dataset.rail===node.dataset.record||!!linked?.includes(bar.dataset.rail!)));
    const output=figure.querySelector('output');
    if(!output)return;
    if(on&&node.dataset.term){
      const name=node.dataset.term;
      output.textContent=node.dataset.original??'';
      for(const row of figure.querySelectorAll<HTMLElement>('[data-list]')){
        output.append('\n');
        // Highlight only a whole entry. A name in the heading or as part
        // of a longer name is not a match.
        const line=row.textContent??'';
        const prefix=line.match(/^[^:：]+[:：]/u)?.[0]??line.match(/^.+?有/u)?.[0]??'';
        output.append(prefix);
        for(const part of line.slice(prefix.length).split(/([、，,。；;])/u)){
          if(part.trim()!==name){output.append(part);continue}
          const mark=document.createElement('mark');
          mark.textContent=part;
          output.append(mark);
        }
      }
    }else output.textContent=on?node.dataset.original+'\n'+node.dataset.note:'';
  }
  root.addEventListener('click',choose);
  root.addEventListener('keydown',choose);
}
