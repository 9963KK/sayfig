// Recover the set of owners for *each* name from the rendered geometry.
// No answer, underline, order of combinations, colour or label for an
// assistive reader participates in the reconstruction.
import {checkLayout} from './layout-browser.mjs';

const row=(name,entries)=>({name,entries:entries.split(' ')});
const features=[
  row('网页端','搜索 同步 导出 批注 外链预览'),row('桌面端','搜索 同步 导出 离线阅读 快捷键'),
  row('手机端','搜索 同步 批注 离线阅读 拍照识别'),row('平板端','搜索 批注 导出 分屏'),
  row('客户端','搜索 可编辑下载 批注 拍照识别'),row('自助设备端','搜索 同步 横竖屏幕切换 可编辑下载')
];
const inputs=[
  ...[3,4,5,6].map(n=>features.slice(0,n)),
  [features[1],features[2],features[0]],
  ['甲组','乙组','丙组'].map(name=>row(name,'甲 甲乙 乙 丙 丁 雪')),
  [row('甲组','沃土 城堡'),row('乙组','水仙'),row('丙组','野花')],
  [row('基础版','C C++ C# Editor'),row('基础版二','C++ Editor'),{name:'企业版',entries:['C','C#','Editor Pro','Editor']}],
  Array.from({length:6},(_,i)=>({name:'长名称测试中第'+i+'组',entries:['InternationalKeyboard','Frontend Engineering','联合办公和学习空间预约',i%2?'Alpha Beta':'Alpha']})),
  Array.from({length:6},(_,i)=>({name:'Configuration'+i,entries:Array.from({length:12},(_,j)=>'标签'+(i*12+j))})),
  Array.from({length:5},(_,i)=>({name:'组别'+i,entries:Array.from({length:12},(_,j)=>'样本'+((j*7+i)%17))}))
];
const nested=[
  [row('基础版','检索 导出'),row('编辑版','检索 导出 批注 版本对比'),row('团队版','检索 导出 批注 版本对比 共享空间 审阅'),row('审阅版','共享空间 审阅')],
  [row('甲组','林青 阿宁'),row('乙组','阿宁 林青'),row('丙组','阿宁 林青 陆一')],
  [row('小组','阅读 摄影'),row('一组','阅读'),row('二组','摄影'),row('三组','音乐')],
  [row('东馆','诗集 小说'),row('西馆','天文 地理'),row('东馆展台','诗集'),row('西馆展台','地理'),row('北馆','绘画 艺术 科技')],
  Array.from({length:6},(_,i)=>({name:'Configuration'+i,entries:Array.from({length:i+1},(_,j)=>'Combination'+j)}))
];

