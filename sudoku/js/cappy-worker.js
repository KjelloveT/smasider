importScripts('../../js/vyrdepil-util.js', 'cappy-bank.js', 'cappy-family-bank.js',
  'cappy-logic.js', 'cappy-family.js', 'cappy-build-classic.js', 'cappy-build-family.js', 'cappy-generate.js');

self.onmessage = ({ data: { id, level, seed, replay, excluded, amount, worksheet, fixed } }) => {
  if (worksheet && fixed) {
    const classic = !!CappyBank[id];
    const board = classic ? { map: CappyBank[id][fixed - 1] } : CappyFamilyBank[id][fixed - 1];
    const answers = classic ? CappyClassicBuilder.solutions(board.map)
      : CappyFamilyBuilder.search(CappyFamilyBuilder.sizes[id][0], CappyFamilyBuilder.sizes[id][1], null,
        board.map, CappyFamilyBuilder.sizes[id][2], board.clues);
    if (answers.length === 1) postMessage({ board, solution: answers[0],
      key: CappyGenerate.canonical(board.map), code: id + '-' + fixed });
    postMessage({ done: true });
    return;
  }
  const deadline = performance.now() + 2400;
  const seen = new Set(excluded);
  const random = Vy.rng(seed);
  let sent = 0;
  for (let attempt = 0; attempt < (replay ? 1 : 600) && performance.now() < deadline; attempt++) {
    const result = CappyGenerate.verify(id, level, replay ? seed : 1 + Math.floor(random() * 2147483647), worksheet);
    if (!result || seen.has(result.key)) continue;
    seen.add(result.key);
    postMessage(result);
    if (++sent === amount) break;
  }
  postMessage({ done: true });
};
