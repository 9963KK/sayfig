// A second set of probes written after the first pass. The named groups,
// expected metric and selected rows are independent of the library.
import {understand,planReadingFollowUp} from 'sayfig';
import {isDeepStrictEqual as same} from 'node:util';

const a='渠道甲：1000 人访问，60 人下单。',b='渠道乙：200 人访问，20 人下单。';
const records=a+b;
const goals=[
  ['rate',[1],[
    '谁的下单率最高？','哪个渠道下单转化率高？','请问哪个渠道的转化效率最高？','哪个渠道的下单比例最大？',
    '只看转化率，不比较下单人数。','下单人数先不看，看转化率。','不要看下单人数，只看转化率。',
    '谁下单占访问人数的比例高？','下单人数占访问人数的比例哪家最高？','比较访问到下单的转化率。',
    '比较下单人数 / 访问人数。','不比较下单人数看转化率。']],
  ['count',[0],['哪个渠道下单更多？','谁带来的下单人数最多？','哪个渠道有更多人下单？','只比较下单的人数。','下单的人哪个渠道多？','请只看下单人数，转化率不用看。']],
  ['base',[0],['哪个渠道访问的人数更多？','谁访问人数更多？']],
  ['countRate',[0,1],['哪个渠道表现更好？','请从下单人数、下单率这两个角度对比。','哪个渠道转化率更高？哪个渠道下单人数更多？','哪边表现更好？','从人数和转化率看，哪个渠道更好？','哪个渠道好？','对比一下渠道效果','渠道甲和渠道乙，谁表现好？']]
];
const lower=[
  ['rate',[0],['哪个渠道的转化率低？','哪家转化率更低？','谁的转化率比较低？','谁的转化率最低？']],
  ['count',[1],['哪个渠道下单人数少？','谁下单人数最少？','哪边下单人数更少？']],
  ['base',[1],['哪个渠道访问人数更少？']],
  ['countRate',[0,1],['谁的下单人数最少？谁的转化率最低？']]
];
const avoid=['哪个渠道转化率超过了7%？','下单人数差了几个人？','两个渠道转化率有区别吗？','谁访问了这两个渠道？',
  '请按利润和下单人数评价。','比较两组的下单率和复购率。','请评估广告对转化率的影响。','访问人数中有多少人没下单？',
  '谁的转化率不低于10%？','根据下单人数、转化率和客单价选一组','请对比这两组的投产比、转化率。','这两个渠道的转化率是否一样？',
  '把他们的转化率相加。','转化率有提升吗？','请只告诉我转化率最高的渠道名字，不要图。','这三组的转化率哪组高？',
  '排除渠道乙后比较转化率。','哪组下单人数低于20人？','哪个渠道下单人数不多？','谁的转化率最高但下单人数最少？'];
const incomplete=['丙有少量访问，未提供下单人数。','丙：下单人数未知。','渠道丙约两百人访问，十人下单。','丙的访问人数未提供。','渠道丙，人数未知。'];
const pass=['换个场景，转化率怎么定义？','北京今天的转化率是多少？','帮我写一篇关于转化率的文章','教我如何提高转化率',
  '听说搜索渠道表现更好，为什么','如何计算转化率','转化率高就说明更好吗','如何改善下单人数？','去掉渠道乙再看转化率','新增渠道丙'];
const report={failed:[]};
function record(group,ok,query){
  const scores=report[group]??=[0,0];
  scores[1]++;
  if(ok)scores[0]++;
  else report.failed.push([group,query]);
}
for(const [group,cases] of Object.entries({goals,lower})){
  for(const [lens,selected,queries] of cases){
    for(const q of queries){
      const {reading:p}=understand({question:records+q});
      record(group,p?.lens===lens&&same(p.selected,selected)&&
        (group==='lower'?p.rank==='lowest':p.rank!=='lowest')&&same(p.lines,[a,b]),q);
    }
  }
}
for(const q of avoid)record('avoid',understand({question:records+q}).action!=='render',q);
for(const line of incomplete)
  record('incomplete',understand({question:records+line+'谁的转化率高？'}).action==='clarify',line);
const block=understand({question:records+'哪个渠道表现更好？'}).block;
for(const q of pass)record('pass',block&&planReadingFollowUp(block,q).action==='pass',q);
console.log(JSON.stringify(report,null,2));
if(report.failed.length)process.exitCode=1;
