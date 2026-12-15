(function (global) {
  'use strict';

  const { el } = Vy;
  const marks = {
    correct: ['✓', 'rett plass'], present: ['•', 'annan plass'], absent: ['×', 'passar ikkje'],
    wrong: ['×', 'galen plass'], used: ['', 'brukt'], hint: ['', 'hint']
  };
  const letters = value => value.toLocaleUpperCase('nn-NO');
  const normal = (value, size) => value.normalize('NFC').toLowerCase().replace(/[^a-zæøå]/g, '').slice(0, size);

  function letter(value, mark) {
    const cell = el('span', 'du-letter');
    cell.append(el('span', '', value ? letters(value) : '·'));
    if (!mark) return cell;
    const [sign, description] = marks[mark];
    cell.dataset.mark = mark;
    if (sign) {
      const icon = el('small', '', sign);
      icon.setAttribute('aria-hidden', 'true');
      cell.append(icon);
    }
    cell.append(el('span', 'du-sr-only', ' ' + description));
    return cell;
  }

  function makeKeyboard(insert, keys) {
    const keyboard = el('div', 'du-keyboard');
    keyboard.setAttribute('role', 'group');
    keyboard.setAttribute('aria-label', 'Bokstavtastatur');
    const layout = ['qwertyuiop', 'asdfghjklø', 'zxcvbnmæå'];
    function key(text, activate) {
      const button = el('button', 'vp-button vp-button--quiet du-key', text);
      button.type = 'button';
      button.addEventListener('mousedown', event => event.preventDefault());
      DagensTiles.bindTap(button, activate);
      return button;
    }
    layout.forEach((line, index) => {
      const group = el('div', 'du-keyboard-row');
      for (const character of line) {
        const button = key(letters(character), () => insert(character));
        button.dataset.key = character;
        keys.set(character, button);
        group.append(button);
      }
      if (index === layout.length - 1) {
        const erase = key('', () => insert(''));
        const graphic = el('span');
        graphic.dataset.icon = 'eraser';
        graphic.dataset.iconSize = '16';
        graphic.setAttribute('aria-hidden', 'true');
        erase.setAttribute('aria-label', 'Slett bokstav');
        erase.append(graphic);
        hydrateIcons(erase);
        group.append(erase);
      }
      keyboard.append(group);
    });
    return keyboard;
  }

  function entry(size, { word, change, answer, screenKeyboard = false }) {
    const form = el('form', 'du-entry');
    const field = el('label', 'du-word-field');
    const row = el('span', 'du-letter-row du-letter-row--answer');
    row.setAttribute('aria-hidden', 'true');
    const input = el('input', 'du-word-input');
    input.setAttribute('aria-label', 'Skriv ordet, ' + size + ' bokstavar');
    input.autocomplete = 'off';
    input.autocapitalize = 'off';
    input.spellcheck = false;
    input.inputMode = screenKeyboard ? 'none' : 'text';
    input.maxLength = size;
    input.value = normal(word || '', size);
    field.append(row, input);
    form.append(field);
    const keys = new Map();
    const keyboard = screenKeyboard ? makeKeyboard(insert, keys) : null;

    const submit = answer && el('button', 'vp-button vp-button--primary', 'Svar');
    if (submit) {
      submit.type = 'button';
      DagensTiles.bindTap(submit, () => form.requestSubmit());
      form.append(submit);
    }
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (input.value.length === size) answer?.(input.value);
    });

    function cursor() {
      const active = Math.min(input.selectionStart, size - 1);
      Array.from(row.children).forEach((cell, index) => cell.toggleAttribute('data-cursor', index === active));
    }

    function focus() {
      input.focus({ preventScroll: true });
      cursor();
    }

    function changed() {
      const normalized = normal(input.value, size);
      if (input.value !== normalized) input.value = normalized;
      if (submit) submit.disabled = normalized.length !== size;
      change(normalized);
    }

    function insert(character) {
      const end = input.selectionEnd;
      const start = input.selectionStart;
      if (character && input.value.length === size && start === size) return;
      const from = !character && start === end ? Math.max(0, start - 1) : start;
      const until = character && start === end && input.value.length === size ? start + 1 : end;
      input.setRangeText(character, from, until, 'end');
      changed();
    }

    input.addEventListener('input', event => { if (!event.isComposing) changed(); });
    input.addEventListener('compositionend', changed);
    input.addEventListener('select', cursor);
    input.addEventListener('keyup', cursor);
    input.addEventListener('click', event => {
      if (!event.detail) return;
      const index = Array.from(row.children).findIndex(cell => event.clientX <= cell.getBoundingClientRect().right);
      const start = Math.min(index < 0 ? size : index, input.value.length);
      input.setSelectionRange(start, Math.min(start + 1, input.value.length));
      cursor();
    });
    input.setSelectionRange(input.value.length, input.value.length);
    if (submit) submit.disabled = input.value.length !== size;

    function paint(cells, keyMarks = {}) {
      row.replaceChildren(...cells.map(([value, mark]) => letter(value, mark)));
      keys.forEach((button, character) => {
        const mark = keyMarks[character];
        button.dataset.mark = mark ?? '';
        button.setAttribute('aria-label', letters(character) + (mark ? ', ' + marks[mark][1] : ''));
      });
      cursor();
    }

    function clear() {
      input.value = '';
      if (submit) submit.disabled = true;
    }

    return { form, keyboard, focus, paint, clear };
  }

  global.DagensWordInput = { entry, letter, letters };
})(globalThis);
