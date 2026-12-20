import { planStructure } from './structure-plan.js';
import type { StructureKind } from './structure.js';
import { chartEmphasis, wantsMinimum } from './metrics.js';
import { isRate, isTemperature, isTotal, partTypes, sequence, seriesProblem, seriesTypes, shareProblem } from './relations.js';
import type { BlockSpec } from './types.js';
import type { Observation } from './facts.js';
import type { Intent } from './understand.js';

/** Client-side drawing choices. None of these are chart types sent to an LLM. */
export const artNames = {
  botanic:'植物图鉴', abstract:'几何抽象', shanshui:'山水长卷',
  rhythm:'色彩律动', swiss:'瑞士平面', weave:'经纬织纹'
} as const;
export type ArtId = keyof typeof artNames;
export const artIds = Object.keys(artNames) as ArtId[];
export type ArtTask = 'overview'|'trend'|'share'|'compare'|'change'|'collection'|'rhythm'|'read'|'structure';
export type ArtPreference = ArtId|'auto'|'original';
export type CompositionOptions = {
  /** Explicit reading goal. Otherwise infer it from the projected block and question. */
  task?: ArtTask;
  /** True only if the caller knows that the observations form one whole. */
  whole?: boolean;
  intent?: Intent;
  question?: string;
  style?: ArtPreference;
  chart?: string;
  /** Never report a winner or a percentage of an unfinished total. */
  live?: boolean;
};
export type CompositionChoice = {
  style: ArtId;
  eligible: boolean;
  /** Geometry to use without looking at the printed values. */
  encoding: 'position'|'length'|'area'|'rings'|'angle'|'stem'|'diverging'|'route'|'current'|'branch'|'containment'|'links'|'incidence'|'none';
  reason: string;
};
export type CompositionPlan = {
  structure?:StructureKind;
  task: ArtTask;
  recommended: ArtId|'original';
  applied: ArtId|'original';
  mode:'auto'|'manual'|'fixed'|'original'|'fallback'|'preview';
  reason: string;
  /** In preference order. Eligibility precedes preference. */
  candidates: CompositionChoice[];
  /** Source row indices on the block being drawn. */
  selected: number[];
  /** A checked denominator is available for the displayed values. */
  showShares: boolean;
};

const preferences: Record<ArtTask, ArtId[]> = {
  overview: ['shanshui','botanic','abstract','rhythm','swiss','weave'],
  trend: ['shanshui','weave','swiss','rhythm','botanic','abstract'],
  share: ['abstract','swiss','weave','botanic','rhythm','shanshui'],
  compare: ['swiss','weave','botanic','rhythm','shanshui','abstract'],
  change: ['weave','swiss','shanshui','rhythm','abstract','botanic'],
  collection: ['botanic','swiss','rhythm','weave','abstract','shanshui'],
  rhythm: ['rhythm','weave','shanshui','swiss','botanic','abstract'],
  read: ['swiss','weave','shanshui','botanic','rhythm','abstract'],
  structure: ['swiss','shanshui','weave','abstract','botanic','rhythm']
};

const merits: Record<ArtId,string> = {
  shanshui:'沿山脊从左到右读时间，圆点高度对应原值。',
  abstract:'一整幅画代表合计，每块面积对应它占整体的份额。',
  botanic:'花都从同一条地平线长起，花心越高、花冠越大，数量越多。',
  rhythm:'每圈代表相同的量，数完满圈再看最外一圈转了多远。',
  swiss:'横条从同一零点伸出，越长表示数值越大。',
  weave:'织带共用一条零线，向上为正，向下为负，长度表示大小。'
};

function taskOf(b:BlockSpec, o:CompositionOptions, ordered:boolean):ArtTask {
  if (o.task && Object.hasOwn(preferences,o.task)) return o.task;
  const q=o.question??'';
  if (b.measure==='delta' || b.measure==='growthRate') return 'change';
  if (/精确|查数|核对|逐项|明细|exact|look up/i.test(q)) return 'read';
  if (partTypes.has(b.type!) || o.intent==='share') return 'share';
  if (/花束|花园|图鉴|记住|收藏|标本|作品集|bouquet|collection/i.test(q) || b.type==='flowers') return 'collection';
  if (/节奏|强弱|律动|节拍|rhythm/i.test(q)) return 'rhythm';
  if (o.intent==='compare') return 'compare';
  if (b.type==='trend' || o.intent==='trend' || ordered && /走势|趋势|起伏|trend/i.test(q)) return 'trend';
  if (b.relation==='parts') return 'share';
  return 'compare';
}

