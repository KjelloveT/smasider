// Keep at most two validated proposals per difficulty in memory. Termination
// interrupts even a synchronous search and stale worker messages are ignored.
globalThis.CappyQueue = function (store, status) {
  const queues = new Map();
  function recentKeys() {
    const recent = store.getGameState('cappydoku')?.recent;
    return new Set(Array.isArray(recent) ? recent.slice(-256).filter(k =>
      typeof k === 'string' && k.length <= 196) : []);
  }
  let active = null, current, paused = false, pending;
  const pattern = /^([5678]|duo|small|trio|compass)-v1-([012])-([1-9a-z][0-9a-z]{0,6})$/;

  function stop() {
    if (!active) return;
    clearTimeout(active.timer);
    active.worker.terminate();
    active = null;
  }

  function remember(result) {
    for (const queue of queues.values()) {
      const index = queue.findIndex(item => item.key === result.key);
      if (index >= 0) queue.splice(index, 1);
    }
    const seen = recentKeys();
    seen.delete(result.key);
    seen.add(result.key);
    if (seen.size > 256) seen.delete(seen.values().next().value);
    const data = store.getGameState('cappydoku');
    if (!data || data.version === 1) {
      store.setGameState('cappydoku', { version: 1, boards: {}, ...data, recent: [...seen] });
    }
  }

  function start(id, level, receive, seed) {
    const replay = !!receive;
    const key = id + ':' + level;
    if (!queues.has(key)) queues.set(key, []);
    const queue = queues.get(key);
    if (!replay) {
      current = { id, level, queue };
      if (active?.key === key && !active.replay) {
        status(queue.length ? 'Nytt brett klart' : 'Lagar brett i bakgrunnen …', true);
        return;
      }
    }
    stop();
    if (!replay && (paused || queue.length >= 2)) {
      status(queue.length ? 'Nytt brett klart' : 'Generatoren er stoppa', false);
      return;
    }
    status(replay ? 'Kontrollerer brettlenkja …' : 'Lagar brett i bakgrunnen …', true);
    let job = null;
    function finish() {
      if (active !== job) return;
      stop();
      if (replay) receive(null, id, level);
      else status(queue.length ? 'Nytt brett klart' : 'Brukar faste brett', false);
    }
    try {
      const worker = new Worker('js/cappy-worker.js');
      job = active = { key, replay, worker, finish, timer: setTimeout(finish, 6000) };
      worker.onerror = finish;
      worker.onmessage = ({ data }) => {
        if (active !== job) return;
        if (data.done) return finish();
        if (replay) {
          stop();
          remember(data);
          receive(data);
        } else {
          queue.push(data);
          status('Nytt brett klart', true);
        }
      };
      worker.postMessage({ id, level, seed: seed || Vy.newSeed(), replay,
        amount: replay ? 1 : 2 - queue.length,
        excluded: replay ? [] : [...recentKeys(), ...[...queues.values()].flat().map(b => b.key)] });
    } catch { finish(); }
  }

  return {
    start,
    take() {
      const seen = recentKeys();
      do { pending = current.queue.shift(); } while (pending && seen.has(pending.key));
      return pending?.code;
    },
    load(code, receive) {
      const match = pattern.exec(code);
      if (!match) return false;
      const [, id, level, token] = match;
      const seed = parseInt(token, 36);
      if (seed > 2147483647 || (CappyBank[id] && level !== '0')) return false;
      if (pending?.code === code) {
        const item = pending;
        pending = null;
        remember(item);
        receive(item);
      } else start(id, +level, receive, seed);
      return true;
    },
    toggle() {
      if (active?.replay) return active.finish();
      paused = !!active;
      stop();
      if (current) start(current.id, current.level);
    },
    stop
  };
};
