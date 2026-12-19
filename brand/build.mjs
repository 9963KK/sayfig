import { readFile, writeFile } from 'node:fs/promises';
const file = name => new URL('assets/' + name, import.meta.url);
const symbol = await readFile(file('S-01-symbol.svg'), 'utf8');
const mark = await readFile(file('S-01-both.svg'), 'utf8');
const body = svg => svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="20 20 176 176" role="img" aria-label="Sayfig">
<style>@media (prefers-color-scheme: dark) { [data-piece="5"] path {fill: #FFFEF9} [data-piece="1"] path {fill: #5066FF} }</style>
${body(symbol)}
</svg>\n`;
const cover = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="470" viewBox="0 0 1280 470" role="img" aria-label="Sayfig 说画">
<rect width="1280" height="470" fill="#FAF8F1"/>
<path d="M50 76H1230M50 394H1230" stroke="#14151A" stroke-width="2"/>
<g font-family="Arial, DejaVu Sans, sans-serif" font-size="24" fill="#14151A">
  <text x="50" y="51">Fig. 01</text>
  <text x="1230" y="51" text-anchor="end">Streaming visuals</text>
  <text x="50" y="443">Watch an answer take shape.</text>
  <text x="1230" y="443" text-anchor="end">JSON → UI</text>
</g>
<g transform="translate(119 104)">${body(mark)}</g>
</svg>\n`;
await writeFile(file('favicon.svg'), favicon);
await writeFile(file('cover.svg'), cover);
