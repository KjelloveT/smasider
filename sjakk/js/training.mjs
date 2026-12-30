// SPDX-License-Identifier: GPL-3.0-only
import { Game, nameMove, uci } from './game.mjs';

const course = (id, title, side, start, turns) => ({ id, title, side, start, turns });
const step = (question, answer, reply, reason) => ({ question, answer, reply, reason });

export const openingCourses = [
  course('italiensk-kvit', 'Italiensk · spel kvit', 'w', ['e2e4','e7e5'], [
    step('Utvikle ein springar som trugar bonden på e5.', 'g1f3', 'b8c6', 'Springaren på f3 trugar e5. Svart forsvarar med springaren på c6.'),
    step('Få ut løparen slik at han peikar mot f7.', 'f1c4', 'g8f6', 'Løparen pressar f7. Svart utviklar springaren og aukar presset mot e4.'),
    step('Verna e4-bonden med ein bonde, samstundes som c1-løparen får veg ut.', 'd2d3', null, 'd3 vernar e4 og opnar diagonalen c1–h6. Kvit kan førebu rokade.')
  ]),
  course('italiensk-svart', 'Italiensk · spel svart', 'b', ['e2e4','e7e5','g1f3'], [
    step('Kvit trugar e5. Verna bonden ved å utvikle springaren på dronningsida.', 'b8c6', 'f1c4', 'c6-springaren held vakt om e5. Kvit peikar løparen mot f7.'),
    step('Få ut kongespringaren og legg press på e4.', 'g8f6', 'd2d3', 'Kvit forsvarar e4 med d3. To svarte springarar er i spel.'),
    step('Set kongeløparen på c5 for å peike mot f2 og opne veg for kort rokade.', 'f8c5', null, 'Løparen står ute og f8 er fri. Svart kan førebu O-O så lenge kongen kan passere trygt.')
  ]),
  course('dronninggambit-kvit', 'Dronninggambit · spel kvit', 'w', ['d2d4','d7d5'], [
    step('Utfordre bonden på d5 med c-bonden.', 'c2c4', 'e7e6', 'Svart vernar d5 med e6. Spørsmålet om sentrum står framleis ope.'),
    step('Set springaren frå dronningsida på ei rute som også pressar d5.', 'b1c3', 'g8f6', 'Utvikling og press i sentrum kjem i same trekk.'),
    step('Støtt d4-bonden med e-bonden og opna for løparen på f1.', 'e2e3', null, 'e3 vernar d4 og opnar for f1-løparen, som kan slå att på c4 om svart tek der.')
  ]),
  course('dronninggambit-svart', 'Dronninggambit · spel svart', 'b', ['d2d4','d7d5','c2c4'], [
    step('Hald på d5 med e-bonden.', 'e7e6', 'b1c3', 'e6 støttar d5 og opnar for løparen på f8. c8-løparen må finne ein annan veg.'),
    step('Utvikle kongespringaren mot sentrum.', 'g8f6', 'g1f3', 'Springaren på f6 dekkjer d5 og e4. Begge sider utviklar.'),
    step('Utvikle løparen til e7 for å gjere klar kongesida.', 'f8e7', null, 'f8 er fri for rokade. Sjekk alltid rutene kongen må passere.')
  ]),
  course('siciliansk-kvit', 'Siciliansk · spel kvit', 'w', ['e2e4','c7c5'], [
    step('Utvikle springaren frå g1 og førebu d4.', 'g1f3', 'd7d6', 'Springaren kan slå att på d4 når svart byter c-bonden.'),
    step('Opne sentrum med dronningbonden.', 'd2d4', 'c5d4', 'Svart byter sidebonden mot ein sentrumsbonde.'),
    step('Slå att med springaren, så han står sentralt.', 'f3d4', null, 'Springaren på d4 har mange mål. Svart har ei halvopen c-line, kvit ei halvopen d-line.')
  ]),
  course('siciliansk-svart', 'Siciliansk · spel svart', 'b', ['e2e4'], [
    step('Press d4 frå sida med c-bonden.', 'c7c5', 'g1f3', 'c5 møter e4 utan å spegle opninga. Kvit førebur ofte d4.'),
    step('Opne for c8-løparen med eit steg frå d7.', 'd7d6', 'd2d4', 'd6 dekkjer e5 og gir plass til den lyse løparen.'),
    step('Byt c-bonden mot kvit sin sentrumsbonde.', 'c5d4', null, 'Svart har no ei halvopen c-line. Tårnet kan kome dit når c8 er rydda.')
  ])
];

const position = (id, title, theme, fen, question, answers, reason) =>
  ({ id, title, theme, fen, prompt: question, goal: answers.split(' '), hint: 'Sjå på målet i oppdraget. Prøv å føresjå motstandaren sitt fyrste svar.', reason });

