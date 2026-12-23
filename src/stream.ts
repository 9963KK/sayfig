import { parsePartialJson } from './partial-json.js';
import { resolvePage, type PageResult } from './page.js';
import type { BoardSpec } from './types.js';
import { REGISTRY, textLimit } from './components.js';

export interface StreamOptions {
  signal?: AbortSignal;
  /** JSON for a board (default), or literal text from a chat SDK. */
  format?: 'json' | 'text';
  /** 一轮收到的 UTF-16 字符单元数上限，JSON 默认 256 Ki，纯文字最多 6000。 */
  maxChars?: number;
}
export interface BoardStream {
  readonly signal: AbortSignal;
  readonly closed: boolean;
  write(chunk: string): void;
  /** 立即绘制预览，通常只在测试或暂停时需要。 */
  flush(): void;
  /** 可传入服务端校验后的完整对象，纯文字模式下传完整字符串。 */
  finish(output?: unknown): PageResult | null;
  /** 保持同一份已提交的页面，重新接收模型输出。 */
  retry(): void;
  cancel(): void;
}

type Sink = {
  preview(spec: BoardSpec): void;
  retry?(): void;
  close(page: PageResult | null): void;
};

export function startStream(base: BoardSpec | null, sink: Sink, opts: StreamOptions): BoardStream {
  const controller = new AbortController();
  let raw = '', frame = 0, closed = false;
  const plain=opts.format==='text';
  const maximum=opts.maxChars??262144;
  // Treat even JSON-looking prose as one text block. Retrying, replacing
  // and cancelling still go through the same transaction as board streams.
  const exceeds=(n:number)=>n>maximum||plain&&n>textLimit;
  const textBlock=(text:unknown):BoardSpec|null=>{
    if(typeof text!=='string')throw new TypeError('Expected a plain text response');
    if(exceeds(text.length))throw new RangeError('Canvas stream is too long');
    if(!text.trim())return null;
    return {blocks:[{type:'text',text}]};
  };
  const stopFrame = () => { cancelAnimationFrame(frame); frame = 0; };
  const end = (page: PageResult | null) => {
    if (closed) return;
    closed = true;
    controller.abort();
    stopFrame();
    opts.signal?.removeEventListener('abort', cancel);
    raw = '';
    sink.close(page);
  };
  const cancel = () => end(null);
  const flush = () => {
    if (closed) return;
    stopFrame();
    const input=plain?textBlock(raw):parsePartialJson(raw);
    if(plain&&input===null)return;
    const page = resolvePage(input, base, true);
    if (page?.spec.blocks?.some(b => b.type && REGISTRY.has(b.type))) sink.preview(page.spec);
  };
  if (opts.signal?.aborted) cancel();
  else opts.signal?.addEventListener('abort', cancel, { once: true });
  return {
    signal: controller.signal,
    get closed() { return closed; },
    write(chunk) {
      if (closed) return;
      if (plain&&typeof chunk!=='string'){
        cancel();
        throw new TypeError('Expected a plain text fragment');
      }
      if (exceeds(raw.length + chunk.length)) {
        cancel();
        throw new RangeError('Canvas stream is too long');
      }
      raw += chunk;
      if (!frame) frame = requestAnimationFrame(flush);
    },
    flush,
    retry() {
      if (closed) return;
      stopFrame();
      raw = '';
      sink.retry?.();
    },
    finish(output) {
      if (closed) return null;
      try {
        const input=plain?textBlock(output===undefined?raw:output):output===undefined?JSON.parse(raw):output;
        const result = plain&&input===null?null:resolvePage(input, base);
        end(result);
        return result;
      } catch (error) {
        cancel();
        throw error;
      }
    },
    cancel,
  };
}
