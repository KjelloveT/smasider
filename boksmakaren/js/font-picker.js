(function (root) {
  'use strict';

  const F = root.BoxFonts;
  const { svg } = root.BoxPreview;
  const $ = id => document.getElementById(id);

  function createBoxFontPicker(selectFont) {
    const picker = $('font-picker');
    const current = $('font-current');
    const list = $('font-list');
    const fileInput = $('font-file');
    let active;
    let rendered = 0;

    function renderFonts() {
      const fonts = F.options();
      if (rendered !== fonts.length) {
        list.replaceChildren(...fonts.map(font => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'vp-button vp-button--compact vp-button--quiet';
          button.dataset.fontId = font.id;
          button.setAttribute('aria-pressed', 'false');

          const title = document.createElement('span');
          title.textContent = font.name;
          button.append(title);
          const specimen = F.commands({ font: font.id, size: 12, text: 'Aa ÆØÅ 123' }) ??
            F.commands({ font: font.id, size: 12, text: 'Aa 123' });
          if (specimen) {
            const { w, h, paths } = specimen;
            const picture = svg('svg', {
              class: 'bm-font-example', 'aria-hidden': 'true',
              viewBox: [-w / 2 - 1, -h / 2 - 1, w + 2, h + 2].join(' ')
            }, button);
            svg('path', { d: F.svg(paths), fill: 'currentColor' }, picture);
          }
          button.addEventListener('click', () => {
            selectFont(font.id);
            picker.open = false;
            picker.querySelector('summary').focus();
          });
          return button;
        }));
        root.VyrdepilDesign.initSelections(list);
        rendered = fonts.length;
      }
      for (const button of list.children) button.setAttribute('aria-pressed', String(button.dataset.fontId === active));
    }

    function show(id) {
      active = id || 'DejaVuSans';
      current.textContent = F.options().find(font => font.id === active)?.name ?? active.replace(/^local:/, '');
      current.dataset.fontId = active;
      if (picker.open) renderFonts();
    }

    picker.addEventListener('toggle', () => { if (picker.open) renderFonts(); });
    $('choose-font-file').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const ids = [];
      const rejected = [];
      for (const file of Array.from(fileInput.files).slice(0, 8)) {
        try {
          if (file.size > 8000000) throw Error('Skriftfila er for stor.');
          ids.push(F.add(await file.arrayBuffer(), file.name));
        } catch {
          rejected.push(file.name);
        }
      }
      fileInput.value = '';
      rendered = 0;
      if (ids.length) selectFont(ids[0]);
      renderFonts();
      const names = F.options().filter(font => ids.includes(font.id)).map(font => font.name);
      const status = $('font-info');
      status.textContent = [
        names.length ? 'Lagt til ' + names.join(', ') + '.' : '',
        rejected.length ? 'Kunne ikkje lese ' + rejected.join(', ') + '.' : ''
      ].filter(Boolean).join(' ');
      status.hidden = !status.textContent;
    });

    return { show };
  }

  root.createBoxFontPicker = createBoxFontPicker;
})(window);
