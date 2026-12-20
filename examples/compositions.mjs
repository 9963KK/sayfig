// Run with node examples/compositions.mjs [path/to/a/built/dist].
// A rendering audit. None of these checks are a substitute for asking readers.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const base=process.argv[2]?pathToFileURL(resolve(process.argv[2])+'/'):new URL('../dist/',import.meta.url);
const read=path=>import(new URL(path,base));
const {REGISTRY,artIds,planComposition}=await read('index.js');
const {composeBlock}=await read('chat/charts.mjs');
const {editionIds}=await read('chat/editions.mjs');
const {list,fmt,num,esc}=await read('text.js');
const ctx={list,fmt,num,esc,live:false};
const charts=artIds??editionIds.filter(id=>id!=='auto' && id!=='original');
const sales=[54,108,76,92,88,153,129];
const labels=Array.from('一二三四五六日',x=>'周'+x);
function plate(style,values,focusRows=[]) {
  const items=values.map((value,i)=>({label:labels[i],value}));
  const block={type:'columns',unit:'本',items,focusRows,relation:'ordered'};
  const view=composeBlock(block,style,'auto',true,{task:'overview',whole:true});
  return REGISTRY.get(view.type).render(view,ctx);
}
// Strip text, pigmentation, titles, and selection metadata. Retain only geometry.
// Include lengths in CSS, since older typographic charts used HTML instead of SVG.
function geometry(html){
  const raw=html.replace(/<(text|title|figcaption)\b[^>]*>.*?<\/\1>/gs,'');
  return JSON.stringify([...raw.matchAll(/<(?:circle|path|rect|g|i)\b([^>]*)>/g)].map(([,attrs])=>
    [...attrs.matchAll(/\b(?:x|y|cx|cy|r|width|height|stroke-dasharray|transform|style|d)="([^"]+)"/g)].map(m=>m[1])));
}
const audit=charts.map(style=>{
  const html=plate(style,sales);
  const svg=html.match(/<svg\b.*?<\/svg>/s)?.[0]??'';
  const changed=sales.filter((_,i)=>{
    const altered=sales.slice();
    altered[i]+=11;
    return geometry(html)!==geometry(plate(style,altered));
  }).length;
  return {
    style,
    dayNamesInSVG:labels.filter(label=>svg.includes('>'+label+'<')).length,
    geometryChanges:changed,
    focusChanged:plate(style,sales,[3])!==plate(style,sales,[5])
  };
});
const result={questions:[],rows:sales.length,audit};
if(planComposition) {
  for(const task of ['trend','share','compare','change','collection','rhythm']){
    const diff=task==='change';
    const items=labels.flatMap((label,i)=>i||!diff?[{label,value:diff?sales[i]-sales[i-1]:sales[i]}]:[]);
    const block={type:'columns',unit:'本',items,measure:diff?'delta':'value',relation:'ordered',focus:'highest'};
    const p=planComposition(block,{task,whole:!diff});
    result.questions.push({task,recommended:p.recommended,selected:p.selected.map(i=>items[i]),
      alternatives:p.candidates.filter(c=>c.eligible).map(c=>[c.style,c.encoding])});
  }
}
console.log(JSON.stringify(result,null,2));
