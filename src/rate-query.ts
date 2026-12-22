import {rateLabels,type RateFacts,type RateLens,type RateRank} from './rates.js';
import type {ReadingGap} from './reading-goal.js';

export type RateTask={lens:RateLens|'source';rank?:RateRank};
const need=(reason:string):ReadingGap=>({subject:'rates',action:'clarify',reason});
// Limit the comparison to explicit labels. Do not infer a date, timezone
// or reporting window from the clock or a number in a store name.
const periods=/\d{4}年(?:\d{1,2}月(?:\d{1,2}日)?)?|\d{1,2}月(?:\d{1,2}日)?|[这上本下]个?月|[这上本下]周|[去今明]年|[昨今明][天日]|上季度|本季度|[Qq][1-4](?!\d)/u;
function datedName(name:string){
  const s=name.replace(/\s+/gu,'');
  const stamp=periods.exec(s)?.[0];
  if(!stamp)return {name:s,stamp:''};
  return {name:s.replace(stamp,''),stamp:stamp.toUpperCase().replace('个','').replace(/^这/u,'本')
    .replace(/^([昨今明])日$/u,'$1天').replace(/(^|年|月)0(?=\d)/gu,'$1')};
}
export function rateScope(facts:RateFacts){
  const total=facts.rows.find(row=>/^(?:合计|总计|小计|汇总|全部|总体|所有)(?:渠道|场次|组)?$/u.test(row.name));
  if(total)return '「'+total.name+'」可能是汇总记录，请先把合计与各组分开。';
  // Distinct dates can be the subject of a comparison (e.g. two months),
  // and different sessions can legitimately take place on different days.
  if(facts.kind!=='orders')return;
  const names=facts.rows.map(row=>datedName(row.name));
  if(new Set(names.map(r=>r.stamp)).size<=1||new Set(names.map(r=>r.name)).size<=1)return;
  const missing=names.findIndex(r=>!r.stamp);
  return missing>=0?'请补充「'+facts.rows[missing].name+'」的统计时间，确认各渠道是否属于同一时期。':
    '这几组渠道的统计时期不同。请补充同一时期的访问人数和下单人数，再比较渠道。';
}
const words=/^(?:请问|请|帮我|让我|我想|想|试试|单独|分别|一起|只|仅|就|再|改为|改成|改看|换成|切换到|换|看看|看下|看|查看|核对|选中|比较|对比|对照|画出|画图|画|绘制|作图|可视化|展示|显示|标出|列出|一下子|一下|用|从|按|以|基于|根据|对开标尺|点线谱|这组|各组|这|各|两者|双方|两边|两项|两个角度|角度|这批|本组|一组|组|个|一场|场次|场|渠道|边|家|一|记录|数据|指标|分别是|各自|和|与|以及|还有|同时|并|也|还是|的|是|有|为|了|呢|吗|都|谁|哪些|哪|带来|来自|表现|效果|略|更|最|较|好|高|低|少|多|大|小|值|各有|多少|[、，,。！？?!；;「」“”])/u;

// Unconsumed words (e.g. a new topic, subgroup, qualifier or computation)
// stay with the caller. A keyword alone must not turn an explanation into a ranking.
function withinScope(rest:string){
  while(rest){
    const part=words.exec(rest);
    if(!part)return false;
    rest=rest.slice(part[0].length);
  }
  return true;
}
function requestedPart(s:string){
  return s.trim().replace(/\s+/gu,'').split(/[，,。；;？?]/u).map(part=>{
    // Negation excludes a named metric from the request, never a source row.
    const prefix=/^(?:请|这次)?(?:暂时|暂|先)?(?:不看|不要看|忽略|不问|不比较|不考虑|不管|别管|不用看|无需关注)(?:访问人数|报名人数|下单人数|到场人数|转化率|下单率|到场率)/u;
    const suffix=/(?:先不看|暂不考虑|先忽略|不用看|不考虑|别比较)$/u;
    return suffix.test(part)?'':part.replace(prefix,'');
  }).filter(Boolean).join('，');
}

