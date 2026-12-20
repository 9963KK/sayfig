import {mountMessage,understand} from '../../dist/chat.js';
import {chartNames} from '../../dist/chat/charts.mjs';
import {comparison} from './comparison.mjs';
import {metricTable,metricNames} from '../metric-table.mjs';
import {sequence} from '../../dist/relations.js';
import {readingFor} from '../composition/model.mjs';

const combined='画出销量趋势，哪个月增长最多？';
const examples=[
  ['面包店销量','1月 126 个，2月 165 个，3月 148 个，4月 192 个，5月 205 个，6月 236 个。',[
    ['看趋势','上半年的销量走势如何？'],['比高低','哪个月卖得最多？'],['看占比','每个月占半年总销量的比例是多少？'],['只看文字','只用文字告诉我结果。'],
    ['增量','哪个月比上月多卖的个数最多？'],['增长率','哪个月环比增长率最高？'],
    ['走势与增量',combined],['一图三问','原值、增量和增长率分别在哪一期最高？'],['增长最快？','哪个月增长最快？']]],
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
export function mountUnderstanding(root, {scene, sales, reading}={}){
  const $=s=>root.querySelector(s);
  const personal=!!sales?.source;
  const samples=personal?[[sales.sample.name,sales.text,[
    ['看走势','走势如何？'],['比高低','哪一期原值最高？'],['只看文字','只用文字告诉我结果。'],
    ['增量','哪一期增量最大？'],['增长率','哪一期增长率最高？'],['走势与增量','画出趋势，哪一期增量最大？'],
    ['一图三问','原值、增量和增长率分别在哪一期最高？'],['增长最快？','哪一期增长最快？']
  ]],...examples.slice(1)]:examples;
  const stage=$('#stage'),question=$('#question'),answer=$('#answer'),save=$('#save');
  const names={...chartNames,progress:'进度条',steps:'步骤',diagram:'流程图',timeline:'时间线'};
  const goals={trend:'时间变化',compare:'数值比较',metrics:'独立指标',share:'部分与整体',progress:'完成进度',flow:'流程关系',steps:'操作顺序',timeline:'事件沿革'};
  let selected=0,message,metric,linked=false,goal;
  const intro=personal?'用同一组记录比较，看看不同问题会把注意力引到哪里。':$('#intro').textContent;
  function ask(q){metric=undefined;question.value=q;show()}
  const compare=comparison($('#comparisons'),ask,personal);
  const march=$('#march');
  const initial=samples[0][1];
  const revised=n=>initial.replace('3月 148 个','3月 '+n+' 个');
  function adjust(n){
    answer.value=revised(n);
    show();
    sales?.update(sales.normalize(answer.value),sync);
  }
  march.oninput=()=>adjust(march.value);
  $('#revise').onclick=()=>adjust(march.value==='168'?148:168);
  function button(parent,title,click){
    const b=document.createElement('button');
    b.textContent=title;
    b.onclick=click;
    parent.append(b);
  }
  function show(){
    const values=selected===0&&sales?.normalize(answer.value);
    linked=!!values;
    const data=personal&&values?{items:sales.items.map((r,i)=>({...r,value:values[i]})),unit:sales.unit,measure:'value',relation:'ordered'}:undefined;
    const result=understand({question:question.value,answer:answer.value,metric,data});
    goal=readingFor(result);
    compare(selected===0?(data??answer.value):null,result);
    const current=answer.value.match(/3月 (\d+) 个/)?.[1];
    const adjustable=!personal && selected===0 && current>=80 && current<=260 && answer.value===revised(current);
    $('#whatif').hidden=!adjustable;
    if(adjustable){
      march.value=current;
      $('#amount').value=current;
      $('#revise').textContent=current==='168'?'改回 148 个':'改为 168 个';
    }
    $('#visual').dataset.state=result.action;
    const title=$('#status');
    title.textContent=result.block?names[result.block.type]:(result.action==='text'?'保留文字':'需要补充信息');
    if(goals[result.intent]){
      const goal=document.createElement('span');
      goal.textContent=goals[result.intent];
      title.append(goal);
    }
    $('#reason').textContent=result.reason;
    const choices=$('#choose');
    choices.replaceChildren();
    choices.hidden=!result.choices;
    for(const id of result.choices??[])button(choices,'看'+metricNames[id],()=>{metric=id;show()});
    const table=$('#basis');
    table.replaceChildren();
    if(result.analysis && sequence(result.analysis.input).timed)
      metricTable(table,result.analysis,result.focus,result.comparison);
    $('#calculation').hidden=!table.childElementCount;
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
    metric=undefined;
    $('#intro').textContent=i===0?intro:'试着换个问法，看看 Sayfig 怎么选图。也可以粘贴自己的数据。';
    [...$('#cases').children].forEach((b,k)=>b.setAttribute('aria-pressed',k===i));
    const [,data,asks]=samples[i];
    $('#asks').replaceChildren();
    for(const [label,q] of asks)button($('#asks'),label,()=>ask(q));
    answer.value=sales&&i===0?sales.text:data;
    question.value=asks[0][1];
    show();
  }
  samples.forEach(([label],i)=>button($('#cases'),label,()=>load(i)));
  $('#reset').onclick=()=>{
    if(selected===0)sales?.update(sales.sample.initial,sync);
    load(selected);
  };
  question.oninput=()=>{metric=undefined;show()};
  answer.oninput=()=>{
    metric=undefined;show();
    if(selected===0)sales?.update(sales.normalize(answer.value),sync);
  };
  function sync(){
    if(!linked)return;
    answer.value=sales.text;
    show();
  }
  const release=sales?.observe(sync);
  save.onclick=async()=>{
    save.disabled=true;
    try{await message.downloadPNG({block:0,filename:'Sayfig'})}
    catch{$('#reason').textContent='导出失败，请使用允许下载图片的浏览器。'}
    finally{save.disabled=false}
  };
  load(0);
  if((scene??location.hash.slice(1))==='change')ask(combined);
  else if(reading==='change'||reading==='growth')ask(samples[0][2].find(([name])=>name===(reading==='growth'?'增长率':'增量'))[1]);
  return {
    get shared(){return linked},
    get reading(){return goal},
    get records(){return answer.value},
    draft(){
      if(!question.value.trim()||!answer.value.trim())return;
      const prompt=question.value.trim()+(metric?' 请按'+metricNames[metric]+'比较。':'');
      return {text:prompt+'\n'+answer.value.trim()};
    },
    destroy(){release?.();message?.destroy()}
  };
}
