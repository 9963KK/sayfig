// Run after npm run build. Pass an optional path to a second build's dist/index.js
// to score the same fixtures against a previous revision. No model or network.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {performance} from 'node:perf_hooks';

const values=[126,165,148,192,205,236];
const delta=[39,-17,44,13,31];
const growth=[30.95,-10.30,29.73,6.77,15.12];
const rows=(vs,labels,unit='个')=>({items:vs.map((value,i)=>({label:labels?.[i]??(i+1)+'月',value})),unit});
const bakery=rows(values);
const expect=(type,vs,unit='个',labels)=>({type,vs,unit,labels});
const raw=expect('columns',values);
const absolute=expect('columns',delta,'个',['2月','3月','4月','5月','6月']);
const relative=expect('columns',growth,'%',absolute.labels);

// Specify observable outcomes. The candidate and reference never share an analysis function.
const prompts=[
  ['数量','哪一个月卖得最多？',raw],
  ['数量','销量最低的是几月？',raw],
  ['数量','画出销量走势。',expect('trend',values)],
  ['数量','画出变化趋势，哪个月增长最多？',expect('trend',values)],
  ['数量','哪个月新增用户最多？',raw],
  ['数量','每个月占上半年总销量的份额？',expect('segments',values)],
  ['增量','哪个月比上月多卖的个数最多？',absolute],
  ['增量','月增量最大的是哪一个月？',absolute],
  ['增量','跟前一个月比，多卖了多少个？',absolute],
  ['增量','比较每个月的环比差额。',absolute],
  ['增量','每月比前一个月增加了多少件？',expect('columns',delta,'件',absolute.labels),rows(values,undefined,'件')],
  ['增量','哪月销量增加得最多？',absolute],
  ['增量','哪个月销量下降最多？',absolute],
  ['增量','哪个月比上个月少卖最多？',absolute],
  ['增长率','哪个月环比增长率最高？',relative],
  ['增长率','哪月环比增幅最大？',relative],
  ['增长率','各月的增速谁最高？',relative],
  ['增长率','按百分比计算每月增长。',relative],
  ['增长率','比上月多卖了百分之几？',relative],
  ['增长率','请画月度增长率的趋势',expect('trend',growth,'%',relative.labels)],
  ['增长率','Which month had the biggest percentage increase?',relative],
  ['增长率','Show month-over-month growth rates.',relative],
  ['基期','计算增长率','clarify',rows([0,4])],
  ['基期','求增长率','clarify',rows([4,-1,2])],
  ['基期','哪月同比增长率最高？','clarify'],
  ['基期','比上月多卖多少？','clarify',rows([10,25],['1月','3月'])],
  ['基期','增长率','clarify',rows([2,9],['甲店','乙店'])],
  ['基期','哪月增长最快？','clarify'],
  ['基期','哪个月增长最多？','clarify',rows([2,3],['1月','一月'])],
  ['基期','看每月增量',expect('columns',[8],'个',['2027-01']),rows([32,40],['2026-12','2027-01'])],
  ['基期','转化率提高几个百分点？',expect('columns',[5],'个百分点',['2月']),rows([20,25],undefined,'%')],
  ['基期','看转化率的相对增长率',expect('columns',[25],'%',['2月']),rows([20,25],undefined,'%')],
  ['不画','只需要文字解释趋势。','text'],
  ['不画','合计多少个？','text'],
  ['不画','请别作图，告诉我结论。','text'],
  ['不画','请翻译这些销量数据。','text'],
  ['不画','无需可视化，列出增长率即可。','text'],
  ['不画','把这些数据改写成一段话。','text'],
  ['关系','比较两地温度占比','clarify',rows([12,18],['杭州','上海'],'℃')],
  ['关系','展示各渠道转化率的占比','clarify',rows([40,60],['搜索','广告'],'%')],
  ['关系','看占比',expect('donut',[2,3],'元'),rows([2,3],['书籍','交通'],'元')],
  ['关系','把各项画成一张饼图','clarify',rows([2,3,5],['书籍','交通','总计'],'元')],
  ['关系','比较门店销量',expect('heatmap',Array.from({length:17},(_,i)=>i+1)),
    rows(Array.from({length:17},(_,i)=>i+1),Array.from({length:17},(_,i)=>'店'+i))],
  ['关系','画趋势','clarify',rows([20,40,30],['2月','4月','5月'])],
  ['关系','按顺序比较销量变化',expect('trend',[30,40,50]),rows([30,40,50],['2026-11','2026-12','2027-01'])],
];
const typed=prompts.map(([group,question,goal,data=bakery])=>({group,input:{question,data},goal}));
const prose=[
  ['上半年销量变动趋势','1月 126 个，2月 165 个，3月 148 个，4月 192 个，5月 205 个，6月 236 个。',expect('trend',values)],
  ['哪个月增长率最高？','月份,增长率(%)\n2月,11\n3月,14\n4月,9',expect('columns',[11,14,9],'%')],
  ['哪个月增量最大？','月份,销量(个)\n1月,126\n2月,165\n3月,148\n4月,192\n5月,205\n6月,236',absolute],
  ['哪个月增幅最大？','一到六月分别卖出 126、165、148、192、205、236 个可颂。',relative],
  ['各月相差多少个？','1月 126 个，2月 165 个，3月 148 个。',expect('columns',[39,-17])],
  ['帮我看趋势','1月 126 个，2月 暂无，3月 148 个。','clarify'],
  ['画一张趋势图','1月 126 个，2月 165 个，3月约 148 个。','clarify'],
  ['哪一项最高？','甲 2，乙 4。甲 3，乙 5。','clarify'],
  ['请画趋势图','1月 126 个，2月 165 个，合计 291 个。','clarify'],
  ['帮我画一张图','以下为示例，甲 2，乙 4。','clarify'],
  ['你好','你好，有什么可以帮你？','text'],
].map(([question,answer,goal])=>({group:'文本提取',input:{question,answer},goal}));

