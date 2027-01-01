// SPDX-License-Identifier: GPL-3.0-only
import { Variations } from './variations.mjs';
import { findTurningPoints } from './turning-points.mjs';
import { scenarios, Practice, extend } from './scenarios.mjs';
import { openingCourses, deeperPositions, OpeningExercise } from './training.mjs';
import { frame, choices } from './gambit.mjs';
import { workshopNotation, WorkshopRound } from './opening-workshop.mjs';
import { workshopSetup } from './opening-workshop-ui.mjs';
import { Board } from './board.mjs';
import { Game, importGame, nameMove, other, pieceNames, sideName, uci } from './game.mjs';
import { Engine } from './engine.mjs';
import { PositionEditor } from './editor.mjs';
import { Exercise } from './exercises.mjs';
import { dailyPuzzleId } from './dagsnotter.mjs';
import { puzzleSetup } from './puzzle-packs.mjs';
import { landscape, chapter, worldOf, nextStep, guide } from './trail.mjs';
import { portal } from './portal.mjs';
import { course, example, checks, concept, defence, replay } from './progresjon.mjs';
import { lessons } from './lessons.mjs';
import { openingIndex, openingMatch, loadData, previewOpening } from './study.mjs';
import { importForm, playForm, showSetup } from './forms.mjs';
import { preferences } from './preferences.mjs';
import { Play } from './play.mjs';
import { recordResult } from './progress.mjs';
import { positionFragment, readShared, share } from './sharing.mjs';
import { startOffline } from './offline.mjs';
import { printChapters } from './teacher-print.mjs';
import { byId, button, clockText, closeDialog, element, readMoves, resultText, selectField, setOptions, showDialog } from './ui.mjs';

const local = preferences();
const daily = globalThis.DagensSamling;
const dailyLaunch = daily?.route('sjakknott');
addEventListener('hashchange', () => {
  if (dailyLaunch?.date !== daily?.route('sjakknott')?.date) location.reload();
});
const studyEngine = new Engine();
const studyFull = new Engine('full');
function cancelStudySearch() { studyEngine.cancel(); studyFull.cancel(); }
const selectedReviewEngine = () => review?.full ? studyFull : studyEngine;
const modes = {
  map: 'Lær sjakk', world: 'Oppdrag', boards: 'Tavle og analyse', library: 'Mine parti', practice: 'Sluttspel og strategi',
  learn: 'Lær sjakk', play: 'Spel', puzzles: 'Sjakknøtter', daily: 'Dagens Sjakknøtta',
  teacher: 'Tavle', import: 'Undersøk eit parti', openings: 'Opningar', workshop: 'Opningar', review: 'Undersøk eit parti', editor: 'Bygg ei stilling', training: 'Sluttspel og strategi'
};
const teacherIds = ['springar-midten', 'matt-eller-patt', 'gaffel'];
const byLesson = new Map(lessons.map((lesson, index) => [lesson.id, index]));
const board = new Board(byId('board'), pick, cancelSelection, drag);

let mode = 'home', view = 0;
let session, exercise, review, editor, round, workshop, cursor = 0;
const workshopVisits = new Map();
const puzzleReplies = new Map();
let flipped = false, selected = null, status = '';
let openingRows, openings;
let teacherPreview;
let teacherMarks = [];
let teacherBranches = {};
let teacherMarking = false, teacherFrom = '';
let showOpeningPlan = false;
let legalKey = '', historyKey = '';

const setup = byId('setup');
const work = byId('work');
const mainActions = byId('primary-actions');
const moreActions = byId('secondary-actions');
const structure = byId('activity');
const getGame = () => exercise?.demo?.game || session?.game || teacherPreview || exercise?.attempt || exercise?.game || review?.position;
const getPlayable = () => session ? session.canMove : !exercise?.demo && !exercise?.preview && (!exercise?.done || mode === 'teacher') && !exercise?.attempt && Boolean(getGame());
const note = (message, move) => {
  status = message || (move ? sideName(move.color) + ' · ' + nameMove(move) + '.' : '');
  render();
};

document.querySelectorAll('[data-open]').forEach(control => {
  control.addEventListener('click', () => open(control.dataset.open));
});
byId('last-game').addEventListener('click', () => open('library'));
function homeProgress() {
  const resume = byId('continue');
  const prev = byLesson.get(local.state.last);
  const next = prev == null || local.state.completed[local.state.last] ? nextStep(local.state) : prev;
  resume.hidden = prev == null;
  resume.textContent = 'Hald fram · ' + lessons[next].title;
  resume.onclick = () => open('learn', next);
  byId('last-game').hidden = !local.state.games.length;
  byId('last-game').textContent = 'Mine parti (' + local.state.games.length + ')';
}
function historyPage() {
  const list = element('div','','steps');
  for (const [i,pgn] of local.state.games.entries()) {
    try {
      const game = importGame(pgn).game;
      const moves = game.line.slice(0,6).map(m=>m.san).join(' ');
      list.append(button((i ? i+1+'. ' : 'Sist spelt · ') + moves + ' · ' + game.line.length + ' halvtrekk',
        () => startReview(game,{ parent:'library' }), 'quiet'));
    } catch { list.append(element('p','Dette partiet kunne ikkje lesast.')); }
  }
  showSetup(element('p',local.state.games.length ? 'Vel eit parti for å gå gjennom trekka. Du kan slette historikken i innstillingane.' : 'Ingen parti er lagra her.'),list);
}
function back(label,action) {
  const control = byId('back');
  control.hidden = !label;
  control.textContent = label || '';
  control.onclick = action || null;
}
function boardsPage() {
  const choices = element('div','','steps');
  for (const [label, action] of [
    ['Vis ei oppgåve · teikn piler og samanlikn forslag',()=>open('teacher')],
    ['Fritt brett · prøv trekk frå start',()=>startReview(new Game())],
    ['Bygg ei stilling · plasser brikkene sjølv',openEditor],
    ['Undersøk eit parti · lim inn eller opne PGN og FEN',()=>open('import')]
  ]) choices.append(button(label,action,'tool'));
  showSetup(element('p','For alle. Vis ei stilling til klassa eller undersøk trekka i ro og mak.'),choices);
}
const practiceItems=[...deeperPositions.map(extend),...scenarios];
function practicePage() {
  const cols = element('div','','more-paths');
  for (const theme of ['Sluttspel','Strategi']) {
    const col = element('section','','steps');
    col.append(element('h3',theme),element('p',theme==='Sluttspel' ? 'Få bonden i mål og bruk kongen aktivt.' : 'Sjå kva som er truga, og gjer brikkene klare.'));
    deeperPositions.forEach((item,i)=>{
      if (item.theme === theme) col.append(button((local.state.completed[item.id] ? '✓ ' : '') + item.title+' · 2 steg',()=>open('practice',i+openingCourses.length),'quiet'));
    });
    col.append(element('h3','Prøv ein plan'),element('p','Spel fleire trekk. Sjå korleis motstandaren svarar.'));
    scenarios.forEach((item,i)=>{
      if(item.theme===theme) col.append(button((local.state.completed[item.id]?'✓ ':'')+item.title+' · '+item.steps.length+' steg',()=>open('practice',i+deeperPositions.length+openingCourses.length),'quiet'));
    });
    col.append(button('Skriv ut lærarhefte · '+theme.toLowerCase(),()=>printChapters(practiceItems.filter(p=>p.theme===theme),theme),'tool'));
    cols.append(col);
  }
  showSetup(cols);
}
byId('settings').addEventListener('click', () => local.show(change=>{
  if (change === 'progress') { workshopVisits.clear(); if(mode==='puzzles') return open('puzzles'); }
  if (mode==='library') historyPage();
  else if (['world','map','training'].includes(mode)) open(mode,cursor);
  else render();
}));
byId('about').addEventListener('click', () => showDialog('Om sjakk', [
  element('p', 'Sjakkstien køyrer på denne eininga. Du kan spele to saman, øve med den lokale Stockfish-motoren og ta med eigne parti som FEN eller PGN.'),
  element('p', 'Spel med vanlege sjakkreglar. Materialtesten kjenner att vanlege daude stillingar. Sjeldne, låste stillingar kan krevje ei manuell avgjerd.'),
  element('p', 'Sjakkstien © 2026 Kjellove Bjørge. GNU GPL versjon 3 gjev deg rett til å dele og endre programmet. Programmet blir levert utan garanti.'),
  externalLink('Les GPLv3-lisensen', 'COPYING'),
  externalLink('Lisensar, opphav og byggjemåte', 'KJELDER.md'),
  externalLink('Last ned korresponderande kjelde', 'source/sjakkstien-kjelde.zip'),
  externalLink('Kjelde til den valfrie fullmotoren', 'source/stockfish-full-kjelde.zip')
]));

