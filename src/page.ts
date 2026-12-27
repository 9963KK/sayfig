import { REGISTRY } from './components.js';
import { normalizeSpec } from './normalize.js';
import { applyPatch } from './patch.js';
import { bindBlock, datasetErrors } from './data.js';
import { seriesTypes, seriesProblem } from './relations.js';
import { validateBlock, identityErrors, fitBlock } from './tool.js';
import type { BlockSpec, BoardSpec } from './types.js';

export type Evidence = { name: string; title: string; args: string; result: string };
export type PresentMode = 'new' | 'update' | 'patch';

/** 资料：每个工具调用一段（参数 + 原样的结果），太长的截断，总长有上限 */
export function evidenceText(items: Evidence[], max = 11000) {
  // 每个调用平分额度（扣掉标题和参数那几行），调用再多也每个都留一段，不会把最后几个整个挤掉
  const per = Math.max(200, Math.floor(max / Math.max(1, items.length)) - 360);
  return items.map((e) => `## ${e.title}（${e.name}）\n参数：${e.args.slice(0, 300)}\n结果：${e.result.slice(0, per)}`).join('\n\n').slice(0, max);
}

/** 当前这一页给模型看：每块一行，带编号；太长的块截断（模型用 keep 引用它，不需要看全） */
export function pageText(spec: BoardSpec, max = 7000) {
  const blocks = spec.blocks ?? [];
  const per = Math.max(240, Math.floor((max - 200) / Math.max(1, blocks.length)));
  const lines = blocks.map((b, i) => {
    const { id, type, dataRef, ...rest } = b;
    const j = JSON.stringify({ id, type, dataRef, ...rest });
    return `[${i}] ${j.length > per ? j.slice(0, per) + '…（截断）' : j}`;
  });
  const data = Object.entries(spec.datasets ?? {}).map(([key, d]) =>
    JSON.stringify({ name: key, count: d.items.length, unit: d.unit }));
  return [`标题：${spec.title ?? ''}`, ...lines, ...data].join('\n').slice(0, max);
}

function replacement(old: BlockSpec, next: BlockSpec): BlockSpec {
  const b = { ...next };
  if (b.id === undefined && old.id !== undefined) b.id = old.id;
  const chart = (t?: string) => !!t && seriesTypes.has(t);
  if (chart(old.type) && chart(next.type) && !('items' in next) &&
      (!('dataRef' in next) || next.dataRef === old.dataRef)) {
    if (old.dataRef !== undefined) b.dataRef = old.dataRef;
    else b.items = old.items;
    // A new geometry cannot redefine the observations it reuses.
    for (const key of ['unit', 'measure', 'relation'] as const)
      if (old[key] !== undefined) b[key] = old[key];
    if (old.focus !== undefined && !('focus' in next)) b.focus = old.focus;
  }
  return b;
}

/** 把模型给的块（可能引用当前页的块）换成真正的块。live：还在生成，没被引用到的旧块先留在后面，免得页面一下子变短 */
export function resolveBlocks(items: unknown[], current: BoardSpec | null, live: boolean): BlockSpec[] {
  const old = current?.blocks ?? [];
  const out: BlockSpec[] = [];
  const referenced = new Set<number>();
  for (const it of items) {
    if (!it || typeof it !== 'object') { out.push(it as BlockSpec); continue; }
    const b = it as Record<string, any>;
    if (live && !('keep' in b) && !('replace' in b) && !REGISTRY.has(b.type)) continue;
    if ('keep' in b) {
      const i = Number(b.keep);
      if (Number.isInteger(i) && old[i]) { out.push(old[i]); referenced.add(i); }
      continue;
    }
    if ('replace' in b) {
      const { replace, ...rest } = b;
      const i = Number(replace);
      if (Number.isInteger(i)) referenced.add(i);
      const prior = old[i];
      const next = prior ? replacement(prior, rest) : rest;
      out.push(live && prior && validateBlock(next, i, current?.datasets).length ? prior : next);
      continue;
    }
    out.push(b);
  }
  return live ? [...out, ...old.filter((_, i) => !referenced.has(i))] : out;
}

export type ChartAdjustment = { index:number; from:string; to:string; reason:string };
export type PageResult = { mode: PresentMode; spec: BoardSpec; warnings: string[]; adjustments?: ChartAdjustment[] };

/** Only a new block can change geometry automatically. Keep all observations,
 * the binding, and the block id. A failed replace/patch stays transactional. */
function alternative(b:BlockSpec, i:number, datasets:BoardSpec['datasets']) {
  if (!b.type || !seriesTypes.has(b.type)) return;
  const fields = REGISTRY.get(b.type)?.schema.properties;
  if (!fields) return;
  let bound:BlockSpec;
  try { bound=bindBlock(b,datasets); } catch { return; }
  if (!Array.isArray(bound.items) || !bound.items.length || bound.items.length>84) return;
  const n = bound.items.length;
  const different = bound.items.some((x:{unit?:string})=>x?.unit!==undefined && x.unit!==bound.unit);
  if (different && bound.items.some((x:{unit?:string})=>!x?.unit && !bound.unit)) return;
  const type = different || bound.relation==='metrics' ? 'stats' : n>16 ? 'heatmap' : 'columns';
  if (b.type===type || validateBlock({...b,type},i,datasets).length) return;
  const problem = seriesProblem(bound);
  const limit = fields.items?.maxItems;
  if (!problem && (!limit || n<=limit)) return;
  return {type,reason:problem ?? '原图最多容纳 '+limit+' 项，已保留全部 '+n+' 项。'};
}

