// SPDX-License-Identifier: GPL-3.0-only
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('../', import.meta.url));
const root = resolve(app, '..');
const json = path => JSON.parse(readFileSync(resolve(root, path)));
const design = json('json/vyrdepil-design.json');
const catalog = json('json/apps.json');
const background = design.backgrounds.find(item => item.id === design.apps.sjakk.backgroundId);
const paths = new Set([
  './', './css/style.css', './data/notter.json', './data/opningar.json',
  '../css/dagens-samling.css?v=4', '../dagens-utfordring/js/calendar.js?v=2', '../js/dagens-samling.js?v=4',
  '../css/vyrdepil-design.css', '../json/apps.json', '../json/vyrdepil-design.json?v=3',
  ...['storage','icons','util','design','app-shell','menu','footer'].map(name => '../js/vyrdepil-' + name + '.js'),
  '../_libs/chess-js-1.4.0/chess.mjs', '../_libs/qrcode-arase/qrcode.js',
  ...['js','wasm'].map(ext => './vendor/stockfish-19.0.2/stockfish-19-lite-single.' + ext),
  './pieces/logo.png', './pieces/stien.webp', '../' + background.file,
  ...['vyrde.png','wood-contours.png','landscapes/sommar-dag.jpg',
    'post-top.png','post-bottom.png','post-ground-left.png','post-ground-right.png',
    'hero-post.png','hero.png','mascot/vyrde-01.png','mascot/vyrde-02.png',
    'mascot/vyrde-03.png?v=2','mascot/vyrde-04.png'].map(file => '../_resources/vyrdepil-design/' + file),
  ...readdirSync(resolve(root, '_resources/vyrdepil-design/corners')).filter(x => x.endsWith('.png'))
    .map(file => '../_resources/vyrdepil-design/corners/' + file),
  ...catalog.apps.filter(entry => !entry.hidden && !entry.disabled && entry.img)
    .map(entry => '../' + (design.logo.files[entry.id] || entry.img)),
  ...readdirSync(resolve(app, 'js')).filter(file => file.endsWith('.mjs')).map(file => './js/' + file),
  ...readdirSync(resolve(app, 'pieces')).filter(file => file.endsWith('.svg')).map(file => './pieces/' + file)
]);
const puzzleIndexes = ['./data/temapakkar.json', './data/taktikkpakkar.json']
  .filter(file => existsSync(resolve(app, file)));
for (const index of puzzleIndexes) paths.add(index);
const hash = createHash('sha256');
hash.update(readFileSync(resolve(app, 'sw.js')));
let bytes = 0;
const digests = {};
for (const path of paths) {
  const data = readFileSync(resolve(app, path === './' ? 'index.html' : path.split('?')[0]));
  digests[path] = createHash('sha256').update(data).digest('hex');
  hash.update(path);
  hash.update(data);
  bytes += data.length;
}
const extraPaths = ['./data/notter-ekstra.json',
  './vendor/stockfish-19.0.2-full/stockfish-19-single.js',
  './vendor/stockfish-19.0.2-full/stockfish-19-single.wasm'];
for (const index of puzzleIndexes) {
  for (const pack of JSON.parse(readFileSync(resolve(app, index))).packs) extraPaths.push('./data/' + pack.id + '.json');
}
const optional = {};
for (const extra of extraPaths.filter(path => existsSync(resolve(app, path)))) {
  const payload = readFileSync(resolve(app, extra));
  optional[extra] = createHash('sha256').update(payload).digest('hex');
  hash.update(payload);
}
const name = 'vyrdepil-sjakk-' + hash.digest('hex').slice(0, 16);
writeFileSync(resolve(app, 'pakke.js'), '// SPDX-License-Identifier: GPL-3.0-only\nself.SJAKK_PACK = ' +
  JSON.stringify({ name, bytes, paths: [...paths], digests, optional }, null, 2) + ';\n');
console.log(name, paths.size, 'filer,', bytes, 'byte');
