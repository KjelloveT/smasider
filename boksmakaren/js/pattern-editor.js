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
    let model;
    let part;
    let items = [];
    let draft = P.familyDefault();
    let hasDraft = false;
    let preview = null;
    let previewIsDraft = false;
    let notice = '';

    const applied = id => state[id]?.settings ?? null;

    function decorations(id, cutsThrough) {
      return items.filter(item => item.part === id && D.cutsThrough(item) === cutsThrough)
        .map(D.bounds).filter(rect => rect.every(Number.isFinite));
    }

    function generate(piece, settings, keepouts) {
      return P.generate(piece, model, settings, D.zone(piece, model), keepouts, D.wall(piece));
    }

    function syncControls() {
      const spec = P.families[draft.family];
      family.value = draft.family;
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

    function syncDraft() {
      const saved = applied(part?.id);
      draft = saved?.family ? { ...P.familyDefault(saved.family), ...saved } : P.familyDefault();
      hasDraft = false;
      notice = '';
      syncControls();
    }

    function calculateApplied() {
      results.clear();
      for (const piece of model?.parts ?? []) {
        const settings = applied(piece.id);
        if (settings && P.supported(piece.id)) {
          results.set(piece.id, generate(piece, settings, settings.keepouts));
        }
      }
    }

    function reset() {
      syncDraft();
      calculateApplied();
    }

    function commit(next, undo = false) {
      const current = state[part.id] ?? { settings: null, history: [] };
      const history = undo ? current.history.slice(1) : [current.settings, ...current.history].slice(0, 12);
      state[part.id] = { settings: next, history };
      reset();
      redraw();
      record();
    }

    function changed() {
      hasDraft = true;
      notice = '';
      reveal();
      redraw();
    }

    for (const [key, limits] of Object.entries(P.familyLimits)) {
      const row = panel.querySelector('[data-pattern-field="' + key + '"]');
      const input = row.querySelector('input[type="number"]');
      const range = row.querySelector('input[type="range"]');
      const [min, max, step] = limits;
      for (const field of [input, range]) {
        Object.assign(field, { min, max, step });
        field.addEventListener('input', () => {
          draft[key] = field.valueAsNumber;
          if (field === input && Number.isFinite(draft[key])) range.value = input.value;
          if (field === range) input.value = range.value;
          changed();
        });
      }
      controls[key] = { row, input, range };
    }

    panel.addEventListener('toggle', () => {
      if (panel.open) reveal();
      else panel.removeAttribute('data-active');
      redraw();
    });
    family.addEventListener('change', () => {
      const { frame, opening, bridge, seed } = draft;
      draft = { ...P.familyDefault(family.value), frame, opening, bridge, seed };
      syncControls();
      changed();
    });
    variant.addEventListener('change', () => {
      draft.variant = Number(variant.value);
      changed();
    });
    $('pattern-apply').addEventListener('click', () => {
      if (!part || !P.supported(part.id)) return;
      const keepouts = decorations(part.id, true);
      const next = { ...draft, keepouts };
      if (generate(part, next, keepouts).error) return;
      if (JSON.stringify(next) === JSON.stringify(applied(part.id))) {
        syncDraft();
        redraw();
      } else {
        commit(next);
      }
    });
    $('pattern-remove').addEventListener('click', () => {
      if (applied(part?.id)) commit(null);
    });
    $('pattern-undo').addEventListener('click', () => {
      const history = state[part?.id]?.history;
      if (history?.length) commit(history[0], true);
    });
    $('pattern-surprise').addEventListener('click', () => {
      if (!part || !P.supported(part.id)) return;
      const keepouts = decorations(part.id, true);
      const seed = root.crypto.getRandomValues(new Uint32Array(1))[0];
      const choice = P.familySurprise(draft, option => !generate(part, option, keepouts).error, seed);
      if (choice) {
        draft = choice;
        syncControls();
        changed();
      } else {
        notice = 'Ingen av dei andre variantane fekk plass med desse innstillingane.';
        redraw();
      }
    });

    function problem(id, result) {
      if (result.error) return result.error;
      if (P.hasCutConflict(result, decorations(id, true), applied(id), model.kerf)) {
        return 'Ei utskjering er for nær eit mønsterhol. Flytt utskjeringa eller bruk mønsteret på nytt.';
      }
      return '';
    }

    function refresh(nextModel, nextPart, nextItems) {
      const modelChanged = nextModel !== model;
      const partChanged = part?.id !== nextPart?.id;
      model = nextModel;
      part = nextPart;
      items = nextItems;
      if (partChanged) syncDraft();
      if (modelChanged) calculateApplied();

      const enabled = Boolean(part && P.supported(part.id));
      $('pattern-controls').hidden = !enabled;
      $('pattern-unavailable').hidden = enabled;
      $('pattern-unavailable').textContent = part ?
        'Vel loket eller ei sideplate øvst på arbeidsflata for å leggje til mønster.' :
        'Rett boksmåla for å leggje til mønster.';
      preview = null;
      previewIsDraft = false;
      $('pattern-key').hidden = true;
      if (!enabled) return;

      const current = results.get(part.id);
      const editing = panel.open && (hasDraft || !current);
      const draftResult = editing ? generate(part, draft, decorations(part.id, true)) : null;
      const draftError = draftResult?.error;
      const appliedError = current ? problem(part.id, current) : '';
      previewIsDraft = editing && !draftError;
      preview = previewIsDraft ? draftResult : current;

      $('pattern-apply').disabled = !editing || Boolean(draftError);
      $('pattern-remove').disabled = !applied(part.id);
      $('pattern-undo').disabled = !state[part.id]?.history.length;
      $('pattern-key').hidden = !preview?.paths.length;

      const estimate = preview?.paths.length ?
        preview.paths.length + ' opningar · ' + number.format(preview.percent) + ' % open flate.' : '';
      const status = previewIsDraft ? 'Vel Bruk mønster for å ta det med i PDF-en.' :
        preview?.paths.length ? 'Mønsteret er brukt på denne delen.' : 'Ingen opningar i førehandsvisinga.';
      const omitted = preview?.omitted ?
        preview.omitted + ' opningar er tekne bort rundt eksisterande utskjering.' : '';
      $('pattern-summary').textContent = [estimate, status, omitted].filter(Boolean).join(' ');

      const warnings = [notice];
      if (draftError) warnings.push(draftError + (current ? ' Det brukte mønsteret er teke vare på.' : ''));
      if (appliedError) warnings.push(appliedError + ' PDF med denne delen er sperra.');
      const engravings = decorations(part.id, false);
      if (preview?.openings?.some(opening => engravings.some(rect => !P.disjoint(opening, rect)))) {
        warnings.push('Gravering kan treffe eit hol. Kontroller merka over dei mørke opningane.');
      }
      const message = warnings.filter(Boolean).join(' ');
      $('pattern-message').hidden = !message;
      $('pattern-message').textContent = message;
    }

    return {
      refresh,
      reset,
      preview: () => ({ paths: preview?.paths ?? [], draft: previewIsDraft }),
      problems() {
        return Array.from(results, ([id, result]) => ({
          item: { part: id }, message: problem(id, result), pattern: true
        })).filter(entry => entry.message);
      },
      onSheet(piece) {
        const result = results.get(piece.id);
        if (!result || problem(piece.id, result)) return [];
        return result.paths.map(path => path.map(([x, y]) => D.pointOnSheet(piece, x, y)));
      }
    };
  }

  root.createBoxPatternEditor = createBoxPatternEditor;
})(window);
