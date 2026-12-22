// Exercise real CSS and the packaged global build. Geometry is compared with
// the authored observations, without using data-value, labels or conclusions.
import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const file=process.argv[2]||fileURLToPath(new URL('../dist/sayfig-chat.global.js',import.meta.url));
const widths=[240,276,320,382,534,772];
const inputs=[
  [['渠道甲',1000,60],['渠道乙',200,20]],
  [['今年第一次活动的现场二维码',20000,100],['临街门店内的展架与宣传单',50,10],['首页',1600,800]],
  [['无访问',0,0],['无人下单',600,0],['只有一位',1000000,1],['全部下单',120,120]],
  [['搜索',100000,6001],['首页',100000,6000],['分站',75000,4500],['站内推荐',400,24]],
  [['全为零甲',0,0],['全为零乙',0,0]],
  Array.from({length:12},(_,i)=>['第'+(i+1)+'个渠道',2000+i,6*i*i])
].map(list=>list.map(([name,base,count])=>({name,base,count})));
const executablePath=process.env.CHROME_PATH||['/usr/bin/chromium','/snap/bin/chromium','/usr/bin/google-chrome'].find(existsSync);
const browser=await chromium.launch({executablePath,timeout:90000,args:['--disable-dev-shm-usage']});
try{
  const page=await browser.newPage({viewport:{width:960,height:900},locale:'zh-CN',reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(/^https?:/,r=>r.abort());
  await page.setContent('<!doctype html><style>body{margin:0;font:15px/1.6 Arial,sans-serif}</style><main></main>');
  await page.addScriptTag({path:file});
  const result=await page.evaluate(async({widths,inputs})=>{
    await document.fonts.ready;
    const host=document.querySelector('main'),m=Sayfig.mountMessage(host,{controls:false});
    const scores={},failures={};
    const check=(kind,condition,detail)=>{
      const score=scores[kind]??=[0,0];
      if(condition)score[0]++;
      else failures[kind]??=detail;
      score[1]++;
    };
    const box=el=>el.getBoundingClientRect();
    for(const [caseId,rows] of inputs.entries())for(const form of ['spread','stems']){
      m.render({blocks:[Sayfig.rateBlock({kind:'orders',rows,form})]});
      m.board.setAttribute('data-first-look','');
      for(const width of widths){
        const id={form,caseId,width};
        host.style.width=width+'px';
        const frame=m.board.shadowRoot.querySelector('.sf-reading');
        const items=Array.from(frame.querySelectorAll('[data-record]'));
        if(items.length!==rows.length)throw Error('Missing observation');
        const overflow=Array.from(frame.querySelectorAll('[data-record],.rd-rate-name,.rd-measure,figcaption,h3'))
          .find(el=>el.scrollWidth>el.clientWidth+1||box(el).right>box(frame).right+1||box(el).left<box(frame).left-1);
        check('fit',host.scrollWidth<=width+1&&!overflow,{...id,overflow:overflow?.outerHTML.slice(0,128)});
        const masked=[...frame.querySelectorAll('.rd-measure b,.rd-rate-name small,figcaption strong')];
        check('masked',masked.length>0&&masked.every(el=>!box(el).height||getComputedStyle(el).visibility==='hidden'),id);
        for(const metric of ['count','rate']){
          const values=rows.map(r=>metric==='rate'?(r.base?r.count/r.base:null):r.count);
          const observed=[];
          for(const [i,item] of items.entries()){
            const cell=item.querySelector('[data-metric='+metric+']');
            const track=cell.querySelector('.rd-ruler'),mark=track.querySelector('[data-mark]');
            const detail={...id,metric,i};
            const value=values[i];
            if(value===null){
              check('missing',!mark&&!!track.innerText.trim()&&box(track).width>0,detail);
              continue;
            }
            if(!mark)throw Error('Missing mark');
            const horizontal=form==='spread',axis=horizontal?'width':'height';
            const length=box(mark)[axis],dimension=horizontal?box(track).width:box(track).height-parseFloat(getComputedStyle(track).borderBottomWidth);
            const cap=getComputedStyle(mark,'::after');
            const visible=cap.content!=='none'&&parseFloat(cap.width)>=2&&parseFloat(cap.height)>=2;
            if(value===0)check('zero',length===0&&visible,detail);
            else if(length<1)check('tiny',visible,detail);
            const baseline=horizontal?Math.abs(metric==='count'?box(mark).right-box(track).right:box(mark).left-box(track).left):
              Math.abs(box(mark).bottom-box(track).bottom+parseFloat(getComputedStyle(track).borderBottomWidth));
            check('origin',baseline<.2,detail);
            observed.push({value,length,dimension});
          }
          const max=observed.reduce((a,v)=>!a||v.value>a.value?v:a,undefined);
          if(!max?.value)continue;
          for(const v of observed)check('proportional',Math.abs(v.length-max.length*(v.value/max.value))<.2&&
            Math.abs(v.dimension-max.dimension)<.2&&v.length<=v.dimension+.2,id);
        }
      }
    }
    m.destroy();
    return {scores,failures};
  },{inputs,widths});
  console.log(JSON.stringify({...result,errors},null,2));
  if(errors.length||Object.keys(result.failures).length)process.exitCode=1;
}finally{await browser.close()}
