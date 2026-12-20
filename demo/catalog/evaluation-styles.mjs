export const styles=`
:host{display:block;container-type:inline-size;margin-top:12px;color:#18201d;line-height:1.6;font-size:15px;--rule:#deded6;--soft:#535e58;--ink:#16362e;color-scheme:light}
*{box-sizing:border-box}
[hidden]{display:none!important}
h3,p,h4{margin:0}
h3{font:650 clamp(19px,3.2cqi,25px)/1.5 Georgia,"Noto Serif CJK SC",serif;text-wrap:balance;outline:none;scroll-margin-top:100px}
h4{font-size:15px}
p{margin-block:9px}
button,a{font:inherit;color:inherit;min-width:0;cursor:pointer}
button{padding:7px 14px;border-radius:22px;background:white;border:1px solid var(--rule);line-height:1.5;font-size:14px}
button:hover:enabled{background:#f1f2ed;border-color:#abb9ac}
button:disabled{cursor:default}
button[aria-pressed=true],.main,.main:hover:enabled,button[aria-pressed=true]:hover:enabled{background:var(--ink);color:white;border-color:var(--ink)}
.main{padding-inline:20px}
.main:hover:enabled{background:#295548}
button:focus-visible,summary:focus-visible{outline:2px solid #1836bf;outline-offset:3px}
.line{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
nav{padding-bottom:18px}
.frame{display:grid;gap:14px;grid-template-columns:minmax(0,1fr);scroll-margin-top:94px}
.header{font-size:13px;color:var(--soft);display:flex;align-items:center;gap:12px}
.header button,.more{margin-left:auto}
.header button,.muted{border:0;background:none;color:var(--soft);padding:5px 8px;text-decoration:underline;text-underline-offset:4px;font-size:13px}
.progress{display:flex;gap:4px;max-width:160px;flex:1}
.progress i{height:5px;flex:1;background:#e7e7de}
.progress i:nth-child(5){margin-left:7px}
.progress .done{background:#1a5545}
.progress .current{background:#ed9d18}
.quiet,.legend,.tip,small{color:var(--soft);font-size:13px;line-height:1.7}
small{display:block}
.legend{margin-top:6px}
.pair{display:grid;align-items:start;gap:16px;grid-template-columns:repeat(2,minmax(0,1fr))}
.figure,.panel{min-width:0;overflow-wrap:anywhere}
.panel>h4{margin-bottom:7px;font-weight:550}
.panel .mark{border-radius:50%;background:var(--ink);color:white;line-height:30px;text-align:center;width:30px;font-size:14px}
.original{padding:clamp(12px,2.8cqi,24px);font-size:16px;background:#faf7ee;color:#172e38;font-variant-numeric:tabular-nums;white-space:pre-wrap}
.original p{margin:0;padding-block:6px;line-height:1.8}
.prompt{font-size:15px;margin:0;color:#39483e}
.prompt summary,details summary{width:fit-content;cursor:pointer;display:list-item}
.prompt small{font-size:14px}
.prompt .original{margin-top:8px}
.try{display:flex;flex-wrap:wrap;gap:11px 18px;align-items:center;padding-top:13px;border-top:1px solid var(--rule)}
.try .quiet{max-width:38em;flex:1 1 250px}
.choices button{padding:9px 19px;min-height:43px}
.choices button[data-choice=skip]{color:var(--soft);border-style:dashed;font-size:13px}
.tags button{font-size:13px;padding:4px 10px}
.result{padding:14px 18px;background:#eff4ec;border-left:3px solid #17604c;font-size:15px;line-height:1.8}
.result p{margin:3px 0 0}
.result.review{background:#fbf1df;border-color:#af6224}
table{width:100%;border-collapse:collapse;text-align:right;font-variant-numeric:tabular-nums;color:#273732}
th,td{padding:9px 8px;border-bottom:1px solid var(--rule);font-weight:450}
th{color:var(--soft);font-size:13px}
th:first-child,td:first-child{text-align:left;padding-left:0}
td:last-child,th:last-child{padding-right:0}
details summary{font-size:14px}
details+details{margin-top:10px}
.review-line{padding:12px 0;border-bottom:1px solid var(--rule);overflow-wrap:anywhere}
.review-line summary{font-size:14px}
.review-line .original{margin-bottom:10px;font-size:14px}
.hit{color:#145d42}
.miss{color:#9a431c}
.error{color:#9a431c}
@container(max-width:680px){
 .pair{grid-template-columns:minmax(0,1fr)}
 .choices button{font-size:14px;padding:7px 12px}
 th,td{font-size:13px;padding:7px 4px}
 .header{gap:6px}
 nav.line{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
 nav button{padding-inline:4px}
}
@container(max-width:360px){
 .progress{display:none}
 .header{font-size:12px}
 .choices{gap:6px}
 .choices button{padding-inline:11px}
 th,td{font-size:12px}
}
`;
