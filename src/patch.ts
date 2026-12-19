import { REGISTRY } from './components.js';
import { datasetErrors, isRecord, validName } from './data.js';
import { validateSpec } from './tool.js';
import { ToolError, type ToolDef, type JSONSchema } from './schema.js';
import type { BoardSpec, BlockSpec, PatchInput } from './types.js';

// 只允许组件字段、数组下标以及 type / dataRef。禁止沿着原型链读写。
const reserved = new Set(['__proto__', 'prototype', 'constructor']);
function writeAt(node: unknown, schema: JSONSchema, parts: string[], value: unknown): unknown {
  const [key, ...rest] = parts;
  if (Array.isArray(node) && schema.type === 'array') {
    if (!/^(0|[1-9]\d*)$/.test(key) || +key >= node.length) throw new RangeError('invalid array index');
    const result = node.slice();
    result[+key] = rest.length ? writeAt(node[+key], schema.items ?? {}, rest, value) : value;
    return result;
  }
  const fields = schema.properties;
  if (!isRecord(node) || reserved.has(key) || !fields || !Object.hasOwn(fields, key)) {
    throw new TypeError('field not editable: ' + key);
  }
  if (rest.length && !Object.hasOwn(node, key)) throw new TypeError('missing parent: ' + key);
  return { ...node, [key]: rest.length ? writeAt(node[key], fields[key], rest, value) : value };
}

function change(block: BlockSpec, path: string, value: unknown): BlockSpec {
  if (value === undefined) throw new TypeError('missing value');
  if (path === '/type') {
    if (typeof value !== 'string' || !REGISTRY.has(value)) throw new TypeError('unknown component type');
    return { ...block, type: value };
  }
  if (path === '/dataRef') {
    if (!validName(value)) throw new TypeError('invalid dataRef');
    return { ...block, dataRef: value };
  }
  const comp = REGISTRY.get(block.type ?? '');
  if (!comp || !path.startsWith('/') || path === '/id') throw new TypeError('invalid path');
  const parts = path.slice(1).split('/');
  if (parts.some(k => !k || reserved.has(k))) throw new TypeError('invalid path');
  return writeAt(block, comp.schema, parts, value) as BlockSpec;
}

/** 基于同一份已提交快照应用整批修改。验证通过之前绝不提交中间结果。 */
export function applyPatch(current: BoardSpec, input: Record<string, unknown>): BoardSpec {
  if (!current.blocks?.length) throw new TypeError('A patch requires an existing page');
  if (Object.keys(input).some(k => !['mode', 'patches', 'datasets'].includes(k))) {
    throw new TypeError('A patch accepts only patches and datasets');
  }
  const edits = input.patches === undefined ? [] : input.patches;
  const errors = datasetErrors(input.datasets);
  if (errors.length) throw new TypeError(errors[0]);
  if (!Array.isArray(edits) || (!edits.length && !Object.keys(input.datasets ?? {}).length)) {
    throw new TypeError('Expected patches or datasets');
  }
  const blocks = current.blocks.slice();
  const next: BoardSpec = { ...current, blocks };
  if (input.datasets) next.datasets = { ...current.datasets, ...input.datasets };
  for (const [i, edit] of edits.entries()) {
    if (!isRecord(edit) || !validName(edit.id) || typeof edit.path !== 'string' ||
        !Object.hasOwn(edit, 'value') || Object.keys(edit).some(k => !['id','path','value'].includes(k))) {
      throw new TypeError('patches[' + i + ']: expected {id, path, value}');
    }
    const at = blocks.findIndex(b => b.id === edit.id);
    if (at < 0) throw new RangeError('patches[' + i + ']: unknown block id ' + edit.id);
    try { blocks[at] = change(blocks[at], edit.path, edit.value); }
    catch (error) {
      throw new TypeError('patches[' + i + '] ' + edit.id + edit.path + ': ' + (error as Error).message);
    }
  }
  // 不能调用 fitBlock，组件容量变小也不能静默裁掉旧数据。
  const invalid = validateSpec(next, { strict: true });
  if (invalid.length) throw new TypeError(invalid.join(' | '));
  return next;
}


/** 绑定本轮快照。run 只计算结果，是否提交到某个画布由调用方决定。 */
export function makePatchTool(current: BoardSpec): ToolDef<Omit<PatchInput, 'mode'>, BoardSpec> {
  return {
    name: 'canvas_patch',
    title: '局部修改画布',
    description: 'Edit this page in place. Use stable block ids. To switch the distance plot to bars send {"patches":[{"id":"distance","path":"/type","value":"chart"}]}. Keep unchanged data off the wire. Use /items/1/title for the second card of an inline list.',
    inputSchema: {
      type: 'object', additionalProperties: false,
      properties: {
        patches: { type: 'array', items: {
          type: 'object', required: ['id','path','value'], additionalProperties: false,
          properties: { id: { type: 'string' }, path: { type: 'string' }, value: {} },
        } },
        datasets: { type: 'object', description: 'Only changed named datasets, each with items and optional unit.' },
      },
    },
    run(input) {
      try { return applyPatch(current, input); }
      catch (error) { throw new ToolError((error as Error).message); }
    },
  };
}
