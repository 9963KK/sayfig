// Examples travel through the same prompt and local planner as a user's own text.
export const meeting={
  name:'会议室排期',
  text:'需求评审 09:00–10:00 在松厅。\n接口联调 09:20–10:20 在竹厅。\n版本复盘 09:45–10:30 在松厅。',
  task:'哪两场同时使用同一间会议室？',example:'把版本复盘改到10:00–10:45'
};
export const materials={
  groups:{
    name:'三端功能',
    text:'网页端：搜索、同步、导出、批注、外链预览\n桌面端：搜索、同步、导出、离线阅读、快捷键\n手机端：搜索、同步、批注、离线阅读、拍照识别',
    task:'哪些功能恰好出现在两端？',example:'把「导出」加入手机端',
    hint:'每行写一份完整清单，如「网页端：搜索、同步、导出」。写 3 到 6 行，每行 1 到 12 项。列名要不同，组内不能重名。点名称可核对每份原文。'
  },
  sources:{
    name:'开幕日期',
    text:'官网：开幕日期为周五。\n海报：开幕日期为周六。\n邀请函：开幕日期为周五。',
    task:'各来源的开幕日期一致吗？',example:'补充「海报更正：开幕日期从周六改为周五。」',
    hint:'每行写一处来源，同一个事项使用同一个名称，如「官网：开幕日期为周五。」更正只替换同一来源明确指出的原写法。'
  },
  rates:{
    name:'渠道表现',
    text:'渠道甲：1000 人访问，60 人下单。\n渠道乙：200 人访问，20 人下单。',
    task:'哪个渠道表现更好？',example:'把渠道乙的访问人数改为 400 人',
    hint:'每组写一行，例如「渠道甲：1000 人访问，60 人下单。」也可以比较报名与到场。请用同一时期、同一口径的人数，后一项是前一项中的一部分。'
  },
  lists:{
    name:'新旧版功能',
    text:'旧版：搜索、批注、导出、分享、书签。\n新版：搜索、分享、同步、协作、书签。',
    task:'对比两份清单，看看两版有哪些不同？',example:'把「导出」加入新版',
    hint:'写两行，每行用冒号分开清单名和内容，用顿号分开 1 到 12 个不重复的名称。只按原名核对。'
  },
  revisions:{
    name:'开幕日改期',
    text:'旧公告写着周五开幕。\n周三发布的更正公告把开幕日改为周六。',
    task:'现在该按哪一天安排？依据是哪一句？',example:'把第二条改成「更正公告把开幕日改为周日。」',hint:'先写原公告，再写同一件事的明确更正。若有多次更正，写明上一个日期和新日期。'
  },
  directions:{
    name:'广场与书店',
    text:'书店在广场东侧。\n戏院在书店北侧。\n河岸在广场西侧。',
    task:'按方位标出这些地方，不推断距离。',example:'以书店为参照，看周围的方位。',hint:'一行写一对地点和方位，例如「教室在食堂北侧」。只画方向。'
  },
  options:{
    name:'放映会选址',
    text:'甲馆：环境安静，但没有投影。\n乙馆：有投影和白板，临街。\n丙馆：有白板，投影待确认。',
    requirements:['投影'],task:'放映会必须有投影，哪些场地可以直接确定？',example:'把条件改为投影和白板',hint:'每行写一个选项，用冒号隔开名称和说明。必须具备的条件用顿号隔开。'
  },
  schedule:{
    name:'书展日程',
    text:'旧书市集 14:00–16:00 在草坪，雨天移到长廊。\n版画课 15:30–16:30 在长廊，雨天照常。\n诗歌朗读 17:00–18:00 在草坪，雨天取消。',
    task:'哪些活动的时间重叠？',example:'把版画课改到16:00–17:00',hint:'同一天，每行写活动名和起止时间。地点和雨天安排可省略。'
  },
  passage:{
    name:'窗前的灯',
    text:'她出门时，灯还亮着。雨停了。回头看，窗里只剩一小格灯光。',
    task:'「灯」在哪几句出现？',example:'把第二句改成「灯下的雨还没停。」',hint:'粘贴两句以上的短文。按句号、问号、叹号或换行分句。'
  },
  voices:{
    name:'阅览室夜读',
    text:'居民：希望延长阅览室开放时间。\n值班员：担心夜间人手不足。\n馆长：只有志愿者到岗，才同意试行。',
    task:'谁附带了条件？',example:'把第二条改为「如果有人替班，我可以值守。」',hint:'每行写一个发言人，用冒号隔开发言人与原话。'
  }
};
// Preserve previously shared examples. New visits to text analysis open
// a copy check, with the source visible before any visual interpretation.
export const checks={
  groups:{name:'版本包含关系',text:'基础版：检索、导出\n编辑版：检索、导出、批注、版本对比\n团队版：检索、导出、批注、版本对比、共享空间、审阅\n审阅版：共享空间、审阅',
    lens:'containment',example:'把「批注」加入审阅版'},
  passage:{name:'入场通知',text:'入场前请登记。请出示预约码。团体访客由领队统一登记。',example:'「登记」在哪几句出现？'},
  options:{name:'设备核对',text:'甲馆：没有投影，白板待确认。\n乙馆：有白板和投影。\n丙馆：有投影，没有白板。',requirements:['投影','白板'],example:'哪些场馆有待确认项？'},
  schedule:{name:'一分钟的冲突',text:'早读 08:00–09:00 在大厅，雨天移到小厅。\n签售 08:59–10:00 在小厅，雨天照常。\n观影 19:00–21:00 在小厅，雨天取消。',example:'原计划中哪些活动共用场地？'}
};
export const samplesBySubject={
  groups:{name:'四组分工',text:'策展组：阿宁、小乔、陆一、方野\n设计组：阿宁、陆一、唐可、林月\n编辑组：阿宁、小乔、唐可、陆一\n摄影组：阿宁、方野、陈舟',example:'「陆一」在哪些组出现？'},
  sources:{name:'集合地点',text:'报名页：集合地点为北门。\n会务邮件：集合地点为南门。\n报名页更正：集合地点从北门改为东门。',
    example:'补充「会务邮件更正：集合地点从南门改为东门。」'},
  rates:{name:'活动到场率',text:'上午场：150 人报名，90 人到场。\n下午场：80 人报名，64 人到场。\n晚场：120 人报名，84 人到场。',example:'把下午场的报名人数改为 100 人'},
  lists:{name:'两天值班表',text:'周六：林青、阿杰、小夏、池羽。\n周日：小夏、乔安、林青、方元。',example:'谁只在周六的名单里？'},
  revisions:{name:'两次改期',text:'原公告：讲座定于6月9日。\n更正公告：讲座从6月9日改到6月11日。\n调整通知：讲座时间由6月11日改为6月19日。',example:'逐条核对更正记录。'},
  directions:{name:'校园方向',text:'食堂在操场东北侧。\n书屋在食堂西南侧。\n图书馆在书屋北边。\n操场的西侧是花园。',example:'以食堂为中心，看方位。'},
  options:{name:'展台报名',text:'东厅：有电源和展架。\n南厅：有电源，没有展架。\n西厅：有展架，供电情况未知。\n北厅：有电源，展架有限。',requirements:['电源','展架'],example:'把条件改为展架'},
  schedule:{name:'剧场排练',text:'合唱 9:00–10:30 在小剧场，雨天照常。\n独奏 10:00–11:00 在天台，雨天转入小剧场。\n舞蹈 10:15–11:15 在排练厅。\n布景 11:15–12:00 在天台，雨天待定。',example:'把合唱改到9:00–10:00'},
  passage:{name:'风走过小镇',text:'风穿过巷子。门开了。一声车铃散在桥头。又起风了，风吹得满树叶子翻白。',example:'把第二句改为「门被风吹开了。」'},
  voices:{name:'公园提议',text:'居民：希望保留林下小路。\n园丁：如果不破坏树根，可以试铺木屑。\n志愿者：我们愿意维护小路。\n居民：担心施工会影响出行。',example:'把第三条改为「只要工具齐全，我们就参加。」'}
};
const readingTasks={
  difference:'两份清单有哪些不同？',intersection:'两份清单的交集是什么？',
  firstOnly:'哪些只在第一份清单里？',secondOnly:'哪些只在第二份清单里？',
  current:'更正后按哪天安排？',history:'请逐条核对更正记录。',bearings:'按方位展示每一对地点。',around:'换个参照点看方位。',eligible:'哪些选项满足全部条件？',absent:'哪些选项明确有缺项？',gaps:'哪些条件还需要确认？',
  originalVenue:'原计划中哪些活动共用场地？',overlap:'哪些活动的时间重叠？',wetOverlap:'下雨后哪些活动时间重叠？',rain:'如果下雨，哪些活动要改？',venue:'哪些活动同时共用场地？',
  rhythm:'这段话的节奏有什么变化？',voices:'各方分别说了什么？',conditions:'谁附带了条件？'
};
export const materialPrompt=(subject)=>materials[subject].text+'\n'+materials[subject].task;