function externalLink(label, href) {
  const link = element('a', label, 'vp-button vp-button--tool');
  link.href = href;
  return link;
}

function open(next, lessonIndex = 0) {
  session?.stop();
  cancelStudySearch();
  byId('pilot').replaceChildren();
  session = exercise = review = editor = round = workshop = teacherPreview = null;
  teacherMarks = [];
  teacherMarking = false;
  teacherFrom = '';
  showOpeningPlan = false;
  flipped = false;
  selected = null;
  status = '';
  mode = next;
  structure.dataset.mode = mode;
  back();
  byId('progress').textContent = '';
  byId('tools').open = byId('more-moves').open = byId('history').open = false;
  if (['teacher','editor','import'].includes(mode)) back('Tavle og analyse',()=>open('boards'));
  if (mode==='workshop') back('Alle opningar',()=>open('openings'));
  view++;
  showSetup();
  byId('extra').replaceChildren();
  byId('home').hidden = next !== 'home';
  byId('intro').hidden = next !== 'home';
  structure.hidden = next === 'home';
  work.hidden = true;
  byId('activity-title').textContent = modes[next] || '';
  if (view > 1) byId(next === 'home' ? 'home-title' : 'activity-title').focus({preventScroll:true});
  window.scrollTo(0,0);
  if (next === 'home') homeProgress();
  if (next === 'library') historyPage();
  if (next === 'boards') boardsPage();
  if (next === 'map') showSetup(...landscape(local.state,w=>open('world',w.start),i=>open('learn',i)));
  if (next === 'world') {
    cursor=lessonIndex;
    const w=worldOf(cursor);
    back('Verdskart',()=>open('map'));
    byId('activity-title').textContent='Verd ' + (w.index+1) + ' av 8';
    showSetup(chapter(w,local.state,i=>open('learn',i)));
  }
  if (next === 'play') showSetup(playForm(beginPlay));
  if (next === 'learn') openLesson(lessonIndex);
  if (next === 'training') practicePage();
  if (next === 'practice') openTraining(lessonIndex);
  if (next === 'puzzles') openPuzzles();
  if (next === 'teacher') openTeacher(0);
  if (next === 'import') showSetup(importForm((game, tree) => startReview(game, { tree })),
    button('Bygg ei stilling', openEditor, 'tool'));
  if (next === 'openings') openOpenings();
  if (next === 'workshop') openWorkshop(lessonIndex);
}

function openEditor() {
  open('editor');
  editor = new PositionEditor(note, game => startReview(game));
  showSetup(editor.form);
  activate();
}

function activate() {
  work.hidden = false;
  selected = null;
  status = '';
  legalKey = historyKey = '';
  render();
}

function beginPlay(config) {
  session?.stop();
  if (mode !== 'play') open('play');
  showSetup();
  const current = new Play(config, (message, move) => {
    if (current.game.line.length <= 600)
      local.record(current.game.line.length ? current.game.exportPgn() : '',current);
    note(message, move);
  }, () => note(''));
  session = current;
  flipped = config.machine && config.human === 'b';
  activate();
  current.boot();
}

function openLesson(index, focus = false) {
  cursor = index;
  exercise = new Exercise(lessons[index]);
  const w = worldOf(index);
  local.state.last = exercise.item.id;
  local.save();
  flipped = false;
  back('← '+w.name,()=>open('world',index));
  byId('activity-title').textContent = exercise.item.title;
  showSetup();
  activate();
  if (focus) { board.focus(); structure.scrollIntoView({block:'start'}); }
}

function openTraining(index) {
  const choices = [...openingCourses, ...practiceItems];
  const item = choices[index];
  if (!item) return;
  cursor = index;
  exercise = item.paths ? new Practice(item) : item.turns ? new OpeningExercise(item) : new Exercise(item);
  flipped = exercise.game.turn === 'b';
  back(item.turns ? 'Alle opningar' : 'Alle øvingar',()=>open(item.turns?'openings':'training'));
  byId('activity-title').textContent = item.title;
  showSetup();
  activate();
  if(item.paths) note(item.intro);
}

async function openDailyPuzzle() {
  const { date, id } = dailyLaunch;
  const request = view;
  const setupNote = element('p', 'Lastar dagens sjakknøtt …');
  const free = externalLink('Til Sjakkstien', './');
  showSetup(setupNote, free);
  try {
    const { puzzles } = await loadData('notter.json');
    if (request !== view) return;
    const puzzleId = dailyPuzzleId(DagensCalendar.ordinal(date), daily.info(date).level);
    const item = puzzles.find(puzzle => puzzle.id === puzzleId);
    if (!item) throw new Error('Manglar dagsnøtta');
    exercise = new Exercise(item);
    const progress = VyrdepilStorage.getGameState('dagsnotta-sjakk');
    if (progress?.date === date && progress.puzzleId === puzzleId && Array.isArray(progress.moves)) {
      for (const move of progress.moves.slice(0, item.mate)) {
        if (!exercise.answers().includes(move) || exercise.done) break;
        exercise.move(move);
      }
    }
    if (daily.records()[date]?.[id]?.status >= daily.rank.complete) exercise.done = true;
    showSetup(free);
    flipped = exercise.game.turn === 'b';
    activate();
    if (exercise.done) note('Du har løyst dagens sjakknøtt.');
  } catch {
    if (request === view) setupNote.textContent = 'Dagens sjakknøtt kunne ikkje lastast. Last sida på nytt for å prøve att.';
  }
}

