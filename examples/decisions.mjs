// Run after npm run build with node examples/decisions.mjs.
// These fixtures report what the local library does, without invoking a model.
// The reference is calculated independently from the library's metric implementation.
import {understand, resolvePage, validateSpec} from '../dist/index.js';
import {chartOptions, composeBlock} from '../dist/chat/charts.mjs';

const sales = [126, 165, 148, 192, 205, 236];
const series = values => values.map((value, i) => ({label: (i+1)+'月', value}));
export function compareSales(march=148) {
  const salesForPeriod = sales.with(2,march);
  const raw = series(salesForPeriod);
  const changes = raw.slice(1).map(({label,value},i) => ({label, value:value-salesForPeriod[i]}));
  // This fixture uses consecutive months with strictly positive denominators.
  // Compare unrounded rates. Round only the display value.
  const rates = changes.map(({label,value},i) => ({label, value:100*value/salesForPeriod[i]}));

  return [
    ['哪个月销量最高？', '销量', '个', raw],
    ['哪个月比上月多卖的个数最多？', '月增量', '个', changes],
    ['哪个月环比增长率最高？', '环比增长率', '%', rates]
  ].map(([question,name,unit,items]) => {
    const decision = understand({question, data:{items:raw,unit:'个'}});
    const peak = items.reduce((a,b)=>b.value>a.value?b:a);
    const reference = {type:'columns',unit,items:items.map(item=>({
      ...item, value:Number(item.value.toFixed(2))
    }))};
    return {question, name, decision, reference, peak:peak.label+' · '+Number(peak.value.toFixed(2))+unit};
  });
}

const raw = series(sales);
// Supply candidate blocks directly so the exercise is reproducible without a model.
// Inspect strict validation, default page commit and local menu choices separately.
export const checks = [
  ['气温占比', '两地气温各占多少？', {type:'donut',unit:'℃',items:[
    {label:'杭州',value:12},{label:'上海',value:18}
  ]}],
  ['渠道转化率', '各渠道转化率的占比是多少？', {type:'donut',unit:'%',items:[
    {label:'搜索',value:2},{label:'推荐',value:4}
  ]}],
  ['缺少三月', '销量走势如何？', {type:'trend',unit:'个',items:raw.filter(x=>x.label!=='3月')}],
  ['超过容量', '哪家门店卖得最多？', {type:'columns',unit:'个',items:
    Array.from({length:17},(_,i)=>({label:'门店'+(i+1),value:i+1}))}]
].map(([name,question,block])=>{
  const {type,...data} = block;
  const decision = understand({question,data});
  const strict = validateSpec({blocks:[block]},{strict:true});
  const offered = chartOptions(block).includes(type);
  try {
    const page = resolvePage({blocks:[block]});
    const committed = page?.spec.blocks?.[0];
    const view = committed && composeBlock(committed,'auto','auto',true);
    return {name,question,block,decision,strict,offered,view,warnings:page?.warnings??[],adjustments:page?.adjustments??[]};
  } catch(error) {
    return {name,question,block,decision,strict,offered,warnings:[error.message]};
  }
});

if (typeof window === 'undefined') {
  console.table(compareSales().map(({question,decision,name,peak})=>({
    问题:question, 本地选图:decision.block?.type??decision.action,
    本地数列:decision.block?.items?.map(x=>Number(x.value.toFixed(2))).join(' '), 参照指标:name, 参照最大值:peak
  })));
  console.table(checks.map(({name,decision,strict,offered,view,block,warnings,adjustments})=>({
    用例:name, 本地判断:decision.action, 严格校验:strict.length?'拒绝':'通过',
    菜单提供原图型:offered, 默认提交:view?.type??'无图',
    输入条数:block.items.length, 提交条数:view?.items?.length??0, 自动调整:adjustments?.length??0, 警告:warnings.length
  })));
}
