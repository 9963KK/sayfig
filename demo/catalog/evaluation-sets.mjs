// Gold answers are authored, not obtained by running the planner under test.
// Six readings, two pairs for preference only, a check, then an unscored demo.
// Each graphic and its text reference come from the same facts.
import {readingForms} from '../../dist/reading.js';
import {structureNames} from '../../dist/structure-plan.js';
import {artNames} from '../../dist/composition.js';

const words=s=>s.split(' ');
function reading(subject,lens,lines){
  return {type:'reading',subject,lens,items:lines.map(text=>({text}))};
}
function graph(structure,names,edges){
  return {type:'diagram',structure,nodes:names.map((label,i)=>({id:'n'+i,label})),
    edges:edges.map(([from,to,label])=>({from:'n'+from,to:'n'+to,...(label?{label}:{})}))};
}

// Each trial asks for a name present on just one specified side. Rotate
// the side, position in the source, and answer slot. One distractor is
// shared, the other is exclusive to the opposite side.
const lists=[
  ['旧版 新版','批注 朗读 书签 搜索','搜索 书签 导出 同步','新版','批注 搜索 导出','导出'],
  ['东馆 西馆','油画 雕塑 陶器 摄影','陶器 油画 版画 书法','东馆','摄影 版画 陶器','摄影'],
  ['早班 晚班','小夏 林清 田野 顾明','许晴 顾明 方雨 小夏','晚班','顾明 许晴 田野','许晴'],
  ['纸本 电子版','序言 索引 后记 附录','后记 插图 序言 注释','纸本','插图 序言 索引','索引'],
  ['春季 秋季','版画 素描 速写 木刻','泥塑 木刻 水彩 版画','秋季','水彩 素描 木刻','水彩'],
  ['一组 二组','小舟 阿成 宋琳 林远','宋琳 江夏 林远 周文','一组','林远 小舟 江夏','小舟'],
  ['北店 南店','茶具 杯垫 茶叶 茶点','茶叶 书签 茶点 书包','北店','杯垫 茶点 书包','杯垫'],
  ['甲班 乙班','口琴 单簧管 钢琴 吉他','吉他 钢琴 手风琴 小提琴','乙班','钢琴 口琴 手风琴','手风琴'],
  ['甲馆 乙馆','手册 地图 海报 画册','画册 明信片 地图 月历','乙馆','手册 月历 画册','月历'],
  ['旧版 新版','搜索 批注 导出 分享 书签','搜索 分享 同步 协作 书签','新版','批注 书签 同步','同步']
].map(([titles,a,b,side,options,answer])=>{
  const names=words(titles);
  const lines=[a,b].map((entry,i)=>names[i]+'：'+words(entry).join('、')+'。');
  return {question:'选项中，哪一项只在「'+side+'」列出？',choices:words(options),answer,side,lines,
    proof:'「'+side+'」列出了'+answer+'，另一份没有列出。',block:reading('lists','difference',lines)};
});

const rooms=[
  ['北厅 南厅 西厅','打印机 扫描仪','-? +- ++','扫描仪','北厅'],
  ['金阁 银阁 玉阁','电源 网线','++ -+ ?-','电源','玉阁'],
  ['一室 二室 三室','话筒 音箱','+- ?+ --','话筒','二室'],
  ['竹厅 梅厅 兰厅','展架 射灯','++ -? ?+','展架','兰厅'],
  ['山馆 海馆 江馆','空调 讲台','?+ -+ +-','空调','山馆'],
  ['东楼 西楼 中楼','升降台 幕布','?+ +? -+','幕布','西楼'],
  ['青厅 朱厅 白厅','桌椅 茶水','+- ?+ ++','桌椅','朱厅'],
  ['春苑 夏苑 秋苑','插座 屏幕','-- ++ +?','屏幕','秋苑'],
  ['甲馆 乙馆 丙馆','耳机 翻译机','?- -? ++','翻译机','乙馆'],
  ['甲馆 乙馆 丙馆','投影 白板','-? ++ +-','白板','甲馆']
].map(([places,required,facts,term,answer])=>{
  const choices=words(places),requirements=words(required);
  const lines=words(facts).map((s,i)=>choices[i]+'：'+requirements.map((r,j)=>
    s[j]==='+'?'有'+r:s[j]==='-'?'没有'+r:r+'待确认').join('，')+'。');
  return {question:'哪一处的「'+term+'」还需要核实？',choices,answer,term,lines,
    proof:lines[choices.indexOf(answer)],block:{...reading('options','gaps',lines),requirements}};
});

