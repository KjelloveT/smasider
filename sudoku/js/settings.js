/* Same variant-, storleiks- og nivåval i både spel og hefte. */
(function (global, Sudoku) {
  'use strict';
  const { variants, levels, levelsFor } = Sudoku.puzzles;
  const families = new Map();
  for (const variant of Object.values(variants)) {
    if (!families.has(variant.family)) families.set(variant.family, []);
    families.get(variant.family).push(variant);
  }

  function option(value, label) {
    const element = global.Vy.el('option', '', label);
    element.value = value;
    return element;
  }

  function setLevels(form, variant, difficulty = form.elements.level.value, hidden = form.elements.hideOperation.checked) {
    const { level, hideOperation } = form.elements;
    const cappy = Sudoku.cappy?.variants[variant];
    if (cappy) {
      level.replaceChildren(...cappy.levels.map((name, index) => {
        const size = cappy.id === 'classic' ? index + 5 : cappy.id === 'trio' ? 14 : 10;
        return option(index, size + '×' + size + ' · ' + name);
      }));
      if (cappy.levels[difficulty]) level.value = difficulty;
      hideOperation.checked = false;
      hideOperation.disabled = hideOperation.closest('.vp-choice').hidden = true;
      return;
    }
    const allowed = levelsFor(variant);
    level.replaceChildren(...allowed.map(id => option(id, levels[id])));
    level.value = allowed.includes(difficulty) ? difficulty : 'easy';
    hideOperation.disabled = variants[variant].family !== 'math';
    hideOperation.closest('.vp-choice').hidden = hideOperation.disabled;
    hideOperation.checked = !hideOperation.disabled && hidden;
  }

  function connect(form, workbook = false) {
    const { family, size, level, hideOperation } = form.elements;
    for (const [key, group] of families) family.append(option(key, group[0].name));
    if (workbook) for (const item of Object.values(Sudoku.cappy.variants)) family.append(option(item.family, item.name));
    function updateSizes() {
      const group = families.get(family.value) || [{ id: family.value, size: '' }];
      size.replaceChildren(...group.map(variant => option(variant.id, variant.size + ' × ' + variant.size)));
      size.closest('.vp-field').hidden = group.length === 1;
      setLevels(form, size.value);
    }
    family.addEventListener('change', updateSizes);
    updateSizes();
    return {
      get: () => ({ variant: size.value, level: level.value, hideOperation: hideOperation.checked }),
      set(variant, difficulty, hidden = false) {
        family.value = (variants[variant] || Sudoku.cappy.variants[variant]).family;
        updateSizes();
        size.value = variant;
        setLevels(form, variant, difficulty, hidden);
      }
    };
  }

  Sudoku.settings = { connect, option, setLevels };
})(globalThis, globalThis.Sudoku);
