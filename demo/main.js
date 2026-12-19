import '../dist/element.js';
import { BoardHistory } from '../dist/index.js';

const el=id=>document.getElementById(id);
const board=document.querySelector('gen-board');
const items=[12,18,9,23,15,28,21].map((value,i)=>({label:'周'+'一二三四五六日'[i],value}));
const headline='累计骑行里程';
const summary=list=>list.reduce((n,entry)=>n+entry.value,0);
const dataset=list=>({ride:{unit:'km',items:list}});
const detail=list=>list.length===2?'周六 28 公里，周日 21 公里。':'日均 18 公里，周六骑得最远。';
const initial={title:'一周骑行记录',datasets:dataset(items),blocks:[
  {id:'total',type:'hero',title:headline,value:summary(items),unit:'km',text:detail(items)},
  {id:'distance',type:'trend',dataRef:'ride'}
]};
const key='sayfig.ride-demo.v1';
let versions=new BoardHistory();
const commit=page=>board.update(page,{final:true});
const state=()=>board.snapshot;
const field=(id,path,value)=>({id,path,value});
const change=(...patches)=>({mode:'patch',patches});
const switcher=()=>change(field('distance','/type',state().blocks[1].type==='trend'?'chart':'trend'));
function packet(input,label='本次输入'){
  el('packet').textContent=JSON.stringify(input,null,2);
  el('packet').scrollTop=0;
  el('meta').textContent=(input.datasets?'含数据':'仅字段')+' · '+new TextEncoder().encode(JSON.stringify(input)).length+' B';
  el('request').textContent=label;
}
function refresh(message,failed=false){
  const page=state();
  const series=page.datasets.ride.items;
  el('version').textContent='版本 '+(versions.index+1)+' / '+versions.length;
  el('undo').disabled=!versions.canUndo;
  el('redo').disabled=!versions.canRedo;
  el('switch').textContent=page.blocks[1].type==='trend'?'换成柱状图':'换回折线图';
  el('title').textContent=page.blocks[0].title===headline?'只改标题':'恢复原标题';
  el('filter').textContent=series.length===7?'只看周末':'恢复全周';
  el('values').textContent=series.map(x=>x.value).join(' · ')+' km';
  el('status').textContent=message;
  el('status').dataset.error=String(failed);
  el('snapshot').textContent=JSON.stringify(page,null,2);
  try{sessionStorage.setItem(key,JSON.stringify(versions));}catch{/* 本地文件也可以只用内存记录。 */}
}
function apply(input,message){
  packet(input);
  try{
    // 与 SSE 共用同一条接收路径，每次只写新增字符。
    const s=board.begin();
    const raw=JSON.stringify(input);
    for(let i=0;i<raw.length;i+=12)s.write(raw.slice(i,i+12));
    const result=s.finish();
    versions.record(result.spec);
    refresh(message);
  }catch(e){
    refresh(e.message.includes('dataRef: component must accept items') ?
      '流程图需要节点和连接关系，无法直接使用里程数据。已保留原图，版本未变。' : e.message,true);
  }
}
el('switch').onclick=()=>apply(switcher(),'仅修改 distance 的图表类型。原来的数值、顺序和单位都保留了。');
el('title').onclick=()=>apply(change(field('total','/title',state().blocks[0].title===headline?'骑了多远？':headline)),'仅修改 total 的标题。数值和图表保持原样。');
el('filter').onclick=()=>{
  const xs=state().datasets.ride.items.length===7?items.slice(5):items;
  const input={...change(field('total','/value',summary(xs)),field('total','/text',detail(xs))),datasets:dataset(xs)};
  apply(input,'本地筛选后合计 '+summary(xs)+' 公里。摘要和图表共用这次更新。');
};
el('invalid').onclick=()=>apply(change(field('total','/title','这次改动应被撤销'),field('distance','/type','diagram')),'已修改');
function navigate(direction){
  const page=versions[direction]();
  if(!page)return;
  commit(page);
  packet(page,'恢复的快照');
  refresh('已恢复第 '+(versions.index+1)+' 版的内容和数据。');
}
el('undo').onclick=()=>navigate('undo');
el('redo').onclick=()=>navigate('redo');
function reset(){
  versions=new BoardHistory();
  versions.record(commit(initial).spec);
  packet(switcher(),'下一次换图将发送');
  refresh('已加载一周数据。换图时只需要修改图表类型。');
}
el('reset').onclick=reset;
try{
  const stored=sessionStorage.getItem(key);
  if(!stored)reset();
  else{
    const page=versions.restore(JSON.parse(stored));
    if(!page)reset();
    else{
      commit(page);
      packet(switcher(),'下一次换图将发送');
      refresh('已恢复当前标签页的修改记录。');
    }
  }
}catch{reset();}