/** A new timeline with up to twice the entries one block holds continues in a
 * second block. Every entry is kept, in order. Steps are numbered from one in
 * each block, so they are not continued this way. */
function continued(b:BlockSpec, i:number, datasets:BoardSpec['datasets']):BlockSpec[]|undefined {
  if (b.type!=='timeline' || b.dataRef!==undefined || !Array.isArray(b.items)) return;
  const limit = REGISTRY.get('timeline')?.schema.properties?.items?.maxItems;
  const n = b.items.length;
  if (!limit || n<=limit || n>2*limit) return;
  const {id:_,...rest} = b;
  const parts = [{...b,items:b.items.slice(0,Math.ceil(n/2))},{...rest,items:b.items.slice(Math.ceil(n/2))}];
  // Any other fault in an entry is still reported against the original block.
  return parts.some(part=>validateBlock(part,i,datasets).length) ? undefined : parts;
}

/** 预览允许字段尚未写完。提交时逐块校验，坏块不能覆盖整张旧页面。 */
export function resolvePage(raw: unknown, current: BoardSpec | null = null, live = false): PageResult | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    if (live) return null;
    throw new TypeError('Expected a board object');
  }
  const obj = raw as Record<string, unknown>;
  if (obj.skip === true) return null;
  if (obj.mode === 'patch' || (!obj.mode && (Object.hasOwn(obj, 'patches') ||
      (Object.hasOwn(obj, 'datasets') && !Object.hasOwn(obj, 'blocks') && !Object.hasOwn(obj, 'title'))))) {
    try {
      if (!current) throw new TypeError('A patch requires an existing page');
      return { mode: 'patch', spec: applyPatch(current, obj), warnings: [] };
    } catch (error) {
      if (live) return null;
      throw error;
    }
  }
  const normalized = normalizeSpec(raw, live).blocks ?? [];
  const items = normalized.slice(0, 10);
  const updating = obj.mode === 'update' || (!obj.mode && items.some(b => 'keep' in b || 'replace' in b));
  if (updating && !current?.blocks?.length) {
    if (live) return null;
    throw new TypeError('An update requires an existing page');
  }
  const warnings: string[] = [];
  const adjustments:ChartAdjustment[] = [];
  const invalid = datasetErrors(obj.datasets);
  if (invalid.length) {
    if (live) return null;
    throw new TypeError(invalid[0]);
  }
  const data = obj.datasets as BoardSpec['datasets'];
  const datasets = updating && current?.datasets ? { ...current.datasets, ...data } : data;
  if (normalized.length > 10) warnings.push('Only the first 10 blocks are used');
  const mode = updating ? 'update' : 'new';
  const title = typeof obj.title === 'string' && (!updating || obj.blocks !== undefined)
    ? obj.title.slice(0, 80) : updating ? current?.title : undefined;
  if (updating && !live) {
    for (const b of items) {
      if ('keep' in b && 'replace' in b) throw new TypeError('Choose either keep or replace');
      if ('keep' in b || 'replace' in b) {
        const i = 'keep' in b ? b.keep : b.replace;
        if (!Number.isInteger(i) || !current?.blocks?.[i]) throw new RangeError('Unknown page block reference');
      }
    }
  }
  let blocks = updating ? resolveBlocks(items, current, live) : items;
  if (live && updating && data && blocks.some((b, i) =>
      b.dataRef !== undefined && validateBlock(b, i, datasets).length)) return null;
  if (!live) {
    // A page holds ten blocks. Continue a timeline only where there is room.
    let room = 10 - blocks.length;
    blocks = blocks.flatMap((b, i) => {
      if (updating && 'keep' in items[i]) {
        const errors = validateBlock(b, i, datasets);
        if (errors.length) throw new TypeError(errors[0]);
        return [b];
      }
      const original = updating && 'replace' in items[i] ? current?.blocks?.[items[i].replace] : undefined;
      // 只有新建的内联块才允许转换纯数字字符串。任何路径都不能裁掉记录。
      const candidate = !original && b.dataRef === undefined ? fitBlock(b) : b;
      const errors = validateBlock(candidate, i, datasets);
      if (!errors.length) return [candidate];
      const parts = !original && room>0 ? continued(candidate,i,datasets) : undefined;
      if (parts) { room--; return parts; }
      const change = !original && alternative(candidate,i,datasets);
      if (change) {
        adjustments.push({index:i,from:candidate.type!,to:change.type,reason:change.reason});
        return [{...candidate,type:change.type}];
      }
      if (original && data && original.dataRef !== undefined) {
        const fallbackErrors = validateBlock(original, i, datasets);
        if (fallbackErrors.length) throw new TypeError(fallbackErrors[0]);
      }
      warnings.push(...errors.map(msg => original ? msg + ' (kept previous block)' : msg));
      return original ? [original] : [];
    });
    if (!blocks.length) throw new TypeError(warnings[0] || 'Expected at least one valid block');
    const ids = identityErrors(blocks);
    if (ids.length) throw new TypeError(ids[0]);
  }
  return { mode, spec: { title, ...(datasets ? { datasets } : {}), blocks }, warnings,
    ...(adjustments.length ? {adjustments} : {}) };
}
