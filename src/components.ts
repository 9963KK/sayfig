import { chartEmphasis } from './metrics.js';
import { readingComponent } from './reading-figure.js';
import { VISUALS } from './visuals.js';
// 画布能用的组件。每个组件自己说清楚三件事：给模型的用法（usage）、最终参数的字段规则（schema）、怎么画（render）。
// 加一个组件只需要在这里加一项：工具说明、校验、渲染都会自动跟上（样式在 styles.ts）。
// 渲染结构要稳定：可选字段也输出空元素（CSS 用 :empty 隐藏），流式更新时只改文字、不重建节点。
// 组件自带的固定文字（「在画布里打开 ›」、序号）加 class="ui"：写作光标不会停在它们后面。
import type { GenComponent, Props } from './types.js';
import type { JSONSchema } from './schema.js';
import { renderDiagram } from './diagram.js';
import { diagramEdges, structureKinds, type Diagram } from './structure.js';
import { sanitizeSvg } from './svg.js';

const S = (max: number): JSONSchema => ({ type: 'string', maxLength: max });
// A single text reply can contain six complete 160-character lists.
// Preserve it up to the same limit used to inspect a material passage.
export const textLimit=6000;
const N: JSONSchema = { type: 'number' };
const obj = (properties: Record<string, JSONSchema>, required: string[] = []): JSONSchema & { type: 'object' } => ({ type: 'object', required, properties });
const arr = (items: JSONSchema, max: number, min = 1): JSONSchema => ({ type: 'array', minItems: min, maxItems: max, items });
const sk = (n: number, cls: string) => Array.from({ length: n }, () => `<div class="${cls} sk"></div>`).join('');
/** 可点的条目：站内链接在画布里打开，外部链接新标签页打开 */
const nav = (l: { site?: string; web?: string }, esc: (s: unknown) => string) => (l.site ? ` data-open="${esc(l.site)}" role="link" tabindex="0"` : l.web ? ` data-href="${esc(l.web)}" role="link" tabindex="0"` : '');

/** 趋势线的路径：点放在每一列的中间，用水平切线的三次曲线连起来（不会冲过头） */
function trendPaths(vs: number[]) {
  const n = vs.length, lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || Math.abs(hi) || 1;
  const pts = vs.map((v, i) => [((i + 0.5) / n) * 100, 82 - ((v - lo) / span) * 64]);
  const f = (v: number) => Math.round(v * 100) / 100;
  let line = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 1; i < n; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], dx = (x1 - x0) / 2; line += ` C${f(x0 + dx)} ${f(y0)} ${f(x1 - dx)} ${f(y1)} ${f(x1)} ${f(y1)}`; }
  return { pts, line, area: `${line} L${f(pts[n - 1][0])} 100 L${f(pts[0][0])} 100 Z` };
}

