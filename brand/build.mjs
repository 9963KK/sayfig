import { readFile, writeFile } from 'node:fs/promises';
const file = name => new URL('assets/' + name, import.meta.url);
const symbol = await readFile(file('S-01-symbol.svg'), 'utf8');
const mark = await readFile(file('S-01-both.svg'), 'utf8');
const body = svg => svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="20 20 176 176" role="img" aria-label="Sayfig">
<style>@media (prefers-color-scheme: dark) { [data-piece="5"] path {fill: #FFFEF9} [data-piece="1"] path {fill: #5066FF} }</style>
${body(symbol)}
</svg>\n`;
const cover = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="360" viewBox="0 0 1280 360" role="img" aria-label="Sayfig 说画">
<rect width="100%" height="100%" fill="#FAF8F1"/>
<g transform="translate(119 49)">${body(mark)}</g>
</svg>\n`;
await writeFile(file('favicon.svg'), favicon);
await writeFile(file('cover.svg'), cover);
