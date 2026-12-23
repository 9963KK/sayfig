import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {alternateReading,compareGroups,compareLists,groupBlock,normalizeBlock,parsePartialJson,planAnswer,
  planReading,planReadingFollowUp,readingBlock,readingEvidence,readingForms,understand,validateSpec,REGISTRY} from 'sayfig';
import {materials,readingPrompt,readingRoute,readingScene} from '../demo/catalog/readings.mjs';

const lists=materials.groups.text.split('\n').map(line=>{
  const [name,fields]=line.split('：');
  return {name,entries:fields.split('、')};
});
const [web,desk,mobile]=lists.map(l=>l.name);
const block=groupBlock({id:'features',lists,lens:'exactly',degree:2});
const strict=b=>validateSpec({blocks:[b]},{strict:true});
const hits=g=>g.matches.map(i=>g.items[i].name);
const facts=(query,input=lists)=>compareGroups(input,query);

test('group exercises work outside the project using only the public API',()=>{
  for(const file of ['check-groups','check-group-scope','check-group-relations','check-group-pairs']){
    const output=execFileSync(process.execPath,[fileURLToPath(new URL('../examples/'+file+'.mjs',import.meta.url))]);
    const {failed,...counts}=JSON.parse(output);
    assert.deepEqual(failed,[]);
    for(const [pass,total] of Object.values(counts))assert.ok(total>0&&pass===total);
  }
});

test('a supplied column is evidence of membership, silence is not evidence of exclusion',()=>{
  const original=structuredClone(lists);
  const p=planReading(block);
  assert.equal(p.form,'seals');
  assert.equal(p.groups.status,'ready');
  assert.equal(p.groups.partitions.length,7);
  assert.deepEqual(hits(p.groups),['导出','批注','离线阅读']);
  assert.deepEqual(p.groups.items[2],{name:'导出',members:[0,1],positions:[2,2,null]});
  assert.deepEqual(hits(facts({lens:'together',include:[web,desk]})),['搜索','同步','导出']);
  assert.deepEqual(hits(facts({lens:'onlyIn',include:[desk,web]})),['导出']);
  assert.deepEqual(hits(facts({lens:'except',include:[desk],exclude:[web]})),['离线阅读','快捷键']);
  assert.deepEqual(hits(facts({lens:'atLeast',degree:2})),['搜索','同步','导出','批注','离线阅读']);
  assert.deepEqual(hits(facts({lens:'partial'})),['导出','批注','外链预览','离线阅读','快捷键','拍照识别']);
  const q=planReading(block,{lens:'member',member:'导出'});
  assert.deepEqual(q.selected,[0,1]);
  assert.equal(q.form,'weave');
  assert.deepEqual(readingEvidence(q,0).related,[1]);
  assert.match(readingEvidence(q,2).detail,/没有匹配项/);
  assert.equal(alternateReading(block,'lens').lens,'atLeast');
  const copy=groupBlock({lists,lens:'onlyIn',include:[web,desk]});
  const alt=alternateReading(copy,'lens');
  assert.equal(alt.lens,'together');
  assert.deepEqual(hits(alt.groups),['搜索','同步','导出']);
  assert.deepEqual(lists,original);
  assert.deepEqual(strict(block),[]);
  assert.deepEqual(compareLists(block.items.slice(0,2).map(r=>r.text)).items.filter(i=>i.group==='both').map(i=>i.name),hits(alt.groups));
});