function saveDailyPuzzle() {
  const { date, id } = dailyLaunch;
  if (date !== daily.today()) return;
  if (!exercise.attempt) {
    const moves = exercise.game.line.filter((_, index) => index % 2 === 0).map(uci);
    VyrdepilStorage.setGameState('dagsnotta-sjakk', { date, puzzleId: exercise.item.id, moves });
  }
  if (exercise.done) daily.store(id, date, 'solved', null, daily.attemptScore(id, date));
  else daily.store(id, date, 'started');
}

function openPuzzles() {
  const request = view;
  puzzleSetup({
    current: () => request === view,
    local,
    onRound: (items,finish,count) => {
      if (!items) { work.hidden=true; exercise=round=null; byId('progress').textContent=''; return; }
      round={items,finish,count};
      openPuzzle(0);
    },
    note
  });
}

function seenPuzzle() {
  const stream=local.state.stream;
  if (!stream.seen.includes(exercise.item.id)) stream.seen.push(exercise.item.id);
  stream.current=null;
  round.count(round.items.length-cursor-1);
  local.save();
}
function advancePuzzle() {
  seenPuzzle();
  if (cursor+1===round.items.length) { work.hidden=true; exercise=null; byId('progress').textContent=''; round.finish(); }
  else { openPuzzle(cursor+1); board.focus(); }
}
function openPuzzle(index) {
  cursor = index;
  local.state.stream.current=round.items[index].id;
  local.save();
  exercise = new Exercise(round.items[index], false, puzzleReplies);
  flipped = exercise.game.turn === 'b';
  activate();
}

function openTeacher(index) {
  cursor = index;
  exercise = new Exercise(lessons[byLesson.get(teacherIds[index])], true);
  teacherPreview = null;
  teacherMarks = [];
  teacherBranches = {};
  teacherFrom = '';
  teacherMarking = false;
  const chapters = setup.querySelector('select') ? null
    : selectField('Tavleoppdrag', teacherIds.map((id, i) => [String(i), lessons[byLesson.get(id)].title]), String(index));
  if (chapters) {
    const tools = element('div', '', 'chess-actions');
    chapters.select.addEventListener('change', () => openTeacher(Number(chapters.select.value)));
    tools.append(chapters.wrapper, button('Fullskjerm', async () => {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (structure.requestFullscreen) await structure.requestFullscreen().catch(() => note('Fullskjerm er utilgjengeleg på denne eininga.'));
      else note('Fullskjerm er utilgjengeleg på denne eininga.');
    }), button('Skriv ut med eiga fasit', () => printChapters(teacherIds.map(id => lessons[byLesson.get(id)]))));
    showSetup(tools);
  } else {
    setup.querySelector('select').value = String(index);
  }
  activate();
}

async function openOpenings() {
  const request = view;
  showSetup(element('p', 'Lastar det lokale opningsregisteret …'));
  try {
    openingRows ||= await loadData('opningar.json');
    openings ||= openingIndex(openingRows);
    if (request !== view) return;
    showSetup(portal(openingRows,
      (entry,side,preview) => open('workshop',{entry,side,preview}),
      (moves,name)=>startReview(previewOpening(moves),{name,fromOpening:true}),
      index=>open('practice',index)));
  } catch (error) {
    if (request === view) showSetup(element('p', error.message), button('Prøv att', openOpenings));
  }
}

async function openWorkshop(initial) {
  const request = view;
  showSetup(element('p', 'Lastar den lokale opningsteorien …'));
  try {
    openingRows ||= await loadData('opningar.json');
    if (request !== view) return;
    const controls = workshopSetup((entry, settings) => {
      if (!entry) {
        workshop = exercise = null;
        work.hidden = true;
        return;
      }
      const key = 'opning-' + [entry.id, settings.side, settings.scope].filter(Boolean).join('-');
      if (!workshopVisits.has(key)) workshopVisits.set(key, { moves: new Map(), seed: local.state.openingRounds[key] || 0 });
      const seen = workshopVisits.get(key);
      workshop = { entry, settings: { ...settings, book: openingRows, memory: seen.moves, seed: seen.seed } };
      byId('activity-title').textContent = entry.name;
      startWorkshop(initial?.preview ?? true);
    },initial);
    showSetup(controls);
  } catch (error) {
    if (request === view) showSetup(element('p', error.message), button('Prøv att', openWorkshop));
  }
}

function startWorkshop(preview = false) {
  studyEngine.cancel();
  const { entry, settings } = workshop;
  workshop.motor = '';
  exercise = new WorkshopRound(entry, { ...settings, preview });
  workshop.pilot=null;
  byId('pilot').replaceChildren();
  flipped = settings.side === 'b';
  if(preview) return goTheory(entry.lines.find(l=>!settings.scope || l.group===settings.scope),1);
  activate();
  if (!preview) {
    const reply = exercise.replies.at(-1);
    note(reply ? 'Motspel: ' + workshopNotation(reply.san) + '. ' + reply.explanation : 'Spel fyrste teoritrekk.');
  }
}

function goTheory(line,ply) {
  const focus=document.activeElement;
  const index=[...byId('pilot').querySelectorAll('button,select')].indexOf(focus);
  const pilot=workshop.pilot=frame(workshop.entry,line,ply);
  pilot.lines=workshop.entry.lines.filter(l=>!workshop.settings.scope || l.group===workshop.settings.scope);
  Object.assign(exercise,{game:pilot.game,arrow:pilot.arrow,marks:pilot.marks});
  activate();
  byId('pilot').replaceChildren(choices(pilot,workshop.entry,goTheory,{element,button,selectField}));
  if(index>=0) byId('pilot').querySelectorAll('button,select')[index]?.focus({preventScroll:true});
}
function shiftTheory(by) {
  const {line,ply}=workshop.pilot;
  goTheory(line,ply+by);
}
function workshopActions() {
  if(workshop.pilot) {
    const {ply,path}=workshop.pilot;
    return [['Førre trekk',()=>shiftTheory(-1),'tool',ply===1],
      ...(ply===3 && workshop.entry.id==='dronninggambit'?[]:[['Neste trekk',()=>shiftTheory(1),'primary',ply===path.length]]),
      ['Øv sjølv',()=>{startWorkshop();board.focus();},'positive']];
  }

  return [
    ...(exercise.done ? [['Neste repetisjon', () => { startWorkshop(); board.focus(); }, 'primary']]
      : [['Hint ' + Math.min(4, exercise.hint + 1) + ' av 4', () => note(exercise.help()), 'tool']]),
    ['Sjå teorien', () => startWorkshop(true), 'tool'],
    ['Spør Stockfish Lite', workshopAdvice, 'tool']
  ];
}

async function workshopAdvice() {
  const current = exercise;
  const game = current.game;
  const fen = game.chess.fen();
  try {
    note('Stockfish undersøkjer denne stillinga …');
    const answer = await studyEngine.search(game, { nodes: 9000 });
    if (exercise !== current || game.chess.fen() !== fen || !workshop) return;
    const candidate = game.legal.find(move => uci(move) === answer.move);
    if (!candidate) return;
    workshop.motor = 'Motorråd frå Stockfish Lite · ' + candidate.san + ' · ' + nameMove(candidate) +
      '. Dette er ei rask motorvurdering. Teoripakka bruker dokumenterte opningstrekk.';
    note('Motorrådet er klart.');
  } catch (error) {
    if (exercise === current && error.name !== 'AbortError') note(error.message);
  }
}

