import {catalogMarkdown} from './catalog/markdown.mjs';
import {build} from 'esbuild';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const file = name => new URL(name, import.meta.url);
const read = name => readFile(file(name), 'utf8');
const {version} = JSON.parse(await read('../package.json'));
const asset = name => read('../brand/assets/' + name + '.svg');
const favicon = 'data:image/svg+xml;base64,' + Buffer.from(await asset('favicon')).toString('base64');
const symbol = await asset('S-01-symbol');
const logo = await asset('S-01-motion');
const wordmark = await asset('S-01-both');

for (const [template, entry, output] of [
  ['index.html', 'main.js', 'offline.html'],
  ['art/page.html', 'art/page.mjs', 'sayfig.html'],
  ['catalog/page.html', 'catalog/page.mjs', 'features.html'],
  ['understand/page.html', 'understand/page.mjs', 'understand.html'],
  ['composition/page.html', 'composition/page.mjs', 'composition.html'],
  ['compare/page.html', 'compare/page.mjs', 'compare.html'],
  ['chat/page.html', 'chat/page.mjs', 'chat.html']
]) {
  const result = await build({
    entryPoints: [fileURLToPath(file(entry))],
    bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', charset: 'utf8'
  });
  const html = (await read(template))
    .replaceAll('{{VERSION}}', version)
    .replaceAll('{{FAVICON}}', favicon)
    .replaceAll('{{SYMBOL}}', () => symbol)
    .replaceAll('{{LOGO}}', () => logo)
    .replaceAll('{{WORDMARK}}', () => wordmark)
    .replace('/*script*/', () => result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'));
  await writeFile(file(output), html);
  if(process.argv.includes('--pages') && ['chat.html','features.html','understand.html','composition.html','compare.html'].includes(output)) {
    const home=output==='chat.html';
    const target=home?'../_site/':'../_site/'+output.replace('.html','/');
    await mkdir(file(target),{recursive:true});
    await writeFile(file(target+'index.html'), html
      .replaceAll('href="features.html"','href="features/"')
      .replaceAll('href="composition.html"','href="composition/"')
      .replaceAll('href="https://9963kk.github.io/sayfig/"','href="'+(home?'./':'../')+'"'));
  }
}
await writeFile(file('../docs/FEATURES.zh-CN.md'), catalogMarkdown(version));

if(process.argv.includes('--pages')) {
  const target='../_site/embed/';
  await mkdir(file(target),{recursive:true});
  await writeFile(file(target+'sayfig-chat.global.js'),await read('../dist/sayfig-chat.global.js'));
  await writeFile(file(target+'index.html'),(await read('../examples/embed.html')).replace('../dist/','./'));
}
