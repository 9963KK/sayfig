#!/usr/bin/env node
// Offline evaluation of the built package: no model, network, browser or key.
//   npm run build && node evals/run.mjs [--suite name] [--id text] [--gaps] [--json] [--strict]
//   node evals/run.mjs --lint          check how every case is written, offline and live
// A case states what a reader or integrator needs. When the package does not do
// that yet, the case carries a "gap" note and counts as a known gap, not a pass.
import {parseArgs} from 'node:util';
import {plain,at,failures,assertionProblems,commonProblems} from './lib/assert.mjs';
import {load} from './lib/cases.mjs';

const {values:options}=parseArgs({options:{suite:{type:'string',multiple:true},id:{type:'string'},gaps:{type:'boolean'},
  json:{type:'boolean'},strict:{type:'boolean'},lint:{type:'boolean'}}});
const offlineKeys=['id','tags','why','gap','fn','args','steps','expect'];
const liveKeys=['id','tags','why','gap','question','history','turns','search','expect','repeats','minPassRate'];
const liveRoots=['reply','final','searched','sources'];
const call=step=>['fn','method','new'].filter(k=>typeof step?.[k]==='string');

function offlineProblems(c,suite,api){
  const problems=commonProblems(c,suite,offlineKeys);
  if((c.fn===undefined)===(c.steps===undefined))problems.push('use either fn with args, or steps');
  const steps=c.steps??[{fn:c.fn,args:c.args}];
  if(!Array.isArray(steps)||!steps.length)return [...problems,'steps must be a non-empty array'];
  const names=[];
  steps.forEach((step,i)=>{
    const kinds=call(step);
    if(kinds.length!==1)return problems.push('step '+i+' needs one of fn, method, new');
    if(!Array.isArray(step.args))problems.push('step '+i+' needs an args array');
    if(c.steps&&(typeof step.as!=='string'||!/^[a-z][A-Za-z0-9]*$/.test(step.as)||names.includes(step.as)))
      problems.push('step '+i+' needs its own short name in "as"');
    names.push(step.as);
    const name=step.fn??step.new;
    if(name&&api&&typeof api[name]!=='function')problems.push(name+' is not a public export of the package');
    if(step.method&&!names.includes(step.method.split('.')[0]))problems.push('method '+step.method+' must start with an earlier step name');
  });
  return [...problems,...assertionProblems(c.expect,c.steps?[...names,'$error']:undefined)];
}

function liveProblems(c,suite){
  const problems=commonProblems(c,suite,liveKeys);
  if((c.question===undefined)===(c.turns===undefined))problems.push('use either question with expect, or turns');
  const turns=c.turns??[{question:c.question,expect:c.expect}];
  if(!Array.isArray(turns)||!turns.length)return [...problems,'turns must be a non-empty array'];
  if(c.turns&&c.expect)problems.push('with turns, put expect inside each turn');
  turns.forEach((turn,i)=>{
    if(typeof turn?.question!=='string'||!turn.question.trim()||turn.question.length>6000)problems.push('turn '+i+' needs a question of at most 6000 characters');
    for(const key of Object.keys(turn??{}))if(!['question','expect','search'].includes(key))problems.push('turn '+i+': unknown key '+key);
    problems.push(...assertionProblems(turn?.expect,liveRoots).map(p=>'turn '+i+' '+p));
  });
  if(c.history!==undefined&&(!Array.isArray(c.history)||c.history.length>6||c.history.some(h=>typeof h?.q!=='string'||!h.a||typeof h.a!=='object')))
    problems.push('history holds at most six {q, a} turns, with a as the page object the reader saw');
  if(c.search!==undefined&&typeof c.search!=='boolean')problems.push('search must be true or false');
  if(c.repeats!==undefined&&!(Number.isInteger(c.repeats)&&c.repeats>=1&&c.repeats<=10))problems.push('repeats must be 1 to 10');
  if(c.minPassRate!==undefined&&!(c.minPassRate>0&&c.minPassRate<=1))problems.push('minPassRate must be above 0 and at most 1');
  return problems;
}

// {"$":"plan.block"} inside args stands for an earlier step's result.
function fill(value,results){
  if(Array.isArray(value))return value.map(v=>fill(v,results));
  if(value&&typeof value==='object'){
    const keys=Object.keys(value);
    if(keys.length===1&&keys[0]==='$'&&typeof value.$==='string')return at(results,value.$);
    return Object.fromEntries(keys.map(k=>[k,fill(value[k],results)]));
  }
  return value;
}