function renderWorkshop() {
  if(workshop.pilot) {
    const {title,ply,path}=workshop.pilot;
    byId('task-text').textContent=title;
    byId('progress').textContent='Teori · '+ply+(ply>3?' av '+path.length:'');
    const refs=element('details','','vp-accordion');
    const list=element('ul');
    for(const item of exercise.book.refs.filter(l=>!workshop.settings.scope || l.group===workshop.settings.scope))
      list.append(element('li',item.name+' · '+item.reference.eco));
    refs.append(element('summary','Teoriliner frå opningsboka'),list);
    const plan=element('details','','opening-explanation');
    plan.append(element('summary',workshop.entry.name+' · Kva vil dei to sidene?'),
      element('p','Kvit · '+workshop.entry.white),element('p','Svart · '+workshop.entry.black));
    byId('extra').replaceChildren(plan,refs);
    return;
  }
  const entry = workshop.entry;
  const records = local.state.completed[exercise.item.id];
  const explanation = element('section', '', 'opening-explanation');
  explanation.append(element('h3', entry.name + ' · ' + entry.eco));
  if (exercise.replies.length) {
    const replies = exercise.replies.map(edge => workshopNotation(edge.san)).join(', ');
    explanation.append(element('p', 'Motspel i denne runden: ' + replies + '.'));
  }
  if (records) {
    const repetitions = local.state.openingRounds[exercise.item.id] || 0;
    explanation.append(element('p', 'Lagra repetisjonar: ' + repetitions + (records.level === 2
      ? '. Siste runde utan hint.' : '. Siste runde med hjelp.')));
  }
  if (workshop.motor) explanation.append(element('p', workshop.motor, 'vp-notice'));
  byId('extra').replaceChildren(explanation);
}

function startReview(source, options = {}) {
  const origin = options.parent || (options.fromOpening ? 'openings' : mode === 'play' ? 'library' : 'boards');
  open('review');
  back(modes[origin],()=>open(origin));
  const tree = options.tree || new Variations(source);
  const node = tree.main[options.ply ?? source.line.length];
  review = { ...options, source, tree, node, position: tree.gameAt(node), ply: node.ply, analysisRun: 0 };
  if (options.name) byId('activity-title').textContent = options.name;
  activate();
  if (options.retry) note('Prøv eit alternativ før du opnar motorvurderinga.');
  if (!openings) {
    loadData('opningar.json').then(rows => {
      openingRows ||= rows;
      openings ||= openingIndex(rows);
      if (mode === 'review') render();
    }).catch(() => {});
  }
}

function reviewAt(node) {
  cancelStudySearch();
  review.analysisRun++;
  review.analysis = '';
  review.node = node;
  review.ply = node.ply;
  review.branch = review.tree.main[node.ply] !== node;
  review.position = review.tree.gameAt(node);
  selected = null;
  note('');
}

async function reviewTurningPoints() {
  const current = review;
  const run = ++current.analysisRun;
  const running = () => review === current && current.analysisRun === run;
  current.turningPoints = null;
  note('Leitar etter vendepunkt …');
  try {
    current.turningPoints = await findTurningPoints(current.source, selectedReviewEngine(), {
      running, update: (done, all) => note('Undersøkt ' + done + ' av ' + all + ' stillingar …')
    });
    if (running()) note('Gjennomgangen er klar.');
  } catch (error) {
    if (running() && error.name !== 'AbortError') note(error.message);
  }
}

function showPromotion(moves) {
  showDialog('Vel forvandlingsbrikke', moves.map(move => button(pieceNames[move.promotion], () => {
    closeDialog();
    playMove(uci(move));
  }, 'tool')));
}

function pick(square) {
  if (exercise?.demo || (exercise?.done && mode !== 'teacher')) return;
  if (editor) { editor.put(square); return; }
  if (mode === 'teacher' && teacherMarking) {
    if (!teacherFrom) { teacherFrom = square; note('Vel ruta pila skal peike mot.'); return; }
    teacherMarks = [teacherFrom, square];
    teacherMarking = false;
    teacherFrom = '';
    note('Pil frå ' + teacherMarks[0] + ' til ' + teacherMarks[1] + '.');
    return;
  }
  if (exercise) exercise.showingHint = false;
  if (exercise?.diagram && !teacherPreview) {
    if (mode === 'teacher' && !showOpeningPlan) {
      if (exercise.found.has(square)) exercise.found.delete(square);
      else exercise.found.add(square);
      note('Forslag på brettet: ' + Array.from(exercise.found).join(', ') + '.');
    } else {
      complete(exercise.choose(square));
    }
    return;
  }
  if (!getPlayable()) return;
  const game = getGame();
  const piece = game.chess.get(square);
  if (selected && selected !== square) {
    const moves = readMoves(game, selected).filter(move => move.to === square);
    if (moves.length > 1) { showPromotion(moves); return; }
    if (moves.length) { playMove(uci(moves[0])); return; }
    if (!piece || piece.color !== game.turn) { note('Frå ' + selected + ' til ' + square + ' er ikkje lovleg no.'); return; }
  }
  selected = selected !== square && piece?.color === game.turn ? square : null;
  note(selected ? square + ' · ' + pieceNames[piece.type] + ' vald.' : 'Vel ei brikke som har tur.');
}

function cancelSelection() {
  if (exercise?.done || exercise?.demo) return;
  selected = null;
  teacherMarking = false;
  note('Valet er fjerna.');
}

function drag(from, to) {
  if (!getPlayable() || !getGame() || from === to) return;
  selected = from;
  pick(to);
}

function transfer() {
  const previous=exercise;
  exercise=new Exercise(course(previous.item).task);
  exercise.usedHint=previous.usedHint;
  exercise.flipped=flipped=exercise.item.id==='snu'||exercise.game?.turn==='b';
  activate();
  board.focus();
}
function tryDefence() {
  const assisted=exercise.usedHint;
  exercise=new Exercise(defence);
  exercise.usedHint=assisted;
  flipped=true;
  activate();
  board.focus();
}
function showExample(step) {
  selected=null;
  exercise.demo=step?{...example(exercise,step),step}:null;
  if(!step) { exercise.usedHint=true; board.focus(); }
  note('');
}
function replayAt(step) {
  selected=null;
  exercise.demo=step?replay(exercise,step):null;
  if(!exercise.done) exercise.usedHint=true;
  note(step?'':exercise.completion || exercise.item.intro);
}
function checkWorld() {
  exercise.quiz=true;
  exercise.reverse=Math.random()<.5;
  note('');
}
function answerWorld(correct) {
  if(!correct) {
    exercise.usedHint=true;
    note('Sjå på stillinga ein gong til. '+exercise.item.reason);
    return;
  }
  exercise.quiz=false;
  exercise.checked=true;
  complete(checks[exercise.item.id][3]);
}
function complete(message) {
  if(mode==='learn' && exercise.done && (!exercise.item.transfer || (exercise.item.id==='gaffel' && !exercise.item.defence) || (checks[exercise.item.id] && !exercise.checked))) {
    exercise.completion=message;
    note(message);
    return;
  }
  if (mode === 'daily') {
    saveDailyPuzzle();
    note(message);
    return;
  }
  if (exercise.done && mode !== 'teacher') {
    if(mode==='puzzles') seenPuzzle();
    exercise.completion = message;
    const key = exercise.item.id;
    recordResult(local.state.completed, key, Boolean(exercise.usedHint));
    if (workshop) {
      local.state.openingRounds[key] = Math.min(1000000, (local.state.openingRounds[key] || 0) + 1);
    }
    local.save();
  }
  note(message);
}