// The three indices refer to the printed order, never a time sort.
const agenda=[
  ['早读 签售 观影','08:00–09:00 08:59–10:00 19:00–21:00','移 留 取消','01','小厅 08:59–09:00，仅交叠 1 分钟。'],
  ['布展 讲座 访谈','09:00–10:00 10:00–11:00 10:30–12:00','留 移 留','12','小厅 10:30–11:00。布展和讲座正好衔接。'],
  ['晨练 讲解 排练','08:30–10:30 09:00–10:30 10:30–11:30','移 异 留','无','晨练与讲解地点不同，排练在晨练结束时才开始。'],
  ['合唱 独奏 舞蹈','12:00–13:30 12:15–14:00 13:15–13:45','留 取消 移','02','合唱和舞蹈在小厅共用 13:15–13:30，独奏取消。'],
  ['导览 茶会 放映','09:00–10:00 09:30–10:30 10:30–12:00','取消 留 移','无','导览取消，茶会结束后放映才开始。'],
  ['制版 速写 评图','14:00–15:00 14:45–16:00 15:55–17:00','异 移 留','12','小厅 15:55–16:00，制版在另一处。'],
  ['摄影 手工 研讨','09:30–11:00 10:30–12:00 13:00–15:00','移 留 异','01','小厅 10:30–11:00。'],
  ['培训 演示 交流','13:00–16:00 14:00–15:30 15:30–17:00','留 异 移','02','小厅 15:30–16:00。'],
  ['晨会 参观 彩排','08:00–10:00 09:30–10:30 09:59–11:00','留 异 移','02','小厅 09:59–10:00。参观在展厅。'],
  ['市集 版画 朗读','14:00–16:00 15:30–16:30 17:00–18:00','移 留 取消','01','小厅 15:30–16:00。']
].map(([labels,slots,places,pair,proof])=>{
  const names=words(labels),venues={移:'在草坪，雨天移到小厅',留:'在小厅，雨天照常',异:'在展厅，雨天照常',取消:'在草坪，雨天取消'};
  const lines=words(places).map((place,i)=>names[i]+' '+words(slots)[i]+' '+venues[place]+'。');
  const label=key=>key==='无'?'没有这样的两场':names[key[0]]+'和'+names[key[1]];
  return {question:'下雨后，哪两场同时占用同一场地？',choices:['01','02','12','无'].map(label),answer:label(pair),
    lines,proof,block:reading('schedule','venue',lines)};
});

const flows=[
  ['投稿 初审 排版 退修 复核','通过 退回','退回','退修'],
  ['报修 分诊 电工 木工 验收','电路 桌椅','电路','电工'],
  ['收件 分区 自取 配送 签收','校内 校外','校外','配送'],
  ['申请 预审 补件 排期 确认','缺件 齐全','缺件','补件'],
  ['到店 选餐 取餐 等位 结账','外带 堂食','外带','取餐'],
  ['下单 核库 调货 配货 发货','缺货 现货','现货','配货'],
  ['登记 分配 上门 远程 回访','硬件 软件','硬件','上门'],
  ['到站 验票 补票 进站 候车','缺票 有票','有票','进站'],
  ['入库 检验 封装 返修 复验','合格 缺陷','缺陷','返修'],
  ['收货 分拣 直送 转运 签收','本地 外地','外地','转运']
].map(([stages,gates,branch,answer],i)=>{
  const names=words(stages),[a,b]=words(gates);
  const edges=[[0,1],[1,2,a],[1,3,b],[2,4],[3,4]];
  const lines=[names[0]+'后进入'+names[1]+'。',a+'时转到'+names[2]+'，'+b+'时转到'+names[3]+'。',names[2]+'和'+names[3]+'之后都进入'+names[4]+'。'];
  const choices=turn(names.slice(2),[0,1,1,1,2,1,0,1,0][i]);
  return {question:names[1]+'结果为「'+branch+'」，下一步去哪里？',answer,choices,lines,branch,proof:lines[1],
    block:graph('flow',names,edges)};
});