await checkLayout({standard:inputs,nested},async({inputs:{standard,nested},widths})=>{
  const inputs=[...standard,...nested];
  await document.fonts.ready;
  const host=document.querySelector('main'),message=Sayfig.mountMessage(host,{controls:false});
  const scores={},failures={};
  let views=0,conditionViews=0;
  const check=(key,ok,detail)=>{
    const s=scores[key]??=[0,0];
    s[1]++;
    if(ok)s[0]++;
    else if((failures[key]??=[]).length<4)failures[key].push(detail);
  };
  const box=e=>e.getBoundingClientRect();
  const visible=e=>box(e).height>1&&box(e).width>1;
  const x=e=>(box(e).left+box(e).right)/2;
  const y=e=>(box(e).top+box(e).bottom)/2;
  const fills=e=>visible(e)&&!['none','transparent','rgba(0, 0, 0, 0)'].includes(getComputedStyle(e).fill);
  const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
  message.board.style.filter='grayscale(1)';
  message.board.toggleAttribute('data-first-look',true);
  // Re-read the same short, dense, long, nested and equal lists under
  // three different predicates. No expected answers come from the SDK.
  const queries=sample=>{
    const result=[{lens:'exactly',degree:2}];
    if([0,3,8,standard.length,standard.length+1].includes(sample)){
      const [a,b]=inputs[sample].map(l=>l.name);
      result.push({lens:'together',include:[a,b]},{lens:'onlyIn',include:[a,b]},
        {lens:'except',include:[b],exclude:[a]});
    }
    return result;
  };
  for(const [sample,lists] of inputs.entries())for(const query of queries(sample))
  for(const form of sample>=standard.length?['weave','seals','nest']:['weave','seals']){
    const b=Sayfig.groupBlock({lists,form,...query});
    if(!b)throw Error('Unsupported geometry case '+sample);
    message.render({blocks:[b]});
    const frame=message.board.shadowRoot.querySelector('.sf-reading');
    for(const width of widths){
      host.style.width=width+'px';views++;
      const where={sample,width,form,lens:query.lens};
      const find=s=>[...frame.querySelectorAll(s)];
      const overflow=find('h3,b,section,div,aside,svg,figcaption,small').filter(visible).find(e=>
        (e.clientWidth&&e.scrollWidth>e.clientWidth+1)||box(e).left<box(frame).left-1||box(e).right>box(frame).right+1);
      check('fit',host.scrollWidth<=width+1&&!overflow,{...where,overflow:overflow?.outerHTML.slice(0,124)});
      const text=find('b,h4 span').filter(visible).map(b=>({text:b.textContent,rect:box(b)}));
      const overlap=text.find((a,i)=>text.slice(i+1).some(b=>
        Math.min(a.rect.right,b.rect.right)-Math.max(a.rect.left,b.rect.left)>1&&
        Math.min(a.rect.bottom,b.rect.bottom)-Math.max(a.rect.top,b.rect.top)>1));
      check('separateLabels',!overlap,{...where,overlap});
      const rows=find(form==='weave'?'.rd-weave [data-record]>b':'.rd-print-row b,.rd-block-terms b');
      check('masked',!find('figcaption strong').some(visible)&&rows.every(t=>getComputedStyle(t).textDecorationLine==='none'),where);
      const n=lists.length;
      const owners=new Map(),rules=new Map();
      function readRule(heading,name){
        const tag=heading.querySelector('small');
        if(!tag)return;
        const style=getComputedStyle(tag);
        const filled=style.backgroundColor!=='rgba(0, 0, 0, 0)';
        const word=style.borderTopStyle==='dashed'?'未列':filled?'列出':'不限';
        check('conditionKey',visible(tag)&&tag.textContent===word&&box(tag).width>=13&&
          box(tag).left>=box(heading).left-1&&box(tag).right<=box(heading).right+1,{...where,name,word});
        rules.set(name,word);
      }
      if(form==='weave'){
        const heads=find('.rd-warp b');
        const key=find('.rd-warp-key div').filter(visible);
        const captions=heads.map(b=>{
          if(visible(b.firstElementChild))return b.firstElementChild.textContent;
          const ref=key.find(e=>e.firstElementChild.textContent===b.querySelector('i').textContent);
          return ref?.lastChild.textContent;
        });
        check('weaveKey',same(captions,lists.map(l=>l.name)),{...where,captions});
        heads.forEach((h,i)=>readRule(h,captions[i]));
        for(const label of rows){
          const columns=[];
          for(const cell of label.parentElement.querySelectorAll('span')){
            const knot=cell.querySelector('svg path'),mark=knot??cell.querySelector('i');
            const column=heads.findIndex(h=>Math.abs(x(h)-x(mark))<1.1);
            const usable=column!==-1&&Math.abs(y(mark)-y(label))<=1&&visible(mark)&&(!knot||fills(knot)&&box(knot).width>12);
            check('crossing',usable,{...where,term:label.textContent,column});
            if(knot)columns.push(captions[column]);
          }
          owners.set(label.textContent,columns);
        }
      }else if(form==='nest'){
        // Geometry only: list all painted rectangles which physically
        // enclose the complete name, independent of the DOM ancestry.
        const boxes=find('.rd-layer').map(e=>({bounds:box(e),titles:[...e.querySelectorAll(':scope>h4>span')].map(t=>{
          const name=t.firstChild.textContent;
          readRule(t,name);
          return name;
        })}));
        check('nestKey',same(boxes.flatMap(b=>b.titles).sort(),lists.map(l=>l.name).sort()),where);
        for(const term of rows){
          const label=box(term);
          const ids=boxes.filter(({bounds:r})=>r.left<label.left&&r.right>label.right&&r.top<label.top&&r.bottom>label.bottom)
            .flatMap(b=>b.titles);
          const order=s=>lists.findIndex(l=>l.name===s);
          owners.set(term.textContent,ids.sort((a,b)=>order(a)-order(b)));
        }
      }else{
        const slots=svg=>[...svg.querySelectorAll('g>path:first-child')].filter(fills).map(path=>{
          // Recover the petal direction from the two ends of its axis
          // after applying the browser's actual SVG transform.
          const m=path.getScreenCTM();
          const a=new DOMPoint(0,0).matrixTransform(m),b=new DOMPoint(0,-45).matrixTransform(m);
          const value=Math.atan2(b.x-a.x,a.y-b.y)*n/(Math.PI*2);
          const angle=(Math.round(value)+n)%n;
          check('petal',Math.abs(value-Math.round(value))<.01&&Math.hypot(b.x-a.x,b.y-a.y)>8,{...where,angle});
          return angle;
        });
        const captions=[];
        for(const key of find('.rd-seal-key>div')){
          const angles=slots(key.querySelector('svg'));
          if(angles.length===1){
            const name=key.querySelector('b').textContent;
            captions[angles[0]]=name;
            readRule(key,name);
          }
        }
        check('sealsKey',same(lists.map(l=>l.name),captions),{...where,captions});
        const positions=new Set();
        for(const print of find('.rd-print-row section')){
          const svg=print.querySelector('svg');
          const hits=slots(svg);
          const k=hits.join('/');
          check('distinct',!positions.has(k)&&hits.length>0&&svg.querySelectorAll('g').length===n,{...where,k});
          positions.add(k);
          for(const label of print.querySelectorAll('b')){
            check('attached',Math.abs(x(svg)-x(print))<1&&box(label).top>=box(svg).bottom-1&&
              box(label).left>=box(print).left-1&&box(label).right<=box(print).right+1,{...where,label:label.textContent});
            owners.set(label.textContent,hits.map(i=>captions[i]));
          }
        }
      }
      const names=new Set(lists.flatMap(l=>l.entries));
      if(query.include){
        conditionViews++;
        const others=query.lens==='onlyIn'?'未列':'不限';
        const expected=query.lens==='except'?['未列','列出']:['列出','列出'];
        while(expected.length<n)expected.push(others);
        const seen=lists.map(l=>rules.get(l.name));
        check('conditions',same(seen,expected),{...where,seen,expected});
        const target=[...names].filter(name=>{
          const [first,second,...rest]=lists.map(l=>l.entries.includes(name));
          return second&&(query.lens==='except'?!first:first&&(query.lens==='together'||!rest.some(Boolean)));
        });
        const read=[...names].filter(name=>[...rules].every(([title,rule])=>
          rule==='不限'||owners.get(name)?.includes(title)===(rule==='列出')));
        check('answers',same(read,target),{...where,read,target});
      }else check('noConditions',rules.size===0,where);
      check('coverage',owners.size===names.size&&rows.length===names.size&&rows.every(visible),where);
      for(const name of names){
        const expected=lists.filter(l=>l.entries.includes(name)).map(l=>l.name);
        const seen=owners.get(name)??[];
        check('owners',same(seen,expected),{...where,name,seen,expected});
      }
    }
  }
  message.destroy();
  return {cases:inputs.length,views,conditionViews,widths,scores,failures};
});