export const deeperPositions = [
  position('opposisjon', 'Ta direkte opposisjon', 'Sluttspel', '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1',
    'Flytt kongen slik at det står éi tom rute mellom kongane på same line. Svart skal få trekket.', 'e3e4',
    'Etter kongesteget står kongane på e4 og e6. Svart kan ikkje gå til e5 og må vike til sida eller bakover.'),
  position('opposisjon-svart', 'Opposisjon frå svart si side', 'Sluttspel', '8/4p3/4k3/8/8/4K3/8/8 b - - 0 1',
    'Plasser svart konge på same line som kvit, med nøyaktig ei tom rute imellom.', 'e6e5',
    'Kongane står på e5 og e3. Kvit kan ikkje gå til e4 og må flytte til sida eller bakover.'),
  position('unngaa-patt-tarn', 'Vel forvandling med omtanke', 'Sluttspel', '8/k1P5/2K5/8/8/8/8/8 w - - 0 1',
    'Forvandle bonden til ei sterk brikke som kan setje matt saman med kongen. Svart må ha eit lovleg trekk etterpå.', 'c7c8r',
    'Dronning på c8 ville dekkje a6 og a8, medan kongen dekkjer b7 og b6. Det ville blitt patt. Etter tårn i staden kan svart gå til a6.'),
  position('bakre-rad-forsvar', 'Lag ei fluktrute', 'Strategi', '6k1/5ppp/8/8/8/8/R7/K7 b - - 0 1',
    'Tårnet trugar matt på a8. Flytt ein bonde slik at kongen får ei fluktrute på rad 7.', 'h7h6 h7h5 f7f6 f7f5 g7g6 g7g5',
    'Ruta bak den flytte bonden blir ledig. Etter Ra8+ kan kongen flytte frå bakre rad.'),
  position('bakre-rad-forsvar-2', 'Snu perspektivet på bakre rad', 'Strategi', 'k7/r7/8/8/8/8/5PPP/6K1 w - - 0 1',
    'Svart trugar matt med tårnet på a1. Lag ei fluktrute på rad 2 med eit bondetrekk.', 'h2h3 h2h4 f2f3 f2f4 g2g3 g2g4',
    'Etter ...Ra1+ finst ei fluktrute på rad 2. Sjekk om ruta er dekt før du brukar ideen i eit anna parti.'),
  position('tarn-open', 'Ta den opne lina', 'Strategi', '6k1/5ppp/8/8/8/8/PPP2PPP/R5K1 w - - 0 1',
    'Set tårnet på e-lina. Sjå fyrst om nokon bonde står i lina.', 'a1e1',
    'e-lina er open heile vegen. Tårnet får ei fri lei fram til e8, der det ville gje sjakk.'),
  position('tarn-bak-fribonde', 'Støtt fribonden bakfrå', 'Sluttspel', '7k/8/8/P7/8/8/8/1R4K1 w - - 0 1',
    'Flytt tårnet bak fribonden på a5, slik at tårnet kan støtta bonden vidare oppover.', 'b1a1',
    'Tårnet på a1 vernar bonden langs a-lina. Bonden kan gå vidare medan tårnet held same rolla.'),
  position('steng-tarn', 'Steng ei sjakklinje', 'Strategi', 'k3r3/8/8/8/8/8/3B4/4K3 w - - 0 1',
    'Gjer kongen trygg ved å setje ei brikke imellom kongen og tårnet.', 'd2e3',
    'Løparen stengjer e-lina. Legg merke til skilnaden mellom å stengje, slå og flytte kongen.'),
  position('springar-forsvar', 'Verna ei truga rute', 'Strategi', '4k3/8/8/4p3/8/5N2/8/4K3 b - - 0 1',
    'Kvit springar trugar e5. Flytt bonden slik at springaren på f3 ikkje kan slå han på neste trekk.', 'e5e4',
    'Frå f3 kan ikkje springaren nå e4. Bonden kom unna springaren og trugar no f3.'),
  position('kongen-fram', 'Få kongen nær fribonden', 'Sluttspel', '7k/8/8/8/3P4/8/8/K7 w - - 0 1',
    'Før kongen eitt steg nærare d4 i begge retningar på ein gong.', 'a1b2',
    'Kb2 er eit diagonalt steg. Kongen nærmar seg fribonden raskare enn ved å gå langs kanten.')
];

export class OpeningExercise {
  constructor(course) {
    this.item = course;
    this.game = new Game();
    for (const move of course.start) this.game.move(move, { study: true });
    this.index = 0;
    this.hint = 0;
    this.marks = [];
    this.done = false;
  }

  get prompt() { return this.done ? 'Øvinga er fullført.' : this.item.turns[this.index].question; }

  move(notation) {
    const turn = this.item.turns[this.index];
    if (this.done) return '';
    if (notation !== turn.answer) return 'Dette er eit lovleg sjakktrekk. Her øver du på denne planen: ' + turn.question;
    this.game.move(notation, { study: true });
    const reply = turn.reply ? this.game.move(turn.reply, { study: true }) : null;
    this.index++;
    this.hint = 0;
    this.marks = [];
    this.arrow=reply?[reply.from,reply.to]:[notation.slice(0,2),notation.slice(2,4)];
    this.done = this.index === this.item.turns.length;
    return turn.reason + (reply ? ' Motspel: ' + nameMove(reply) + '.' : '');
  }

  help() {
    if (this.done) return '';
    const { answer, question } = this.item.turns[this.index];
    this.hint=Math.min(4,this.hint+1);
    if (this.hint === 1) return question;
    this.marks = this.hint === 2 ? [answer.slice(0, 2)] : [answer.slice(0, 2), answer.slice(2)];
    if (this.hint === 2) return 'Start på ' + this.marks[0] + '.';
    if (this.hint === 3) return 'Flytt frå ' + this.marks[0] + ' til ' + this.marks[1] + '.';
    const move = this.game.legal.find(candidate => uci(candidate) === answer);
    return nameMove(move) + '. Sjå på brettet og spel trekket sjølv.';
  }
}
