import type {ReadingGoal} from './reading-goal.js';
import {rateLabels} from './rates.js';
import type { ReadingForm, ReadingPlan, ReadingView } from './reading.js';

export type ReadingRecommendation={form:ReadingForm; reason:string};

/** The question constrains geometry first. Density, number of comparisons,
 * repeated speakers and length then break ties. Thresholds are heuristics,
 * not statistical claims. Never override an eligible explicit preference. */
export function suggestReading(goal:ReadingGoal,facts:Partial<ReadingPlan>,lines:string[],forms:ReadingForm[]):ReadingRecommendation {
  const suggest=(form:ReadingForm,reason:string):ReadingRecommendation=>({form,reason});
  const {lens}=goal;
  const n=lines.length;
  switch(lens){
    case 'agreement':case 'outlier':case 'withdrawn':{
      const {rows,links}=facts.sources!;
      if(lens==='withdrawn'&&links.length)
        return suggest('clippings','当前写法按栏对齐，原来的说法和后来的更正成对保留在下方。');
      if(!forms.includes('register')||lens!=='withdrawn'&&rows.some(r=>Array.from(r.value).length>6))
        return suggest('clippings','把相同写法收在一栏，较长的内容只需读一遍。');
      return lens==='agreement'?suggest('clippings','按写法归拢来源，能直接看到仍有几种说法。'):
        suggest('register','把每条来源排在同一条坐标线上，沿列核对偏离的位置或已更正的原话。');
    }
    case 'base':case 'count':case 'rate':case 'countRate':{
      const rows=facts.rates!.rows;
      const lower=facts.rank==='lowest';
      if(n>=3&&n<=5&&rows.every(r=>Array.from(r.name).length<=5&&r.base>0))
        return suggest('stems','组数不多，名称简短。各组的位置固定，沿同一排找'+(lower?'最低':'最高')+'点。');
      return suggest('spread',lens==='countRate'?'同一组占一行。两项从中线分别向外延伸，能看出两边最'+(lower?'短':'长')+'的条是否落在同一行。':
        '每组从同一条基线出发，名称、人数与标尺逐行对齐。');
    }
    case 'difference':case 'intersection':case 'firstOnly':case 'secondOnly':{
      const entries=facts.comparison!.items;
      if(entries.some(x=>Array.from(x.name).length>6)||facts.comparison!.lists.some(l=>l.name.length>6))
        return suggest('leaves','名字较长，给每个名称单独留一行，避免挤在窄栏里。');
      if(entries.length>9)return suggest('arches','按归属分三栏，便于在较多项目中直接找到目标组。');
      return lens==='intersection'?suggest('leaves','同一行两边都有叶片，一眼能核对这个名称是否列在两边。'):
        suggest('arches','把相同项放进中间的重叠区域，左右两侧可以直接对照差异。');
    }
    case 'overlap':case 'wetOverlap':case 'venue':case 'originalVenue':
      if(n>=6&&n<=9&&facts.events!.every(e=>e.name.length<=8)&&!facts.missing?.length)
        return suggest('timetable','活动多、名字短。把时段竖着排，共用一条时间刻度，比较哪几场同时进行。');
      return suggest('overprint','活动名紧贴各自的时段，斜纹在同一个位置对齐，交叠的起止点容易核对。');
    case 'rain':
      return suggest('proof','逐行对照原安排和调整结果，换场地、取消与待确认分别标出。');
    case 'rhythm':{
      const min=Math.min(...facts.counts!),max=Math.max(...facts.counts!);
      if(forms.includes('fans')&&n<=4&&max>=6&&min*2<=max)
        return suggest('fans','这几句的长短相差明显。扇面按字数张开，收得最紧的一句最短。');
      return suggest('stamps','每个字独占一枚印，既能比较句长，也能沿着印面逐字核对。');
    }
    case 'echo':
      if(forms.includes('scroll')&&n>4)
        return suggest('scroll','这段文字有好几句。把有原词的句子排在同一条长卷上，能顺着看它隔了几句再次出现。');
      return suggest('panels','一格对照一句。先找画面中的标记，再读原词在句子里的位置。');
    case 'conditions':return suggest('notation','问题关心的是话里的前提，直接标出对应的原话，保留前后文。');
    case 'voices':
      if(n>5||lines.some(l=>l.length>48))
        return suggest('notation','发言较多或单条较长，逐行排版给原话留出阅读空间。');
      return suggest('portraits','同一位发言人始终沿用同一剪影，按原顺序对照每次发言。');
    case 'eligible':case 'absent':case 'gaps':
      if(lens!=='eligible'||facts.requirements!.length>1||n>4)
        return suggest('matrix','逐项核对条件，能分清哪一项明确缺少，哪一项还要询问。');
      return suggest('doors','只核对一个条件。门的形状区分明确满足、明确缺少和仍不确定的选项。');
    case 'around':case 'bearings':
      if(lens==='bearings'&&new Set(facts.directions!.landmarks.map(l=>l.reference)).size>3)
        return suggest('signs','参照点较多。按地点分列路牌，保留每一对地点的方向关系。');
      return suggest('rose','以参照点为圆心，指针只表示方向。相同的半径避免暗示远近。');
    case 'current':case 'history':
      if(lens==='history'||n>2)
        return suggest('redline','沿着校改标记核对每一次改期，保留原文和更正依据。');
      return suggest('calendar','对照更正前后的两页日历。发布时间列在原文下，避免看成活动时间。');
    case 'source':return suggest('transcript','逐条核对原文时，保留文字顺序和标点。');
  }
}

