export function validName(name: unknown): name is string {
  return typeof name === 'string' && !!name.trim() && name.length <= 128;
}

/** 用到的 JSON Schema 子集（足够描述工具参数） */
export type JSONSchema = {
  type?: 'object' | 'string' | 'number' | 'integer' | 'boolean' | 'array';
  title?: string;
  description?: string;
  enum?: (string | number)[];
  default?: unknown;
  properties?: Record<string, JSONSchema>;
  required?: string[];
  additionalProperties?: boolean;
  items?: JSONSchema;
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
};

export interface ToolDef<I = any, O = any> {
  /** 工具名：小写 + 下划线，Agent 用它来调用 */
  name: string;
  /** 给人看的短标题 */
  title: string;
  /** 给 Agent 看的说明：做什么、什么时候用、返回什么 */
  description: string;
  /** 输入参数（type 必须是 object） */
  inputSchema: JSONSchema & { type: 'object' };
  run(input: I): O | Promise<O>;
  /** 可选：校验之前先纠正模型常见的小错（例如数组写成了 JSON 字符串），纠正后的参数再校验、执行 */
  normalize?(input: unknown): I;
}

export class ToolError extends Error {
  constructor(message: string, public code = 'INVALID_INPUT') { super(message); this.name = 'ToolError'; }
}
