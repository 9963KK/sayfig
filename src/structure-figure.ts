import type { StructureTrace } from './structure-query.js';
import { esc } from './text.js';
import { structureLines, readStructure, type StructureKind } from './structure.js';
import { planStructure, structureNames } from './structure-plan.js';
import type { ArtId } from './composition.js';
import type { BlockSpec, GenComponent } from './types.js';
import type { Sheet } from './structure-marks.js';
import { flowPlate } from './structure-flow.js';
import { branchPlate, nestedPlate } from './structure-tree.js';
import { constellationPlate, weavePlate } from './structure-network.js';

const draw:Record<ArtId,(s:Sheet)=>string>={
  swiss:flowPlate,shanshui:flowPlate,botanic:branchPlate,abstract:nestedPlate,rhythm:constellationPlate,weave:weavePlate
};
type FigureOptions={style:ArtId;structure?:StructureKind;mini?:boolean;compact?:boolean;live?:boolean};

export function structureFigure(block:BlockSpec,options:FigureOptions){
  const {style,live=false,mini=false,compact=false}=options;
  if(!Object.hasOwn(draw,style))return '';
  const source=block.type==='diagram'&&!block.structure?{...block,structure:options.structure}:block;
  const g=readStructure(source,{live});
  if(!g||planStructure(source,{style,live})?.applied!==style)return '';
  const svg=draw[style]({g,compact,live,mini,style});
  if(mini)return svg;
  const lines=structureLines(g);
  const descriptions=g.nodes.map(node=>{
    const related=lines.filter((_,k)=>[g.edges[k].from,g.edges[k].to].includes(node.id));
    return related.join('　·　')||node.label+' 暂无连接';
  });
  const notes=g.nodes.filter(x=>x.note).map(x=>`<div><dt>${esc(x.label)}</dt><dd>${esc(x.note)}</dd></div>`).join('');
  const tip=style==='weave'?g.nodes.length>(compact?4:9)?'每行保留一对联系':'只看两端的标记，途经的列不算连接':
    g.kind==='tree'?'选中一项，查看直属关系':g.kind==='flow'?'选中一步，查看来路和去向':'选中一个成员，查看直接联系';
  const name=structureNames[style];
  return `<figure class="sf-structure ui" data-structure="${g.kind}" data-drawing="${style}"${live?' data-streaming':''} aria-label="${name}">
    <strong>${esc(block.title)}</strong>
    <div class="sf-field">${svg}</div>
    <dl>${notes}</dl>
    <figcaption><span>${esc(g.caution)}</span><span class="sf-tip">${live?'':tip}</span><output aria-live="polite"></output><button type="button" class="sf-trace">查看全图</button></figcaption>
    <div hidden>${descriptions.map(t=>'<span>'+esc(t)+'</span>').join('')}</div>
  </figure>`;
}

export const structureArt:GenComponent={
  type:'structureArt',usage:'Internal view of a checked diagram. Send diagram, steps or layers instead.',
  schema:{type:'object',required:['source','edition'],properties:{
    source:{type:'object'},edition:{type:'string',enum:Object.keys(draw)},compact:{type:'boolean'},
    structure:{type:'string',enum:['flow','tree','network']}
  }},
  render:(p,c)=>structureFigure(p.source??{},{style:p.edition,structure:p.structure,compact:p.compact,live:c.live})
};

/** Only the host supplies a trace. Index the original edge rows; neither
 * row order nor object identity can be guessed from the rendered geometry. */
export function showStructureTrace(block:Element,trace?:StructureTrace){
  const figure=block.querySelector('.sf-structure');
  if(!figure)return;
  const active=Array.isArray(trace?.nodes)&&trace.nodes.length>0&&Array.isArray(trace.edges);
  if(!active&&!figure.hasAttribute('data-trace-ready'))return;
  const nodes=new Set(active?trace.nodes:[]),edges=new Set(active?trace.edges:[]);
  const vertices=figure.querySelectorAll<SVGGElement>('[data-node]');
  const links=Array.from(figure.querySelectorAll<SVGGElement>('[data-edge]'));
  const ids=Array.from(vertices,v=>v.dataset.id);
  const ok=active&&[...nodes].every(id=>ids.includes(id))&&[...edges].every(k=>{
    const data=links.find(e=>Number(e.dataset.edge)===k)?.dataset;
    if(!data)return false;
    return [data.from,data.to].every(i=>nodes.has(vertices[Number(i)]?.dataset.id!));
  });
  figure.toggleAttribute('data-trace-ready',!!ok);
  traceMode(figure,!!ok);
  for(const node of vertices)node.toggleAttribute('data-other',ok&&!nodes.has(node.dataset.id!));
  for(const el of figure.querySelectorAll<SVGGElement>('[data-edge],[data-caption]'))
    el.toggleAttribute('data-other',ok&&!edges.has(Number(el.dataset.edge??el.dataset.caption)));
}

function traceMode(figure:Element,active:boolean){
  figure.toggleAttribute('data-tracing',active);
  const button=figure.querySelector<HTMLButtonElement>('.sf-trace')!;
  button.textContent=active?'查看全图':'突出查找结果';
}

