// Preserve the distinction between a complete row and an object closed only
// to parse a preview. Keep this metadata out of the public JSON and snapshots.
const openObjects = new WeakSet<object>();
export const unfinished = (value:object) => openObjects.has(value);

/** 仅用于预览。记录最后一个已有值的位置，未完成的键、转义和数值留给下一帧。 */
export function parsePartialJson(raw: string): unknown {
  const text = raw.trim();
  if (!text) return {};
  try { return JSON.parse(text); } catch { /* partial */ }
  const stack: string[] = [];
  let end = 0, suffix = '', inString = false, key = false, last = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (ch === '"') {
        inString = false;
        if (!key) { end = i + 1; suffix = ''; }
        last = ch;
      } else {
        if (ch === '\\') {
          if (++i >= text.length) break;
          if (text[i] === 'u') {
            if (!/^[0-9a-f]{4}$/i.test(text.slice(i + 1, i + 5))) break;
            i += 4;
          }
        }
        if (!key) end = i + 1;
      }
      continue;
    }
    if (/\s/.test(ch)) continue;
    if (ch === '"') {
      key = stack.at(-1) === '}' && (last === '{' || last === ',');
      inString = true;
      if (!key) { end = i + 1; suffix = '"'; }
    } else if (ch === '{' || ch === '[') {
      stack.push(ch === '{' ? '}' : ']');
      end = i + 1;
    } else if (ch === '}' || ch === ']') {
      if (stack.pop() !== ch) return {};
      end = i + 1;
    } else if (ch !== ',' && ch !== ':') {
      const token = text.slice(i).match(/^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/)?.[0];
      if (!token) break;
      i += token.length - 1;
      // The next chunk can turn 1 into 126, 1.2 or 1e5. A delimiter seals a number.
      if (/^[-\d]/.test(token) && !/[\s,\]}]/.test(text[i+1] ?? '')) break;
      end = i + 1;
      last = 'v';
      continue;
    }
    last = ch;
  }
  try {
    const result=JSON.parse(text.slice(0, end) + suffix + stack.reverse().join(''));
    let tail=result;
    for(let i=0;i<stack.length && tail && typeof tail==='object';i++) {
      openObjects.add(tail);
      tail=Array.isArray(tail)?tail.at(-1):Object.values(tail).at(-1);
    }
    return result;
  }
  catch { return {}; }
}
