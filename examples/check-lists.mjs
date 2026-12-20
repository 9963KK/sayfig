// Compare any built Sayfig entry with the same hand-written expectations.
// Optional argument: the dist/index.js of an earlier checkout. No model calls.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';

const {understand}=await import(process.argv[2]?pathToFileURL(resolve(process.argv[2])).href:'../dist/index.js');
const release='旧版：搜索、批注、导出、分享。新版：搜索、分享、同步、协作。';
const books='周六：林青、阿杰、小夏。\n周日：小夏、乔安、林青。';
const original='新版：导出、剪辑、字幕。\n旧版：剪辑、配乐。';
// Expected buckets are always first-only, both, second-only, in source order.
const features=['批注 导出','搜索 分享','同步 协作'];
const staff=['阿杰','林青 小夏','乔安'];
const trials=[
  [release+'对比两份清单，哪些功能两边都有？','intersection',features],
  [release+'两版有哪些不同？','difference',features],
  ['请比较这两份清单：'+release,'difference',features],
  [release+'只看新版独有的功能。','secondOnly',features],
  [books+'\n哪些人两天都来？','intersection',staff],
  [books+'\n谁只在周六的名单里？','firstOnly',staff],
  ['对比两份名单，找出共同成员。\n'+books,'intersection',staff],
  [original+'\n新版新增了哪些功能？','firstOnly',['导出 字幕','剪辑','配乐']],
  ['旧版有搜索、批注、导出，新版有搜索、同步，哪些功能两边都有？','intersection',['批注 导出','搜索','同步']],
  ['A: SDK, API, UI\nB: API, sdk\n两份清单的交集是什么？','intersection',['SDK UI','API','sdk']],
  ['东馆：画册、地图。西馆：地图、画册。对比两份清单的差异。','difference',['','画册 地图','']],
  ['甲组：小林、小陆。乙组：林、小鹿。两份名单有哪些相同的人？','intersection',['小林 小陆','','林 小鹿']]
];
const avoid=[
  release+'只用文字说说两版有哪些不同？',release+'翻译这两份清单。',
  release+'哪些项目值得开发？',release+'为什么要取消批注？',
  '甲组：甲、乙。乙组：甲、丙。丙组：乙、丙。比较这三份名单的交集。',
  '甲组：甲、乙。甲组：甲、丙。比较两份名单的交集。',
  '甲组：甲、乙。乙组：甲、甲、丙。两份名单的交集是什么？',
  '甲组：甲、乙等。乙组：甲、丙。对比两份名单。',
  '甲组：甲、乙。乙组：待确认。两份名单的交集是什么？',
  '甲组：甲、乙。两份名单的交集是什么？',
  '甲：有投影，没有白板。乙：有投影，白板待确认。哪些设备两边都有？',
  '甲：12、15。乙：12、16。画出两条曲线。'
];
const failed=[],routes={};
let hit=0,guard=0;
for(const [question,lens,expected] of trials){
  const d=understand({question});
  const k=d.action+'/'+d.intent;
  routes[k]=(routes[k]??0)+1;
  const p=d.reading;
  const got=p?.comparison&&['first','both','second'].map(group=>
    p.comparison.items.filter(x=>x.group===group).map(x=>x.name).join(' '));
  if(d.action==='render'&&d.source==='question'&&p?.lens===lens&&isDeepStrictEqual(got,expected))hit++;
  else failed.push(question);
}
for(const question of avoid){
  if(understand({question}).reading?.subject==='lists')failed.push(question);
  else guard++;
}
console.log(JSON.stringify({recognized:[hit,trials.length],avoided:[guard,avoid.length],routes,failed},null,2));
if(failed.length&&!process.argv[2])process.exitCode=1;
