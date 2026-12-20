// One publication, three distinct questions. The local examples and chat
// drafts share the exact same text, including the correction and return path.
export const structures={
  flow:{
    title:'一本杂志怎样付印',intro:'作者交稿后，初审通过的稿件进入排版。退修稿改完，还要再审一次。',inspect:'从选题到付印怎么走？',explore:'初审退修后去哪一步？',
    prompt:'画出稿件流程图。选题 → 约稿 → 初审。初审 → 排版：通过。初审 → 修改：退修。修改 → 初审：重投。排版 → 付印。退修后要回到哪一步？',
    edit:'在排版和付印之间加入校对',from:'排版',to:'付印',label:'校对'
  },
  tree:{
    title:'一本杂志的编辑部',intro:'内容组负责访谈和专题，视觉组负责摄影和插画。试着把插画调到内容组。',inspect:'插画属于哪个组？',explore:'谁和插画同组？',
    prompt:'画一张组织架构图。编辑部下设内容组、视觉组。内容组下设访谈、专题。视觉组下设摄影、插画。插画由哪组负责？',
    edit:'把插画移到内容组下面',from:'插画',to:'内容组'
  },
  network:{
    title:'一本杂志由谁协作',intro:'作者把稿件发给编辑。编辑与插画师合作，插画师交图给美编，美编再给编辑反馈。',inspect:'谁和编辑有直接联系？',explore:'谁向编辑投稿？',
    prompt:'画出协作关系图。作者向编辑投稿。编辑与插画师合作。插画师向美编交图。美编向编辑反馈。谁和编辑有直接联系？',
    edit:'让作者与插画师合作',from:'作者',to:'插画师',label:'合作'
  }
};

// Change both the subject and the topology: merge two branches, move a
// whole subtree, or trace a directional dependency before adding a shortcut.
export const alternatives={
  flow:{
    id:'tickets',title:'工单分流',intro:'工单按类型分给工程组或运营组。两组处理完各自的工单，都要先回访再结单。',
    prompt:'画工单流程图。提交 → 分诊。分诊 → 工程组：设备。分诊 → 运营组：服务。工程组 → 回访：已处理。运营组 → 回访：已处理。回访 → 结单。',
    inspect:'回访的上一步是什么？',explore:'分诊的下一步是什么？',edit:'在回访和结单之间加入确认',from:'回访',to:'结单',label:'确认'
  },
  tree:{
    id:'books',title:'图书分类',intro:'水彩和油画都归在绘画里。把绘画从艺术类中独立出来，看看这两类书会去哪里。',
    prompt:'画分类树。馆藏下设文学、艺术。文学下设小说、散文。艺术下设绘画、摄影。绘画下设水彩、油画。',
    inspect:'水彩属于哪一类？',explore:'水彩的全部上级有哪些？',edit:'把绘画移到馆藏下面',from:'绘画',to:'馆藏'
  },
  network:{
    id:'services',title:'服务依赖',intro:'订单服务调用库存和支付，支付又依赖风控。沿着箭头，找出订单服务如何依赖账户服务。',
    prompt:'画出服务依赖图。订单服务依赖库存服务。订单服务依赖支付服务。库存服务依赖目录服务。支付服务依赖风控服务。风控服务依赖账户服务。',
    inspect:'从订单服务到账户服务怎么走？',explore:'订单服务直接或间接依赖哪些服务？',edit:'新增连线 订单服务 → 账户服务：依赖',from:'订单服务',to:'账户服务',directed:true,label:'依赖'
  }
};