const subjectLabels={groups:'多组清单',sources:'这组来源',rates:'这组人数记录',lists:'这两份清单',revisions:'这组公告',directions:'这组方位',options:'这些选项',schedule:'这份日程',passage:'这段短文',voices:'这组发言'};

// Make the proposed message readable before it is sent. Only the user's copy
// of the draft contains edited content. Public links describe preset views.
export function readingPrompt(p,forms){
  const query=p.lens==='source'?'请核对'+subjectLabels[p.subject]+'原文。':
    p.rates||p.sources||p.groups?p.goal.question:
    p.lens==='rhythm'&&p.emphasis?(p.emphasis==='longest'?'哪一句最长？':'哪一句最短？'):
    p.lens==='around'?'以'+p.directions.anchor+'为参照，标出方位。':
    p.lens==='echo'?'「'+p.motif+'」在哪几句出现？':
    p.change?p.goal.question:p.lens==='venue'&&p.rain?'下雨后，哪些活动同时共用场地？':readingTasks[p.lens];
  const form=p.forms.length>1?'用'+forms[p.form]+'，':'';
  const details=(p.requirements?'必须有'+p.requirements.join('、')+'，':'')+
    (p.motif&&p.lens!=='echo'?'保留原词「'+p.motif+'」，':'');
  return p.lines.join('\n')+'\n'+form+details+query;
}

