import {test} from 'node:test';
import assert from 'node:assert/strict';
import {understand,validateSpec} from '../dist/index.js';
import {chartOptions} from '../dist/chat/charts.mjs';

const answer='一到六月分别卖出 126、165、148、192、205、236 个面包。';
const amounts=[126,165,148,192,205,236];
function expectBlock(input,type){
  const result=understand(input);
  assert.equal(result.action,'render',JSON.stringify([input,result]));
  assert.equal(result.block.type,type);
  assert.deepEqual(validateSpec({blocks:[result.block]},{strict:true}),[]);
  return result.block;
}
test('one series, different questions, same facts',()=>{
  for(const [question,type] of [['看一下销量趋势','trend'],['哪个月最多？','columns'],['每月占上半年销量的份额呢？','segments'],['每个月占半年总销量的比例是多少？','segments']]){
    const b=expectBlock({question,answer},type);
    assert.deepEqual(b.items,amounts.map((value,i)=>({label:(i+1)+'月',value})));
    assert.equal(b.unit,'个');
  }
  const q='一家面包店'+answer+'画出变化趋势，哪个月增长最多？';
  assert.equal(understand({question:q,answer:'四月增长最多。'}).source,'question');
  for(const summary of ['四月增长最多，比三月多卖了 44 个。','4 月增长最多，比 3 月多卖了 44 个。','四月增长最多，增加了 44 个。']){
    const b=expectBlock({question:q,answer:summary},'trend');
    assert.deepEqual(b.items.map(x=>x.value),amounts);
  }
  assert.equal(understand({question:'一共多少个？',answer}).action,'text');
  for(const question of ['只用文字描述趋势','别画图，比较一下','翻译以下表格','你好','No charts please','只要文字就行','不用图表，比较高低']){
    assert.equal(understand({question,answer:question==='你好'?'你好！':answer}).action,'text',question);
  }
});
test('complete lists and two-column tables preserve order, unit, zero and negative values',()=>{
  const q='画出以下趋势：1月 12，2月 20，3月 9。';
  expectBlock({question:q},'trend');
  expectBlock({question:'1月 12，2月 30，3月 23，哪个月最多？'},'columns');
  expectBlock({question:'请用柱状图比较',answer:'苹果 20，香蕉 30，西瓜 12'},'columns');
  for(const answer of [
    '| 月份 | 销量（件） |\n| :--- | ---: |\n| 1月 | 0 |\n| 2月 | 15 |',
    '月份,销量(件)\n1月,0\n2月,15',
    '月份\t销量\n1月\t0 件\n2月\t15件',
    '1月 0 件，2月 15 件。',
    '- **1月**：0 件\n- **2月**：15 件'
  ]){
    const b=expectBlock({question:'给我看变化趋势',answer},'trend');
    assert.deepEqual(b.items,[{label:'1月',value:0},{label:'2月',value:15}]);
    assert.equal(b.unit,'件');
  }
  const b=expectBlock({question:'对比门店',answer:'东店：-12.5 元，西店：30 元。'},'chart');
  assert.equal(b.items[0].value,-12.5);
  const stats=expectBlock({question:'今天天气如何？',answer:'气温 -2°C，湿度 89%，空气质量 23 AQI。'},'stats');
  assert.deepEqual(stats.items.map(x=>x.unit),['°C','%','AQI']);
  assert.deepEqual(chartOptions(stats),[]);
});
test('a lookup answered in prose stays as text instead of asking the reader for records',()=>{
  const question='今天杭州天气如何';
  const forecast='**杭州 · 2026年12月24日（周四）**\n- **天气**：阴有时有小雨，早晨有雾，能见度偏低。\n'+
    '- **气温**：5～8°C，白天最高约8°C，早晨最低约6°C，湿度85%～95%，体感5～6°C左右，湿冷明显。\n'+
    '- **风**：西北风2～3级，傍晚起3～4级。\n- **空气**：AQI 约64，良；紫外线弱，无需特别防晒。\n'+
    '**提醒**：冷空气今天夜里抵达，带来7～9°C降温和大风；26—28日早晨最低气温平原降至0～-4°C。';
  for(const answer of [forecast,'','今天小雨，体感偏冷。','气温 6°C\n湿度：--\n风力 2级','KPI 是衡量目标完成情况的指标。']){
    const result=understand({question:answer.startsWith('KPI')?'KPI 指标是什么意思':question,answer});
    assert.equal(result.action,'text',JSON.stringify([answer,result]));
  }
  // Asking for a drawing, or supplying records that cannot be read, still needs an explanation.
  assert.equal(understand({question:'把今天杭州的天气画成图表',answer:forecast}).action,'clarify');
  assert.equal(understand({question:'气温 6°C，湿度缺失。天气指标怎么样？',answer:'湿度还没有读数。'}).action,'clarify');
  expectBlock({question,answer:'气温 6°C，湿度 89%，空气质量 23 AQI。'},'stats');
});
test('ambiguous, conflicting, incomplete and oversized records do not become partial charts',()=>{
  for(const answer of [
    '1月 12 件，2月缺失，3月 36 件。','1月 12 件，3月 36 件。','3月 10 件，2月 20 件。',
    '1月 10 件，1月 20 件。','1月 10 件，2月 20。','1月 10 件，2月约 20 件。',
    '1月 10 件\n2月 N/A\n3月 20 件','1月 10 件\n2月：--\n3月 20 件',
    '1月 10\n2月 20\n3月：缺数据','一月：10\n二月：20\n三月：',
    '时间,销量\n1月,10\n2月,\n3月,20','1月,10,20\n2月,12,22',
    '一到六月分别卖出 126、165、148 个面包。','1月 10，2月 20。1月 30，2月 40。',
    '1月 10 件，2月 20 件，合计 30 件。','这里是代码。\n~~~\n1月 10 件，2月 20 件。\n~~~'
  ])assert.ok(!understand({question:'画出趋势',answer}).block,answer);
  assert.equal(understand({question:'1月 2，2月 3。画趋势',answer:'1月 3，2月 4。'}).action,'clarify');
  assert.ok(!understand({question:'你好',answer:'2026年12月19日，下午3点见。'}).block);
  const items=Array.from({length:17},(_,i)=>({label:'门店'+i,value:i}));
  assert.deepEqual(expectBlock({question:'比较高低',data:{items}},'heatmap').items,items);
  expectBlock({question:'变化趋势',data:{items,relation:'ordered'}},'heatmap');
});
test('share charts require compatible amounts and a meaningful denominator',()=>{
  for(const answer of ['甲 -2，乙 12','甲 0，乙 0','甲 10℃，乙 18℃','甲 20%，乙 35%','甲 40 元，乙 10 元，合计 50 元','转化率：甲 30%，乙 70%']){
    const result=understand({question:'展示占比',answer});
    assert.equal(result.action,'clarify',answer);
  }
  expectBlock({question:'展示开销占比',answer:'交通 100 元，餐饮 320 元，书籍 50 元。'},'donut');
  const block=expectBlock({question:'比较转化率',answer:'邮件 12%，广告 3%。'},'chart');
  assert.ok(!chartOptions(block).some(t=>['donut','mosaic','segments'].includes(t)));
});
test('explicit facts override incidental prose, targets and structure are preserved',()=>{
  const items=[{label:'A',value:4,target:8},{label:'B',value:16,target:24}];
  const input={question:'项目进度',answer,data:{items,unit:'件'}};
  const original=structuredClone(input);
  assert.deepEqual(expectBlock(input,'progress').items,items);
  assert.deepEqual(input,original);
  assert.equal(understand({question:'显示进度',data:{items:[{label:'A',value:4}]}}).action,'clarify');
  assert.equal(understand({question:'怎么变化',data:{items:[{label:'x',value:2},{label:'y',value:4}]}}).action,'clarify');
  expectBlock({question:'列出操作步骤',answer:'1. 称量\n2. 搅拌\n3. 烘烤'},'steps');
  expectBlock({question:'整理成时间线',answer:'2023年：成立\n2025年：发布'},'timeline');
  const b=expectBlock({question:'画一个流程图',answer:'下单 → 确认库存 → 配送'},'diagram');
  assert.deepEqual(b.edges,[{from:'n0',to:'n1'},{from:'n1',to:'n2'}]);
  for(const answer of ['下单 → 确认库存\n确认库存 → 取消','开始 → 如果成功 → 结束','开始 → 结束 → 开始'])
    assert.equal(understand({question:'流程图',answer}).action,'clarify');
});
