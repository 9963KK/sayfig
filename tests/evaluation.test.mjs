import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evaluate,startEvaluation,planReading,planComposition,readStructure,validateSpec,
  readingFromQuestion,readingForms,materialBlock} from 'sayfig';
import {evaluations} from '../demo/catalog/evaluation-sets.mjs';
import {checks,readingPrompt} from '../demo/catalog/readings.mjs';

const set=evaluations.options;
const fixed=()=>startEvaluation(set,()=>.1);
const item=(set,id)=>set.items.find(x=>x.id===id);
function answer(s,choice,ms=null,reasons){
  s.responses.push({choice,ms,...(reasons?{reasons}:{})});
  return evaluate(set,s);
}
function fill(accurate,choices){
  const s=fixed();
  let r=evaluate(set,s);
  for(let i=0;i<8;i++){
    const step=r.next;
    const q=item(set,step.id);
    r=step.kind==='compare'?answer(s,choices[r.votes.length]):
      answer(s,accurate.includes(step.form)?q.answer:null,100+i);
  }
  return {s,r};
}

test('each reader sees two balanced blocks, two independent left/right pairs and a distinct check',()=>{
  const seen=new Set();
  for(let seed=1;seed<=200;seed++){
    let n=seed*131;
    const s=startEvaluation(set,()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/2**32));
    const ids=[],read=[],pairs=[];
    for(let i=0;i<9;i++){
      const r=evaluate(set,s);
      const step=r.next;
      ids.push(step.id);
      assert.equal(step.kind,i===8?'check':i%4===3?'compare':'read');
      if(step.kind==='compare'){
        pairs.push(step.forms);
        answer(s,'doors',null,['balance','space']);
      }else{
        read.push(step.form);
        answer(s,item(set,step.id).answer,150);
      }
    }
    assert.equal(new Set(ids).size,9);
    assert.equal(ids.at(-1),set.items[8].id);
    assert.deepEqual(new Set(read.slice(0,3)),new Set(['text',...set.forms]));
    assert.deepEqual(new Set(read.slice(3,6)),new Set(read.slice(0,3)));
    assert.ok(read.slice(0,3).every((x,i)=>read[i+3]!==x));
    assert.deepEqual(pairs[0],pairs[1].slice().reverse());
    seen.add(ids[3]+pairs[0][0]);
  }
  assert.equal(seen.size,4);
});

test('all accuracy and preference patterns keep misread or unverified forms out of recommendations',()=>{
  const modes=[...set.forms,'text'];
  const prefs=[...set.forms,'tie','neither',null];
  const reached=new Set();
  for(let bits=0;bits<8;bits++)for(const a of prefs)for(const b of prefs){
    const reliable=modes.filter((_,i)=>bits&(1<<i));
    const {s,r}=fill(reliable,[a,b]);
    reached.add(r.outcome);
    assert.equal(r.recommendation,undefined);
    assert.equal(r.rows.length,6);
    assert.equal(r.votes.length,2);
    if(!r.next){
      assert.equal(r.candidate,undefined);
      assert.throws(()=>answer(s,null),RangeError);
      continue;
    }
    const q=item(set,r.next.id);
    assert.equal(r.next.kind,'check');
    assert.ok(reliable.includes(r.candidate));
    if(reliable.length>1&&r.candidate!=='text'){
      assert.equal(r.candidate,a);
      assert.equal(r.candidate,b);
    }
    if(a==='neither'&&b==='neither')assert.equal(r.candidate,'text');
    for(const choice of [q.answer,q.choices.find(x=>x!==q.answer),null]){
      const previous=JSON.stringify(s);
      const report=answer(structuredClone(s),choice,5000);
      assert.equal(JSON.stringify(s),previous);
      assert.equal(report.recommendation,choice===q.answer?r.candidate:undefined);
      assert.equal(report.outcome,choice===q.answer?'accepted':'rejected');
      assert.deepEqual(report.measures,r.measures);
      assert.deepEqual(report.rows,r.rows);
      assert.equal(report.check.id,q.id);
      assert.equal(report.next,undefined);
    }
  }
  assert.deepEqual(reached,new Set(['insufficient','conflict','check']));
  assert.equal(fill(['text'],['doors','doors']).r.candidate,'text');
  assert.equal(fill(['matrix','text'],['doors','doors']).r.outcome,'conflict');
  assert.equal(fill(['matrix','doors','text'],['doors','matrix']).r.outcome,'insufficient');
});

