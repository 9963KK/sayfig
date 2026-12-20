// 框图（架构图 / 流程图）：模型只给节点和连线，这里自动排版成 SVG。
//   分层：沿着连线方向一层层排（最长路径分层），同一层里按相邻层的平均位置排序，减少交叉；
//   分组 = 泳道：每个 group 占一条独立的带（从左往右的图是横带，从上往下的图是竖带），组内节点只排在自己的带里，分组框不会互相重叠；
//   连线：往前的用三次贝塞尔曲线；回头的（形成循环）绕到图的外侧走，画成虚线，不穿过节点。
// 结构稳定：节点、连线按输入顺序输出；位置用 style 的 transform（流式加节点时，已有的节点平滑移到新位置）。
import { esc } from './text.js';

export type DNode = { id?: string; label?: string; note?: string; group?: string; kind?: string };
export type DEdge = { from?: string; to?: string; label?: string; directed?: boolean };

const CJK = /[⺀-鿿豈-﫿＀-￯]/;
/** 估算文字宽度（13px 字号：中文约 13px，西文约 7.3px） */
export const textW = (s: string, size = 13) => [...s].reduce((w, ch) => w + (CJK.test(ch) ? size : size * 0.56), 0);

/** 放不下就截断，末尾加「…」 */
const fit = (s: string, size: number, max: number) => {
  if (textW(s, size) <= max) return s;
  let t = '';
  for (const ch of s) { if (textW(t + ch + '…', size) > max) break; t += ch; }
  return t + '…';
};

type Box = { id: string; label: string; note: string; group: string; kind: string; w: number; h: number; x: number; y: number; rank: number };
type Lane = { name: string; x: number; y: number; w: number; h: number };

const LABEL_MAX = 120; // 连线文字最宽（再长截断加「…」）
const GAP_N = 16;  // 同一格里节点之间
const GAP_L = 18;  // 泳道之间
const HEAD = 26;   // 有名字的泳道：上方留出放组名的位置

