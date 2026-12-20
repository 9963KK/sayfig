/** Limited to one named event with an explicit correction of its date/time.
 * Order in a list, by itself, cannot establish supersession. */
export type Revision={event:string;when:string;released?:string;replaces?:string};
const weekday=String.raw`(?:(?:本|这|下下?|上上?)?(?:周|星期|礼拜)[一二三四五六日天])`;
const hour=String.raw`(?:[01]?\d|2[0-3])[:：][0-5]\d`;
const date=String.raw`(?:(?:\d{4}年)?(?:0?[1-9]|1[0-2])月(?:0?[1-9]|[12]\d|3[01])[日号])`;
const moment=`(?:(?:${weekday}|${date})(?: *${hour})?|${hour})`;
const event=String.raw`([\p{L}\p{N}·《》]{1,20}?)`;
const first=/^(?:原公告|旧公告|原通知|旧通知|原计划|原安排|最初通知|最初安排|首次公告|原定时间|第一版|初版)(?:中)?(?:说|称|写着|写明|显示|写的是|注明|是)?\s*[：:]?\s*/u;
const earlier=new RegExp(`^${event}(?:的日期|的时间|时间|日期|日)?(?:为|是|定于|原定于|在|安排在|定在|时间为|[:：])? *(${moment})$`,'u');
const earlierReversed=new RegExp(`^(?:定于|原定于|在)?(${moment}) *${event}$`,'u');
const revision=new RegExp(`^(?:(${moment})(?:发布|公布|发出|发|刊登|贴出)(?:的|了)?)?(?:更正(?:公告|通知|说明|启事)?|改期通知|修订(?:公告|通知|版)|最新(?:公告|通知)|更新(?:公告|通知)|调整通知|勘误|变更通知)(?:中)?(?:写明|说明|写着|显示|明确)? *[：:]? *(?:将|把)?${event}(?:的日期|的时间|时间|日期|日)? *(?:(?:从|由) *(${moment}) *)?(?:更正为|调整为|调整到|改在|改为|改到|变更为|推迟到|提前至|延至|改至|改期至|改期到) *(${moment})$`,'u');
function validEvent(label:string){
  return !/是否|尚未|如果|可能|拟|原定|尚待|未|不|旧|通知|公告|更正|预计|或|建议|待定|计划将|已经|取消|准确|听说|旧版|提议|以前|[年月]\d|(?:周|星期)[一二三四五六日]/u.test(label);
}
function dateOk(when:string){
  const parts=/(?:(\d{4})年)?(\d{1,2})月(\d{1,2})[日号]/.exec(when);
  if(!parts)return true;
  const year=Number(parts[1]??2000),month=Number(parts[2]);
  return year>=1&&Number(parts[3])<=new Date(Date.UTC(year,month,0)).getUTCDate();
}
const precision=(s:string)=>s.includes('月')?'date':/(周|星期|礼拜)/.test(s)?'weekday':'time';
export function revisionChain(lines:string[]):Revision[]|undefined{
  const out:Revision[]=[];
  for(const line of lines){
    const s=line.trim().replace(/[。；;]$/u,'').trim();
    if(s.length>100)return;
    if(!out.length){
      if(!first.test(s))return;
      const raw=s.replace(first,'');
      const a=earlier.exec(raw),b=earlierReversed.exec(raw);
      const event=a?.[1]??b?.[2],when=a?.[2]??b?.[1];
      if(!event||!validEvent(event)||!when||!dateOk(when))return;
      out.push({event,when});
    }else{
      const m=revision.exec(s);
      if(!m)return;
      const [,released,event,old,when]=m,previous=out.at(-1)!;
      if(!dateOk(when)||released&&!dateOk(released)||event!==previous.event||old&&old!==previous.when||
        out.length>=2&&!old||previous.when===when||precision(previous.when)!==precision(when))return;
      out.push({event,when,replaces:previous.when,...(released?{released}:{})});
    }
  }
  return out.length?out:undefined;
}
