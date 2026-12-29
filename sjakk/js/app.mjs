// SPDX-License-Identifier: GPL-3.0-only
import { Variations } from './variations.mjs';
import { findTurningPoints } from './turning-points.mjs';
import { openingCourses, deeperPositions, OpeningExercise } from './training.mjs';
import { workshopNotation, WorkshopRound } from './opening-workshop.mjs';
import { workshopSetup } from './opening-workshop-ui.mjs';
import { Board } from './board.mjs';
import { Game, importGame, nameMove, other, pieceNames, sideName, uci } from './game.mjs';
import { Engine } from './engine.mjs';
import { PositionEditor } from './editor.mjs';
import { Exercise } from './exercises.mjs';
import { puzzleSetup } from './puzzle-packs.mjs';
import { groups, lessons } from './lessons.mjs';
import { openingIndex, openingMatch, loadData, previewOpening } from './study.mjs';
import { importForm, openingForm, playForm, showSetup } from './forms.mjs';
import { preferences } from './preferences.mjs';
import { Play } from './play.mjs';
import { recordResult } from './progress.mjs';
import { positionFragment, readShared, share } from './sharing.mjs';
import { startOffline } from './offline.mjs';
import { printChapters } from './teacher-print.mjs';
import { byId, button, clockText, closeDialog, element, readMoves, resultText, selectField, setOptions, showDialog } from './ui.mjs';

const local = preferences();
const studyEngine = new Engine();
const studyFull = new Engine('full');
function cancelStudySearch() { studyEngine.cancel(); studyFull.cancel(); }
const selectedReviewEngine = () => review?.full ? studyFull : studyEngine;
const modes = {
  learn: 'Lær sjakk', play: 'Spel', puzzles: 'Løys ei nøtt',
  teacher: 'Tavle for læraren', import: 'Undersøk eit parti', openings: 'Opningar', workshop: 'Opningsverkstad', review: 'Undersøk eit parti', editor: 'Bygg ei stilling', training: 'Opning, sluttspel og strategi'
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
const getGame = () => session?.game || teacherPreview || exercise?.attempt || exercise?.game || review?.position;
const getPlayable = () => session ? session.canMove : !exercise?.preview && (!exercise?.done || mode === 'teacher') && !exercise?.attempt && Boolean(getGame());
const note = (message, move) => {
  status = message || (move ? sideName(move.color) + ' · ' + nameMove(move) + '.' : '');
  render();
};

document.querySelectorAll('[data-open]').forEach(control => {
  control.addEventListener('click', () => open(control.dataset.open));
});
byId('last-game').addEventListener('click', () => {
  try {
    startReview(importGame(local.state.lastGame).game);
  } catch {
    local.state.lastGame = null;
    local.save();
    render();
  }
});
byId('continue').addEventListener('click', () => open('learn', byLesson.get(local.state.last) || 0));
byId('settings').addEventListener('click', () => local.show(render));
byId('about').addEventListener('click', () => showDialog('Om sjakk', [
  element('p', 'Sjakkstien køyrer på denne eininga. Du kan spele to saman, øve med den lokale Stockfish-motoren og ta med eigne parti som FEN eller PGN.'),
  element('p', 'Spel med vanlege sjakkreglar. Materialtesten kjenner att vanlege daude stillingar. Sjeldne, låste stillingar kan krevje ei manuell avgjerd.'),
  element('p', 'Sjakkstien © 2026 Kjellove Bjørge. GNU GPL versjon 3 gjev deg rett til å dele og endre programmet. Programmet blir levert utan garanti.'),
  externalLink('Les GPLv3-lisensen', 'COPYING'),
  externalLink('Lisensar, opphav og byggjemåte', 'KJELDER.md'),
  externalLink('Last ned korresponderande kjelde', 'source/sjakkstien-kjelde.tar.gz'),
  externalLink('Kjelde til den valfrie fullmotoren', 'source/stockfish-full-kjelde.tar.gz')
]));

function externalLink(label, href) {
  const link = element('a', label, 'vp-button vp-button--tool');
  link.href = href;
  return link;
}

function open(next, lessonIndex = 0) {
  session?.stop();
  cancelStudySearch();
  session = exercise = review = editor = round = workshop = teacherPreview = null;
  teacherMarks = [];
  teacherMarking = false;
  teacherFrom = '';
  showOpeningPlan = false;
  flipped = false;
  selected = null;
  status = '';
  mode = next;
  view++;
  showSetup();
  byId('extra').replaceChildren();
  byId('home').hidden = next !== 'home';
  byId('intro').hidden = next !== 'home';
  structure.hidden = next === 'home';
  work.hidden = true;
  byId('activity-title').textContent = modes[next] || '';
  byId(next === 'home' ? 'home-title' : 'activity-title').focus();
  if (next === 'home') {
    byId('continue').hidden = !local.state.remember || !byLesson.has(local.state.last);
    byId('last-game').hidden = !local.state.rememberGame || !local.state.lastGame;
  }
  if (next === 'play') showSetup(playForm(beginPlay));
  if (next === 'learn') openLesson(lessonIndex);
  if (next === 'training') openTraining(0);
  if (next === 'puzzles') openPuzzles();
  if (next === 'teacher') openTeacher(0);
  if (next === 'import') showSetup(importForm((game, tree) => startReview(game, { tree })),
    button('Bygg ei stilling', openEditor, 'tool'));
  if (next === 'openings') openOpenings();
  if (next === 'workshop') openWorkshop();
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
    if (local.state.rememberGame && current.game.line.length && current.game.line.length <= 600) {
      const pgn = current.game.exportPgn();
      if (pgn !== local.state.lastGame) {
        local.state.lastGame = pgn;
        local.save();
      }
    }
    note(message, move);
  }, () => note(''));
  session = current;
  flipped = config.machine && config.human === 'b';
  activate();
  current.boot();
}

