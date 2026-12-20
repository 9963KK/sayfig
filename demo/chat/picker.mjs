import {esc} from '../../dist/text.js';
import {structureFigure} from '../../dist/structure-figure.js';
import {structureNames,readStructure} from '../../dist/index.js';
import {paintArt} from '../../dist/chat/plates.mjs';
import {chartNames,chartOf,chartIds,seriesData} from '../../dist/chat/charts.mjs';
import {mark} from '../catalog/marks.mjs';
import {icon} from './icons.mjs';
import {editions,editionIds,thumbnail,editionOf} from '../../dist/chat/editions.mjs';

function graphic(kind,id) {
  if(kind==='chart')return id==='auto'?icon('plot'):mark({id});
  return id==='auto'?icon('shape'):thumbnail(id);
}
// Only draw a miniature with the current numbers when the same projection
// is available at full size. Locked and unavailable choices are examples.
function swatch(id,plan,source){
  if(plan?.structure){
    const graph=readStructure(source);
    const image=id==='original'?mark({id:'diagram'}):structureFigure(source,{style:id==='auto'?plan.recommended:id,structure:plan.structure,mini:true});
    return '<span class="swatch"'+(image&&graph&&id!=='original'&&!plan.sample?' data-current="true"':'')+'>'+(image||mark({id:'diagram'}))+'</span>';
  }
  const data=seriesData(source);
  const choice=plan?.candidates.find(c=>c.style===id);
  if(!data||!choice?.eligible||plan.mode==='fixed'||id==='swiss'&&data.items.length>8)
    return '<span class="swatch">'+thumbnail(id)+'</span>';
  const svg=paintArt(id,data.items,{ctx:{fmt:String,esc},selected:new Set(plan.selected),
    share:plan.task==='share',encoding:choice.encoding,showValues:false});
  return '<span class="swatch" data-current="true">'+svg+'</span>';
}
const menu=document.querySelector('#picker');
let trigger;

export function dismissPicker(restore=false) {
  if(!trigger)return;
  const button=trigger;
  trigger=null;
  button.setAttribute('aria-expanded','false');
  menu.hidden=true;
  menu.replaceChildren();
  if(restore)button.focus({preventScroll:true});
}

function place() {
  if(!trigger)return;
  const rect=trigger.getBoundingClientRect();
  const viewport=window.visualViewport;
  const top=(viewport?.offsetTop??0)+10;
  const bottom=top+(viewport?.height??innerHeight)-20;
  const left=(viewport?.offsetLeft??0)+10;
  const right=left+(viewport?.width??innerWidth)-20;
  const above=rect.top-top-8,below=bottom-rect.bottom-8;
  const clip=trigger.closest('#stream')?.getBoundingClientRect();
  if(!trigger.isConnected||rect.bottom<=Math.max(top,clip?.top??top)||
      rect.top>=Math.min(bottom,clip?.bottom??bottom)||Math.max(above,below)<60)return dismissPicker();
  const up=below<menu.scrollHeight+2 && above>below;
  menu.dataset.side=up?'up':'down';
  menu.style.maxHeight=(up?above:below)+'px';
  menu.style.left=Math.max(left,Math.min(rect.left,right-menu.offsetWidth))+'px';
  menu.style.top=(up?rect.top-8-menu.offsetHeight:rect.bottom+8)+'px';
}