export function readingView(p:ReadingPlan):ReadingView{
  return {lens:p.lens,form:p.form,...(p.rank?{rank:p.rank}:{}),...(p.change?{change:p.change}:{}),...(p.emphasis?{emphasis:p.emphasis}:{}),...(p.motif?{motif:p.motif}:{}),...(p.directions?{anchor:p.directions.anchor}:{})};
}

/** Stated observations, the reader's question, the visual key and the
 * recommendation are available without a DOM. Never infer the subject's
 * intent from a colour or a form. Live rows have no final explanation. */
export function explainReading(p:ReadingPlan){
  if(!p.recommendation)return;
  let material='';
  if(p.sources){
    material=new Set(p.sources.rows.map(r=>r.source)).size+' 处来源，围绕「'+p.sources.field+'」的 '+p.lines.length+' 条记录。';
  }else if(p.rates){
    const labels=rateLabels(p.rates.kind);
    material=p.lines.length+' 组记录，各自给出'+labels.base+'和'+labels.count+'。分母只取本组人数。';
  }else if(p.events){
    const n=p.events.length;
    const venues=p.events.filter(e=>e.place).length;
    const wet=p.events.filter(e=>e.rain&&e.rain!=='unknown').length;
    material=n+' 场活动都写了起止时间。'+(venues?venues+' 场给出原定地点。':'原定地点未注明。')+
      (wet?wet+' 场给出明确的雨天安排。':'');
  }else if(p.counts){
    material='原文共 '+p.lines.length+' 句。'+(p.lens==='echo'?'逐字匹配「'+p.motif+'」，保留原句顺序。':
      '按汉字、字母和数字计数，忽略空格和标点。');
  }else if(p.comparison){
    const [a,b]=p.comparison.lists;
    material='「'+a.name+'」列出 '+a.entries.length+' 项，「'+b.name+'」列出 '+b.entries.length+' 项。按名称逐字核对，未列出不代表不存在。';
  }else if(p.options){
    material=p.options.length+' 个选项。逐项找出关于「'+p.requirements!.join('、')+'」的原话，保留缺项和未说明的区别。';
  }else if(p.speeches){
    material=new Set(p.speeches.map(s=>s.speaker)).size+' 位发言人，'+p.speeches.length+' 条发言。保留限定词，不把担心当成反对票。';
  }else if(p.directions){
    material=p.directions.names.length+' 个地点，'+p.lines.length+' 条明确的方位关系。'+
      (p.lens==='around'?'以'+p.directions.anchor+'为参照，只读与它直接相连的方位。':'只按原文里的两地关系分组。');
  }else if(p.revisions){
    material='关于「'+p.revisions[0].event+'」的 '+p.lines.length+' 版安排。按明确的改期记录连接，公告发布日期单独保留。';
  }
  return {material,question:p.goal.question,evidence:p.goal.evidence,guide:p.guide,form:p.form,recommendation:{...p.recommendation}};
}
