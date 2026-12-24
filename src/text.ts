// 文字处理：转义、极简 Markdown（链接 / 加粗 / 行内代码 / 列表 / 小标题）、数字格式、链接分类
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** 链接分类：站内路径（/xxx，在画布里打开）、外部 http(s)（新标签页）；其他一律当作没有链接 */
export function link(u: unknown): { site?: string; web?: string } {
  if (typeof u !== 'string' || /[\\\x00-\x1f\x7f]/.test(u)) return {};
  if (/^\/(?!\/)/.test(u)) return { site: u };
  if (/^https?:\/\//i.test(u)) return { web: u };
  return {};
}

/** esc 的逆运算 */
const unesc = (s: string) => s.replace(/&(amp|lt|gt|quot|#39);/g, (_m, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[k as string]!);

export function md(raw: unknown) {
  const inline = (t: string) => {
    // 链接的开始标签先用 <序号> 占位，免得加粗改到地址里的 **。原文的 < 都已转义，冒充不了占位
    const open: string[] = [];
    return esc(t)
      .replace(/`([^`\n]+)`/g, '<code>$1</code>')
      // 地址里可以有一层成对的括号：wiki/水星_(行星)。先还原成原文，再分类和转义
      .replace(/\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g, (_m, text, url) => {
        const l = link(unesc(url.replace(/<\/?code>/g, '`'))), to = esc(l.site ?? l.web);
        if (!to) return text;
        const attrs = l.site ? `data-open="${to}"` : 'target="_blank" rel="noopener"';
        return `<${open.push(`<a href="${to}" ${attrs}>`) - 1}>${text}</a>`;
      })
      .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/\*\*/g, '')
      .replace(/<(\d+)>/g, (_m, i) => open[i]);
  };
  // from：有序列表写着的第一个序号，项目符号列表为 null
  const out: string[] = []; let list: string[] = [], from: number | null = null;
  const flush = () => {
    if (!list.length) return;
    const items = list.map((x) => `<li>${x}</li>`).join('');
    // 数到三位以上时左边留的宽度放不下，会被裁掉开头几位：加 long，序号改排在正文里
    out.push(from === null ? `<ul>${items}</ul>` : `<ol${from === 1 ? '' : ` start="${from}"`}${from + list.length > 100 ? ' class="long"' : ''}>${items}</ol>`);
    list = [];
  };
  for (const line of String(raw ?? '').split('\n')) {
    // 序号最多 9 位（同 CommonMark）：再长浏览器数不了，留作普通文字才看得到原来的数
    const m = line.match(/^\s*(?:[-•*]|(\d{1,9})[.、])\s+(.*)$/);
    if (m) {
      const n = m[1] ? Number(m[1]) : null;
      if ((n === null) !== (from === null)) flush();
      if (!list.length) from = n;
      list.push(inline(m[2])); continue;
    }
    flush();
    if (/^[#\s]*$/.test(line)) continue; // 空行，或者标题刚写出 #
    const h = line.trim().match(/^#{1,6}\s+(.*)$/s);
    out.push(h ? `<h4>${inline(h[1].replace(/\s#+$/, '').trimEnd())}</h4>` : `<p>${inline(line)}</p>`);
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
