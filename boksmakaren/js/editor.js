(function (root) {
  'use strict';

  const D = root.BoxDecor;
  const F = root.BoxFonts;
  const { svg, polygon, compound } = root.BoxPreview;
  const $ = id => document.getElementById(id);

  function createBoxEditor({ tool, change, record, inspect, chooseMotif, showPattern }) {
    const motifs = [...(root.BoxPublicMotifs || []), ...(root.BoxTrophyMotifs || []), ...D.builtins];
    const host = $('decor-stage');
    const textItems = $('text-items');
    const motifItems = $('motif-items');
    const adjustments = $('mark-adjustments');
    const items = [];
    const patterns = Object.create(null);
    const pattern = root.createBoxPatternEditor(patterns, {
      redraw: redrawPattern,
      reveal: showPattern,
      record
    });
    const fields = [['mark-text', 'text'], ['mark-size', 'size'], ['mark-x', 'x'], ['mark-y', 'y'], ['mark-angle', 'angle']];
    let model;
    let part;
    let stage;
    let selected;
    let queuedMotifs = [];
    let repeatMotif;
    let drag;

    const canDecorate = () => Boolean(part && (!part.id.startsWith('pokal-')||part.decorZone) && !/^(rail|cap)-/.test(part.id));
    const armedMotif = () => queuedMotifs[0] ?? repeatMotif;
    const motifsPicker = root.createBoxMotifPicker(motifs, (selection, repeat, dragging) => {
      queuedMotifs = repeat ? [] : selection;
      repeatMotif = repeat ? selection[0] : null;
      motifsPicker.setArmed(armedMotif());
      chooseMotif(dragging);
    });
    const fontsPicker = root.createBoxFontPicker(id => {
      if (!selected || selected.motif) return;
      if (selected.font !== id) {
        delete selected.outline;
        if (selected.part.startsWith('pokal-')) selected.wideText = true;
      }
      selected.font = id;
      if (id !== 'Stencil' && selected.mode === 'cut') selected.mode = 'engrave';
      update({ checkpoint: true });
    });
    const partFor = id => model?.parts.find(part => part.id === id);
    const problems = () => items.map(item => ({
      item, message: D.issues(item, partFor(item.part), model, items)
    })).filter(problem => problem.message);

    function showMessage() {
      const warning = problems()[0];
      const overlap = !warning && (items.find(item => item === selected && D.overlaps(item, items, partFor(item.part))) ||
        items.find(item => item.part === part?.id && D.overlaps(item, items, partFor(item.part))));
      const note = $('decor-message');
      note.hidden = !warning && !overlap;
      note.classList.toggle('bm-error', Boolean(warning));
      note.classList.toggle('bm-warning', Boolean(overlap));
      $('decor-message-text').textContent = warning ? warning.message + ' Gjeld «' + D.label(warning.item) + '».' :
        overlap ? '«' + D.label(overlap) + '» kan overlappe med anna dekor. Kontroller skjerebanane før bruk.' : '';
    }

    function position(event) {
      const matrix = stage?.getScreenCTM();
      if (!matrix) return null;
      return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    }

    function drawItem(item) {
      const text = item.motif ? undefined : D.textShape(item, part);
      const [x, y, x1, y1] = D.unrotatedBounds(item, part, text);
      if (![x, y, x1, y1].every(Number.isFinite)) return;
      const broken = Boolean(D.issues(item, part, model, items));
      const overlap = D.overlaps(item, items, part);
      const group = svg('g', {
        class: 'bm-decor-object',
        'data-decoration': item.motif ? 'motif' : 'text',
        'data-decoration-index': items.indexOf(item)
      }, stage);
      if (item.motif) {
        const cutting = D.cutsThrough(item), vector = item.mode==='vector';
        svg('path', {
          d: compound(cutting ? D.motifCuts(item) : D.motifPaths(item)), 'fill-rule': 'evenodd',
          fill: vector ? 'none' : broken ? '#ffc1b4' : overlap && cutting ? '#f5dfaa' : cutting ? '#fff7e7' : '#2c1d12',
          stroke: vector ? '#124c9b' : cutting ? overlap && !broken ? '#846000' : '#9a2336' : 'none', 'stroke-width': '.65', 'pointer-events': 'visiblePainted'
        }, group);
      } else {
        const vector = item.mode === 'vector';
        const cut = D.cutsThrough(item);
        const glyphs = D.textPaths(item, part, text);
        if (glyphs.length) {
          svg('path', {
            d: F.svg(glyphs), fill: vector ? 'none' : cut ? '#fff7e7' : '#23160c',
            stroke: vector ? '#124c9b' : cut ? '#9a2336' : 'none', 'stroke-width': vector ? '.7' : '.38'
          }, group);
        } else {
          svg('text', { x: item.x, y: item.y, 'text-anchor': 'middle', 'font-size': '4', fill: '#861923' },
            group, 'Teksten kan ikkje visast');
        }
      }
      if (item === selected) {
        const border = broken ? '#a01423' : overlap ? '#846000' : '#245f7c';
        const project = (u, v) => D.rotatePoint(item, u, v);
        const corners = [[x,y],[x1,y],[x1,y1],[x,y1]].map(point=>project(...point));
        svg('polygon', { points: polygon(corners), fill: 'none', stroke: border,
          'vector-effect': 'non-scaling-stroke', 'stroke-dasharray': '4 3', 'pointer-events': 'none' }, group);
        const matrix = stage.getScreenCTM();
        const unit = 1 / Math.max(.08, matrix ? Math.hypot(matrix.a,matrix.b) : 1);
        const handle = ([cx,cy], type, label) => {
          const control = svg('circle', { cx, cy, r: 6*unit, 'data-transform': type,
            class: 'bm-transform-handle', fill: '#fff9e9', stroke: border,
            'vector-effect': 'non-scaling-stroke', 'stroke-width': 2 }, group);
          svg('title', {}, control, label);
        };
        const rotate = project(item.x,y-19*unit), stem = project(item.x,y);
        svg('line', { x1: stem[0], y1: stem[1], x2: rotate[0], y2: rotate[1], stroke: border,
          'vector-effect': 'non-scaling-stroke', 'pointer-events': 'none' }, group);
        handle(rotate, 'rotate', 'Dra for å rotere');
        handle(corners[0], 'scale', 'Dra for å endre storleik');
        handle(corners[2], 'scale', 'Dra for å endre storleik');
      }
      group.addEventListener('pointerdown', event => {
        if (event.button !== 0 || tool() !== 'select') return;
        const point = position(event);
        if (!point) return;
        event.preventDefault();
        selected = item;
        const x = point.x - item.x, y = point.y - item.y;
        drag = { id: event.pointerId, x, y, type: event.target.dataset.transform,
          size: item.size, angle: item.angle || 0 };
        host.setPointerCapture(event.pointerId);
        $('viewport').focus({ preventScroll: true });
        update();
        inspect(item.motif ? 'motif' : 'text', false);
      });
    }

    function redrawPattern() {
      pattern.refresh(model, part, items);
      draw();
      change();
    }

    function draw() {
      host.replaceChildren();
      stage = null;
      if (!part) return;
      const { w, h } = part;
      const margin = Math.max(w, h) * .07;
      stage = svg('svg', {
        viewBox: `${-margin} ${-margin} ${w + 2 * margin} ${h + 2 * margin}`,
        role: 'img', 'aria-label': 'Førehandsvising av ' + part.name
      }, host);
      const points = D.wall(part) ? part.points.map(([x, y]) => [w - x, h - y]) : part.points;
      svg('polygon', { points: polygon(points), fill: '#ffeed0', class: 'bm-cut-outline bm-decor-face' }, stage);
      for(const hole of part.fixedCuts ?? []) svg('polygon',{
        points:polygon(hole),fill:'#fff7e7',class:'bm-cut-outline','data-fixed-cut':''
      },stage);
      for(const line of part.vectorMarks ?? []) svg('polygon',{
        points:polygon(line),fill:'none',stroke:'#124c9b','stroke-width':'.35','data-template-vector':''
      },stage);
      const fill = pattern.preview();
      if (fill.paths.length) {
        svg('path', {
          d: compound(fill.paths), class: 'bm-pattern-hole', 'data-pattern': fill.draft ? 'draft' : 'applied'
        }, stage);
      }
      const [left, top, right, bottom] = D.zone(part, model);
      if (right > left && bottom > top) {
        svg('rect', {
          x: left, y: top, width: right - left, height: bottom - top, class: 'bm-sheet-margin', 'pointer-events': 'none'
        }, stage);
      }
      for (const item of items.filter(item => item.part === part.id)) drawItem(item);
    }

    function selectItem(item, focusEditor) {
      selected = item;
      const next = partFor(item.part);
      if (next) {
        part = next;
      }
      update();
      inspect(item.motif ? 'motif' : 'text', focusEditor);
    }

    function renderItemList(list, isMotif) {
      const previousFocus = list.contains(document.activeElement) ? document.activeElement.dataset.itemIndex : null;
      list.replaceChildren();
      items.forEach((candidate, index) => {
        if (Boolean(candidate.motif) !== isMotif) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'vp-button vp-button--compact vp-button--quiet';
        const suffix = candidate.part === part?.id ? '' : ' · ' + (partFor(candidate.part)?.name || 'skjult del');
        button.textContent = D.label(candidate) + suffix;
        button.dataset.itemIndex = index;
        button.setAttribute('aria-pressed', String(candidate === selected));
        button.addEventListener('click', () => selectItem(candidate, true));
        list.append(button);
      });
      root.VyrdepilDesign.initSelections(list);
      if (previousFocus !== null) list.querySelector('[data-item-index="' + previousFocus + '"]')?.focus({ preventScroll: true });
    }

    function showOptions(resetFields) {
      const item = selected;
      const motif = Boolean(item?.motif);
      $('text-options').hidden = !item || motif;
      $('motif-options').hidden = !item || !motif;
      if (item) {
        const properties = $(motif ? 'motif-position' : 'text-position');
        if (adjustments.parentElement !== properties) properties.append(adjustments);
        if (motif) {
          const mode = $('motif-mode');
          const caption={cut:item.motif.holes?.length?'Skjer ut mønsteret (vektor)':'Skjer ut konturen (vektor)',
            engrave:'Graver fylt flate',vector:'Graver kontur som vektor'};
          const allowed=item.motif.modes??['cut','engrave'];
          if(mode.dataset.options!==allowed.join(',')+caption.cut){
            mode.replaceChildren(...allowed.map(key=>new Option(caption[key],key)));
            mode.dataset.options=allowed.join(',')+caption.cut;
          }
          mode.value=item.mode;
        } else {
          fontsPicker.show(item.font);
          $('mark-mode').querySelector('[value=cut]').disabled = item.font !== 'Stencil';
          $('mark-mode').value = item.mode;
        }
        for (const [id, key] of fields) {
          if (resetFields || document.activeElement !== $(id)) $(id).value = item[key] ?? (key === 'angle' ? '0' : '');
        }
      }

      renderItemList(textItems, false);
      renderItemList(motifItems, true);
      $('add-text').disabled = !canDecorate();
      motifsPicker.setEnabled(canDecorate());
      motifsPicker.setArmed(armedMotif());
    }

    function update({ notify = true, checkpoint = false, resetFields = false } = {}) {
      showOptions(resetFields);
      pattern.refresh(model, part, items);
      draw();
      showMessage();
      if (notify) change();
      if (checkpoint) record();
    }

    function selectPart(id) {
      const next = partFor(id);
      if (!next) return;
      part = next;
      if (selected?.part !== id) selected = items.find(item => item.part === id);
      update();
    }

    function add(motif, point) {
      if (!canDecorate() || items.length >= 40) return;
      const [left, top, right, bottom] = D.zone(part, model);
      const outside = point && (point.x < left || point.x > right || point.y < top || point.y > bottom);
      const trophyText = !motif && part.id.startsWith('pokal-');
      if (outside && !trophyText) return;
      const width = right - left;
      const height = bottom - top;
      const size = motif ? Math.max(3, Math.min(38, width / motif.w * .8, height / motif.h * .8)) :
        Math.max(3, Math.min(8, width / 3.2, height / 1.6));
      const item = {
        part: part.id, motif, mode:motif?.modes?.[0]??(motif?'cut':'engrave'), font: 'DejaVuSans', text: motif ? '' : 'Namn',
        size: Math.round(size * 10) / 10, x: point?.x ?? (left + right) / 2, y: point?.y ?? (top + bottom) / 2
      };
      const [minX, minY, maxX, maxY] = D.bounds(item);
      const coordinate = (value, low, high) => {
        const rounded = Math.round(value * 10) / 10;
        const a = Math.ceil(low * 10) / 10;
        const b = Math.floor(high * 10) / 10;
        return a <= b ? Math.max(a, Math.min(b, rounded)) : rounded;
      };
      if (trophyText) item.wideText = true;
      if (outside) {
        item.x = Math.round(item.x * 10) / 10;
        item.y = Math.round(item.y * 10) / 10;
        if (D.issues(item, part, model, items)) return;
      } else {
        item.x = coordinate(item.x, left + item.x - minX, right + item.x - maxX);
        item.y = coordinate(item.y, top + item.y - minY, bottom + item.y - maxY);
      }
      items.push(item);
      selected = item;
      if (motif) {
        if (queuedMotifs[0] === motif) queuedMotifs.shift();
        motifsPicker.remember(motif);
      }
      update({ checkpoint: true });
      inspect(motif ? 'motif' : 'text', !motif);
    }

    function place(point) {
      if (tool() === 'text') add(null, point);
      const motif = armedMotif();
      if (tool() === 'motif' && motif) add(motif, point);
    }

    host.addEventListener('click', event => {
      const active = tool();
      if (!['text', 'motif'].includes(active) || event.button !== 0) return;
      const target = event.target.closest('[data-decoration-index]');
      const existing = target ? items[Number(target.dataset.decorationIndex)] : null;
      if (existing && target.dataset.decoration === active) {
        selectItem(existing, true);
        return;
      }
      const point = position(event);
      if (point) place(point);
    });
    host.addEventListener('dragover', event => {
      if (canDecorate() && event.dataTransfer.types.includes('application/x-boksmakaren-motif')) event.preventDefault();
    });
    host.addEventListener('drop', event => {
      const motif = motifsPicker.find(event.dataTransfer.getData('application/x-boksmakaren-motif'));
      if (!motif) return;
      event.preventDefault();
      const point = position(event);
      if (point) add(motif, point);
    });
    host.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId || !selected) return;
      const point = position(event);
      if (!point) return;
      const x = point.x - selected.x, y = point.y - selected.y;
      if (!selected.motif && selected.part.startsWith('pokal-') && drag.type !== 'rotate') selected.wideText = true;
      if (drag.type === 'scale') {
        const factor = Math.hypot(x,y) / Math.max(.01,Math.hypot(drag.x,drag.y));
        selected.size = Math.min(380,Math.max(3,Math.round(drag.size*factor*10)/10));
      } else if (drag.type === 'rotate') {
        const degrees = (Math.atan2(y,x)-Math.atan2(drag.y,drag.x))*180/Math.PI;
        selected.angle = Math.round((drag.angle + degrees + 720) % 360);
      } else {
        selected.x = Math.round((point.x - drag.x) * 10) / 10;
        selected.y = Math.round((point.y - drag.y) * 10) / 10;
      }
      update();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      host.addEventListener(type, event => {
        if (drag?.id !== event.pointerId) return;
        drag = null;
        record();
      });
    }

    function removeSelected() {
      if (!selected || selected.part !== part?.id || drag) return false;
      items.splice(items.indexOf(selected), 1);
      selected = null;
      update({ checkpoint: true });
      return true;
    }

    $('decor-remove').addEventListener('click', () => {
      if (!selected) return;
      const itemGroup = $(selected.motif ? 'motif-group' : 'text-group');
      if (removeSelected()) itemGroup.querySelector('summary').focus();
    });
    for (const [id, key] of fields) {
      $(id).addEventListener('input', event => {
        if (!selected) return;
        if (!selected.motif && selected.part.startsWith('pokal-') && key !== 'angle') selected.wideText = true;
        selected[key] = key === 'text' ? event.target.value.normalize('NFC') : event.target.valueAsNumber;
        update();
      });
      $(id).addEventListener('change', record);
    }
    for (const [id, key, isMotif] of [['motif-mode', 'mode', true], ['mark-mode', 'mode', false]]) {
      $(id).addEventListener('change', event => {
        if (!selected || Boolean(selected.motif) !== isMotif) return;
        selected[key] = event.target.value;
        update({ checkpoint: true });
      });
    }

    function layout(sheets, artwork = items) {
      return D.layout(sheets, artwork).map(sheet => sheet.map(piece => ({
        ...piece, patternCuts: pattern.onSheet(piece)
      })));
    }

    return {
      get part() { return part; },
      get surface() { return stage; },
      canDecorate, selectPart, removeSelected,
      problems: () => [...problems(), ...pattern.problems()],
      get armedMotif() { return armedMotif(); },
      get motifsRemaining() { return queuedMotifs.length; },
      place,
      addTrophyLabels() {
        const face=partFor(model?.textPart??'pokal-face');
        if(!face?.decorZone||items.length>37) return false;
        part=face;
        const [left,top,right,bottom]=D.zone(part,model);
        const labels=model.textLabels??['Namn','Pris','Årstal'];
        if(labels.every(text=>items.some(item=>item.part===part.id&&!item.motif&&item.text===text))) return false;
        for(const [i,text] of labels.entries()) {
          items.push({part:part.id,mode:'engrave',font:'DejaVuSans',text,wideText:true,
            x:Math.round((left+right)*5)/10,y:Math.round((top+(bottom-top)*(.23+i*.27))*10)/10,
            size:Math.max(3,Math.floor(Math.min((right-left)/5,(bottom-top)/5,7)*10)/10)});
        }
        selected=items.at(-3);
        update({checkpoint:true});
        inspect('text',true);
        return true;
      },
      setModel(value) {
        model = value;
        const previous = part?.id ?? 'front';
        part = partFor(previous) ?? model?.parts[0];
        if (selected?.part !== part?.id) selected = items.find(item => item.part === part?.id);
        update({ notify: false });
      },
      builtinMotifs: motifs.map(motif => motif.key),
      projectMotifs() {
        return [...new Set(items.map(item => item.motif).filter(motif => motif && !motifs.includes(motif)))];
      },
      addProjectMotifs: motifsPicker.addMotifs,
      snapshot() {
        return {
          decor: items.map(({ motif, ...item }) => ({ ...item, motifKey: motif?.key })),
          patterns: structuredClone(patterns)
        };
      },
      restore(saved) {
        items.splice(0, items.length, ...saved.decor.map(({ motifKey, ...item }) => ({
          ...item, x: item.x ?? NaN, y: item.y ?? NaN, size: item.size ?? NaN, motif: motifsPicker.find(motifKey)
        })));
        for (const id of Object.keys(patterns)) delete patterns[id];
        Object.assign(patterns, structuredClone(saved.patterns));
        pattern.reset();
        selected = items.findLast(item => item.part === part?.id);
        update({ notify: false, resetFields: true });
      },
      layout,
      assemblyParts() {
        if (!model) return [];
        const usable = items.filter(item => !D.issues(item, partFor(item.part), model, items));
        const parts = model.parts.map(piece => ({ ...piece, x: 0, y: 0, rotate: false }));
        return layout([parts], usable)[0];
      }
    };
  }

  root.createBoxEditor = createBoxEditor;
})(window);