export function rateIntent(query:string,facts:RateFacts,live=false):RateTask|ReadingGap|undefined{
  if(!query||query.length>240)return;
  const {kind,rows}=facts;
  const labels=rateLabels(kind);
  let q=requestedPart(query);
  if(!q)return;
  if(/为什么|为何|原因|解释|预测|预计|影响|显著性|显著吗|可靠|置信|能否证明|代表什么|怎么|如何|定义/.test(q))
    return {subject:'rates',action:'text',reason:'这些记录只能核对人数和比例，不能直接解释原因或判断未来表现。'};
  if(/利润|预算|费用|成本|投放|收益|收入|金额|客单价|成交额|回报|ROI|投产比|划算|赚钱|值得|选哪/i.test(q))
    return need('现有记录只有人数。请补充对应的费用、收入或选择标准。');
  if(/订单|单数|单量|人次|次数|付款|复购|支付|退单|留存|加购|注册|点击|购买率|销售|成交量/.test(q))
    return need('这里记录的是人数。请补充你要比较的指标，不能用人数代替订单或次数。');
  if(kind==='orders'?/报名|到场|出席/.test(q):/访问|下单|转化|访客/.test(q))
    return need('你问的指标和记录中的两项人数不一致，请核对统计口径。');
  if(/^(?:请)?(?:查看|核对|展示|看|读)?(?:这组人数记录|这组|这些)?(?:原文|原始记录)$/u.test(q))return {lens:'source'};
  const conflict=rateScope(facts);
  if(conflict)return need(conflict);
  const quantities=['','一','二','三','四','五','六','七','八','九','十','十一','十二'];
  const scope=/(?:这|那|比较|对比)?(两|十二|十一|[二三四五六七八九十]|\d+)(?:个渠道|组|场)/u;
  const named=scope.exec(q);
  if(named){
    const n=named[1]==='两'?2:Number(named[1])||quantities.indexOf(named[1]);
    if(!live&&n!==rows.length)return need('原文有 '+rows.length+' 组记录，请确认要比较哪些组。');
    q=q.replace(scope,'');
  }
  if(/排除|去掉|除外|删掉|忽略|不算|不含|只比(?!较)|不[高低少多]|低于|超过|不足|至少|相差|差了|区别|一样|是否|上升|下降|变化|相加|求和|相同|不同|还差|提高|提升|达到|低过|[\d%％]/u.test(q))return;
  const names=rows.map(row=>row.name);
  if(names.every(n=>q.includes(n)))for(const name of names.sort((a,b)=>b.length-a.length))q=q.replaceAll(name,'');

  // Resolve a formula before looking for the names of its two operands.
  // “下单人数占访问人数的比例” asks for one rate, never two count leaders.
  q=kind==='orders'?q.replace(/(?:访问到下单的|下单)?转化(?:率|效率)|下单率|下单比例|下单(?:人数)?(?:占|÷|\/|除以)访问(?:人数)?(?:的比例)?/gu,'比率'):
    q.replace(/到场率|到场比例|到场(?:人数)?(?:占|÷|\/|除以)报名(?:人数)?(?:的比例)?/gu,'比率');
  const rate=q.includes('比率');
  const base=kind==='orders'?/访问(?:的)?人数|访客人数|访客数|访问的人|访问(?=[最更多较少])/gu:
    /报名(?:的)?人数|报名的人|报名(?=[最更多较少])/gu;
  const count=kind==='orders'?/下单(?:的)?(?:人数|用户|人)|人下单|下单(?=[最更多较少])/gu:
    /到场(?:的)?(?:人数|人)|人到场|到场(?=[最更多较少])/gu;
  const afterBase=q.replace(base,'');
  const afterCount=afterBase.replace(count,'');
  const asksBase=afterBase!==q;
  const asksCount=afterCount!==afterBase||rate&&/人数(?:与|和|、)比率|比率(?:与|和|、)人数/u.test(q);
  const other=afterCount.replace(/人数(?:与|和|、)比率|比率(?:与|和|、)人数|比率/gu,'').replace(/多少/gu,'');
  if(!withinScope(other))return;
  const low=/低|少|小/u.test(other),high=/高|多|大/u.test(other);
  if(low&&high)return need('请先比较最高值或最低值，再切换方向。');
  const rank=low?'lowest':high?'highest':undefined;
  if(asksBase&&(asksCount||rate))
    return need('可单独比较'+labels.base+'，或同时比较'+labels.count+'和'+labels.rate+'。');
  if(asksBase)return {lens:'base',rank};
  if(asksCount&&rate)return {lens:'countRate',rank};
  if(rate)return {lens:'rate',rank};
  if(asksCount)return {lens:'count',rank};
  if(/两项对照|同时看两项|表现(?:更|最|比较)?好|哪个渠道更?好|(?:比较|对比).*渠道(?:效果|表现)/.test(q))
    return {lens:'countRate'};
}
