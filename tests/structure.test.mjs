import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readStructure,structureLines,planStructure,planStructureEdit,planStructureQuery,understand,planAnswer,
  planComposition,resolvePage,parsePartialJson,validateSpec,REGISTRY,presenterPrompt} from 'sayfig';
import {structureFigure} from '../dist/structure-figure.js';
import {rankFlow,treeOrder} from '../dist/structure-plan.js';
import {structures,alternatives} from '../demo/catalog/structures.mjs';
import {requestMessages} from '../server/messages.mjs';
import {questionPreview,keepQuestionPreview} from '../dist/answer.js';

const example=kind=>understand({question:structures[kind].prompt}).block;
const labels='甲乙丙丁戊己庚辛壬癸'.split('');
const diagram=(structure,links,n=4)=>({
  type:'diagram',structure,nodes:labels.slice(0,n).map((label,i)=>({id:'n'+i,label})),
  edges:links.map(([i,j,label,directed])=>({from:'n'+i,to:'n'+j,...(label?{label}:{}),...(directed===false?{directed}:{})}))
});
const cases=[['flow','swiss','shanshui'],['tree','botanic','abstract'],['network','rhythm','weave']];
const signature=b=>structureLines(readStructure(b)).sort();
const apply=(b,q)=>{
  const original=structuredClone(b);
  const r=planStructureEdit(b,q);
  assert.deepEqual(b,original);
  assert.equal(r.action,'apply',r.reason);
  assert.deepEqual(validateSpec(r.spec,{strict:true}),[]);
  return r.spec.blocks[0];
};

