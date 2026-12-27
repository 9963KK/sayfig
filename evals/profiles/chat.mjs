// The "chat" way of connecting a model: one JSON page per answer, with the
// instructions and request flags the example chat uses (server/ and
// demo/chat/page.mjs). It is one possible contract, kept apart from the
// scenarios so that another prompt or a tool call can be measured on the same set.
import {requestMessages} from '../../server/messages.mjs';
import {searchRequest,readSearch} from '../../server/search.mjs';
import {readingDraft,readingFromQuestion} from '../../dist/index.js';
// The chat page makes the same check before it negotiates a reading. Not a public export.
import {prefersText} from '../../dist/understand.js';

const infra=/^Upstream (?:429|5\d\d)$|^Search failed$|^No search results$|fetch failed|timed? ?out|aborted|ECONN|socket/i;
/** A failure of the service in front of the model, not of the model's answer. */
export const isInfra=error=>infra.test(String(error?.message??error))||error?.name==='TimeoutError';

function body(question,history,search){
  const draft=!prefersText(question)&&readingDraft(question);
  const reading=draft?draft+'-v1':!prefersText(question)&&readingFromQuestion(question)?'source-v1':undefined;
  return {question,style:'auto',planning:'metrics-v1',structures:'links-v1',reading,search,
    history:history.slice(-6).map(({q,a})=>({q:q.slice(0,1500),a:JSON.stringify(a).slice(0,2200)}))};
}

async function completion(env,messages,signal){
  const response=await fetch(env.MODEL_BASE_URL.replace(/\/+$/,'')+'/chat/completions',{method:'POST',signal,redirect:'error',
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.MODEL_API_KEY},
    body:JSON.stringify({model:env.MODEL_NAME,messages,stream:true,max_tokens:2000,temperature:0.2,response_format:{type:'json_object'}})});
  if(!response.ok){await response.body?.cancel();throw Error('Upstream '+response.status)}
  let buffer='',raw='';
  for await(const chunk of response.body.pipeThrough(new TextDecoderStream())){
    buffer+=chunk;
    let end;
    while((end=buffer.indexOf('\n'))>=0){
      const line=buffer.slice(0,end).trim();
      buffer=buffer.slice(end+1);
      if(!line.startsWith('data:'))continue;
      const data=line.slice(5).trim();
      if(!data||data==='[DONE]')continue;
      const choice=JSON.parse(data).choices?.[0];
      if(['length','content_filter'].includes(choice?.finish_reason))return {page:null,format:'invalid',problem:'Incomplete output'};
      if(typeof choice?.delta?.content==='string')raw+=choice.delta.content;
    }
  }
  try{return {page:JSON.parse(raw),format:'json'}}
  catch{return {page:null,format:'invalid',problem:'The reply is not one JSON object'}}
}

async function searching(env,messages,signal){
  const response=await fetch(env.MODEL_BASE_URL.replace(/\/+$/,'')+'/messages',{method:'POST',signal,redirect:'error',
    headers:{'Content-Type':'application/json','anthropic-version':'2023-06-01','x-api-key':env.MODEL_API_KEY},
    body:JSON.stringify(searchRequest(env.MODEL_NAME,messages))});
  if(!response.ok){await response.body?.cancel();throw Error('Upstream '+response.status)}
  let output,searched=false;
  try{
    await readSearch(response,(event,data)=>{if(event==='done')output=data.output},activity=>{if(activity.phase==='start')searched=true});
  }catch(error){
    if(isInfra(error))throw error;
    // The reader would be told the answer could not be completed.
    return {page:null,format:'invalid',problem:String(error?.message??error),searched};
  }
  return {page:{blocks:output.blocks},format:output.format==='prose'?'prose':'json',searched,sources:output.sources.length};
}

/** One turn. history is [{q, a}] with a as the page the reader saw. */
export async function ask({question,history=[],search=false},env,signal){
  const messages=requestMessages(body(question,history,search));
  if(!messages)return {page:null,format:'invalid',problem:'The request was refused before reaching the model'};
  return search?searching(env,messages,signal):completion(env,messages,signal);
}