test('the key encodes every required, excluded and unrestricted list even when the answers coincide',()=>{
  for(const [query,want] of [
    [{lens:'together',include:[desk,web]},['listed','listed','either']],
    [{lens:'onlyIn',include:[web,desk]},['listed','listed','unlisted']],
    [{lens:'except',include:[desk],exclude:[web]},['unlisted','listed','either']],
    [{lens:'except',include:[mobile,desk],exclude:[web]},['unlisted','listed','listed']],
    [{lens:'together',include:[desk]},['either','listed','either']],
    [{lens:'onlyIn',include:[mobile]},['unlisted','unlisted','listed']]
  ]){
    const p=planReading(block,query);
    assert.deepEqual(p.groups.conditions,want);
    assert.deepEqual(understand({question:readingPrompt(p,readingForms)}).reading?.groups,p.groups,p.question);
    const saved=readingBlock(p);
    assert.equal(saved.conditions,undefined);
    assert.equal(planReading(saved,{},true).groups.conditions,undefined);
    assert.equal(planReading(saved,{lens:'pairDifference',include:[desk,mobile]}).groups.conditions,undefined);
    assert.deepEqual(planReading(saved,{form:'seals'}).groups.conditions,want);
  }
  const sameAnswer=lists.map(({name,entries},i)=>({name,entries:i===2?['拍照识别']:entries}));
  const inclusive=facts({lens:'together',include:[web,desk]},sameAnswer);
  const exclusive=facts({lens:'onlyIn',include:[web,desk]},sameAnswer);
  assert.deepEqual(hits(inclusive),hits(exclusive));
  assert.notDeepEqual(inclusive.conditions,exclusive.conditions);
  assert.deepEqual(facts({lens:'onlyIn',include:[web,desk]},[lists[2],lists[0],lists[1]]).conditions,
    ['unlisted','listed','listed']);
  const noShared=planReading(groupBlock({lists:sameAnswer}));
  assert.match(noShared.summary,/没有共同列出/);
});

test('all 116 nonempty membership patterns from 3 to 6 lists survive permutations, queries and edits',()=>{
  let patterns=0,edits=0;
  for(let n=3;n<=6;n++){
    const names=Array.from({length:n},(_,j)=>'第'+(j+1)+'组');
    for(let mask=1;mask<2**n;mask++){
      const input=names.map((name,j)=>({name,entries:mask&(1<<j)?['共同','目标','标记'+j]:['标记'+j,'共同']}));
      const owners=names.filter((_,j)=>mask&(1<<j));
      for(const seq of [input,input.toReversed(),[...input.slice(1),input[0]]]){
        const cmp=compareGroups(seq);
        const item=cmp.items.find(t=>t.name==='目标');
        assert.deepEqual(item.members.map(j=>seq[j].name).sort(),owners);
        assert.deepEqual(item.positions,seq.map(l=>owners.includes(l.name)?1:null));
        const ids=cmp.partitions.flatMap(p=>p.items);
        assert.deepEqual(ids.sort((a,b)=>a-b),cmp.items.map((_,i)=>i));
        for(const part of cmp.partitions)for(const i of part.items){
          assert.deepEqual(part.members.map(j=>seq[j].name),seq.filter(l=>l.entries.includes(cmp.items[i].name)).map(l=>l.name));
        }
        for(const [lens,fn] of [['exactly',d=>d===owners.length],['atLeast',d=>d<=owners.length]]){
          for(let d=1;d<=n;d++)assert.equal(hits(compareGroups(seq,{lens,degree:d})).includes('目标'),fn(d));
        }
        assert.ok(hits(compareGroups(seq,{lens:'onlyIn',include:owners})).includes('目标'));
        for(let i=0;i<n;i++){
          const exclude=names[(i+1)%n];
          assert.equal(hits(compareGroups(seq,{lens:'except',include:[names[i]],exclude:[exclude]})).includes('目标'),
            owners.includes(names[i])&&!owners.includes(exclude));
        }
      }
      const base=groupBlock({lists:input,lens:'exactly',degree:owners.length});
      const before=structuredClone(base);
      for(const name of names){
        const remove=owners.includes(name);
        const turn=planReadingFollowUp(base,remove?'从'+name+'移除「目标」':'把「目标」加入'+name);
        assert.equal(turn.action,'apply');
        const edited=planReading(turn.spec.blocks[0]);
        assert.ok(!hits(edited.groups).includes('目标'));
        assert.deepEqual(edited.lines.filter((_,i)=>names[i]!==name),
          before.items.flatMap((r,i)=>names[i]!==name?[r.text]:[]));
        edits++;
      }
      assert.deepEqual(base,before);
      patterns++;
    }
  }
  assert.equal(patterns,116);
  assert.equal(edits,614);
});

