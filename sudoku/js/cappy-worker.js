importScripts('../../js/vyrdepil-util.js', 'cappy-bank.js', 'cappy-family-bank.js',
  'cappy-logic.js', 'cappy-family.js', 'cappy-build-classic.js', 'cappy-build-family.js', 'cappy-generate.js');

self.onmessage = ({ data: { id, level, seed, replay, excluded, amount } }) => {
  const deadline = performance.now() + 2400;
  const seen = new Set(excluded);
  const random = Vy.rng(seed);
  let sent = 0;
  for (let attempt = 0; attempt < (replay ? 1 : 600) && performance.now() < deadline; attempt++) {
    const result = CappyGenerate.verify(id, level, replay ? seed : 1 + Math.floor(random() * 2147483647));
    if (!result || seen.has(result.key)) continue;
    seen.add(result.key);
    postMessage(result);
    if (++sent === amount) break;
  }
  postMessage({ done: true });
};
