import {consumeSSE, registerComponent} from '../../dist/index.js';
import '../../dist/element.js';
import {garden,capacity,colors,weekdays as week} from './garden.mjs';
export function initStudio(){
const byId=id=>document.getElementById(id), board=document.querySelector('gen-board');
const values=[12,18,9,23,15,28,21];
const style=document.createElement('style');
style.textContent=`
.gb[data-layout=flow]{padding:0;gap:0;max-width:none}
.gb>.block.rt-enter,.block .rt-enter{animation:none}
.artwork{position:relative;background:#f7f3e7;--paper:#f7f3e7;--ink:#192f35;--fine:#405954;--stem:#184840}
.artwork svg{display:block;width:100%;height:auto;color:var(--ink)}
.artwork .digit{font-family:Georgia,"Times New Roman",serif;font-variant-numeric:lining-nums}
.artwork::after{content:"";position:absolute;inset:0;pointer-events:none;mix-blend-mode:multiply;opacity:.105;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='164' height='164'%3E%3Cfilter id='grain'%3E%3CfeTurbulence type='fractalNoise' seed='41' baseFrequency='.72' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Cpath fill='%23fff' filter='url(%23grain)' d='M0 0H164V164H0Z'/%3E%3C/svg%3E")}
@keyframes unfold{0%{opacity:0;transform:scale(.24)}72%{opacity:1;transform:scale(1.08)}100%{opacity:1;transform:scale(1)}}
@keyframes appear{from{opacity:0}to{opacity:1}}
@keyframes enterStem{from{stroke-dashoffset:640}to{stroke-dashoffset:0}}
@media(prefers-reduced-motion:no-preference){
[data-petal],[data-km]{transform-box:fill-box;transform-origin:center;animation:unfold .235s ease-out var(--wait) both}
.sprout path{stroke-dasharray:640;animation:enterStem .44s ease both}
.leaf,.bloom{animation:appear .20s ease .18s both}
.stamp,.labels text,.labels path{animation:appear .25s ease .56s both}
.finish{animation:appear .16s ease .75s both}
}
`;
board.shadowRoot.append(style);
const known=(rows,final)=>{
 if(!Array.isArray(rows)){if(final)throw Error('缺少骑行记录');return []}
 if(rows.length>7 || final&&rows.length!==7)throw Error('需要七条记录');
 const km=rows.map((r,i)=>{
   if(r.label!==week[i]||!Number.isInteger(r.value)||r.value<1||r.value>32)throw Error('检查日期和里程');
   return r.value;
 });
 if(km.reduce((a,b)=>a+b,0)>capacity)throw Error('当前示意路径最多容纳 130 公里');
 return km;
};
let current, shown=[], run='live';
let route=true,narrow=board.clientWidth<520;
const draw=km=>garden(km,route,narrow);
// 只有切换画幅或构图才重排整幅图。流式更新仍由画布逐项处理，保留已绘制的节点。
function reframe(){
 const art=board.shadowRoot.querySelector('.artwork');
 if(art)art.innerHTML=draw(shown);
}
new ResizeObserver(([entry])=>{
 const compact=entry.contentRect.width<520;
 if(narrow!==compact){narrow=compact;reframe()}
}).observe(board);
const views=byId('views').querySelectorAll('button');
for(const button of views)button.onclick=()=>{
 if(button.getAttribute('aria-pressed')==='true')return;
 route=button.dataset.view==='route';
 for(const item of views)item.setAttribute('aria-pressed',String(item===button));
 reframe();
};
registerComponent({
 type:'rideart',usage:'七日骑行里程，逐日绘制轨迹或花束',
 schema:{type:'object',properties:{items:{type:'array',minItems:7,maxItems:7,items:{type:'object',properties:{label:{type:'string'},value:{type:'number'}},required:['label','value']}}},required:['items']},
 render(b,ctx){
   const km=known(b.items,!ctx.live);
   return '<div class="artwork ui">'+draw(km)+'</div>';
 }
});
const raw=byId('raw'),gate=byId('gate'),more=byId('more'),play=byId('play'),step=byId('next');
byId('week').innerHTML=week.map((d,i)=>'<div style="--day:'+colors[i]+'">'+d+'<b></b></div>').join('');
function refresh(){
 const n=shown.length;
 byId('exhibit').dataset.run=run;
 byId('status').textContent=({live:'正在接收',paused:'已暂停',done:'已完成',error:'输入中断'})[run]+'　'+n+' / 7';
 byId('total').textContent='累计 '+shown.reduce((a,b)=>a+b,0)+' km';
 play.textContent=run==='live'?'暂停':run==='paused'?'继续':'重播';
 const finished=run==='done'||run==='error';
 if(finished)more.disabled=false;
 step.textContent=finished?'逐日查看':'下一条';
 byId('reset').hidden=finished;
 [...byId('week').children].forEach((node,i)=>{
   node.classList.toggle('last',i===n-1&&run!=='done');
   node.lastElementChild.textContent=shown[i]??'';
 });
}
function pause(){run='paused';clearTimeout(current.timer);refresh()}
function makeReceiver(s){
 const stream=board.begin();
 let buffer='',items=[],start=-1,inString=false,escape=false,depth=0,last=0;
 return {
  get closed(){return stream.closed},signal:stream.signal,
  write(chunk){
   if(s!==current||stream.closed)return;
   if(buffer.length+chunk.length>8192)throw Error('输入过长');
   const from=buffer.length;
   buffer+=chunk;
   // 只把完整的里程对象提交给预览器。字符串中的括号和转义字符不改变嵌套层级。
   for(let i=from;i<buffer.length;i++){
     const c=buffer[i];
     if(escape){escape=false;continue}
     if(inString&&c==='\\'){escape=true;continue}
     if(c==='"'){inString=!inString;continue}
     if(inString)continue;
     if(c==='{'){depth++;if(depth===3)start=i}
     if(c==='}'){
       if(depth===3&&start>=0){
         const row=JSON.parse(buffer.slice(start,i+1));
         items.push(row);const next=known(items,false);
         stream.write(buffer.slice(last,i+1));last=i+1;stream.flush();
         raw.textContent=JSON.stringify(row);gate.textContent='记录完整，已绘制';
         shown=next;refresh();start=-1;
       }
       depth--;
     }
   }
   if(start>=0){raw.textContent=buffer.slice(start);gate.textContent='等待这条记录完整'}
  },
  finish(output){
   if(s!==current)return null;
   const final=output??JSON.parse(buffer);
   if(final?.blocks?.length!==1||final.blocks[0].type!=='rideart') throw Error('画布格式错误');
   const completed=known(final.blocks[0].items,true);
   if(completed.length!==7)throw Error('记录未收齐');
   const result=stream.finish(final);shown=completed;run='done';gate.textContent='七条记录已确认';refresh();return result;
  },
  cancel(){stream.cancel()},
  retry(){stream.retry();buffer='';items=[];depth=last=0;start=-1;escape=inString=false;shown=[];refresh()}
 }
}
const encoder=new TextEncoder();
function send(s,text){s.pipe.enqueue(encoder.encode('event: delta\ndata: '+JSON.stringify({d:text})+'\n\n'))}
function tick(s,whole=false){
 if(s!==current||s.index>=7)return;
 clearTimeout(s.timer);
 const i=s.index,n=i===5&&more.checked?32:values[i];
 if(s.part===0){
   if(i===5)more.disabled=true;
   s.value=n;
   send(s,(i?',':'')+'{"label":"'+week[i]+'","value":');s.part=1;
   if(!whole)return schedule(s,180);
 }
 if(s.part===1){
   send(s,String(s.value)[0]);s.part=2;
   if(!whole)return schedule(s,225);
 }
 send(s,String(s.value).slice(1)+'}');s.part=0;s.index++;
 if(s.index===7){
   send(s,']}]}');s.pipe.enqueue(encoder.encode('data: [DONE]\n\n'));s.pipe.close();
 }else if(!whole)schedule(s,1035);
}
function schedule(s,ms){clearTimeout(s.timer);if(run==='live')s.timer=setTimeout(()=>tick(s),ms)}
function start(){
 if(current){clearTimeout(current.timer);current.consumer.cancel()}
 board.reset();shown=[];run='live';more.disabled=false;
 const s=current={part:0,index:0,timer:0};
 const source=new ReadableStream({start(controller){s.pipe=controller}});
 s.consumer=makeReceiver(s);
 consumeSSE(new Response(source,{headers:{'Content-Type':'text/event-stream'}}),s.consumer).catch(e=>{
   if(s!==current)return;clearTimeout(s.timer);shown=[];run='error';gate.textContent=e.message;refresh();
 });
 send(s,'{"blocks":[{"type":"rideart","id":"ride","items":[');
 refresh();tick(s,true);schedule(s,1020);
}
byId('reset').onclick=start;
play.onclick=()=>{
 if(run==='live')pause();
 else if(run==='paused'){run='live';refresh();schedule(current,30)}
 else start();
};
step.onclick=()=>{
 if(run==='done'||run==='error'){start();pause();return}
 pause();tick(current,true);
};
more.onchange=()=>{
 const value=more.checked?32:28;
 if(run==='done'){
   const patch={id:'ride',path:'/items/5/value',value};
   board.patch(patch);
   shown[5]=value;refresh();
   raw.textContent=JSON.stringify(patch);gate.textContent='周六里程已更新';
 }else gate.textContent='周六将发送 '+value+' 公里';
};
byId('watch').onclick=()=>{start();byId('demo').scrollIntoView({block:'start'})};
// 完整预览先呈现七天，点击播放后再按分片速度逐条显示。
start();
for(let i=1;i<7;i++)tick(current,true);
}
