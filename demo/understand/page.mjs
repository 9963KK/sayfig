import {mountMessage,understand} from '../../dist/chat.js';
import {chartNames} from '../../dist/chat/charts.mjs';

const samples=[
  ['面包店销量','1月 126 个，2月 165 个，3月 148 个，4月 192 个，5月 205 个，6月 236 个。',[
    ['看趋势','上半年的销量走势如何？'],['比高低','哪个月卖得最多？'],['看占比','每个月占半年总销量的比例是多少？'],['只看文字','只用文字告诉我结果。']]],
  ['家庭开支','餐饮 420 元\n交通 120 元\n电影 80 元\n书籍 180 元',[
    ['看占比','各类开支的占比是多少？'],['比高低','哪项支出最高？'],['看趋势','这组支出有什么变化趋势？']]],
  ['渠道转化','搜索 12%，广告 8%，好友邀请 25%。',[
    ['看占比','用环形图表示各渠道转化率的占比。'],['比高低','哪个渠道的转化率最高？']]],
  ['天气指标','气温 6°C，体感温度 3°C，湿度 89%，空气质量 23 AQI。',[
    ['看指标','天气指标怎么样？'],['看占比','可以把这些指标画成占比图吗？']]],
  ['订单流程','下单 → 核对库存 → 打包 → 配送',[
    ['看流程','把订单处理过程画成流程图。'],['只看文字','只用文字描述订单处理过程。']]],
  ['缺失数据','1月 126 个，2月 165 个，4月 192 个。',[
    ['看趋势','画出销量变化趋势。'],['比高低','哪个月销量最高？']]]
];
const $=s=>document.querySelector(s);
const stage=$('#stage'),question=$('#question'),answer=$('#answer'),save=$('#save');
const names={...chartNames,progress:'进度条',steps:'步骤',diagram:'流程图',timeline:'时间线'};
const goals={trend:'时间变化',compare:'数值比较',metrics:'独立指标',share:'部分与整体',progress:'完成进度',flow:'流程关系',steps:'操作顺序',timeline:'事件沿革'};
let selected=0,message;
function button(parent,title,click){
  const b=document.createElement('button');
  b.textContent=title;
  b.onclick=click;
  parent.append(b);
}
function show(){
  const result=understand({question:question.value,answer:answer.value});
  $('#visual').dataset.state=result.action;
  const title=$('#status');
  title.textContent=result.block?names[result.block.type]:(result.action==='text'?'保留文字':'需要补充信息');
  if(goals[result.intent]){
    const goal=document.createElement('span');
    goal.textContent=goals[result.intent];
    title.append(goal);
  }
  $('#reason').textContent=result.reason;
  $('#output').textContent=JSON.stringify(result,null,2);
  [...$('#asks').children].forEach((b,i)=>b.setAttribute('aria-pressed',samples[selected][2][i][1]===question.value));
  save.hidden=!result.block;
  if(result.block){
    if(!message){
      stage.replaceChildren();
      message=mountMessage(stage,{controls:false});
    }
    message.render({blocks:[result.block]});
  }else{
    message?.destroy();
    message=null;
    const p=document.createElement('p');
    p.textContent=answer.value.trim()||'在原文里填入记录后，这里会显示可以绘制的内容。';
    stage.replaceChildren(p);
  }
}
function load(i){
  selected=i;
  [...$('#cases').children].forEach((b,k)=>b.setAttribute('aria-pressed',k===i));
  const [,data,asks]=samples[i];
  $('#asks').replaceChildren();
  for(const [label,q] of asks)button($('#asks'),label,()=>{question.value=q;show()});
  answer.value=data;
  question.value=asks[0][1];
  show();
}
samples.forEach(([label],i)=>button($('#cases'),label,()=>load(i)));
$('#reset').onclick=()=>load(selected);
question.oninput=answer.oninput=show;
save.onclick=async()=>{
  save.disabled=true;
  try{await message.downloadPNG({block:0,filename:'Sayfig'})}
  catch{$('#reason').textContent='导出失败，请使用允许下载图片的浏览器。'}
  finally{save.disabled=false}
};
load(0);