function playMove(notation) {
  if (!getPlayable()) return;
  if (mode === 'daily' && dailyLaunch.date !== daily.today()) {
    note('Ein ny dag har byrja. Hent dagens sjakknøtt frå Dagens utfordringar.');
    return;
  }
  const game = getGame();
  if (!game.legal.some(move => uci(move) === notation)) { note('Trekket er ulovleg i denne stillinga.'); return; }
  selected = null;
  if (session) {
    cancelStudySearch();
    session.make(notation);
    if (session.config.auto && !session.config.machine) flipped = session.game.turn === 'b';
    render();
  } else if (mode === 'teacher') {
    teacherPreview ||= exercise.game.at(0);
    const move = teacherPreview.move(notation, { study: true });
    note('', move);
  } else if (exercise) {
    if (workshop) {
      cancelStudySearch();
      workshop.motor = '';
    }
    const message = exercise.move(notation);
    if (mode === 'daily' && exercise.attempt) {
      daily.track(dailyLaunch.id, dailyLaunch.date, 'error', exercise.game.line.length + ':' + notation);
    }
    complete(message);
  } else if (review) {
    cancelStudySearch();
    review.analysis = '';
    const move = game.move(notation, { study: true });
    reviewAt(review.tree.add(review.node, move));
    note('', move);
  }
}

function ask(title, explanation, action) {
  showDialog(title, [element('p', explanation), button('Stadfest', () => {
    closeDialog();
    action();
  }, 'primary')]);
}

function claimDraw() {
  const game = session.game;
  if (game.claimReason()) {
    game.claim();
    session.stop();
    note('');
    return;
  }
  const claims = game.legal.filter(move => game.claimReason(uci(move)));
  if (!claims.length) { note('Stillinga har enno ikkje nok repetisjonar eller trekk utan slag og bondetrekk.'); return; }
  const field = selectField('Vel trekket som ville utløyse kravet', claims.map(move => [uci(move), nameMove(move)]));
  showDialog('Krev remis', [field.wrapper, button('Krev utan å utføre trekket', () => {
    if (game.claim(field.select.value)) session.stop();
    closeDialog();
    note('');
  }, 'primary')]);
}

function exerciseActions() {
  const actions = [];
  if(exercise.demo?.length) {
    const {step,length}=exercise.demo;
    return [['Førre trekk',()=>replayAt(exercise.demo.step-1),'tool',step===1],
      ['Neste trekk',()=>replayAt(exercise.demo.step+1),'primary',step===length],
      [exercise.done?'Til resultatet':'Øv sjølv',()=>replayAt(0),'positive']];
  }
  if(exercise.item.paths && !exercise.done && !exercise.attempt) actions.push(['Sjå planen',()=>replayAt(1),'tool']);
  if(mode==='learn') {
    if(exercise.demo) return [
      exercise.demo.step===1?['Vis resultatet',()=>showExample(2),'primary']:['Sjå om att',()=>showExample(1),'tool'],
      ['Prøv sjølv',()=>showExample(0),'positive']];
    if(exercise.quiz) {
      const [,right,wrong]=checks[exercise.item.id];
      const choices=[[right,()=>answerWorld(true),'tool'],[wrong,()=>answerWorld(false),'tool']];
      return exercise.reverse?choices.reverse():choices;
    }
    if(exercise.done && !exercise.item.transfer) return [['Prøv i ei ny stilling',transfer,'positive']];
    if(exercise.done && exercise.item.id==='gaffel' && !exercise.item.defence) return [['Prøv motspelet',tryDefence,'positive']];
    if(exercise.done && checks[exercise.item.id] && !exercise.checked) return [['Forklar kvifor',checkWorld,'positive']];
    if(!exercise.item.transfer && !exercise.done && !exercise.attempt) actions.push(['Sjå døme',()=>showExample(1),'tool']);
  }
  if (exercise.attempt) actions.push(['Prøv att', () => {
    exercise.attempt = null; exercise.arrow=[]; selected = null; note('Prøv eit nytt trekk.');
  }, 'primary']);
  if (!exercise.done) actions.push(['Hint ' + Math.min(4, exercise.hint + 1) + ' av 4' + (exercise.hint>=3?' · Vis eit forslag':''), () => {
    exercise.usedHint = true;
    exercise.showingHint = true;
    selected = null;
    if (mode === 'daily') daily.track(dailyLaunch.id, dailyLaunch.date, 'hint',
      exercise.game.line.length + ':' + (exercise.hint + 1));
    complete(exercise.help());
  }, 'tool']);
  if (exercise.done) {
    if (mode === 'learn' && cursor < lessons.length - 1) {
      const next = worldOf(cursor+1);
      actions.push([next === worldOf(cursor) ? 'Neste oppdrag' : 'Neste verd · ' + next.name, () => openLesson(cursor + 1, true), 'positive']);
    } else if (mode === 'practice') {
      const next = practiceItems.findIndex((p,i)=>i+openingCourses.length>cursor && p.theme===exercise.item.theme);
      if (next>=0) actions.push(['Neste øving',()=>openTraining(next+openingCourses.length),'positive']);
      else actions.push(['Vel ny øving',()=>open(exercise.item.turns?'openings':'training'),'positive']);
    } else if (mode === 'learn') {
      actions.push(['Utforsk opningar',()=>open('openings'),'positive']);
    } else if (mode === 'puzzles') {
      actions.push(['Neste nøtt',advancePuzzle,'positive']);
    } else if (mode !== 'daily') {
      actions.push(['Til framsida', () => open('home'), 'positive']);
    }
  }
  if(exercise.done && (exercise.item.paths || mode==='puzzles')) actions.push(['Sjå trekka om att',()=>replayAt(1),'tool']);
  if(mode==='puzzles' && !exercise.done) actions.push(['Hopp over',advancePuzzle,'tool']);
  return actions;
}

function resetExercise() {
  if (mode === 'practice') openTraining(cursor);
  else if (mode === 'learn') openLesson(cursor, true);
  else if (mode === 'puzzles') openPuzzle(cursor);
  else resetTeacher();
}

function resetTeacher() {
  teacherPreview = null;
  selected = null;
  exercise.found.clear();
  exercise.hint = 0;
  exercise.done = false;
  exercise.marks = [];
  showOpeningPlan = false;
  if (!exercise.diagram) exercise = new Exercise(exercise.item, true);
  note('Attende ved utgangspunktet.');
}