function showLessonSelect() {
  const field = selectField('Vel oppdrag', lessons.map((lesson, index) =>
    [String(index), groups[lesson.group] + ' · ' + lesson.title]), String(cursor));
  field.select.addEventListener('change', () => openLesson(Number(field.select.value), true));
  showSetup(field.wrapper);
}

function openLesson(index, focus = false) {
  cursor = index;
  exercise = new Exercise(lessons[index]);
  local.state.last = exercise.item.id;
  local.save();
  flipped = false;
  if (!focus || !setup.querySelector('select')) showLessonSelect();
  else setup.querySelector('select').value = String(cursor);
  activate();
  if (focus) board.focus();
}

function openTraining(index) {
  const choices = [...openingCourses, ...deeperPositions];
  const item = choices[index];
  if (!item) return;
  cursor = index;
  exercise = item.turns ? new OpeningExercise(item) : new Exercise(item);
  flipped = exercise.game.turn === 'b';
  const picker = selectField('Øving', choices.map((choice, i) => [String(i), choice.theme
    ? choice.theme + ' · ' + choice.title : 'Opning · ' + choice.title]), String(index));
  picker.select.addEventListener('change', () => openTraining(Number(picker.select.value)));
  const teaching = element('div', '', 'chess-actions');
  for (const theme of ['Sluttspel','Strategi']) {
    teaching.append(button('Skriv ut lærarhefte · ' + theme.toLowerCase(),
      () => printChapters(deeperPositions.filter(position => position.theme === theme), 'Sjakkstien · ' + theme.toLowerCase()), 'tool'));
  }
  showSetup(picker.wrapper, teaching);
  activate();
  picker.select.focus();
}

function openPuzzles() {
  const request = view;
  puzzleSetup({
    current: () => request === view,
    completed: local.state.completed,
    onRound: items => { round = items; openPuzzle(0); },
    note
  });
}

function openPuzzle(index) {
  cursor = index;
  exercise = new Exercise(round[index], false, puzzleReplies);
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
    showSetup(button('Opne opningsverkstaden', () => open('workshop'), 'primary'), openingForm(openingRows, (moves, name, plans) => {
      startReview(previewOpening(moves), { name, plans, fromOpening: true });
    }));
  } catch (error) {
    if (request === view) showSetup(element('p', error.message), button('Prøv att', openOpenings));
  }
}

async function openWorkshop() {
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
      startWorkshop(true);
    });
    showSetup(controls, button('Søk i heile opningsboka', () => open('openings'), 'tool'));
  } catch (error) {
    if (request === view) showSetup(element('p', error.message), button('Prøv att', openWorkshop));
  }
}