async function execute(c,api){
  const raw={},seen={};
  const steps=c.steps??[{fn:c.fn,args:c.args,as:'result'}];
  for(const step of steps){
    try{
      const args=fill(structuredClone(step.args),raw);
      let value;
      if(step.fn)value=await api[step.fn](...args);
      else if(step.new)value=new api[step.new](...args);
      else{
        const [owner,...rest]=step.method.split('.');
        const name=rest.pop(),target=rest.length?at(raw[owner],rest.join('.')):raw[owner];
        if(typeof target?.[name]!=='function')throw Error(step.method+' is not a function');
        value=await target[name](...args);
      }
      raw[step.as]=value;
      seen[step.as]=plain(value);
    }catch(error){
      seen.$error={name:error?.name??'Error',message:String(error?.message??error),step:step.as};
      break;
    }
  }
  if(c.steps)return seen;
  return seen.$error?{$error:seen.$error}:seen.result;
}

const tally=()=>({total:0,pass:0,gap:0,closed:0,regression:0});
const add=(table,key,status)=>{(table[key]??=tally()).total++;table[key][status]++};

async function main(){
  let api;
  try{api=await import('../dist/index.js')}
  catch{if(!options.lint){console.error('Build the package first: npm run build');process.exit(2)}}
  const offline=await load('cases'),live=await load('live');
  const problems=[...offline.problems,...live.problems],ids=new Set();
  for(const [tier,set] of [['cases',offline],['live',live]])for(const item of set.cases){
    const found=tier==='cases'?offlineProblems(item.case,item.suite,api):liveProblems(item.case,item.suite);
    if(ids.has(item.case?.id))found.push('duplicate id '+item.case.id);
    ids.add(item.case?.id);
    item.valid=!found.length;
    problems.push(...found.map(p=>({suite:item.suite,text:item.where+' '+p})));
  }
  // With --suite, another suite's unfinished file is not this run's problem.
  const wanted=x=>!options.suite||options.suite.includes(x.suite);
  const shown=problems.filter(wanted).map(p=>p.text);
  if(options.lint){
    for(const p of shown)console.log('✗ '+p);
    console.log(shown.length?shown.length+' problem(s)':'All '+offline.cases.filter(wanted).length+' offline and '+live.cases.filter(wanted).length+' live cases are well formed.');
    // Set the status and return: exiting at once can cut off output sent to a pipe.
    process.exitCode=shown.length?1:0;
    return;
  }
  const chosen=offline.cases.filter(x=>x.valid&&wanted(x)&&(!options.id||x.case.id.includes(options.id)));
  const bySuite={},byTag={},details=[];
  for(const {suite,where,case:c} of chosen){
    const result=await execute(c,api);
    const crashed=result?.$error&&!JSON.stringify(c.expect).includes('"path":"$error');
    const failed=crashed?[{path:'$error',actual:result.$error}]:failures(result,c.expect);
    const status=failed.length?(c.gap?'gap':'regression'):(c.gap?'closed':'pass');
    add(bySuite,suite,status);
    for(const t of c.tags)add(byTag,t,status);
    if(status!=='pass')details.push({id:c.id,status,where,why:c.why,gap:c.gap,failed});
  }
  const totals=Object.values(bySuite).reduce((a,b)=>({total:a.total+b.total,pass:a.pass+b.pass,gap:a.gap+b.gap,closed:a.closed+b.closed,regression:a.regression+b.regression}),tally());
  if(options.json)console.log(JSON.stringify({totals,bySuite,byTag,details,problems:shown},null,1));
  else{
    const row=(name,t)=>name.padEnd(34)+String(t.total).padStart(6)+String(t.pass).padStart(6)+String(t.gap).padStart(6)+String(t.closed).padStart(8)+String(t.regression).padStart(12);
    console.log(row('suite',{total:'cases',pass:'pass',gap:'gap',closed:'closed',regression:'regression'}));
    for(const [name,t] of Object.entries(bySuite))console.log(row(name,t));
    console.log(row('all',totals));
    const groups={};
    for(const [name,t] of Object.entries(byTag))(groups[name.split(':')[0]]??=[]).push([name.slice(name.indexOf(':')+1),t]);
    console.log('\ncoverage by tag (cases, of which not passing)');
    for(const [key,list] of Object.entries(groups).sort())
      console.log('  '+key+': '+list.sort((a,b)=>b[1].total-a[1].total).map(([v,t])=>v+' '+t.total+(t.total-t.pass?' ('+(t.total-t.pass)+')':'')).join(', '));
    const show=d=>{
      console.log('\n'+(d.status==='regression'?'✗ ':d.status==='closed'?'✓ gap closed, remove its "gap" note: ':'· gap: ')+d.id+'  ['+d.where+']');
      console.log('  why: '+d.why+(d.gap?'\n  gap: '+d.gap:''));
      for(const f of d.failed)console.log('  '+JSON.stringify(f));
    };
    for(const d of details)if(d.status!=='gap'||options.gaps)show(d);
    for(const p of shown)console.log('\n✗ not run, badly written: '+p);
  }
  process.exitCode=totals.regression||shown.length||(options.strict&&totals.closed)?1:0;
}
await main();