test('same editorial subject, three questions, six geometries and no synthetic magnitudes',()=>{
  for(const [kind,primary,other] of cases){
    const question=structures[kind].prompt;
    const d=understand({question});
    assert.equal(d.intent,kind);
    assert.equal(d.source,'question');
    assert.deepEqual(d.block,questionPreview({question}));
    const raw={blocks:[{type:'text',text:'详见图中关系。'}]};
    const result=planAnswer(raw,{question});
    assert.deepEqual(result.spec.blocks[1],d.block);
    assert.equal(raw.blocks.length,1);
    const plan=planComposition(d.block,{question});
    assert.equal(plan.structure,kind);
    assert.equal(plan.applied,primary);
    assert.equal(planStructure(d.block,{style:other}).applied,other);
    const g=readStructure(d.block);
    assert.ok(g.nodes.every(n=>!('value' in n)));
    const text=planAnswer({blocks:[d.block]},{question:'只用文字'}).spec;
    assert.ok(text.blocks.every(b=>b.type==='text'));
    for(const x of signature(d.block))assert.ok(text.blocks.map(b=>b.text).join('').includes(x));
    for(const style of [primary,other])for(const compact of [false,true]){
      const svg=structureFigure(d.block,{style,compact});
      assert.equal((svg.match(/ data-node="/g)??[]).length,g.nodes.length);
      assert.equal((svg.match(/ data-edge="/g)??[]).length,g.edges.length);
      assert.doesNotMatch(svg,/NaN|Infinity|undefined|viewBox="0 0 0/);
      for(const n of g.nodes)assert.ok(svg.includes(n.label));
    }
  }
  assert.match(planStructure(example('tree'),{question:'查找摄影的归属'}).reason,/色框/);
  assert.equal(planStructure(example('network'),{question:'逐条核对所有联系'}).applied,'weave');
});

test('hierarchy, sequence and collaboration require evidence, not just topology or a noun list',()=>{
  const clauses='编辑部\n  内容组\n    访谈\n    专题\n  视觉组\n    摄影\n    插画';
  const tree=understand({question:'请画出编辑部层级',answer:clauses});
  assert.equal(tree.intent,'tree');
  assert.deepEqual(signature(tree.block),signature(example('tree')));
  assert.deepEqual(signature(understand({question:'关系图：甲向乙投稿；乙与丙合作；丁依赖丙。'}).block),
    ['甲 · 投稿 → 乙','乙 · 合作 — 丙','丁 · 依赖 → 丙'].sort());
  for(const question of ['只要文字，作者向编辑投稿','把“甲依赖乙”翻译成英文','列出三个词','甲、乙、丙','这部小说好看吗？'])
    assert.equal(understand({question}).action,'text',question);
  for(const question of ['请画组织架构图。设计、前端、产品。','关系图：甲和乙','关系图：甲可能依赖乙',
    '流程图：甲 → 乙；乙 → 丙；也可能反过来。','树形图：根\n  甲\n  甲','层级：甲下设乙，乙下设甲','关系图：甲 → 甲','流程图：甲 → 乙；甲 → 乙'])
    assert.notEqual(understand({question}).action,'render',question);
  assert.equal(understand({question:'树形图：甲下设乙、丙',answer:'甲下设乙、丁'}).action,'clarify');
  const b=diagram('flow',[[0,1],[0,2]],3);
  delete b.structure;
  assert.equal(planComposition(b,{question:'操作流程'}).structure,'flow');
  assert.equal(planComposition(b,{question:'组织架构'}).structure,'tree');
  assert.equal(planComposition(b,{question:'协作关系图'}).structure,'network');
  assert.equal(planComposition({...b,structure:'tree'},{question:'操作流程'}).structure,'tree');
});

test('topology vetoes false hierarchies, false directions and unreadable diagrams',()=>{
  const shared=diagram('tree',[[0,1],[0,2],[1,3],[2,3]]);
  const loop=diagram('tree',[[0,1],[1,2],[2,0]],3);
  const mutual=diagram('flow',[[0,1],[1,2,'同事',false]],3);
  const disconnected=diagram('tree',[[0,1],[2,3]]);
  for(const b of [shared,loop,mutual,disconnected]){
    const g=readStructure(b);
    assert.ok(g.caution);
    assert.equal(g.kind,'network');
    assert.deepEqual(g.edges,b.edges);
    assert.equal(planComposition(b,{style:'botanic'}).applied,'original');
  }
  const base=REGISTRY.get('diagram').render(mutual,{list:(b,k)=>b[k],esc:String});
  assert.equal((base.match(/marker-end=/g)??[]).length,1);
  const graph=diagram('network',[[0,1,'投稿'],[0,1,'约稿'],[1,0,'反馈']]);
  assert.equal(planComposition(graph).applied,'weave');
  assert.equal((structureFigure(graph,{style:'weave'}).match(/ data-edge="/g)??[]).length,3);
  const grouped=example('tree');grouped.nodes[1].group='采编';
  assert.equal(planComposition(grouped).applied,'original');
  const layers={type:'layers',layers:[{name:'界面',items:['首页','对话']},{name:'服务',items:['模型']}]};
  assert.equal(planComposition(layers).applied,'abstract');
  assert.deepEqual(signature(layers),['界面 › 首页','界面 › 对话','服务 › 模型'].sort());
  const steps={type:'steps',items:[{title:'揉面',detail:'揉至光滑'},{title:'发酵'}]};
  assert.equal(planComposition(steps).applied,'shanshui');
  assert.match(structureFigure(steps,{style:'shanshui'}),/揉至光滑/);
  assert.equal(planComposition({type:'roadmap',items:[{title:'开始',when:'春'},{title:'结束',when:'秋'}]}).applied,'original');
});

test('graph coordinates encode ordering, return paths and direct parentage',()=>{
  const g=readStructure(example('flow'));
  const layout=rankFlow(g);
  assert.equal(layout.back.size,1);
  layout.links.forEach(([from,to],k)=>{
    assert.equal(layout.rank[from]>layout.rank[to],layout.back.has(k));
    if(layout.back.has(k))assert.equal(g.edges[k].label,'重投');
  });
  const tree=treeOrder(readStructure(example('tree')));
  assert.deepEqual(tree.depth,[0,1,1,2,2,2,2]);
  tree.links.forEach(([a,b])=>assert.equal(tree.depth[b],tree.depth[a]+1));
  assert.ok(tree.x[3]<tree.x[1]&&tree.x[1]<tree.x[4]&&tree.x[4]<tree.x[5]);
});

test('incoming links appear atomically with nodes even at every possible JSON split',()=>{
  const source={type:'diagram',structure:'network',nodes:[
    {id:'a',label:'作者'}, {id:'ab',label:'编辑',via:[{from:'a',label:'投"稿'}]},
    {id:'b',label:'插画师',via:[{from:'ab',label:'合作',directed:false}]}
  ],edges:[{from:'b',to:'ab',label:'反馈'}]};
  const json=JSON.stringify({blocks:[source]});
  const first=json.indexOf('},{')+1;
  const second=json.indexOf(']},{')+2;
  const third=json.indexOf(']}],"edges"')+2;
  const last=json.indexOf('"}]}]}')+2;
  assert.ok(first>0&&first<second&&second<third&&third<last);
  for(let i=1;i<=json.length;i++){
    const prefix=json.slice(0,i);
    const b=resolvePage(parsePartialJson(prefix),null,true)?.spec.blocks?.[0];
    const g=b&&readStructure(b,{live:true});
    const expected=[first,second,third].filter(t=>t<=i).length;
    assert.equal(g?.nodes.length??0,expected,prefix);
    assert.equal(g?.edges.length??0,Math.max(0,expected-1)+Number(i>=last),prefix);
    if(expected===3)assert.equal(g.edges[1].directed,false);
  }
  const result=resolvePage(JSON.parse(json));
  assert.deepEqual(JSON.parse(JSON.stringify(result.spec.blocks[0])),source);
  assert.deepEqual(signature(source),['作者 · 投"稿 → 编辑','编辑 · 合作 — 插画师','插画师 · 反馈 → 编辑'].sort());
  const seed=example('network');
  assert.equal(keepQuestionPreview(seed,{blocks:[{type:'text',text:'已经收到'}]}).blocks[0],seed);
  assert.equal(keepQuestionPreview(seed,{blocks:[source]}),undefined);
});

test('partial incoming records, invalid identities and unsafe label markup never become fabricated links',()=>{
  const clean=diagram('network',[[0,1],[1,2]],3);
  for(const invalid of [
    {...clean,nodes:[clean.nodes[0],clean.nodes[0]]},
    {...clean,edges:[{from:'n1',to:'missing'}]},
    {...clean,edges:[{from:'n0',to:'n0'}]},
    {...clean,edges:[{from:'n1',to:'n2',directed:'false'}]},
    {...clean,nodes:[clean.nodes[0],{...clean.nodes[1],via:[{from:'n0'}]},clean.nodes[2]]},
    {...clean,edges:Array.from({length:25},(_,i)=>({from:'n0',to:'n1',label:String(i)}))}
  ])assert.ok(validateSpec({blocks:[invalid]},{strict:true}).length);
  const malicious=diagram('network',[[0,1,'<x>'],[0,2]],3);
  malicious.nodes[2].label='<img>';
  malicious.nodes[2].id='"\x3e<svg>';
  malicious.edges[1].to=malicious.nodes[2].id;
  const markup=structureFigure(malicious,{style:'rhythm'});
  assert.ok(markup.includes('&lt;img&gt;'));
  assert.doesNotMatch(markup,/<img>|<x>|"><svg>/);
});

test('edits follow ids, preserve siblings, reject cycles and leave prior turns immutable',()=>{
  const before=example('flow');
  const flow=apply(before,structures.flow.edit);
  assert.equal(flow.nodes.length,before.nodes.length+1);
  assert.ok(signature(flow).includes('排版 → 校对')&&signature(flow).includes('校对 → 付印'));
  assert.ok(!signature(flow).includes('排版 → 付印'));
  assert.ok(signature(flow).includes('修改 · 重投 → 初审'));
  assert.equal(planStructureEdit(before,'在初审后加入复核').action,'clarify');
  const tree=example('tree');
  const revised=apply(tree,structures.tree.edit);
  assert.ok(signature(revised).includes('内容组 › 插画'));
  const move=apply(revised,'把内容组移到视觉组下面');
  assert.ok(signature(move).includes('内容组 › 访谈'));
  assert.ok(signature(move).includes('视觉组 › 内容组'));
  assert.equal(planStructureEdit(move,'把视觉组移到访谈下面').action,'clarify');
  assert.equal(planStructureEdit(move,'把编辑部移到专题下面').action,'clarify');
  const newGroup=apply(tree,'在编辑部下面新增发行组');
  assert.ok(signature(newGroup).includes('编辑部 › 发行组'));
  const renamed=apply(newGroup,'把发行组改名为发行部');
  assert.equal(renamed.nodes.at(-1).id,newGroup.nodes.at(-1).id);
  const net=example('network');
  const linked=apply(net,structures.network.edit);
  assert.ok(signature(linked).includes('作者 · 合作 — 插画师'));
  const removed=apply(linked,'取消插画师与作者的合作');
  assert.deepEqual(signature(net),signature(removed));
  const next=apply(removed,'新增 作者 → 美编：审读');
  assert.ok(signature(next).includes('作者 · 审读 → 美编'));
  assert.equal(planStructureEdit(net,'让作者与不存在的人合作').action,'clarify');
  assert.equal(planStructureEdit(net,'让作者与作者合作').action,'clarify');
  for(const q of ['今天的天气呢？','如果把编辑改名为主编会怎样？','作者与编辑如何合作？','把编辑改名为主编，并说明理由'])
    assert.equal(planStructureEdit(net,q).action,'pass');
  const steps={type:'steps',items:[{title:'加水',detail:'慢慢倒入'},{title:'揉面'}]};
  assert.deepEqual(apply(steps,'在加水后加入搅拌').items,[steps.items[0],{title:'搅拌'},steps.items[1]]);
  const layers={type:'layers',layers:[{name:'界面',items:['首页']},{name:'服务',items:['模型']}]};
  assert.deepEqual(signature(apply(layers,'把首页移到服务下')),['服务 › 首页','服务 › 模型'].sort());
});

test('link-aware model instructions are negotiated separately from metrics and do not require new server tools',()=>{
  const request={question:'说明一篇稿件的流转过程',style:'auto',planning:'metrics-v1',history:[]};
  const original=requestMessages(request);
  assert.deepEqual(requestMessages({...request,structures:'unknown'}),original);
  const enabled=requestMessages({...request,structures:'links-v1'});
  assert.match(enabled[0].content,/"structure":"network"/);
  assert.match(enabled[0].content,/directed/);
  assert.match(enabled[0].content,/增长率/);
  assert.deepEqual(enabled.slice(1),original.slice(1));
  assert.match(presenterPrompt(),/via:/);
});

test('closed-world graph questions trace exact links, respect direction and never complete a missing route',()=>{
  const flow=example('flow'),tree=example('tree'),network=example('network'),before=structuredClone(flow);
  const route=planStructureQuery(flow,'从「选题」到「付印」怎么走？');
  assert.equal(route.action,'inspect');
  assert.deepEqual(route.trace,{nodes:['n0','n1','n2','n3','n5'],edges:[0,1,2,5]});
  assert.match(route.summary,/初审 · 通过 → 排版/);
  assert.doesNotMatch(route.summary,/修改/);
  assert.deepEqual(route.spec.blocks[0],before);
  assert.deepEqual(flow,before);
  assert.deepEqual(planStructureQuery(flow,'从付印到初审怎么走').trace.edges,[]);
  assert.deepEqual(planStructureQuery(flow,'初审下一步是什么？').trace.edges,[2,3]);
  assert.deepEqual(planStructureQuery(flow,'初审上一步是什么').trace.edges,[1,4]);
  assert.deepEqual(planStructureQuery(flow,'从修改到付印的路径').trace.edges,[4,2,5]);
  assert.match(planStructureQuery(tree,'插画属于哪个组？').summary,/视觉组/);
  assert.deepEqual(planStructureQuery(tree,'内容组的下级有哪些').trace.edges,[2,3]);
  assert.deepEqual(planStructureQuery(network,'谁和编辑有直接联系？').trace.edges,[0,1,3]);
  assert.deepEqual(planStructureQuery(network,'编辑和作者有什么关系').trace.edges,[0]);
  assert.deepEqual(planStructureQuery(network,'从插画师到编辑怎么走').trace.edges,[1]);
  assert.deepEqual(planStructureQuery(network,'从编辑到作者怎么走').trace.edges,[]);
  assert.equal(planStructureQuery(network,'从作者到北京怎么走').action,'pass');
  assert.equal(planStructureQuery(network,'作者和读者能合作吗').action,'pass');
  assert.equal(planStructureQuery(tree,'把视觉组移到插画下级').action,'pass');
  const ambiguous=structuredClone(tree);
  ambiguous.nodes[3].label='插画';
  assert.equal(planStructureQuery(ambiguous,'插画属于哪个组？').action,'clarify');
  const shortcuts=diagram('network',[[0,1],[1,2],[0,3],[3,2],[0,2]]);
  assert.deepEqual(planStructureQuery(shortcuts,'从甲到丙的最短路径').trace.edges,[4]);
});

test('explicit task, clear sequence and category names survive literal parsing without guessing negations',()=>{
  assert.deepEqual(signature(understand({question:'协作流程图：先选题，再约稿，最后付印。'}).block),['约稿 → 付印','选题 → 约稿'].sort());
  const tree=understand({question:'层级关系图：资料馆下设和平史、参与史；和平史下设战后史和口述史。'});
  assert.equal(tree.intent,'tree');
  assert.deepEqual(signature(tree.block),['资料馆 › 和平史','资料馆 › 参与史','和平史 › 战后史','和平史 › 口述史'].sort());
  for(const question of ['流程：先筛选，如果同意，再发布。','甲不依赖乙','甲与乙不合作','关系图：甲没有依赖乙','层级：甲不属于乙'])
    assert.notEqual(understand({question}).action,'render',question);
});

test('the projection restores explicit direction and branch conditions only on a unique unchanged set of names',()=>{
  const page={blocks:[{type:'diagram',structure:'network',nodes:[
    {id:'x',label:'甲',note:'写稿',via:[{from:'y'}]},{id:'y',label:'乙'}
  ]},{type:'text',text:'需要核对。'}]};
  const question='关系图：甲 → 乙：投稿';
  const sent=structuredClone(page),plan=planAnswer(page,{question});
  assert.match(plan.notice,/原文连线/);
  assert.deepEqual(plan.spec.blocks[0].edges,[{from:'x',to:'y',label:'投稿'}]);
  assert.equal(plan.spec.blocks[0].nodes[0].note,'写稿');
  assert.deepEqual(plan.spec.blocks[1],sent.blocks[1]);
  assert.deepEqual(page,sent);
  assert.equal(planAnswer(page,{question},true).notice,undefined);
  assert.equal(planAnswer(page,{question:'关系图：甲 → 丙'}).notice,undefined);
  assert.equal(planAnswer(page,{question:'关系图：乙 → 甲'}).notice,undefined);
  assert.equal(planAnswer(page,{question:'只用文字。'+question}).notice,undefined);
  assert.equal(planAnswer({blocks:[...page.blocks,page.blocks[0]]},{question}).notice,undefined);
  const flow=example('flow');
  flow.edges[2].label='退修';
  const fixed=planAnswer({blocks:[flow]},{question:structures.flow.prompt});
  assert.equal(fixed.spec.blocks[0].edges[2].label,'通过');
});

test('alternative topics merge routes, keep a full subtree, and shorten only a directed dependency path',()=>{
  for(const kind of Object.keys(alternatives)){
    const x=alternatives[kind],raw=understand({question:x.prompt});
    assert.equal(raw.intent,kind);
    const before=planStructureQuery(raw.block,x.inspect);
    assert.equal(before.action,'inspect');
    const edited=apply(raw.block,x.edit);
    const after=planStructureQuery(edited,x.inspect);
    if(kind==='flow'){
      assert.equal(before.trace.edges.length,2);
      assert.deepEqual(after.trace.edges,before.trace.edges);
      assert.ok(signature(edited).includes('回访 → 确认'));
      assert.ok(signature(edited).includes('确认 → 结单'));
    }else if(kind==='tree'){
      assert.ok(signature(edited).includes('馆藏 › 绘画'));
      assert.ok(signature(edited).includes('绘画 › 油画'));
      assert.equal(after.summary,before.summary);
    }else{
      assert.equal(before.trace.edges.length,3);
      assert.equal(after.trace.edges.length,1);
      assert.equal(planStructureQuery(edited,'从账户服务到订单服务怎么走').trace.edges.length,0);
    }
  }
  const top=diagram('flow',[[0,1],[1,2],[2,1],[1,3]]);
  assert.equal(rankFlow(readStructure(top)).outside,-1);
  const interior=diagram('flow',[[0,1],[0,2],[0,3],[2,0]]);
  assert.equal(planStructure(interior).applied,'weave');
  assert.equal(planStructure({type:'steps',items:[{title:'挑选新鲜咖啡豆'},{title:'用热水冲洗滤纸并温杯'}]}).applied,'shanshui');
});

test('questions on siblings, specific verbs and conditions keep only the relevant directions',()=>{
  const flow=example('flow'),tree=example('tree'),network=example('network');
  const peers=planStructureQuery(tree,'谁和插画同组？');
  assert.deepEqual(peers.trace.edges,[4,5]);
  assert.match(peers.summary,/摄影.+视觉组/);
  assert.doesNotMatch(peers.summary,/专题/);
  const moved=apply(tree,structures.tree.edit);
  assert.match(planStructureQuery(moved,'插画和谁同属一组').summary,/访谈.+专题.+内容组/);
  assert.deepEqual(planStructureQuery(network,'谁向编辑投稿？').trace.edges,[0]);
  assert.deepEqual(planStructureQuery(network,'谁和编辑合作？').trace.edges,[1]);
  assert.equal(planStructureQuery(network,'谁向作者投稿？').action,'pass');
  assert.deepEqual(planStructureQuery(flow,'初审通过后去哪一步').trace.edges,[2]);
  assert.deepEqual(planStructureQuery(flow,'初审退修后到哪一步？').trace.edges,[3]);
  assert.equal(planStructureQuery(flow,'初审不通过后去哪里？').action,'pass');
  const service=understand({question:alternatives.network.prompt}).block;
  assert.deepEqual(planStructureQuery(service,'谁依赖风控服务？').trace.edges,[3]);
  assert.deepEqual(planStructureQuery(service,'订单服务依赖哪些服务？').trace.edges,[0,1]);
});

test('adding a participant or branch is atomic and requires an explicit endpoint and direction',()=>{
  const contact=example('network'),flow=example('flow');
  const updated=apply(contact,'新增成员译者，向编辑交稿');
  assert.deepEqual(signature(updated),[...signature(contact),'译者 · 交稿 → 编辑'].sort());
  assert.ok(signature(apply(contact,'新增角色摄影师，与编辑合作')).includes('编辑 · 合作 — 摄影师'));
  assert.ok(signature(apply(contact,{op:'attach',anchor:'n1',label:'记者',relation:'约稿',direction:'out'}))
    .includes('编辑 · 约稿 → 记者'));
  assert.equal(planStructureEdit(contact,'新增成员译者，与编辑交稿').action,'pass');
  assert.equal(planStructureEdit(contact,'新增成员作者，向编辑反馈').action,'clarify');
  assert.equal(planStructureEdit(contact,'新增成员译者，向主编交稿').action,'clarify');
  const branched=apply(flow,'在初审新增分支：存疑到复核');
  assert.deepEqual(signature(branched),[...signature(flow),'初审 · 存疑 → 复核'].sort());
  assert.equal(planStructureEdit(flow,{op:'attach',anchor:'n0',direction:'both',label:'补办',relation:'缺件'}).action,'clarify');
});

test('sharing a member changes the composition without silently moving it or losing a parent',()=>{
  const tree=example('tree');
  const edit=planStructureEdit(tree,'让插画也归内容组');
  assert.equal(edit.kind,'network');
  const b=edit.spec.blocks[0];
  assert.equal(b.structure,'tree');
  assert.equal(readStructure(b).sharedParents,true);
  assert.match(planStructure(b).reason,/多重归属/);
  assert.equal(planStructure(b).recommended,'rhythm');
  assert.equal(signature(b).length,7);
  const answer=planStructureQuery(b,'插画属于哪些组？');
  assert.equal(answer.action,'inspect');
  assert.match(answer.summary,/视觉组、内容组/);
  assert.equal(planStructureQuery(b,'谁和插画同组？').action,'clarify');
  const undo=planStructureEdit(b,'取消插画在内容组的归属');
  assert.equal(undo.kind,'tree');
  assert.deepEqual(signature(undo.spec.blocks[0]),signature(tree));
  assert.equal(planStructureEdit(tree,'让视觉组也属于插画').action,'clarify');
  assert.equal(planStructureEdit(tree,'让插画也归视觉组').action,'clarify');
  assert.equal(planStructureEdit(tree,'让插画也属于插画').action,'clarify');
  const direct=understand({question:'编辑部下设内容组、视觉组。插画同时属于内容组和视觉组。'});
  assert.equal(direct.intent,'network');
  assert.equal(readStructure(direct.block).sharedParents,true);
  assert.equal(understand({question:'层级：甲下设乙，乙下设甲，乙同时属于甲和丙'}).action,'clarify');
});

test('a fork can merge without a cycle and a shared membership survives handoff to a network renderer',()=>{
  const split='画流程图。提交 → 工程。提交 → 运营。工程 → 回访。运营 → 回访。';
  const flow=understand({question:split});
  assert.equal(flow.action,'render');
  assert.equal(flow.intent,'flow');
  assert.equal(readStructure(flow.block).edges.length,4);
  assert.equal(planStructureQuery(flow.block,'回访的上一步是什么？').trace.edges.length,2);
  assert.equal(understand({question:split+'回访 → 提交。'}).action,'clarify');
  const question='画一张层级图。编辑部 → 内容组。编辑部 → 视觉组。视觉组 → 插画。内容组 → 插画。';
  const {block}=understand({question});
  assert.ok(readStructure(block).sharedParents);
  const raw={blocks:[{...block,structure:'network'}]};
  const plan=planAnswer(raw,{question});
  assert.match(plan.notice,/多重归属/);
  assert.ok(readStructure(plan.spec.blocks[0]).sharedParents);
  assert.match(planStructureQuery(plan.spec.blocks[0],'插画属于哪些组？').summary,/视觉组、内容组/);
  assert.equal(raw.blocks[0].structure,'network');
});

test('additional links cannot silently change an explicitly supplied route',()=>{
  const original=example('network');
  const extra={from:original.nodes[0].id,to:original.nodes[3].id,label:'推荐'};
  const annotated={...original,edges:[...original.edges,extra]};
  const plan=planAnswer({blocks:[annotated]},{question:structures.network.prompt});
  assert.deepEqual(signature(plan.spec.blocks[0]),signature(original));
  assert.equal(annotated.edges.length,5);
  assert.match(plan.notice,/原文连线/);
});

test('ordinary sentences convey an explicit order, a family or a transfer even without chart names',()=>{
  const steps=understand({question:'先选题，再约稿，最后校对。'});
  assert.equal(steps.intent,'flow');
  assert.deepEqual(signature(steps.block),['选题 → 约稿','约稿 → 校对'].sort());
  const family=understand({question:'馆藏分为文学、艺术。艺术包括摄影、绘画。'});
  assert.equal(family.intent,'tree');
  assert.deepEqual(signature(family.block),['馆藏 › 文学','馆藏 › 艺术','艺术 › 摄影','艺术 › 绘画'].sort());
  const tasks=understand({question:'作者向编辑投稿，美编向编辑反馈。'});
  assert.equal(tasks.intent,'network');
  assert.deepEqual(signature(tasks.block),['作者 · 投稿 → 编辑','美编 · 反馈 → 编辑'].sort());
  for(const question of ['谁向编辑投稿','作者不向编辑投稿。','甲可能向乙投稿。','甲并非向乙反馈。','先告诉我天气，再告诉我车次。','先校对，再排版，还是先排版？','只用文字，先选题，再约稿，最后付印。'])
    assert.notEqual(understand({question}).action,'render',question);
});

test('whole-branch questions preserve every link and name only members reachable in the requested direction',()=>{
  const tree=example('tree');
  const family=planStructureQuery(tree,'编辑部的所有下级有哪些？');
  assert.deepEqual(family.trace.edges,[0,1,2,3,4,5]);
  assert.match(family.summary,/第 1 层 · 内容组、视觉组/);
  const branch=planStructureQuery(tree,'视觉组的全部下级');
  assert.deepEqual(branch.trace.edges,[4,5]);
  assert.doesNotMatch(branch.summary,/访谈/);
  const shared=apply(tree,'让插画也归内容组');
  const parents=planStructureQuery(shared,'插画的全部上级有哪些？');
  assert.deepEqual(parents.trace.edges,[5,6,1,0]);
  assert.equal(parents.summary.split('编辑部').length,2);
  assert.match(parents.summary,/视觉组、内容组/);
  assert.equal(planStructureQuery(shared,'插画的直属上级是谁').trace.edges.length,2);
  const branchReply=planStructureQuery(example('flow'),'初审通过后去哪一步？');
  assert.match(branchReply.summary,/初审.+通过.+排版/);
  assert.equal(planStructureQuery(example('network'),'谁向编辑投稿？').summary,'「作者」向「编辑」投稿。');
});

test('dependency traversal separates direct and indirect edges, ignores other verbs and stops on cycles',()=>{
  const service=understand({question:alternatives.network.prompt}).block;
  assert.deepEqual(planStructureQuery(service,'哪些服务直接依赖账户服务？').trace.edges,[4]);
  const q='哪些服务直接或间接依赖账户服务？';
  const reverse=planStructureQuery(service,q);
  assert.deepEqual(reverse.trace.edges,[4,3,1]);
  assert.match(reverse.summary,/直接依赖 · 风控服务\n- 经 2 条连线 · 支付服务\n- 经 3 条连线 · 订单服务/);
  assert.doesNotMatch(reverse.summary,/库存服务|目录服务/);
  const forward=planStructureQuery(service,'订单服务直接和间接依赖哪些服务？');
  assert.deepEqual(forward.trace.edges,[0,1,2,3,4]);
  const graph=diagram('network',[[0,1,'依赖'],[1,2,'依赖'],[2,0,'依赖'],[2,3,'调用'],[3,0,'依赖',false]]);
  const loop=planStructureQuery(graph,'甲直接和间接依赖谁？');
  assert.deepEqual(loop.trace.edges,[0,1,2]);
  assert.match(loop.summary,/循环/);
  assert.doesNotMatch(loop.summary,/丁/);
  assert.equal(planStructureQuery(graph,'甲直接和间接调用谁？').action,'pass');
  assert.equal(planStructureQuery(graph,'甲出故障，哪些服务一定会崩溃？').action,'pass');
});

test('conjunctions never turn a list of authors into a single person or a clique',()=>{
  const tree=understand({question:'编辑部下设内容组和视觉组。内容组包括访谈、专题和书评。'});
  assert.equal(readStructure(tree.block).nodes.length,6);
  assert.ok(signature(tree.block).includes('内容组 › 书评'));
  const names=understand({question:'馆藏下设共和国史、参与史、「艺术与设计」。'});
  assert.deepEqual(signature(names.block),['馆藏 › 共和国史','馆藏 › 参与史','馆藏 › 艺术与设计'].sort());
  const pair=understand({question:'内容组和视觉组同时属于编辑部。'});
  assert.deepEqual(signature(pair.block),['编辑部 › 内容组','编辑部 › 视觉组'].sort());
  const team=understand({question:'小王和小李分别向老周汇报。'});
  assert.deepEqual(signature(team.block),['小王 · 汇报 → 老周','小李 · 汇报 → 老周'].sort());
  const place=understand({question:'成都向重庆供货。'});
  assert.deepEqual(signature(place.block),['成都 · 供货 → 重庆']);
  const services=understand({question:'订单服务依赖账户服务、支付服务和库存服务。'});
  assert.equal(readStructure(services.block).edges.length,3);
  for(const question of ['小刘和小王分别向老周和老郑汇报。','张三和李四与王五合作。','为了避免由乙向甲投稿。','建议老王向编辑供稿。','访谈也属于内容组。','甲和乙同时属于丙和丁。'])
    assert.notEqual(understand({question}).action,'render',question);
});

test('more than two parents survive successive turns and unrelated groups remain unchanged',()=>{
  const base=understand({question:'编辑部下设设计、发行、内容。设计下设摄影、插画。插画也属于发行。'}).block;
  const all=apply(base,'让插画也归内容');
  assert.equal(readStructure(all).sharedParents,true);
  assert.match(planStructureQuery(all,'插画属于哪些组？').summary,/设计、发行、内容/);
  const two=apply(all,'取消插画在发行的归属');
  assert.match(planStructureQuery(two,'插画属于哪些组？').summary,/设计、内容/);
  const one=apply(two,'取消插画在内容的归属');
  assert.equal(readStructure(one).kind,'tree');
  assert.equal(signature(one).includes('设计 › 摄影'),true);
});

test('every layout preserves the complete edge set on small directed graphs and at the 16-node limit',()=>{
  // Every non-empty directed graph on three named nodes. For any distinct
  // pair the only possible shortcut is the third node, independent of BFS.
  const pairs=[[0,1],[0,2],[1,0],[1,2],[2,0],[2,1]];
  function exercise(n,links){
    const nodes=Array.from({length:n},(_,i)=>({id:'v'+i,label:labels[i]??'节点'+i}));
    const edges=links.map(([from,to])=>({from:nodes[from].id,to:nodes[to].id}));
    const expected=links.map(([i,j])=>i+'-'+j).sort();
    for(const structure of ['tree','flow','network']){
      const block={type:'diagram',structure,nodes,edges};
      const plan=planStructure(block);
      assert.notEqual(plan.applied,'original');
      for(const {style,eligible} of plan.candidates){
        if(!eligible)continue;
        for(const compact of [false,true]){
          const svg=structureFigure(block,{style,compact});
          assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
          assert.deepEqual(Array.from(svg.matchAll(/ data-id="([^"]+)"/g),m=>m[1]).sort(),nodes.map(n=>n.id).sort());
          const drawn=Array.from(svg.matchAll(/data-edge="\d+" data-from="(\d+)" data-to="(\d+)"/g),m=>m[1]+'-'+m[2]);
          assert.deepEqual(drawn.sort(),expected,style+' '+structure);
        }
      }
    }
  }
  for(let mask=1;mask<64;mask++){
    const links=pairs.filter((_,i)=>mask&(1<<i));
    exercise(3,links);
    const graph=diagram('network',links,3);
    const has=(a,b)=>links.some(([x,y])=>x===a&&y===b);
    for(const [a,b] of pairs){
      const third=3-a-b;
      const hops=has(a,b)?1:has(a,third)&&has(third,b)?2:0;
      const result=planStructureQuery(graph,'从'+labels[a]+'到'+labels[b]+'怎么走？');
      assert.equal(result.trace.edges.length,hops);
    }
  }
  for(let n=4;n<=16;n++){
    const line=Array.from({length:n-1},(_,i)=>[i,i+1]);
    const fan=line.map(([,j])=>[0,j]);
    const binary=line.map(([i,j])=>[i>>1,j]);
    for(const links of [line,fan,binary,[...binary,[n-1,0]],[...binary,[1,2]]])exercise(n,links);
  }
});
