// Compare any built Sayfig entry with the same hand-written expectations.
// Optional argument: the dist/index.js of an earlier checkout. No model calls.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';

const {understand,planReadingFollowUp,planReading}=await import(process.argv[2]?pathToFileURL(resolve(process.argv[2])).href:'../dist/index.js');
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
// The second comparison starts from a real preceding answer. The original
// build does not have a list canvas, so these checks do not apply to it.
const context=understand({question:trials[0][0]}).block;
const turns=[
  ['看差异','difference'],['分别有哪些独有的？','difference'],
  ['只看新版独有的功能','secondOnly'],['仅旧版','firstOnly'],
  ['查看共同项','intersection'],['哪些两版都有？','intersection'],
  ['两个版本都有哪些功能？','intersection'],['哪几个两边都支持？','intersection']
];
const unrelated=[
  '手机端：收藏、分享。桌面端：收藏、搜索。对比两份清单。','异地工作有什么区别',
  '通勤和健身有什么共同之处？','对比北京和江苏画风有什么不同？','分析他们的区别',
  '再和旧版比较一下价格','两份清单各有多少项？','批注和导出的区别？',
  '甲比乙新增了什么','请比较两种方法的共同点'
];
// Similar words, different task. Run each case with the source above it,
// then again on the next turn. Both paths must agree on what can be answered.
const scopeTests={
  difference:['两者的区别在哪？','两份清单有什么异同？','看下两个版本的区别','新旧版本对比一下',
    '哪些功能只在一边出现？','帮我看看两版有什么不同','旧版和新版有什么区别？'],
  intersection:['哪些在两份清单中都出现了？','两版有哪些共同的功能？','哪些是两边都有的？',
    '两份清单里相同的是哪些？','交集有哪些？','找出两份清单都包含的项目','旧版和新版都有哪几项？',
    '有哪些功能是两个版本都有的？','对比看看两份清单哪些一样？','两个版本都列出的功能有哪些？','只看两边都有的'],
  secondOnly:['哪些是新版独有的？','新版比旧版多了哪些功能？','哪些项目只在新版中出现？'],
  pass:['新版和官网公布的版本有什么差异？','旧版 SDK 和新版 SDK 有什么不同？','两份清单里分享和搜索有什么区别？',
    '请把字典加入浏览器的收藏夹','想知道新版原型和设计图的区别','只看新版的安装方式','两版的速度有什么不同？',
    '旧版是什么？','对比这两份清单的优缺点','请比较新版和小米版的不同之处','只看新版里「协作」这个词是什么意思',
    '请列出两版各自的不足','两份清单相同是巧合吗？','两份清单有什么区别？同时帮我做一个实施计划',
    '两份清单各自的功能描述有什么不同？','两份清单的差集']
};
let followUps,scope;
if(context?.subject==='lists'){
  const check=(q,lens)=>{
    const r=planReadingFollowUp(context,q);
    const ok=lens?r.action==='inspect'&&r.spec.blocks[0].lens===lens:r.action==='pass';
    if(!ok)failed.push(q);
    return ok;
  };
  followUps={
    refocused:[turns.filter(([q,lens])=>check(q,lens)).length,turns.length],
    passedThrough:[unrelated.filter(q=>check(q)).length,unrelated.length]
  };
  scope={};
  for(const [goal,cases] of Object.entries(scopeTests)){
    const correct=cases.filter(q=>{
      const fresh=understand({question:release+'\n'+q}).reading;
      const reply=planReadingFollowUp(context,q);
      const hit=goal==='pass'?fresh?.subject!=='lists'&&reply.action==='pass':
        fresh?.lens===goal&&reply.action==='inspect'&&reply.spec.blocks[0]?.lens===goal;
      if(!hit)failed.push(q);
      return hit;
    });
    scope[goal]=[correct.length,cases.length];
  }
}
// Matched variants, not independent user prompts. Keep the intended
// memberships the same as headings, vocabulary and word order change.
const headings=[['甲队','甲队预备组'],['专业版','基础版'],['终审','初审'],['周二','周四'],
  ['东院','西院'],['Pro','Pro Max'],['春季班','夏季班'],['Beta','Beta 2']];
const vocabulary=[['席文','季北','席','云舒','倪林'],['文档','文档归档','离线校对','批量导出原图','归档'],
  ['Search','Q&A','Spell check','C++','A / B']];
const variants={total:0,recognized:0,edited:0};
for(const heads of headings)for(const [a,b] of [heads,heads.slice().reverse()])for(const [w,x,y,z,t] of vocabulary){
  const rows=[a+'：'+[w,x,y].join('、'),b+'：'+[y,w,z,t].join('、')];
  const asks=[['对比两份清单的差异。','difference'],['找出共同成员。','intersection'],
    ['哪些只在「'+a+'」列出？','firstOnly'],['只看「'+b+'」独有的项目。','secondOnly']];
  for(const [q,lens] of asks)for(const question of [q+'\n'+rows.join('\n'),rows.join('；')+'。'+q]){
    variants.total++;
    const d=understand({question}),p=d.reading;
    const matches=(plan,groups)=>isDeepStrictEqual(plan?.comparison?.items.map(e=>e.name),[w,x,y,z,t])&&
      plan.comparison.items.map(e=>e.group).join(' ')===groups;
    if(p?.lens===lens&&p.comparison?.lists[0].name===a&&matches(p,'both first both second second')){
      variants.recognized++;
      const follow=planReadingFollowUp(d.block,'把「'+x+'」加入「'+b+'」');
      if(follow.action==='apply'&&matches(planReading(follow.spec.blocks[0]),'both both both second second')){
        variants.edited++;
        continue;
      }
    }
    if(!process.argv[2]&&failed.length<40)failed.push(question);
  }
}
console.log(JSON.stringify({variants,followUps,scope,recognized:[hit,trials.length],avoided:[guard,avoid.length],routes,failed},null,2));
if(failed.length&&!process.argv[2])process.exitCode=1;
