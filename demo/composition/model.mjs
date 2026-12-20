import {understand,planComposition} from '../../dist/index.js';
import {rateFormatter} from '../../dist/text.js';

const days=['周一','周二','周三','周四','周五','周六','周日'];
export const samples={
  books:{name:'书店七日销量',labels:days,unit:'本',initial:[54,108,76,92,88,153,129],whole:true,ordered:true},
  bakery:{name:'面包店月销量',labels:['1月','2月','3月','4月','5月','6月'],unit:'个',initial:[126,165,148,192,205,236],whole:true,ordered:true},
  budget:{name:'一月生活开支',labels:['房租','餐饮','交通','书籍','娱乐','日用'],unit:'元',initial:[1560,840,300,240,420,240],whole:true},
  garden:{name:'花圃的六种花',labels:['芍药','鸢尾','雏菊','玉簪','山茶','紫菀'],unit:'株',initial:[32,53,18,41,47,25],whole:true},
  rates:{name:'渠道转化率',labels:['自然','投放','推荐','线下'],unit:'%',initial:[24,26,18,32],measure:'rate'},
  climate:{name:'午间气温',labels:days,unit:'℃',initial:[8,14,9,3,12,18,11],ordered:true,temperature:true},
  gap:{name:'有缺月的销量',labels:['1月','2月','4月','5月','6月'],unit:'个',initial:[126,165,192,205,236],gap:true}
};

export const tasks={
  overview:['并排看','比较所有数值，哪项最高？'],
  trend:['看走势','走势如何，哪期最高？'],
  compare:['比高低','哪一项数值最高？'],
  share:['看占比','各项分别占合计的多少？'],
  change:['看增减','每期增量是多少？哪期增量最高？'],
  growth:['看增长率','各期增长率是多少？哪期增长率最高？'],
  collection:['认对象','哪些对象最突出？'],
  rhythm:['看节奏','各项强弱如何？']
};
export const defaultTask={books:'overview',bakery:'change',budget:'share',garden:'collection',rates:'compare',climate:'trend',gap:'compare'};
export const adjacent=task=>task==='growth'||task==='change';
export const readingFor=decision=>decision?.action!=='render'||decision.analysis?.interval?'overview':
  decision.displayedMetric==='growthRate'?'growth':decision.displayedMetric==='delta'?'change':
  decision.comparison?'overview':['trend','compare','share'].includes(decision.intent)?decision.intent:'overview';
export function artOptions(sample,task){
  return {task:adjacent(task)?'change':task,whole:!!sample.whole&&!adjacent(task)};
}
export function available(sample,task){
  if(task==='growth')return !!sample.ordered&&!sample.temperature&&!sample.measure;
  if(task==='trend'||task==='change')return !!sample.ordered;
  if(task==='share')return !!sample.whole;
  if(task==='collection')return !sample.temperature&&!sample.measure;
  if(task==='rhythm')return !sample.temperature&&!sample.measure;
  return true;
}

export function examine(sample,values,task,blind=false) {
  const data={items:sample.labels.map((label,i)=>({label,value:values[i]})),unit:sample.unit,
    relation:sample.ordered?'ordered':task==='share'?'parts':'categories',measure:sample.measure??'value'};
  const question=tasks[task][1];
  const result=understand({question,data});
  if(result.action!=='render')return {error:result.reason};
  const metric=task==='growth'?'增长率':task==='change'?'增量':'';
  const block={...result.block,id:'sample',title:sample.name+(metric?' · '+metric:''),focus:blind?'none':'highest'};
  const opts={...artOptions(sample,task),showValues:!blind};
  const plan=planComposition(block,opts);
  const numbers=block.items.map(x=>x.value),hi=Math.max(...numbers);
  const names=plan.selected.map(i=>block.items[i].label).join('、');
  const sum=values.reduce((s,n)=>s+n,0);
  const group=sample.whole?'共 '+sum+' '+sample.unit:'共 '+values.length+' 条';
  const unit=block.unit??'';
  const amount=(task==='growth'?rateFormatter(numbers)(hi):hi)+unit;
  const fact=blind?'':plan.selected.length===numbers.length?
    (metric?'各期'+metric+'都为 ':task==='share'?'各项各占 ':'各项均为 ')+(task==='share'?(hi/sum*100).toFixed(1)+'%':amount):
    task==='share'?names+(plan.selected.length===1?'占 ':'各占 ')+Number((hi/sum*100).toFixed(1))+'%':
    names+metric+(plan.selected.length>1?'并列':'')+'最高，'+(metric&&hi>0?'+':'')+amount;
  const note=metric?fact+'。第一期没有上期记录。':fact+'。';
  block.note=!blind&&note.length<=78?note:undefined;
  return {data,block,opts,plan,sum,group,fact};
}