export function layout(nodesIn: DNode[], edgesIn: DEdge[], dir: 'right' | 'down' = 'right') {
  // 节点：没写 id 就用 label 当 id；重复的 id 只留第一个
  const seen = new Set<string>();
  const nodes: Box[] = [];
  for (const n of nodesIn) {
    const label = String(n?.label ?? n?.id ?? '').trim();
    const id = String(n?.id ?? label).trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const w = Math.round(Math.min(230, Math.max(96, Math.max(textW(label), textW(String(n?.note ?? '').trim(), 11)) + 34)));
    const note = fit(String(n?.note ?? '').trim(), 11, w - 20);
    nodes.push({ id, label: fit(label || id, 13, w - 20), note, group: String(n?.group ?? '').trim(), kind: String(n?.kind ?? ''), w, h: note ? 58 : 42, x: 0, y: 0, rank: 0 });
  }
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges = edgesIn.filter((e) => e && byId.has(String(e.from)) && byId.has(String(e.to)) && e.from !== e.to)
    .map((e) => ({ from: String(e.from), to: String(e.to), label: String(e.label ?? '').trim(), directed:e.directed!==false, back: false }));

  // 有环（比如「生成 → 读者选择 → 继续生成」）：先从源头深度优先走一遍，指回正在走的路径上的边记为「回头的边」，
  // 分层时不算它们（否则环会把节点一层层往后推），画的时候绕到外侧
  const out = new Map(nodes.map((n) => [n.id, edges.filter((e) => e.from === n.id)]));
  const state = new Map<string, number>(); // 1 = 正在走，2 = 走完
  const visit = (id: string) => {
    state.set(id, 1);
    for (const e of out.get(id)!) { const st = state.get(e.to); if (st === 1) e.back = true; else if (!st) visit(e.to); }
    state.set(id, 2);
  };
  for (const n of nodes) if (!state.has(n.id) && !edges.some((e) => e.to === n.id)) visit(n.id);
  for (const n of nodes) if (!state.has(n.id)) visit(n.id);
  // 连线文字太长就截断；层间距按最长的文字放宽（76–148），文字不会压到节点上
  for (const e of edges) e.label = fit(e.label, 11, LABEL_MAX);
  const GAP_R = Math.round(Math.min(LABEL_MAX + 28, Math.max(76, ...edges.filter((e) => !e.back).map((e) => textW(e.label, 11) + 28))));
  // 分层：最长路径（只看往前的边，已经没有环）
  const fwd = edges.filter((e) => !e.back);
  for (let pass = 0; pass < nodes.length; pass++) {
    let changed = false;
    for (const e of fwd) {
      const r = byId.get(e.from)!.rank + 1;
      if (r > byId.get(e.to)!.rank) { byId.get(e.to)!.rank = r; changed = true; }
    }
    if (!changed) break;
  }
  const R = Math.max(0, ...nodes.map((n) => n.rank)) + 1;

  // 减少交叉：在每一层里按「相邻层里连着的节点的平均序号」排两遍
  const order = new Map(nodes.map((n, i) => [n.id, i]));
  const ranks: Box[][] = Array.from({ length: R }, () => []);
  for (const n of nodes) ranks[n.rank].push(n);
  const sweep = (r: number, key: 'from' | 'to') => {
    const bary = (n: Box) => {
      const ns = edges.filter((e) => e[key === 'from' ? 'to' : 'from'] === n.id).map((e) => order.get(e[key])!);
      return ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : order.get(n.id)!;
    };
    ranks[r].sort((a, b) => bary(a) - bary(b) || order.get(a.id)! - order.get(b.id)!);
    ranks[r].forEach((n, i) => order.set(n.id, i));
  };
  for (let r = 1; r < R; r++) sweep(r, 'from');
  for (let r = R - 2; r >= 0; r--) sweep(r, 'to');

  // 泳道：按分组第一次出现的顺序；没分组的节点也占一条（没有名字、不画框）
  const laneNames: string[] = [];
  for (const n of nodes) if (!laneNames.includes(n.group)) laneNames.push(n.group);
  const cell = (lane: string, r: number) => ranks[r].filter((n) => n.group === lane);
  const lanes: Lane[] = [];
  const slot: number[] = []; // 每一层之后那条空隙的中线：跨层的连线把文字放在这里，不压到中间层的节点

  if (dir === 'right') {
    const colW = ranks.map((l) => Math.max(0, ...l.map((n) => n.w)));
    const colX: number[] = []; colW.reduce((x, w, i) => { colX[i] = x; slot[i] = x + w + GAP_R / 2; return x + w + GAP_R; }, 0);
    let y = 0;
    for (const name of laneNames) {
      const head = name ? HEAD : 0;
      const stack = ranks.map((_, r) => cell(name, r)).map((ns) => ns.reduce((s, n) => s + n.h, 0) + GAP_N * Math.max(0, ns.length - 1));
      const laneH = Math.max(42, ...stack);
      ranks.forEach((_, r) => {
        let yy = y + head + (laneH - stack[r]) / 2;
        for (const n of cell(name, r)) { n.x = colX[r] + (colW[r] - n.w) / 2; n.y = yy; yy += n.h + GAP_N; }
      });
      const ms = nodes.filter((n) => n.group === name);
      lanes.push({ name, x: Math.min(...ms.map((n) => n.x)) - 14, y: y - 6, w: Math.max(...ms.map((n) => n.x + n.w)) - Math.min(...ms.map((n) => n.x)) + 28, h: head + laneH + 18 });
      y += head + laneH + 12 + GAP_L;
    }
  } else {
    const rowH = ranks.map((l) => Math.max(0, ...l.map((n) => n.h)));
    const anyHead = laneNames.some(Boolean) ? HEAD : 0;
    const gap = 54 + anyHead * 0.8; // 有分组名时层间多留一点：上半放连线文字，下半放组名
    const rowY: number[] = []; rowH.reduce((y, h, i) => { rowY[i] = y + anyHead; slot[i] = y + anyHead + h + 20; return y + h + gap; }, 0);
    let x = 0;
    for (const name of laneNames) {
      const stack = ranks.map((_, r) => cell(name, r)).map((ns) => ns.reduce((s, n) => s + n.w, 0) + GAP_N * Math.max(0, ns.length - 1));
      const laneW = Math.max(96, ...stack);
      ranks.forEach((_, r) => {
        let xx = x + (laneW - stack[r]) / 2;
        for (const n of cell(name, r)) { n.x = xx; n.y = rowY[r] + (rowH[r] - n.h) / 2; xx += n.w + GAP_N; }
      });
      const ms = nodes.filter((n) => n.group === name);
      lanes.push({ name, x: x - 14, y: Math.min(...ms.map((n) => n.y)) - (name ? HEAD + 6 : 6), w: laneW + 28, h: Math.max(...ms.map((n) => n.y + n.h)) - Math.min(...ms.map((n) => n.y)) + (name ? HEAD + 20 : 20) });
      x += laneW + 28 + GAP_L;
    }
  }
  return { nodes, edges, byId, lanes, slot };
}