function channel(style:ArtId,task:ArtTask,position:boolean,signed:boolean):CompositionChoice['encoding'] {
  if (style==='botanic') return 'stem';
  if (style==='abstract') return 'area';
  if (style==='rhythm') return task==='share'?'angle':'rings';
  if (style==='shanshui'||style==='swiss'&&position) return 'position';
  return signed?'diverging':'length';
}

function ranking(task:ArtTask, style:ArtId, encoding:CompositionChoice['encoding'], n:number, signed:boolean,flat:boolean) {
  if (style==='swiss' && task==='share') return '浅色底轨代表合计，横条填满了多长就是它的份额。';
  if (style==='rhythm' && task==='share') return '满圈代表整个合计，每段彩弧只转过这一项的份额。';
  if (style==='swiss' && flat) return '各项数值相同，对齐显示能看出并列关系。';
  if (style==='swiss' && encoding==='position') return '在最小值和最大值之间定位，圆点越靠右，数值越大。';
  if (style==='swiss' && signed) return '从同一条零线出发，正数向右、负数向左。';
  if (style==='swiss' && n>8) return '记录较多，逐行对齐保留每个名称和对应的长度。';
  if (style==='weave' && task==='trend') return '按原顺序对齐织带，保留零点和每一期的方向。';
  if (style==='weave' && !signed) return '所有织带从零线起织，逐项比较长度。';
  return merits[style];
}

/** Work on a complete, materialized block. The caller retains its original snapshot.
 * This is a deterministic policy, not a learned estimate of the reader's preference. */
