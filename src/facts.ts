import type { Measure } from './metrics.js';

/** Explicit evidence only. A malformed record invalidates the group, never just one row. */
export type Observation = { label: string; value: number; unit?: string; target?: number };
export type Facts = {
  items: Observation[];
  unit?: string;
  /** Useful when the host knows the relationship but the labels are opaque. */
  relation?: 'ordered' | 'categories' | 'parts' | 'metrics';
  /** What the numbers already represent, independent of the requested comparison. */
  measure?: Measure;
};

const months = '一 二 三 四 五 六 七 八 九 十 十一 十二'.split(' ');
const days = '一二三四五六日';
const number = /^([+\-−]?(?:\d{1,15})(?:\.\d{1,8})?)\s*([^\s\d.,，、:：/]+)?$/u;
const units = /^(?:[万亿千]?(?:元|人|个|件|次|页|本|台|份|单|家|辆|箱|张|杯|名|册|步|天|小时|分钟|秒|公里|千米|米|吨|公斤|千克|克|美元)|%|°[CF]|℃|℉|毫米|摄氏度|分|点|k?m|kg|ms|GB|MB|AQI|pages?|visits?|users?|units?|USD|CNY)$/i;

export function isKnownUnit(value:string) {
  return units.test(value);
}

export function period(label:string): [string,number] | undefined {
  const ym = label.match(/^(\d{4})(?:-(\d{2})|年(\d{1,2})月)$/);
  if (ym) {
    const month = Number(ym[2] ?? ym[3]);
    if (month >= 1 && month <= 12) return ['year-month',Number(ym[1])*12+month-1];
  }
  const yq = label.match(/^(\d{4})(?:年?\s*|-)Q([1-4])$/i);
  if (yq) return ['year-quarter',Number(yq[1])*4+Number(yq[2])-1];
  const m = label.match(/^(\d{1,2}|[一二三四五六七八九十]{1,2})月$/);
  if (m) {
    const n = Number(m[1]) || months.indexOf(m[1]) + 1;
    if (n >= 1 && n <= 12) return ['month',n];
  }
  if (/^(周|星期)[一二三四五六日天]$/.test(label)) return ['week',days.indexOf(label.slice(-1).replace('天','日'))+1];
  if (/^\d{4}年?$/.test(label)) return ['year',parseInt(label)];
  if (/^[Qq][1-4]$/.test(label)) return ['quarter',Number(label[1])];
  if (/^(?:0?[1-9]|[12]\d|3[01])日$/.test(label)) return ['day',parseInt(label)];
  if (/^\d{4}-\d{2}-\d{2}$/.test(label)) {
    const date = new Date(label);
    if (Number.isFinite(+date) && date.toISOString().startsWith(label)) return ['date',+date/86400000];
  }
}

function row(label:string, raw:string, common?:string):Observation | undefined {
  label = label.trim();
  const match = raw.trim().match(number);
  if (!match || !label || label.length > 40 || (!period(label) && /[?？!！。，,:：=≈<>~～|/{}\d]/.test(label))) return;
  // Relative changes in a conclusion refer to the series, not additional observations.
  if (/^(?:相比|相较|比|较).{1,18}(?:多|少|高|低|增|降|涨|减)|(?:增加了|增长了|减少了|下降了|多卖了|少卖了)$/.test(label)) return;
  if (/^(?:一共|共有|约|共|总共|合共|预计|大约|约为|截至|超过|不到)|(?:大约|约为?|超过|不到|至少|至多|将近|近|约有)$/.test(label)) return;
  const value = Number(match[1].replace('−','-'));
  const unit = match[2]?.replace('％','%') ?? common;
  if (!Number.isFinite(value) || (unit && (!units.test(unit) || (common && unit !== common)))) return;
  return {label,value,...(unit ? {unit} : {})};
}

function table(lines:string[], sep:string):Facts | null {
  const cells = lines.map(line => (sep === '|' ? line.replace(/^\||\|$/g,'') : line).split(sep).map(x=>x.trim()));
  if (cells.some(r=>r.length!==2)) return null;
  let unit:string|undefined;
  const head = cells[0][1];
  if (sep === '|' || (!number.test(head) && /^(?:名称|标签|月份?|渠道|日期|时间|项目|分类|类别|城市|星期|品类|产品|地区|name|day|month|date|label|category|channel|year)$/i.test(cells[0][0]))) {
    const suffix = head.match(/[（(](.+)[）)]$/)?.[1];
    if (suffix && !units.test(suffix)) return null;
    unit = suffix || (units.test(head) ? head : undefined);
    cells.shift();
    if (sep==='|' && !cells.shift()?.every(x=>/^:?-{2,}:?$/.test(x))) return null;
  }
  const items = cells.map(([label,raw])=>row(label,raw,unit));
  if (items.length<2 || items.some(x=>!x)) return null;
  const measure = /增长率|增速|增长百分比|growth rate/i.test(head) ? 'growthRate' :
    /增量|变化量|差值|delta/i.test(head) ? 'delta' :
    /转化率|留存率|点击率|conversion rate/i.test(head) ? 'rate' : undefined;
  return {items:items as Observation[],...(measure?{measure}:{})};
}

