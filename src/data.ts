import { REGISTRY } from './components.js';
import type { BlockSpec, BoardSpec, Datasets } from './types.js';

export const isRecord = (x: unknown): x is Record<string, unknown> =>
  !!x && typeof x === 'object' && !Array.isArray(x);

export function validName(name: unknown): name is string {
  return typeof name === 'string' && !!name.trim() && name.length <= 128;
}

export function datasetErrors(data: unknown): string[] {
  if (data === undefined) return [];
  if (!isRecord(data)) return ['datasets: expected an object'];
  const errors: string[] = [];
  for (const [name, set] of Object.entries(data)) {
    if (!validName(name) || !isRecord(set) || !Array.isArray(set.items) ||
        !set.items.every(isRecord) || (set.unit !== undefined && typeof set.unit !== 'string') ||
        Object.keys(set).some(k => k !== 'items' && k !== 'unit')) {
      errors.push('datasets.' + name + ': expected {items: object[], unit?: string}');
    }
  }
  return errors;
}

/** 只在校验和绘制时展开引用，快照仍只保存一份数据。 */
export function bindBlock(block: BlockSpec, data?: Datasets): BlockSpec {
  const ref = block.dataRef;
  if (ref === undefined) return block;
  if (!validName(ref) || !data || !Object.hasOwn(data, ref)) {
    throw new TypeError('dataRef: unknown dataset ' + JSON.stringify(ref));
  }
  const fields = REGISTRY.get(block.type ?? '')?.schema.properties;
  if (fields?.items?.type !== 'array') throw new TypeError('dataRef: component must accept items');
  const set = data[ref];
  if (Object.hasOwn(block, 'items') || (set.unit !== undefined && Object.hasOwn(block, 'unit'))) {
    throw new TypeError('dataRef: do not override bound items or unit');
  }
  if (set.unit !== undefined && !fields.unit) throw new TypeError('dataRef: component cannot display unit');
  const { dataRef: _, ...view } = block;
  return { ...view, ...set };
}

/** 给只接受内联 items 的下游适配器使用。 */
export function materializePage(spec: BoardSpec): BoardSpec {
  const { datasets, ...page } = spec;
  return { ...page, blocks: page.blocks?.map(b => bindBlock(b, datasets)) };
}
