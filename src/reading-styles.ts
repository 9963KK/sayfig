export const readingCSS=/* css */ `
.sf-reading{--rd-muted:#536461;--rd-rule:#19394932;--rd-paper:#faf7ee;--rd-ink:#172e38;margin:0;background:var(--rd-paper);color:var(--rd-ink);padding:clamp(15px,3.6cqi,28px);font:400 15px/1.6 system-ui,-apple-system,"PingFang SC","Microsoft Yahei",sans-serif;letter-spacing:normal;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;container-type:inline-size}
.sf-reading h3,.sf-reading h4,.sf-reading p,.sf-reading ol{margin:0}
.sf-reading h3{font:650 clamp(17px,3cqi,22px)/1.45 Georgia,"Songti SC","Noto Serif CJK SC",serif;letter-spacing:-.02em;margin-bottom:1em;text-wrap:balance}
.sf-reading b,.sf-reading strong{font-weight:650}
.sf-reading svg{display:block;width:100%;height:auto;overflow:hidden}
.sf-reading figcaption{margin-top:20px;display:grid;gap:5px}
.sf-reading figcaption strong{font-size:15px;line-height:1.65}
.sf-reading small,.sf-reading time,.sf-reading [data-record]>span{font-size:12px;font-weight:450;color:var(--rd-muted)}
.sf-reading mark{color:inherit;background:#ffdf83;padding:0 .09em;border-radius:2px}
.sf-reading [data-record][tabindex],.sf-reading [data-rail]{cursor:pointer}
.sf-reading [data-record][tabindex]:focus-visible,.sf-reading [data-record][aria-pressed=true]{outline:2px solid #245eac;outline-offset:2px}
.sf-reading [data-linked]{outline:1px dashed #2b6553;outline-offset:1px}
.sf-reading svg [data-rail]{outline:0}
.sf-reading svg [data-rail][data-linked]>rect{fill:#ffdd8c;fill-opacity:.18}
.sf-reading svg [data-rail][data-linked]>circle{stroke:#fff;stroke-width:2;r:4px}
@media(hover:hover){.sf-reading [data-record][tabindex]:hover{background-color:#1c473909}}
.sf-reading output{display:block;white-space:pre-wrap;font-size:14px;line-height:1.8;margin-top:12px;padding:9px 12px;border-left:3px solid #245eac;background:#fffef8}
.sf-reading output:empty{display:none}
/* The optional reading exercise hides conclusions. Keep the legend,
   category labels, and the marks needed to read the answer. */
:host([data-first-look]) .sf-reading :is(figcaption strong,.rd-notes,.rd-label time,
  .rd-press b,.rd-fans b,.rd-fans p,.rd-panels p,.rd-scroll [data-record] p,
  .rd-doors :is(strong,p,small),.rd-matrix :is(small,p),.rd-evidence,.rd-sheet span,
  .rd-roses [data-record] b,.rd-signposts [data-record] b,.rd-comments [data-record]>span,
  .rd-arcade [data-record]>span,.rd-arcade time){display:none}
:host([data-first-look]) .rd-matrix .rd-status{font-size:0}
:host([data-first-look]) .rd-matrix [data-record]>b{border:none;padding:0}
:host([data-first-look]) .rd-roses [data-record],:host([data-first-look]) .rd-signposts [data-record]{grid-template-columns:30px 1fr}
:host([data-first-look]) .rd-comments [data-record]{grid-template-columns:minmax(64px,1fr) 3fr}
:host([data-first-look]) .rd-redline [data-record]{grid-template-columns:1fr}
:host([data-first-look]) .rd-redline .rd-sheet{justify-self:center}
:host([data-first-look]) .rd-proof [data-record]{grid-template-columns:minmax(0,1fr) 40px 0}
:host([data-first-look]) .rd-proof strong{display:none}
:host([data-first-look]) .rd-press [data-record]{--press:#19599e!important}
:host([data-first-look]) .rd-stamps i{color:transparent}
:host([data-first-look]) .rd-stamps span{visibility:hidden}
:host([data-first-look]) .rd-page-numbers [data-term]{background:transparent;color:inherit;font-weight:400}
.sf-reading .rd-source{padding:0 0 0 2em}
.rd-source li{white-space:pre-wrap;padding:8px 0 8px 5px;border-top:1px solid var(--rd-rule)}
.rd-source li::marker{font-variant-numeric:tabular-nums;color:var(--rd-muted);font-size:13px}
.rd-label{display:flex;align-items:center;gap:9px;min-width:0}
.rd-token{display:block;width:33px;flex:none}
.rd-label>div{display:flex;flex-direction:column;align-items:flex-start}
.rd-label span:not(.rd-token){font-size:13px;color:var(--rd-muted)}
.rd-flat{--offset:clamp(140px,26%,206px);display:grid;gap:7px}
.rd-band{display:grid;grid-template-columns:var(--offset) 1fr;align-items:center}
.rd-band>.rd-label{padding-right:8px}
.rd-rail{position:relative;height:35px;background:linear-gradient(to bottom,transparent calc(50% - .5px),var(--rd-rule) calc(50% - .5px) calc(50% + .5px),transparent calc(50% + .5px))}
.rd-rail i{position:absolute;top:0;bottom:0;left:var(--a);width:var(--w);background:var(--color)}
.rd-rail [data-shared]{background:repeating-linear-gradient(125deg,#ffde7d 0 4px,#132c39 4px 6.5px)}
.sf-reading .rd-rail [data-short]{display:block;position:absolute;left:var(--mid);top:50%;width:10px;height:10px;box-sizing:border-box;transform:translate(-50%,-50%) rotate(45deg);border:2px solid #132c39;background:#ffda5b;box-shadow:0 0 0 1.5px #fff9e6}
.sf-reading .rd-upright .rd-rail [data-short]{top:var(--mid);left:50%}
.rd-rail span{display:grid;place-items:center;font-size:12px;color:var(--rd-muted);height:100%;background:var(--rd-paper)}
.rd-flat .rd-axis{margin-left:var(--offset)}
.rd-axis{position:relative;height:26px;border-top:1px solid var(--rd-rule)}
 .rd-axis time{white-space:nowrap;position:absolute;left:var(--a);padding-top:5px;transform:translateX(-50%);font:12px/1.6 ui-monospace,monospace}
.rd-axis time:first-child{transform:none}
.rd-axis time:last-child{transform:translateX(-100%)}
.rd-upright{height:212px;display:grid;grid-template-rows:minmax(0,1fr);grid-template-columns:44px repeat(var(--count),minmax(0,1fr));gap:2%;justify-items:stretch;margin-bottom:40px}
.rd-upright .rd-axis{height:100%;border:none;border-right:1px solid var(--rd-rule)}
.rd-upright time{top:var(--a);left:0;transform:translateY(-50%);padding:0}
.rd-upright time:last-child{transform:translateY(-100%)}
.rd-upright .rd-rail{height:100%;width:min(100%,66px);justify-self:center;background:linear-gradient(to right,transparent 49%,var(--rd-rule) 49%,var(--rd-rule) 50%,transparent 50%)}
.rd-upright .rd-rail i{top:var(--a);left:0;width:100%;height:var(--w)}
.rd-upright .rd-rail span{position:absolute;inset:0;writing-mode:vertical-rl;margin:auto;min-width:100%}
.rd-upright .rd-rail>b{display:block;position:absolute;top:calc(100% + 4px);width:100%;text-align:center;font-size:12px}
.rd-columns{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(148px,100%),1fr));gap:12px}
.rd-columns [data-record]{display:flex;align-items:center;gap:8px}
.rd-columns i{display:grid;place-items:center;color:white;width:23px;height:23px;border-radius:50%;font-style:normal;font-size:12px;flex:none}
.rd-columns .rd-token{display:none}
.rd-notes{margin-top:16px}
.rd-notes>div{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 12px;align-items:baseline;padding:9px 0;border-top:1px solid var(--rd-rule);font-size:14px}
.rd-notes b{display:inline-flex;gap:10px;align-items:baseline}
.rd-notes b:before{content:"";width:12px;height:12px;background:repeating-linear-gradient(125deg,#ffde7d 0 3px,#132c39 3px 5px)}
.rd-notes>div:last-child{padding-bottom:0}
.rd-arcade{display:flex;flex-wrap:wrap;gap:14px 4px}
.rd-arcade section{min-width:0;flex:var(--size) 1 min(calc(var(--size)*133px),100%);background:#203f58}
.rd-arcade h4{text-align:center;padding:8px 6px 2px;font-size:14px;color:white}
.rd-arcade section>div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(130px,100%),1fr));gap:0;align-items:stretch}
.rd-arcade [data-record]{min-width:0;display:flex;align-items:center;flex-direction:column;background:var(--rd-paper);text-align:center}
.rd-arch{width:100%;display:flex;justify-content:center;align-items:flex-end;background:#203f58;border-bottom:5px solid #142836}
.rd-arch span{display:flex;align-items:flex-end;justify-content:center;width:min(88%,132px);height:clamp(86px,24cqi,127px);padding:8px 9px;background:#ecf3f1;border-radius:80px 80px 0 0;box-shadow:inset 10px 0 #97c6f0}
.rd-arch svg{width:84%;max-height:87%}
.rd-arcade [data-change=move] .rd-arch{position:relative}
.rd-arcade [data-change=move] .rd-arch:before{content:"";position:absolute;left:5%;top:42%;width:clamp(20px,6cqi,31px);height:22px;background:#f5b518;clip-path:polygon(0 36%,57% 36%,57% 0,100% 50%,57% 100%,57% 65%,0 65%)}
.rd-arcade [data-record]:nth-child(even) .rd-arch span{background:#fff2e3;box-shadow:inset 10px 0 #ffbf87}
.rd-arcade [data-record]>b{margin-top:9px;font-size:15px;padding-inline:5px}
.rd-arcade time{display:block;font-size:11px}
.rd-arcade .rd-off .rd-arch span,.rd-arcade .rd-unknown .rd-arch span{background:repeating-linear-gradient(110deg,#334f68 0 10px,#638395 10px 11px);box-shadow:none;border-radius:0}
.rd-arcade .rd-unknown .rd-arch span{background:#d1dcdf}
.rd-proof [data-record]{display:grid;grid-template-columns:minmax(0,1fr) 38px minmax(0,1fr);align-items:center;padding:13px 0;border-block-start:1px solid var(--rd-rule)}
.rd-proof strong{font:650 clamp(15px,3cqi,24px)/1.45 Georgia,"Songti SC",serif;padding-left:12px}
.rd-proof [data-record]>span{font-size:22px;text-align:center}
.rd-proof [data-hit] strong{color:#ac3720}
.rd-press{display:grid;gap:19px}
.rd-press [data-record]{position:relative;display:grid;grid-template-columns:90px 1fr;align-items:center;gap:3px 10px}
.rd-press [data-record]>span{grid-area:1/1}
.rd-press p{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.rd-stamps{display:flex;flex-wrap:wrap;gap:3px;grid-area:1/2;align-items:flex-end;row-gap:5px}
.rd-stamps i{width:1.54em;height:1.64em;display:grid;place-items:center;color:#fffaf1;background:var(--press);font:600 clamp(13px,2.4cqi,17px)/1 Georgia,"Songti SC",serif;border-radius:2px 1px 4px 2px}
.rd-stamps i:nth-child(3n){transform:rotate(3deg)}
.rd-stamps i:nth-child(4n){transform:rotate(-4deg)}
.rd-stamps span{color:var(--rd-muted);font-size:12px}
.rd-fans,.rd-panels,.rd-people{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:18px 10px}
.rd-fans>div,.rd-people>div{text-align:center}
.rd-fans svg{width:min(100%,236px);margin:0 auto 8px}
.rd-fans p,.rd-panels p,.rd-people p,.rd-comments p,.rd-scroll p{font-size:14px;line-height:1.75;white-space:pre-wrap}
.rd-fans b,.rd-press b{font-weight:650;font-size:14px;color:var(--press);margin-left:4px}
.rd-panels{gap:16px 4px}
.rd-writing .rd-panels i{display:block;aspect-ratio:180/134;background:#f3efe3;border:1px dashed #c9c6b9;margin:0 auto 6px}
.rd-writing .rd-times{display:grid;gap:8px}
.rd-writing .rd-times>div{display:flex;align-items:center;gap:24px}
.rd-writing .rd-times i{order:1;flex:1;border-bottom:1px dashed #c4c7bc}
.rd-writing>small{display:block;margin-top:20px}
@container (min-width:481px){
  :host([data-expected-lines]) .rd-panels{grid-template-columns:repeat(auto-fill,minmax(max(150px,calc((100% + 4px) / var(--rd-slots) - 4px)),1fr))}
}
@container (max-width:480px){
  .rd-writing .rd-panels>div{display:flex;align-items:center;gap:16px}
  .rd-writing .rd-panels i{width:34%;margin:0}
}
.rd-panels svg{margin-bottom:6px}
.rd-panels p{padding-right:4px}
.rd-letter-marks{display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin:5px 0 8px;min-height:10px}
.rd-letter-marks i{width:6px;height:6px;border-radius:50%;background:#94a7a4}
.rd-letter-marks [data-occurrence]{border-radius:1px;transform:rotate(45deg) scale(1.29);background:#c7431f}
.rd-people [data-hit]{position:relative}
.rd-people [data-hit]:after{content:"";width:26px;height:26px;background:#e4a504;clip-path:polygon(0 0,100% 0,100% 100%);position:absolute;right:1px;top:0}
.rd-scroll>svg{width:100%;max-height:none}
.rd-scroll{container-type:inline-size}
.rd-scroll>.rd-page-numbers,.rd-scroll>svg{max-width:calc(var(--panels)*210px);margin-inline:auto}
.rd-page-numbers{display:grid;grid-template-columns:repeat(var(--panels),1fr);text-align:center;margin-block:7px 18px}
.rd-page-numbers span{font-size:12px;width:24px;line-height:24px;justify-self:center;color:var(--rd-muted)}
.rd-page-numbers [data-term]{border-radius:50%;background:#ffd270;color:#162c38;font-weight:700}
.rd-scroll [data-record]{display:grid;grid-template-columns:68px 1fr;align-items:baseline;gap:8px;padding:4px 0}
.rd-people{gap:20px}
.rd-people svg{width:min(78%,125px);margin:0 auto 12px}
.rd-people b,.rd-comments b{color:var(--who);display:block;padding-bottom:4px}
.rd-people p{text-align:left;text-align-last:center}
.rd-comments [data-record]{display:grid;grid-template-columns:1fr 3fr 1fr;align-items:baseline;gap:15px;border-top:1px solid var(--rd-rule);padding:13px 0}
.rd-comments [data-record]>span{color:var(--rd-muted);font-size:12px}
.rd-comments [data-hit]>span{border-left:2px solid #c8482a;color:#a03219;padding-left:8px}
@container (max-width:480px){
  .rd-flat{--offset:0px;gap:14px}
  .rd-band{display:flex;flex-direction:column;gap:8px;align-items:stretch}
  .rd-band .rd-label>div{width:100%;flex-flow:row wrap;align-items:baseline;gap:2px 7px}
  .rd-band time{margin-left:auto}
  .rd-label{gap:6px}.rd-token{width:23px}
  .rd-flat .rd-rail{height:21px}
  .rd-axis time{font-size:11px}.rd-flat .rd-axis time:not(:first-child,:last-child){display:none}
  .rd-upright .rd-rail span{font-size:10px}
  .rd-proof .rd-label .rd-token{display:none}
  .rd-proof strong{padding:0}
  .rd-press [data-record]{grid-template-columns:1fr}
  .rd-stamps{grid-area:auto}
  .rd-panels,.rd-fans,.rd-people{grid-template-columns:1fr}
  .rd-panels [data-record],.rd-fans [data-record],.rd-people [data-record]{display:grid;grid-template-columns:minmax(86px,40%) 1fr;grid-template-rows:auto 1fr;column-gap:12px;text-align:left;align-items:start}
  .rd-panels svg,.rd-fans svg,.rd-people svg{grid-row:1/3;margin:0 auto;align-self:center}
  .rd-people p{text-align-last:auto}
  /* Reading the same sentences side by side, use a common paper size. */
  :host([data-matched-pages]) :is(.rd-fans,.rd-press,.rd-people,.rd-comments){display:grid;row-gap:16px}
  :host([data-matched-pages]) :is(.rd-press,.rd-comments) [data-record]{align-content:center}
  :host([data-matched-pages]) :is(.sf-reading h3,[data-record]){min-block-size:var(--paired-height,auto)}
  :host([data-matched-pages]) .rd-fans svg{aspect-ratio:180 / 134}
  :host([data-matched-pages]) .rd-fans p{padding-right:4px}
  :host([data-matched-pages]) .sf-reading h3{align-content:center}
  .rd-comments [data-record]{grid-template-columns:1fr auto;gap:3px 6px}
  .rd-comments p{grid-area:2/1/3/3}
  .rd-arcade section{flex-basis:min(calc(var(--size)*104px),100%)}
  .rd-arcade section>div{grid-template-columns:repeat(auto-fit,minmax(min(100px,100%),1fr))}
  .rd-arch span{height:88px}
}
`;
