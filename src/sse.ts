import type { BoardStream } from './stream.js';
import type { PageResult } from './page.js';

export type SSEOptions = {
  toolIndex?: number;
  onSearch?:(event:{phase:'start'}|{phase:'results';count:number})=>void;
};
/** 从服务端 SSE 响应读取画布。默认支持 delta/retry/done 和 Chat Completions 正文。
 *  读取工具参数时，明确选择一个 toolIndex，避免拼接多次调用或正文。 */
export async function consumeSSE(response: Response, stream: BoardStream, opts: SSEOptions = {}): Promise<PageResult | null> {
  const reader = response.body?.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const stop = () => { reader?.cancel().catch(() => {}); };
  stream.signal.addEventListener('abort', stop, { once: true });
  try {
    if (!response.ok || !reader) throw new Error('Canvas HTTP ' + response.status);
    let buf = '';
    while (!stream.closed) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let sep: RegExpMatchArray | null;
      while ((sep = buf.match(/\r?\n\r?\n/))) {
        const lines = buf.slice(0, sep.index).split(/\r?\n/);
        buf = buf.slice(sep.index! + sep[0].length);
        const event = lines.find(l => l.startsWith('event:'))?.slice(6).trim();
        const data = lines.filter(l => l.startsWith('data:')).map(l => l.slice(5).trimStart()).join('\n');
        if (!data) continue;
        if (data.trim() === '[DONE]') return stream.finish();
        const json = JSON.parse(data);
        if (event === 'error' || json.error) throw new Error(json.error?.message ?? json.error ?? 'Canvas stream failed');
        if (event === 'retry') { stream.retry(); continue; }
        if (event === 'search') {
          if(json.phase==='start')opts.onSearch?.({phase:'start'});
          if(json.phase==='results'&&Number.isSafeInteger(json.count)&&json.count>0)
            opts.onSearch?.({phase:'results',count:json.count});
          continue;
        }
        if (event === 'done') return stream.finish(json.output);
        if (event === 'delta') { if (typeof json.d === 'string') stream.write(json.d); continue; }
        const choice = json.choices?.find((c: { index?: number }) => !c.index);
        if (['length', 'content_filter'].includes(choice?.finish_reason)) throw new Error('Incomplete model response');
        if (opts.toolIndex !== undefined) {
          for (const tool of choice?.delta?.tool_calls ?? []) {
            const part = tool.function?.arguments;
            if ((tool.index ?? 0) === opts.toolIndex && typeof part === 'string') stream.write(part);
          }
        } else if (typeof choice?.delta?.content === 'string') stream.write(choice.delta.content);
      }
      if (buf.length > 1048576) throw new RangeError('SSE event is too long');
    }
    if (stream.closed) return null;
    throw new Error('Unexpected end of canvas stream');
  } catch (error) {
    stream.cancel();
    throw error;
  } finally {
    stream.signal.removeEventListener('abort', stop);
    stop();
    reader?.releaseLock();
  }
}
