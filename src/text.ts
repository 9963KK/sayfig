// 文字处理：转义、极简 Markdown（链接 / 加粗 / 行内代码 / 列表）、数字格式、链接分类
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** 链接分类：站内路径（/xxx，在画布里打开）、外部 http(s)（新标签页）；其他一律当作没有链接 */
export function link(u: unknown): { site?: string; web?: string } {
  if (typeof u !== 'string' || /[\\\x00-\x1f\x7f]/.test(u)) return {};
  if (/^\/(?!\/)/.test(u)) return { site: u };
  if (/^https?:\/\//i.test(u)) return { web: u };
  return {};
}

export function md(raw: unknown) {
  const inline = (t: string) => esc(t)
    .replace(/`([^`\n]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, text, url) => {
      const l = link(url.replace(/&amp;/g, '&'));
      return l.site ? `<a href="${esc(l.site)}" data-open="${esc(l.site)}">${text}</a>` : l.web ? `<a href="${esc(l.web)}" target="_blank" rel="noopener">${text}</a>` : text;
    })
    .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/\*\*/g, '');
  const out: string[] = []; let list: string[] = [];
  const flush = () => { if (list.length) { out.push(`<ul>${list.map((x) => `<li>${x}</li>`).join('')}</ul>`); list = []; } };
  for (const line of String(raw ?? '').split('\n')) {
    const m = line.match(/^\s*(?:[-•*]|\d+[.、])\s+(.*)$/);
    if (m) { list.push(inline(m[1])); continue; }
    flush();
    if (line.trim()) out.push(`<p>${inline(line)}</p>`);
  }
  flush();
  return out.join('');
}

export const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
/** 大数加千分位；其余保留 6 位有效数字（余额 9.999596 显示 9.9996，不能四舍五入成 10；扣费 0.000404 不能显示成 0） */
export const fmt = (v: number) => (Math.abs(v) >= 1000 ? v.toLocaleString('zh-CN', { maximumFractionDigits: 2 }) : String(Number(v.toPrecision(6))));
/** Keep chart labels distinct when two percentages would otherwise look tied. */
export function rateFormatter(values:number[]) {
  const all=[...new Set(values.filter(Number.isFinite))];
  for (let digits=2;digits<=8;digits++) {
    const show=(v:number)=>String(Number(v.toFixed(digits)));
    if (all.every(x=>!x || show(x)!=='0') && new Set(all.map(show)).size===all.length) return show;
  }
  return (v:number)=>String(v);
}
export const list = (p: Record<string, any>, key = 'items') => (Array.isArray(p?.[key]) ? p[key].filter((x: unknown) => x && typeof x === 'object') : []);
