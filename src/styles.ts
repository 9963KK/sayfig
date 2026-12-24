import { groupCSS } from './reading-group-figure.js';
import { listCSS } from './reading-list-figure.js';
import { revisionCSS } from './reading-revision-figure.js';
import { directionCSS } from './reading-direction-figure.js';
import { choiceCSS } from './reading-choice-figure.js';
import { readingCSS } from './reading-styles.js';
// <gen-board> 的样式：放在 Shadow DOM 里，和页面互不影响。
// 颜色优先用页面的设计变量（--fg / --bg / --tile / --btn …，Shadow DOM 会继承），页面没有时用自带的浅色 / 深色默认值。
// 默认值跟随系统深浅色，scheme="light" / "dark" 可以固定成一套。:where() 让这几条和 :host 权重相同，
// 自带配色的主题照样能盖过它们，color-scheme 也在 presentation.ts 里还原。
const DARK = `
  --gb-fg: var(--fg, #f5f5f7); --gb-fg2: var(--fg-2, #a1a1a6); --gb-fg3: var(--fg-3, #8e8e93);
  --gb-bg: var(--bg, #000000); --gb-tile: var(--tile, #1c1c1e); --gb-tile2: var(--tile-hover, #232326);
  --gb-line: var(--line, #2c2c2e); --gb-link: var(--link, #2997ff); --gb-ink: var(--mono-bg, #2c2c2e); --gb-ink-fg: var(--mono-fg, #f5f5f7);`;
