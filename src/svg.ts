// 模型自己画的 SVG：只留下安全的子集再显示。
//   元素：svg g rect circle ellipse line polyline polygon path text tspan title defs marker
//   属性：几何、文字排版、描边填充；颜色只能是主题色关键字（accent fg soft muted tile line bg）、#十六进制、none、currentColor
//   去掉：脚本、事件属性（on*）、链接（href）、外部引用（url() 只允许指向本图里的 #id）、style、foreignObject 等
// 没写完的 SVG 也能解析（浏览器的 HTML 解析器会自动补全），所以流式生成时可以一边写一边画。
const TAGS = new Set(['svg', 'g', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'path', 'text', 'tspan', 'title', 'defs', 'marker']);
const ATTRS = new Set(['viewbox', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'points', 'd', 'transform',
  'fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity', 'stroke-opacity',
  'font-size', 'font-weight', 'text-anchor', 'dominant-baseline', 'dx', 'dy', 'marker-end', 'marker-start', 'id',
  'refx', 'refy', 'markerwidth', 'markerheight', 'orient', 'preserveaspectratio']);
/** 主题色关键字 → 画布的设计变量（深浅色自动跟着变） */
const TOKENS: Record<string, string> = { accent: 'var(--gb-accent)', fg: 'var(--gb-fg)', soft: 'var(--gb-fg2)', muted: 'var(--gb-fg3)', tile: 'var(--gb-tile)', line: 'var(--gb-line)', bg: 'var(--gb-bg)' };
const COLOR = /^(#[0-9a-f]{3,8}|none|currentcolor)$/i;
const NUMS = /^[-\d.,\s eE]+$/;
const TRANSFORM = /^((translate|scale|rotate|matrix|skewX|skewY)\([-\d.,\s eE]+\)\s*)+$/;

function clean(el: Element) {
  for (const child of Array.from(el.children)) {
    if (!TAGS.has(child.tagName.toLowerCase())) child.remove(); else clean(child);
  }
  const styles: string[] = [];
  for (const { name, value } of Array.from(el.attributes)) {
    const n = name.toLowerCase(), v = value.trim();
    let ok = ATTRS.has(n);
    if (ok && (n === 'fill' || n === 'stroke')) {
      if (Object.hasOwn(TOKENS, v.toLowerCase())) { styles.push(`${n}:${TOKENS[v.toLowerCase()]}`); el.removeAttribute(name); continue; }
      ok = COLOR.test(v);
    }
    if (ok && (n === 'marker-end' || n === 'marker-start')) ok = /^url\(#[\w-]+\)$/.test(v);
    if (ok && n === 'transform') ok = TRANSFORM.test(v);
    if (ok && n === 'id') ok = /^[\w-]{1,40}$/.test(v);
    if (ok && ['x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'stroke-width', 'opacity', 'fill-opacity', 'stroke-opacity', 'font-size', 'dx', 'dy', 'refx', 'refy', 'markerwidth', 'markerheight'].includes(n)) ok = NUMS.test(v) || /^\d+(\.\d+)?%$/.test(v);
    if (!ok) el.removeAttribute(name);
  }
  if (styles.length) el.setAttribute('style', styles.join(';'));
}

/** 把模型给的 SVG 清洗成安全的子集；不是 SVG 就返回空字符串（只能在浏览器里用） */
export function sanitizeSvg(src: unknown): string {
  if (typeof src !== 'string' || typeof document === 'undefined') return '';
  const tpl = document.createElement('template');
  tpl.innerHTML = src;
  const svg = tpl.content.querySelector('svg');
  if (!svg) return '';
  clean(svg);
  svg.setAttribute('role', 'img');
  svg.removeAttribute('width'); svg.removeAttribute('height'); // 大小由画布控制：最大铺满宽度
  return svg.outerHTML;
}