test('unknowns, malformed lists and stale filters cannot produce a valid comparison',()=>{
  const bad=(name,entries)=>[...lists,{name,entries}];
  for(const input of [null,{},[],lists.slice(1),[...lists,...lists,lists[0]],bad(web,['投屏']),bad('新端',[]),
    bad('应用端',['另行通知']),bad('平板端',['待公布']),bad('盒子端',['音乐','音乐']),bad('影厅',['电影等人']),
    bad('应用端',['有问题，没列完']),bad('电视',[' 音乐']),bad('全屏',['...']),bad('播放器',['X'.repeat(25)]),
    bad('概览',Array.from({length:13},(_,i)=>'q'+i)),bad('云端',[4]),bad('云端',null)]){
    assert.equal(compareGroups(input),undefined);
    assert.equal(groupBlock({lists:input}),undefined);
  }
  for(const options of [{lens:'comparison'},{lens:'member'},{lens:'member',member:'云端'},{lens:'exactly',degree:0},
    {lens:'atLeast',degree:1.5},{lens:'atLeast',degree:4},{lens:'unique',degree:1},{lens:'onlyIn',include:[]},
    {lens:'onlyIn',include:'手机号'},{lens:'onlyIn',include:[mobile,mobile]},{lens:'onlyIn',include:[mobile,'电视端']},
    {lens:'except',include:[desk],exclude:[desk]},{lens:'except',include:[web]},
    {lens:'subsetOf'},{lens:'supersetOf',include:[desk,web]},{lens:'membership',include:[desk]},
    {lens:'pairDifference',include:[desk]},{lens:'pairDifference',include:[desk,web,mobile]},
    {lens:'pairDifference',include:[desk,web],exclude:[mobile]},{lens:'together',include:Array(1)},
    {lens:'together',include:[desk],exclude:[mobile]},{lens:'member',member:'导出',degree:2}]){
    assert.equal(facts(options),undefined);
    assert.equal(groupBlock({lists,...options}),undefined);
  }
  for(const options of [{lens:'source',form:'seals'},{lens:'partial',form:'arches'},{form:'transcript'},{id:''}])
    assert.equal(groupBlock({lists,...options}),undefined);
  for(const patch of [{expectedGroups:4},{expectedGroups:2},{expectedGroups:'3'},{degree:'2'},{origin:'draft'},
    {lens:'onlyIn',include:[web]},{exclude:[desk]},{form:'leaves'},{member:'搜索'},{lens:'source'}]){
    const bad={...block,...patch};
    assert.equal(planReading(bad),undefined);
    assert.ok(strict(bad).length);
  }
});

test('group names and exact member names round-trip with both drawings and private-safe preset links',()=>{
  const base=planReading(block);
  for(const target of [{lens:'member',member:'外链预览'},{lens:'onlyIn',include:[desk,mobile]},
    {lens:'membership'},{lens:'subsetOf',include:[mobile]},{lens:'supersetOf',include:[web]},
    {lens:'pairDifference',include:[desk,mobile]},{lens:'together',include:[desk,web]},{lens:'except',include:[desk],exclude:[web,mobile]},
    {lens:'except',include:[mobile,web],exclude:[desk]},{lens:'exactly',degree:1},
    {lens:'exactly',degree:3},{lens:'atLeast',degree:2},{lens:'partial'},{lens:'allGroups'},{lens:'unique'}]){
    for(const form of ['seals','weave']){
      const p=planReading(block,{...target,form});
      const saved=readingBlock(p,'keep');
      assert.equal(saved.id,'keep');
      assert.deepEqual(strict(saved),[]);
      assert.deepEqual(planReading(saved),p);
      const fresh=understand({question:readingPrompt(p,readingForms)}).reading;
      assert.deepEqual(fresh?.groups,p.groups,p.question);
      assert.equal(fresh.form,form);
      for(const alt of [false,true]){
        const scene=readingScene(p,alt);
        assert.match(scene,/^[a-z0-9-]{1,52}$/);
        const opened=planReading(block,readingRoute(scene+'-forms',base));
        assert.deepEqual(opened,p);
      }
    }
  }
  for(const id of ['exactly-weave-d4','allgroups-weave-d3','member-seals-m45','except-seals-i12x2',
    'except-seals-i12','pairdifference-weave-i1','pairdifference-weave-i123','together-seals-i6','onlyin-weave-i00','onlyin-weave-i11','source-seals','exactly-seals-d3-write'])
    assert.equal(readingRoute(id,base),undefined);
});