function teacherActions() {
  return [
    [showOpeningPlan ? 'Skjul svar' : 'Vis svar', () => {
      if (showOpeningPlan) { resetTeacher(); return; }
      resetTeacher();
      showOpeningPlan = true;
      if (exercise.diagram) {
        exercise.marks = exercise.item.squares;
      } else {
        exercise.marks = exercise.answers().flatMap(move => [move.slice(0, 2), move.slice(2, 4)]);
      }
      note(exercise.item.reason);
    }, 'primary'],
    ['Til startstillinga', resetTeacher, 'tool'],
    [teacherMarking ? 'Avbryt merking' : 'Teikn pil', () => {
      teacherMarking = !teacherMarking;
      teacherFrom = '';
      note(teacherMarking ? 'Vel fyrste rute.' : 'Merking avbroten.');
    }],
    ['Fjern merking', () => { teacherMarks = []; note('Merkinga er fjerna.'); }],
    ['Del oppdraget', shareTeacher],
    ...['A', 'B'].map(label => [teacherBranches[label] ? 'Prøv forslag ' + label : 'Lagre forslag ' + label, () => {
      if (teacherBranches[label]) {
        const saved = teacherBranches[label];
        teacherPreview = saved.game?.at(saved.game.line.length) || null;
        exercise.found = new Set(saved.squares);
        teacherMarks = [...saved.marks];
        showOpeningPlan = false;
        exercise.marks = [];
        note('Forslag ' + label + ' på brettet.');
        return;
      }
      if (!teacherPreview?.line.length && !exercise.found.size && !teacherMarks.length) {
        note('Legg inn eit forslag på brettet før du lagrar det.');
        return;
      }
      teacherBranches[label] = {
        game: teacherPreview?.at(teacherPreview.line.length),
        squares: [...exercise.found], marks: [...teacherMarks]
      };
      resetTeacher();
      teacherMarks = [];
      note('Forslag ' + label + ' er lagra. Brettet er attende ved start.');
    }])
  ];
}

function shareTeacher() {
  share('tavle=1:' + exercise.item.id,
    'Del oppdraget', 'Mottakaren opnar det same tavleoppdraget med fasiten skjult.');
}

function exportText(text, name) {
  if (globalThis.Vy?.downloadBlob) {
    globalThis.Vy.downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), name);
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = element('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function playActions() {
  const { game, config } = session;
  if (game.result) {
    return [
      ['Prøv siste trekk om att', () => {
        const source = session.game;
        startReview(source, { retry: true, ply: Math.max(0, source.line.length - 1) });
      }, 'primary'],
      ['Omkamp', () => beginPlay({ ...session.config, human: other(session.config.human) }), 'tool'],
      ['Last ned PGN', () => exportText(getGame().exportPgn(), 'sjakkparti.pgn')]
    ];
  }
  if (session.failed) return [
    ['Prøv motoren att', () => session.boot(), 'primary'],
    ['Hald fram to saman', () => session.local(), 'tool']
  ];
  if (session.handoff) return [['Gje vidare til ' + sideName(game.turn).toLowerCase(), () => session.handOver(), 'primary']];
  if (session.held) return session.busy ? [] : [['Hald fram', () => session.resume(), 'primary']];
  const actions = [['Pause', () => session.pause(), 'tool']];
  if ((!config.machine || config.practice) && game.line.length) {
    actions.push(['Angre', () => {
      if (session.config.machine) session.undo();
      else ask('Angre trekket?', 'Begge spelarane må vere samde om å ta trekket attende.', () => session.undo());
    }]);
  }
  if (config.machine && config.practice && session.canMove) actions.push(['Hint', playHint]);
  if (session.canMove) actions.push(['Krev remis', claimDraw]);
  if (!config.machine || session.humanTurn) {
    actions.push(['Tilby remis', () => {
      if (session.config.machine) { note('Mot maskina kan du krevje remis når reglane gjev høve til det.'); return; }
      ask('Godta remis?', 'Begge spelarane må vere samde.', () => session.finish('Remisavtale'));
    }]);
    actions.push(['Gje opp', () => {
      const side = session.game.turn;
      ask(sideName(side) + ' gjev opp?', 'Partiet sluttar når du stadfestar.', () => session.finish(sideName(side) + ' gav opp', other(side)));
    }]);
  }
  return actions;
}

async function playHint() {
  const current = session;
  const game = current.game;
  const key = game.chess.fen();
  note('Leitar etter eit trekk …');
  try {
    const { move } = await studyEngine.search(game, { nodes: 6000 });
    if (session === current && game.chess.fen() === key && current.canMove) {
      note('Undersøk brikka på ' + move.slice(0, 2) + '. Kva kan ho gjere?');
    }
  } catch (error) {
    if (session === current && error.name !== 'AbortError') note(error.message);
  }
}

function reviewActions() {
  return [
    ['Førre trekk', () => reviewAt(review.node.parent), 'tool', !review.node.parent],
    ['Neste trekk', () => reviewAt(review.node.children[0]), 'tool', !review.node.children.length],
    ...(review.branch ? [['Attende til partiet', () => reviewAt(review.tree.main[Math.min(review.ply, review.source.line.length)])]] : []),
    ['Motorvurdering', runReview, 'tool'],
    [review.full ? 'Byt til Lite i analysen' : 'Vel Full i analysen (99 MB)', () => {
      cancelStudySearch();
      review.analysisRun++;
      review.full = !review.full;
      review.analysis = '';
      review.turningPoints = null;
      note(review.full ? 'Full er vald. Nedlastinga byrjar når du startar ei motorvurdering.' : 'Lite er vald for neste motorvurdering.');
    }, 'tool'],
    ['Finn vendepunkt', reviewTurningPoints, 'tool', review.source.line.length < 2],
    ['Last ned PGN', () => exportText(review.tree.exportPgn(), 'sjakkparti.pgn')],
    ['Last ned FEN', () => exportText(getGame().chess.fen() + '\n', 'stilling.fen')],
    ['Del stillinga', () => share(positionFragment(getGame()), 'Del stillinga',
      'Lenkja inneheld brikkene, sida i trekket, rettane og teljarane.') ]
  ];
}

function scoreText(info) {
  if (!info) return 'Ingen ferdig vurdering.';
  if (info.type === 'mate') return (info.value > 0 ? 'Kvit' : 'Svart') + ' kan setje matt om ' + Math.abs(info.value) + ' trekk.';
  const number = new Intl.NumberFormat('nn', { maximumFractionDigits: 2, signDisplay: 'always' });
  const side = info.value > 20 ? 'Kvit står betre.' : info.value < -20 ? 'Svart står betre.' : 'Om lag jamt.';
  return side + ' Vurdering frå kvit si side ' + number.format(info.value / 100) + '. Djupn ' + info.depth + ', ' + info.time + ' ms.';
}

async function runReview() {
  const current = review;
  const game = review.position;
  const key = game.chess.fen();
  if (game.chess.isCheckmate() || game.chess.isStalemate()) { note(resultText(game.result)); return; }
  const played = current.node.children[0]?.move;
  const ticket = ++current.analysisRun;
  const engine = selectedReviewEngine();
  const currentSearch = () => review === current && current.analysisRun === ticket && game.chess.fen() === key && review.position === game;
  note('Undersøkjer stillinga med ' + engine.label + ' …');
  try {
    const result = await engine.search(game, { nodes: 18000 });
    if (!currentSearch()) return;
    const move = game.legal.find(candidate => uci(candidate) === result.move);
    let text = engine.label + ' føretrekkjer ' + nameMove(move) + '. ' + scoreText(result.info);
    if (played && uci(played) !== result.move) {
      const context = await engine.search(game, { nodes: 18000, rootMove: uci(played) });
      if (!currentSearch()) return;
      text += ' Spela trekk: ' + nameMove(played) + '. ' + scoreText(context.info);
    }
    review.analysis = text;
    review.suggestion = { node: review.node, moves: result.info?.pv || [result.move] };
    note('Motorvurderinga er klar.');
  } catch (error) {
    if (currentSearch() && error.name !== 'AbortError') note(error.message);
  }
}

