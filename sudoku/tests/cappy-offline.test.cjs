const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// Exercise the site's real fetch handler with a simulated network loss, then
// execute the worker and its imports exclusively from the returned responses.
test('Cappydoku kan lage og opne brett frå mellomlager ved simulert nettbrot', async () => {
  const base = 'https://example.test/';
  const page = base + 'sudoku/cappydoku.html';
  const worker = base + 'sudoku/js/cappy-worker.js';
  const files = new Map(), handlers = {};
  const read = url => fs.readFileSync(__dirname + '/../..' + new URL(url).pathname);
  const cache = {
    put: (req, res) => files.set(req.url, res),
    match: req => files.get(req.url)?.clone()
  };
  let online = true;
  vm.runInNewContext(read(base + 'dagens-cache.js').toString(), {
    URL, Response, caches: { open: () => cache },
    self: { registration: { scope: base }, location: new URL(base),
      addEventListener: (name, fn) => { handlers[name] = fn; } },
    fetch: req => {
      if (!online) throw Error('offline');
      const ext = req.url.split('?')[0].split('.').pop();
      const mime = { html: 'text/html', css: 'text/css', js: 'text/javascript', webp: 'image/webp' };
      return new Response(read(req.url), { headers: { 'Content-Type': mime[ext] } });
    }
  });
  async function request(url, referrer = page) {
    let response;
    handlers.fetch({ request: { url, referrer, method: 'GET' }, respondWith: r => { response = r; } });
    assert.ok(response, url);
    return (await response).text();
  }
  const html = await request(page);
  const script = await request(worker);
  const sources = new Set([...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|webp)(?:\?[^"]+)?)"/g)]
    .map(m => new URL(m[1], page).href));
  const imports = [...script.matchAll(/'([^']+\.js)'/g)].map(m => new URL(m[1], worker).href);
  for (const url of sources) await request(url);
  for (const url of imports) await request(url, worker);
  online = false;
  assert.equal(await request(page), html);
  for (const url of sources) assert.ok(await request(url));
  const scripts = new Map();
  for (const url of imports) scripts.set(url, await request(url, worker));
  const messages = [];
  const context = vm.createContext({ self: {}, performance, postMessage: m => messages.push(m),
    importScripts: (...urls) => urls.forEach(url => vm.runInContext(scripts.get(new URL(url, worker).href), context)) });
  vm.runInContext(await request(worker), context);
  const job = { id: '5', level: 0, seed: 179, amount: 1 };
  context.self.onmessage({ data: job });
  assert.match(messages[0].code, /^5-v1-0-/);
  context.self.onmessage({ data: { ...job, replay: true, seed: parseInt(messages[0].code.split('-').pop(), 36) } });
  assert.deepEqual(messages[0], messages[2]);
  assert.ok(messages[1].done && messages[3].done);
});