test('a new group refines previous matches. Dropping a required name needs clarification',()=>{
  const q=planReadingFollowUp(block,'补充「平板端：搜索、批注、导出、分屏」');
  const four=q.spec.blocks[0];
  assert.equal(q.action,'apply');
  assert.equal(four.expectedGroups,4);
  assert.equal(four.id,'features');
  assert.deepEqual(hits(planReading(four).groups),['离线阅读']);
  const byName=planReadingFollowUp(block,'哪些功能只在网页端和桌面端？');
  const edit=planReadingFollowUp(byName.spec.blocks[0],'把「导出」加入手机端');
  assert.deepEqual(planReading(edit.spec.blocks[0]).groups.matches,[]);
  const invalid=planReadingFollowUp(byName.spec.blocks[0],'把第一行改成「改名：搜索、导出」');
  assert.equal(invalid.action,'clarify');
  const focus=planReadingFollowUp(block,'「快捷键」出现在哪些组？');
  assert.equal(planReadingFollowUp(focus.spec.blocks[0],'从桌面端移除「快捷键」').action,'clarify');
  assert.equal(planReadingFollowUp(block,'补充「平板端：待公布」').action,'clarify');
  assert.equal(planReadingFollowUp(block,'补充「网页端：搜索」').action,'clarify');
});

test('a host can deliver a reading beside prose and the original request determines the scope',()=>{
  const text={type:'text',text:'仅核对清单。'};
  const source={blocks:[block,text]};
  const snapshot=structuredClone(source);
  const answer=planAnswer(source,{question:'网页端和桌面端都列出了哪些功能？'});
  assert.deepEqual(hits(answer.decision.reading.groups),['搜索','同步','导出']);
  assert.equal(answer.spec.blocks[0].id,'features');
  assert.deepEqual(answer.spec.blocks[1],text);
  const gap=planAnswer(source,{question:'桌面端和电视端都列出了哪些功能？'});
  assert.deepEqual(gap.spec.blocks,[text]);
  const other=groupBlock({lists:lists.map(l=>({...l,entries:['扫描']})),id:'keep'});
  const actual=planAnswer({blocks:[text,other]},{question:materials.groups.text+'\n'+materials.groups.task});
  assert.deepEqual(hits(actual.decision.reading.groups),['导出','批注','离线阅读']);
  assert.equal(actual.spec.blocks[1].id,'keep');
  assert.deepEqual(actual.spec.blocks[0],text);
  assert.deepEqual(source,snapshot);
});

