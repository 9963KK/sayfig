// The static website has no credentials. Run this service behind a trusted reverse proxy.
import {createServer} from 'node:http';
import {isIP} from 'node:net';
import {requestMessages} from './messages.mjs';
import {makeQuota} from './quota.mjs';
import {readSearch,searchRequest} from './search.mjs';

const {MODEL_NAME,MODEL_API_KEY,MODEL_BASE_URL,STATE_DIRECTORY,WEB_ORIGIN='https://9963kk.github.io'}=process.env;
if(!MODEL_NAME || !MODEL_API_KEY || !MODEL_BASE_URL || !STATE_DIRECTORY) throw Error('Missing model or state configuration');
const reserve=makeQuota(STATE_DIRECTORY+'/limits.db');
async function answer(messages,signal,send,search){
  const path=search?'/messages':'/chat/completions';
  const auth=search?{'anthropic-version':'2023-06-01','x-api-key':MODEL_API_KEY}:{Authorization:'Bearer '+MODEL_API_KEY};
  const response=await fetch(MODEL_BASE_URL.replace(/\/+$/,'')+path,{
    method:'POST',signal,redirect:'error',
    headers:{'Content-Type':'application/json',...auth},
    body:JSON.stringify(search?searchRequest(MODEL_NAME,messages):{model:MODEL_NAME,messages,stream:true,max_tokens:2000,
      temperature:0.2,response_format:{type:'json_object'}})
  });
  if(!response.ok) {await response.body?.cancel();throw Error('Upstream '+response.status)}
  if(search)return readSearch(response,send,activity=>send('search',activity));
  // Forward only text deltas, never upstream headers, reasoning or error payloads.
  let buffer='',raw='';
  for await(const chunk of response.body.pipeThrough(new TextDecoderStream())){
    buffer+=chunk;
    let idx;
    while((idx=buffer.indexOf('\n'))>=0){
      const line=buffer.slice(0,idx).trim();
      buffer=buffer.slice(idx+1);
      if(!line.startsWith('data:'))continue;
      const data=line.slice(5).trim();
      if(data==='[DONE]'){
        const page=JSON.parse(raw);
        if(!Array.isArray(page?.blocks)||!page.blocks.length)throw Error('Empty output');
        send('done',{});
        return;
      }
      if(!data)continue;
      const choice=JSON.parse(data).choices?.[0];
      if(['length','content_filter'].includes(choice?.finish_reason))throw Error('Incomplete output');
      const text=choice?.delta?.content;
      if(typeof text==='string' && text){
        raw+=text;
        if(raw.length>40000)throw Error('Output too long');
        send('delta',{d:text});
      }
    }
  }
  throw Error('Unexpected end');
}

let active=0;
createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  const reject=status=>{res.writeHead(status);res.end()};
  if(req.url!=='/api/sayfig/chat')return reject(404);
  if(req.headers.origin!==WEB_ORIGIN)return reject(403);
  res.setHeader('Access-Control-Allow-Origin',WEB_ORIGIN);
  res.setHeader('Vary','Origin');
  if(req.method==='OPTIONS'){
    res.setHeader('Access-Control-Allow-Methods','POST');
    res.setHeader('Access-Control-Allow-Headers','Content-Type');
    res.setHeader('Access-Control-Max-Age','600');
    return reject(204);
  }
  const ip=req.headers['cf-connecting-ip'];
  if(req.method!=='POST'||!isIP(ip) || req.headers['content-type']?.split(';')[0]!=='application/json')return reject(400);
  if(active>=5)return reject(503);
  let messages,search;
  try{
    let size=0, chunks=[];
    for await(const part of req){
      size+=part.length;
      if(size>49152)return reject(413);
      chunks.push(part);
    }
    const body=JSON.parse(Buffer.concat(chunks).toString());
    messages=requestMessages(body);
    // Older clients can still explicitly opt out. New conversations have the tool by default.
    search=body?.search!==false;
  }catch{return reject(400)}
  if(!messages)return reject(400);
  if(active>=5)return reject(503);
  try{if(!reserve(ip))return reject(429)}catch{return reject(503)}
  active++;
  const ac=new AbortController();
  const timeout=setTimeout(()=>ac.abort(),75000);
  res.on('close',()=>ac.abort());
  res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','X-Accel-Buffering':'no',
    'Cache-Control':'no-store, no-transform'});
  res.write(': connected\n\n');
  const send=(event,data)=>res.write('event: '+event+'\ndata: '+JSON.stringify(data)+'\n\n');
  try{await answer(messages,ac.signal,send,search)}
  catch(err){
    if(!ac.signal.aborted)console.warn('Generation failed',/^Upstream \d+$/.test(err.message)?err.message:err.name);
    if(!res.destroyed)send('error',{error:search?'search_failed':'generation_failed'});
  }finally{clearTimeout(timeout);active--;res.end()}
}).listen(8794,'127.0.0.1');
