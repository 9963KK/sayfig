/** Quantities with different denominators must not be normalized into one pie. */
export const isTemperature = (unit?:string) => /°[CF]|℃|℉|摄氏|华氏/i.test(unit ?? '');
export function shareProblem(items:{label:string;value:number}[],unit?:string,context='') {
  if (items.some(x=>!Number.isFinite(x?.value))) return '记录尚不完整。';
  if (isTemperature(unit)) return '温度不能相加算占比，比较高低更合适。';
  if (items.some(x=>x.value<0)) return '数据含负数，无法用面积表示各部分占比。';
  const sum = items.reduce((n,x)=>n+x.value,0);
  if (!Number.isFinite(sum) || sum<=0) return '要算占比，各项合计需要大于零且在数值范围内。';
  if (/转化率|增长率|增长幅度|留存率|点击率|完成率|成功率|同比|环比|降[水雨]概率|湿度|评分|平均值|均价|conversion rate|growth rate/i.test(
    [context,...items.map(x=>x.label)].join(' '))) return '这些指标各有自己的基准，不能合并成一个整体。';
  if (/%|％/.test(unit??'') && Math.abs(sum-100)>1e-6) return '百分比没有合计到 100%，不能重新归一化为完整份额。';
}