const groups=[
  ['编辑部 内容组 视觉组 访谈 专题 摄影 插画','摄影','插画'],
  ['展览 展品 场务 借展 保险 灯光 布景','借展','保险'],
  ['馆藏 文学 艺术 小说 诗歌 素描 油画','诗歌','小说'],
  ['研究所 一室 二室 方明 罗敏 王昕 魏晨','魏晨','王昕'],
  ['工厂 甲组 乙组 冲压 装配 抽检 包装','抽检','包装'],
  ['门店 前厅 后厨 点单 收银 烘焙 备料','收银','点单'],
  ['论坛 会务 技术 签到 接待 网络 音响','网络','音响'],
  ['驿站 日班 夜班 阿宁 小林 小方 阿盛','小林','阿宁'],
  ['项目部 一组 二组 安雪 林睿 王璇 金飞','金飞','王璇'],
  ['美术馆 影像 绘画 电影 摄影 油画 水彩','摄影','电影']
].map(([labels,member,answer],i)=>{
  const names=words(labels),[root,a,b,c,d,e,f]=names;
  const lines=[root+'下设'+a+'和'+b+'。',a+'包括'+c+'和'+d+'。',b+'包括'+e+'和'+f+'。'];
  const choices=turn(names.slice(3).filter(x=>x!==member),[1,0,1,1,0,0,2,2,0][i]);
  return {question:'哪一项和「'+member+'」的直接上级相同？',answer,member,choices,lines,proof:lines[names.indexOf(member)<5?1:2],
    block:graph('tree',names,[[0,1],[0,2],[1,3],[1,4],[2,5],[2,6]])};
});

// Direct dependency, incoming and indirect distractors. Vary the printed
// order as well as node order so a fixed position is not an answer key.
const networks=[
  ['退货 发货 订单 支付 风控','订单','支付'],
  ['检索 订阅 目录 索引 存储','目录','索引'],
  ['巡检 补货 库存 仓位 园区','库存','仓位'],
  ['推荐 收藏 画像 标签 日志','画像','标签'],
  ['退款 对账 结算 汇率 行情','结算','汇率'],
  ['发信 通知 队列 缓存 磁盘','队列','缓存'],
  ['网页 移动 网关 鉴权 账户','网关','鉴权'],
  ['导出 看板 报表 统计 事件','报表','统计'],
  ['查件 签收 物流 调度 地图','物流','调度'],
  ['终端 监控 网关 认证 用户','网关','认证']
].map(([labels,subject,answer],i)=>{
  const names=words(labels),edges=turn([[0,2],i%2?[3,1]:[1,2],[2,3],[3,4]],i);
  const lines=edges.map(([x,y])=>names[x]+'依赖'+names[y]+'。');
  const order=turn(names,i);
  const links=edges.map(([a,b])=>[order.indexOf(names[a]),order.indexOf(names[b]),'依赖']);
  return {question:'「'+subject+'」直接依赖哪项服务？',subject,answer,choices:turn([names[0],names[3],names[4]],i),
    lines,proof:subject+'依赖'+answer+'。',block:graph('network',order,links)};
});

const changes=[
  [[8,-15,12,1,-7],'周三'],[[-12,5,-2,8,10],'周五'],[[14,-17,10,-3,9],'周一'],
  [[7,14,11,-18,-4],'周二'],[[-19,5,9,12,-8],'周四'],[[9,5,15,-14,8],'周三'],
  [[3,9,-12,7,-5],'周二'],[[9,-1,-5,3,6],'周一'],[[-16,6,11,14,-2],'周四'],[[6,10,-13,7,-2],'周二']
].map(([values,answer])=>{
  const choices=words('周一 周二 周三 周四 周五');
  const items=values.map((value,i)=>({label:choices[i],value}));
  const lines=items.map(({label,value})=>label+'  '+(value>0?'+':'')+value+' 件');
  return {question:'哪一天的库存净增最多？',choices,answer,lines,proof:lines[choices.indexOf(answer)]+'，为最大正数。',
    block:{type:'columns',unit:'件',measure:'delta',relation:'ordered',items}};
});

