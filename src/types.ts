// 画布组件（GenUI）的类型。这个目录自成一体：组件、渲染引擎、<gen-board> 元素、给模型的工具定义都在这里。
import type { JSONSchema } from './schema.js';

export type Props = Record<string, any>;
/** 渲染时可用的小工具：所有文字都要经过 esc；链接只认站内路径和 http(s) */
export type Ctx = {
  esc(s: unknown): string;
  md(s: unknown): string;
  link(u: unknown): { site?: string; web?: string };
  fmt(n: number): string;
  num(v: unknown): number | null;
  list(p: Props, key?: string): Props[];
  /** 参数还在生成中 */
  live: boolean;
};
export type GenComponent = {
  type: string;
  /** 给模型看的一行说明：什么时候用、有哪些字段 */
  usage: string;
  /** 最终参数的字段规则（流式过程中不校验，能画多少画多少） */
  schema: JSONSchema & { type: 'object' };
  /** 画出来：返回 HTML 字符串。结构要稳定（可选字段也输出空元素，CSS 用 :empty 隐藏），这样流式更新时只改文字、不重建节点 */
  render(p: Props, ctx: Ctx): string;
  /** 还没有内容时（参数刚开始生成）显示的骨架 */
  skeleton?: string;
  empty?(p: Props, ctx: Ctx): boolean;
};
export type Dataset = { items: Props[]; unit?: string };
export type Datasets = Record<string, Dataset>;
export type BlockSpec = { type?: string; id?: string; dataRef?: string } & Props;
export type BoardSpec = { title?: string; datasets?: Datasets; blocks?: BlockSpec[] };
/** path 以区块为根。可修改已声明的字段和现有数组元素。 */
export type BlockPatch = { id: string; path: string; value: unknown };
export type PatchInput = { mode: 'patch'; patches?: BlockPatch[]; datasets?: Datasets };
export type PageInput = (BoardSpec & { mode?: 'new' | 'update' }) | PatchInput | { skip: true };
