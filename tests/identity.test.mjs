import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL('../'+path,import.meta.url),'utf8');

test('the five pieces of S-01 match the wordmark, motion version, favicon and cover',async()=>{
  const pieces = markup => [...markup.matchAll(/<g data-piece="(\d)"[^>]*>.*?<path d="([^"]+)"/gs)]
    .map(([,id,d]) => [id,d]);
  const source = pieces(await read('brand/assets/S-01-symbol.svg'));
  assert.deepEqual(source.map(p=>p[0]),['1','2','3','4','5']);
  for (const key of ['S-01-symbol-dark','S-01-both','S-01-both-dark','S-01-word',
    'S-01-word-dark','S-01-motion','favicon','cover']) {
    const svg = await read('brand/assets/'+key+'.svg');
    assert.deepEqual(pieces(svg),source,key);
    assert.match(svg,/Sayfig/);
  }
  assert.match(await read('brand/assets/S-01-motion.svg'),/prefers-reduced-motion/);
});

test('the demos are self-contained and use the current package identity',async()=>{
  const pkg=JSON.parse(await read('package.json'));
  assert.equal(pkg.name,'sayfig');
  assert.equal(JSON.parse(await read('package-lock.json')).packages[''].name,pkg.name);
  for (const path of ['demo/sayfig.html','demo/offline.html']) {
    const html=await read(path);
    assert.doesNotMatch(html,/\{\{[A-Z]+\}\}|<script\s+src=|\/\*script\*\//);
    assert.ok(html.includes('v'+pkg.version));
    assert.ok(html.includes('Sayfig 说画'));
    assert.match(html,/data:image\/svg\+xml;base64,/);
  }
});
