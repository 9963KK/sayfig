// Scope and diagnostics are checked separately from extraction and ranking.
// Keep this runnable in any ESM project after installing the tarball.
import {understand,planReadingFollowUp} from 'sayfig';

const a='渠道甲：1000 人访问，60 人下单。',b='渠道乙：200 人访问，20 人下单。';
const orders='哪个渠道的转化率最高？',attend='哪场到场率最高？';
const compare=(prefix,suffix)=>prefix+a+suffix+b;
const report={failed:[]};
function check(key,ok,question){
  const score=report[key]??=[0,0];
  score[1]++;
  if(ok)score[0]++;
  else report.failed.push([key,question]);
}
for(const [records,query,pattern] of [
  [a+'渠道乙：20 人下单。',orders,/渠道乙.*访问人数/],
  [a+'渠道乙：访问人数未知，20 人下单。',orders,/渠道乙.*访问人数/],
  ['渠道甲：访问 1000 人。'+b,orders,/渠道甲.*下单人数/],
  [a+'渠道乙：200 人访问，约 20 人下单。',orders,/渠道乙.*下单人数/],
  [a+'渠道乙：200 人访问，20 笔订单。',orders,/渠道乙.*下单人数/],
  [a+b+'渠道丙：下单人数待确认。',orders,/渠道丙.*访问人数.*下单人数/],
  [a+b.replace('渠道乙','渠道甲'),orders,/渠道甲.*重复/],
  [a+b.replace('200 人','10 人'),orders,/渠道乙.*下单人数.*访问人数/],
  [a+'渠道乙：200 人报名，20 人到场。',orders,/渠道乙.*(?:报名|口径)/],
  ['上午场：100 人报名，60 人到场。下午场：64 人到场。',attend,/下午场.*报名人数/],
  ['上午场：100 人报名，60 人到场。下午场：80 人报名。',attend,/下午场.*到场人数/],
  [a+b+'渠道丙：100 人访问，130 人下单。',orders,/渠道丙.*下单人数.*访问人数/]
]){
  const d=understand({question:records+query});
  check('diagnostics',d.action==='clarify'&&pattern.test(d.reason),records);
}
for(const records of [
  compare('上月','本月'),compare('3 月','4 月'),compare('今年','去年'),compare('昨日','今天'),
  compare('2026年1月','2026年2月'),compare('本周',''),compare('Q1 ','Q2 '),
  a.replace('甲','甲上周')+b.replace('乙','乙本周'),
  a+b+'合计：1200 人访问，80 人下单。',a+b+'全部渠道：1200 人访问，80 人下单。'
]){
  const d=understand({question:records+orders});
  check('scope',d.action==='clarify'&&/时期|时间|合计|汇总/.test(d.reason),records);
}
for(const [records,query] of [
  [a+b,orders],[compare('上月','上月'),orders],[compare('本月','这个月'),orders],
  [compare('昨日','昨天'),orders],[compare('5月','5 月'),orders],
  [a.replace('渠道甲','上午场').replace('访问','报名').replace('下单','到场')+
   b.replace('渠道乙','下午场').replace('访问','报名').replace('下单','到场'),attend],
  ['周一场：100 人报名，50 人到场。周二场：100 人报名，80 人到场。',attend],
  [a.replace('渠道甲','5月')+b.replace('渠道乙','6月'),'哪一组转化率最高？'],
  [a.replace('渠道甲','门店1')+b.replace('渠道乙','门店2'),'哪个渠道转化率最高？']
]){
  const d=understand({question:records+query});
  check('comparable',d.reading?.lens==='rate'&&d.selected.join()==='1',records);
}
const d=understand({question:a+b+orders});
for(const [query,expected] of [
  ['把第二条改成「渠道乙：20 人下单。」',/渠道乙.*访问人数/],
  ['把第二条改成「上月渠道乙：200 人访问，20 人下单。」',/时期|时间/],
  ['把第二条改成「渠道甲：200 人访问，20 人下单。」',/渠道甲.*重复/]
]){
  const r=d.block&&planReadingFollowUp(d.block,query);
  check('edits',r?.action==='clarify'&&expected.test(r.reason),query);
}
console.log(JSON.stringify(report,null,2));
if(report.failed.length)process.exitCode=1;
