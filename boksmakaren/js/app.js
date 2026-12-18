(function (root) {
  'use strict';

  const G = root.BoxGeometry;
  const projects = root.BoxProject;
  const storage = VyrdepilStorage;
  const preview = root.BoxPreview;
  const $ = id => document.getElementById(id);
  const number = value => String(Math.round(value * 100) / 100).replace('.', ',');
  const dimensions = values => values.map(number).join(' × ') + ' mm';
  const numericFields = ['length', 'width', 'height', 'thickness', 'kerf', 'clearance', 'jointFit', 'capHeight', 'capClearance'];
  const types=projects.types;
  const drafts=Object.create(null);
  const emptyEdits=()=>({decor:[],patterns:{}});
  let activeType='box';
  const views = {
    sheet: { host: 'cut-preview', status: 'result', name: 'Skjereplate' },
    face: { host: 'decor-stage', status: 'face-status', name: 'Rediger enkeltflate' },
    box: { host: 'box-sketch', status: 'box-status', name: '3D-boks' }
  };
  const lidPart = part => part.id === 'lid' || /^(rail|cap)-/.test(part.id);
  const viewport = root.createBoxViewport($('viewport'));
  const assembly = root.createBoxAssembly($('box-sketch'), $('viewport'),
    () => viewport.tool === 'select', () => currentView === 'box');
  const editor = root.createBoxEditor({
    tool: () => viewport.tool,
    change: updatePreview,
    record: commit,
    inspect: inspectDecoration,
    chooseMotif: armMotif,
    showPattern
  });

  const past = [];
  const future = [];
  const narrow = matchMedia('(max-width: 820px)');
  const settings = $('settings');
  let settingsOpen = false;
  let settingsReturn;
  let currentView = 'sheet';
  let model;
  let values;
  let sheets = [];
  let chosen = new Set();
  let omitted = new Set();
  let quantities = {};
  let exportPieces = [];
  let snapshot;
  let autosave;
  let savedProject;

  function updateAssembly() {
    $('explode').disabled = !model;
    if(currentView==='box') {
      const parts=editor.assemblyParts();
      const surface=activeType==='box'?assembly.show(model,parts):preview.drawTrophyAssembly($('box-sketch'),model,parts);
      viewport.mount('box',surface);
    }
  }

  function showView(name) {
    if (name !== 'face' && ['text', 'motif'].includes(viewport.tool)) {
      viewport.setTool('select');
      setActiveCard();
    }
    if (name === 'box' && currentView !== 'box') viewport.setTool('select');
    currentView = name;
    for (const [key, surface] of Object.entries(views)) {
      $(surface.host).hidden = key !== name;
      $(surface.status).hidden = key !== name;
    }
    for (const button of document.querySelectorAll('[data-bm-view]')) {
      button.setAttribute('aria-pressed', String(button.dataset.bmView === name));
    }
    $('workspace-title').textContent = name==='box'&&activeType==='pokal'?'Montert pokal':views[name].name;
    $('face-picker').hidden = name !== 'face' || !model;
    $('explode').hidden = name!=='box'||activeType!=='box';
    $('process-legend').hidden = name === 'box';
    $('sketch-note').hidden = name!=='box'||activeType!=='box';
    $('sheet-picker').hidden = name !== 'sheet' || sheets.length < 2;
    viewport.setView(name);
    updateAssembly();
    $('empty-preview').hidden = viewport.hasPreview();
    showToolHint();
  }

  function setSettings(open, opener) {
    settingsOpen = open;
    if (open && opener) settingsReturn = opener;
    settings.hidden = narrow.matches && !settingsOpen;
    $('settings-toggle').setAttribute('aria-expanded', String(settingsOpen));
  }

  function closeSettings() {
    setSettings(false);
    (settingsReturn || $('settings-toggle')).focus();
  }

  function setActiveCard(id) {
    for (const card of settings.querySelectorAll('.bm-card[data-active]')) card.removeAttribute('data-active');
    if (!id) return;
    const card = $(id);
    card.open = true;
    card.setAttribute('data-active', '');
    if (!settings.hidden) card.querySelector('summary').scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function showToolHint() {
    let message = '';
    const viewportElement = $('viewport');
    viewportElement.toggleAttribute('data-motif-ready', Boolean(editor.armedMotif));
    if (currentView === 'face' && editor.part) {
      if (viewport.tool === 'text') {
        message = 'Klikk innanfor ramma for å setje inn tekst, eller på ein tekst for å redigere.';
      } else if (viewport.tool === 'motif') {
        message = editor.armedMotif ?
          'Klikk innanfor ramma for å plassere «' + editor.armedMotif.name + '».' :
          'Vel eit motiv under «Set inn motiv».';
        if (editor.motifsRemaining > 1) message += ' ' + editor.motifsRemaining + ' motiv att å plassere.';
      }
    }
    const hint = $('tool-hint');
    if (hint.textContent !== message) hint.textContent = message;
    hint.hidden = !message;
  }

  function inspectDecoration(kind, focusEditor) {
    showView('face');
    if (focusEditor) setSettings(true, $('viewport'));
    setActiveCard(kind + '-group');
    if (kind === 'text' && focusEditor) {
      $('mark-text').focus();
      $('mark-text').select();
    }
  }

  function armMotif(dragging) {
    showView('face');
    viewport.setTool('motif');
    if (!dragging && narrow.matches) setSettings(false);
    setActiveCard('motif-group');
    if (!dragging) $('viewport').focus({ preventScroll: true });
    showToolHint();
  }

  function chooseTool(tool, opener) {
    if (tool === 'text' || tool === 'motif') {
      if (!editor.canDecorate()) return;
      showView('face');
      viewport.setTool(tool);
      if (tool === 'text') {
        if (narrow.matches) setSettings(false);
        setActiveCard('text-group');
        $('viewport').focus({ preventScroll: true });
      } else {
        setSettings(true, opener);
        setActiveCard('motif-group');
        $('insert-motif').focus();
      }
    } else {
      viewport.setTool(tool);
      setActiveCard();
    }
    showToolHint();
  }

  function showPattern() {
    viewport.setTool('select');
    if (currentView !== 'face') showView('face');
    if (!$('pattern-panel').hasAttribute('data-active')) setActiveCard('pattern-panel');
    showToolHint();
  }

  function exportProblem() {
    return editor.problems().find(problem => chosen.has(problem.item.part));
  }

  function updatePreview() {
    const problem = exportProblem();
    for (const button of document.querySelectorAll('[data-export]')) button.disabled = !sheets.length || Boolean(problem);
    const feedback = $('export-error');
    const message = !problem ? '' : problem.pattern ? 'Rett mønsterfyllet før eksport.' : (activeType==='pokal' ? problem.message : 'Rett dekoren før eksport.');
    if (feedback.textContent !== message) feedback.textContent = message;

    const previewSheets = problem ? sheets : editor.layout(sheets);
    const sheet = previewSheets[Number($('sheet').value)] ?? previewSheets[0];
    const plate = preview.drawSheet($('cut-preview'), sheet, editor.part?.id);
    preview.setFaceChoice($('face-picker'), editor.part?.id);
    $('face-picker').hidden = currentView !== 'face' || !model;
    $('open-motifs').disabled = $('open-text').disabled = !editor.canDecorate();
    if (!editor.canDecorate() && ['text', 'motif'].includes(viewport.tool)) {
      viewport.setTool('select');
      setActiveCard();
    }
    viewport.mount('sheet', plate);
    viewport.mount('face', editor.surface);
    updateAssembly();
    $('face-status').textContent = editor.part ?
      editor.part.name + ' · ' + dimensions([editor.part.w, editor.part.h]) : 'Vel gyldige boksmål for å redigere ei flate.';
    $('empty-preview').hidden = viewport.hasPreview();
    showToolHint();
  }

  const partQuantity = id => omitted.has(id) ? 0 : quantities[id] ?? 1;

  function repack() {
    const oldSheet = Number($('sheet').value) || 0;
    sheets = [];
    chosen = new Set();
    exportPieces = [];
    if (model) {
      exportPieces = model.parts.flatMap(part => Array.from({ length: partQuantity(part.id) }, (_, index) =>
        index ? { ...part, copy: index + 1 } : part));
      const parts = exportPieces;
      chosen = new Set(parts.map(part => part.id));
      $('parts-count').textContent = parts.length + ' stk.';
      try {
        sheets=activeType==='pokal'?root.BoxTrophy.stockGroups(parts).flatMap(group=>G.pack(group)):G.pack(parts);
        const count = sheets.length;
        const stock=dimensions([G.W,G.D])+(activeType==='pokal'&&parts.length?' · '+[...new Set(parts.map(p=>p.stock))].map(number).join(' / ')+' mm MDF':'');
        const selection = parts.length > chosen.size ? parts.length + ' bitar frå ' + chosen.size + ' deltypar' :
          chosen.size + ' av ' + model.parts.length + ' delar';
        $('result').textContent = count ?
          `${selection} · ${count} ${count === 1 ? 'plate' : 'plater'} · ${stock}` :
          'Vel minst éin del for å lage ei skjerefil.';
        $('result').classList.remove('bm-error');
      } catch (error) {
        $('result').textContent = error.message;
        $('result').classList.add('bm-error');
      }
    }
    $('sheet-picker').hidden = currentView !== 'sheet' || sheets.length < 2;
    $('sheet').replaceChildren(...sheets.map((sheet,index)=>new Option('Plate '+(index+1)+(activeType==='pokal'?' · '+number(sheet[0].stock)+' mm MDF':''),index)));
    if (sheets.length) $('sheet').value = String(Math.min(oldSheet, sheets.length - 1));
    updatePreview();
  }

  function choose(predicate) {
    if (!model) return;
    omitted = new Set(model.parts.filter(part => !predicate(part)).map(part => part.id));
    updatePartChoices();
    repack();
    commit();
  }

  function updatePartChoices() {
    const list = $('export-parts-list');
    $('parts-lid').hidden = !model?.parts.some(lidPart);
    $('parts-body').hidden = activeType!=='box';
    list.replaceChildren();
    for (const part of model?.parts ?? []) {
      const row = document.createElement('div');
      const label = document.createElement('label');
      label.className = 'vp-choice';
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.value = part.id;
      check.checked = !omitted.has(part.id);
      check.addEventListener('change', () => {
        if (check.checked) omitted.delete(part.id);
        else omitted.add(part.id);
        repack();
        commit();
      });
      label.append(check, document.createTextNode(part.name));

      const quantity = document.createElement('input');
      quantity.type = 'number';
      quantity.className = 'vp-input bm-quantity';
      quantity.min = '0';
      quantity.max = '30';
      quantity.step = '1';
      quantity.value = String(partQuantity(part.id));
      quantity.setAttribute('aria-label', 'Tal eksemplar av ' + part.name);
      function syncQuantity() {
        quantity.value = String(partQuantity(part.id));
        check.checked = !omitted.has(part.id);
      }
      check.addEventListener('change', syncQuantity);
      quantity.addEventListener('change', () => {
        const entered = quantity.valueAsNumber;
        if (Number.isFinite(entered)) {
          const count = Math.max(0, Math.min(30, Math.round(entered)));
          if (!count) omitted.add(part.id);
          else {
            omitted.delete(part.id);
            if (count === 1) delete quantities[part.id];
            else quantities[part.id] = count;
          }
          repack();
          commit();
        }
        syncQuantity();
      });
      const only = document.createElement('button');
      only.type = 'button';
      only.className = 'vp-button vp-button--compact vp-button--quiet vp-button--icon';
      only.innerHTML = root.ICON('target', 16);
      only.title = 'Berre denne delen';
      only.setAttribute('aria-label', 'Eksporter berre ' + part.name);
      only.addEventListener('click', () => {
        choose(candidate => candidate.id === part.id);
        const replacement = list.querySelector('[data-only-part="' + part.id + '"]');
        replacement.focus({ preventScroll: true });
      });
      only.dataset.onlyPart = part.id;
      row.append(label, quantity, only);
      list.append(row);
    }
  }

  function updateAssemblyHelp() {
    const instructions = $('rails');
    instructions.hidden = !model?.lid && !model?.cap && !model?.hinged;
    if (model?.lid) {
      instructions.textContent = `Skyvelok. Fest ei støttelist på innsida av kvar langside med underkanten ${number(model.inside[2])} mm over botnplata. Fest ei haldelist ${number(model.gap)} mm over kvar støttelist. Den låge framsida gjev fingergrep, og den høge baksida stoppar loket.`;
    } else if (model?.hinged) {
      instructions.textContent = 'Fest to lause hengsler langs bakkanten. Tørrprøv lukkinga og merk festepunkta etter hengslene du faktisk brukar.';
    } else if (model?.cap) {
      instructions.textContent = `Lok med kantar. Tørrprøv dei fire kantane rundt topplata. Lim loket for seg, snu det og legg det over boksen. Loket har ${number(model.capClearance / 2)} mm nominell klaring på kvar side.`;
    } else {
      instructions.textContent = '';
    }
  }

  function readBox() {
    values = Object.fromEntries(numericFields.map(id => [id, $(id).valueAsNumber]));
    const type = $('lid').value;
    values.mode = type === 'yes' ? 'slide' : type === 'no' ? 'open' : type;
    const advice = {
      mdf: 'MDF er jamt i tjukkleik. Prøv fugene på same plate før du skjer boksen.',
      birch: 'Bjørkefiner kan variere i tjukkleik. Mål fleire stader og prøv ei fuge.',
      poplar: 'Poppelfiner er lett og mjuk. Prøv varsam samanføying, særleg med smale mønsterbruer.',
      wood: 'Heiltre kan flytte seg med fukta og sprekke på tvers av veden. Prøv fuger og mønster på ein rest.'
    };
    $('material-help').textContent = advice[$('material').value];
    $('cap-fields').hidden = values.mode !== 'cap';
    $('clearance-field').hidden = values.mode !== 'slide';
    if (values.mode !== 'slide' && !Number.isFinite(values.clearance)) values.clearance = G.defaults.clearance;
    for (const id of numericFields) {
      const input = $(id);
      const active = !input.closest('[hidden]');
      const number = input.valueAsNumber;
      input.setAttribute('aria-invalid', String(active && (!Number.isFinite(number) || number < +input.min || number > +input.max)));
    }
    return values;
  }

  function readTrophy() {
    const fields=root.BoxTrophy.defaults;
    return Object.fromEntries(Object.entries(fields).map(([key,value])=>{
      const field=$('pokal-'+key);
      const number=typeof value==='number';
      const [min,max]=root.BoxTrophy.limits[key]??[];
      field.setAttribute('aria-invalid',String(number&&!field.disabled&&
        (!Number.isFinite(field.valueAsNumber)||field.valueAsNumber<min||field.valueAsNumber>max)));
      return [key,number?field.valueAsNumber:field.value];
    }));
  }

  function refresh(savedEdits) {
    const trophy=activeType==='pokal';
    $('mark-text').maxLength=root.BoxDecor.textLimit(trophy?'pokal-face':'front');
    $('pokal-wrap-help').hidden=!trophy;
    $('pokal-width').disabled=$('pokal-lock').value==='yes';
    values=trophy?readTrophy():readBox();
    model = null;
    try {
      model = types[activeType].make(values);
    } catch (error) {
      $('result').textContent = error.message;
      $('result').classList.add('bm-error');
    }

    const outer = model ? dimensions(model.outside) : '–';
    if(trophy) {
      const template=root.BoxTrophy.templates[values.template];
      $('pokal-template').dataset.previous=values.template;
      $('pokal-labels').textContent=template?.labels?'Set inn namn, turnering og årstal':'Set inn namn, pris og årstal';
      const layers=template?.layers??[];
      const mounted=model?.parts.filter(p=>p.mount==='glue')??[];
      $('trophy-layer-mode').hidden=!layers.length;
      $('trophy-layer-stock').hidden=!layers.some(layer=>values.layerMode==='all'||values.layerMode==='standard'&&!layer.optional);
      const list=$('trophy-layer-order');
      list.hidden=!mounted.length;
      list.replaceChildren(...mounted.map(part=>{
        const li=document.createElement('li');
        li.textContent=part.name+' · '+number(part.stock)+' mm · limast på';
        return li;
      }));
      if(model&&values.lock==='yes') $('pokal-width').value=Math.round(model.bodyWidth*10)/10;
      $('pokal-labels').disabled=!model?.parts.find(p=>p.id===model.textPart)?.decorZone;
      $('trophy-fit').textContent=model?
        'To tappar · '+number(model.joint.slotWidth)+' mm nominell holbreidd · '+number(model.joint.tabDepth)+' mm tappdjupn.':
        $('result').textContent;
    }
    $('outside').textContent = outer;
    $('box-status').textContent=trophy?
      (model?'To fotplater · '+model.parts.filter(p=>p.mount==='glue').length+' pålimte plater':'Rett måla for å sjå pokalen.'):
      model?'Utvendig · '+outer:'Rett måla for å sjå boksen.';
    $('coupon').disabled = !model;
    $('cap-coupon').hidden = !model?.cap;
    $('parts-count').textContent = '';
    updateAssemblyHelp();
    editor.setModel(model);
    if (savedEdits) editor.restore(savedEdits);
    preview.drawFacePicker($('face-picker'), model?.parts ?? []);
    updatePartChoices();
    repack();
  }

  function capture() {
    return {
      type:activeType,
      settings:Object.fromEntries(types[activeType].fields.map(id=>[id,$(id).value])),
      omitted: [...omitted].sort(),
      quantities: { ...quantities },
      edits: editor.snapshot()
    };
  }

  function captureProject() {
    return projects.create(capture(), editor.projectMotifs(), model);
  }

  function writeDraft() {
    clearTimeout(autosave);
    autosave = null;
    drafts[activeType]=captureProject();
    const project={active:activeType,drafts};
    const serialized=JSON.stringify(project);
    if (serialized === savedProject) return;
    storage.setGameState(projects.id, project);
    savedProject = serialized;
    const status = $('autosave-status');
    status.hidden = false;
    status.textContent = storage.getStatus().mode === 'persistent'
      ? 'Lagra'
      : 'Ikkje lagra';
    status.dataset.state = storage.getStatus().mode === 'persistent' ? 'saved' : 'error';
    status.title = storage.getStatus().mode === 'persistent' ? 'Prosjektet er lagra i denne nettlesaren.' : 'Last ned ei prosjektfil for å ta vare på prosjektet.';
  }

  function scheduleAutosave() {
    clearTimeout(autosave);
    const status = $('autosave-status');
    status.dataset.state = 'saving';
    status.textContent = 'Lagrar';
    autosave = setTimeout(writeDraft, 250);
  }

  function activate(type) {
    activeType=type;
    const trophy=type==='pokal';
    document.body.dataset.projectType=type;
    $('active-project').textContent=types[type].name;
    $('box-settings').hidden=trophy;
    $('trophy-settings').hidden=!trophy;
    $('pattern-panel').hidden=trophy;
    $('help').hidden=trophy;
    document.querySelector('[data-bm-view="box"]').textContent=trophy?'Montert pokal':'3D-boks';
  }

  function apply(project) {
    activate(project.type ?? 'box');
    for (const [id, value] of Object.entries(project.settings)) $(id).value = value;
    omitted = new Set(project.omitted);
    quantities = { ...project.quantities };
    refresh(project.edits);
  }

  const boxDefaults=Object.fromEntries(types.box.fields.map(id=>[id,$(id).value]));
  function newDraft(type) {
    return {type,settings:type==='box'?boxDefaults:types[type].defaults,edits:emptyEdits(),omitted:[],motifs:[]};
  }

  function openType(type,project) {
    writeDraft();
    const next=project??drafts[type]??newDraft(type);
    if(next.motifs?.length) editor.addProjectMotifs(next.motifs);
    apply(next);
    past.length=0;
    future.length=0;
    snapshot=capture();
    syncHistory();
    showView(type==='pokal'?'face':'sheet');
    writeDraft();
  }

  function showProjectStatus(message) {
    const status = $('project-status');
    status.hidden = false;
    status.textContent = message;
  }

  function syncHistory() {
    $('undo').disabled = !past.length;
    $('redo').disabled = !future.length;
  }

  function commit() {
    const next = capture();
    if (JSON.stringify(snapshot) === JSON.stringify(next)) return;
    if (snapshot) {
      past.push(snapshot);
      if (past.length > 50) past.shift();
    }
    snapshot = next;
    future.length = 0;
    syncHistory();
    scheduleAutosave();
  }

  function stepHistory(from, to) {
    commit();
    const next = from.pop();
    if (!next) return;
    to.push(snapshot);
    snapshot = next;
    apply(next);
    syncHistory();
    scheduleAutosave();
  }

  function download(pages, name) {
    root.Vy.downloadBlob(new Blob([G.pdf(pages)], { type: 'application/pdf' }), name);
  }

  for (const button of document.querySelectorAll('[data-bm-view]')) {
    button.addEventListener('click', () => showView(button.dataset.bmView));
  }
  $('cut-preview').addEventListener('click', event => {
    if (viewport.tool === 'select') editor.selectPart(event.target.closest('[data-edit-part]')?.dataset.editPart);
  });
  $('cut-preview').addEventListener('keydown', event => {
    const id = event.target.dataset.editPart;
    if (!id || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    if (viewport.tool === 'select') editor.selectPart(id);
  });
  $('face-picker').addEventListener('click', event => {
    const button = event.target.closest('[data-face-part]');
    if (button) editor.selectPart(button.dataset.facePart);
  });
  $('explode').addEventListener('click', () => {
    const exploded = assembly.toggleExplosion();
    $('explode').setAttribute('aria-pressed', String(exploded));
  });
  $('settings-toggle').addEventListener('click', () => {
    if (settingsOpen) closeSettings();
    else {
      setSettings(true, $('settings-toggle'));
      $('settings-close').focus();
    }
  });
  $('settings-close').addEventListener('click', closeSettings);
  narrow.addEventListener('change', () => {
    const hadFocus = settings.contains(document.activeElement);
    setSettings(false);
    if (hadFocus && settings.hidden) $('settings-toggle').focus();
  });
  for (const button of document.querySelectorAll('[data-bm-tool]')) {
    button.addEventListener('click', () => chooseTool(button.dataset.bmTool, button));
  }
  $('viewport').addEventListener('keydown', event => {
    if (event.target !== $('viewport') || event.key !== 'Enter' || currentView !== 'face') return;
    if (!['text', 'motif'].includes(viewport.tool)) return;
    event.preventDefault();
    if (!event.repeat) editor.place();
  });
  $('box-settings').addEventListener('input', () => {
    refresh();
    scheduleAutosave();
  });
  $('mark-adjustments').addEventListener('input', scheduleAutosave);
  $('mark-text').addEventListener('input', scheduleAutosave);
  $('pokal-template').addEventListener('input',event=>{
    const {templates,defaults}=root.BoxTrophy;
    const before=templates[event.target.dataset.previous]?.suggested;
    const after=templates[event.target.value]?.suggested;
    for(const key of ['height','footWidth','footDepth']){
      const field=$('pokal-'+key);
      if(field.valueAsNumber===(before?.[key]??defaults[key])) field.value=after?.[key]??defaults[key];
    }
  });
  $('trophy-settings').addEventListener('input',()=>{refresh();scheduleAutosave();});
  $('trophy-settings').addEventListener('change',commit);
  $('trophy-settings').addEventListener('submit',event=>event.preventDefault());
  $('pokal-labels').addEventListener('click',()=>{if(editor.addTrophyLabels())showView('face');});
  const typeDialog=$('project-dialog');
  $('new-project').addEventListener('click',()=>root.Vy.openModal(typeDialog));
  $('project-dialog-close').addEventListener('click',()=>root.Vy.closeModal(typeDialog));
  for(const [id,type] of Object.entries(types)) {
    const button=document.createElement('button');
    button.type='button';
    button.className='vp-button vp-button--compact';
    button.textContent=type.name;
    button.addEventListener('click',()=>{
      root.Vy.closeModal(typeDialog);
      if(id!==activeType) openType(id);
    });
    $('project-types').append(button);
  }
  $('box-settings').addEventListener('change', commit);
  $('box-settings').addEventListener('submit', event => event.preventDefault());
  $('sheet').addEventListener('change', updatePreview);
  $('undo').addEventListener('click', () => stepHistory(past, future));
  $('redo').addEventListener('click', () => stepHistory(future, past));
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || document.querySelector('dialog[open]')) return;
    if (currentView === 'face' && !event.ctrlKey && !event.metaKey && !event.altKey &&
        ['Backspace', 'Delete'].includes(event.key) &&
        !event.target.closest('input, select, textarea, [contenteditable]:not([contenteditable="false"])') &&
        editor.removeSelected()) {
      event.preventDefault();
      return;
    }
    if (event.key === 'Escape') {
      if (narrow.matches && settingsOpen) {
        closeSettings();
        return;
      }
      if (viewport.tool !== 'select' && !event.target.closest('input, select, textarea')) chooseTool('select');
    }
    if ((!event.ctrlKey && !event.metaKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    event.preventDefault();
    if (key === 'y' || event.shiftKey) stepHistory(future, past);
    else stepHistory(past, future);
  });

  for (const button of document.querySelectorAll('[data-export]')) {
    button.addEventListener('click', () => {
      if (!sheets.length || exportProblem()) return;
      const format = button.dataset.export;
      if (format === 'pdf') {
        download(editor.layout(sheets), 'Boksmakaren_skjerefil.pdf');
      } else if (format === 'svg') {
        root.Vy.downloadBlob(root.BoxSVG.combined(editor.layout(sheets)), 'Boksmakaren_skjerefil.svg');
      } else {
        root.Vy.downloadBlob(root.BoxSVG.separate(exportPieces, editor.layout), 'Boksmakaren_SVG-delar.zip');
      }
    });
  }
  $('coupon').addEventListener('click', () => {
    if (model) download(G.pack(G.coupon(values)), 'Boksmakaren_provebitar.pdf');
  });
  $('cap-coupon').addEventListener('click', () => {
    if (!model?.cap) return;
    const small = G.make({ ...values, length: 45, width: 35, height: Math.max(20, values.capHeight) });
    download(G.pack(small.parts), 'Boksmakaren_liten_lokkprove.pdf');
  });
  $('parts-all').addEventListener('click', () => choose(() => true));
  $('parts-body').addEventListener('click', () => choose(part => !lidPart(part)));
  $('parts-lid').addEventListener('click', () => choose(lidPart));

  $('download-project').addEventListener('click', () => {
    root.Vy.downloadJson(captureProject(), 'Boksmakaren_prosjekt.json');
  });
  const projectFile = $('project-file');
  $('open-project').addEventListener('click', () => projectFile.click());
  projectFile.addEventListener('change', async () => {
    const file = projectFile.files[0];
    projectFile.value = '';
    if (!file) return;
    try {
      if (file.size > projects.maxFileSize) throw Error('Prosjektfila er større enn 24 MB.');
      let data;
      try {
        data = JSON.parse(await file.text());
      } catch {
        throw Error('Kunne ikkje lese prosjektfila som JSON.');
      }
      const project = projects.read(data, editor.builtinMotifs);
      if(project.type!==activeType) openType(project.type,project);
      else {
        commit();
        editor.addProjectMotifs(project.motifs);
        apply(project);
        commit();
        writeDraft();
      }
      showProjectStatus('Prosjektfila er opna.');
    } catch (error) {
      showProjectStatus(error.message);
    }
  });
  function flushDraft() {
    if (autosave) writeDraft();
  }
  root.addEventListener('pagehide', flushDraft);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushDraft();
  });

  const footer = document.querySelector('body > .vp-site-footer');
  if (footer) {
    $('help-body').append(footer);
  }
  const trophy=root.BoxTrophy;
  $('pokal-template').replaceChildren(...Object.entries(trophy.templates).map(([id, template], index) =>
    new Option((index + 1) + ' · ' + template.name, id)));
  for(const [key,[min,max]] of Object.entries(trophy.limits)){
    const input=$('pokal-'+key);
    input.min=min; input.max=max; input.step='.01';
  }
  for(const [id,val] of Object.entries(types.pokal.defaults)) $(id).value=val;
  activate('box');
  setSettings(false);
  refresh();
  const stored = storage.getGameState(projects.id);
  if (stored) {
    try {
      if(stored.drafts) {
        for(const [id,raw] of Object.entries(stored.drafts)){
          if(!Object.hasOwn(types,id)) continue;
          try {
            const draft=projects.read(raw,editor.builtinMotifs);
            if(draft.type===id) drafts[id]=draft;
          } catch {
            // A draft for an unavailable template must not prevent opening the other project type.
          }
        }
      } else {
        const draft=projects.read(stored,editor.builtinMotifs);
        drafts[draft.type]=draft;
      }
      const draft=drafts[stored.active]??drafts.box??drafts.pokal;
      if(draft) {
        editor.addProjectMotifs(draft.motifs);
        apply(draft);
        const status = $('autosave-status');
        status.hidden = false;
        status.textContent = 'Lagra';
        status.dataset.state = 'saved';
        status.title = 'Opna det sist lagra prosjektet i denne nettlesaren.';
      }
    } catch {
      showProjectStatus('Kunne ikkje opne utkastet som var lagra i nettlesaren.');
    }
  }
  showView(activeType==='pokal'?'face':'sheet');
  snapshot = capture();
})(window);
