import {consumeSSE, registerComponent} from '../../dist/index.js';
import '../../dist/element.js';
import {garden} from './garden.mjs';
export function initStudio(){
const byId=id=>document.getElementById(id), board=document.querySelector('gen-board');
const week=Array.from('一二三四五六日',d=>'周'+d), values=[12,18,9,23,15,28,21];
const style=document.createElement('style');
style.textContent=`
.gb[data-layout=flow]{padding:0;gap:0;max-width:none}
.gb>.block.rt-enter,.block .rt-enter{animation:none}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
.pair svg{display:block;width:100%;height:auto;color:var(--ink);background:var(--paper)}
.pair svg+svg{border-left:1px solid var(--rule)}
.pair .digit{font-family:Georgia,"Times New Roman",serif}
@keyframes unfold{0%{opacity:0;transform:scale(.24)}72%{opacity:1;transform:scale(1.08)}100%{opacity:1;transform:scale(1)}}
@keyframes appear{from{opacity:0}to{opacity:1}}
@keyframes enterStem{from{stroke-dashoffset:640}to{stroke-dashoffset:0}}
@container(max-width:680px){.pair{grid-template-columns:1fr}.pair svg+svg{border:0;border-top:1px solid var(--rule)}}
@media(prefers-reduced-motion:no-preference){
[data-petal],[data-km]{transform-box:fill-box;transform-origin:center;animation:unfold .235s ease-out var(--wait) both}
.sprout path{stroke-dasharray:640;animation:enterStem .44s ease both}
.leaf,.bloom{animation:appear .20s ease .18s both}
.stamp,.labels text,.labels path{animation:appear .25s ease .56s both}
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
 if(km.reduce((a,b)=>a+b,0)>130)throw Error('当前示意路径最多容纳 130 公里');
 return km;
};
registerComponent({
 type:'rideart',usage:'七日骑行里程，由两幅作品共同呈现',
 schema:{type:'object',properties:{items:{type:'array',minItems:7,maxItems:7,items:{type:'object',properties:{label:{type:'string'},value:{type:'number'}},required:['label','value']}}},required:['items']},
 render(b,ctx){
   const km=known(b.items,!ctx.live);
   return '<div class="pair ui">'+['花瓣','轨迹'].map((name,i)=>'<svg viewBox="0 0 700 460" role="img" aria-label="'+name+'，已显示 '+km.length+' 天">'+garden(km,!!i)+'</svg>').join('')+'</div>';
 }
});
const raw=byId('raw'),gate=byId('gate'),more=byId('more'),play=byId('play'),step=byId('next');
byId('week').innerHTML=week.map(d=>'<div>'+d+'<b></b></div>').join('');
let current, shown=[], run='live';
function refresh(){
 const n=shown.length;
 byId('exhibit').dataset.run=run;
 byId('status').textContent=({live:'正在接收',paused:'已暂停',done:'已完成',error:'输入中断'})[run]+'　'+n+' / 7';
 byId('total').textContent='累计 '+shown.reduce((a,b)=>a+b,0)+' km';
 play.textContent=run==='live'?'暂停':run==='paused'?'继续':'重播';
 if(run==='done'||run==='error')more.disabled=false;
 step.disabled=run==='done'||run==='error';
 [...byId('week').children].forEach((node,i)=>{
   node.classList.toggle('last',i===n-1);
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
step.onclick=()=>{pause();tick(current,true)};
more.onchange=()=>{
 const value=more.checked?32:28;
 if(run==='done'){
   const patch={id:'ride',path:'/items/5/value',value};
   board.patch(patch);
   shown[5]=value;refresh();
   raw.textContent=JSON.stringify(patch);gate.textContent='周六已修订，后续轨迹已调整';
 }else gate.textContent='周六将发送 '+value+' 公里';
};
byId('watch').onclick=()=>{start();byId('exhibit').scrollIntoView({block:'center'})};
// 完整预览先呈现七天，点击播放后再按分片速度逐条显示。
start();
for(let i=1;i<7;i++)tick(current,true);
}