function actionList(container, definitions) {
  const signature = JSON.stringify([view, definitions.map(([label, , style, disabled]) => [label, style, disabled])]);
  if (container.dataset.signature === signature) return;
  const previous = document.activeElement;
  const focusInside = container.contains(previous);
  const previousIndex = Array.from(container.children).indexOf(previous);
  const children = definitions.map(([label, action, variant, disabled]) => {
    const control = button(label, action, variant);
    control.disabled = Boolean(disabled);
    return control;
  });
  container.replaceChildren(...children);
  container.dataset.signature = signature;
  if (focusInside) {
    const next = children.find(item => item.textContent === previous.textContent && !item.disabled)
      || children.slice(Math.max(0, previousIndex)).find(item => !item.disabled)
      || children.find(item => !item.disabled);
    if (next) next.focus();
    else board.focus();
  }
}

function renderClock() {
  for (const [index, id] of ['top-clock', 'bottom-clock'].entries()) {
    const node = byId(id);
    node.hidden = !session?.clock;
    if (node.hidden) continue;
    const side = (index === 0) !== flipped ? 'b' : 'w';
    const turn = side === session.game.turn;
    const active = turn && !session.held && !session.handoff && !session.game.result;
    const millis = turn ? session.clock.remaining(side) : session.clock.times[side];
    const text = sideName(side) + ' · ' + clockText(millis) + (active ? ' · trekkjer' : '');
    if (node.textContent !== text) node.textContent = text;
  }
}

function renderHistory(game) {
  const detail = byId('history');
  detail.hidden = !game?.line.length || mode === 'teacher' || Boolean(exercise);
  if (detail.hidden) return;
  const key = game.start + '|' + game.line.map(uci).join(' ');
  if (key === historyKey) return;
  historyKey = key;
  byId('moves').replaceChildren(...game.line.map(move => element('li', sideName(move.color) + ' · ' + nameMove(move))));
}

function renderExtra(game) {
  if (workshop) { renderWorkshop(); return; }
  if (!review) return;
  const list = [];
  const index = openings && openingMatch(openings, game);
  const named = review.name || index?.name;
  if (named) {
    const description = named + (index?.transposed ? ' · same stilling via ei anna trekkrekkje' : '') +
      (index?.earlier ? ' · tidlegare i partiet' : '');
    list.push(element('p', description));
  }
  if (review.plans && !review.branch && review.ply === review.source.line.length) {
    list.push(...review.plans.map(text => element('p', text)));
  }
  const choices = review.node.children;
  if (choices.length > 1) {
    const panel = element('div', '', 'chess-actions');
    panel.append(...choices.map(node => button(node.move.san, () => reviewAt(node), 'tool')));
    list.push(element('h3', 'Vel ei trekkgrein'), panel);
  }
  if (review.suggestion?.node === review.node) {
    list.push(button('Legg motorlinja i treet', () => {
      const node = review.node;
      let next = node;
      const continuation = review.tree.gameAt(node);
      for (const uciMove of review.suggestion.moves) {
        const move = continuation.move(uciMove, { study: true });
        if (!move) break;
        next = review.tree.add(next, move);
      }
      reviewAt(next);
    }, 'tool'));
  }
  if (review.turningPoints) {
    const { sampled, points } = review.turningPoints;
    list.push(element('h3', 'Vendepunkt'), element('p', 'Motoren samanlikna spelte trekk og alternativ i ' + sampled + ' stillingar.'));
    if (!points.length) list.push(element('p', 'Motoren fann ingen tydelege utslag i dette utvalet.'));
    list.push(...points.map(point => button('Prøv att før ' + point.played.san + ' · halvtrekk ' + (point.ply + 1),
      () => {
        reviewAt(review.tree.main[point.ply]);
        note('Finn eit alternativ. Spel det på brettet eller sjå kva motoren føreslår.');
      }, 'tool')));
  }
  if (review.analysis) list.push(element('p', review.analysis));
  byId('extra').replaceChildren(...list);
}