// Explicit month endpoints, a distribution marker and exactly one value per month.
function monthly(sentence:string):Facts | null | undefined {
  const m = sentence.match(/(?:^|[^\d一二三四五六七八九十])([\d一二三四五六七八九十]{1,2})月?\s*(?:到|至|–|-)\s*([\d一二三四五六七八九十]{1,2})月\s*分别(?:卖出|售出|为|是|有|读了|读|销售|支出)?\s*[:：]?\s*([+\-−\d.、，, ]+?)\s*([^\s\d，、,]{1,5})?$/);
  if (!m) return;
  const start = period(m[1]+'月')?.[1], end = period(m[2]+'月')?.[1];
  const values = m[3].split(/[、，,]/);
  if (!start || !end || values.length!==end-start+1) return null;
  const unit = m[4]?.replace(/^([个件台本份杯张箱])\p{Script=Han}{1,4}$/u,'$1');
  const items = values.map((value,i)=>row((start+i)+'月',value,unit));
  return items.every(x=>x) ? {items:items as Observation[]} : null;
}

// A named weekday range fixes both the labels and cardinality. Do not
// extrapolate extra days or interpret a total as a distribution.
function weekly(sentence:string):Facts|null|undefined {
  const m=sentence.match(/(?:周|星期)([一二三四五六日天])\s*(?:到|至|–|-)\s*(?:周|星期)([一二三四五六日天])\s*(?:每天|每日|分别)(?:分别)?(?:卖出|售出|为|是|有|读了|读|销售|支出)?\s*[:：]?\s*([+\-−\d.、，, ]+?)\s*([^\s\d，、,]{1,5})?$/);
  if(!m)return;
  const first=days.indexOf(m[1].replace('天','日')),last=days.indexOf(m[2].replace('天','日'));
  const values=m[3].split(/[、，,]/);
  if(last<=first||values.length!==last-first+1)return null;
  const unit=m[4]?.replace(/^([个件台本份杯张箱])\p{Script=Han}{1,4}$/u,'$1');
  const items=values.map((v,i)=>row('周'+days[first+i],v,unit));
  return items.every(x=>x)?{items:items as Observation[],relation:'ordered'}:null;
}

function pair(raw:string) {
  const m = raw.trim().replace(/^[-•*]\s+/,'').match(/^(.{1,40}?)(?:\s*[:：=]\s*|\s+|(?<=[\p{Script=Han}]))([+\-−]?\d.*)$/u);
  return m && row(m[1],m[2]);
}

/** undefined = no series. null = potential series, but not safe to interpret. */
export function readFacts(text:string): Facts | null | undefined {
  if (!text.trim()) return;
  if (text.length>12000 || text.includes('\x60\x60\x60')) return null;
  const lines = text.replaceAll('**','').replace(/(\d) +([年月日])/g,'$1$2').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if (/(?:^|[,，、:：=\t| ]+)(?:n\/a|null|nan|缺失|待定|未知|暂无|未提供|无数据|--)(?:$|[，,、\s|。])/im.test(text)) return null;
  for (const sep of ['|','\t',',']) {
    const rows = lines.filter(l=>l.includes(sep));
    if (rows.length<2 || (sep===',' && rows.every(l=>l.split(',').length>2))) continue;
    const start = lines.indexOf(rows[0]);
    if (rows.some((r,i)=>lines[start+i]!==r)) return null;
    return table(rows,sep);
  }
  const groups:Facts[] = [];
  const vertical:Observation[] = [];
  let lastRow = -1;
  let index = -1;
  for (const line of lines) {
    for (const sentence of line.split(/[。！？!?；;]/).map(s=>s.trim()).filter(Boolean)) {
      index++;
      const dates=weekly(sentence);
      const range = dates===undefined?monthly(sentence):dates;
      if (range === null) return null;
      if (range) { groups.push(range); continue; }
      const parts = sentence.split(/[，、,]/);
      if (parts.length>1 && /^(?:哪|谁|请问|能否|帮我|请画|画出|比较一下|看看)/.test(parts.at(-1)!.trim()) && !/\d/.test(parts.at(-1)!)) parts.pop();
      if (!/\d/.test(sentence) && !vertical.length) continue;
      // Allow a non-numeric introduction before a full list.
      if (parts.length>1 && !/\d/.test(parts[0]) && /[请看比图示析]/.test(parts[0])) parts.shift();
      if (parts.length>1) parts[0] = parts[0]
        .replace(/^[^:：\d]{1,48}[:：]\s*(?=(?:\p{L}|\d{1,4}[年月日]))/u,'')
        .replace(/^(?:请)?(?:比较|对比|画出|分析)\s+/,'');
      const items = parts.map(pair);
      if (!items.some(Boolean)) {
        // A final blank or malformed row is just as important as a blank in the middle.
        const [key] = sentence.split(/[:：=\s]/);
        if ((period(key) && (key===sentence || vertical.length || /[:：=]/.test(sentence))) ||
            (vertical.length && /[:：=]/.test(sentence))) return null;
        continue;
      }
      if (items.some(x=>!x)) return null;
      if (items.length===1) {
        if (lastRow>=0 && lastRow!==index-1) return null;
        lastRow=index;
        vertical.push(items[0]!);
      }
      else groups.push({items:items as Observation[]});
    }
  }
  if (vertical.length && groups.length) return null;
  if (vertical.length>=2) groups.push({items:vertical});
  if (groups.length>1) return null;
  return groups[0];
}
