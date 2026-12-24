import { ART } from './themes.js';

export const PRESENTATION = ART + `
:host{
  --gb-contrast:var(--gb-bg);--radius:16px;--soft-radius:9px;--panel:var(--gb-bg);
  --series-1:var(--gb-accent);--series-2:#ef935b;--series-3:#6687db;--series-4:#aa70cb;
  --series-5:#6db69a;--series-6:#ddb040;--series-7:#df7080;--series-8:#65adc4;
  --muted-tint:color-mix(in srgb,var(--gb-accent) 10%,var(--gb-bg));
  font-variant-numeric:tabular-nums;
}
:host([theme=alpine]){
  --gb-bg:#ffffff;--gb-fg:#102f35;--gb-fg2:#415e61;--gb-fg3:#597376;--gb-tile:#f0f6f5;--gb-tile2:#e4f1ef;
  --gb-line:#dce9e6;--gb-accent:#017768;--gb-link:#016759;--gb-ink:#124d4a;--gb-ink-fg:white;
  --cover:#e2f3ef;--series-2:#e99350;--series-3:#527fb3;--series-5:#76c0ae;
}
:host([theme=folio]){
  --gb-bg:#fbf7ed;--gb-fg:#26251f;--gb-fg2:#565044;--gb-fg3:#746650;--gb-tile:#f2ebdd;--gb-tile2:#eadfcf;
  --gb-line:#d6cbb7;--gb-accent:#ad391f;--gb-link:#a1321d;--gb-ink:#2d2721;--gb-ink-fg:white;
  --radius:0px;--soft-radius:0px;--cover:#f4ecdc;--panel:#fbf7ed;
  --series-2:#304e56;--series-3:#d69842;--series-4:#827a5e;--series-5:#aa7190;--series-6:#629b92;
  --display:Georgia,'Songti SC','Noto Serif CJK SC',serif;
}
:host([theme=orbit]){
  --gb-bg:#111425;--gb-fg:#f0f1fe;--gb-fg2:#c1c7e1;--gb-fg3:#a3adce;--gb-tile:#20253e;--gb-tile2:#303759;
  --gb-line:#323853;--gb-accent:#b199ff;--gb-link:#a0ece1;--gb-ink:#b7a4ff;--gb-ink-fg:#121222;--cover:#24274c;--panel:#181d34;
  --series-2:#6fdcd1;--series-3:#639cf0;--series-4:#f6ad70;--series-5:#fc8eb7;--series-6:#8cc974;
}
:host([theme=sport]){
  --gb-bg:#f8f9f5;--gb-fg:#1a201f;--gb-fg2:#444d49;--gb-fg3:#5a655e;--gb-tile:#e9ece6;--gb-tile2:#d3dfd2;--gb-line:#cdd3cc;
  --gb-accent:#334a19;--gb-link:#374d19;--gb-ink:#1e2522;--gb-ink-fg:#d2fa67;
  --radius:6px;--soft-radius:3px;--cover:#1c2422;--series-2:#9bc534;--series-3:#ffa45d;--series-4:#4865c2;
  --display:'Arial Narrow',system-ui,sans-serif;
}
:host(:is([theme=alpine],[theme=folio],[theme=orbit],[theme=sport])){
  background:var(--gb-bg);--line-weight:1px;color-scheme:inherit;
}
:host([theme]:not([theme=classic])) .gb{max-width:960px;gap:var(--board-gap,20px);padding:var(--board-padding,30px)}
:host([theme]:not([theme=classic])) .title{font-size:clamp(1.38rem,4.3cqi,2.05rem);letter-spacing:-.03em;font-family:var(--display,inherit)}
:host([theme]:not([theme=classic])) .hero{isolation:isolate;position:relative;overflow:hidden;min-height:173px;align-content:center;padding:22px 28px;gap:6px;border-radius:var(--radius);background:var(--cover)}
:host([theme]:not([theme=classic])) .hero:after{content:"";position:absolute;z-index:-1;inset:0 0 0 auto;width:60%;mask-image:linear-gradient(90deg,transparent,#000 38%);background-image:var(--art);background-size:cover;background-position:70% center}
:host([theme]:not([theme=classic])) .hero-main{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
:host([theme]:not([theme=classic])) .hero-main:has(.hv:not(.none)){display:contents}
:host([theme]:not([theme=classic])) .hero-t{display:contents}
:host([theme]:not([theme=classic])) :is(.hero-t .t,.hero-t .body,.hero .kicker,.hv){max-width:57%}
:host([theme]:not([theme=classic])) .hero-t .t{order:1;font-size:1.04rem;line-height:1.4}
:host([theme]:not([theme=classic])) .hero .kicker{font-size:.78rem}
:host([theme]:not([theme=classic])) .hv{order:2;font-size:clamp(2.3rem,8.8cqi,4.2rem);font-weight:720;font-family:var(--display,inherit);letter-spacing:-.045em}
:host([theme]:not([theme=classic])) .hv small{vertical-align:baseline;margin-left:8px;font-size:.36em;font-weight:550}
:host([theme]:not([theme=classic])) .hero-t .body{order:3;font-size:.91rem}
:host([theme=orbit]) .hero{border:1px solid #464b7b}
:host([theme=orbit]) .hv{color:#d2c6ff}
:host([theme=sport]) .hero{color:white}
:host([theme=sport]) .hero :is(.body,.kicker,small){color:#d9dfd9}
:host([theme=sport]) .hv{font-style:italic;color:#ccfa65;font-weight:850}
:host([theme=folio]) .title{border-top:4px double var(--gb-fg);padding-top:12px;letter-spacing:.03em}
:host([theme=folio]) .hero{border-block:1px solid var(--gb-fg)}
:host([theme=folio]) .hv{color:var(--gb-accent);font-weight:500}
:host([theme]:not([theme=classic])) :is(.card,.stat,.callout,.layer,.chip,.act){border-radius:var(--radius)}
:host([theme]:not([theme=classic])) .stats{gap:10px;grid-template-columns:repeat(auto-fit,minmax(min(136px,100%),1fr))}
:host([theme]:not([theme=classic])) .stat{min-height:0;padding:15px 17px;border:1px solid var(--gb-line);background:var(--panel);gap:5px}
:host([theme]:not([theme=classic])) .stat .t{grid-row:1;color:var(--gb-fg2);font-size:.84rem}
:host([theme]:not([theme=classic])) .stat .v{color:var(--gb-accent);font-family:var(--display,inherit);font-size:clamp(1.6rem,4.1cqi,2.2rem)}
:host([theme=folio]) .stat{border-width:0 0 1px 0;padding:10px 0}
:host([theme=sport]) .stat:first-child{background:#d8f883;border-color:#bfdc6b}
:host([theme]:not([theme=classic])) .cards{grid-template-columns:repeat(auto-fit,minmax(min(202px,100%),1fr))}
:host([theme]:not([theme=classic])) .card{border:1px solid var(--gb-line);background:var(--panel);gap:8px;padding:19px;align-content:start}
:host([theme]:not([theme=classic])) .card .tag{padding:3px 9px;font-size:.74rem;border-radius:var(--soft-radius)}
:host([theme]:not([theme=classic])) .card.go:hover{border-color:var(--gb-accent);background:var(--muted-tint)}
:host([theme=folio]) .card{border-top:3px solid var(--gb-fg)}
:host([theme=orbit]) .card{background:linear-gradient(150deg,#242945,#171b30)}
:host([theme]:not([theme=classic])) .cmp{border:1px solid var(--gb-line);border-radius:var(--radius);background:var(--panel)}
:host([theme]:not([theme=classic])) .cmp :is(td,th){padding:12px 16px;font-size:.9rem}
:host([theme]:not([theme=classic])) .cmp thead th{color:var(--gb-link);background:var(--muted-tint)}
:host([theme]:not([theme=classic])) .cmp tbody tr:last-child>*{border-bottom:none}
:host([theme]:not([theme=classic])) .cmp tr:hover{background:var(--gb-tile)}
:host([theme]:not([theme=classic])) .quote{background:var(--gb-tile);padding:18px 22px;border-radius:0 var(--radius) var(--radius) 0}
:host([theme]:not([theme=classic])) .quote p{font-family:var(--display,inherit)}
:host([theme]:not([theme=classic])) .callout{padding:15px 18px;font-size:.94rem}
:host([theme]:not([theme=classic])) .tl{gap:0;padding:0;--tx:clamp(84px,22cqi,150px)}
:host([theme]:not([theme=classic])) .tl::before{left:var(--tx);bottom:0;width:1px;background:var(--gb-line)}
:host([theme]:not([theme=classic])) .tl li{grid-template-columns:var(--tx) minmax(0,1fr);column-gap:23px;padding:0 0 23px}
:host([theme]:not([theme=classic])) .tl li:last-child{padding-bottom:0}
:host([theme]:not([theme=classic])) .tl li:before{left:calc(var(--tx) - 5px);top:7px;width:11px;height:11px;box-shadow:0 0 0 4px var(--muted-tint);background:var(--gb-accent)}
:host([theme]:not([theme=classic])) .tl li:last-child:after{content:"";position:absolute;top:22px;bottom:0;width:2px;left:var(--tx);background:var(--gb-bg)}
:host([theme]:not([theme=classic])) .tl .when{padding-right:14px;font-weight:650;grid-row:1 / span 2;color:var(--gb-link);padding-top:2px}
:host([theme]:not([theme=classic])) .tl :is(.body,.t){grid-column:2}
:host([theme]:not([theme=classic])) .steps li:last-child{padding-bottom:0}
:host([theme]:not([theme=classic])) .steps i{border-radius:var(--soft-radius)}
:host([theme]:not([theme=classic])) .dg{padding:20px 10px;background:radial-gradient(circle,var(--gb-line) .9px,transparent 1px) 0 0/15px 15px,var(--panel);border-radius:var(--radius);border:1px solid var(--gb-line)}
:host([theme]:not([theme=classic])) .dg svg{min-width:min(100%,480px);max-width:100%}
:host([theme]:not([theme=classic])) .dg-node:not(.main) rect{fill:var(--gb-bg)}
:host([theme]:not([theme=classic])) .dg-node.main rect{fill:var(--gb-accent)}
:host([theme]:not([theme=classic])) .dg-node.main text{fill:var(--gb-contrast)}
:host([theme]:not([theme=classic])) .dg-edge path{stroke:var(--gb-fg3)}
:host([theme]:not([theme=classic])) .acts button{background:var(--panel);color:var(--gb-link);border-radius:var(--soft-radius);font-weight:600}
:host([theme]:not([theme=classic])) .acts button:hover{background:var(--muted-tint)}
`;