test('an incorrect answer never improves speed and an unseen check never improves the calibration rate',()=>{
  const s=fixed();
  for(let i=0;i<8;i++){
    const {next}=evaluate(set,s);
    const q=item(set,next.id);
    if(next.kind==='compare')answer(s,'doors',null,['color']);
    else if(i<3)answer(s,q.answer,next.form==='matrix'?null:1000);
    else if(next.form==='text')answer(s,q.choices.find(x=>x!==q.answer),10);
    else answer(s,q.answer,500);
  }
  const before=evaluate(set,s);
  assert.deepEqual(before.measures.map(x=>x.medianMs),[750,500,1000]);
  const serial=JSON.stringify(s);
  const restored=JSON.parse(serial);
  const result=evaluate(set,restored);
  result.votes[0].reasons.push('shape');
  assert.equal(JSON.stringify(restored),serial);
  assert.equal(result.candidate,'doors');
  const report=answer(s,null);
  assert.equal(report.outcome,'rejected');
  assert.deepEqual(report.measures,before.measures);
});
test('replaying a record checks the revision, slots, permitted responses and answer key',()=>{
  const s=fixed();
  for(const invalid of [{revision:'old'},{task:'tree'},{first:2},{forms:s.forms.slice(0,3).concat(s.forms.slice(0,3))},
    {order:s.order.slice(1)},{pairs:s.order.slice(0,2)},{responses:[{choice:'typo',ms:42}]},
    {responses:[{choice:null,ms:-1}]},{responses:[{choice:null,ms:Infinity}]}])
    assert.throws(()=>evaluate(set,{...s,...invalid}),RangeError);
  for(const invalid of [{forms:['tie','abc']},{forms:['matrix','matrix']},
    {items:set.items.slice(0,8)},{items:set.items.map(x=>({...x,answer:'invented'}))},
    {items:set.items.map(x=>({...x,id:'a'}))}])
    assert.throws(()=>startEvaluation({...set,...invalid}),RangeError);
  assert.throws(()=>startEvaluation(set,()=>1),RangeError);
  for(let i=0;i<3;i++)answer(s,null);
  for(const tags of [['spam'],['color','color']])
    assert.throws(()=>answer(structuredClone(s),'tie',null,tags),RangeError);
  assert.throws(()=>answer(structuredClone(s),null,null,['space']),RangeError);
});