test('each closed row contributes its marks immediately but no highlight or claim precedes commit',()=>{
  for(const form of ['weave','seals']){
    const final=groupBlock({lists,form,lens:'member',member:'拍照识别'});
    const raw=JSON.stringify(final);
    for(let n=1;n<=raw.length;n++){
      const prefix=raw.slice(0,n);
      const part=normalizeBlock(parsePartialJson(prefix),true);
      const p=part&&planReading(part,{},true);
      const count=(prefix.match(/"}/g)??[]).length;
      if(count===0){assert.equal(p,undefined);continue}
      assert.equal(p.lines.length,count);
      assert.equal(p.groups.status,'pending');
      assert.deepEqual(p.groups.relations,[]);
      assert.deepEqual(p.groups.listMatches,[]);
      assert.equal(p.groups.regions,undefined);
      assert.deepEqual(p.groups.matches,[]);
      assert.equal(p.summary,'');
      assert.equal(p.form,form);
      assert.equal(readingBlock(p),undefined);
      const html=REGISTRY.get('reading').render(part,{live:true});
      assert.equal((html.match(/data-record=/g)??[]).length,new Set(lists.slice(0,count).flatMap(l=>l.entries)).size);
      assert.doesNotMatch(html,/data-hit|data-original|data-note|tabindex|<strong>/);
    }
    const full=planReading(final);
    assert.equal(full.groups.status,'ready');
    assert.deepEqual(hits(full.groups),['拍照识别']);
  }
});

test('all 32,406 families over three and four nonempty sets classify each pair and only enclose laminar sets',()=>{
  // Collapse names with identical owners. Each remaining membership mask
  // may be present or absent. This enumerates every distinct arrangement.
  let checked=0;
  for(const n of [3,4]){
    const masks=Array.from({length:(1<<n)-1},(_,i)=>i+1);
    const choices=Array.from({length:n},(_,i)=>masks.reduce((flags,m,j)=>m&(1<<i)?flags|(1<<j):flags,0));
    for(let arrangement=1;arrangement<1<<masks.length;arrangement++){
      const colors=choices.map(c=>c&arrangement);
      if(colors.includes(0))continue;
      const input=colors.map((flags,j)=>({name:'组'+j,entries:masks.flatMap((m,i)=>flags&(1<<i)?['项'+m]:[])}));
      const result=compareGroups(input,{lens:'containment'});
      assert.equal(result.relations.length,n*(n-1)/2);
      let partial=false,strict=false;
      for(const {left,right,kind,common,leftOnly,rightOnly} of result.relations){
        const a=colors[left],b=colors[right],both=a&b;
        const expected=a===b?'equal':!both?'disjoint':both===a?'subset':both===b?'superset':'overlap';
        partial||=expected==='overlap';strict||=expected==='subset'||expected==='superset';
        assert.equal(kind,expected);
        const flags=ids=>ids.reduce((c,i)=>c|(1<<(Number(result.items[i].name.slice(1))-1)),0);
        assert.equal(flags(common),both);
        assert.equal(flags(leftOnly),a&~b);
        assert.equal(flags(rightOnly),b&~a);
      }
      assert.equal(!!result.regions,strict&&!partial);
      if(result.regions){
        const found=new Set();
        let headings=0;
        const visit=(region,ancestors=0)=>{
          const owners=region.lists.reduce((code,i)=>code|1<<i,ancestors);
          headings+=region.lists.length;
          for(const i of region.items){
            assert.equal(found.has(i),false);
            assert.equal(result.items[i].name,'项'+owners);
            found.add(i);
          }
          for(const child of region.children)visit(child,owners);
        };
        for(const root of result.regions)visit(root);
        assert.equal(found.size,result.items.length);
        assert.equal(headings,n);
      }
      checked++;
    }
  }
  assert.equal(checked,32406);
});

test('true nesting can be edited into an intersection without changing the question',()=>{
  const input=[
    {name:'入门版',entries:['检索','批注']},
    {name:'编辑版',entries:['检索','批注','投稿']},
    {name:'审阅版',entries:['审阅']},
    {name:'团队版',entries:['检索','批注','投稿','审阅']}
  ];
  const b=groupBlock({lists:input,lens:'containment'});
  const p=planReading(b);
  assert.equal(p.form,'nest');
  assert.deepEqual(p.selected,[0,1,2,3]);
  assert.deepEqual(readingEvidence(p,0).related,[1,3]);
  assert.deepEqual(readingEvidence(p,1).related,[0,3]);
  const pending=planReading({...b,form:'nest'}, {},true);
  assert.equal(pending.form,'weave');
  assert.deepEqual(pending.groups.relations,[]);
  const copy=readingBlock(p);
  assert.equal(copy.form,'nest');
  const link=readingScene(p,false);
  assert.deepEqual(planReading(b,readingRoute(link,p)),p);
  for(const view of [{lens:'exactly',degree:2},{lens:'member',member:'检索'},{lens:'unique'},{lens:'containment'}]){
    const plan=planReading(b,{...view,form:'nest'});
    const q=readingPrompt(plan,readingForms);
    assert.deepEqual(understand({question:q}).reading,plan);
    const alternate=alternateReading(readingBlock(plan),'form');
    assert.deepEqual(alternate.groups,plan.groups);
    assert.equal(alternate.summary,plan.summary);
  }
  const edited=planReadingFollowUp(copy,'把「批注」加入审阅版');
  assert.equal(edited.action,'apply');
  const after=planReading(edited.spec.blocks[0]);
  assert.equal(after.lens,'containment');
  assert.equal(after.form,'weave');
  assert.ok(!after.forms.includes('nest'));
  assert.match(after.recommendation.reason,/交叉/);
  assert.equal(groupBlock({lists:after.groups.lists,lens:'containment',form:'nest'}),undefined);
  assert.equal(planReading(edited.spec.blocks[0],{form:'nest'}),undefined);
  assert.equal(planReadingFollowUp(edited.spec.blocks[0],'换成嵌套色块').action,'clarify');
  assert.deepEqual(planReading(copy),p);
});

test('a text-only host renders complete named enumerations and leaves unsupported prose alone',async()=>{
  const {previewPlanner}=await import('../dist/answer.js');
  const question=materials.groups.task,answer=materials.groups.text;
  const text=s=>({blocks:[{type:'text',id:'raw',text:s}]});
  for(const [q,expected] of [[question,'exactly'],['「批注」属于哪些组？','member'],
    ['网页端有，桌面端没有的有哪些？','except'],['三组的交集是什么？','allGroups'],
    ['有哪些包含关系？','containment']]){
    const d=understand({question:q,answer});
    assert.equal(d.source,'answer',q);
    assert.equal(d.reading.lens,expected);
    const view=planAnswer(text(answer),{question:q});
    assert.deepEqual(view.spec.blocks[0],text(answer).blocks[0]);
    assert.equal(view.spec.blocks[1].subject,'groups');
  }
  const show=previewPlanner({question});
  for(let i=1;i<=answer.length;i++){
    const body=answer.slice(0,i);
    const rows=body.split('\n').slice(0,-1);
    const next=show(text(body));
    assert.deepEqual(next.blocks[0],text(body).blocks[0]);
    assert.equal(next.blocks.length,rows.length?2:1);
    if(!rows.length)continue;
    const p=planReading(next.blocks[1],{},true);
    assert.deepEqual(p.lines,rows);
    assert.equal(p.form,'weave');
    assert.equal(p.summary,'');
    assert.deepEqual(p.groups.matches,[]);
  }
  const last=show(text(answer+'\n'));
  assert.equal(planReading(last.blocks[1],{},true).groups.items.length,8);
  const short=text('甲组：阿宁、小乔\n乙组：阿宁\n');
  const pending=planReading(show(short).blocks[1],{},true);
  assert.equal(pending.groups.status,'pending');
  assert.deepEqual(pending.groups.matches,[]);
  assert.equal(pending.summary,'');
  assert.deepEqual(planAnswer(short,{question}).spec,short);
  for(const bad of [answer+'\n以上为示例。','资料如下\n'+answer,answer.replace('批注','待公布'),
    answer+'\n平板端：',answer.replace('搜索','未知项'),
    '甲：我先走了，明天见\n乙：明天见！\n丙：回头聊。']){
    const input=text(bad);
    assert.deepEqual(planAnswer(input,{question}).spec,input);
    assert.deepEqual(show(text(bad+'\n')),text(bad+'\n'));
  }
  for(const q of ['只用文字告诉我哪些项恰好在两组。','手机端为何没有这个功能？','为什么存在交集？']){
    const input=text(answer+'\n');
    assert.deepEqual(planAnswer(input,{question:q}).spec,input);
    assert.deepEqual(previewPlanner({question:q})(input),input);
  }
});

test('only the two named columns vote on the bilateral difference',()=>{
  const pair=groupBlock({lists,lens:'pairDifference',include:[web,desk]});
  const expected=['批注','外链预览','离线阅读','快捷键'];
  const p=planReading(pair);
  assert.deepEqual(hits(p.groups),expected);
  assert.deepEqual(p.selected,[0,1]);
  assert.deepEqual(readingEvidence(p,0).related,[1]);
  assert.match(readingEvidence(p,2).detail,/仅供参照/);
  for(const entry of ['导出','外链预览','快捷键']){
    const change=planReadingFollowUp(pair,'把「'+entry+'」加入手机端');
    assert.equal(change.action,'apply');
    assert.deepEqual(hits(planReading(change.spec.blocks[0]).groups),expected);
  }
  const from=planReadingFollowUp(block,'网页端和桌面端有什么区别？');
  assert.equal(from.action,'inspect');
  assert.deepEqual(hits(planReading(from.spec.blocks[0]).groups),expected);
  const saved=readingBlock(p);
  saved.include.pop();
  assert.deepEqual(p.groups.query.include,[web,desk]);
  assert.equal(planReading({...block,degree:3},{lens:'atLeast'}).groups.query.degree,3);
});

test('literal numeric headings, ordinal references and membership counts have distinct meanings',()=>{
  const input='一组：杏、梅、联网搜索\n二组：杏、李、联网搜索\n三组：杏、枣、梅\n';
  const ask=q=>understand({question:input+q});
  for(const q of ['三组的交集是什么？','这三组都列出了哪些项？','恰好出现在三组的人有哪些？','哪些项至少出现在三组？'])
    assert.deepEqual(hits(ask(q).reading.groups),['杏'],q);
  for(const q of ['一组和三组共有的有哪些？','第一组和第三组的交集？','「一组」和「三组」都列出了哪些项？'])
    assert.deepEqual(hits(ask(q).reading.groups),['杏','梅'],q);
  assert.deepEqual(hits(ask('「三组」独有的有哪些？').reading.groups),['枣']);
  assert.equal(ask('三组独有的有哪些？').action,'clarify');
  assert.equal(ask('「联网搜索」出现在哪两组？').reading.groups.query.member,'联网搜索');
  assert.equal(ask('「联网搜索」出现在哪三组？').action,'clarify');
  const numbered='第三组：甲、乙\n第一组：丙、乙\n第二组：甲、丁\n';
  assert.equal(understand({question:numbered+'第一组和第二组的交集？'}).action,'clarify');
  assert.deepEqual(hits(understand({question:numbered+'「第一组」与「第二组」的交集？'}).reading.groups),[]);
});

test('the literal text transport preserves six full sets and never treats a JSON string as an instruction',async()=>{
  const {startStream}=await import('../dist/stream.js');
  const {previewPlanner}=await import('../dist/answer.js');
  const q={question:'六组共有的项目有哪些？'};
  const lists=Array.from({length:6},(_,j)=>'组别'+(j+1)+'：'+
    Array.from({length:12},(_,i)=>'跨平台收集信息第'+(i+1)+'号').join('、'));
  const answer=lists.join('\r\n');
  assert.ok(lists.every(s=>s.length<=160)&&answer.length>800);
  const {requestAnimationFrame:frame,cancelAnimationFrame:stop}=globalThis;
  globalThis.requestAnimationFrame=()=>1;
  globalThis.cancelAnimationFrame=()=>{};
  try{
    const stages=[],finals=[];
    const preview=previewPlanner(q);
    const start=(opts={})=>startStream(null,{
      preview:spec=>stages.push(preview(spec)),close:page=>finals.push(page)
    },{format:'text',...opts});
    for(const blank of ['', ' \t\n']){
      const empty=start();
      empty.write(blank);empty.flush();
      assert.equal(stages.length,0);
      assert.equal(empty.finish(),null);
      assert.equal(finals.at(-1),null);
    }
    const stream=start();
    for(const [i,list] of lists.entries()){
      stream.write(list);stream.flush();
      const prev=stages.at(-1).blocks[1];
      if(!i)assert.equal(prev,undefined);
      else assert.equal(planReading(prev,{},true).lines.length,i);
      if(i<5)stream.write('\r\n');
    }
    const done=stream.finish();
    assert.equal(done.spec.blocks[0].text,answer);
    const p=planAnswer(done.spec,q).decision.reading;
    assert.equal(p.groups.lists.length,6);
    assert.equal(p.groups.matches.length,12);
    assert.deepEqual(p.lines,lists);
    assert.deepEqual(done.warnings,[]);
    const literal=JSON.stringify({blocks:[block]})+'\n引号 " 和反斜杠 \\，书名《A&B》';
    const single=start();
    single.write(literal);
    assert.deepEqual(single.finish().spec.blocks,[{type:'text',text:literal}]);
    const short=start({maxChars:3});
    short.write('前三字');
    assert.throws(()=>short.write('溢'),RangeError);
    assert.ok(short.closed);
    assert.equal(finals.at(-1),null);
    assert.throws(()=>start().finish('字'.repeat(6001)),RangeError);
    assert.equal(finals.at(-1),null);
    assert.throws(()=>start().finish({blocks:[block]}),TypeError);
    assert.throws(()=>start().write(123),TypeError);
    const retry=start();
    retry.write('旧稿');
    retry.retry();
    retry.write('新');
    assert.equal(retry.finish('修订稿').spec.blocks[0].text,'修订稿');
    const signal=new AbortController(),aborted=start({signal:signal.signal});
    aborted.write(answer);signal.abort();
    assert.equal(aborted.finish(),null);
    assert.equal(finals.at(-1),null);
    const structured=start({format:'json'});
    structured.write(JSON.stringify({blocks:[block]}));
    assert.equal(structured.finish().spec.blocks[0].subject,'groups');
  }finally{
    if(frame)globalThis.requestAnimationFrame=frame;else delete globalThis.requestAnimationFrame;
    if(stop)globalThis.cancelAnimationFrame=stop;else delete globalThis.cancelAnimationFrame;
  }
});