function render() {
  if (mode === 'home') { homeProgress(); return; }
  if (work.hidden) return;
  const game = getGame();
  const diagram = editor?.diagram || exercise?.diagram;
  const last = game?.line.at(-1);
  const selection = game && getPlayable() && selected ? readMoves(game, selected) : [];
  const coordinates = local.state.coordinates || mode === 'learn';
  const visual=exercise?.demo||exercise;
  const marks = [...(visual?.marks || []), ...(visual?.found || []), ...teacherMarks];
  board.root.classList.toggle('high-contrast', local.state.contrast);
  board.render({ game, diagram, selected, targets: local.state.marks ? selection.map(move => move.to) : [],
    marks, arrow: mode === 'teacher' ? teacherMarks : visual?.arrow, last: last && mode !== 'teacher' ? [last.from, last.to] : null, flipped, coordinates, outerCoordinates: mode === 'teacher' || mode === 'learn' });
  for(const arrow of visual?.arrows||[]) board.renderArrow(arrow,true);
  guide(mode === 'teacher' ? null : visual,board);
  board.root.style.visibility = session?.handoff ? 'hidden' : '';
  board.root.inert = Boolean(session?.handoff);
  const result = !exercise && game?.result;
  byId('task-text').textContent = (editor ? 'Vel ei brikke frå lista og set henne på ei rute.' : exercise?.prompt) || (session ? session.config.machine
    ? ((session.config.practice ? 'Øving mot ' : 'Parti mot ') + session.engine.label) : 'To ved same brett' : '');
  if (review) byId('task-text').textContent = review.source.line.length ? 'Bla i trekka eller prøv eit anna trekk.' : 'Flytt ei brikke for å prøve ein idé.';
  if (mode==='teacher' && !teacherPreview && !showOpeningPlan && !status) status='Prøv forslag på brettet. Vis svaret når de er klare.';
  byId('turn-text').textContent = result || exercise?.done || exercise?.attempt || exercise?.preview ? '' : game ? sideName(game.turn) + ' trekkjer.' : '';
  byId('progress').textContent = workshop && !exercise.preview ? (exercise.answers===1?'Eitt eige teoritrekk':exercise.answers + ' eigne teoritrekk') : mode === 'learn' ? (cursor + 1) + ' av ' + lessons.length
    : exercise?.item.paths ? 'Steg '+(1+exercise.index/2)+' av '+exercise.item.steps.length
    : mode === 'puzzles' ? 'Nøtt · ' + exercise.item.rating
      : mode === 'teacher' ? (cursor + 1) + ' av ' + teacherIds.length
        : review ? 'Trekk ' + review.ply + ' av ' + review.source.line.length : '';
  if(mode==='puzzles' && exercise.item.mate) byId('turn-text').textContent='';
  const steps = byId('steps');
  if (mode==='learn') {
    const w = worldOf(cursor);
    byId('progress').textContent = 'Steg ' + (cursor-w.start+1) + ' av ' + (w.end-w.start);
    steps.replaceChildren(...Array.from({length:w.end-w.start},(_,j)=>{
      const i=j+w.start;
      const solved = mode==='learn' ? local.state.completed[lessons[i].id] : i<cursor || (i===cursor && exercise.done);
      return element('span','',solved ? 'finished' : i===cursor ? 'current':'');
    }));
  } else steps.replaceChildren();
  let feedback = result ? resultText(result) : status;
  if (!feedback && game?.chess.isCheck()) feedback = sideName(game.turn) + ' står i sjakk.';
  if(workshop?.pilot) feedback=workshop.pilot.why;

  if (!feedback && game && !exercise && !review && !editor) feedback = 'Vel brikka du vil flytte, så ruta ho skal til.';

  if (mode==='learn' && exercise.done) feedback = exercise.completion || exercise.item.reason;


  if (!exercise?.done && !exercise?.attempt && !result && status && game?.chess.isCheck() && !status.includes('sjakk')) feedback += ' ' + sideName(game.turn) + ' står i sjakk.';
  if(mode==='learn') {
    byId('progress').textContent+=' · '+(exercise.demo?'Døme '+exercise.demo.step+' av 2':exercise.quiz?'Verdsprøve':exercise.item.defence?'3 · Motspel':exercise.item.transfer?'2 · På eiga hand':'1 · Med støtte');
    if(exercise.demo || exercise.quiz) {
      byId('task-text').textContent=exercise.demo ? (exercise.demo.step===1?'Sjå etter regelen':'Sjå kva som endra seg') : checks[exercise.item.id][0];
      byId('turn-text').textContent='';
      feedback=exercise.demo?.text || status || 'Vel forklaringa som passar til brettet.';
    } else if(!status && !exercise.done) {
      feedback=exercise.rule || (diagram?'Merk rutene som passar.':'Vel brikka og så målet.');
    }
  }
  if(exercise?.demo?.length) {
    const {title,text,step,length}=exercise.demo;
    byId('progress').textContent='Døme · '+step+' av '+length;
    byId('task-text').textContent=title;
    byId('turn-text').textContent='';
    feedback=text;
  }
  if(mode==='puzzles' && !status && !exercise.done) feedback=concept(exercise.item);
  if(mode==='learn' && exercise.done && !exercise.quiz) {
    byId('task-text').textContent=exercise.checked?'Du forklarte kvifor!':exercise.item.defence?'Du fann forsvaret!':
      exercise.item.transfer?'Du brukte regelen!':'Første del er løyst!';
  }
  if(exercise?.attempt) byId('turn-text').textContent='Prøvetrekk · sjå kva som skjedde.';
  const live = byId('move-status');
  const state = exercise?.demo?'example':exercise?.quiz?(status?'retry':''):mode === 'teacher' ? '' : exercise?.done ? 'success' : exercise?.attempt || exercise?.missed ? 'retry' :
    exercise?.hint && (exercise.showingHint || workshop) && !selected && feedback ? 'hint' : feedback.startsWith('Godt trekk') || feedback.includes(' funne.') ? 'right' : '';
  live.dataset.state = state;
  if (state==='success' && !workshop) feedback = '✓ Du klarte det! ' + feedback;
  if (state==='hint') feedback = 'Hint ' + exercise.hint + ' av 4 · ' + feedback;
  live.hidden = !feedback;
  if (live.textContent !== feedback) live.textContent = feedback;
  const legal = game && getPlayable() && !(mode === 'teacher' && !showOpeningPlan) ? readMoves(game, selected) : [];
  const list = byId('legal-moves');
  const options = legal.map(move => [uci(move), nameMove(move)]);
  const key = JSON.stringify(options);
  if (key !== legalKey) {
    legalKey = key;
    setOptions(list, options.length ? options : [['', 'Ingen trekk tilgjengelege']]);
  }
  list.disabled = !legal.length;
  byId('play-legal').disabled = !legal.length;
  byId('coordinate-form').hidden = !game || !getPlayable();
  byId('more-moves').hidden = !game || Boolean(session?.handoff);
  renderHistory(game);
  renderClock();
  renderExtra(game);
  const all = session ? playActions() : mode === 'teacher' ? teacherActions() : workshop ? workshopActions() : exercise ? exerciseActions() : review ? reviewActions() : [];
  const advanced = all.filter(([name])=>/^(Krev remis|Tilby remis|Gje opp|Last ned|Del stillinga|Vel Full|Byt til Lite|Skriv ut)/.test(name));
  actionList(mainActions, all.filter(row=>!advanced.includes(row)));
  actionList(byId('advanced'),advanced);
  byId('tools').hidden = !advanced.length;
  byId('tools').querySelector('summary').textContent = session ? 'Partival' : 'Motor, deling og filer';
  const extra = [['Snu brettet', () => {
    flipped = !flipped;
    if (exercise) exercise.flipped = flipped;
    if (!exercise?.item.transfer && exercise?.item.id === 'snu' && !exercise.done) status = flipped ? 'No ser du brettet frå svart si side. Finn c6.' : 'Snu brettet slik at svart er nærast.';
    render();
  }]];
  if (exercise && !exercise.demo && mode !== 'teacher' && mode !== 'daily' && !workshop) extra.push(['Start oppgåva om att', resetExercise]);
  if (review?.fromOpening) extra.push(['Spel frå stillinga', () => {
    const fen = getGame().chess.fen();
    open('play');
    showSetup(playForm(config => beginPlay({ ...config, fen })));
  }]);
  actionList(moreActions, extra);
}

byId('coordinate-form').addEventListener('submit', event => {
  event.preventDefault();
  const input = byId('coordinate');
  const notation = input.value.trim().toLowerCase();
  if (/^[a-h][1-8][a-h][1-8]$/.test(notation) && getGame()) {
    const moves = getGame().legal.filter(move => uci(move).startsWith(notation));
    if (moves.length > 1) { showPromotion(moves); return; }
  }
  playMove(notation);
});
byId('play-legal').addEventListener('click', () => playMove(byId('legal-moves').value));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    session?.pause();
    cancelStudySearch();
  }
});
let lastTick = performance.now();
setInterval(() => {
  const now = performance.now();
  if (session?.clock && !session.game.adjudication) {
    if (now - lastTick > 2500) session.pause();
    if (!session.game.result) session.timeout();
    renderClock();
  }
  lastTick = now;
}, 200);

// The daily root worker installs the canonical homepage URL in its cache.
document.querySelector('.vp-brand')?.setAttribute('href', new URL('../../', import.meta.url).href);
const shared = readShared(location.hash);
open(dailyLaunch ? 'daily' : 'home');
if (dailyLaunch) {
  daily.navigation(dailyLaunch, document.querySelector('main'));
  if (dailyLaunch.current) openDailyPuzzle();
} else if (shared?.teacher && teacherIds.includes(shared.teacher)) {
  open('teacher');
  openTeacher(teacherIds.indexOf(shared.teacher));
} else if (shared?.game) {
  startReview(shared.game);
} else if (shared?.error) {
  open('import');
  showSetup(element('p', 'Stillinga i lenkja er ugyldig.'), importForm((game, tree) => startReview(game, { tree })));
}
startOffline(() => !session || Boolean(session.game.result));
