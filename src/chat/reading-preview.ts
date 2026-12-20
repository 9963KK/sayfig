import { readingDraft } from '../material.js';

/** Only explicit counts can reserve space. "First and last sentence",
 * ranges and "at least" are not totals. No placeholder is a reading row. */
export function plannedRows(q:string){
  const subject=readingDraft(q);
  if(!subject||/至少|至多|最多|不超过|以内|以上|以下|大约|左右|不少于|多于|少于|[二两三四五六七八\d]\s*(?:到|至|~|～|[-–—])\s*[二两三四五六七八\d]/u.test(q))return;
  const pattern=subject==='passage'?/(?<![第前后最零一二两三四五六七八九十\d])([二两三四五六七八2-8])\s*句/gu:
    /(?<![第前后最零一二两三四五六七八九十\d])([二两三四五六七八2-8])\s*场/gu;
  const matches=[...q.matchAll(pattern)];
  if(matches.length!==1)return;
  const n=matches[0][1],count=Number(n)||(n==='两'?2:'〇一二三四五六七八'.indexOf(n));
  if(count<2||count>8)return;
  return {subject,count};
}

export function emptyReading(plan:NonNullable<ReturnType<typeof plannedRows>>){
  const figure=document.createElement('figure');
  figure.className='sf-reading rd-writing';
  const caption=document.createElement('h3');
  caption.textContent=plan.subject==='passage'?'等第一句写好…':'等第一场安排…';
  const tray=document.createElement('div');
  tray.className=plan.subject==='passage'?'rd-panels':'rd-times';
  tray.setAttribute('aria-hidden','true');
  for(let i=0;i<plan.count;i++){
    const card=document.createElement('div');
    card.append(document.createElement('i'));
    const number=document.createElement('small');
    number.textContent=plan.subject==='passage'?'第 '+(i+1)+' 句':'第 '+(i+1)+' 场';
    card.append(number);tray.append(card);
  }
  const note=document.createElement('small');
  note.textContent='按提问预留位置，内容到达后逐条绘制。';
  figure.append(caption,tray,note);
  return figure;
}