/** Select exactly the incident edges, not every vertex in a transitive path. */
export function bindStructure(root:ShadowRoot){
  function highlight(figure:Element,key?:string){
    const direct=new Set<string>(),keys=new Set([key]);
    for(const edge of figure.querySelectorAll<SVGGElement>('[data-edge]')){
      const {from,to}=edge.dataset;
      const hit=!key||key===from||key===to;
      if(hit){keys.add(from);keys.add(to);direct.add(edge.dataset.edge!)}
      edge.toggleAttribute('data-dim',!hit);
    }
    for(const caption of figure.querySelectorAll<SVGGElement>('[data-caption]'))
      caption.toggleAttribute('data-dim',!direct.has(caption.dataset.caption!));
    for(const node of figure.querySelectorAll<SVGGElement>('[data-node]')){
      const i=node.dataset.node;
      node.setAttribute('aria-pressed',String(i===key));
      node.toggleAttribute('data-dim',!!key&&!keys.has(i));
    }
    const output=figure.querySelector('output')!;
    const text=figure.querySelectorAll('div[hidden]>span');
    output.textContent=key?text[Number(key)]?.textContent??'':'';
  }
  function toggle(event:Event){
    const clear=(event.target as Element)?.closest('.sf-trace');
    if(clear){
      if(event.type!=='click')return;
      const field=clear.closest('.sf-structure')!;
      highlight(field);
      traceMode(field,!field.hasAttribute('data-tracing'));
      return;
    }
    const node=(event.target as Element)?.closest<SVGGElement>('.sf-structure [data-node][tabindex]');
    if(!node)return;
    const figure=node.closest('.sf-structure')!;
    const pressed=node.getAttribute('aria-pressed')==='true';
    const key=(event as KeyboardEvent).key;
    if(key&&!['Enter',' ','Escape'].includes(key))return;
    if(key)event.preventDefault();
    if(figure.hasAttribute('data-trace-ready'))traceMode(figure,false);
    highlight(figure,pressed||key==='Escape'?undefined:node.dataset.node);
  }
  root.addEventListener('click',toggle);
  root.addEventListener('keydown',toggle);
  return ()=>{root.removeEventListener('click',toggle);root.removeEventListener('keydown',toggle)};
}

export const structureCSS=`
  .block[data-type=structureArt][data-edition]{border:0;border-radius:13px;padding:clamp(12px,2.7cqi,22px);font-family:system-ui,sans-serif}
  .block[data-type=structureArt][data-edition=swiss]{background:#f7f6f1}
  .sf-structure{margin:0;display:grid;gap:8px;grid-template-columns:minmax(0,1fr)}
  .sf-structure>strong:empty,.sf-structure>dl:empty,.sf-structure output:empty,
  .sf-structure figcaption:has(output:not(:empty)) .sf-tip,.sf-structure>[hidden],
  .sf-print .sf-structure .sf-tip,.sf-print .sf-structure output{display:none}
  .sf-structure>strong{font-size:16px;line-height:1.6}
  .sf-structure svg{display:block;margin:auto;width:100%;height:auto;overflow:visible}
  .sf-structure [tabindex]{cursor:pointer;outline:none;pointer-events:bounding-box}
  .sf-structure [tabindex]:is(:focus-visible,:hover,[aria-pressed=true]) text{font-weight:800;text-decoration:underline;text-underline-offset:3px}
  .sf-structure [tabindex]:focus-visible{outline:2px solid #1c4bae;outline-offset:3px}
  .sf-structure [data-dim],.sf-structure[data-tracing] [data-other]{opacity:.22}
  .sf-structure[data-drawing=abstract] [data-edge][data-other]{opacity:1}
  .sf-structure .sf-trace{display:none;border:0;background:none;font:inherit;text-decoration:underline;text-underline-offset:3px;color:#194699;cursor:pointer;padding:4px 0}
  .sf-structure[data-trace-ready] .sf-trace{display:inline-block}
  .sf-structure[data-trace-ready] .sf-tip{display:none}
  .sf-structure[data-drawing=abstract] [data-edge][data-dim]{opacity:1}
  .sf-print .sf-structure [data-dim]{opacity:1}
  .sf-structure>figcaption{color:#53584e;font-size:12px;line-height:1.7}
  .sf-structure output{display:block;color:#263628;font-size:13px;font-weight:560}
  .sf-structure dl{margin:0;font-size:14px;line-height:1.65}
  .sf-structure dl>div{display:grid;grid-template-columns:minmax(64px,22%) 1fr;gap:10px;padding:6px 0;border-top:1px solid #18241f20}
  .sf-structure dt{font-weight:630}
  .sf-structure dd{margin:0}
  .sf-structure[data-drawing=shanshui] svg,.sf-structure[data-drawing=botanic] svg{font-family:var(--serif)}
  @media(prefers-reduced-motion:no-preference){
    .sf-structure svg .rt-enter{animation:sf-arrive .24s ease both;animation-delay:calc(min(var(--k,0),5)*.025s)}
    .sf-structure[data-streaming] [data-edge].rt-enter path[pathLength]{
      stroke-dasharray:1;animation:sf-connect .25s cubic-bezier(.24,.78,.32,1) both
    }
    @keyframes sf-connect{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
    .sf-structure [data-node],.sf-structure [data-edge],.sf-structure [data-caption]{transition:opacity .18s}
    @keyframes sf-arrive{from{opacity:0}to{opacity:1}}
  }
`;
