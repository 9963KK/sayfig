import {test} from 'node:test';
import assert from 'node:assert/strict';
import {esc,md} from '../dist/text.js';

const a=(url,text)=>`<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
const open=(url,text)=>`<a href="${url}" data-open="${url}">${text}</a>`;

test('link targets keep one level of balanced parentheses',()=>{
  assert.equal(md('[水星](https://zh.wikipedia.org/wiki/水星_(行星)) 之后'),
    `<p>${a('https://zh.wikipedia.org/wiki/水星_(行星)','水星')} 之后</p>`);
  assert.equal(md('（[甲](/a_(1)/b_(2))、[乙](/c)）'),`<p>（${open('/a_(1)/b_(2)','甲')}、${open('/c','乙')}）</p>`);
  assert.equal(md('([甲](https://a.com/x))(注)'),`<p>(${a('https://a.com/x','甲')})(注)</p>`);
  // Without the closing parenthesis the target is unknown, so no shortened link.
  for(const text of ['[甲](https://a.com/x_(1)','[甲](https://a.com/x_(1'])assert.equal(md(text),`<p>${text}</p>`);
});

test('link targets are the original URL, escaped exactly once',()=>{
  assert.equal(md("[x](https://example.com/it's)"),`<p>${a('https://example.com/it&#39;s','x')}</p>`);
  // An entity written in the source is text, so its own & is escaped too.
  const decode=html=>html.replace(/&(amp|lt|gt|quot|#39);/g,(_m,k)=>({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"})[k]);
  for(const url of ['https://a.com/?a=1&b=2','https://a.com/"q"','https://a.com/<b>','https://a.com/&lt;&amp;#39;',
    'https://a.com/`x`/**/*.ts','/it\'s/"<>&/','https://a.com/<0>']){
    const html=md('**前** [`x`]('+url+') **后**');
    assert.equal(decode(html.match(/href="([^"]*)"/)[1]),url);
    assert.equal(html,`<p><b>前</b> ${(url[0]==='/'?open:a)(esc(url),'<code>x</code>')} <b>后</b></p>`);
  }
});

test('numbered lines keep the written start and stay separate from bullets',()=>{
  assert.equal(md('1. 第一\n2. 第二'),'<ol><li>第一</li><li>第二</li></ol>');
  assert.equal(md('3. 第三\n4. 第四'),'<ol start="3"><li>第三</li><li>第四</li></ol>');
  assert.equal(md('0、 零\n1、 一'),'<ol start="0"><li>零</li><li>一</li></ol>');
  assert.equal(md('1. 甲\n1. 乙'),'<ol><li>甲</li><li>乙</li></ol>');
  assert.equal(md('1. 甲\n\n说明\n2. 乙'),'<ol><li>甲</li></ol><p>说明</p><ol start="2"><li>乙</li></ol>');
  assert.equal(md('- 甲\n2. 乙\n3. 丙\n- 丁'),'<ul><li>甲</li></ul><ol start="2"><li>乙</li><li>丙</li></ol><ul><li>丁</li></ul>');
  assert.equal(md('5. **甲**：[乙](/b)'),`<ol start="5"><li><b>甲</b>：${open('/b','乙')}</li></ol>`);
  // Numbers of three digits or more need more room than the padding has.
  assert.equal(md('2024. 发布\n2025. 改版'),'<ol start="2024" class="long"><li>发布</li><li>改版</li></ol>');
  assert.equal(md('98. 甲\n99. 乙'),'<ol start="98"><li>甲</li><li>乙</li></ol>');
  assert.equal(md('99. 甲\n100. 乙'),'<ol start="99" class="long"><li>甲</li><li>乙</li></ol>');
  for(const text of ['3、4 月的销量','1.5 倍','2024.','13800138000. 张三'])assert.equal(md(text),`<p>${text}</p>`);
});

test('heading lines lose their markers, also while only the marker has arrived',()=>{
  assert.equal(md('## 小标题\n正文'),'<h4>小标题</h4><p>正文</p>');
  assert.equal(md('# 一\n###### 六'),'<h4>一</h4><h4>六</h4>');
  assert.equal(md('##  **重点** `a` ##  '),'<h4><b>重点</b> <code>a</code></h4>');
  assert.equal(md('## 学 C#\r\n正文'),'<h4>学 C#</h4><p>正文</p>');
  for(const text of ['#','##','## ','  ### ','## ##'])assert.equal(md('正文\n'+text),'<p>正文</p>');
  for(const text of ['#标签','####### 七个','见 # 号','C# 语言'])assert.equal(md(text),`<p>${text}</p>`);
});

test('plain paragraphs, bold, code, bullets and refused links are unchanged',()=>{
  for(const [text,html] of [
    ['一段话\n\n  另一段 ','<p>一段话</p><p>  另一段 </p>'],
    ['**粗** 和 `码`，还有 **没写完','<p><b>粗</b> 和 <code>码</code>，还有 没写完</p>'],
    ['说明\n- 甲\n• 乙\n  * **丙**\n正文','<p>说明</p><ul><li>甲</li><li>乙</li><li><b>丙</b></li></ul><p>正文</p>'],
    ['- 甲\n\n- 乙','<ul><li>甲</li></ul><ul><li>乙</li></ul>'],
    ['- 甲\n-','<ul><li>甲</li></ul><p>-</p>'],
    ['[站内](/x/?a=1&b=2) **[站外](HTTPS://a.com/)**',`<p>${open('/x/?a=1&amp;b=2','站内')} <b>${a('HTTPS://a.com/','站外')}</b></p>`],
    ['[改动](changes.md) [信](mailto:a@b.c)','<p>改动 信</p>'],
    ['[没写完](https://a.co','<p>[没写完](https://a.co</p>'],
    ['> 引用\n---\n| a | b |','<p>&gt; 引用</p><p>---</p><p>| a | b |</p>'],
    ['',''],[null,''],[undefined,''],[12,'<p>12</p>']
  ])assert.equal(md(text),html);
});

test('model text cannot open a tag, leave an attribute or link to another scheme',()=>{
  for(const url of ['javascript:alert(1)','JavaScript:alert(1)','data:text/html,<b>x</b>','vbscript:x','//evil.com/x','/\\evil.com',
    'https://a.com/\x01','/\x00/x','\x01javascript:alert(1)','&#106;avascript:alert(1)','ht`tp`://a.com'])
    assert.equal(md('[点我]('+url+')'),'<p>点我</p>',url);
  assert.equal(md('[x](https://a.com/"onmouseover="alert(1)"x=")'),
    `<p>${a('https://a.com/&quot;onmouseover=&quot;alert(1)&quot;x=&quot;','x')}</p>`);
  assert.equal(md('["><img src=x onerror=alert(1)>](/x)'),`<p>${open('/x','&quot;&gt;&lt;img src=x onerror=alert(1)&gt;')}</p>`);
  assert.equal(md('## <script>alert(1)</script>\n1. <img onerror="x">\n<0> <1>'),
    '<h4>&lt;script&gt;alert(1)&lt;/script&gt;</h4><ol><li>&lt;img onerror=&quot;x&quot;&gt;</li></ol><p>&lt;0&gt; &lt;1&gt;</p>');
});

test('every prefix of hostile text renders with allowed tags and safe targets only',()=>{
  const tag=/^<(?:\/?(?:p|b|code|ul|ol|li|h4|a)|ol start="\d{1,9}"(?: class="long")?|a href="(?:https?:\/\/|\/(?!\/))[^"<>]*" (?:data-open="\/(?!\/)[^"<>]*"|target="_blank" rel="noopener"))>$/i;
  const texts=[
    '## [a](/x_(y)) ##\n12. **[b](https://a.com/"><script>`c`</script>**)** `d`\n- <0>[e](javascript:alert(1))<1>\n#',
    '[a](https://a.com/(((b)))[c](/d`e)`f[g](//h)[i](/j\u0000)[k](/<2>)<a href="javascript:x">l</a>\n0、 **`[m](/n**o)`**',
    '**[x](https://a.com/**"onclick=alert(1)//**)**\n###### ###### #\n999999999. 😀[😀](/😀)\r\n9999999999. y\n\t\u2028- z',
    "`[`[a](/'onfocus='x)]([b](https://a.com/&quot;&#39;&lt;))((([c](((/d)))\n#\t<svg/onload=x>\n1.\n1. \n1、\n1、 <!--"
  ];
  let links=0;
  for(const text of texts)for(let i=0;i<=text.length;i++){
    const html=md(text.slice(0,i));
    // Every raw < and > must belong to a tag on the list.
    for(const part of html.split(/(<[^>]*>)/)){
      if(part.startsWith('<')){assert.match(part,tag);links+=/^<a /.test(part)?1:0;}
      else assert.doesNotMatch(part,/[<>"']/);
    }
    for(const [,url] of html.matchAll(/href="([^"]*)"/g))assert.match(url,/^(?:https?:\/\/|\/(?!\/))/);
  }
  assert.ok(links>100);
});

test('a growing answer never replaces a block that is already closed',()=>{
  const text='## 步骤\n先看 **结论**。\n1. 打开 [说明](/a_(b))\n2. 对照 `表`\n10. 完成\n- 备注\n### 之后\n正文';
  const blocks=html=>html.match(/<(p|h4|ul|ol)\b.*?<\/\1>/g)??[];
  const lines=text.split('\n');
  for(let n=1;n<lines.length;n++){
    const done=blocks(md(lines.slice(0,n).join('\n')));
    // The last block may still gain list items; everything before it is final.
    for(let i=0;i<=lines[n].length;i++){
      const now=blocks(md(lines.slice(0,n).join('\n')+'\n'+lines[n].slice(0,i)));
      assert.deepEqual(now.slice(0,done.length-1),done.slice(0,-1));
      assert.ok(now[done.length-1].startsWith(done.at(-1).replace(/<\/\w+>$/,'')));
    }
  }
});