/** 画布大约这么宽（窄的时候整张图会等比缩小）：用它来判断哪个方向排得下 */
const FIT_W = 640, FIT_H = 1400;
const fitScore = (d: { W: number; H: number }) => Math.min(1, FIT_W / d.W) * Math.min(1, FIT_H / d.H);

/** 画成 SVG（字符串）。所有文字都转义。
 *  方向：先按模型给的方向排；如果太宽、要缩得很小才放得下，而换个方向明显更清楚，就换过来（画布通常是竖长的） */
export function renderDiagram(nodesIn: DNode[], edgesIn: DEdge[], dirIn?: string, title = '') {
  const want = dirIn === 'down' ? 'down' : 'right';
  const a = draw(nodesIn, edgesIn, want, title);
  if (!a || fitScore(a) > 0.85) return a?.svg ?? '';
  const b = draw(nodesIn, edgesIn, want === 'right' ? 'down' : 'right', title)!;
  return (fitScore(b) > fitScore(a) + 0.15 ? b : a).svg;
}

function draw(nodesIn: DNode[], edgesIn: DEdge[], dir: 'right' | 'down', title: string) {
  const { nodes, edges, byId, lanes, slot } = layout(nodesIn, edgesIn, dir);
  if (!nodes.length) return null;
  const groups = lanes.filter((l) => l.name);
  const f = (v: number) => Math.round(v * 10) / 10;
  const boxes = [...nodes, ...groups];
  const top = Math.min(...boxes.map((n) => n.y)), bottom = Math.max(...boxes.map((n) => n.y + n.h));
  const left = Math.min(...boxes.map((n) => n.x)), right = Math.max(...boxes.map((n) => n.x + n.w));
  const ext = [left, top, right, bottom]; // 画布范围：节点、分组框、绕到外侧的连线、连线文字都要放得下
  const grow = (x0: number, y0: number, x1: number, y1: number) => { ext[0] = Math.min(ext[0], x0); ext[1] = Math.min(ext[1], y0); ext[2] = Math.max(ext[2], x1); ext[3] = Math.max(ext[3], y1); };

  // 连线文字不能压在节点、组名或别的连线文字上：每条按顺序找一个空位置（沿着自己的线滑动）
  type R4 = [number, number, number, number];
  const taken: R4[] = [
    ...nodes.map((n): R4 => [n.x - 2, n.y - 2, n.x + n.w + 2, n.y + n.h + 2]),
    ...groups.map((g): R4 => [g.x + 8, g.y + 4, g.x + 16 + textW(g.name, 11), g.y + 22]),
  ];
  const hit = (r: R4) => taken.some((o) => r[0] < o[2] && o[0] < r[2] && r[1] < o[3] && o[1] < r[3]);
  const place = (label: string, spots: [number, number][]) => {
    if (!label) return spots[0];
    const w = textW(label, 11) / 2 + 4;
    const box = ([x, y]: [number, number]): R4 => [x - w, y - 9, x + w, y + 9];
    const at = spots.find((p) => !hit(box(p))) ?? spots[0];
    taken.push(box(at)); grow(...box(at));
    return at;
  };
  // 三次贝塞尔上的点；沿主方向（向右 = x，向下 = y）找到某个坐标对应的 t
  type P2 = [number, number];
  const bez = (q: P2[], t: number): P2 => {
    const u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    return [0, 1].map((i) => k.reduce((s, c, j) => s + c * q[j][i], 0)) as P2;
  };
  const tAt = (q: P2[], axis: 0 | 1, v: number) => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (bez(q, m)[axis] < v) lo = m; else hi = m; } return (lo + hi) / 2; };
  const TS = [0.5, 0.36, 0.64, 0.24, 0.76, 0.14, 0.86];

  // 连线：往前的画曲线；回头的（形成循环）从离得近的那一侧绕到图外再回来，画成虚线
  const outer = { a: 0, b: 0 }; // 两侧各自往外错开，多条不叠在一起
  const edgeSvg = edges.map((e) => {
    const a = byId.get(e.from)!, b = byId.get(e.to)!;
    const back = e.back || a.rank >= b.rank;
    let d: string, at: P2;
    if (!back) {
      const R = dir === 'right';
      const p0: P2 = R ? [a.x + a.w, a.y + a.h / 2] : [a.x + a.w / 2, a.y + a.h];
      const p3: P2 = R ? [b.x - 2, b.y + b.h / 2] : [b.x + b.w / 2, b.y - 2];
      const ax = R ? 0 : 1;
      const dd = Math.max(R ? 28 : 24, (p3[ax] - p0[ax]) / 2);
      const c1: P2 = R ? [p0[0] + dd, p0[1]] : [p0[0], p0[1] + dd], c2: P2 = R ? [p3[0] - dd, p3[1]] : [p3[0], p3[1] - dd];
      const q = [p0, c1, c2, p3];
      d = `M${f(p0[0])} ${f(p0[1])} C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p3[0])} ${f(p3[1])}`;
      // 先试紧挨着起点的那条空隙（跨了好几层时不会落在中间层的节点上），再沿线滑动
      const t0 = tAt(q, ax, slot[a.rank]);
      at = place(e.label, [t0, ...TS.map((t) => t0 * 0.3 + t * 0.7), ...TS].map((t) => bez(q, t)));
    } else if (dir === 'right') {
      // 从节点的上边（或下边）出去，绕过整张图的上方（或下方），落到目标节点同一侧
      const up = a.y + a.h / 2 + b.y + b.h / 2 <= top + bottom;
      const k = up ? outer.a++ : outer.b++, s = up ? -1 : 1;
      const yy = up ? top - 20 - 16 * k : bottom + 20 + 16 * k;
      const sx = a.x + a.w / 2, tx = b.x + b.w / 2, sy = up ? a.y : a.y + a.h, ty = up ? b.y - 2 : b.y + b.h + 2, t = tx < sx ? -10 : 10;
      d = `M${f(sx)} ${f(sy)} V${f(yy - 10 * s)} Q${f(sx)} ${f(yy)} ${f(sx + t)} ${f(yy)} H${f(tx - t)} Q${f(tx)} ${f(yy)} ${f(tx)} ${f(yy - 10 * s)} V${f(ty)}`;
      grow(left, yy - 8, right, yy + 8);
      at = place(e.label, TS.map((r): P2 => [sx + (tx - sx) * r, yy]));
    } else {
      const lt = a.x + a.w / 2 + b.x + b.w / 2 <= left + right;
      const k = lt ? outer.a++ : outer.b++, s = lt ? -1 : 1;
      const xx = lt ? left - 20 - 16 * k : right + 20 + 16 * k;
      const sy = a.y + a.h / 2, ty = b.y + b.h / 2, sx = lt ? a.x : a.x + a.w, tx = lt ? b.x - 2 : b.x + b.w + 2, t = ty < sy ? -10 : 10;
      d = `M${f(sx)} ${f(sy)} H${f(xx - 10 * s)} Q${f(xx)} ${f(sy)} ${f(xx)} ${f(sy + t)} V${f(ty - t)} Q${f(xx)} ${f(ty)} ${f(xx - 10 * s)} ${f(ty)} H${f(tx)}`;
      grow(xx - 8, top, xx + 8, bottom);
      at = place(e.label, TS.map((r): P2 => [xx, sy + (ty - sy) * r]));
    }
    return `<g class="dg-edge${back ? ' back' : ''}"><path d="${d}" pathLength="1"${e.directed?' marker-end="url(#dg-arrow)"':''}/><text x="${f(at[0])}" y="${f(at[1])}">${esc(e.label)}</text></g>`;
  }).join('');

  const P = 12;
  const minX = ext[0] - P, minY = ext[1] - P, W = ext[2] - ext[0] + 2 * P, H = ext[3] - ext[1] + 2 * P;

  const svg = `<div class="dg"><svg viewBox="${f(minX)} ${f(minY)} ${f(W)} ${f(H)}" width="${f(W)}" height="${f(H)}" role="img" aria-label="${esc(title || nodes.map((n) => n.label).join('、'))}">`
    + `<defs><marker id="dg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="dg-head" d="M0 0L10 5L0 10z"/></marker></defs>`
    + `<g class="dg-groups">${groups.map((g) => `<g class="dg-grp"><rect x="${f(g.x)}" y="${f(g.y)}" width="${f(g.w)}" height="${f(g.h)}" rx="14"/><text x="${f(g.x + 12)}" y="${f(g.y + 17)}">${esc(g.name)}</text></g>`).join('')}</g>`
    + `<g class="dg-edges">${edgeSvg}</g>`
    + `<g class="dg-nodes">${nodes.map((n) => `<g class="dg-node${n.kind === 'main' ? ' main' : ''}" style="transform:translate(${f(n.x)}px,${f(n.y)}px)"><rect width="${n.w}" height="${n.h}" rx="12"/><text class="dg-label" x="${f(n.w / 2)}" y="${n.note ? 21 : f(n.h / 2)}">${esc(n.label)}</text><text class="dg-note" x="${f(n.w / 2)}" y="40">${esc(n.note)}</text></g>`).join('')}</g>`
    + `</svg></div>`;
  return { svg, W, H };
}