export function planComposition(block:BlockSpec, options:CompositionOptions={}):CompositionPlan {
  const b=block??{}, type=b.type??'', requested=options.style??'auto';
  const semantic=planStructure(b,options);
  if(semantic)return semantic;
  const raw:(Observation & {note?:string})[]=Array.isArray(b.items)?b.items:[];
  const live=!!options.live;
  const items=raw.filter(x=>typeof x?.label==='string' && x.label.trim() && Number.isFinite(x.value));
  const n=items.length;
  const structural=!seriesTypes.has(type);
  const units=new Set(items.map(x=>x.unit??b.unit??''));
  const mixed=units.size>1 || b.relation==='metrics' || raw.some(x=>x?.note || x?.target!=null);
  const unit=items[0]?.unit??b.unit;
  const labels=items.map(x=>x.label.trim());
  const time=sequence(items);
  const ordered=b.relation!=='categories' && (time.timed || b.relation==='ordered' || type==='trend');
  const task=structural||mixed?'structure':taskOf(b,options,ordered);
  const context=[b.title,b.note,...labels].join(' ');
  const temperature=isTemperature(unit) || /气温|温度|temperature/i.test(context);
  const derived=b.measure==='delta'||b.measure==='growthRate';
  const rate=b.measure==='rate'||b.measure==='growthRate'||isRate(context)||
    /百分点/.test(unit??'') || /[%％]/.test(unit??'') && isRate(options.question??'');
  const values=items.map(x=>x.value);
  const max=values.reduce((a,b)=>Math.max(a,b),-Infinity),min=values.reduce((a,b)=>Math.min(a,b),Infinity);
  const signed=min<0;
  const sum=values.reduce((s,x)=>s+x,0);
  const near=max>min && (max-min)/Math.max(Math.abs(max),Math.abs(min))<.08;
  const flat=max===min;
  const q=options.question??'';
  const focus=b.focus??(wantsMinimum(q)?'lowest':
    /最高|最大|最多|第一名|峰值|highest|largest|maximum/i.test(q)?'highest':undefined);
  const explicitWhole=options.whole??(b.relation==='parts'||partTypes.has(type));
  const partIssue=shareProblem(items,unit,context);
  const error=structural?'保留原有的文字、步骤、节点和连线。':
    mixed?'这些记录的单位、目标或注释需要分别保留。':
    !n||!live&&n!==raw.length?'暂时没有完整的数值记录。':
    n===1&&!live?'单条记录直接显示数值。':
    n>42?'超过 42 条，保留能显示全部记录的图表。':
    new Set(labels).size!==n || labels.some(isTotal)?'先核对重复名称、合计与明细。':
    seriesProblem({...b,type:'columns',unit,items});
  const areaIssue=temperature?'气温没有可比较的绝对零点。':
    derived?'保留变化的方向和零线。':
    rate?'独立比率需要保留各自的基准。':
    min<=0?'零值或负值不能用这种图形的大小表达。':
    min/max<.015?'极小值会缩成难以辨认的标记。':undefined;
  const wholeIssue=!explicitWhole?'尚未确认这些数值能相加成一个整体。':
    derived||rate?'各自的基准不同，不能拼成一个整体。':partIssue;
  const common=error || (task==='structure'?'保留原有的事件或连接关系。':
    task==='share'?wholeIssue:undefined);
  const pick=common||live||(!focus&&!Array.isArray(b.focusRows))?undefined:chartEmphasis(values,{focus,focusRows:b.focusRows});
  const selected=pick?values.flatMap((v,i)=>pick(v,i)?[i]:[]):[];
  const limits:Record<ArtId,string|undefined>={
    shanshui: task==='share'?'山脊的起伏没有表示合计的边界。':
      !ordered?'缺少可确认的先后顺序，不能把类别连成山脊。':
      time.problem || (n>16?'超过 16 个点，山脊上的标记会过密。':
      signed||derived?'有方向的数值需要保留零线。':!Number.isFinite(max-min)?'数值跨度超出可绘范围。':undefined),
    abstract: areaIssue || wholeIssue || (task==='trend'?'切分后的矩形没有统一的时间轴。':
      n>8?'超过 8 块，切分后不易对应到原记录。':
      min/sum<.018?'最小一块不足画幅的 1.8%，难以对应标签。':undefined),
    botanic: areaIssue || (task==='share'?'一朵花无法交代整体有多大。':
      min/max<.05?'最矮的花会贴在地平线上。':
      n>8?'超过 8 朵，花冠和标签会相互遮挡。':undefined),
    rhythm: areaIssue || (task==='trend'?'分开的圆盘没有连续的时间轴。':
      n>8?'超过 8 个圆盘，外环不易逐个辨认。':undefined),
    weave: task==='share'?'织带标出了各自的长度，没有表示整体的边界。':
      n>16?'超过 16 道织带，纹理会过密。':
      temperature&&!derived?'保留温标，避免用长度暗示绝对倍数。':undefined,
    swiss:undefined
  };
  const preferAligned=!live && (near||flat) && (task==='trend'||task==='compare'||task==='read');
  const candidates=preferences[preferAligned?'read':task].map(style=>{
    const why=common || limits[style];
    const position=(near||temperature)&&!derived&&task!=='share'&&!flat&&Number.isFinite(max-min);
    const encoding=why?'none' as const:channel(style,task,position,signed);
    return {style,eligible:!why,encoding,reason:why || ranking(task,style,encoding,n,signed,flat)};
  });
  // A pair of points establishes a difference, but has no interior peak or dip.
  const pair=task==='trend'&&n===2&&!live;
  const prefer=candidates.find(c=>c.eligible);
  const recommend=prefer?.style??'original';
  const pack=(applied:ArtId|'original',mode:CompositionPlan['mode'],reason:string):CompositionPlan=>({
    task, recommended:live||pair?'original':recommend, applied, mode, reason, candidates, selected,
    showShares:!live && !common && !wholeIssue && (applied==='abstract'||task==='share'&&applied!=='original')
  });
  if (options.chart && options.chart!=='auto') return pack('original','fixed','保留手动指定的图表类型，风格只调整局部画法。');
  if (requested==='original') return pack('original','original','保留原图和原始标签。');
  if (structural||mixed) return pack('original','fixed',common??'保留原来的结构。');
  if (requested==='auto' && pair) return pack('original','original','仅有两期，直接保留原图比较两点。');
  if (requested==='auto' && /折线图|柱[状形]图|条形图|横条图|环形图|饼图|雷达图|热力图|指标卡|占比条|\b(?:line|bar|donut|pie|column|radar) (?:chart|graph)\b/i.test(q))
    return pack('original','fixed','按提问保留图表类型。');
  if (live) {
    const candidate=requested==='auto'?prefer:candidates.find(c=>c.style===requested);
    return pack(candidate?.eligible && requested!=='abstract' && task!=='share'?candidate.style:'original','preview','数据还在到达，暂不标注极值或计算最终份额。');
  }
  if (!prefer) return pack('original',requested==='auto'?'original':'fallback',common??'保留原图。');
  if (requested!=='auto') {
    const c=candidates.find(c=>c.style===requested);
    if (c?.eligible) return pack(c.style,'manual',c.reason);
    return pack('original','fallback',(c?.reason??'未识别的画法。')+'已保留原图。');
  }
  return pack(prefer.style,'auto',prefer.reason);
}
