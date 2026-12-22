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
    const allowed = levelsFor(variant);
    level.replaceChildren(...allowed.map(id => option(id, levels[id])));
    level.value = allowed.includes(difficulty) ? difficulty : 'easy';
    hideOperation.disabled = variants[variant].family !== 'math';
    hideOperation.closest('.vp-choice').hidden = hideOperation.disabled;
    hideOperation.checked = !hideOperation.disabled && hidden;
  }

  function connect(form) {
    const { family, size, level, hideOperation } = form.elements;
    for (const [key, group] of families) family.append(option(key, group[0].name));
    function updateSizes() {
      const group = families.get(family.value);
      size.replaceChildren(...group.map(variant => option(variant.id, variant.size + ' × ' + variant.size)));
      size.closest('.vp-field').hidden = group.length === 1;
      setLevels(form, size.value);
    }
    family.addEventListener('change', updateSizes);
    updateSizes();
    return {
      get: () => ({ variant: size.value, level: level.value, hideOperation: hideOperation.checked }),
      set(variant, difficulty, hidden = false) {
        family.value = variants[variant].family;
        updateSizes();
        size.value = variant;
        setLevels(form, variant, difficulty, hidden);
      }
    };
  }

  Sudoku.settings = { connect, option, setLevels };
})(globalThis, globalThis.Sudoku);
