import type { Facts, Observation } from './facts.js';
import { isTemperature, isTotal, sequence } from './relations.js';

/** Which quantity the reader wants to compare. */
export type Metric = 'value' | 'delta' | 'growthRate';
export type Measure = Metric | 'rate';
export type MetricPoint = { label:string; value:number; /** Zero-based indices into input. */ rows:number[] };
export type Analysis = {
  metric: Metric;
  /** Original observations, independent of the drawing and its rounded labels. */
  input: Observation[];
  inputUnit: string;
  unit: string;
  computed: boolean;
  formula: string;
  points: MetricPoint[];
  /** Indices into points, including ties. */
  highest: number[];
  lowest: number[];
};
export type MetricResult = {ok:true; analysis:Analysis} | {ok:false; reason:string};

const growth = /增长率|变化率|增速|涨幅|增幅|降幅|跌幅|下降率|环比.{0,5}百分|多(?:了)?百分之|增长百分比|百分比变化|\b(?:percent(?:age)? (?:change|growth|increase)|growth rates?|relative (?:change|increase)|mom growth)\b/i;
const difference = /增量|净增|增加量|增长量|减少量|变化量|差值|差额|相差|多卖|少卖|百分点|(?:增长|增加|上升|减少|下降|下滑|下跌)(?:了|得)?(?:最[多少]|多少|几[个件]|[几多]元)|比(?:上|前)[个一]?[月季周年期天].{0,6}(?:多|少|涨|降)|\b(?:delta|absolute (?:increase|change)|how many more|sold (?:the )?most extra)\b/i;
const relative = /(?:多|少|升|涨|降|跌|增长|增加|减少|变化|变动).{0,5}百分之(?:几|多少)|(?:用|按|以)百分比.{0,12}(?:增长|下降|变动|涨跌|变化)|(?:上涨|下跌|增加|减少|变动).{0,3}百分比/;
const rawTrend = /(?:画|看|展示|显示|给出|分析|绘制|描绘)(?:出|一下|一张|个)?(?:[每各]月|月度|原始)?(?:销量|销售额|收入|数值|数据)?(?:变化)?(?:趋势|走势|折线)|(?:销量|销售额|收入|原[始数]值)(?:的)?(?:变化)?(?:趋势|走势|折线)/;

export function requestedMetric(q:string):Metric|'ambiguous'|undefined {
  // A percentage explicitly qualifies the preceding verb ("多卖了百分之几").
  if (relative.test(q) && !/百分点|增量|差额/.test(q)) return 'growthRate';
  if (/增长最快|涨得最快|上升最快|降得最快|\bfastest growth\b/i.test(q) && !growth.test(q) && !difference.test(q)) return 'ambiguous';
  if (growth.test(q) && difference.test(q) && !/百分点/.test(q)) return 'ambiguous';
  if (growth.test(q) && !/百分点/.test(q)) return 'growthRate';
  if (difference.test(q)) return 'delta';
  if (/环比|同比|比上[个一]?[月季周年期天]/.test(q)) return 'ambiguous';
}

export function wantsRawTrend(q:string) {
  return rawTrend.test(q) && !/(?:增量|变化量|率|增速|增幅)(?:的)?(?:变化)?(?:趋势|走势|折线)/.test(q);
}
export function wantsMinimum(q:string) {
  return /最[低小]|少卖.{0,8}最多|(?:下降|减少|下滑|下跌).{0,8}最多|\b(?:lowest|smallest|minimum)\b/i.test(q);
}

/** Align shortest decimal representations so 0.3 − 0.2 and 0.2 − 0.1 tie.
 * Never use rounded UI labels for comparisons. */
function decimals(items:Observation[]) {
  const parts = items.map(({value})=>{
    const [mantissa,exponent='0']=String(value).split('e');
    const [whole,fraction='']=mantissa.split('.');
    return {coefficient:BigInt(whole+fraction),exponent:Number(exponent)-fraction.length};
  });
  const scale = Math.min(...parts.map(p=>p.exponent));
  return {scale,values:parts.map(p=>p.coefficient*10n**BigInt(p.exponent-scale))};
}

function fail(reason:string):MetricResult { return {ok:false,reason}; }

/** Calculate on a complete, single series. No sorting, interpolation or implicit zero. */
export function calculateMetric(data:Facts, metric:Metric):MetricResult {
  const items = data?.items;
  if (!['value','delta','growthRate'].includes(metric) ||
      (data?.measure!==undefined && !['value','rate','delta','growthRate'].includes(data.measure)))
    return fail('请确认要比较的是原值、增量还是增长率。');
  if (!Array.isArray(items) || !items.length || items.length>84 ||
      (data.unit!==undefined && typeof data.unit!=='string') ||
      items.some(x=>typeof x?.label!=='string' || !x.label.trim() || !Number.isFinite(x.value) ||
        x.target!==undefined || (x.unit!==undefined && typeof x.unit!=='string')))
    return fail('请提供 1 至 84 条完整的名称和数值。');
  const units = new Set(items.map(x=>x.unit?.trim() || data.unit?.trim() || ''));
  if (units.size!==1 || data.relation==='metrics') return fail('指标和单位必须相同才能比较。');
  if (new Set(items.map(x=>x.label.trim())).size!==items.length || items.some(x=>isTotal(x.label)))
    return fail('请确认每条记录的名称唯一，合计与明细分开。');
  const inputUnit = [...units][0];
  const input = items.map(({label,value})=>({label,value}));
  const computed = metric!=='value' && data.measure!==metric;
  let unit = inputUnit;
  let formula = metric==='value' ? '原始数值' : '使用已提供的'+(metric==='delta'?'增量':'增长率');
  let points:MetricPoint[];
  if (!computed) {
    if ((metric==='growthRate'||data.measure==='growthRate') && !/^[%％]$/.test(unit))
      return fail('已有增长率需要明确以百分数表示。');
    points=input.map((x,i)=>({...x,rows:[i]}));
  } else {
    if (data.measure==='delta'||data.measure==='growthRate') return fail('已有数据是派生指标，请提供原始数列再换算。');
    const {timed,problem} = sequence(input);
    if (items.length<2 || data.relation==='categories' || data.relation==='parts' || (!timed && data.relation!=='ordered'))
      return fail('要计算相邻变化，请提供同一指标至少两个连续时期的原值。');
    if (problem) return fail(problem);
    const rate = metric==='growthRate';
    if (rate && isTemperature(inputUnit)) return fail('摄氏或华氏气温适合比较温差，不能直接用读数计算增长率。');
    if (rate && input.slice(0,-1).some(x=>x.value<=0))
      return fail('存在为零或负数的基期，不能统一比较增长率。可以改看增量。');
    if (!rate && /[%％]/.test(inputUnit)) unit='个百分点';
    if (rate) unit='%';
    formula = rate ? '（本期 − 上期）÷ 上期 × 100%' : '本期 − 上期';
    const {values,scale}=decimals(input);
    points=input.slice(1).map(({label},i)=>{
      const diff=values[i+1]-values[i];
      const change=Number(diff+'e'+scale);
      const value = rate ? (Number(diff)/Number(values[i]))*100 : change;
      return {label,value,rows:[i,i+1]};
    });
    if (points.some(x=>!Number.isFinite(x.value))) return fail('计算结果超出了数值范围，请调整单位。');
  }
  const all=points.map(x=>x.value);
  const indices=(v:number)=>all.flatMap((x,i)=>x===v?[i]:[]);
  return {ok:true,analysis:{metric,input,inputUnit,unit,computed,formula,points,
    highest:indices(Math.max(...all)),lowest:indices(Math.min(...all))}};
}
