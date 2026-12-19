// 精简版 JSON Schema 校验（只覆盖工具参数用到的关键字），并补齐默认值
import type { JSONSchema } from './schema.js';

const typeOf = (v: unknown) => (Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v);

export function validate(schema: JSONSchema, value: unknown, path = 'input'): string[] {
  const errs: string[] = [];
  const t = schema.type;
  if (t) {
    const actual = typeOf(value);
    const ok =
      t === 'integer' ? actual === 'number' && Number.isInteger(value) :
      t === 'number' ? actual === 'number' && Number.isFinite(value as number) :
      actual === t;
    if (!ok) return [`${path}: expected ${t}, got ${actual}`];
  }
  if (schema.enum && !schema.enum.includes(value as string | number)) errs.push(`${path}: must be one of ${schema.enum.join(', ')}`);
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) errs.push(`${path}: must be >= ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) errs.push(`${path}: must be <= ${schema.maximum}`);
  }
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) errs.push(`${path}: length must be >= ${schema.minLength}`);
    if (schema.maxLength !== undefined && value.length > schema.maxLength) errs.push(`${path}: length must be <= ${schema.maxLength}`);
  }
  if (t === 'object' && value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    for (const k of schema.required ?? []) if (obj[k] === undefined) errs.push(`${path}.${k}: is required`);
    for (const [k, v] of Object.entries(obj)) {
      const sub = schema.properties?.[k];
      if (sub) errs.push(...validate(sub, v, `${path}.${k}`));
      else if (schema.additionalProperties === false) errs.push(`${path}.${k}: unknown property`);
    }
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) errs.push(`${path}: must have at least ${schema.minItems} items`);
    if (schema.maxItems !== undefined && value.length > schema.maxItems) errs.push(`${path}: must have at most ${schema.maxItems} items`);
  }
  if (t === 'array' && Array.isArray(value) && schema.items) value.forEach((v, i) => errs.push(...validate(schema.items!, v, `${path}[${i}]`)));
  return errs;
}
