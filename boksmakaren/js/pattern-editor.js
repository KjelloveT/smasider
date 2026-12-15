(function (root) {
  'use strict';

  const P = root.BoxPattern;
  const D = root.BoxDecor;
  const $ = id => document.getElementById(id);
  const number = new Intl.NumberFormat('nn-NO', { maximumFractionDigits: 1 });

  function createBoxPatternEditor(state, { redraw, reveal, record }) {
    const controls = {};
    const results = new Map();
    const panel = $('pattern-panel');
    const family = $('pattern-family');
    const variant = $('pattern-variant');
    const inputs = $('pattern-values');
    let model;
    let part;
    let items = [];
    let draft;
    let preview;
    let notice = '';

    family.replaceChildren(new Option('Ingen mønster', ''), ...Object.entries(P.families)
      .map(([key, spec]) => new Option(spec.name, key)));

    const applied = id => state[id]?.settings ?? null;
    function generate(piece, settings) {
      return P.generate(piece, model, settings, D.zone(piece, model), [], D.wall(piece));
    }

    function leaveSpace(pattern, id, settings) {
      const rectangles = items.filter(item => item.part === id)
        .map(D.bounds).filter(rect => rect.every(Number.isFinite));
      return P.leaveRoomForDecor(pattern, rectangles, settings.bridge + model.kerf);
    }

    function syncControls() {
      family.value = draft?.family ?? '';
      inputs.hidden = !draft;
      if (!draft) return;
      const spec = P.families[draft.family];
      variant.replaceChildren(...spec.variants.map((entry, index) => new Option(entry.name, index)));
      variant.value = String(draft.variant);
      for (const [key, { input, range }] of Object.entries(controls)) {
        input.value = draft[key];
        range.value = draft[key];
      }
      for (const [key, caption] of [['size', spec.sizeLabel], ['detail', spec.detailLabel]]) {
        controls[key].row.querySelector('label').textContent = caption;
        controls[key].range.setAttribute('aria-label', caption + ', skyvar');
      }
    }

    function calculateApplied() {
      const pieces = (model?.parts ?? []).filter(piece => applied(piece.id) && P.supported(piece.id));
      for (const id of results.keys()) if (!pieces.some(piece => piece.id === id)) results.delete(id);
      for (const piece of pieces) {
        const settings = applied(piece.id);
        const cached = results.get(piece.id);
        const base = cached?.settings === settings ? cached.base : generate(piece, settings);
        results.set(piece.id, { settings, base, visible: leaveSpace(base, piece.id, settings) });
      }
    }

    function reset() {
      draft = applied(part?.id);
      notice = '';
      syncControls();
      results.clear();
      calculateApplied();
    }

    function commit(next) {
      if (!part || !P.supported(part.id)) return;
      const previous = applied(part.id);
      if (!next && !previous) return;
      if (next && !Object.keys(controls).every(key => Number.isFinite(next[key]))) return;
      const settings = next ? { ...next, keepouts: [] } : null;
      if (JSON.stringify(previous) === JSON.stringify(settings)) return;
      if (settings) {
        state[part.id] = { settings, history: [] };
      } else {
        delete state[part.id];
        results.delete(part.id);
      }
      draft = settings;
      notice = '';
      syncControls();
      redraw();
      record();
    }

    for (const key of ['size', 'detail', 'frame']) {
      const row = panel.querySelector('[data-pattern-field="' + key + '"]');
      const input = row.querySelector('input[type="number"]');
      const range = row.querySelector('input[type="range"]');
      const [min, max, step] = P.familyLimits[key];
      for (const field of [input, range]) {
        Object.assign(field, { min, max, step });
        field.addEventListener('input', () => {
          if (!draft) return;
          draft = { ...draft, [key]: field.valueAsNumber };
          if (field === range) input.value = range.value;
          else if (Number.isFinite(draft[key])) range.value = input.value;
          redraw();
        });
        field.addEventListener('change', () => {
          if (!draft) return;
          if (Number.isFinite(draft[key])) commit({ ...draft, [key]: Math.max(min, Math.min(max, draft[key])) });
          else { draft = applied(part?.id); syncControls(); redraw(); }
        });
      }
      controls[key] = { row, input, range };
    }

    panel.addEventListener('toggle', () => {
      if (panel.open) reveal();
      else panel.removeAttribute('data-active');
      redraw();
    });
    family.addEventListener('change', () => commit(family.value ? P.denseDefault(family.value) : null));
    variant.addEventListener('change', () => { if (draft) commit({ ...draft, variant: Number(variant.value) }); });
    $('pattern-surprise').addEventListener('click', () => {
      if (!part || !P.supported(part.id)) return;
      const seed = root.crypto.getRandomValues(new Uint32Array(1))[0];
      const choice = P.anySurprise(applied(part.id), settings =>
        leaveSpace(generate(part, settings), part.id, settings).paths.length > 0, seed);
      if (choice) commit(choice);
      else {
        notice = 'Ingen mønstervariant fekk plass på flata.';
        redraw();
      }
    });

    function refresh(nextModel, nextPart, nextItems) {
      const modelChanged = nextModel !== model;
      const partChanged = part?.id !== nextPart?.id;
      model = nextModel;
      part = nextPart;
      items = nextItems;
      if (partChanged) { draft = applied(part?.id); notice = ''; syncControls(); }
      if (modelChanged) results.clear();
      calculateApplied();
      const enabled = Boolean(part && P.supported(part.id));
      $('pattern-controls').hidden = !enabled;
      $('pattern-unavailable').hidden = enabled;
      $('pattern-unavailable').textContent = 'Vel loket eller ei sideplate for å leggje til mønster.';
      preview = null;
      $('pattern-key').hidden = true;
      if (!enabled) return;
      const current = results.get(part.id)?.visible;
      const pending = draft && draft !== applied(part.id) && panel.open;
      preview = pending ? leaveSpace(generate(part, draft), part.id, draft) : current;
      $('pattern-key').hidden = !preview?.paths.length;
      const estimate = preview?.paths.length
        ? preview.paths.length + ' opningar · ' + number.format(preview.percent) + ' % open flate.'
        : '';
      const skipped = preview?.omitted
        ? preview.omitted + (preview.omitted === 1 ? ' opning er gøymd' : ' opningar er gøymde') + ' for å gje plass til dekoren.'
        : '';
      $('pattern-summary').textContent = [estimate, skipped].filter(Boolean).join(' ');
      const message = [notice, preview?.error].filter(Boolean).join(' ');
      $('pattern-message').hidden = !message;
      $('pattern-message').textContent = message;
    }

    return {
      refresh,
      reset,
      preview: () => ({ paths: preview?.paths ?? [], draft: false }),
      problems() {
        return Array.from(results, ([id, result]) => ({
          item: { part: id }, message: result.visible.error, pattern: true
        })).filter(entry => entry.message);
      },
      onSheet(piece) {
        const result = results.get(piece.id)?.visible;
        if (!result || result.error) return [];
        return result.paths.map(path => path.map(([x, y]) => D.pointOnSheet(piece, x, y)));
      }
    };
  }

  root.createBoxPatternEditor = createBoxPatternEditor;
})(window);
