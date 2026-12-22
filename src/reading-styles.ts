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
  .rd-original time,.rd-delta strong){display:none}
:host([data-first-look]) .rd-matrix .rd-status{font-size:0}
:host([data-first-look]) .rd-matrix [data-record]>b{border:none;padding:0}
:host([data-first-look]) .rd-roses [data-record],:host([data-first-look]) .rd-signposts [data-record]{grid-template-columns:30px 1fr}
:host([data-first-look]) .rd-comments [data-record]{grid-template-columns:minmax(64px,1fr) 3fr}
:host([data-first-look]) .rd-redline [data-record]{grid-template-columns:1fr}
:host([data-first-look]) .rd-redline .rd-sheet{justify-self:center}
:host([data-first-look]) .rd-press [data-record]{--press:#19599e!important}
:host([data-first-look]) .rd-stamps i{color:transparent}
:host([data-first-look]) .rd-stamps span{visibility:hidden}
:host([data-first-look]) .rd-page-numbers [data-term]{background:transparent;color:inherit;font-weight:400}
/* Keep old columns in the register. Separate previous quotes in clippings. */
.rd-register{--mark:#244eac;border-block:2px solid var(--rd-ink)}
.rd-register>div{display:grid;grid-template-columns:minmax(62px,29%) repeat(var(--columns),minmax(0,1fr));text-align:center}
.rd-register>div+div{border-top:1px solid var(--rd-rule)}
.rd-register>div>:first-child{text-align:left;padding:11px 8px 11px 2px}
.rd-register-head{align-items:stretch;background:#efede4}
.rd-register-head>b{font-size:14px;padding:11px 4px;align-content:center}
.rd-register-head>b+b{color:#1a428e}
.rd-register-head>b[data-old]{color:var(--rd-muted);text-decoration:line-through}
.rd-register [data-record]>div{align-content:center}
.rd-register [data-record] b{font-size:14px}
.rd-register small{display:block}
.rd-register :is(span,.rd-register-head b+b){border-inline-start:1px solid var(--rd-rule)}
.rd-register [data-record]>span{display:grid;place-items:center;background:linear-gradient(90deg,transparent calc(50% - .5px),var(--rd-rule) 0 calc(50% + .5px),transparent 0)}
.rd-register i{display:block;width:16px;height:16px;background:var(--mark);outline:3px solid var(--rd-paper)}
.rd-register [data-statement=withdrawn] i{background:linear-gradient(135deg,transparent 42%,#536461 42% 58%,transparent 58%),var(--rd-paper);box-shadow:inset 0 0 0 1px #536461}
.rd-clippings{display:grid;grid-template-columns:repeat(var(--columns),minmax(0,1fr));gap:clamp(9px,2cqi,16px);align-items:start}
.rd-clippings section{min-width:0;--tab:#204e9a;--paper:#dee8f3;--inset:clamp(9px,2.4cqi,18px)}
.rd-clippings [data-tone="1"]{--tab:#a23922;--paper:#f7e2d3}
.rd-clippings [data-tone="2"]{--tab:#11604d;--paper:#dcece1}
.rd-clippings h4{color:#fff;background:var(--tab);clip-path:polygon(0 0,calc(100% - 14px) 0,100% 14px,100% 100%,0 100%);padding:10px max(15px,var(--inset)) 10px var(--inset);font:650 clamp(18px,4cqi,26px)/1.35 Georgia,"Songti SC",serif}
.rd-clippings section [data-record]{margin-top:3px;display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 9px;padding:10px var(--inset);border-left:4px solid var(--tab);background:var(--paper)}
.rd-clippings b{font-size:14px;min-width:0}
.rd-amendments{grid-column:1/-1;border-block:1px dashed var(--rd-muted)}
.rd-amendments [data-record]{display:grid;align-items:center;grid-template-columns:1.3fr 1fr auto 1fr;gap:clamp(6px,2cqi,14px);padding:10px 0;font-size:14px}
.rd-amendments [data-record]+[data-record]{border-top:1px solid var(--rd-rule)}
.rd-amendments del,.rd-amendments i{color:var(--rd-muted);font-style:normal}
.rd-amendments del{text-align:right}
.rd-amendments ins{text-decoration:none;font-weight:650}
.rd-amendments small{display:inline-block;margin-inline-start:.4em}
.sf-reading [data-statement=withdrawn] b{color:var(--rd-muted);text-decoration:line-through}
:host(:not([data-first-look])) .sf-reading:is([data-lens=outlier],[data-lens=withdrawn]) [data-hit] b{box-shadow:inset 0 -.42em #f4ca60}
@container(max-width:440px){
  .rd-clippings{grid-template-columns:repeat(min(2,var(--columns)),minmax(0,1fr))}
  .rd-register-head>b,.rd-register [data-record] b{font-size:13px}
  .rd-register i{width:12px;height:12px}
}
.sf-reading[data-subject=rates] :is(h3,figcaption) span{display:inline-block;max-width:100%;text-wrap:balance}
.rd-rates{--r-name:clamp(106px,24cqi,175px);--r-space:clamp(10px,2.4cqi,18px);--r-blue:#254ab9;--r-red:#c03822}
.rd-rates [data-metric]{--r-tone:var(--r-blue);min-width:0}
.rd-rates [data-metric=rate]{--r-tone:var(--r-red)}
.rd-rate-head,.rd-spread [data-record]{display:grid;column-gap:var(--r-space);align-items:center}
.rd-rate-head{border-top:2px solid var(--rd-ink);padding:11px 0;border-bottom:1px solid var(--rd-rule)}
.rd-rate-key{display:flex;align-items:baseline;gap:2px 9px;flex-wrap:wrap;color:var(--r-tone);font-size:14px}
.rd-rate-key b:before{display:inline-block;content:"";background:currentColor;width:9px;height:9px;margin-right:6px}
.rd-rate-key[data-metric=rate] b:before{border-radius:50%}
.rd-dual .rd-rate-head,.rd-spread.rd-dual [data-record]{grid-template-columns:minmax(0,1fr) var(--r-name) minmax(0,1fr)}
.rd-dual .rd-rate-key:last-child{grid-column:3}
.rd-spread.rd-dual .rd-rate-key:first-child{justify-content:flex-end;text-align:right}
.rd-spread.rd-dual .rd-rate-key:first-child small{order:-1}
.rd-rate-body{border-bottom:1px solid var(--rd-rule)}
.rd-rate-name{min-width:0}
.rd-rate-name b,.rd-rate-name small{display:block}
.rd-rate-name b{font-size:clamp(14px,2.5cqi,17px)}
.rd-spread [data-record]{grid-template-columns:var(--r-name) minmax(0,1fr);padding:16px 0}
.rd-spread [data-record]+[data-record]{border-top:1px solid var(--rd-rule)}
.rd-spread :is(.rd-measure,.rd-rate-key){padding-inline:4px}
.rd-dual .rd-rate-name{text-align:center}
.rd-measure b{display:block;font-weight:500;font-size:clamp(15px,2.9cqi,20px);line-height:1.3;margin-bottom:7px}
.rd-measure:is([data-leader],[data-lowest]) b{font-weight:750;color:var(--r-tone)}
.rd-ruler{position:relative;background-color:#1837430a}
.rd-ruler i{position:absolute;bottom:0;background:var(--r-tone);display:block}
.rd-spread .rd-ruler{height:clamp(15px,3cqi,22px);background-image:repeating-linear-gradient(to right,var(--rd-rule) 0 1px,transparent 1px 25%)}
.rd-spread .rd-ruler i{height:100%;width:var(--amount);left:0}
.rd-spread.rd-dual .rd-measure:first-child{text-align:right}
.rd-spread.rd-dual .rd-measure:first-child .rd-ruler{transform:scaleX(-1)}
.rd-spread [data-metric=rate] .rd-ruler i{border-radius:0 25px 25px 0}
.rd-stems.rd-dual .rd-rate-head{grid-template-columns:repeat(2,minmax(0,1fr))}
.rd-stems.rd-dual .rd-rate-key:last-child{grid-column:2}
.rd-stems .rd-rate-body{display:grid;grid-template-columns:repeat(var(--wide),minmax(0,1fr));gap:0}
.rd-stems [data-record]{display:grid;grid-row:span 2;grid-template-rows:subgrid;min-width:0;text-align:center;padding:16px 0}
.rd-stems.rd-dual [data-record]{grid-row:span 3}
.rd-stems .rd-rate-name{padding:12px 3px;align-self:center}
.rd-stems .rd-measure{display:flex;flex-direction:column;justify-content:flex-end}
.rd-stems .rd-measure b{margin:0 2px 10px}
.rd-stems .rd-ruler{height:clamp(78px,16cqi,110px);border-bottom:1px solid var(--rd-muted);background:repeating-linear-gradient(to top,transparent 0 calc(25% - 1px),var(--rd-rule) calc(25% - 1px) 25%)}
.rd-stems .rd-ruler i{left:calc(50% - 1px);width:2px;height:var(--amount)}
.rd-stems .rd-ruler i:after{content:"";display:block;position:absolute;top:-6px;left:-5px;width:12px;height:12px;background:var(--r-tone);outline:2px solid var(--rd-paper)}
.rd-stems [data-metric=rate] i:after{border-radius:50%}
.rd-ruler:has(span){display:grid;place-items:center;background:repeating-linear-gradient(120deg,transparent 0 5px,var(--rd-rule) 5px 6px)}
.rd-ruler span{padding:0 5px;background:var(--rd-paper);color:var(--rd-muted);font-size:12px;line-height:1.25}
.rd-spread .rd-ruler :is([data-mark=zero],[data-mark=tiny]):after{content:"";position:absolute;right:-3px;top:calc(50% - 3px);width:6px;height:6px;border-radius:50%;background:var(--r-tone)}
.rd-rates .rd-ruler [data-mark=zero]:after{background:var(--rd-paper);outline:2px solid var(--r-tone);outline-offset:-1px}
:host([data-first-look]) .rd-rates :is(.rd-measure b,.rd-rate-name small){visibility:hidden}
@container(max-width:570px){.rd-stems .rd-rate-body{grid-template-columns:repeat(var(--medium),minmax(0,1fr))}}
@container(max-width:455px){
  .rd-spread.rd-dual :is(.rd-rate-head,[data-record]){grid-template-columns:repeat(2,minmax(0,1fr))}
  .rd-spread.rd-dual .rd-rate-key:last-child{grid-column:2}
  .rd-spread.rd-dual .rd-rate-name{grid-area:1/1/2/3;display:flex;align-items:baseline;gap:0 10px;justify-content:center;flex-wrap:wrap;margin-bottom:7px}
  .rd-dual .rd-rate-key{flex-direction:column;align-items:center;text-align:center}
  .rd-spread.rd-dual .rd-rate-key:first-child small{order:0}
  .rd-spread [data-record]{padding:12px 0}
  .rd-spread:not(.rd-dual) [data-record]{grid-template-columns:minmax(80px,36%) minmax(0,1fr)}
  .rd-spread.rd-dual .rd-measure{text-align:center}
}
@container(max-width:360px){.rd-stems .rd-rate-body{grid-template-columns:repeat(var(--slim),minmax(0,1fr))}}
@container(max-width:265px){.rd-stems .rd-rate-body{grid-template-columns:repeat(var(--compact),minmax(0,1fr))}}
.sf-reading .rd-source{padding:0 0 0 2em}
.rd-source li{white-space:pre-wrap;padding:8px 0 8px 5px;border-top:1px solid var(--rd-rule)}
.rd-source li::marker{font-variant-numeric:tabular-nums;color:var(--rd-muted);font-size:13px}
.rd-label{display:flex;align-items:center;gap:9px;min-width:0}
.rd-label>div{display:flex;flex-direction:column;align-items:flex-start}
.rd-label span{font-size:13px;color:var(--rd-muted)}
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
.rd-notes{margin-top:16px}
.rd-notes>div{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 12px;align-items:baseline;padding:9px 0;border-top:1px solid var(--rd-rule);font-size:14px}
.rd-notes b{display:inline-flex;gap:10px;align-items:baseline}
.rd-notes b:before{content:"";width:12px;height:12px;background:repeating-linear-gradient(125deg,#ffde7d 0 3px,#132c39 3px 5px)}
.rd-notes>div:last-child{padding-bottom:0}
.rd-arcade section{display:grid;grid-template-columns:minmax(68px,19%) 1fr;align-items:stretch;border-top:1px solid var(--rd-ink)}
.rd-arcade h4{font-size:16px;padding:14px 12px 14px 0}
.rd-arcade [data-record]+[data-record],.rd-proof [data-record]{border-top:1px solid var(--rd-rule)}
.rd-arcade [data-record],.rd-proof [data-record]{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);align-items:center;gap:10px;padding:13px 6px 13px 14px;border-inline-start:3px solid transparent}
.rd-original{display:grid;gap:2px}
.rd-delta{display:grid;grid-template-columns:minmax(0,1fr) 34px minmax(0,1.4fr);gap:8px;align-items:center}
.rd-delta span{font-size:14px;color:var(--rd-muted);text-align:right}
.rd-delta i{font:500 21px/1 system-ui;text-align:center;color:var(--rd-muted)}
.rd-delta strong{font-size:15px}
.sf-reading [data-change=cancel]{--signal:#a1331e}
.sf-reading [data-change=stay]{--signal:#29664a}
.sf-reading [data-change=move]{--signal:#19599e}
.sf-reading [data-change=unknown]{--signal:#785517}
.sf-reading [data-change][data-hit]{border-inline-start-color:var(--signal);background:color-mix(in srgb,var(--signal) 6%,var(--rd-paper))}
.sf-reading [data-change][data-hit] .rd-delta :is(strong,i){color:var(--signal)}
@container (max-width:525px){
  .rd-arcade section{grid-template-columns:1fr}
  .rd-arcade h4{padding:10px 0 0;font-size:14px}
  .rd-arcade [data-record],.rd-proof [data-record]{grid-template-columns:1fr;gap:5px;padding:10px 6px 10px 10px}
  .rd-original{grid-template-columns:1fr auto;align-items:baseline;gap:8px}
  .rd-delta{grid-template-columns:auto 23px minmax(0,1fr);gap:6px}
  .rd-delta span{text-align:left;max-width:32cqi}
}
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
  .rd-label{gap:6px}
  .rd-flat .rd-rail{height:21px}
  .rd-axis time{font-size:11px}.rd-flat .rd-axis time:not(:first-child,:last-child){display:none}
  .rd-upright .rd-rail span{font-size:10px}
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
}
`;