function focusOption(option) {
  option.focus({preventScroll:true});
  const reserve=menu.querySelector('.why')?.offsetHeight??0;
  if(option.offsetTop<menu.scrollTop+6)menu.scrollTop=option.offsetTop-6;
  else if(option.offsetTop+option.offsetHeight>menu.scrollTop+menu.clientHeight-6-reserve)
    menu.scrollTop=option.offsetTop+option.offsetHeight-menu.clientHeight+6+reserve;
}
function open(button,label,onChange,ids) {
  if(trigger===button)return dismissPicker(true);
  dismissPicker();
  trigger=button;
  button.setAttribute('aria-expanded','true');
  menu.setAttribute('aria-label',label);
  const kind=menu.dataset.kind=button.dataset.kind;
  const plan=button.readPlan?.();
  menu.dataset.structure=String(!!plan?.structure);
  const hint=document.createElement('p');
  hint.className='why';
  hint.setAttribute('aria-live','polite');
  const fixed=plan?.mode==='fixed';
  for(const id of ids) {
    const option=document.createElement('button');
    option.type='button';
    option.tabIndex=-1;
    option.setAttribute('role','menuitemradio');
    option.setAttribute('aria-checked',String(button.value===id));
    option.dataset.value=id;
    const preview=kind==='chart'?graphic(kind,id):swatch(id,plan,button.source);
    const name=kind==='chart'?chartNames[id]:plan?.structure?structureNames[id]??editions[id]:editions[id];
    option.innerHTML=preview+'<span>'+name+'</span>'+icon('check');
    if(plan){
      const c=plan.candidates.find(item=>item.style===id);
      const available=!c||c.eligible||fixed;
      if(!available)option.setAttribute('aria-disabled','true');
      if(id===plan.recommended && id!=='original' && !fixed){
        const label=document.createElement('span');
        label.className='suggestion';label.textContent='推荐';
        option.children[1].append(label);
      }
      const suggested=plan.candidates.find(item=>item.style===plan.recommended);
      const reason=fixed?plan.reason:id==='original'?'显示原图及原始标签。':
        id==='auto'?suggested?.reason??plan.reason:c?.reason;
      option.title=plan.sample?id==='auto'?plan.reason:'杂志示例 · '+reason:reason;
      option.onpointerenter=option.onfocus=()=>{hint.textContent=option.title};
    }
    option.onclick=()=>{
      if(option.getAttribute('aria-disabled')==='true'){hint.textContent=option.title;return}
      dismissPicker(true);
      if(id===button.value)return;
      onChange(id);
      setChoice(button,id);
    };
    menu.append(option);
  }
  if(plan){hint.textContent=plan.reason;menu.append(hint)}
  menu.hidden=false;
  menu.scrollTop=0;
  place();
  if(trigger)focusOption(menu.querySelector('[aria-checked=true]')??menu.firstElementChild);
  if(plan?.mode==='fallback')hint.textContent=plan.reason;
}
export function setChoice(button,id) {
  const kind=button.dataset.kind;
  id=kind==='chart'?chartOf(id):editionOf(id);
  const plan=button.readPlan?.();
  const labels=plan?.structure?{...editions,...structureNames}:editions;
  const name=kind==='chart'?chartNames[id]:plan?.sample&&id==='auto'?'自动 · '+plan.sample:
    plan?.mode==='fallback'?'已保留原图':
    id==='auto'&&plan?.mode==='auto'?'自动 · '+labels[plan.applied]:labels[id];
  if(plan)button.title=plan.reason;
  button.value=id;
  const glyph=plan?.structure?mark({id:'map-'+plan.structure}):graphic(kind,id);
  button.innerHTML=glyph+'<span>'+name+'</span>'+icon('down');
  button.setAttribute('aria-label',button.dataset.label+'，当前为'+name);
}
export function chartPicker(button,id,label,onChange=()=>{},ids=chartIds) {
  setup(button,'chart',ids,id,label,onChange);
}
export function picker(button,id,label,onChange=()=>{},readPlan,source) {
  button.readPlan=readPlan;
  button.source=source;
  const plan=readPlan?.();
  const ids=plan?.structure?['auto',...plan.candidates.filter(c=>c.eligible).map(c=>c.style),'original']:editionIds;
  setup(button,'style',ids,id,label,onChange);
}
function setup(button,kind,ids,id,label,onChange) {
  button.dataset.kind=kind;
  button.type='button';
  button.classList.add('picker-button');
  button.dataset.label=label;
  button.setAttribute('aria-haspopup','menu');
  button.setAttribute('aria-controls',menu.id);
  button.setAttribute('aria-expanded','false');
  setChoice(button,id);
  button.onclick=()=>open(button,label,onChange,ids);
  button.onkeydown=e=>{
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();
      open(button,label,onChange,ids);
    }
  };
}

menu.onkeydown=e=>{
  const item=document.activeElement;
  const items=[...menu.querySelectorAll('button')],n=items.length,i=items.indexOf(item);
  // The chart menu starts with a full-width automatic option.
  const chart=menu.dataset.kind==='chart';
  const down=chart?(i===0?1:i+2<n?i+2:0):(i+2)%n;
  const up=chart?(i===0?n-1:Math.max(0,i-2)):(i+n-2)%n;
  const target={
    ArrowRight:items[(i+1)%n],
    ArrowDown:items[down],
    ArrowUp:items[up],
    ArrowLeft:items[(i+n-1)%n],
    Home:items[0],End:items[n-1]
  }[e.key];
  if(e.key==='Tab')return dismissPicker(true);
  if(e.key==='Escape'||target){
    e.preventDefault();
    e.stopPropagation();
    if(target)focusOption(target);
    else dismissPicker(true);
  }
};
function outside(e) {
  if(trigger&&!menu.contains(e.target)&&!trigger.contains(e.target))dismissPicker();
}
document.addEventListener('pointerdown',outside);
document.addEventListener('focusin',outside);
window.addEventListener('resize',place);
window.visualViewport?.addEventListener('resize',place);
window.visualViewport?.addEventListener('scroll',place);
document.addEventListener('scroll',e=>{
  // A pending scroll event can arrive just after a tap on an inline picker.
  // Keep it attached to its button as the answer settles.
  if(trigger&&e.target!==menu&&e.target.contains(trigger))place();
},true);
