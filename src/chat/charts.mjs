import {validateSpec,planComposition} from '../index.js';
import {isTemperature} from '../relations.js';
export {isTemperature};

export const chartNames={
  auto:'自动图表',trend:'折线图',columns:'柱状图',chart:'条形图',donut:'环形图',
  segments:'占比条',radar:'雷达图',heatmap:'热力图',stats:'指标卡',flowers:'花束',mosaic:'几何拼图'
};
export const chartIds=Object.keys(chartNames);
export const chartOf=id=>chartIds.includes(id)?id:'auto';
export const isSeries=type=>chartOf(type)!=='auto';

// Only one comparable series can move between charts. Keep item notes and
// independent measurements (e.g. temperature, humidity, AQI) on their cards.
export function seriesData(block) {
  if(!isSeries(block?.type)||!Array.isArray(block.items)||!block.items.length)return;
  const unit=block.items[0]?.unit??block.unit;
  if(block.items.some(item=>item?.note||item?.target!=null||(item?.unit??block.unit)!==unit))return;
  return unit===undefined?block:{...block,unit};
}
function compatible(data,type) {
  if(!data||!isSeries(type))return false;
  if(type==='stats'&&data.note)return false;
  return !validateSpec({blocks:[{...data,type}]},{strict:true}).length;
}
export function chartOptions(block){
  const data=seriesData(block);
  if(!data)return [];
  const choices=chartIds.filter(type=>compatible(data,type));
  return choices.some(type=>type!==block.type)?['auto',...choices]:[];
}
export function chartAt(turn,i){
  return chartOf(turn.charts?.[i]??turn.chart);
}

// An explicit chart keeps its geometry under every art direction. With
// automatic geometry the illustration itself can encode the series.
export function projectVisual(block,edition,chart,final,options={}) {
  const style=edition==='auto'&&!options.auto?'original':edition;
  const data=seriesData(block);
  const fixed=chart!=='auto' && compatible(data,chart);
  const plan=planComposition(block,{...options,style,chart:fixed||!final?chart:'auto',live:!final});
  if(plan.structure&&plan.applied!=='original')return {plan,block:{
    type:'structureArt',id:block.id,title:block.title,edition:plan.applied,compact:!!options.compact,
    source:block,structure:plan.structure}};
  const typed=fixed?{...data,type:chart}:block;
  if(!data || plan.applied==='original')return {block:typed,plan};
  return {block:{...data,type:'composition',edition:plan.applied,sourceType:block.type,
    whole:plan.showShares,reading:plan.task,focusRows:plan.selected,showValues:options.showValues!==false},plan};
}

export function composeBlock(block,edition,chart,final,options) {
  if(!edition)return block;
  return projectVisual(block,edition,chart,final,options).block;
}