// The task is deliberately about the rate while both measures are present.
// Vary whether the largest count points to the same group as the largest rate.
const rates=[
  ['站内 搜索 推荐',[[1200,84],[400,48],[900,72]],'搜索','12%'],
  ['海报 传单 橱窗',[[200,18],[500,30],[300,21]],'海报','9%'],
  ['邮件 首页 社群',[[800,64],[500,45],[900,99]],'社群','11%'],
  ['书评 专栏 直播',[[600,36],[800,80],[1200,96]],'专栏','10%'],
  ['西店 北店 东店',[[1000,120],[900,90],[500,45]],'西店','12%'],
  ['展厅 大堂 书店',[[1500,90],[600,48],[400,44]],'书店','11%'],
  ['期刊 周报 目录',[[300,36],[600,54],[900,90]],'期刊','12%'],
  ['问答 访谈 短片',[[700,42],[1200,108],[500,35]],'访谈','9%'],
  ['橱窗 专页 新品',[[600,54],[900,63],[400,40]],'新品','10%'],
  ['渠道甲 渠道乙 渠道丙',[[1000,60],[200,20],[1600,80]],'渠道乙','10%']
].map(([title,pairs,answer,rate],i)=>{
  const names=words(title);
  const lines=pairs.map(([base,count],j)=>names[j]+'：'+base+' 人访问，'+count+' 人下单。');
  const [base,count]=pairs[names.indexOf(answer)];
  return {question:'哪个渠道的下单转化率最高？',choices:turn(names,i%2),answer,lines,
    proof:answer+'有 '+base+' 人访问，'+count+' 人下单。'+count+' ÷ '+base+' = '+rate+'，在三组中最高。',
    block:reading('rates','countRate',lines)};
});

// The odd one out identifies a disagreement. Do not ask the reader to decide
// which source is true. A later explicit correction affects its own source.
const sources=[
  ['开幕日期','官网 海报 邀请函','周五 周六 周五','海报'],
  ['集合地点','群公告 报名页 行程单','东门 北门 北门','群公告'],
  ['会议时间','邮件 日历 议程','10:00 10:00 10:30','议程'],
  ['签到入口','手册 展板 短信','南门 正门 南门','展板'],
  ['负责人','通讯录 值班表 公告栏','小王 小方 小林','通讯录','公告栏更正：负责人从小林改为小方。'],
  ['交稿日期','约稿函 合同 邮件','周一 周二 周三','邮件','约稿函更正：交稿日期从周一改为周二。'],
  ['报到地点','指南 邀请函 服务台','一楼 一楼 二楼','指南','邀请函更正：报到地点从一楼改为二楼。'],
  ['放映时间','节目单 海报 影票','19:00 18:00 18:00','海报','影票更正：放映时间从18:00改为19:00。'],
  ['面试会场','通知 官网 邮件','竹厅 松厅 梅厅','邮件','官网更正：面试会场从松厅改为竹厅。'],
  ['集合时间','车票 短信 确认信','08:30 08:30 09:00','车票','短信更正：集合时间从08:30改为09:00。']
].map(([field,source,values,answer,revision],i)=>{
  const names=words(source),entries=words(values);
  const lines=names.map((name,j)=>name+'：'+field+'为'+entries[j]+'。');
  if(revision)lines.push(revision);
  return {question:'哪一处的'+field+'与另外两处不同？',choices:turn(names,i%3),answer,lines,
    proof:answer+'写的是「'+entries[names.indexOf(answer)]+'」。'+(revision??'')+'只核对写法，不能凭多数决定实际安排。',
    block:reading('sources','agreement',lines)};
});

