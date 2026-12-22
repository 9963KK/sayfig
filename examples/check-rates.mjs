// Run in the repo after building or copy into any ESM project with Sayfig installed.
// These expected answers are hand-written. No planner is used to derive the key.
import {understand,planReading,alternateReading,planReadingFollowUp} from 'sayfig';
import {isDeepStrictEqual as same} from 'node:util';

const source='渠道甲：1000 人访问，60 人下单。\n渠道乙：200 人访问，20 人下单。';
const other='上午场：报名 150 人，到场 90 人。\n下午场：报名 80 人，到场 64 人。';
const explicit='哪个渠道下单人数更多，哪个渠道的转化率更高？';
const checks=[
  [source,'哪个渠道下单人数更多？','count',[0]],
  [source,'哪个渠道转化率高？','rate',[1]],
  [source,explicit,'countRate',[0,1]],
  [source,'哪个渠道表现更好？','countRate',[0,1]],
  [source,'哪边访问人数最多？','base',[0]],
  [source,'先不看下单人数，只比较转化率。','rate',[1]],
  [source,'只看下单人数，先忽略转化率。','count',[0]],
  [source.split('\n').reverse().join('\n'),'谁的下单转化率更高？','rate',[0]],
  [source+'\n渠道丙：300 人访问，30 人下单。','谁的转化率最高？','rate',[1,2]],
  [source.replace('20 人','60 人'),'哪个渠道下单的人更多？','count',[0,1]],
  [source.replace('20 人','0 人'),'比较转化率。','rate',[0]],
  [source.replace('1000','1,000'),'下单人数和转化率分别看。','countRate',[0,1]],
  [other,'哪一场的到场人数更多？','count',[0]],
  [other,'哪一场到场率更高？','rate',[1]],
  [other,'报名人数最多的是哪一场？','base',[0]],
  [other,'比较到场人数和到场率。','countRate',[0,1]]
];
const gaps=[
  [source,'','clarify'],
  [source,'哪个渠道利润更高？','clarify'],
  [source,'哪个渠道获客成本更低？','clarify'],
  [source,'哪个渠道订单数更多？','clarify'],
  [source,'哪个渠道下单金额更高？','clarify'],
  [source,'为什么乙的转化率更高？','text'],
  [source,'只用文字说说哪个渠道下单人数更多。','text'],
  [source,'预测下周转化率。','text'],
  [source.replace('200 人访问，',''),'谁的转化率更高？','clarify'],
  [source.replace('200 人','10 人'),'谁的转化率更高？','clarify'],
  [source.replace('20 人下单','20 个订单'),'谁的转化率更高？','clarify'],
  [source.replace('渠道乙','渠道甲'),'谁的转化率更高？','clarify'],
  [source.replace('20 人下单','约 20 人下单'),'谁的转化率更高？','clarify'],
  [source.split('\n')[0]+'\n'+other.split('\n')[1],'谁的转化率更高？','clarify'],
  [other,'哪场转化为订单的人更多？','clarify']
];
const turns=[
  ['改看转化率','inspect','rate',[1]],
  ['只看下单人数','inspect','count',[0]],
  ['把渠道乙的访问人数改为 400 人','apply','countRate',[0]],
  ['把渠道甲的下单人数改成 100 人','apply','countRate',[0,1]],
  ['把渠道乙的下单人数改为 80 人','apply','countRate',[1]],
  ['把渠道乙的下单人数改为 210 人','clarify'],
  ['把渠道丙的访问人数改为 280 人','clarify'],
  ['明天杭州的天气怎么样？','pass']
];

const result={goals:[0,checks.length],sameFacts:[0,checks.length],boundaries:[0,gaps.length],turns:[0,turns.length],failed:[]};
function record(group,ok,query){
  if(ok)result[group][0]++;
  else result.failed.push([group,query]);
}
const ask=(rows,query)=>understand({question:rows+'\n'+query});
for(const [rows,query,lens,selected] of checks){
  const d=ask(rows,query);
  const p=d.reading;
  const ok=d.action==='render'&&p?.subject==='rates'&&p.lens===lens&&same(p.selected,selected)&&same(p.lines,rows.split('\n'));
  record('goals',ok,query);
  const alt=ok&&alternateReading(d.block,'form');
  record('sameFacts',alt&&alt.form!==p.form&&same(p.goal,alt.goal)&&same(p.rates,alt.rates)&&same(p.selected,alt.selected)&&alt.summary===p.summary,query);
}
for(const [rows,query,action] of gaps){
  const d=ask(rows,query);
  record('boundaries',d.action===action&&!d.block,query||'缺少提问');
}
const start=ask(source,explicit);
for(const [query,action,lens,selected] of turns){
  const change=start.block&&planReadingFollowUp(start.block,query);
  const p=change?.spec&&planReading(change.spec.blocks[0]);
  record('turns',change?.action===action&&(!lens||p?.lens===lens&&same(p.selected,selected)),query);
}
console.log(JSON.stringify(result,null,2));
if(result.failed.length)process.exitCode=1;
