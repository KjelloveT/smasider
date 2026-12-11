(function (root) {
  'use strict';

  const { svg, compound } = root.BoxPreview;
  const $ = id => document.getElementById(id);
  const categoryOf = motif => {
    if (/snøfnugg/i.test(motif.name)) return 'Snøfnugg';
    if (/gran/i.test(motif.name)) return 'Grantre';
    return 'Former';
  };
  const searchKey = value => value.normalize('NFC').toLocaleLowerCase('nn-NO');

  function createBoxMotifPicker(motifs, choose) {
    const dialog = $('motif-dialog');
    const grid = $('decor-bank');
    const recentList = $('recent-motifs');
    const search = $('motif-search');
    const category = $('motif-category');
    const insert = $('insert-motif');
    const confirm = $('place-motifs');
    const motifsByKey = new Map(motifs.map(motif => [motif.key, motif]));
    let categories = [...new Set(motifs.map(categoryOf))].sort((a, b) => a.localeCompare(b, 'nn-NO'));
    const recent = [];
    const selected = new Set();
    let placing = [];
    let armed;
    let enabled = true;

    category.replaceChildren(new Option('Alle kategoriar', ''), ...categories.map(name => new Option(name)));

    function tile(motif) {
      const button = document.createElement('button');
      button.className = 'vp-button vp-button--compact vp-button--quiet';
      button.type = 'button';
      button.dataset.motifKey = motif.key;
      const picture = svg('svg', { viewBox: '-.04 -.04 1.08 1.08', 'aria-hidden': 'true' }, button);
      const paths = [motif.points, ...(motif.holes || [])].map(path =>
        path.map(([x, y]) => [x + (1 - motif.w) / 2, y + (1 - motif.h) / 2]));
      svg('path', { d: compound(paths), fill: '#61422c', 'fill-rule': 'evenodd' }, picture);
      const name = document.createElement('span');
      name.textContent = motif.name;
      button.append(name);
      return button;
    }

    function updateSelection() {
      for (const button of grid.children) {
        button.setAttribute('aria-pressed', String(selected.has(button.dataset.motifKey)));
      }
      confirm.disabled = !selected.size;
      $('motif-selection').textContent = selected.size === 1 ? '1 motiv valt' : selected.size + ' motiv valde';
    }

    function renderBank() {
      const query = searchKey(search.value.trim());
      let visible = 0;
      for (const button of grid.children) {
        const motif = motifsByKey.get(button.dataset.motifKey);
        const name = categoryOf(motif);
        button.hidden = Boolean((category.value && name !== category.value) ||
          (query && !searchKey(motif.name + ' ' + name).includes(query)));
        if (!button.hidden) visible++;
      }
      $('motif-empty').hidden = visible !== 0;
      updateSelection();
    }

    function addTile(motif) {
      const button = tile(motif);
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => {
        if (selected.has(motif.key)) selected.delete(motif.key);
        else selected.add(motif.key);
        updateSelection();
      });
      grid.append(button);
    }
    function addMotifs(entries) {
      for (const motif of entries) {
        if (motifsByKey.has(motif.key)) continue;
        motifsByKey.set(motif.key, motif);
        addTile(motif);
      }
      categories = [...new Set([...motifsByKey.values()].map(categoryOf))].sort((a,b) => a.localeCompare(b,'nn-NO'));
      category.replaceChildren(new Option('Alle kategoriar',''), ...categories.map(name => new Option(name)));
      search.value = '';
      root.VyrdepilDesign.initSelections(grid);
      renderBank();
    }
    for (const motif of motifs) addTile(motif);
    root.VyrdepilDesign.initSelections(grid);
    const file = $('motif-file');
    $('import-motifs').addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
      const chosen = file.files[0];
      file.value = '';
      if (!chosen) return;
      const status = $('motif-import-status');
      try {
        if (chosen.size > 2000000) throw Error();
        const data = JSON.parse(await chosen.text());
        const entries = Array.isArray(data) ? data : data?.motifs;
        if (!Array.isArray(entries) || !entries.length || entries.length > 40) throw Error();
        const contour = points => Array.isArray(points) && points.length >= 3 && points.length <= 3000 &&
          points.every(point => Array.isArray(point) && point.length === 2 &&
            point.every(value => Number.isFinite(value) && value >= 0 && value <= 1.001));
        const added = entries.map(entry => {
          if (!entry || typeof entry.name !== 'string' || !entry.name.trim() || entry.name.length > 64 ||
              ![entry.w,entry.h].every(value => Number.isFinite(value) && value > 0 && value <= 1.001) ||
              !contour(entry.points) || (entry.holes != null && (!Array.isArray(entry.holes) ||
                entry.holes.length > 80 || !entry.holes.every(contour)))) throw Error();
          return {key: root.Vy.uuid('motiv'), name: entry.name.trim(), w: entry.w, h: entry.h,
            points: entry.points, holes: entry.holes ?? []};
        });
        addMotifs(added);
        status.textContent = added.length + ' motiv lagde til i denne økta.';
      } catch {
        status.textContent = 'Kunne ikkje lese motivfila. Bruk ei gyldig JSON-fil med normaliserte motiv.';
      }
    });

    function renderRecent() {
      recentList.replaceChildren(...recent.map(motif => {
        const button = tile(motif);
        button.disabled = !enabled;
        button.draggable = enabled;
        button.setAttribute('aria-pressed', String(armed === motif));
        button.addEventListener('click', () => choose([motif], true, false));
        button.addEventListener('dragstart', event => {
          event.dataTransfer.setData('application/x-boksmakaren-motif', motif.key);
          event.dataTransfer.effectAllowed = 'copy';
          choose([motif], true, true);
        });
        return button;
      }));
      root.VyrdepilDesign.initSelections(recentList);
      recentList.hidden = recent.length === 0;
    }

    function open() {
      if (!enabled || dialog.open) return;
      placing = [];
      selected.clear();
      search.value = '';
      category.value = '';
      renderBank();
      root.Vy.openModal(dialog);
    }

    insert.addEventListener('click', open);
    $('close-motif-dialog').addEventListener('click', () => root.Vy.closeModal(dialog));
    root.Vy.bindOverlayClose(dialog);
    search.addEventListener('input', renderBank);
    category.addEventListener('change', renderBank);
    confirm.addEventListener('click', () => {
      placing = [...selected].map(key => motifsByKey.get(key));
      root.Vy.closeModal(dialog);
    });
    dialog.addEventListener('close', () => {
      if (!placing.length) return;
      const choice = placing;
      placing = [];
      requestAnimationFrame(() => { if (enabled) choose(choice, false, false); });
    });

    return {
      find: key => motifsByKey.get(key),
      addMotifs,
      remember(motif) {
        const index = recent.indexOf(motif);
        if (index >= 0) recent.splice(index, 1);
        recent.unshift(motif);
        recent.splice(6);
        renderRecent();
      },
      setArmed(motif) {
        if (armed === motif) return;
        armed = motif;
        for (const button of recentList.children) {
          button.setAttribute('aria-pressed', String(button.dataset.motifKey === armed?.key));
        }
      },
      setEnabled(value) {
        enabled = value;
        insert.disabled = !enabled;
        for (const button of recentList.children) {
          button.disabled = !enabled;
          button.draggable = enabled;
        }
      }
    };
  }

  root.createBoxMotifPicker = createBoxMotifPicker;
})(window);
