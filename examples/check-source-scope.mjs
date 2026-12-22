// Exercise questions, qualifiers and the exact text a host gets back.
import * as sf from 'sayfig';
import {isDeepStrictEqual as same} from 'node:util';
const base=['官网：开幕日期为周五。','海报：开幕日期为周六。','邀请函：开幕日期为周五。'];
const read=(rows,query)=>sf.understand({question:[...rows,query].join('\n')});
const report={failed:[]};
function check(key,ok,id){
  const pair=report[key]??=[0,0];
  pair[1]++;
  if(ok)pair[0]++;
  else report.failed.push([key,id]);
}
for(const [lens,questions] of [
  ['agreement',['各来源的开幕日期一致吗？','这三份材料的开幕日期是否一致？','核对三处的开幕日期。','三份通知有没有出入？',
    '三个来源给出的开幕日期相同吗？','三处写的一样吗？','各来源关于开幕日期的说法一致吗？','请对照各处的说法。','三份材料有冲突吗？','现在能确定开幕日期吗？']],
  ['outlier',['哪一份和另外两份不同？','哪一处的开幕日期与另外两处不同？','哪个来源的开幕日期和另外两个来源不一致？',
    '哪份材料写的开幕日期和其他两份不一样？','哪一份的说法与其余两份不同？','哪一处和另外两处写的不一样？']],
  ['withdrawn',['哪条原记录已被更正？','哪些说法被更正了？','哪些旧说法已经被更正？','只看已更正的记录。','哪些开幕日期的记录已被更正？']]
]){
  for(const q of questions){
    const d=read(base,q),p=d.reading;
    check('focus',p?.lens===lens&&p.sources?.status==='conflict'&&same(p.selected,{agreement:[0,1,2],outlier:[1],withdrawn:[]}[lens]),q);
  }
}
for(const q of ['这两份材料一致吗？','这四处的开幕日期有没有出入？','两处的开幕日期能确定吗？',
  '十一份材料一致吗？','这三个来源的闭幕日期一致吗？','哪一处的闭幕日期与另外两处不同？',
  '目前实际开幕日期是哪天？','为什么开幕日期不一致？','我想让你帮我确认哪一份是真的。','官网最可靠吗？',
  '请比较不同日期的费用。','开幕日期一致吗？顺便翻译成英文。','请注明是否有冲突并安排出行。','请分别核对两处。',
  '哪一处的写法和另外三处不同？','四个来源给出的开幕日期相同吗？','三份材料都由谁发布？']){
  check('scope',read(base,q).action!=='render',q);
}
for(const value of ['待确认','暂定周五','周日或周五','还不清楚','周日也可能周五','未定','暂无消息',
   '周五还是周六','未注明','以现场为准','周日待核实','没有日期','周五待公布','据说周五','周五未核实','尚待确认']){
  const d=read([...base,'邮件：开幕日期为'+value+'。'],'各处一致吗？');
  check('qualifiers',d.action!=='render',value);
}
for(const [field,a,b] of [['会议时间','14:00','14:30'],['会议时间','14：00','14：30'],
   ['开放时间为准的版本','春季','暑期'],['签收地点是否变更','南门','北门'],['日期','五月一日','五月二日'],
   ['活动起止时段','09:00-14:00','09:30-14:00'],['报到处','Room 305','Room 505']]){
  const rows=[{source:'官网',field,value:a},{source:'海报',field,value:b},{source:'海报',field,value:a,replaces:b}];
  const block=sf.sourceBlock({rows});
  check('roundtrip',block&&same(sf.planReading(block)?.sources?.rows,rows),field+a);
}
for(const [mark,end] of [['「','」'],['『','』'],['“','”'],['"','"']]){
  const first=read(base,'各处一致吗？');
  const follow=sf.planReadingFollowUp(first.block,'补充'+mark+'海报更正：开幕日期从周六改为周五。'+end);
  check('edits',follow.action==='apply'&&sf.planReading(follow.spec.blocks[0]).sources?.status==='agree',mark);
}
console.log(JSON.stringify(report,null,2));
if(report.failed.length)process.exitCode=1;