// The same three originals support separate reading exercises. A correct
// count does not establish which group is absent or which two are present.
// Columns after the originals are independent answer keys for each task.
const collections=[
  ['设计组 策展组 摄影组','林月 阿宁 方野 陆一','陆一 唐可 阿宁','小乔 方野 阿宁 唐可',
    '阿宁 陆一 小乔','12 方野 陆一','唐可 23'],
  ['周一 周三 周五','林芳 阿南 小池','乐乐 小池 林芳 小山','阿南 周雨 林芳 乐乐',
    '林芳 阿南 小山','32 阿南 乐乐','小池 12'],
  ['东馆 西馆 南馆','诗集 戏剧 摄影','诗集 绘画 音乐 摄影','绘画 摄影 电影 戏剧',
    '摄影 绘画 电影','23 诗集 绘画','戏剧 13'],
  ['甲班 乙班 丙班','阿乐 小程 李明 小姚','小程 筱云 阿乐','李明 苏晴 筱云 小程',
    '小程 筱云 苏晴','13 阿乐 李明','李明 13'],
  ['东校区 北校区 西校区','排球 游泳 跑步','攀岩 游泳 跑步 网球','排球 跑步 攀岩 足球',
    '跑步 排球 网球','31 攀岩 排球','游泳 12'],
  ['前台组 编辑组 审校组','艾文 子轩 陈澄 段依','文竹 子轩 莫非 段依','艾文 文竹 段依',
    '段依 子轩 陈澄','21 文竹 子轩','艾文 13'],
  ['老店 新店 分店','拿铁 浓缩 冷萃','美式 浓缩 拿铁 摩卡','冷萃 拿铁 美式 抹茶',
    '拿铁 美式 抹茶','12 冷萃 浓缩','浓缩 12'],
  ['北京站 杭州站 广州站','围棋 拼图 书法 拓印','剪纸 拓印 围棋','拼图 围棋 花艺 剪纸',
    '围棋 拓印 花艺','32 拼图 剪纸','剪纸 23'],
  ['早班 午班 晚班','白鹭 辛禾 孟宇','余佳 彭卓 辛禾 白鹭','孟宇 余佳 白鹭 林若',
    '白鹭 孟宇 彭卓','23 辛禾 余佳','余佳 23'],
  ['网页端 桌面端 手机端','搜索 同步 导出 批注 外链预览','搜索 同步 导出 离线阅读 快捷键','搜索 同步 批注 离线阅读 拍照识别',
    '搜索 导出 拍照识别','21 离线阅读 导出','批注 13']
];
function collectionCases(task){
  return collections.map(([heads,a,b,c,degree,gap,owner],i)=>{
    const names=words(heads),lists=[a,b,c].map(words);
    const lines=lists.map((xs,j)=>names[j]+'：'+xs.join('、'));
    const block={...reading('groups','exactly',lines),expectedGroups:3};
    const [all,two,single]=words(degree);
    const groups=key=>Array.from(key,n=>names[Number(n)-1]);
    const pair=key=>groups(key).join('、');
    if(task==='groupdiff'){
      const [key,answer,wrong]=words(gap),[yes,no]=groups(key);
      return {question:yes+'列出、'+no+'没列出的是哪一项？',choices:turn([all,answer,wrong],i),answer,lines,
        proof:yes+'列出了「'+answer+'」，'+no+'未列出。第三组不限。',
        block:{...block,lens:'except',include:[yes],exclude:[no]}};
    }
    if(task==='groupmember'){
      const [member,key]=words(owner),answer=pair(key);
      return {question:'「'+member+'」在哪两组中出现？',choices:turn(['12','13','23'].map(pair),i),answer,lines,
        proof:'逐组核对原文，只有'+answer+'列出了「'+member+'」。',
        block:{...block,lens:'member',member}};
    }
    return {question:'这三项中，哪一项恰好出现在两组？',choices:turn([single,all,two],i),answer:two,lines,
      proof:'「'+two+'」出现于两组，「'+all+'」三组都有，「'+single+'」只出现于一组。',block};
  });
}