// Encode positions in a built-in example, never user-supplied names.
function groupPin({query,lists,items}){
  const ids=names=>names.map(s=>1+lists.findIndex(l=>l.name===s)).join('');
  if(query.degree&&query.degree!==2)return '-d'+query.degree;
  if(query.member)return '-m'+items.findIndex(t=>t.name===query.member);
  if(query.include)return '-i'+ids(query.include)+(query.exclude?'x'+ids(query.exclude):'');
  return '';
}
export function readingScene(p,alternate){
  const index=p.lens==='around'?p.directions.names.indexOf(p.directions.anchor):0;
  return (alternate?'alt-':'')+p.lens.toLowerCase()+'-'+p.form+(p.groups?groupPin(p.groups):
    p.rank==='lowest'&&p.lens!=='source'?'-lowest':p.change?'-'+p.change:index>0?'-p'+index:p.lens==='rhythm'&&p.emphasis?'-'+p.emphasis:'');
}
export function readingRoute(scene,p){
  const [name,form,pin,...extra]=scene.replace(/^alt-/,'').replace(/-(?:pair|forms)$/,'').split('-');
  const choices=p.groups?[...p.lenses,'together','onlyIn','except','pairDifference','member','subsetOf','supersetOf']:p.lenses;
  const lens=choices.find(l=>l.toLowerCase()===name);
  if(!lens||!form)return;
  if(p.groups){
    const {lists,items}=p.groups;
    if(extra.length||!(lens==='source'?form==='transcript':['weave','seals'].includes(form)||form==='nest'&&p.groups.regions))return;
    if(lens==='exactly'||lens==='atLeast'){
      const degree=pin===undefined?2:/^d[1-6]$/.test(pin)?Number(pin[1]):0;
      return degree&&degree<=lists.length?{lens,form,degree}:undefined;
    }
    if(lens==='member'){
      const member=/^m\d{1,2}$/.test(pin)&&items[Number(pin.slice(1))]?.name;
      return member?{lens,form,member}:undefined;
    }
    if(['together','onlyIn','except','pairDifference','subsetOf','supersetOf'].includes(lens)){
      const codes=/^i([1-6]{1,6})(?:x([1-6]{1,6}))?$/.exec(pin);
      if(!codes||!!codes[2]!== (lens==='except'))return;
      const names=s=>Array.from(s,d=>lists[Number(d)-1]?.name);
      const include=names(codes[1]),exclude=names(codes[2]??''),all=include.concat(exclude);
      if(all.some(n=>!n)||new Set(all).size!==all.length||lens==='pairDifference'&&include.length!==2)return;
      if((lens==='subsetOf'||lens==='supersetOf')&&include.length!==1)return;
      return {lens,form,include,...(exclude.length?{exclude}:{})};
    }
    return pin===undefined?{lens,form}:undefined;
  }
  const anchor=lens==='around'&&/^p\d+$/.test(pin)?p.directions.names[Number(pin.slice(1))]:undefined;
  const emphasis=lens==='rhythm'&&['longest','shortest'].includes(pin)?pin:undefined;
  const change=lens==='rain'&&['move','stay','cancel','unknown'].includes(pin)?pin:undefined;
  const rank=p.rates&&pin==='lowest'?'lowest':undefined;
  return {lens,form,...(rank?{rank}:{}),...(change?{change}:{}),...(anchor?{anchor}:{}),...(emphasis?{emphasis}:{})};
}

export const creativePrompts={
  'read-passage':{label:'让 AI 写一段',text:'为展厅闭馆检查写一段四句短文。让「灯」只出现在第一句和最后一句，用分镜标出它出现的位置。'},
  'read-schedule':{label:'让 AI 拟日程',text:'拟一份产品发布会的半天日程，安排三场会议，第一场和第二场要有一段时间重叠。写明起止时间和会议室，画出哪些时段重叠。'}
};
