import {build} from 'esbuild';
import {readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const file = name => new URL(name, import.meta.url);
const read = name => readFile(file(name), 'utf8');
const {version} = JSON.parse(await read('../package.json'));
const asset = name => read('../brand/assets/' + name + '.svg');
const favicon = 'data:image/svg+xml;base64,' + Buffer.from(await asset('favicon')).toString('base64');
const symbol = await asset('S-01-symbol');
const logo = await asset('S-01-motion');

for (const [template, entry, output] of [
  ['index.html', 'main.js', 'offline.html'],
  ['art/page.html', 'art/page.mjs', 'sayfig.html']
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
    .replace('/*script*/', () => result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'));
  await writeFile(file(output), html);
}
