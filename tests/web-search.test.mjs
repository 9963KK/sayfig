import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readSearch,searchRequest} from '../server/search.mjs';

function events(data,finish='end_turn',text='```json\n{"blocks":[{"type":"text","text":"检索结果"}]}\n```'){
  const start=block=>({type:'content_block_start',content_block:block});
  const blocks=[
    start({type:'thinking',thinking:'private'}),
    ...(data===null?[]:[
      start({type:'text',text:'ignored preamble'}),
      start({type:'server_tool_use',name:'web_search'}),
      start({type:'web_search_tool_result',content:data})
    ]),
    {type:'content_block_delta',delta:{type:'text_delta',text}},
    {type:'message_delta',delta:{stop_reason:finish}},{type:'message_stop'}
  ];
  const bytes=new TextEncoder().encode(blocks.map(d=>'data: '+JSON.stringify(d)+'\r\n\r\n').join(''));
  return new Response(new ReadableStream({start(c){
    for(let i=0;i<bytes.length;i+=9)c.enqueue(bytes.slice(i,i+9));
    c.close();
  }}));
}

test('search uses the current Shanghai date, one hosted tool and only real source metadata',async()=>{
  const request=searchRequest('model',[{role:'system',content:'instructions'},{role:'user',content:'weather'}],
    new Date('2026-12-18T16:00:00Z'));
  assert.match(request.system,/12月19日/);
  // A weather lookup is the commonest live question. Its numbers belong on a card, not only in prose.
  assert.match(request.system,/天气[^。]*第一块必须是 stats/);
  assert.match(request.system,/用户只要文字[^。]*才只用 text/);
  assert.equal(request.messages.length,1);
  assert.equal(request.tools.length,1);
  assert.equal(request.tools[0].max_uses,1);
  const link={type:'web_search_result',url:'https://example.org/a',title:'一条结果',encrypted_content:'secret'};
  const result=[];
  await readSearch(events([link,link,{...link,url:'javascript:alert(1)'},{...link,url:'https://abc:pwd@example.com/'}]),
    (event,data)=>result.push({event,data}));
  assert.equal(result.at(-1).event,'done');
  assert.deepEqual(result.at(-1).data.output,{blocks:[{type:'text',text:'检索结果'}],sources:[{title:link.title,url:link.url}]});
  assert.doesNotMatch(JSON.stringify(result),/secret|private|ignored/);
});
test('a direct answer can stream without calling the available search tool',async()=>{
  const result=[];
  const output={blocks:[{type:'text',text:'你好'}]};
  await readSearch(events(null,'end_turn',JSON.stringify(output)),(event,data)=>result.push({event,data}));
  assert.deepEqual(result.map(r=>r.event),['delta','done']);
  assert.deepEqual(result[1].data.output,{...output,sources:[]});
});
test('search accepts plain prose and citation wrappers without printing raw JSON',async()=>{
  const links=[{type:'web_search_result',url:'https://example.org/'}];
  for(const text of ['检索结果','<cite index="1">检索结果</cite>','答复\n{"blocks":[{"type":"text","text":"检索结果"}]}\n来自网页']){
    let output;
    await readSearch(events(links,'end_turn',text),(event,data)=>{if(event==='done')output=data.output});
    assert.deepEqual(output.blocks,[{type:'text',text:'检索结果'}]);
    assert.equal(output.format,text.includes('"blocks"')?undefined:'prose');
  }
  await assert.rejects(readSearch(events(links,'end_turn','{"blocks":['),()=>{}));
});
test('refuse to present an ungrounded or truncated answer as a search result',async()=>{
  const send=()=>assert.fail('no deltas before successful search');
  await assert.rejects(readSearch(events([]),send),/No search results/);
  await assert.rejects(readSearch(events({error_code:'unavailable'}),send),/No search results/);
  await assert.rejects(readSearch(events([{type:'web_search_result',url:'https://example.org/'}],'max_tokens'),()=>{}),/Incomplete/);
});

test('only real search events signal progress, apart from private payloads and displayable data',async()=>{
  const tool={type:'web_search_result',url:'https://example.org/data',title:'公开来源',encrypted_content:'secret'};
  const trace=[];
  await readSearch(events([tool,tool]),(name)=>trace.push(name),e=>trace.push(e));
  assert.deepEqual(trace,[{phase:'start'},{phase:'results',count:1},'delta','done']);
  await readSearch(events(null),()=>{},()=>assert.fail('direct replies do not search'));
});

test('provider text deltas are forwarded while later rows and the stop signal are withheld',async()=>{
  const bytes=new TextEncoder();
  let ctrl;
  const response=new Response(new ReadableStream({start(c){ctrl=c}}));
  const events=[],emit=data=>ctrl.enqueue(bytes.encode('data: '+JSON.stringify(data)+'\n\n'));
  const send=text=>emit({type:'content_block_delta',delta:{type:'text_delta',text}});
  const pending=readSearch(response,(name,data)=>events.push([name,data]));
  const prefix='{"blocks":[{"type":"columns","items":[{"label":"周一","value":54},';
  send(prefix);
  await new Promise(r=>setImmediate(r));
  assert.deepEqual(events,[['delta',{d:prefix}]]);
  send('{"label":"周二","value":108}]}]}');
  await new Promise(r=>setImmediate(r));
  assert.equal(events[1][0],'delta');
  emit({type:'message_delta',delta:{stop_reason:'end_turn'}});
  emit({type:'message_stop'});ctrl.close();
  await pending;
  assert.deepEqual(events[2][1].output.blocks[0].items.map(x=>x.value),[54,108]);
});
