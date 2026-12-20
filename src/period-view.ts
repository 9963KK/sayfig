import { comparePeriods, type ComparisonOptions, type ComparisonResult, type PeriodComparison } from './compare.js';
import { periodFigure } from './period-figure.js';
import type { Facts } from './facts.js';
import { encodePNG, savePNG } from './image.js';
import { morph } from './morph.js';

export interface PeriodViewOptions {
  title?:string;
  showValues?:boolean;
  onSelect?:(index:number|undefined)=>void;
}

/** One responsive drawing, independent from the model transcript.
 * Call render with each confirmed prefix, then render once without live or cancel. */
export function mountComparison(host:HTMLElement,options:PeriodViewOptions={}){
  const frame=document.createElement('div');
  frame.dataset.periodView='';
  frame.style.cssText='width:100%;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain';
  frame.tabIndex=0;
  frame.setAttribute('role','group');
  frame.setAttribute('aria-label','原值、增量与增长率。可用左右键选取时期，Esc 清除。');
  host.append(frame);
  let current:PeriodComparison|undefined,committed:PeriodComparison|undefined;
  let selected:number|undefined,showValues=options.showValues!==false,compact=frame.clientWidth<610;
  let destroyed=false;
  // Preserve the committed selection through short or unrelated live prefixes.
  // No old selection is applied while the next dataset is arriving.

  function paint(){
    if(destroyed)return;
    frame.setAttribute('aria-busy',String(!!current?.live));
    if(!current){frame.replaceChildren();return}
    morph(frame,periodFigure(current,{showValues,compact,active:selected,title:options.title}));
    const svg=frame.querySelector('svg')!;
    const width=svg.viewBox.baseVal.width;
    // A short week fits 320–390 px dialogs. Reserve a horizontal scrollbar
    // for long labels and longer periods, not for a few extra percent signs.
    svg.style.minWidth=(compact&&width<=430?Math.round(width*.70):Math.round(width*.85))+'px';
    svg.style.cursor=current.live?'default':'pointer';
  }
  function select(index?:number){
    if(!current||current.live||destroyed)return;
    if(index!=null&&(!Number.isInteger(index)||index<0||index>=current.received))throw RangeError('Unknown period');
    if(index===selected)return;
    selected=index;
    paint();
    if(index!=null){
      const hit=frame.querySelector('[data-hit="'+index+'"]')!.getBoundingClientRect();
      const area=frame.getBoundingClientRect();
      if(hit.left<area.left)frame.scrollLeft+=hit.left-area.left;
      if(hit.right>area.right)frame.scrollLeft+=hit.right-area.right;
    }
    options.onSelect?.(index);
  }
  frame.onclick=e=>{
    const hit=(e.target as Element).closest('[data-hit]');
    if(!hit)return;
    const index=Number(hit.getAttribute('data-hit'));
    select(index===selected?undefined:index);
  };
  frame.onkeydown=e=>{
    if(!current||current.live||e.altKey||e.ctrlKey||e.metaKey)return;
    const high=current.received-1;
    const actions:Record<string,number|undefined>={
      ArrowLeft:selected==null?high:Math.max(0,selected-1),ArrowRight:Math.min(high,(selected??-1)+1),
      Home:0,End:high,Escape:undefined
    };
    if(!Object.hasOwn(actions,e.key))return;
    if(e.key==='Escape'&&selected==null)return;
    e.preventDefault();
    if(e.key==='Escape')e.stopPropagation();
    select(actions[e.key]);
  };
  const resize=new ResizeObserver(entries=>{
    const next=entries[0].contentRect.width<610;
    if(next!==compact){compact=next;paint()}
  });
  resize.observe(frame);
  async function toPNG(title=options.title) {
    if(!current||current.live||destroyed)throw Error('Wait for a complete comparison before exporting');
    const xml=periodFigure(current,{title,showValues});
    const svg=new DOMParser().parseFromString(xml,'image/svg+xml').documentElement;
    if(svg.localName!=='svg')throw Error('Invalid comparison');
    const w=Number(svg.getAttribute('width')),h=Number(svg.getAttribute('height'));
    svg.setAttribute('width',String(w*2));
    svg.setAttribute('height',String(h*2));
    svg.removeAttribute('style');
    return encodePNG(new XMLSerializer().serializeToString(svg),w*2,h*2);
  }
  return {
    element:frame,
    get selected(){return current?.live?undefined:selected},
    render(data:Facts,opts:ComparisonOptions={}):ComparisonResult {
      if(destroyed)throw Error('Comparison destroyed');
      const next=comparePeriods(data,opts);
      if(!next.ok)return next;
      if(!next.live&&selected!=null&&committed?.columns[selected]?.label!==next.columns[selected]?.label)selected=undefined;
      current=next;
      if(!next.live)committed=next;
      paint();
      return structuredClone(next);
    },
    cancel(){current=committed;paint()},
    select,
    showValues(value:boolean){showValues=value;paint()},
    toPNG,
    async downloadPNG(filename='Sayfig-comparison',title=options.title){savePNG(await toPNG(title),filename)},
    destroy(){resize.disconnect();frame.onclick=frame.onkeydown=null;frame.remove();current=committed=undefined;selected=undefined;destroyed=true}
  };
}
