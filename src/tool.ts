// 给模型的工具：canvas_show。说明和字段规则都从组件注册表生成——加组件不用改这里。
// 流式过程中不校验（能画多少画多少）；参数完整后按每个组件的字段规则校验，有错就把具体哪一块哪个字段告诉模型，让它改了再画。
import type { JSONSchema, ToolDef } from './schema.js';
import { ToolError } from './schema.js';
import { planReading } from './reading.js';
import { diagramProblem } from './structure.js';
import { validate } from './validate.js';
import { bindBlock, datasetErrors, validName } from './data.js';
import { REGISTRY } from './components.js';
import type { BlockSpec, BoardSpec } from './types.js';
import { normalizeSpec } from './normalize.js';
import { measures, relations, seriesProblem, seriesTypes } from './relations.js';

/** 可以修正纯数字字符串。不得在校验前删行、取数值前缀或缩短数据标签。 */
function fit(schema: JSONSchema | undefined, v: unknown, preserve = false): unknown {
  if (v === null || v === undefined) return undefined;
  if (!schema) return v;
  if (schema.enum && !schema.enum.includes(v as never)) return undefined;
  switch (schema.type) {
    case 'string': {
      const t = typeof v === 'number' ? String(v) : v;
      return !preserve && typeof t === 'string' && schema.maxLength !== undefined && t.length > schema.maxLength ? t.slice(0, Math.max(1, schema.maxLength - 1)) + '…' : t;
    }
    case 'number': case 'integer': {
      if (typeof v !== 'string') return v;
      if (!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(v.trim())) return v;
      const n = Number(v.replace(/,/g, ''));
      return Number.isFinite(n) && (!Number.isInteger(n) || Number.isSafeInteger(n)) ? n : v;
    }
    case 'array': {
      if (!Array.isArray(v)) return v;
      return Array.from(v, x => fit(schema.items, x, true) ?? x);
    }
    case 'object': {
      if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
      const o: Record<string, unknown> = Object.create(null);
      for (const [k, x] of Object.entries(v)) {
        const y = fit(schema.properties?.[k], x, preserve || k==='unit');
        if (y !== undefined) o[k] = y;
      }
      return o;
    }
    default: return v;
  }
}
/** 把一块按它的组件的字段规则修剪好（不认识的类型原样返回） */
export function fitBlock(b: BlockSpec): BlockSpec {
  const comp = b && typeof b.type === 'string' ? REGISTRY.get(b.type) : undefined;
  // Truncating a source clause could reverse a quoted condition or remove a cancellation.
  if (!comp || b.type==='reading') return b;
  const { type, ...props } = b;
  const block:BlockSpec = { type, ...(fit(comp.schema, props) as object) };
  if (type && type!=='stats' && seriesTypes.has(type) && block.unit===undefined && Array.isArray(block.items)) {
    const unit = block.items[0]?.unit;
    if (typeof unit==='string' && block.items.every((x:unknown)=> (x as {unit?:unknown})?.unit===unit)) block.unit=unit;
  }
  return block;
}

/** id 是画布级元数据。自定义组件也可以用严格的字段规则。 */
export function identityErrors(blocks: BlockSpec[]): string[] {
  const ids = new Set<string>();
  const errors: string[] = [];
  blocks.forEach((block, i) => {
    if (block.id === undefined) return;
    if (!validName(block.id) || ids.has(block.id)) errors.push('blocks[' + i + '].id: expected a unique nonempty id (max 128)');
    ids.add(block.id);
  });
  return errors;
}

export function validateBlock(b: BlockSpec, i: number, data?: BoardSpec['datasets']): string[] {
  const comp = b && typeof b.type === 'string' ? REGISTRY.get(b.type) : undefined;
  if (!comp) return [`blocks[${i}].type: unknown "${String(b?.type)}" (use one of ${[...REGISTRY.keys()].join(', ')})`];
  const path = `blocks[${i}] (${b.type})`;
  try {
    const bound = bindBlock(b, data);
    const { type: _t, id, ...props } = bound;
    if (comp.schema.properties?.id && id !== undefined) props.id = id;
    const errors = validate(comp.schema, props, path);
    if (!errors.length) {
      if (bound.type==='reading' && !planReading(bound))
        errors.push(path + ': check source rows, subject, lens, motif and form');
      const issue = diagramProblem(bound);
      if (issue) errors.push(path + ': ' + issue);
      const problem = seriesProblem(bound);
      if (problem) errors.push(path + '.items: ' + problem);
    }
    return errors;
  } catch (error) {
    return [path + '.' + (error as Error).message];
  }
}

