/* Same variant-, storleiks- og nivåval i både spel og hefte. */
(function (global, Sudoku) {
  'use strict';
  const { variants, levels } = Sudoku.puzzles;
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

  function connect(form) {
    const { family, size, level } = form.elements;
    for (const [key, group] of families) family.append(option(key, group[0].name));
    for (const [id, label] of Object.entries(levels)) level.append(option(id, label));
    function updateSizes() {
      const group = families.get(family.value);
      size.replaceChildren(...group.map(variant => option(variant.id, variant.size + ' × ' + variant.size)));
      size.closest('.vp-field').hidden = group.length === 1;
    }
    family.addEventListener('change', updateSizes);
    updateSizes();
    return {
      get: () => ({ variant: size.value, level: level.value }),
      set(variant, difficulty) {
        family.value = variants[variant].family;
        updateSizes();
        size.value = variant;
        level.value = difficulty;
      }
    };
  }

  Sudoku.settings = { connect, option };
})(globalThis, globalThis.Sudoku);