function startWorkshop(preview = false) {
  studyEngine.cancel();
  const { entry, settings } = workshop;
  workshop.motor = '';
  exercise = new WorkshopRound(entry, { ...settings, preview });
  flipped = settings.side === 'b';
  activate();
  if (!preview) {
    const reply = exercise.replies.at(-1);
    note(reply ? 'Motspel: ' + workshopNotation(reply.san) + '. ' + reply.explanation : 'Spel fyrste teoritrekk.');
  }
}

function workshopActions() {
  if (exercise.preview) return [['Start repetisjon', () => { startWorkshop(); board.focus(); }, 'primary']];
  return [
    ...(exercise.done ? [['Neste repetisjon', () => { startWorkshop(); board.focus(); }, 'primary']]
      : [['Hint ' + Math.min(4, exercise.hint + 1) + ' av 4', () => note(exercise.help()), 'tool']]),
    ['Les teorien', () => startWorkshop(true), 'tool'],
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
  const entry = workshop.entry;
  const records = local.state.completed[exercise.item.id];
  const explanation = element('section', '', 'opening-explanation');
  explanation.append(element('h3', entry.name + ' · ' + entry.eco));
  for (const [side, goal] of [['Kvit', entry.white], ['Svart', entry.black]]) {
    const paragraph = element('p');
    paragraph.append(element('strong', side + ' · '), document.createTextNode(goal));
    explanation.append(paragraph);
  }
  if (exercise.preview) {
    const start = element('p', 'Pila viser eit nøkkeltrekk: ' + entry.key.slice(0, 2) + '–' + entry.key.slice(2) + '.');
    const variantList = element('ul');
    for (const item of exercise.book.refs.filter(line => !workshop.settings.scope || line.group === workshop.settings.scope)) {
      variantList.append(element('li', item.name + ' · ' + (item.reference?.eco || 'øving')));
    }
    const refs = element('details');
    refs.append(element('summary', 'Teoriliner frå opningsboka'), variantList,
      element('p', 'ECO-kodane viser kvar trekka er dokumenterte i den lokale Lichess-boka. Fleire trekk kan fungere i same stilling.'));
    explanation.append(start, refs);
  } else if (exercise.replies.length) {
    const replies = exercise.replies.map(edge => workshopNotation(edge.san)).join(', ');
    explanation.append(element('p', 'Motspel i denne runden: ' + replies + '.'));
  }
  if (records && local.state.remember) {
    const repetitions = local.state.openingRounds[exercise.item.id] || 0;
    explanation.append(element('p', 'Lagra repetisjonar: ' + repetitions + (records.level === 2
      ? '. Siste runde utan hint.' : '. Siste runde med hjelp.')));
  }
  if (workshop.motor) explanation.append(element('p', workshop.motor, 'vp-notice'));
  byId('extra').replaceChildren(explanation);
}

function startReview(source, options = {}) {
  open('review');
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
  if (editor) { editor.put(square); return; }
  if (mode === 'teacher' && teacherMarking) {
    if (!teacherFrom) { teacherFrom = square; note('Vel ruta pila skal peike mot.'); return; }
    teacherMarks = [teacherFrom, square];
    teacherMarking = false;
    teacherFrom = '';
    note('Pil frå ' + teacherMarks[0] + ' til ' + teacherMarks[1] + '.');
    return;
  }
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
  selected = null;
  teacherMarking = false;
  note('Valet er fjerna.');
}

function drag(from, to) {
  if (!getPlayable() || !getGame() || from === to) return;
  selected = from;
  pick(to);
}

function complete(message) {
  if (exercise.done && mode !== 'teacher') {
    const key = exercise.item.id;
    recordResult(local.state.completed, key, Boolean(exercise.usedHint));
    if (workshop && local.state.remember) {
      local.state.openingRounds[key] = Math.min(1000000, (local.state.openingRounds[key] || 0) + 1);
    }
    local.save();
  }
  note(message);
}

function playMove(notation) {
  if (!getPlayable()) return;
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
    complete(exercise.move(notation));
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
  if (exercise.attempt) actions.push(['Prøv att', () => {
    exercise.attempt = null; selected = null; note('Prøv eit nytt trekk.');
  }, 'primary']);
  if (!exercise.done) actions.push(['Hint ' + Math.min(4, exercise.hint + 1) + ' av 4', () => {
    exercise.usedHint = true;
    complete(exercise.help());
  }, 'tool']);
  if (exercise.done) {
    if (mode === 'learn' && cursor < lessons.length - 1) {
      actions.push(['Neste oppdrag', () => openLesson(cursor + 1, true), 'positive']);
    } else if (mode === 'training' && cursor < openingCourses.length + deeperPositions.length - 1) {
      actions.push(['Neste øving', () => openTraining(cursor + 1), 'positive']);
    } else if (mode === 'puzzles' && cursor < round.length - 1) {
      actions.push(['Neste nøtt', () => { openPuzzle(cursor + 1); board.focus(); }, 'positive']);
    } else {
      actions.push(['Til framsida', () => open('home'), 'positive']);
    }
  }
  return actions;
}

function resetExercise() {
  if (mode === 'training') openTraining(cursor);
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
  if (mode === 'home') {
    byId('continue').hidden = !local.state.remember || !byLesson.has(local.state.last);
    byId('last-game').hidden = !local.state.rememberGame || !local.state.lastGame;
    return;
  }
  if (work.hidden) return;
  const game = getGame();
  const diagram = editor?.diagram || exercise?.diagram;
  const last = game?.line.at(-1);
  const selection = game && getPlayable() && selected ? readMoves(game, selected) : [];
  const coordinates = local.state.coordinates;
  const marks = [...(exercise?.marks || []), ...(exercise?.found || []), ...teacherMarks];
  board.root.classList.toggle('high-contrast', local.state.contrast);
  board.render({ game, diagram, selected, targets: local.state.marks ? selection.map(move => move.to) : [],
    marks, arrow: mode === 'teacher' ? teacherMarks : exercise?.arrow, last: last && mode !== 'teacher' ? [last.from, last.to] : null, flipped, coordinates, outerCoordinates: mode === 'teacher' });
  board.root.style.visibility = session?.handoff ? 'hidden' : '';
  board.root.inert = Boolean(session?.handoff);
  const result = !exercise && game?.result;
  byId('task-text').textContent = (editor ? 'Vel ei brikke frå lista og set henne på ei rute.' : exercise?.prompt) || (session ? session.config.machine
    ? ((session.config.practice ? 'Øving mot ' : 'Parti mot ') + session.engine.label) : 'To ved same brett' : '');
  byId('turn-text').textContent = result ? '' : game ? sideName(game.turn) + ' trekkjer.' : '';
  byId('progress').textContent = workshop && !exercise.preview ? exercise.answers + ' eigne teoritrekk' : mode === 'learn' ? (cursor + 1) + ' av ' + lessons.length
    : mode === 'puzzles' ? (cursor + 1) + ' av ' + round.length
      : mode === 'teacher' ? (cursor + 1) + ' av ' + teacherIds.length
        : review ? 'Trekk ' + review.ply + ' av ' + review.source.line.length : '';
  let feedback = result ? resultText(result) : status;
  if (!feedback && game?.chess.isCheck()) feedback = sideName(game.turn) + ' står i sjakk.';
  if (!feedback && workshop && exercise?.preview) feedback = 'Følg pila og sjå kva trekket gjer før du startar repetisjonen.';
  if (!feedback) feedback = diagram ? 'Vel ei rute på brettet.' : 'Vel brikka du vil flytte.';
  if (!result && status && game?.chess.isCheck() && !status.includes('sjakk')) feedback += ' ' + sideName(game.turn) + ' står i sjakk.';
  const live = byId('move-status');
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
  actionList(mainActions, session ? playActions() : mode === 'teacher' ? teacherActions() : workshop ? workshopActions() : exercise ? exerciseActions() : review ? reviewActions() : []);
  const extra = [['Snu brettet', () => {
    flipped = !flipped;
    if (exercise) exercise.flipped = flipped;
    render();
  }]];
  if (exercise && mode !== 'teacher' && !workshop) extra.push(['Start oppgåva om att', resetExercise]);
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
open('home');
if (shared?.teacher && teacherIds.includes(shared.teacher)) {
  open('teacher');
  openTeacher(teacherIds.indexOf(shared.teacher));
} else if (shared?.game) {
  startReview(shared.game);
} else if (shared?.error) {
  open('import');
  showSetup(element('p', 'Stillinga i lenkja er ugyldig.'), importForm((game, tree) => startReview(game, { tree })));
}
startOffline(() => !session || Boolean(session.game.result));
