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
    // A foreground request without a seed asks for one fresh, verified board.
    const foreground = !!receive;
    const replay = !!seed;
    const key = id + ':' + level;
    if (!queues.has(key)) queues.set(key, []);
    const queue = queues.get(key);
    if (!foreground) {
      current = { id, level, queue };
      if (active?.key === key && !active.foreground) {
        status(queue.length ? 'Neste brett er klart' : 'Gjer klart neste brett …', true);
        return;
      }
    }
    stop();
    if (!foreground && (paused || queue.length >= 2)) {
      status(queue.length ? 'Neste brett er klart' : 'Førebuinga er sett på pause', false);
      return;
    }
    status(replay ? 'Kontrollerer brettlenkja …' : foreground ? 'Lagar nytt brett …' : 'Gjer klart neste brett …', true);
    let job = null;
    function finish() {
      if (active !== job) return;
      stop();
      if (foreground) receive(null, id, level);
      else status(queue.length ? 'Neste brett er klart' : 'Du kan spele vidare', false);
    }
    try {
      const worker = new Worker('js/cappy-worker.js');
      job = active = { key, foreground, worker, finish, timer: setTimeout(finish, foreground && !replay ? 750 : 6000) };
      worker.onerror = finish;
      worker.onmessage = ({ data }) => {
        if (active !== job) return;
        if (data.done) return finish();
        if (foreground) {
          stop();
          remember(data);
          receive(data);
        } else {
          queue.push(data);
          status('Neste brett er klart', true);
        }
      };
      worker.postMessage({ id, level, seed: seed || Vy.newSeed(), replay,
        amount: foreground ? 1 : 2 - queue.length,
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
      if (active?.foreground) return active.finish();
      paused = !!active;
      stop();
      if (current) start(current.id, current.level);
    },
    stop
  };
};
