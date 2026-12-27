// 容错：模型给画布的参数常见几种小错，在这里纠正，而不是让整张画失败——
//   blocks 写成了 JSON 字符串；单个块没包成数组；块里忘了写 type；items 写成了字符串；数值写成了 "426"。
//   时间线和步骤的标题写成了 label；一张图里用 series 写了几组数。
// 流式过程中（partial=true）用容错 JSON 解析，参数没写完也能画；最终校验前也先过一遍这里。
import { structureTypes } from './structure.js';
import { parsePartialJson, unfinished } from './partial-json.js';
import type { BlockSpec, BoardSpec } from './types.js';

const parse = (s: string, partial: boolean) => {
  try { return JSON.parse(s); } catch { return partial ? parsePartialJson(s) : undefined; }
};

/** 根据字段猜块的类型 */
export function guessType(b: Record<string, any>): string | undefined {
  if (b.nodes || b.edges) return 'diagram';
  if (b.layers) return 'layers';
  if (typeof b.svg === 'string') return 'svg';
  if (b.columns || b.rows) return 'compare';
  const first = Array.isArray(b.items) ? b.items.find((x: unknown) => x && typeof x === 'object') : undefined;
  if (first) {
    if ('when' in first) return 'timeline';
    if ('ask' in first || 'open' in first) return 'actions';
    if ('value' in first) return 'stats';
    if ('title' in first) return 'cards';
  }
  if ('value' in b && typeof b.title === 'string') return 'hero';
  if (b.source) return 'quote';
  if (typeof b.text === 'string') return 'text';
  return undefined;
}

const NUM = /^-?\d+(\.\d+)?$/;
const fixNums = (x: any) => {
  if (x && typeof x === 'object' && typeof x.value === 'string' && NUM.test(x.value.trim())) {
    const value = Number(x.value);
    if (Number.isFinite(value) && (!Number.isInteger(value) || Number.isSafeInteger(value))) return { ...x, value };
  }
  return x;
};

// Entries of these blocks are named by "title". Models often carry over the chart word "label".
const titled = new Set(['timeline', 'steps', 'roadmap']);
const retitle = (x: any) => {
  if (!x || typeof x !== 'object' || Array.isArray(x) || x.title !== undefined || typeof x.label !== 'string') return x;
  const { label, ...rest } = x;
  return { ...rest, title: label };
};

// A chart holds one series. Models that want two lines, such as daily highs and
// lows, write {series:[{label, unit?, items}]}. Draw one chart per series and say
// which is which, instead of losing them all. Never draw only some of them.
const plural = new Set(['trend', 'columns', 'chart', 'heatmap']);
function eachSeries(raw: unknown, partial: boolean): unknown[] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [raw];
  const b = raw as Record<string, any>;
  if (!plural.has(b.type) || b.items !== undefined || b.dataRef !== undefined || 'keep' in b || 'replace' in b ||
      !Array.isArray(b.series) || !b.series.length) return [raw];
  // The rows of an invented series are found under one of these names.
  const points = (x: any) => [x?.items, x?.points, x?.data].find(Array.isArray);
  const complete = (x: any) => !!x && typeof x === 'object' && !!points(x);
  // While streaming, the last series may not have reached its first row.
  const rows = partial && !complete(b.series.at(-1)) ? b.series.slice(0, -1) : b.series;
  if (!rows.length || !rows.every(complete)) return [raw];
  const { series: _, ...shared } = b;
  const caption = b.type === 'trend' || b.type === 'chart' ? 'note' : 'title';
  return rows.map((row: any, i: number) => {
    const block: Record<string, any> = { ...shared, items: points(row) };
    // Only the first chart keeps the id, so that two blocks never share one.
    if (i) delete block.id;
    if (typeof row.unit === 'string') block.unit = row.unit;
    const name = typeof row.label === 'string' ? row.label.trim() : '';
    const own = typeof shared[caption] === 'string' ? shared[caption].trim() : '';
    if (name) block[caption] = own && own !== name ? name + ' · ' + own : name;
    return block;
  });
}

export function normalizeBlock(raw: unknown, partial = false): BlockSpec | null {
  if (typeof raw === 'string') return raw.trim() ? { type: 'text', text: raw } : null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const b: Record<string, any> = { ...(raw as object) };
  for (const k of ['items', 'rows', 'columns', 'nodes', 'edges', 'layers']) if (typeof b[k] === 'string') b[k] = parse(b[k], partial) ?? b[k];
  // An open JSON string may still acquire more digits or a unit in the next chunk.
  if (!partial && Array.isArray(b.items)) b.items = b.items.map(fixNums);
  if (typeof b.type !== 'string' || !b.type) { const t = guessType(b); if (t) b.type = t; }
  if (titled.has(b.type) && Array.isArray(b.items)) b.items = b.items.map(retitle);
  if (partial && (structureTypes.has(b.type)||b.type==='reading')) {
    // A half-written endpoint can already match a shorter id. Wait until
    // each structural row (including its direction, label and via) is closed.
    for (const key of ['nodes','edges','layers','items']) {
      const rows=b[key];
      if (Array.isArray(rows) && unfinished(rows.at(-1))) b[key]=rows.slice(0,-1);
    }
  }
  return b as BlockSpec;
}

export function normalizeSpec(raw: unknown, partial = false): BoardSpec {
  let spec: any = raw;
  if (typeof spec === 'string') spec = parse(spec, partial) ?? {};
  if (!spec || typeof spec !== 'object') return {};
  let blocks: any = spec.blocks;
  if (typeof blocks === 'string') blocks = parse(blocks, partial);
  if (blocks && typeof blocks === 'object' && !Array.isArray(blocks)) blocks = [blocks];
  // 只给了一个块、没有 blocks（例如直接传了 {type:"cards", items:[…]}）
  if (!blocks && (spec.type || guessType(spec))) blocks = [spec];
  const out: BoardSpec = typeof spec.title === 'string' ? { title: spec.title } : {};
  if (Object.hasOwn(spec, 'datasets')) out.datasets = spec.datasets;
  // One chart per series only while the page still holds everything. A page has room for ten blocks.
  const expanded = Array.isArray(blocks) ? blocks.map((b: unknown) => eachSeries(b, partial)) : [];
  const fits = expanded.flat().length <= 10;
  out.blocks = Array.isArray(blocks)
    ? (fits ? expanded.flat() : blocks).map((b: unknown) => normalizeBlock(b, partial)).filter(Boolean) as BlockSpec[] : [];
  return out;
}