/** strict 直接验证原值，适用于不允许修剪或数值转换的局部修改。 */
export function validateSpec(raw: BoardSpec, opts: { strict?: boolean } = {}): string[] {
  const spec = opts.strict ? raw : normalizeSpec(raw);
  const blocks = Array.isArray(spec?.blocks) ? spec.blocks : [];
  const errs = [...datasetErrors(spec.datasets), ...identityErrors(blocks)];
  if (blocks.length > 10) errs.push('blocks: at most 10 blocks');
  if (!blocks.length) errs.push('blocks: draw at least one block');
  blocks.forEach((b, i) => errs.push(...validateBlock(b, i, spec.datasets)));
  return errs;
}

/** 生成 canvas_show 工具（名字、标题可以换） */
export function makeGenTool(opts: { name?: string; title?: string } = {}): ToolDef<BoardSpec, unknown> {
  const comps = [...REGISTRY.values()];
  // 各组件的字段合在一起交给模型（同名字段规则不同时放宽，最终按组件校验）
  const merged: Record<string, JSONSchema> = {};
  for (const c of comps) for (const [k, v] of Object.entries(c.schema.properties ?? {})) {
    merged[k] = k in merged && JSON.stringify(merged[k]) !== JSON.stringify(v) ? {} : v;
  }
  merged.measure ??= {type:'string',enum:[...measures],description:
    'What the items already contain: original value, independent rate, delta, or percentage growthRate.'};
  merged.relation ??= {type:'string',enum:[...relations],description:
    'The relation between observations: ordered series, categories, parts of one whole, or independent metrics.'};
  return {
    name: opts.name ?? 'canvas_show',
    title: opts.title ?? '在画布上画出来',
    description: [
      'Draw a visual answer on the canvas on the right, live while you write the arguments. Use it when a picture explains better than prose: experience, projects or articles, key numbers, comparisons, how something works, a quote, a small chart, follow-up buttons.',
      'Everything on the canvas must come from tool results you already have or from the supplied data. Avoid inventing details. Keep it to 3–6 blocks with short text. It replaces what the canvas showed before; afterwards say only one or two sentences in the chat.',
      'blocks must be a JSON array of objects (not a string); each block is {id, type, ...fields}. Give each block a unique stable string id for later edits. For architecture, systems and data flow prefer diagram (boxes and arrows, laid out automatically) or layers.',
      'Choose the relation the reader needs. Ordered change needs a sequence, ranking needs comparable observations, and shares need non-overlapping parts of one whole. Never normalize independent rates or temperatures into shares, mix totals with parts, fill gaps with zero, or invent missing targets. Respect text-only requests.',
      'For numeric blocks, measure describes the supplied data, not the desired view. Preserve the raw series and its first period when the host computes changes. Mark supplied percentages explicitly as rate or growthRate.',
      'Blocks:',
      ...comps.map((c) => `- ${c.type} ${c.usage}`),
    ].join('\n'),
    inputSchema: {
      type: 'object', required: ['blocks'], additionalProperties: false,
      properties: {
        title: { type: 'string', maxLength: 40 },
        datasets: { type: 'object', description: 'Named datasets. Each value is {items: object[], unit?: string}. A block may use dataRef instead of repeating the dataset.' },
        blocks: { type: 'array', minItems: 1, maxItems: 10, items: { type: 'object', required: ['type'], properties: { type: { type: 'string', enum: comps.map((c) => c.type) }, ...merged, id: { type: 'string', minLength: 1, maxLength: 128 }, dataRef: { type: 'string', minLength: 1, maxLength: 128 } } } },
      },
    },
    normalize: (raw) => { const s = normalizeSpec(raw); return { ...s, blocks: (s.blocks ?? []).map(fitBlock) }; },
    run: (raw) => {
      const spec = normalizeSpec(raw);
      const errs = validateSpec(spec);
      if (errs.length) throw new ToolError(`Some blocks could not be drawn: ${errs.slice(0, 6).join('; ')}. Fix these fields and call ${opts.name ?? 'canvas_show'} again.`, 'INVALID_INPUT');
      return { shown: true, title: spec.title ?? '', blocks: (spec.blocks ?? []).map((b) => b.type) };
    },
  };
}
