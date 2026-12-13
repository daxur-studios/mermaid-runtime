import { readdir, writeFile } from 'node:fs/promises';

/** Build an offline index of Playwright's preview captures, with links to reproduce each seed. */
const directory = new URL('../artifacts/graphs/', import.meta.url);
const origin = new URL(process.argv[2] ?? 'http://localhost:4200');
if (!['http:', 'https:'].includes(origin.protocol)) throw new Error('Expected an HTTP demo URL');
const sizes = ['small', 'medium', 'large'];
const cases = (await readdir(directory)).flatMap(file => {
  const match = /^preview-(small|medium|large)-(\d+)-(subflows|grouped|flat)-(LR|TD)\.png$/.exec(file);
  if (!match) return [];
  const [, size, seed, view, direction] = match;
  const demo = new URL('/workflows/trip', origin);
  demo.search = new URLSearchParams({ seed, size, view, direction }).toString();
  return [{ file, size, seed, view, direction, url: demo.href }];
}).sort((a, b) => sizes.indexOf(a.size) - sizes.indexOf(b.size) || Number(a.seed) - Number(b.seed));
if (!cases.length) throw new Error('Run the random-previews Playwright suite before building the gallery');
const cards = cases.map(({ file, size, seed, view, direction, url }) => {
  const label = `${size} · seed ${seed} · ${view} · ${direction}`;
  return `<article><header><h2>${label}</h2><a href="${url}" target="_blank" rel="noopener">Open demo ↗</a></header>
    <a href="${file}"><img loading="lazy" src="${file}" alt="Activity previews for ${label}"></a></article>`;
});
await writeFile(new URL('previews.html', directory), `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Workflow activity previews</title>
<style>
body{margin:3vw;background:#0b1020;color:#ebf1ff;font:16px system-ui}
main{display:grid;gap:24px;grid-template-columns:repeat(auto-fit,minmax(min(100%,540px),1fr))}
article{border:1px solid #35435f;border-radius:14px;overflow:hidden;background:#121b31}
header{display:flex;align-items:center;justify-content:space-between;padding:16px;gap:10px;flex-wrap:wrap}
h2{font-size:1rem;margin:0}p{color:#bbc8e5;margin-bottom:32px}a{color:#b6beff}img{display:block;width:100%}
</style>
<h1>Workflow activity previews</h1>
<p>${cards.length} saved cases. Select an image for full size. To replay, open the demo and choose <b>Preview activity</b>.</p>
<main>${cards.join('\n')}</main></html>`);
console.log(`Indexed ${cases.length} previews in artifacts/graphs/previews.html`);