function checkTask(task,x){
  const {block,answer,lines}=x;
  if(task==='change'){
    const max=Math.max(...block.items.map(v=>v.value));
    assert.deepEqual(block.items.filter(v=>v.value===max).map(i=>i.label),[answer]);
    assert.deepEqual(lines,block.items.map(i=>i.label+'  '+(i.value>0?'+':'')+i.value+' 件'));
  }else if(block.subject==='groups'){
    assert.deepEqual(block.items.map(i=>i.text),lines);
    const data=lines.map(line=>line.split('：')).map(([h,s])=>[h,s.split('、')]);
    const owners=name=>data.filter(([,ns])=>ns.includes(name)).map(([h])=>h);
    if(task==='groupnest'){
      const terms=new Map(data);
      const options=x.choices.filter(c=>terms.get(c).every(s=>terms.get(x.anchor).includes(s)));
      assert.deepEqual(options,[answer]);
      assert.ok(planReading(block).groups.regions);
      return;
    }else if(task==='groupmember'){
      assert.equal(owners(block.member).join('、'),answer);
      assert.equal(owners(block.member).length,2);
    }else{
      const found=x.choices.filter(c=>{
        const names=owners(c);
        return task==='groups'?names.length===2:
          names.includes(block.include[0])&&!names.includes(block.exclude[0]);
      });
      assert.deepEqual(found,[answer]);
      if(task==='groups')assert.deepEqual(x.choices.map(x=>owners(x).length).sort(),[1,2,3]);
    }
    const g=planReading(block).groups;
    assert.ok(g.matches.map(i=>g.items[i].name).includes(block.member??answer));
  }else if(task==='sources'){
    assert.deepEqual(block.items.map(i=>i.text),lines);
    const latest=new Map();
    for(const [i,s] of lines.entries()){
      const [,source,old,next]=/^(.*?)更正：.+?从(.+)改为(.+)。$/u.exec(s)??[];
      if(source){
        assert.equal(latest.get(source),old);
        latest.set(source,next);
        assert.equal(i,3);
      }else{
        const [,name,value]=/^(.+?)：.+?为(.+)。$/u.exec(s);
        assert.equal(latest.has(name),false);
        latest.set(name,value);
      }
    }
    assert.equal(latest.size,3);
    const distinct=[...latest].filter(([,v])=>[...latest.values()].filter(w=>w===v).length===1);
    assert.deepEqual(distinct.map(([k])=>k),[answer]);
    const comp=planReading(block).sources;
    assert.equal(comp.rows[comp.outlier].source,answer);
    assert.ok(x.proof.includes(latest.get(answer)));
  }else if(task==='rates'){
    assert.deepEqual(block.items.map(i=>i.text),lines);
    const samples=lines.map(s=>{
      const [,name,base,count]=/^(.+)：(\d+) 人访问，(\d+) 人下单。$/u.exec(s);
      return {name,ratio:Number(count)/Number(base)};
    });
    const best=Math.max(...samples.map(s=>s.ratio));
    assert.deepEqual(samples.filter(s=>s.ratio===best).map(s=>s.name),[answer]);
    assert.ok(x.proof.includes(Math.round(best*100)+'%'));
    assert.deepEqual(planReading(block).rates.leaders.rate,[samples.findIndex(s=>s.name===answer)]);
  }else if(task==='lists'){
    assert.deepEqual(block.items.map(i=>i.text),lines);
    const [one,two]=lines.map(line=>line.slice(0,-1).split('：'));
    const [a,b]=one[0]===x.side?[one,two]:[two,one];
    assert.equal(a[0],x.side);
    const lhs=a[1].split('、'),rhs=b[1].split('、');
    const exclusive=(l,r)=>x.choices.filter(s=>l.includes(s)&&!r.includes(s));
    assert.deepEqual(exclusive(lhs,rhs),[answer]);
    assert.equal(exclusive(rhs,lhs).length,1);
    assert.equal(x.choices.filter(s=>lhs.includes(s)&&rhs.includes(s)).length,1);
    assert.ok(x.question.includes(x.side));
  }else if(task==='schedule'||task==='options'){
    assert.deepEqual(block.items.map(i=>i.text),lines);
    const p=planReading(block);
    if(task==='options'){
      const unresolved=p.options.filter(o=>o.checks.find(c=>c.term===x.term)?.state==='unknown');
      assert.deepEqual(unresolved.map(o=>o.name),[answer]);
    }else{
      assert.ok(p.rain);
      const pairs=p.shared.map(s=>s.rows.map(i=>p.events[i].name).join('和'));
      assert.deepEqual(pairs,answer==='没有这样的两场'?[]:[answer]);
      if(p.shared.length)assert.ok(x.proof.includes(p.shared[0].place));
    }
  }else{
    const g=readStructure(block),label=id=>g.nodes.find(n=>n.id===id).label;
    const edges=g.edges.map(e=>[label(e.from),label(e.to),e.label]);
    if(task==='flow'){
      const match=edges.filter(([,,l])=>l===x.branch);
      assert.deepEqual(match.map(e=>e[1]),[answer]);
      assert.ok(x.question.includes(match[0][0]));
      assert.ok(lines.some(l=>l.includes(x.branch+'时转到'+x.answer)));
    }else if(task==='tree'){
      const [parent]=edges.find(([,to])=>to===x.member);
      assert.deepEqual(edges.filter(([a,b])=>a===parent&&b!==x.member).map(e=>e[1]),[answer]);
      assert.ok(lines.some(l=>[answer,x.member,parent].every(t=>l.includes(t))));
    }else{
      assert.deepEqual(edges.filter(([a])=>a===x.subject).map(e=>e[1]),[answer]);
      assert.deepEqual(lines,edges.map(([a,b,l])=>a+l+b+'。'));
      assert.ok(g.edges.every(e=>e.directed!==false));
    }
  }
}
test('thirteen practical judgements have distinct, independently keyed sources, readable with either real rendering plan',()=>{
  assert.deepEqual(Object.keys(evaluations).sort(),['change','flow','groupdiff','groupmember','groupnest','groups','lists','network','options','rates','schedule','sources','tree']);
  for(const [task,set] of Object.entries(evaluations)){
    startEvaluation(set);
    const all=[...set.items,set.example];
    assert.equal(new Set(all.map(x=>JSON.stringify(x.lines))).size,10);
    for(const x of all){
      assert.ok(x.choices.includes(x.answer));
      assert.deepEqual(validateSpec({blocks:[x.block]},{strict:true}),[]);
      checkTask(task,x);
      for(const form of set.forms){
        if(x.block.type==='reading')assert.equal(planReading(x.block,{form}).form,form);
        else{
          const p=planComposition(x.block,{style:form,...(task==='change'?{task}:{})});
          assert.equal(p.applied,form);
          assert.deepEqual(p.selected,[]);
        }
      }
    }
  }
});
test('a discussion of meaning is not implicitly turned into counts. Explicit literal checks still work',()=>{
  for(const end of ['「灯」这个意象是什么意思？','这段文字是如何首尾呼应的？','这段的叙事节奏如何？','为什么要讲故事？',
    '「灯」这个意象反复出现有什么作用？','「灯」反复出现有什么含义？','这段话的叙事节奏如何？','为什么句子长短不一？']){
    assert.equal(readingFromQuestion('她出门时，灯还亮着。雨停了。回头看，窗里只剩一小格灯光。'+end),undefined);
  }
  const p=readingFromQuestion(checks.passage.text+'「登记」在哪几句出现？');
  assert.deepEqual(planReading(p.block).selected,[0,2]);
  for(const [subject,d] of Object.entries(checks)){
    const b=materialBlock({...d,subject,...(subject==='passage'?{lens:'source',motif:'登记'}:
      {lens:d.lens??(subject==='options'?'gaps':'venue')})});
    const a=planReading(b);
    const roundtrip=readingFromQuestion(readingPrompt(a,readingForms));
    assert.deepEqual(planReading(roundtrip.block).lines,a.lines);
    assert.equal(planReading(roundtrip.block).lens,a.lens);
  }
});

