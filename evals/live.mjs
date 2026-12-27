#!/usr/bin/env node
// Live evaluation: a real model in front of the built package.
//   MODEL_BASE_URL=… MODEL_NAME=… MODEL_API_KEY=… node evals/live.mjs --suite live-everyday --limit 10
//   node evals/live.mjs --replay evals/results/<file>.json     no model: score saved replies again
// Every call costs money and counts against the provider's rate limit, so a run
// states how many calls it will make and needs --yes above 30.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {failures} from './lib/assert.mjs';
import {seen} from './lib/reader.mjs';
import {load} from './lib/cases.mjs';

const {values:o}=parseArgs({options:{suite:{type:'string',multiple:true},id:{type:'string'},repeats:{type:'string',default:'3'},
  limit:{type:'string'},profile:{type:'string',default:'chat'},search:{type:'string',default:'case'},pace:{type:'string',default:'3000'},
  out:{type:'string'},resume:{type:'string'},replay:{type:'string'},yes:{type:'boolean'},json:{type:'boolean'}}});
const api=await import('../dist/index.js').catch(()=>{console.error('Build the package first: npm run build');process.exit(2)});
// A chat client also draws the two block types that sayfig/chat registers. Loads without a browser.
await import('../dist/chat/graphics.mjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const turnsOf=c=>c.turns??[{question:c.question,expect:c.expect}];

const all=(await load('live')).cases.map(x=>x.case);
const cases=new Map(all.map(c=>[c.id,c]));

/** Score one saved or fresh attempt against the scenario as it is written now. */
function score(c,replies){
  const turns=turnsOf(c),failed=[];
  replies.forEach((reply,i)=>{
    if(!turns[i])return;
    const result=seen(api,reply,turns[i].question);
    for(const f of failures(result,turns[i].expect))failed.push({turn:i,...f});
  });
  if(replies.length<turns.length)failed.push({turn:replies.length,path:'(turn)',actual:'not reached'});
  return failed;
}

async function attempt(c,profile,env){
  const history=(c.history??[]).map(h=>({q:h.q,a:h.a})),replies=[];
  for(const turn of turnsOf(c)){
    // --search always turns it on where a scenario is silent. A scenario that says false stays offline.
    const wanted=turn.search??c.search;
    const search=o.search==='never'?false:o.search==='always'?wanted!==false:!!wanted;
    let reply,tries=0;
    for(;;){
      try{reply=await profile.ask({question:turn.question,history,search},env,AbortSignal.timeout(75000));break}
      catch(error){
        if(!profile.isInfra(error)||++tries>2)return {replies,error:String(error?.message??error)};
        await sleep(20000*tries);
      }
    }
    replies.push(reply);
    history.push({q:turn.question,a:seen(api,reply,turn.question).page});
    await sleep(Number(o.pace));
  }
  return {replies};
}

let records;
if(o.replay){
  records=JSON.parse(await readFile(o.replay,'utf8')).records.filter(r=>cases.has(r.id));
}else{
  const env=process.env;
  if(!env.MODEL_BASE_URL||!env.MODEL_NAME||!env.MODEL_API_KEY){console.error('Set MODEL_BASE_URL, MODEL_NAME and MODEL_API_KEY.');process.exit(2)}
  const profile=await import('./profiles/'+o.profile+'.mjs');
  let chosen=all.filter(c=>(!o.suite||o.suite.includes(c.id.split('/')[0]))&&(!o.id||c.id.includes(o.id)));
  if(o.limit)chosen=chosen.slice(0,Number(o.limit));
  const calls=chosen.reduce((n,c)=>n+(c.repeats??Number(o.repeats))*turnsOf(c).length,0);
  console.error(chosen.length+' scenarios, about '+calls+' model calls, at least '+Math.ceil(calls*Number(o.pace)/60000)+' minutes.');
  if(calls>30&&!o.yes){console.error('Add --yes to run more than 30 calls.');process.exit(2)}
  // Replies are saved after every attempt, so an interrupted run loses nothing.
  // --resume <file> carries on from such a file and repeats only what failed for service reasons.
  const file=o.resume??o.out??'evals/results/'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+o.profile+'.json';
  const target=new URL('../'+file,import.meta.url);
  await mkdir(new URL('../'+file.replace(/[^/]+$/,''),import.meta.url),{recursive:true});
  const earlier=o.resume?JSON.parse(await readFile(target,'utf8')):null;
  records=(earlier?.records??[]).filter(r=>!r.error);
  const done=new Set(records.map(r=>r.id+'#'+r.repeat));
  // Model name and settings are kept with the replies. The key and address are not.
  const save=()=>writeFile(target,JSON.stringify({profile:o.profile,model:env.MODEL_NAME,search:o.search,
    at:earlier?.at??new Date().toISOString(),records},null,1));
  for(const c of chosen)for(let i=0;i<(c.repeats??Number(o.repeats));i++){
    if(done.has(c.id+'#'+i))continue;
    const result=await attempt(c,profile,env);
    records.push({id:c.id,repeat:i,...result});
    await save();
    console.error((result.error?'! ':'  ')+c.id+' #'+(i+1)+(result.error?' '+result.error:''));
  }
  await save();
  console.error('Saved to '+file);
}

const byCase=new Map();
for(const r of records){
  const c=cases.get(r.id),entry=byCase.get(r.id)??{id:r.id,tags:c.tags,runs:0,passed:0,errors:0,prose:0,examples:[]};
  byCase.set(r.id,entry);
  if(r.error){entry.errors++;continue}
  entry.runs++;
  if(r.replies.some(x=>x.format==='prose'))entry.prose++;
  const failed=score(c,r.replies);
  if(!failed.length)entry.passed++;
  else if(entry.examples.length<2)entry.examples.push(failed.slice(0,3));
}
const rows=[...byCase.values()].map(e=>{
  const c=cases.get(e.id),rate=e.runs?e.passed/e.runs:null;
  const ok=rate!==null&&rate>=(c.minPassRate??0.8);
  return {...e,rate,status:rate===null?'error':ok?(c.gap?'closed':'pass'):(c.gap?'gap':'below')};
});
const sum=(list,key)=>list.reduce((n,e)=>n+e[key],0);
const tags={};
for(const e of rows)for(const t of e.tags)(tags[t]??=[]).push(e);
const pct=(a,b)=>b?Math.round(100*a/b)+'%':'–';
if(o.json)console.log(JSON.stringify({rows,totals:{runs:sum(rows,'runs'),passed:sum(rows,'passed'),errors:sum(rows,'errors'),prose:sum(rows,'prose')}},null,1));
else{
  console.log('scenarios '+rows.length+' · attempts scored '+sum(rows,'runs')+' · passed '+pct(sum(rows,'passed'),sum(rows,'runs'))+
    ' · service errors '+sum(rows,'errors')+' · prose instead of JSON '+sum(rows,'prose'));
  console.log('status: '+['pass','below','gap','closed','error'].map(s=>s+' '+rows.filter(e=>e.status===s).length).join(', '));
  const groups={};
  for(const [name,list] of Object.entries(tags))(groups[name.split(':')[0]]??=[]).push([name.slice(name.indexOf(':')+1),list]);
  console.log('\npass rate by tag (attempts)');
  for(const [key,list] of Object.entries(groups).sort())
    console.log('  '+key+': '+list.sort((a,b)=>sum(b[1],'runs')-sum(a[1],'runs')).map(([v,l])=>v+' '+pct(sum(l,'passed'),sum(l,'runs'))+' of '+sum(l,'runs')).join(', '));
  for(const e of rows.filter(e=>e.status==='below'||e.status==='error').sort((a,b)=>(a.rate??-1)-(b.rate??-1))){
    console.log('\n✗ '+e.id+'  passed '+e.passed+' of '+e.runs+(e.errors?' ('+e.errors+' service errors)':''));
    console.log('  why: '+cases.get(e.id).why);
    for(const example of e.examples)for(const f of example)console.log('  '+JSON.stringify(f).slice(0,400));
  }
}
