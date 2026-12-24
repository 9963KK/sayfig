import type { GenBoard } from './element.js';

export interface ImageOptions {
  /** Zero-based block index or stable block id. Omit to export the answer. */
  block?: number | string;
  /** CSS pixels, before scaling. Wide chart data expands to fit. */
  width?: number;
  /** Output pixels per CSS pixel. Defaults to 2. */
  scale?: number;
}
export interface DownloadOptions extends ImageOptions { filename?: string }

function dimension(n:number, min:number, max:number, name:string) {
  if(!Number.isFinite(n)||n<min||n>max)throw new RangeError('Invalid image '+name);
  return n;
}

// Isolate layout from the chat window. Reflow the actual drawing, including
// HTML axes, labels and legends. No external rendering service is involved.
function capture(board:GenBoard, options:ImageOptions) {
  const root=board.shadowRoot!;
  const page=board.snapshot;
  const source=root.querySelector<HTMLElement>('.gb')!;
  if(!page||source.getAttribute('aria-busy')==='true')throw Error('Wait for a complete answer before exporting');
  const scale=dimension(options.scale??2,1,4,'scale');
  let width=Math.round(dimension(options.width??820,320,2400,'width'));
  const shell=document.createElement('div');
  shell.style.cssText='position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;z-index:-1';
  shell.setAttribute('aria-hidden','true');
  const frame=document.createElement('div');
  const skin=document.createElement('style');
  // Standalone SVG has no ShadowRoot, so scope host rules to a plain element.
  skin.textContent=Array.from(root.querySelectorAll('style'),s=>s.textContent).join('\n')
    .replaceAll(':host(','.sf-print:is(').replaceAll(':host','.sf-print')+
    '\n*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent}'+
    '.sf-print{box-sizing:border-box;background:var(--gb-bg);padding:24px;overflow-wrap:anywhere}'+
    '.sf-print .gb{max-width:none;padding:0}';
  const print=document.createElement('div');
  print.className='sf-print';
  for(const name of ['theme','scheme']){
    const value=board.getAttribute(name);
    if(value)print.setAttribute(name,value);
  }
  const css=getComputedStyle(board);
  print.style.fontFamily=css.fontFamily;
  print.style.fontSize=css.fontSize;
  print.style.fontWeight=css.fontWeight;
  print.style.direction=css.direction;
  for(const key of Array.from(css)){
    if(/^--(?:gb-|series-|panel$|radius$|soft-radius$|display$|board-gap$)/.test(key))
      print.style.setProperty(key,css.getPropertyValue(key));
  }
  const content=document.createElement('div');
  content.className='gb';
  const nodes=Array.from(source.querySelectorAll<HTMLElement>('.block'));
  if(options.block!==undefined){
    const index=typeof options.block==='string'?page.blocks?.findIndex(b=>b.id===options.block):options.block;
    if(index===undefined||!Number.isInteger(index)||!nodes[index])throw new RangeError('Unknown image block');
    content.append(nodes[index].cloneNode(true));
  }else{
    const title=source.querySelector('.title');
    if(title)content.append(title.cloneNode(true));
    for(const node of nodes)content.append(node.cloneNode(true));
  }
  content.querySelectorAll('slot,button,nav,.acts,.block[data-type="actions"],script,iframe,object,embed,link,img,video,audio').forEach(el=>el.remove());
  content.querySelectorAll('.sf-structure [data-dim],.sf-structure [aria-pressed=true],.sf-reading [aria-pressed=true],.sf-reading [data-linked]').forEach(el=>{
    el.removeAttribute('data-dim');
    el.removeAttribute('data-linked');
    el.removeAttribute('aria-pressed');
  });
  content.querySelectorAll('.sf-tip,.sf-structure output,.sf-reading output').forEach(el=>el.remove());
  content.querySelectorAll('.rt-enter,.rt-caret').forEach(el=>el.classList.remove('rt-enter','rt-caret'));
  if(!content.querySelector('.block:not(:empty)'))throw Error('No image content');
  print.append(content);
  frame.append(skin,print);
  const stage=shell.attachShadow({mode:'closed'});
  stage.append(frame);
  document.body.append(shell);
  try{
    print.style.width=width+'px';
    // Some series use horizontal scrolling at narrow widths. Export every value.
    for(let pass=0;pass<4;pass++){
      let overflow=0;
      for(const node of content.querySelectorAll<HTMLElement>('.block,.trend,.col-scroll,.cmp,.dg,.road'))
        overflow=Math.max(overflow,node.scrollWidth-node.clientWidth);
      if(overflow<=1)break;
      if(pass===3||width+overflow>4096)throw new RangeError('Chart exceeds the image width');
      width+=overflow+2;
      print.style.width=width+'px';
    }
    const height=Math.ceil(print.getBoundingClientRect().height);
    const w=Math.ceil(width*scale),h=Math.ceil(height*scale);
    if(!height||w>8192||h>8192||w*h>16000000)throw new RangeError('Image too large. Export an individual block or reduce scale.');
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('width',String(w));
    svg.setAttribute('height',String(h));
    svg.setAttribute('viewBox','0 0 '+width+' '+height);
    const body=document.createElementNS(svg.namespaceURI,'foreignObject');
    body.setAttribute('width',String(width));
    body.setAttribute('height',String(height));
    body.append(frame);
    svg.append(body);
    return {w,h,xml:new XMLSerializer().serializeToString(svg)};
  }finally{shell.remove()}
}

export async function renderPNG(board:GenBoard,options:ImageOptions={}):Promise<Blob>{
  board.flush();
  const {w,h,xml}=capture(board,options);
  return encodePNG(xml,w,h);
}

export async function encodePNG(xml:string,w:number,h:number):Promise<Blob>{
  const image=new Image();
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);
  await image.decode();
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const context=canvas.getContext('2d');
  if(!context)throw Error('Canvas unavailable');
  context.drawImage(image,0,0,w,h);
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>{
    if(blob)resolve(blob);
    else reject(Error('PNG encoding failed'));
  },'image/png'));
}

export async function downloadPNG(board:GenBoard,options:DownloadOptions={}):Promise<void>{
  savePNG(await renderPNG(board,options),options.filename);
}

export function savePNG(blob:Blob,filename?:string){
  const anchor=document.createElement('a');
  anchor.href=URL.createObjectURL(blob);
  const name=(filename??'sayfig').replace(/\.png$/i,'').replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').trim().slice(0,100);
  anchor.download=(name||'sayfig')+'.png';
  try{anchor.click()}finally{setTimeout(()=>URL.revokeObjectURL(anchor.href),30000)}
}