// One smaller subset, one larger superset and one independent list.
// Keep the unrelated list short so that size alone cannot solve the task.
const enclosures=[
  ['基础版 编辑版 团队版 审阅版','检索 导出 批注 协作 分享'],
  ['东馆 总馆 联合馆 南馆','小说 诗集 随笔 戏剧 电影'],
  ['午班 晚班 全天班 早班','小姚 林青 乐乐 周雨 艾文'],
  ['初级班 提高班 集训班 预备班','素描 速写 水彩 油画 木刻'],
  ['小剧场 音乐厅 艺术中心 书屋','钢琴 吉他 长笛 提琴 朗读'],
  ['一队 二队 联队 三队','孟宇 苏晴 彭卓 宋秋 方野'],
  ['北店 东店 总店 西店','美式 拿铁 浓缩 果茶 冷萃'],
  ['甲馆 乙馆 丙馆 丁馆','攀岩 网球 篮球 跑步 游泳'],
  ['试用版 标准版 专业版 插件包','剪裁 缩放 旋转 抠图 调色'],
  ['一组 二组 总组 三组','林月 阿宁 小乔 方野 陈舟']
].map(([titles,values],i)=>{
  const [answer,anchor,larger,other]=words(titles);
  const [a,b,c,d,e]=words(values);
  const lines=turn([answer+'：'+a+'、'+b,anchor+'：'+c+'、'+b+'、'+a,
    larger+'：'+b+'、'+d+'、'+a+'、'+c+(i%2?'':'、'+e),other+'：'+e],i%4);
  return {question:'下面哪一组的每一项都列在「'+anchor+'」中？',anchor,answer,
    choices:turn([answer,larger,other],i),lines,proof:anchor+'同时列出了'+a+'和'+b+'。'+larger+'还列出了'+d+'，'+other+'有'+e+'。',
    block:{...reading('groups','containment',lines),expectedGroups:4}};
});

function turn(items,i){
  const k=i%items.length;
  return items.slice(k).concat(items.slice(0,k));
}

function set(task,name,headline,forms,items){
  const labels=items[0].block.type==='reading'?readingForms:task==='change'?artNames:structureNames;
  return {task,revision:'1',name,headline,forms,labels:{...labels,text:'原文'},
    example:items.at(-1),items:items.slice(0,-1).map((item,i)=>({...item,id:task+'-'+(i+1)}))};
}

export const evaluations={
  groups:set('groups','找交集','有几组列出了同一项？',['weave','seals'],collectionCases('groups')),
  groupdiff:set('groupdiff','看差异','指定两组后，能找出一边有、另一边没列的名称吗？',['weave','seals'],collectionCases('groupdiff')),
  groupmember:set('groupmember','查归属','同一个名称，具体在哪两份清单里？',['weave','seals'],collectionCases('groupmember')),
  groupnest:set('groupnest','看包含','能找出被完整包含的那一组吗？',['nest','weave'],enclosures),
  sources:set('sources','核来源','哪一处仍有不同写法？',['register','clippings'],sources),
  rates:set('rates','看转化','人数最多和转化率最高，能分开看吗？',['spread','stems'],rates),
  options:set('options','核条件','明确缺少和还没确认，能分清吗？',['doors','matrix'],rooms),
  schedule:set('schedule','查排期','换了场地，时间还会撞在一起吗？',['overprint','timetable'],agenda),
  flow:set('flow','走流程','遇到分岔，下一步该往哪走？',['swiss','shanshui'],flows),
  tree:set('tree','找归属','沿着层级，能找到同一组的成员吗？',['botanic','abstract'],groups),
  network:set('network','看依赖','谁调用谁，方向看得清吗？',['rhythm','weave'],networks),
  lists:set('lists','对清单','两份清单，能一眼找出独有项吗？',['arches','leaves'],lists),
  change:set('change','比增减','最大的降幅和最大的增幅，能一眼分清吗？',['swiss','weave'],changes)
};

export const evaluationLinks={'read-groups':'groups','read-sources':'sources','read-rates':'rates','read-lists':'lists','read-schedule':'schedule','read-options':'options','map-flow':'flow',
  'map-tree':'tree','map-network':'network',composition:'change','period-comparison':'change'};
