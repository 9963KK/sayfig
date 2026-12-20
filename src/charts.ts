export const CHARTS=`
.pending-series{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:baseline;padding:14px 0;font-variant-numeric:tabular-nums}
.pending-series small{color:var(--gb-fg3)}
.pending-series b{margin-left:4px}
.pending-series.pending-bars{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}
.pending-bars span{display:grid;grid-template-columns:minmax(0,22%) minmax(0,1fr) minmax(0,25%);align-items:center;gap:8px;overflow-wrap:anywhere}
.pending-bars i{background:var(--gb-accent);width:var(--amount);height:9px;border-radius:1px}
.pending-bars span b{text-align:right}
.trend{overflow-x:auto}
.trend .tr-plot,.trend .tr-x{min-width:calc(var(--n)*var(--pitch,32px))}
.tr-pt.peak b{z-index:1;color:var(--gb-accent)}
.tr-pt.peak::before{background:var(--gb-accent);box-shadow:0 0 0 4px color-mix(in srgb,var(--gb-accent) 15%,transparent)}
.visual{margin:0;display:grid;gap:14px;min-width:0}
.viz-title{font-size:1rem;color:var(--gb-fg)}
.viz-sk{height:166px}
.visual figcaption,.vis-unit,.legend-text{font-size:.8rem;color:var(--gb-fg3)}
.vis-unit{justify-self:end}
:host([theme]:not([theme=classic])) :is(.visual,.trend,.chart){border:1px solid var(--gb-line);border-radius:var(--radius);padding:19px 21px;background:var(--panel)}
:host([theme]:not([theme=classic])) .trend .tr-plot{margin-top:12px;background:linear-gradient(to bottom,transparent calc(100% - 1px),var(--gb-line) 1px) left top/100% 25%;height:var(--trend-height,clamp(144px,33cqi,229px))}
:host([theme]:not([theme=classic])) .tr-line{stroke-width:2.8}
:host([theme]:not([theme=classic])) .tr-area{mask-image:linear-gradient(#000,transparent);fill:color-mix(in srgb,var(--gb-accent) 36%,transparent)}
:host([theme]:not([theme=classic])) .tr-pt:before{background:var(--panel)}
:host([theme]:not([theme=classic])) .tr-pt.peak b{background:var(--gb-accent);color:var(--gb-contrast);border-radius:var(--soft-radius);font-size:.75rem;padding:2px 7px}
:host([theme=orbit]) .tr-line{filter:drop-shadow(0 2px 3px #a889ff66)}
:host([theme=sport]) .tr-area{fill:#beea59}
:host([theme=folio]) .tr-pt:before{border-radius:0}
:host([theme]:not([theme=classic])) .bar{grid-template-columns:minmax(40px,21%) 1fr auto}
:host([theme]:not([theme=classic])) .bar i,:host([theme]:not([theme=classic])) .bar s{height:14px;border-radius:var(--soft-radius)}
:host([theme]:not([theme=classic])) .chart{gap:14px}
:host([theme]:not([theme=classic])) .bar i{background:var(--gb-tile)}
:host([theme]:not([theme=classic])) .bar .v{min-width:54px}
.chart .legend-text{margin:0}
.col-scroll{overflow-x:auto;padding:0 2px}
.col-graph{position:relative;display:flex;min-width:calc(var(--n)*max(55px,var(--pitch)));height:clamp(144px,24cqi,175px);margin:28px 0 var(--col-tail,57px);background:linear-gradient(to bottom,transparent calc(100% - 1px),var(--gb-line) 1px) left top/100% 25%}
.col-graph.positive{--col-tail:32px;--col-offset:8px}
.col-graph:before{position:absolute;content:"";bottom:var(--zero);inset-inline:0;height:1px;background:var(--gb-fg3);opacity:.6}
.col-cell{flex:1;min-width:0;position:relative;font-size:.83rem;text-align:center}
.col-cell span,.col-cell b{position:absolute;left:0;width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.col-cell span{top:calc(100% + var(--col-offset,34px));color:var(--gb-fg2)}
.stick{width:min(48px,58%);position:absolute;left:50%;transform:translateX(-50%);border-radius:var(--soft-radius) var(--soft-radius) 0 0;background:color-mix(in srgb,var(--gb-accent) 56%,var(--gb-tile));transition:height .26s}
.stick.max,.col-cell:hover .stick{background:var(--gb-accent)}
.stick.max+b,.bar.selected .v{color:var(--gb-accent);font-weight:750}
.chart.focused .bar:not(.selected) s{background:color-mix(in srgb,var(--gb-accent) 36%,var(--gb-tile))}
.tile.selected{box-shadow:inset 0 0 0 2px currentColor}
.block[data-edition=auto] .col-scroll[data-metric=rate]{--gb-accent:#087751}
.block[data-edition=auto] .col-scroll[data-metric=rate] .stick{border-radius:22px 0 0 0}
.block[data-edition=auto] .col-scroll[data-metric=delta]{--gb-accent:#ce391e}
.block[data-edition=auto] .col-scroll[data-metric=delta] .stick{border-radius:0}
.ring,.radar{display:grid;grid-template-columns:minmax(156px,40%) minmax(0,1fr);align-items:center;gap:30px}
.ring-wrap{display:grid;place-items:center;max-width:215px;width:100%;justify-self:center}
.ring-wrap>*{grid-area:1 / 1;min-width:0}
.ring-wrap svg,.radar svg{width:100%;display:block}
.ring-wrap div{text-align:center;max-width:58%}
.ring-wrap strong{display:block;font-family:var(--display,inherit);font-size:clamp(1.25rem,4.8cqi,2.05rem);letter-spacing:-.04em;line-height:1.25}
.visual small{color:var(--gb-fg3)}
.key{margin:0;padding:0;list-style:none;display:grid;min-width:0}
.key li{display:flex;gap:10px;align-items:center;font-size:.88rem;border-bottom:1px solid var(--gb-line);padding:7px 0}
.key li:last-child{border-bottom:0}.key i{flex:none;width:11px;height:11px;border-radius:3px}.key b{margin-left:auto;text-align:right}
.key li>small:last-child{text-align:right;min-width:47px;font-size:.8rem}
.ribbon{height:26px;display:flex;overflow:hidden;border-radius:var(--soft-radius);margin:5px 0 12px}
.ribbon i+i{box-shadow:inset 2px 0 var(--panel)}
.radar svg{width:min(100%,260px);justify-self:center}
.radar :is(polygon,line){stroke:var(--gb-line);fill:none}.radar text{fill:var(--gb-fg2);text-anchor:middle;dominant-baseline:central;font-size:13px}
.radar .area{stroke:var(--gb-accent);stroke-width:2;fill:color-mix(in srgb,var(--gb-accent) 24%,transparent)}
.radar circle{stroke:var(--gb-accent);fill:var(--gb-bg);stroke-width:2}
.heat{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
.tile{padding:8px 2px;display:grid;justify-items:center;align-content:space-between;border-radius:var(--soft-radius);background:color-mix(in srgb,var(--gb-accent) var(--amount),var(--gb-bg));overflow-wrap:anywhere;text-align:center}
.tile small{font-size:.78rem;color:inherit;max-width:100%}
.tile b{font-size:1.05rem;max-width:100%;font-variant-numeric:tabular-nums}
.heat-scale{display:flex;align-items:center;justify-content:end;gap:9px}
.heat-scale i{width:100px;height:8px;background:linear-gradient(90deg,var(--gb-tile),var(--gb-accent));border-radius:6px}
.meters{display:grid;gap:20px}
.meter{display:grid;grid-template-columns:1fr auto auto;gap:7px 12px;align-items:center;font-size:.91rem}
.meter span{font-weight:600}.meter b{min-width:55px;text-align:right}
.meter progress{grid-column:1/-1;appearance:none;accent-color:var(--accent);width:100%;height:10px;border:none;background:var(--gb-tile);border-radius:6px;overflow:hidden}
.meter progress::-webkit-progress-bar{background:var(--gb-tile)}.meter progress::-webkit-progress-value{background:var(--accent);border-radius:6px}
.meter progress::-moz-progress-bar{background:var(--accent)}
.road{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(175px,100%),1fr));padding:0;list-style:none;gap:14px;margin:0}
.road li{display:grid;gap:7px;align-content:start;background:var(--panel);padding:18px;border:1px solid var(--gb-line);border-top:3px solid var(--gb-accent);border-radius:var(--radius)}
.road i{font-size:1.55rem;color:var(--gb-accent);font-weight:750;font-style:normal;letter-spacing:-.06em}
.road p,.road small{font-size:.84rem;color:var(--gb-fg2)}.road p{font-size:.91rem}
@container (max-width:540px){
  :host([theme]:not([theme=classic])) .gb{padding:var(--board-padding,16px);gap:var(--board-gap,14px)}
  :host([theme]:not([theme=classic])) .hero{min-height:138px;padding:16px}
  :host([theme]:not([theme=classic])) .hero:after{width:50%;background-position:75% center;mask-image:linear-gradient(90deg,transparent,#000 65%)}
  :host([theme]:not([theme=classic])) .hero .body{font-size:.8rem;max-width:67%}
  :host([theme]:not([theme=classic])) :is(.visual,.chart,.trend){padding:13px}
  :host([theme]:not([theme=classic])) .tr-pt.peak b{font-size:.66rem;padding:1px 3px}
  :host([theme]:not([theme=classic])) .stats{grid-template-columns:repeat(auto-fit,minmax(min(105px,100%),1fr))}
  :host([theme]:not([theme=classic])) .stat{padding:12px}
  :host([theme]:not([theme=classic])) .cmp :is(td,th){padding:9px 8px;font-size:.8rem}
  .ring,.radar{grid-template-columns:1fr;gap:15px}.ring-wrap,.radar svg{max-width:178px}
  .heat{gap:3px}.heat.wide{gap:4px;grid-template-columns:repeat(auto-fit,minmax(min(62px,100%),1fr))}.tile{padding:5px 2px}.tile small{font-size:.72rem}.tile b{font-size:.83rem}
  .col-graph{min-width:calc(var(--n)*var(--pitch));height:145px}.col-cell{font-size:.7rem}
  .meter{gap:7px;font-size:.81rem}.meter b{min-width:38px}
}
@media (prefers-reduced-motion: reduce){.stick{transition:none}}
`;
