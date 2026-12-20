// Browser geometry only. Decode visible names using their positions and
// silhouettes, without reading data-membership, the summary or the answer key.
import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const file=process.argv[2]||fileURLToPath(new URL('../dist/sayfig-chat.global.js',import.meta.url));
const widths=[240,268,303,360,430,486,640,834];
const cases=[
  ['旧版：搜索、批注、导出、分享、书签。','新版：搜索、分享、同步、协作、书签。'],
  ['桌面端：Windows Search、批量导出原图、阅读模式、手写笔批注、分享。','网页端：分享、导出、批量导出原图、无障碍模式、自定义背景音乐。'],
  ['甲组：赵丹、杨岚、陈青。','乙组：陈青、杨岚、赵丹。'],
  ['甲队：小许、林安。','乙队：阿文、齐云。'],
  ['入围：晴空、夏风、青山。','获奖：青山。'],
  ['东馆：明信片。','西馆：明信片、画册、海报。'],
  ['工具箱：离线全文搜索、历史记录、画布下载、自定义主题颜色。','随身版：全文搜索、历史记录、工具栏。']
];
const executablePath=process.env.CHROME_PATH||['/usr/bin/chromium','/snap/bin/chromium','/usr/bin/google-chrome'].find(existsSync);
const browser=await chromium.launch({executablePath,timeout:90000,args:['--disable-dev-shm-usage']});
try{
  const page=await browser.newPage({viewport:{width:1100,height:1400},locale:'zh-CN',reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(/^https?:/,r=>r.abort());
  await page.setContent('<!doctype html><style>body{margin:0;font:15px/1.6 Arial,"Noto Sans CJK SC",sans-serif}</style><main></main>');
  await page.addScriptTag({path:file});
  const report=await page.evaluate(async({widths,cases})=>{
    const host=document.querySelector('main'),issues=[];
    const result={drawings:0,names:0,recovered:0,empty:0,emptyAsTallAsOne:0,shortLastLine:0};
    const box=el=>el.getBoundingClientRect();
    const center=el=>box(el).x+box(el).width/2;
    const visible=el=>box(el).width>1&&box(el).height>1;
    const quads=el=>{
      const range=document.createRange();range.selectNodeContents(el);
      return [...range.getClientRects()].filter(b=>b.width>0&&b.height>0);
    };
    await document.fonts.ready;
    for(const width of widths)for(const [n,lines] of cases.entries())for(const form of ['arches','leaves']){
      host.style.width=width+'px';
      const problem=msg=>issues.push({width,case:n+1,form,msg});
      const msg=Sayfig.mountMessage(host,{controls:false});
      msg.board.setAttribute('data-first-look','');
      msg.render({blocks:[{type:'reading',subject:'lists',form,items:lines.map(text=>({text}))}]});
      const root=msg.board.shadowRoot.querySelector('.sf-reading');
      const regions=[...root.querySelectorAll('.rd-arches section')];
      const [left,right]=lines.map(s=>s.split('：')[1].replace(/。$/u,'').split('、'));
      const items=new Set([...left,...right]);
      result.names+=items.size;result.drawings++;
      if(host.scrollWidth>width+1||root.scrollWidth>root.clientWidth+1)problem('overflow');
      if(visible(root.querySelector('figcaption strong')))problem('answer exposed');
      for(const section of regions)if(!section.querySelector('[data-record]')){
        result.empty++;
        const height=box(section).height-box(section.querySelector('h4')).height;
        const item=box(root.querySelector('[data-record]')).height;
        if(height>=item-1)result.emptyAsTallAsOne++;
      }
      const bounds=[];
      for(const record of root.querySelectorAll('[data-record]')){
        const label=record.querySelector('b'),name=label.textContent;
        const lines=quads(label);
        if(!visible(label)||!items.delete(name))problem('missing or duplicate name '+name);
        if(lines.some(r=>r.left<-.5||r.right>width+.5||r.top<box(root).top-.5||r.bottom>box(root).bottom+.5))
          problem('name outside '+name);
        if(bounds.some(b=>lines.some(r=>Math.min(b.right,r.right)-Math.max(b.left,r.left)>1&&Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>1)))
          problem('name collision '+name);
        bounds.push(...lines);
        if(lines.length>1&&lines.at(-1).width<=parseFloat(getComputedStyle(label).fontSize)*1.05)result.shortLastLine++;
        const marks=[...record.querySelectorAll('svg')].filter(visible);
        const x=(center(label)-box(root).x)/box(root).width;
        const a=form==='arches'?x<2/3:marks.some(el=>box(el).right<=box(label).left+1);
        const b=form==='arches'?x>1/3:marks.some(el=>box(el).left>=box(label).right-1);
        if(a!==left.includes(name)||b!==right.includes(name))problem('wrong membership '+name);
        else result.recovered++;
      }
      if(items.size)problem('lost names '+[...items].join('、'));
      msg.destroy();host.replaceChildren();
    }
    return {...result,issues};
  },{widths,cases});
  console.log(JSON.stringify({widths,cases:cases.length,...report,errors},null,2));
  // Compare an older build without imposing today's visual thresholds on it.
  const regression=!process.argv[2]&&(report.emptyAsTallAsOne||report.shortLastLine);
  if(errors.length||report.issues.length||regression)process.exitCode=1;
}finally{await browser.close()}
