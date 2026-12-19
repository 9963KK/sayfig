import { period, type Observation } from './facts.js';
import type { BlockSpec } from './types.js';

export const isTemperature = (unit?:string) => /°[CF]|℃|℉|摄氏|华氏/i.test(unit ?? '');
export const isTotal = (label:string) => /^(?:合计|总计|小计|总数|总额|总和|total|subtotal)$/i.test(label.trim());
export const isRate = (text:string) => /转化率|增长率|增长幅度|留存率|点击率|完成率|成功率|支持率|收益率|同比|环比|降[水雨]概率|湿度|评分|平均值|均价|(?:conversion|growth|retention|click.through|success) rates?/i.test(text);
export const seriesTypes = new Set(['columns','chart','trend','heatmap','stats','radar','donut','segments','flowers','mosaic']);
export const partTypes = new Set(['donut','segments','mosaic']);
export const measures = ['value','rate','delta','growthRate'] as const;
export const relations = ['ordered','categories','parts','metrics'] as const;

/** An explicit time axis must be continuous. Never sort or interpolate the input. */
export function sequence(items:Pick<Observation,'label'>[]) {
  const times = items.map(x => typeof x?.label==='string' ? period(x.label.trim()) : undefined);
  const grain = times[0]?.[0];
  const timed = !!grain && times.every(p=>p?.[0]===grain);
  const mixed = !timed && times.some(Boolean);
  const cycle = grain==='week'?7:grain==='quarter'?4:grain==='month'?12:0;
  const gap = timed ? times.findIndex((p,i)=>{
    if (!i) return false;
    const prev = times[i-1]![1], next = p![1];
    return next!==prev+1 && !(cycle && prev===cycle && next===1);
  }) : -1;
  const problem = mixed ? '时间标签的粒度不一致，请确认每条记录的日期。' :
    gap<0 ? undefined : items[gap-1].label+'和'+items[gap].label+'不连续，请核对缺期、重复和顺序。';
  return {timed, grain:timed?grain:undefined, problem};
}

/** Quantities with different denominators must not be normalized into one pie. */
export function shareProblem(items:Observation[],unit?:string,context='') {
  if (items.some(x=>!Number.isFinite(x?.value))) return '记录尚不完整。';
  if (isTemperature(unit) || /气温|温度|temperature/i.test([context,...items.map(x=>x.label)].join(' ')))
    return '温度不能相加算占比，比较高低更合适。';
  if (items.some(x=>x.value<0)) return '数据含负数，无法用面积表示各部分占比。';
  if (items.some(x=>isTotal(x.label))) return '请单列合计，避免把它和明细重复相加。';
  if (new Set(items.map(x=>x.label.trim())).size!==items.length) return '各部分名称有重复，请先确认整体的组成。';
  const sum = items.reduce((n,x)=>n+x.value,0);
  if (!Number.isFinite(sum) || sum<=0) return '要算占比，各项合计需要大于零且在数值范围内。';
  if (isRate([context,...items.map(x=>x.label)].join(' ')) || /百分点/.test(unit??''))
    return '这些指标各有自己的基准，不能合并成一个整体。';
  if (/%|％/.test(unit??'') && Math.abs(sum-100)>1e-6) return '百分比没有合计到 100%，不能重新归一化为完整份额。';
  return sequence(items).problem;
}

/** Shared by strict checks, page commits, chart choices and artistic projections. */
export function seriesProblem(b:BlockSpec):string | undefined {
  if (!seriesTypes.has(b.type??'') || !Array.isArray(b.items)) return;
  if (b.measure!==undefined && !measures.includes(b.measure)) return '请确认原值、独立比率、增量或增长率的标记。';
  if (b.relation!==undefined && !relations.includes(b.relation)) return '请确认数据是顺序、类别、整体组成还是独立指标。';
  const items:Observation[] = b.items;
  if (items.some(x=>typeof x?.label!=='string'||!x.label.trim()||!Number.isFinite(x.value)))
    return '请提供每一项的名称和有效数值。';
  if (b.type==='stats') return;
  if (items.some(x=>x.unit!==undefined && x.unit!==b.unit)) return '请把相同的单位写在图上，不同单位要分开显示。';
  if (items.some(x=>x.target!==undefined)) return '这些记录带有目标值，需用进度图保留目标。';
  if (b.relation==='metrics') return '独立指标需分开显示。';
  if (b.type==='trend') {
    if (b.relation==='categories') return '这些类别没有先后关系，不能用折线表示。';
    return sequence(items).problem;
  }
  if (partTypes.has(b.type!)) {
    if (b.measure && b.measure!=='value') return '不能把变化量或独立比率当作整体份额。';
    return shareProblem(items,b.unit,[b.title,b.note].join(' '));
  }
  if (b.type==='flowers' && (isTemperature(b.unit) || !Number.isFinite(items.reduce((sum,x)=>sum+x.value,0))))
    return '这些数值不适合用花冠面积比较。';
}
