// 宿主页控制边缘留白，配色只提供变量。按画布实际宽度切换分栏。
export const LAYOUT_CSS = `
.lc-slide[hidden],.lc-navigation[hidden]{display:none!important}
:host([theme=classic]) .tr-plot{margin-top:12px}
:host([layout]) .gb:is([data-layout=dashboard],[data-layout=magazine],[data-layout=slides]){
  max-width:1024px;gap:18px;padding:var(--board-padding,clamp(14px,4cqi,34px));color:var(--gb-fg);
  --print-face:Georgia,'Songti SC','Noto Serif CJK SC',serif
}
:host([layout]) .gb:not([data-layout=flow]) .title{padding:0;border:0}
:host([layout]) .gb:not([data-layout=flow]) .hero{
  background:none;border:0;border-radius:0;padding:0;min-height:0;color:inherit;overflow:visible
}
:host([layout]) .gb:not([data-layout=flow]) .hero:after{display:none}
:host([layout]) .gb:not([data-layout=flow]) .hero :is(.t,.body,.kicker,.hv,small){max-width:none;color:inherit;order:initial}
:host([layout]) .gb:not([data-layout=flow]) .hero .body{opacity:.82;font-size:.925rem;line-height:1.65}
:host([layout]) .gb:not([data-layout=flow]) .hv small{vertical-align:baseline;margin-left:6px;font-size:.35em;letter-spacing:0}
:host([layout]) .gb:not([data-layout=flow]) :is(.visual,.trend,.chart){
  background:none;border:0;padding:0;border-radius:0;box-shadow:none
}
:host([layout]) .gb:not([data-layout=flow]) .tr-plot{margin-top:18px}
.lc-tile,.lc-column,.lc-slide{display:grid;grid-template-columns:minmax(0,1fr);min-width:0;gap:12px;align-content:center}

/* 看板 */
:host([layout]) .gb[data-layout=dashboard]{background:var(--gb-tile);gap:15px}
:host([layout]) .gb[data-layout=dashboard] .title{font-size:clamp(1.2rem,3.1cqi,1.65rem);line-height:1.4;letter-spacing:-.02em}
.lc-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.lc-paired{grid-template-columns:minmax(0,.96fr) minmax(0,1.9fr)}
.lc-wide{grid-column:1/-1}
.lc-tile,.lc-metrics>div{background:var(--panel);border-radius:var(--radius);border:1px solid var(--gb-line);padding:clamp(14px,2.5cqi,22px)}
.lc-tile{container-type:inline-size}
.lc-label{font-weight:650;font-size:.9rem;line-height:1.4}
.lc-summary{
  position:relative;isolation:isolate;overflow:hidden;border:0;color:white;
  background:linear-gradient(145deg,color-mix(in srgb,var(--gb-accent) 78%,#0d1a35),color-mix(in srgb,var(--gb-accent) 40%,#0d1a35))
}
.lc-summary:before{content:"";position:absolute;z-index:-1;inset:0;background:repeating-radial-gradient(circle at 100% 0%,transparent 0 18px,#ffffff24 19px,transparent 20px);mask-image:linear-gradient(220deg,#000,transparent 63%)}
:host([layout]) .gb[data-layout=dashboard] .hero{gap:12px}
:host([layout]) .gb[data-layout=dashboard] .hero :is(.hero-main,.hero-t){display:contents}
:host([layout]) .gb[data-layout=dashboard] .hero .t{font-size:1rem}
:host([layout]) .gb[data-layout=dashboard] .hero .hv{order:1;font-size:clamp(2.4rem,26cqi,4.3rem);font-weight:720;letter-spacing:-.05em}
:host([layout]) .gb[data-layout=dashboard] .hero .body{order:2;font-size:.86rem}
.lc-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.lc-metrics>div{display:grid;gap:4px;align-content:start;padding-block:15px}
.lc-metrics span,.lc-metrics em{display:flex;align-items:center;gap:7px;color:var(--gb-fg2);font-size:.8rem;font-style:normal}
.lc-metrics svg{width:16px;fill:none;stroke:var(--gb-accent);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.lc-metrics strong{font-size:clamp(1.3rem,4.3cqi,2rem);line-height:1.2;letter-spacing:-.02em}
.lc-metrics small{font-size:.54em;margin-left:4px;color:var(--gb-fg2);font-weight:500}
:host([layout]) .gb[data-layout=dashboard] .stat{background:var(--panel);border:0;border-radius:0;padding:4px}
:host([layout]) .gb[data-layout=dashboard] .stat .v{color:var(--gb-link)}
:host([layout]) .gb[data-layout=dashboard] .card{border:0;background:var(--gb-tile)}
:host([layout]) .gb[data-layout=dashboard] .callout{padding:0;background:none}

/* 杂志 */
.lc-mast,.lc-legend,.lc-rubric{display:flex;align-items:center;gap:13px;font-size:.76rem;color:var(--gb-fg2);letter-spacing:.1em;font-weight:550}
.lc-mast{border-top:3px solid var(--gb-fg);padding-top:8px}
.lc-mast i{flex:1;border-top:1px solid var(--gb-line)}
:host([layout]) .gb[data-layout=magazine] .title{font:700 clamp(1.7rem,6cqi,3.4rem)/1.3 var(--print-face);text-align:center;letter-spacing:.07em;padding-bottom:6px}
.lc-chapter{display:grid;grid-template-columns:minmax(0,1fr);gap:4%;padding-top:18px;border-top:1px solid var(--gb-line)}
.lc-chapter:has(.lc-ledger){grid-template-columns:minmax(0,1fr) minmax(136px,26%)}
.lc-chapter:first-of-type{border-top:1px solid var(--gb-fg)}
.lc-legend{font-weight:400;font-size:.74rem}
.lc-legend:before{content:"";width:2.4em;background:var(--gb-accent);height:2px}
.lc-ledger{padding-left:clamp(12px,2.5cqi,26px);border-left:1px solid var(--gb-line);align-self:stretch}
.lc-rubric{font-size:.82rem;color:var(--gb-fg);font-weight:bold}
.lc-ledger dl,.lc-ledger dd{margin:0}
.lc-ledger dl{margin-top:5px;font-size:.8rem}
.lc-ledger dl>div{display:flex;gap:6px;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--gb-line)}
.lc-ledger dt{color:var(--gb-fg2)}
.lc-ledger dd{font-weight:600;text-align:right}
:host([layout]) .gb[data-layout=magazine] .hero-main:has(.hv:not(.none)){display:grid;grid-template-columns:minmax(0,35%) minmax(0,1fr);align-items:center;gap:4%}
:host([layout]) .gb[data-layout=magazine] .hero .hv{font:italic 500 clamp(2.7rem,10cqi,5.5rem)/1.12 var(--print-face);color:var(--gb-link);text-align:center;letter-spacing:-.045em}
:host([layout]) .gb[data-layout=magazine] .hero-t{display:grid;gap:6px}
:host([layout]) .gb[data-layout=magazine] .hero .t{font:bold 1.17rem/1.4 var(--print-face)}
:host([layout]) .gb[data-layout=magazine] :is(.quote,.card,.stat,.road li){border:0;border-radius:0;border-top:2px solid var(--gb-fg);background:none;padding:12px 0}
:host([layout]) .gb[data-layout=magazine] .quote p{font:600 1.4rem/1.7 var(--print-face)}
:host([layout]) .gb[data-layout=magazine] .text{font-family:var(--print-face);line-height:2}
:host([layout]) .gb[data-layout=magazine] .steps{grid-template-columns:repeat(auto-fit,minmax(min(170px,100%),1fr));gap:20px}
:host([layout]) .gb[data-layout=magazine] .steps li{display:block;padding:0}
:host([layout]) .gb[data-layout=magazine] .steps li:before{display:none}
:host([layout]) .gb[data-layout=magazine] .steps i{display:block;color:var(--gb-link);font:italic 2rem/1 var(--print-face);background:none}

/* 演示 */
:host([layout]) .gb[data-layout=slides] .title{display:flex;align-items:center;gap:10px;font-size:1rem;letter-spacing:.01em;line-height:1.4}
:host([layout]) .gb[data-layout=slides] .title:not(:empty):before{content:"";width:7px;height:1.05em;background:var(--gb-accent);transform:skew(-12deg)}
.lc-stage{border-radius:var(--radius);background:linear-gradient(130deg,var(--gb-tile),var(--muted-tint));outline-offset:4px}
.lc-slide{min-height:clamp(295px,48cqi,480px);padding:clamp(17px,4.7cqi,50px);gap:22px}
.lc-slide:has(.lc-art){grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);align-items:center}
.lc-slide>.block:not([data-type=hero]){grid-column:1/-1}
.lc-art{grid-column:2;grid-row:1;align-self:center}
.lc-art svg{fill:var(--gb-accent);width:100%;display:block}
:host([layout]) .gb[data-layout=slides] .hero{gap:16px}
:host([layout]) .gb[data-layout=slides] .hero :is(.hero-t,.hero-main){display:contents}
:host([layout]) .gb[data-layout=slides] .hero .hv{order:1;color:var(--gb-link);font-size:clamp(3.5rem,11.6cqi,7.7rem);line-height:1;font-weight:740}
:host([layout]) .gb[data-layout=slides] .hero .t{font-size:clamp(1.35rem,3.8cqi,2.45rem);line-height:1.35}
:host([layout]) .gb[data-layout=slides] .hero .body{order:2;font-size:clamp(.91rem,2cqi,1.14rem)}
:host([layout]) .gb[data-layout=slides] .tr-plot{height:clamp(174px,29cqi,310px)}
:host([layout]) .gb[data-layout=slides] :is(.quote p,.text,.callout){font-size:clamp(1.15rem,3.4cqi,2rem);line-height:1.6}
.lc-navigation{display:flex;align-items:center;justify-content:space-between;gap:8px}
.lc-page{font-size:.84rem;font-weight:600;letter-spacing:.08em;color:var(--gb-fg2)}
.lc-navigation button{padding:8px 15px;border:0;border-radius:var(--soft-radius);font:inherit;font-size:.85rem;font-weight:600;background:var(--gb-ink);color:var(--gb-ink-fg);cursor:pointer}
.lc-navigation button:disabled{color:var(--gb-fg3);background:var(--gb-tile);cursor:default}
.lc-navigation button:enabled:hover{opacity:.84}
@container (max-width:590px){
  .lc-grid,.lc-paired,.lc-chapter:has(.lc-ledger),.lc-slide:has(.lc-art){grid-template-columns:minmax(0,1fr);gap:12px}
  .lc-ledger{border:0;padding:10px 0 0;border-top:1px solid var(--gb-line)}
  .lc-ledger dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(116px,100%),1fr));gap:0 16px}
  .lc-art{grid-column:auto;grid-row:auto;width:min(88%,250px);justify-self:center}
  .lc-slide.lc-cover{text-align:center}
  .lc-metrics{gap:7px}
  .lc-metrics>div{padding:11px}
  .lc-navigation button{padding:8px 10px}
  :host([layout]) .gb[data-layout=dashboard] .hero{gap:6px}
  :host([layout]) .gb[data-layout=dashboard] .hero .hv{font-size:2.8rem}
}
@container (max-width:440px){
  /* 小号标签占位随字号缩小，窄屏可同时看全一周。长数列仍可左右滚动。 */
  .trend :is(.tr-plot,.tr-x){min-width:calc(var(--n)*var(--pitch,32px)*.8)}
  .hero .body{text-wrap:balance}
  .lc-metrics svg{display:none}
  .lc-metrics span,.lc-metrics em{font-size:.72rem}
  .lc-metrics strong{font-size:1.1rem}
  .lc-metrics>div{padding:10px 7px}
  :host([layout]) .gb[data-layout=magazine] .hero-main:has(.hv:not(.none)){grid-template-columns:minmax(0,1fr);text-align:center;gap:9px}
  .lc-column :is(.ring,.radar),.lc-tile :is(.ring,.radar){grid-template-columns:minmax(0,1fr);gap:12px}
  .lc-tile :is(.ring-wrap,.radar svg){max-width:180px}
  .lc-tile .tile{padding:4px 0}
  .lc-tile .heat{gap:3px}
  .lc-tile .tile small{font-size:.67rem}
}
`;