export const CSS: string = /* css */ `
:host {
  --gb-fg: var(--fg, #1d1d1f); --gb-fg2: var(--fg-2, #6e6e73); --gb-fg3: var(--fg-3, #86868b);
  --gb-bg: var(--bg, #ffffff); --gb-tile: var(--tile, #f5f5f7); --gb-tile2: var(--tile-hover, #ececf0);
  --gb-line: var(--line, #e0e0e5); --gb-accent: var(--btn, #0071e3); --gb-link: var(--link, #0066cc);
  --gb-ink: var(--mono-bg, #1d1d1f); --gb-ink-fg: var(--mono-fg, #ffffff);
  --gb-ease: cubic-bezier(.2, .8, .2, 1);
  display: block; container-type: inline-size; overflow-wrap: anywhere; color: var(--gb-fg); font: inherit; line-height: 1.6;
}
@media (prefers-color-scheme: dark) {
  :host(:where(:not([scheme=light]))) {${DARK}
  }
}
:host(:where([scheme=dark])) {${DARK}
  color-scheme: dark;
}
:host(:where([scheme=light])) { color-scheme: light; }
* { box-sizing: border-box; }
.gb { max-width: 820px; margin: 0 auto; padding: var(--board-padding, 44px 40px 96px); display: grid; grid-template-columns: minmax(0,1fr); gap: var(--board-gap, 28px); }
p { margin: 0; }
a { color: var(--gb-link); text-decoration: none; }
a:hover { text-decoration: underline; }
/* 可选字段没内容时不占位（只对 HTML 元素；SVG 的图形本来就是空元素） */
:is(span, b, p, em, small, h2, h3, h4, cite, section, div, aside, figcaption, code):empty:not(.sk) { display: none; }

/* 出现：块和条目从下面浮上来；同一批依次错开 */
@keyframes in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes grow { from { transform: scaleY(0); } to { transform: none; } }
@keyframes bar { from { width: 0; } }
@keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
@keyframes blink { 50% { opacity: 0; } }
.rt-enter { animation: in .42s var(--gb-ease) both; animation-delay: calc(var(--k, 0) * 70ms); }
/* 正在写的地方：末尾一个闪动的光标 */
.rt-caret::after { content: ""; display: inline-block; width: 2px; height: 1em; margin-left: 2px; vertical-align: -.15em; border-radius: 1px; background: var(--gb-accent); animation: blink 1s steps(1) infinite; }
/* 骨架：内容还没生成出来的块 */
.sk { border-radius: 14px; background: linear-gradient(90deg, var(--gb-tile) 0%, var(--gb-tile2) 50%, var(--gb-tile) 100%); background-size: 200% 100%; animation: shimmer 1.4s linear infinite; }

.title { margin: 0; font-size: clamp(1.6rem, 3vw, 2.2rem); line-height: 1.25; letter-spacing: -.01em; }
.block { min-width: 0; }
.h { margin: 0; font-size: 1.25rem; }
.text { color: var(--gb-fg2); font-size: 1.02rem; line-height: 1.8; }
/* md() 的输出，正文和重点提示共用。列表后面的段落不加间距：流式时下一项的「3.」会先当成段落出现，加了每项都会跳一下 */
:is(.text, .callout) :is(ul, ol, h4) { margin: 0; }
:is(.text, .callout) :is(p + p, * + ul, * + ol) { margin-top: .6em; }
:is(.text, .callout) ul { padding-left: 1.2em; }
/* 序号宽度按两位数留好，写到第 10 项时正文不移位 */
:is(.text, .callout) ol { padding-left: 1.9em; }
:is(.text, .callout) ol.long { padding-left: 0; list-style-position: inside; }
:is(.text, .callout) ol > li::marker { font-variant-numeric: tabular-nums; }
:is(.text, .callout) h4 { color: var(--gb-fg); font-size: 1.05em; line-height: 1.6; }
:is(.text, .callout) * + h4 { margin-top: 1em; }
:is(.text, .callout) h4 + :is(p, ul, ol) { margin-top: .2em; }
code { padding: .1em .35em; border-radius: 6px; background: var(--gb-tile); font-size: .9em; }

/* 重点 */
.callout { display: flex; gap: 12px; padding: 16px 18px; border-radius: 16px; background: color-mix(in srgb, var(--gb-accent) 9%, var(--gb-bg)); font-size: 1rem; line-height: 1.7; }
.callout::before { content: ""; flex: none; width: 4px; border-radius: 2px; background: var(--gb-accent); }
.callout.tip { background: color-mix(in srgb, #34c759 10%, var(--gb-bg)); }
.callout.tip::before { background: #34c759; }
.callout.warn { background: color-mix(in srgb, #ff9f0a 12%, var(--gb-bg)); }
.callout.warn::before { background: #ff9f0a; }

/* 卡片 */
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(220px,100%), 1fr)); gap: 14px; }
.card { display: grid; gap: 6px; align-content: start; min-height: 120px; padding: 18px 18px 16px; border-radius: 18px; background: var(--gb-tile); transition: transform .2s, background .2s; }
.card.go { cursor: pointer; }
.card.go:hover, .card.go:focus-visible { transform: translateY(-2px); background: var(--gb-tile2); outline: none; }
.card .t { font-size: 1.05rem; }
.sub { color: var(--gb-fg3); font-size: .82rem; }
.card .body { color: var(--gb-fg2); font-size: .9rem; line-height: 1.65; }
.tag { justify-self: start; padding: 1px 8px; border-radius: 999px; background: color-mix(in srgb, var(--gb-accent) 12%, transparent); color: var(--gb-link); font-size: .72rem; font-weight: 600; }
.more { margin-top: 4px; color: var(--gb-link); font-size: .82rem; }

/* 时间线：竖线从上往下画出来 */
.tl { position: relative; display: grid; gap: 18px; margin: 0; padding: 0 0 0 24px; list-style: none; }
.tl::before { content: ""; position: absolute; left: 5px; top: 8px; bottom: 8px; width: 2px; border-radius: 2px; background: color-mix(in srgb, var(--gb-accent) 35%, var(--gb-line)); transform-origin: top; animation: grow .8s var(--gb-ease) both; }
.tl li { position: relative; display: grid; gap: 2px; }
.tl li::before { content: ""; position: absolute; left: -24px; top: 5px; width: 12px; height: 12px; border-radius: 50%; background: var(--gb-bg); box-shadow: inset 0 0 0 3px var(--gb-accent); }
.when { color: var(--gb-fg3); font-size: .8rem; font-variant-numeric: tabular-nums; }
.tl .body { color: var(--gb-fg2); font-size: .9rem; }
.tl-sk { height: 52px; }

/* 数字 */
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(150px,100%), 1fr)); gap: 14px; }
.stat { display: grid; gap: 4px; align-content: start; min-height: 104px; padding: 18px; border-radius: 18px; background: var(--gb-tile); }
.stat .v { font-size: 2rem; line-height: 1.1; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
.stat .v.long { font-size: 1.45rem; }
.stat .v small { white-space: nowrap; }
.stat small { margin-left: 3px; font-size: .9rem; color: var(--gb-fg2); }
.stat .t { font-weight: 600; font-size: .9rem; }
.note { font-style: normal; color: var(--gb-fg3); font-size: .8rem; }

/* 对比表 */
.cmp { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: .92rem; }
th, td { padding: 11px 14px 11px 0; text-align: left; vertical-align: top; border-bottom: 1px solid var(--gb-line); }
thead th { color: var(--gb-fg3); font-size: .8rem; font-weight: 600; }
tbody th { font-weight: 600; white-space: nowrap; }
td { color: var(--gb-fg2); }
tbody tr.rt-enter { animation-name: in; }
.row-sk { height: 40px; margin-bottom: 8px; }

/* 流程 */
.steps { display: grid; margin: 0; padding: 0; list-style: none; }
.steps li { position: relative; display: grid; grid-template-columns: 34px 1fr; gap: 14px; padding-bottom: 18px; }
.steps li:not(:last-child)::before { content: ""; position: absolute; left: 16px; top: 36px; bottom: 2px; width: 2px; background: var(--gb-line); }
.steps i { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: var(--gb-ink); color: var(--gb-ink-fg); font-style: normal; font-weight: 700; font-size: .85rem; }
.steps .t { display: block; padding-top: 6px; }
.steps .body { margin-top: 2px; color: var(--gb-fg2); font-size: .9rem; }
.step-sk { height: 44px; margin-bottom: 12px; }

/* 引用 */
.quote { margin: 0; padding: 4px 0 4px 20px; border-left: 3px solid var(--gb-accent); }
.quote p { font-size: 1.15rem; line-height: 1.75; }
.quote cite { display: block; margin-top: 8px; color: var(--gb-fg3); font-style: normal; font-size: .85rem; }
.quote cite:has(.src:empty) { display: none; }
.quote cite .src::before { content: "— "; }
.src.go { color: var(--gb-link); cursor: pointer; }

/* 条形图：新出现的条从 0 长出来，数值变化时平滑过渡 */
.chart { display: grid; gap: 10px; }
.bar { display: grid; grid-template-columns: minmax(80px, 160px) 1fr minmax(48px, auto); gap: 12px; align-items: center; font-size: .9rem; }
.bar .t { color: var(--gb-fg2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bar i { height: 12px; border-radius: 6px; background: var(--gb-tile); overflow: hidden; }
.bar s { display: block; width: var(--w); height: 100%; border-radius: 6px; background: var(--gb-accent); transition: width .5s var(--gb-ease); }
.bar.rt-enter s { animation: bar .8s var(--gb-ease) both; animation-delay: calc(var(--k, 0) * 70ms); }
.bar .v { font-weight: 600; font-variant-numeric: tabular-nums; text-align: right; }
.bar-sk { height: 14px; margin: 6px 0; }

/* 开头的大数字 / 一句话结论 */
.hero { display: grid; gap: 12px; padding: 24px 26px; border-radius: 22px; background: linear-gradient(135deg, color-mix(in srgb, var(--gb-accent) 16%, var(--gb-bg)), var(--gb-tile) 70%); }
.hero .kicker { color: var(--gb-link); font-size: .85rem; font-weight: 600; letter-spacing: .02em; }
.hero-main { display: flex; align-items: center; gap: 14px 24px; flex-wrap: wrap; }
.hv { font-size: clamp(2.8rem, 7vw, 4.2rem); font-weight: 700; letter-spacing: -.04em; line-height: 1; font-variant-numeric: tabular-nums; }
.hv.none { display: none; }
.hv small { margin-left: 4px; font-size: .42em; font-weight: 600; letter-spacing: 0; color: var(--gb-fg2); vertical-align: .9em; }
.hero-t { display: grid; gap: 4px; min-width: 0; }
.hero-t .t { font-size: 1.3rem; line-height: 1.35; }
.hero-t .body { color: var(--gb-fg2); }

/* 趋势线：点放在每一列中间，下面是对齐的标签；线条不随画布拉伸变粗 */
.trend { margin: 0; }
.tr-plot { position: relative; height: 170px; margin: 0 0 6px; }
.tr-plot svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.tr-area { fill: color-mix(in srgb, var(--gb-accent) 12%, transparent); stroke: none; }
.tr-line { fill: none; stroke: var(--gb-accent); stroke-width: 2.2; stroke-linejoin: round; stroke-linecap: round; }
.tr-pt { position: absolute; width: 0; height: 0; }
.tr-pt::before { content: ""; position: absolute; left: -4.5px; top: -4.5px; width: 9px; height: 9px; border-radius: 50%; background: var(--gb-bg); box-shadow: inset 0 0 0 2.2px var(--gb-accent); }
.tr-pt b { position: absolute; left: 50%; bottom: 10px; transform: translateX(-50%); font-size: .82rem; font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
.tr-x { display: grid; grid-template-columns: repeat(var(--n), 1fr); color: var(--gb-fg3); font-size: .8rem; text-align: center; font-variant-numeric: tabular-nums; }
.tr-x span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 2px; }
.trend figcaption { margin-top: 8px; color: var(--gb-fg3); font-size: .82rem; }
.trend.rt-enter .tr-plot svg { animation: trdraw 1s var(--gb-ease) both; } /* 从左往右画出来 */
.trend.rt-enter .tr-pt { animation: fade .6s var(--gb-ease) both; animation-delay: calc(.25s + var(--i, 0) * 60ms); }
@keyframes trdraw { from { clip-path: inset(-20% 100% -20% 0); } to { clip-path: inset(-20% 0 -20% 0); } }
.tr-sk { height: 190px; }

/* 接着问 / 打开页面 */
.acts { display: flex; flex-wrap: wrap; gap: 10px; }
.act { padding: 9px 16px; border: 1px solid var(--gb-line); border-radius: 999px; background: var(--gb-bg); color: var(--gb-fg); font: inherit; font-size: .9rem; cursor: pointer; transition: border-color .2s, color .2s; }
.act:hover { border-color: var(--gb-accent); color: var(--gb-link); }

/* 框图：节点 + 连线（自动排版）。节点的位置用 transform，流式加节点时平滑移到新位置 */
.dg { overflow-x: auto; padding: 6px 0; }
.dg svg { display: block; margin: 0 auto; max-width: 100%; height: auto; overflow: visible; } /* 比画布宽：整体缩小到正好放下，不用横向滚动 */
.dg-node { transition: transform .45s var(--gb-ease); }
.dg-node rect { fill: var(--gb-tile); stroke: color-mix(in srgb, var(--gb-accent) 28%, var(--gb-line)); stroke-width: 1.2; }
.dg-node.main rect { fill: color-mix(in srgb, var(--gb-accent) 16%, var(--gb-bg)); stroke: var(--gb-accent); }
.dg-label { fill: var(--gb-fg); font-size: 13px; font-weight: 600; text-anchor: middle; dominant-baseline: central; }
.dg-note { fill: var(--gb-fg3); font-size: 11px; text-anchor: middle; dominant-baseline: central; }
.dg-edge path { fill: none; stroke: color-mix(in srgb, var(--gb-fg3) 85%, transparent); stroke-width: 1.4; }
.dg-edge.back path { stroke-dasharray: 4 4; }
.dg-head { fill: var(--gb-fg3); }
.dg-edge text { fill: var(--gb-fg2); font-size: 11px; text-anchor: middle; dominant-baseline: central; paint-order: stroke; stroke: var(--gb-bg); stroke-width: 5px; stroke-linejoin: round; }
.dg-grp rect { fill: color-mix(in srgb, var(--gb-accent) 5%, transparent); stroke: color-mix(in srgb, var(--gb-accent) 40%, transparent); stroke-width: 1; stroke-dasharray: 5 4; }
.dg-grp text { fill: var(--gb-link); font-size: 11px; font-weight: 600; }
/* 框图的出现：节点、分组淡入（不能用位移动画，会和定位的 transform 打架），连线从起点画到终点 */
@keyframes fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
.dg .rt-enter, .free .rt-enter { animation: fade .6s var(--gb-ease) both; animation-delay: calc(var(--k, 0) * 60ms); }
.dg-edge.rt-enter:not(.back) path { stroke-dasharray: 1; animation: draw .6s var(--gb-ease) both; animation-delay: calc(var(--k, 0) * 60ms); }
.dg-sk { height: 220px; }
/* 分层架构 */
.layers { display: grid; gap: 10px; }
.layer { display: grid; grid-template-columns: minmax(110px, 160px) 1fr; gap: 14px; align-items: center; padding: 14px 16px; border-radius: 16px; background: var(--gb-tile); }
.layer:first-child { background: color-mix(in srgb, var(--gb-accent) 10%, var(--gb-bg)); }
.layer-h { display: grid; gap: 2px; }
.layer-h .t { font-size: .95rem; }
.layer-items { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { padding: 5px 12px; border-radius: 999px; background: var(--gb-bg); box-shadow: inset 0 0 0 1px var(--gb-line); font-size: .85rem; }
.layer-sk { height: 58px; }
/* 模型自己画的 SVG（清洗过）：没写颜色的地方跟着主题 */
.free { margin: 0; }
.free svg { display: block; width: 100%; height: auto; max-height: 480px; color: var(--gb-fg); fill: currentColor; font-size: 13px; }
.free figcaption { margin-top: 8px; color: var(--gb-fg3); font-size: .85rem; text-align: center; }
@container (max-width: 600px) { .layer { grid-template-columns: 1fr; } }
@container (max-width: 860px) { .gb { padding: var(--board-padding, 28px 18px 72px); gap: var(--board-gap, 22px); } }
@container (max-width: 480px) {
  .tr-plot {height: 115px}
  .tr-pt b {font-size: .66rem}
  .tr-x {font-size: .72rem}
  .hero {padding: 16px 18px; gap: 7px}
  .hero-main {gap: 9px 14px}
  .hero-t .t {font-size: 1.06rem}
  .hero-t .body {font-size: .85rem}
  .bar {grid-template-columns:minmax(52px, 28%) 1fr auto; gap: 8px}
  .stats {grid-template-columns: repeat(auto-fit,minmax(min(120px,100%),1fr))}
}
@media (prefers-reduced-motion: reduce) { .rt-enter, .tl::before, .bar s, .sk, .rt-caret::after, .dg-edge path, .tr-plot svg, .tr-pt { animation: none !important; } .dg-node { transition: none; } }
${readingCSS + listCSS + groupCSS + choiceCSS + directionCSS + revisionCSS}
`;
