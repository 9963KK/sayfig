import {icon} from './icons.mjs';
import {editions,editionIds,thumbnail,editionOf} from './editions.mjs';

const graphic=id=>id==='auto'?icon('shape'):thumbnail(id);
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
  if(!trigger.isConnected||Math.max(above,below)<60)return dismissPicker();
  const up=below<menu.scrollHeight+2 && above>below;
  menu.dataset.side=up?'up':'down';
  menu.style.maxHeight=(up?above:below)+'px';
  menu.style.left=Math.max(left,Math.min(rect.left,right-menu.offsetWidth))+'px';
  menu.style.top=(up?rect.top-8-menu.offsetHeight:rect.bottom+8)+'px';
}

function focusOption(option) {
  option.focus({preventScroll:true});
  if(option.offsetTop<menu.scrollTop+6)menu.scrollTop=option.offsetTop-6;
  else if(option.offsetTop+option.offsetHeight>menu.scrollTop+menu.clientHeight-6)
    menu.scrollTop=option.offsetTop+option.offsetHeight-menu.clientHeight+6;
}
function open(button,label,onChange) {
  if(trigger===button)return dismissPicker(true);
  dismissPicker();
  trigger=button;
  button.setAttribute('aria-expanded','true');
  menu.setAttribute('aria-label',label);
  for(const id of editionIds) {
    const option=document.createElement('button');
    option.type='button';
    option.tabIndex=-1;
    option.setAttribute('role','menuitemradio');
    option.setAttribute('aria-checked',String(button.value===id));
    option.dataset.value=id;
    option.innerHTML='<span class="swatch">'+thumbnail(id)+'</span><span>'+editions[id]+'</span>'+icon('check');
    option.onclick=()=>{
      dismissPicker(true);
      if(id===button.value)return;
      onChange(id);
      setChoice(button,id);
    };
    menu.append(option);
  }
  menu.hidden=false;
  menu.scrollTop=0;
  place();
  if(trigger)focusOption(menu.querySelector('[aria-checked=true]')??menu.firstElementChild);
}
export function setChoice(button,id) {
  id=editionOf(id);
  button.value=id;
  button.innerHTML=graphic(id)+'<span>'+editions[id]+'</span>'+icon('down');
  button.setAttribute('aria-label',button.dataset.label+'，当前为'+editions[id]);
}
export function picker(button,id,label,onChange=()=>{}) {
  button.type='button';
  button.classList.add('picker-button');
  button.dataset.label=label;
  button.setAttribute('aria-haspopup','menu');
  button.setAttribute('aria-controls',menu.id);
  button.setAttribute('aria-expanded','false');
  setChoice(button,id);
  button.onclick=()=>open(button,label,onChange);
  button.onkeydown=e=>{
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();
      open(button,label,onChange);
    }
  };
}

menu.onkeydown=e=>{
  const item=document.activeElement;
  const i=editionIds.indexOf(item.dataset.value),n=editionIds.length;
  const target={
    ArrowRight:item.nextElementSibling??menu.firstElementChild,
    ArrowDown:menu.children[(i+2)%n],
    ArrowUp:menu.children[(i+n-2)%n],
    ArrowLeft:item.previousElementSibling??menu.lastElementChild,
    Home:menu.firstElementChild,End:menu.lastElementChild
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
  if(trigger&&e.target!==menu&&e.target.contains(trigger))dismissPicker();
},true);