export const COMPONENTS: GenComponent[] = [
  {
    type: 'hero',
    usage: '{title, value?, unit?, kicker?, text?} the headline of the page: one big number or short answer with a line of context (e.g. kicker "杭州 · 现在", value 13, unit "°C", title "阴", text "体感 11°，东北风 9 km/h"). Use at most one, first',
    schema: obj({ kicker: S(40), value: {}, unit: S(12), title: S(60), text: S(160) }, ['title']),
    render: (p, c) => {
      const v = c.num(p.value);
      const shown = v !== null ? c.fmt(v) : typeof p.value === 'string' ? c.esc(p.value.slice(0, 12)) : '';
      return `<section class="hero"><span class="kicker">${c.esc(p.kicker)}</span><div class="hero-main"><b class="hv${shown ? '' : ' none'}">${shown}<small>${shown ? c.esc(p.unit) : ''}</small></b><div class="hero-t"><b class="t">${c.esc(p.title)}</b><p class="body">${c.esc(p.text)}</p></div></div></section>`;
    },
  },
  {
    type: 'heading',
    usage: '{text} a section heading',
    schema: obj({ text: S(60) }, ['text']),
    render: (p, c) => `<h3 class="h">${c.esc(p.text)}</h3>`,
  },
  {
    type: 'text',
    usage: '{text} a short paragraph; Markdown links/bold/lists allowed',
    schema: obj({ text: S(textLimit) }, ['text']),
    render: (p, c) => `<div class="text">${c.md(p.text)}</div>`,
  },
  {
    type: 'callout',
    usage: '{text, tone?: info|tip|warn} one key takeaway, highlighted',
    schema: obj({ text: S(300), tone: { type: 'string', enum: ['info', 'tip', 'warn'] } }, ['text']),
    render: (p, c) => `<aside class="callout ${['info', 'tip', 'warn'].includes(p.tone) ? p.tone : 'info'}"><div>${c.md(p.text)}</div></aside>`,
  },
  {
    type: 'cards',
    usage: '{items:[{title, subtitle?, body?, tag?, link?}]} projects, articles or sources; link = a site path (/projects/x/) or an https URL',
    schema: obj({ items: arr(obj({ title: S(60), subtitle: S(80), body: S(240), tag: S(24), link: S(300) }, ['title']), 8) }, ['items']),
    empty: (p, c) => !c.list(p).length,
    skeleton: `<div class="cards">${sk(3, 'card')}</div>`,
    render: (p, c) => `<div class="cards">${c.list(p).map((x) => {
      const l = c.link(x.link);
      return `<div class="card${l.site || l.web ? ' go' : ''}"${nav(l, c.esc)}><span class="tag">${c.esc(x.tag)}</span><b class="t">${c.esc(x.title)}</b><span class="sub">${c.esc(x.subtitle)}</span><p class="body">${c.esc(x.body)}</p><span class="more ui">${l.site ? '在画布里打开 ›' : l.web ? '打开 ↗' : ''}</span></div>`;
    }).join('')}</div>`,
  },
  {
    type: 'timeline',
    usage: '{items:[{when, title, detail?}]} experience or history, newest first',
    schema: obj({ items: arr(obj({ when: S(30), title: S(80), detail: S(200) }, ['when', 'title']), 12) }, ['items']),
    empty: (p, c) => !c.list(p).length,
    skeleton: `<ol class="tl">${sk(3, 'tl-sk')}</ol>`,
    render: (p, c) => `<ol class="tl">${c.list(p).map((x) => `<li><span class="when">${c.esc(x.when)}</span><b class="t">${c.esc(x.title)}</b><p class="body">${c.esc(x.detail)}</p></li>`).join('')}</ol>`,
  },
  {
    type: 'stats',
    usage: '{items:[{value(number), unit?, label, note?}], unit?} a few key numbers; unit per item (or one for all), e.g. {value: 90, unit: "%", label: "降雨概率"}',
    schema: obj({ unit: S(12), items: arr(obj({ value: N, unit: S(12), label: S(40), note: S(60) }, ['value', 'label']), 6) }, ['items']),
    empty: (p, c) => !c.list(p).length,
    skeleton: `<div class="stats">${sk(3, 'stat')}</div>`,
    render: (p, c) => `<div class="stats">${c.list(p).map((x) => {
      const v = c.num(x.value);
      const shown = v === null ? '' : c.fmt(v);
      return `<div class="stat"><b class="v${shown.length > 6 ? ' long' : ''}">${shown}<small>${v === null ? '' : c.esc(x.unit ?? p.unit)}</small></b><span class="t">${c.esc(x.label)}</span><em class="note">${c.esc(x.note)}</em></div>`;
    }).join('')}</div>`,
  },
  {
    type: 'trend',
    usage: '{items:[{label, value(number)}], unit?, note?} a line chart of how one number changes over time or order (hourly temperature, monthly users); 3–12 points in order',
    schema: obj({ unit: S(12), note: S(80), items: arr(obj({ label: S(20), value: N }, ['label', 'value']), 16, 2) }, ['items']),
    empty: (p, c) => c.list(p).filter((x) => c.num(x.value) !== null).length < 2,
    skeleton: `<div class="tr-sk sk"></div>`,
    render: (p, c) => {
      const xs = c.list(p).filter((x) => c.num(x.value) !== null);
      if (xs.length < 2) return '';
      const highlight=chartEmphasis(xs.map(x=>x.value),p);
      const { pts, line, area } = trendPaths(xs.map((x) => c.num(x.value)!));
      const u = typeof p.unit === 'string' && p.unit.length <= 2 ? c.esc(p.unit) : '';
      return `<figure class="trend" style="--n:${xs.length};--pitch:${Math.max(32,...xs.map(x=>(c.fmt(c.num(x.value)!).length+u.length)*7+8))}px"><div class="tr-plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="tr-area" d="${area}"/><path class="tr-line" d="${line}" vector-effect="non-scaling-stroke"/></svg>${xs.map((x, i) => `<span class="tr-pt${!c.live&&highlight(x.value,i)?' peak':''}" style="left:${pts[i][0].toFixed(2)}%;top:${pts[i][1].toFixed(2)}%;--i:${i}"><b>${c.fmt(c.num(x.value)!)}${u}</b></span>`).join('')}</div><div class="tr-x">${xs.map((x) => `<span>${c.esc(x.label)}</span>`).join('')}</div><figcaption>${c.esc([p.note, u ? '' : p.unit].filter(Boolean).join(' · '))}</figcaption></figure>`;
    },
  },
  {
    type: 'compare',
    usage: '{columns:[...], rows:[{label, values:[...]}]} side-by-side comparison (values in column order)',
    schema: obj({ columns: arr(S(30), 4), rows: arr(obj({ label: S(40), values: arr(S(120), 4) }, ['label', 'values']), 10) }, ['columns', 'rows']),
    empty: (p, c) => !c.list(p, 'rows').length,
    skeleton: `<div class="cmp">${sk(3, 'row-sk')}</div>`,
    render: (p, c) => {
      const cols: unknown[] = Array.isArray(p.columns) ? p.columns : [];
      return `<div class="cmp"><table><thead><tr><th></th>${cols.map((x) => `<th>${c.esc(x)}</th>`).join('')}</tr></thead><tbody>${c.list(p, 'rows').map((r) => `<tr><th>${c.esc(r.label)}</th>${cols.map((_, i) => `<td>${c.esc(Array.isArray(r.values) ? r.values[i] : '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    },
  },
  {
    type: 'steps',
    usage: '{items:[{title, detail?}]} how something works, as a numbered flow',
    schema: obj({ items: arr(obj({ title: S(60), detail: S(200) }, ['title']), 8) }, ['items']),
    empty: (p, c) => !c.list(p).length,
    skeleton: `<ol class="steps">${sk(3, 'step-sk')}</ol>`,
    render: (p, c) => `<ol class="steps">${c.list(p).map((x, i) => `<li><i class="ui">${i + 1}</i><div><b class="t">${c.esc(String(x.title ?? '').replace(/^\s*(?:[①-⑳]|\d+\s*[.、)）]|[（(]\d+[)）]|第[一二三四五六七八九十\d]+[步层]?[:：、]?)\s*/, ''))}</b><p class="body">${c.esc(x.detail)}</p></div></li>`).join('')}</ol>`,
  },
  {
    type: 'diagram',
    usage: '{structure:"flow"|"tree"|"network", nodes:[{id,label,note?,group?,kind?:"main",via?:[{from,label?,directed?}]}], edges?:[{from,to,label?,directed?}], direction?:"right"|"down"} steps with branches, parent to child, or relationships. With each node give its links from previous nodes in via. Use edges for additional links only. Set directed:false for symmetric ties.',
    schema: obj({
      title:S(60),
      structure:{type:'string',enum:[...structureKinds]},
      direction: { type: 'string', enum: ['right', 'down'] },
      nodes: arr(obj({ id: S(40), label: S(40), note: S(40), group: S(30), kind: { type: 'string', enum: ['main', ''] },
        via:arr(obj({from:S(40), label:S(30), directed:{type:'boolean'}},['from']),24,0) }, ['id', 'label']), 16, 2),
      edges: arr(obj({ from: S(40), to: S(40), label: S(30), directed:{type:'boolean'} }, ['from', 'to']), 24, 0),
    }, ['nodes']),
    empty: (p, c) => c.list(p, 'nodes').length < 1,
    skeleton: `<div class="dg-sk sk"></div>`,
    render: (p, c) => {
      const nodes=c.list(p,'nodes').slice(0,16) as Diagram['nodes'];
      return (p.title?'<strong>'+c.esc(p.title)+'</strong>':'')+
        renderDiagram(nodes,diagramEdges(nodes,p.edges).slice(0,24),p.direction,p.title);
    },
  },
  {
    type: 'layers',
    usage: '{layers:[{name, items:[...]}]} a layered architecture (e.g. interface / services / models), top layer first',
    schema: obj({ layers: arr(obj({ name: S(30), note: S(60), items: arr(S(40), 8, 0) }, ['name', 'items']), 6) }, ['layers']),
    empty: (p, c) => !c.list(p, 'layers').length,
    skeleton: `<div class="layers">${sk(3, 'layer-sk')}</div>`,
    render: (p, c) => `<div class="layers">${c.list(p, 'layers').map((l) => `<div class="layer"><div class="layer-h"><b class="t">${c.esc(l.name)}</b><span class="note">${c.esc(l.note)}</span></div><div class="layer-items">${(Array.isArray(l.items) ? l.items : []).map((x: unknown) => `<span class="chip">${c.esc(x)}</span>`).join('')}</div></div>`).join('')}</div>`,
  },
  {
    type: 'svg',
    usage: '{svg, caption?} a small custom drawing as SVG markup (viewBox up to 800x500; only basic shapes, paths and text; colors: accent fg soft muted tile line bg, or #hex). Prefer diagram for architecture; use svg only for what other blocks cannot show',
    schema: obj({ svg: S(8000), caption: S(80) }, ['svg']),
    empty: (p) => typeof p.svg !== 'string' || !p.svg.includes('<svg'),
    skeleton: `<div class="dg-sk sk"></div>`,
    render: (p, c) => `<figure class="free">${sanitizeSvg(typeof p.svg === 'string' ? p.svg.slice(0,8000) : '')}<figcaption>${c.esc(p.caption)}</figcaption></figure>`,
  },
  {
    type: 'quote',
    usage: '{text, source?, link?} a sentence quoted word for word from a page or article',
    schema: obj({ text: S(300), source: S(80), link: S(300) }, ['text']),
    render: (p, c) => {
      const l = c.link(p.link);
      return `<blockquote class="quote"><p>${c.esc(p.text)}</p><cite><span${nav(l, c.esc)} class="${l.site || l.web ? 'src go' : 'src'}">${c.esc(p.source)}</span></cite></blockquote>`;
    },
  },
  {
    type: 'chart',
    usage: '{items:[{label, value(number)}], unit?, note?} a small horizontal bar chart',
    schema: obj({ unit: S(12), note: S(80), items: arr(obj({ label: S(40), value: N }, ['label', 'value']), 10) }, ['items']),
    empty: (p, c) => !c.list(p).length,
    skeleton: `<div class="chart">${sk(3, 'bar-sk')}</div>`,
    render: (p, c) => {
      const xs = c.list(p);
      const values = xs.map(x=>c.num(x.value)??0);
      const lo = Math.min(0,...values), span = Math.max(0,...values) - lo || 1;
      const highlight=!c.live && (p.focus || p.focusRows) && chartEmphasis(values,p);
      return `<div class="chart${highlight?' focused':''}">${xs.map((x,i) => {
        const v = c.num(x.value);
        return `<div class="bar${highlight && v!==null && highlight(v,i)?' selected':''}"><span class="t">${c.esc(x.label)}</span><i><s style="margin-left:${100*(Math.min(0,v??0)-lo)/span}%;--w:${100*Math.abs(v??0)/span}%"></s></i><b class="v">${v === null ? '' : `${c.fmt(v)}${p.unit ? ` ${c.esc(p.unit)}` : ''}`}</b></div>`;
      }).join('')}<p class="legend-text">${c.esc(p.note)}</p></div>`;
    },
  },
  {
    type: 'actions',
    usage: '{items:[{label, ask?, open?}]} follow-up buttons: ask = a question to send for the visitor, open = a site path to open',
    schema: obj({ items: arr(obj({ label: S(30), ask: S(80), open: S(300) }, ['label']), 4) }, ['items']),
    render: (p, c) => `<div class="acts">${c.list(p).map((x) => {
      const l = c.link(x.open);
      return `<button type="button" class="act"${l.site ? ` data-open="${c.esc(l.site)}"` : x.ask ? ` data-ask="${c.esc(x.ask)}"` : ''}>${c.esc(x.label ?? x.ask)}</button>`;
    }).join('')}</div>`,
  },
  readingComponent,
  ...VISUALS,
];

export const REGISTRY = new Map(COMPONENTS.map((x) => [x.type, x]));
/** 自定义组件：注册到画布（同名会覆盖） */
export function registerComponent(c: GenComponent) { REGISTRY.set(c.type, c); }
export type { Props };