test('embedded and follow-up questions preserve the same dependency edges and venue assumptions',async()=>{
  const {understand,planStructureQuery,planReadingFollowUp}=await import('sayfig');
  const {alternatives}=await import('../demo/catalog/structures.mjs');
  const {prompt}=alternatives.network;
  const reference=understand({question:prompt}).block;
  for(const [query,edges] of [['订单服务直接依赖哪些服务？',[0,1]],['谁依赖风控服务？',[3]],
    ['哪些服务直接依赖账户服务？',[4]],['订单服务直接和间接依赖哪些服务？',[0,1,2,3,4]]]){
    const answer=understand({question:prompt+query});
    assert.equal(answer.action,'render');
    assert.deepEqual(answer.block,reference);
    assert.deepEqual(planStructureQuery(answer.block,query).trace.edges,edges);
  }
  for(const q of ['不存在的服务直接依赖哪些服务？','订单服务是否依赖未知服务？','谁依赖未登记服务？'])
    assert.equal(understand({question:prompt+q}).action,'clarify');
  const direct=understand({question:'画出服务依赖图。订单服务直接依赖库存服务和支付服务。支付服务依赖风控服务。订单服务直接依赖哪些服务？'});
  assert.deepEqual(direct.block.nodes.map(n=>n.label),['订单服务','库存服务','支付服务','风控服务']);
  assert.equal(understand({question:'画出服务依赖图。订单服务间接依赖账户服务。'}).action,'clarify');
  const rain=materialBlock({...checks.schedule,subject:'schedule',lens:'venue'});
  const plan=planReading(rain);
  assert.equal(plan.shared.length,1);
  const dry=planReadingFollowUp(rain,checks.schedule.example);
  assert.equal(dry.action,'inspect');
  assert.equal(dry.spec.blocks[0].lens,'originalVenue');
  assert.deepEqual(planReading(dry.spec.blocks[0]).shared,[]);
  assert.deepEqual(dry.spec.blocks[0].items,rain.items);
});

test('all four comparison tasks lead back to the keyed choice through the public reading API',()=>{
  let checked=0;
  for(const task of ['groups','groupdiff','groupmember','groupnest']){
    for(const t of evaluations[task].items){
      // Remove the reference to the three multiple-choice options when
      // sending the open question. Compare against those options below.
      const question=task==='groups'?'哪些项恰好出现在两组？':t.question;
      const prompt=t.lines.join('\n')+'\n'+question;
      const parsed=readingFromQuestion(prompt);
      assert.equal(parsed?.block.subject,'groups',prompt);
      const plan=planReading(parsed.block);
      const data=plan.groups;
      let choices;
      if(task==='groupnest'){
        assert.equal(plan.lens,'subsetOf');
        assert.deepEqual(data.query.include,[t.anchor]);
        choices=data.listMatches.map(i=>data.lists[i].name);
      }else if(task==='groupmember'){
        assert.equal(plan.lens,'member');
        const item=data.items[data.matches[0]];
        choices=[item.members.map(j=>data.lists[j].name).join('、')];
      }else{
        assert.equal(plan.lens,task==='groups'?'exactly':'except');
        choices=data.matches.map(i=>data.items[i].name);
      }
      assert.deepEqual(t.choices.filter(x=>choices.includes(x)),[t.answer],prompt);
      checked++;
    }
  }
  assert.equal(checked,36);
});
