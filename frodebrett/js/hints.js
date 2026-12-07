/* Frødebrett — separate svaralternativ og teksthint, med støtte for eldre frøder. */
(function (root) {
  'use strict';

  const FB = root.FB;
  const clean = value => typeof value === 'string' ? value.trim() : '';
  const answerKey = value => clean(value).normalize('NFC').toLocaleLowerCase('nn');

  function choices(question) {
    if (!Array.isArray(question?.options) || question.options.length !== 4) return null;
    const options = question.options.map(clean);
    const keys = options.map(answerKey);
    return options.every(Boolean) && new Set(keys).size === 4 && keys.includes(answerKey(question.answer))
      ? options : null;
  }

  function lines(text) {
    const rows = clean(text).split(/\r?\n/).map(clean);
    if (rows[0]?.toLocaleLowerCase('nn') === 'svaralternativ:') rows.shift();
    if (rows.every((row, index) => index < 4 && new RegExp('^' + 'ABCD'[index] + '[.):]\\s+', 'i').test(row))) {
      return rows.map(row => row.replace(/^[a-d][.):]\s+/i, '').trim());
    }
    return rows;
  }

  function parts(question, final = false) {
    const hint = clean(final ? question?.questionHint : question?.hint);
    const legacy = choices({ answer: question?.answer, options: lines(hint) });
    const options = choices(question);
    // A complete legacy list must include the unique exact answer. Prose stays intact.
    if (!options && legacy) return { options: legacy, hint: '' };
    if (options && legacy && options.every((option, i) => answerKey(option) === answerKey(legacy[i]))) {
      return { options, hint: '' };
    }
    return { options, hint };
  }

  function setOpen(prefix, type, open) {
    const button = FB.el(prefix + '-' + type + '-button');
    const panel = FB.el(prefix + '-' + type);
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    button.textContent = (open ? 'Gøym ' : 'Vis ') + (type === 'options' ? 'svaralternativ' : 'hint');
  }

  function prepare(prefix, question, final = false) {
    const { options, hint } = parts(question, final);
    for (const type of ['hint', 'options']) {
      const button = FB.el(prefix + '-' + type + '-button');
      const panel = FB.el(prefix + '-' + type);
      panel.replaceChildren();
      if (type === 'options' && options) {
        const list = Vy.el('ol', 'fb-hint-options');
        list.type = 'A';
        list.append(...options.map(option => Vy.el('li', '', option)));
        panel.append(Vy.el('strong', '', 'Svaralternativ'), list);
      }
      if (type === 'hint' && hint) panel.append(Vy.el('p', 'fb-hint-text', hint));
      button.hidden = type === 'options' ? !options : !hint;
      setOpen(prefix, type, false);
    }
  }

  function bind(prefix) {
    for (const type of ['hint', 'options']) {
      const panel = FB.el(prefix + '-' + type);
      FB.el(prefix + '-' + type + '-button').addEventListener('click', () => {
        setOpen(prefix, type, panel.hidden);
        if (!panel.hidden) panel.scrollIntoView({ block: 'nearest' });
      });
    }
  }

  FB.Hints = { choices, parts, lines, answerKey, prepare, bind };
})(window);
