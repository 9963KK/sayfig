// Run after npm run build. Measures the real masked figures, never reader
// comprehension or beauty. Change the widths to match a particular chat host.
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const widths=[264,318,418,834];
const bundle=await build({stdin:{
  contents:`import {evaluations} from './demo/catalog/evaluation-sets.mjs';
    import {drawEvaluation} from './demo/catalog/evaluation-drawing.mjs';
    window.trials={evaluations,drawEvaluation};`,
  resolveDir:fileURLToPath(new URL('../',import.meta.url))
},bundle:true,write:false});
const executablePath=process.env.CHROME_PATH||['/usr/bin/chromium','/snap/bin/chromium','/usr/bin/google-chrome'].find(existsSync);
const browser=await chromium.launch({executablePath,timeout:90000,args:['--disable-dev-shm-usage']});
try{
  const page=await browser.newPage({viewport:{width:1250,height:1360},reducedMotion:'reduce',colorScheme:'dark',locale:'zh-CN'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(/^https?:/,route=>route.abort());
  await page.setContent(`<!doctype html><style>
    body{margin:0;background:#fffefa;--offset:114px;color-scheme:light;font:15px/1.6 Arial,"Noto Sans CJK SC",sans-serif}
    main{overflow-wrap:anywhere}.legend{font-size:13px}
  </style><main></main>`);
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const result=await page.evaluate(async widths=>{
    const {evaluations,drawEvaluation}=window.trials;
    const host=document.querySelector('main'),issues=[],counts={};
    const visible=e=>e.getBoundingClientRect().width>1&&e.getBoundingClientRect().height>1;
    await document.fonts.ready;
    function inspect(width,set,item,form){
      const warn=(issue,labels=[])=>issues.push({id:item.id,form,width,issue,labels});
      host.style.width=width+'px';
      const view=drawEvaluation(host,item,form,{blind:true});
      const root=view.board.shadowRoot;
      if(host.scrollWidth>host.clientWidth+1)warn('horizontal overflow');
      if(!root.querySelector('svg,.rd-matrix,.rd-flat,.rd-upright,.rd-rates,.rd-clippings,.rd-register,.rd-nest'))warn('missing drawing');
      if(!view.board.inert||[...root.querySelectorAll('figcaption strong')].some(visible))warn('answer exposed');
      const texts=[...root.querySelectorAll('.sf-structure svg text,.edition svg text,.rd-axis time,.rd-label b,.rd-arches [data-record] b,.rd-leaves [data-record] b,.rd-rate-name b,.rd-register b,.rd-clippings b,.rd-clippings h4')].filter(visible);
      if(item.block.subject==='groups')texts.push(...[...root.querySelectorAll('.rd-weave b,.rd-seals b,.rd-layer h4,.rd-layer b')].filter(visible));
      const labels=texts.map(t=>t.textContent);
      if(item.block.subject==='groups'){
        // Answer from the visible knots / filled petals, without matches,
        // positions, aria labels, the caption or the selection underline.
        const legend=[...root.querySelectorAll('.rd-warp b span,.rd-seal-key b')].map(e=>e.textContent);
        const names=[...root.querySelectorAll('.rd-weave [data-record]>b,.rd-print-row b,.rd-block-terms b')];
        const turn=p=>{
          const {a,b}=p.getScreenCTM();
          return Math.round(Math.atan2(b,a)*legend.length/(2*Math.PI)+legend.length)%legend.length;
        };
        const owner=new Map();
        for(const name of names){
          if(!visible(name)||getComputedStyle(name).textDecorationLine!=='none')warn('missing or cued name',[name.textContent]);
          if(form==='nest'){
            const t=name.getBoundingClientRect();
            const layers=[...root.querySelectorAll('.rd-layer')].filter(box=>{
              const r=box.getBoundingClientRect();
              return r.left<t.left&&r.top<t.top&&r.right>t.right&&r.bottom>t.bottom;
            });
            owner.set(name.textContent,layers.map(l=>l.querySelector('h4').textContent));
            continue;
          }
          const cells=[...name.parentElement.querySelectorAll(':scope>span')];
          const marks=[...(name.closest('section')?.querySelectorAll('path[data-petal]')??[])];
          const ids=form==='weave'?cells.flatMap((cell,i)=>cell.querySelector('svg')&&visible(cell.querySelector('svg'))?[i]:[]):
            marks.filter(p=>visible(p)&&getComputedStyle(p).fill!=='none').map(turn);
          owner.set(name.textContent,ids.map(i=>legend[i]));
        }
        const answers=item.choices.filter(name=>{
          if(set.task==='groupnest'){
            const rows=[...owner.values()].filter(names=>names.includes(name));
            return rows.length>0&&rows.every(names=>names.includes(item.anchor));
          }
          const hits=owner.get(name)??[];
          if(set.task==='groups')return hits.length===2;
          if(set.task==='groupmember')return owner.get(item.block.member)?.join('、')===name;
          return hits.includes(item.block.include[0])&&!hits.includes(item.block.exclude[0]);
        });
        if(answers.length!==1||answers[0]!==item.answer)warn('wrong membership',answers);
      }
      if(set.task==='sources'){
        const placed=[];
        for(const el of root.querySelectorAll('[data-record]')){
          const name=el.querySelector('b');
          if(!visible(name))warn('missing source',labels);
          if(getComputedStyle(name).textDecorationLine.includes('line-through'))continue;
          const mark=form==='register'?el.querySelector('i'):el.closest('section');
          if(!mark||!visible(mark)){warn('source without mark',labels);continue}
          const box=mark.getBoundingClientRect();
          placed.push({name:name.textContent,pos:form==='register'?Math.round(box.left+box.width/2):[box.left,box.top].join('/')});
        }
        const single=placed.filter(a=>placed.filter(b=>a.pos===b.pos).length===1);
        if(placed.length!==3||single.length!==1||single[0]?.name!==item.answer)warn('ambiguous source group',labels);
      }
      if(set.task==='rates'){
        const exposed=[...root.querySelectorAll('.rd-rate-name small,.rd-measure b')]
          .some(el=>visible(el)&&getComputedStyle(el).visibility==='visible');
        if(exposed)warn('numeric cue');
        // Recover the answer from the length of the rendered rate marks
        // alone, without the renderer's values, selected indices or CSS flags.
        const axis=form==='spread'?'width':'height';
        const marks=texts.map(t=>({
          name:t.textContent,
          size:t.closest('[data-record]')?.querySelector('[data-metric=rate] [data-mark]')?.getBoundingClientRect()[axis]
        })).sort((a,b)=>b.size-a.size);
        if(marks.length!==item.lines.length||marks.some(m=>!m.size)||marks[0].name!==item.answer||
          marks[0].size-marks[1].size<1)warn('rate not legible from geometry',labels);
      }
      if(set.task==='lists'){
        const lists=item.lines.map(line=>line.split('：')[1].replace(/。$/u,'').split('、'));
        const expected=new Set(lists.flat());
        if(labels.length!==expected.size||[...expected].some(s=>!labels.includes(s)))warn('missing or duplicated list item',labels);
        for(const label of texts){
          const name=label.textContent,record=label.closest('[data-record]');
          const sides=lists.map(row=>row.includes(name));
          const group=sides.every(Boolean)?'both':sides[0]?'first':'second';
          if(form==='arches'&&record.closest('[data-zone]')?.dataset.zone!==group)warn('wrong arch',[name]);
          if(form==='leaves'){
            const leaves=[...record.querySelectorAll('[data-leaf]')].filter(visible);
            if(leaves.length!==sides.filter(Boolean).length||leaves.some(e=>!sides[Number(e.dataset.leaf==='second')]))warn('wrong leaf',[name]);
          }
        }
      }
      if(set.task==='change'&&(view.compositions[0].selected.length||labels.some(t=>/[0-9]/.test(t))))warn('numeric cue');
      if(item.block.type==='diagram'){
        for(const {label} of item.block.nodes)if(!labels.includes(label))warn('missing node',[label]);
      }
      if(set.task==='options'&&[...root.querySelectorAll('.rd-status i')].filter(visible).length!==item.block.items.length*item.block.requirements.length)
        warn('missing condition');
      const bounds=texts.map(t=>t.getBoundingClientRect());
      bounds.forEach((a,i)=>{
        if(a.left<-.5||a.right>width+.5)warn('label outside container',[labels[i]]);
        for(let j=i+1;j<bounds.length;j++){
          const b=bounds[j];
          const dx=Math.min(a.right,b.right)-Math.max(a.left,b.left);
          const dy=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
          if(dx>2&&dy>2)warn('label overlap',[labels[i],labels[j]]);
        }
      });
      counts[set.task]=(counts[set.task]??0)+1;
      view.destroy();
      host.replaceChildren();
    }
    for(const width of widths)for(const set of Object.values(evaluations))
      for(const item of set.items)for(const form of set.forms)inspect(width,set,item,form);
    return {widths,counts,issues};
  },widths);
  console.log(JSON.stringify({...result,errors},null,2));
  if(errors.length||result.issues.length)process.exitCode=1;
}finally{await browser.close()}