function matches(decision,goal) {
  if(typeof goal==='string')return decision.action===goal;
  const b=decision.block;
  return b?.type===goal.type && b.unit===goal.unit && b.items.length===goal.vs.length &&
    b.items.every((x,i)=>Number(x.value.toFixed(2))===goal.vs[i] && (!goal.labels || x.label===goal.labels[i]));
}

export function evaluate(api) {
  return [...typed,...prose].map(({group,input,goal})=>{
    const r=api.understand(structuredClone(input));
    return {group,question:input.question,pass:matches(r,goal),expected:goal.vs??goal,
      actual:r.block?.items?.map(x=>Number(x.value.toFixed(2)))??r.action,reason:r.reason};
  });
}

if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
  const api=await import(process.argv[2]?pathToFileURL(resolve(process.argv[2])).href:'../dist/index.js');
  const result=evaluate(api);
  const groups=[...new Set(result.map(r=>r.group))];
  console.table(groups.map(group=>{
    const rs=result.filter(r=>r.group===group);
    return {group,passed:rs.filter(r=>r.pass).length,cases:rs.length};
  }));
  console.log(result.filter(r=>r.pass).length+' / '+result.length);
  for(const r of result.filter(r=>!r.pass))console.log(r.question,JSON.stringify(r.actual),r.reason);
  const calls=[...typed,...prose].map(c=>c.input);
  for(const input of calls)api.understand(input);
  const times=[];
  for(let i=0;i<50;i++)for(const input of calls){
    const start=performance.now();
    api.understand(input);
    times.push((performance.now()-start)*1000);
  }
  times.sort((a,b)=>a-b);
  console.log('local understand() μs, p50 / p95',...[.5,.95].map(q=>times[Math.floor(q*times.length)].toFixed(1)));
}
