// Reconstruct each quote from the visible layout. The expected statements
// and the superseded row positions are handwritten, independent of Sayfig.
import {checkLayout} from './layout-browser.mjs';

const sample=(entries,withdrawn=[],field='集合地点')=>({
  rows:entries.map(([source,value,replaces])=>({source,field,value,...(replaces?{replaces}:{})})),
  withdrawn
});
const inputs=[
  sample([['官网','周五'],['海报','周六'],['邀请函','周五']],[],'开幕日期'),
  sample([['甲','北门'],['乙','南门'],['甲','东门','北门'],['甲','南门','东门']],[0,2]),
  sample([['报名页','旧址'],['确认邮件','新址'],['报名页','新址']]),
  sample([['会务组发送给参会人员的补充说明','博物馆旧楼一层北侧入口'],
    ['会场外墙的临时公告','博物馆新楼一层入口'],['工作人员','植物园长廊'],
    ['InfoDeskAtTheMainStation','MuseumReceptionDesk']],[],'第一次参观活动的集合地点'),
  sample([['议程','14:00'],['邀请函','14:00']],[],'会议时间'),
  sample(Array.from({length:12},(_,i)=>['现场公告'+(i+1),['展厅','长廊','东门'][i%3]]))
];

await checkLayout(inputs,async({inputs,widths})=>{
  await document.fonts.ready;
  const host=document.querySelector('main'),m=Sayfig.mountMessage(host,{controls:false});
  const scores={},failures={};
  const box=el=>el.getBoundingClientRect();
  const center=el=>(box(el).left+box(el).right)/2;
  const check=(key,ok,detail)=>{
    const score=scores[key]??=[0,0];
    score[1]++;
    if(ok)score[0]++;
    else failures[key]??=detail;
  };
  for(const [caseId,{rows,withdrawn}] of inputs.entries())for(const form of ['register','clippings']){
    const block=Sayfig.sourceBlock({rows,form});
    if(!block)throw Error('Rejected source test '+caseId);
    m.render({blocks:[block]});
    m.board.setAttribute('data-first-look','');
    for(const width of widths){
      const id={caseId,form,width};
      host.style.width=width+'px';
      const frame=m.board.shadowRoot.querySelector('.sf-reading');
      const records=[...frame.querySelectorAll('[data-record]')];
      const headers=[...frame.querySelectorAll('.rd-register-head b+b,.rd-clippings h4')];
      const overflow=[...frame.querySelectorAll('h3,h4,div,b,section,figcaption,small')].find(el=>
        box(el).width>0&&((el.clientWidth>0&&el.scrollWidth>el.clientWidth+1)||
          box(el).right>box(frame).right+1||box(el).left<box(frame).left-1));
      check('fit',host.scrollWidth<=width+1&&!overflow,{...id,overflow:overflow?.outerHTML.slice(0,135)});
      const active=rows.filter((row,i)=>!withdrawn.includes(i));
      const visible=form==='clippings'?active:rows;
      check('complete',headers.length===new Set(visible.map(v=>v.value)).size&&records.length===rows.length,id);
      check('currentGroups',headers.filter(h=>!getComputedStyle(h).textDecorationLine.includes('line-through')).length===
        new Set(active.map(r=>r.value)).size,id);
      for(const [i,{source,value}] of rows.entries()){
        const row=records.find(el=>el.dataset.record===String(i));
        if(!row)throw Error('Missing record '+i);
        const label=row.querySelector('b'),mark=row.querySelector('i');
        const detail={...id,i,source,value};
        const found=headers.filter(h=>form==='register'?
          mark&&box(mark).width>=10&&Math.abs(center(mark)-center(h))<1:
          center(row)>=box(h).left&&center(row)<=box(h).right&&box(h).bottom<=box(row).top+1&&
            box(h.parentElement).bottom>=box(row).bottom-1);
        if(form==='clippings'&&withdrawn.includes(i)){
          const replacement=rows.slice(i+1).find(r=>r.source===source&&r.replaces===value);
          check('changeByPosition',found.length===0&&row.querySelector('del')?.textContent===value&&
            row.querySelector('ins')?.textContent===replacement?.value&&
            box(row.querySelector('del')).right<box(row.querySelector('ins')).left&&
            headers.every(h=>box(h.parentElement).bottom<=box(row).top),detail);
        }else check('valueByPosition',found.length===1&&found[0].textContent===value,detail);
        check('source',label?.textContent===source&&box(label).width>0&&box(label).height>0,detail);
        const old=getComputedStyle(label).textDecorationLine.includes('line-through');
        check('correction',old===withdrawn.includes(i)&&old===(row.querySelector('small')?.textContent==='已更正'),detail);
        check('separation',!records.some(r=>r!==row&&box(r).right>box(row).left+.5&&box(r).left<box(row).right-.5&&
          box(r).bottom>box(row).top+.5&&box(r).top<box(row).bottom-.5),detail);
      }
    }
  }
  m.destroy();
  return {scores,failures};
});
