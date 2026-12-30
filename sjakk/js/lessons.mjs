// SPDX-License-Identifier: GPL-3.0-only
export const groups = ['Finn ruta', 'Ein om gongen', 'Trygg konge', 'Første parti', 'Oppdag trugsmålet', 'Spel ferdig', 'Frå opning til plan'];

function squareSet(text) { return text.split(' '); }

function squares(id, group, title, prompt, targets, reason, hint, diagram = {}) {
  return { id, group, title, prompt, squares: squareSet(targets), reason, hint, diagram };
}

function piece(id, title, type, from, targets, prompt, reason, hint, extras = {}) {
  return { ...squares(id, 1, title, prompt, targets, reason, hint, {
    [from]: { type, color: 'w' }, ...extras
  }), origin: from };
}

function move(id, group, title, fen, goal, prompt, reason, hint) {
  return { id, group, title, fen, goal: squareSet(goal), prompt, reason, hint };
}

export const lessons = [
  squares('a1', 0, 'Der a møter 1', 'Trykk på a1.', 'a1', 'a er lina oppover. 1 er rada på tvers. Dei møtest i a1.', 'Finn a i bokstavrekkja og 1 ved sida av brettet.'),
  squares('h8', 0, 'Motsett hjørne', 'Finn h8.', 'h8', 'h8 ligg i motsett hjørne frå a1.', 'Følg h-lina til rad 8.'),
  squares('rad', 0, 'Bygg ei rad', 'Merk dei fire rutene frå b3 til e3.', 'b3 c3 d3 e3', 'Alle fire rutene har talet 3. Ei rad går på tvers.', 'Hald deg på rad 3 og byt bokstav.'),
  squares('line', 0, 'Bygg ei line', 'Merk dei fire rutene frå f2 til f5.', 'f2 f3 f4 f5', 'Bokstaven f held seg medan tala stig.', 'Byrja på f2 og følg f-lina til f5.'),
  squares('diagonal', 0, 'Skrått over brettet', 'Merk alle rutene på skrå frå b2 til e5, med begge endane.', 'b2 c3 d4 e5', 'På ein diagonal går du eitt steg langs rada og eitt langs lina. Rutene held same farge.', 'Auk bokstaven og talet med eitt.'),
  squares('snu', 0, 'Same rute frå andre sida', 'Snu brettet med knappen og finn c6.', 'c6', 'Koordinatane følgjer rutene når brettet snur. c6 er den same ruta frå begge sider.', 'Les bokstaven nedst og talet langs sida.'),

  piece('tarn-rad', 'Tårnet går rett', 'r', 'd4', 'a4 b4 c4 e4 f4 g4 h4', 'Merk alle rutene tårnet kan nå langs rad 4.', 'Tårnet kan gli så langt det er ope på ei rad eller line.', 'Her skal du halde deg på rad 4.'),
  piece('tarn-line', 'Tårnet går opp og ned', 'r', 'f5', 'f1 f2 f3 f4 f6 f7 f8', 'Merk alle måla tårnet har i f-lina.', 'Du fann sju mål på same line.', 'Talet endrar seg, bokstaven held seg.'),
  piece('tarn-sperre', 'Ei eiga brikke sperrar', 'r', 'b2', 'c2 d2', 'Kor langt kan tårnet gå mot f2? Merk alle lovlege mål på vegen.', 'Det kvite tårnet stoppar føre den kvite bonden på e2.', 'Stans ei rute før den kvite bonden.', { e2: { type: 'p', color: 'w' } }),
  piece('tarn-slag', 'Tårnet kan slå', 'r', 'b2', 'c2 d2 e2', 'Merk alle lovlege mål mot f2 når bonden er svart.', 'På e2 kan tårnet slå bonden. Trekket endar på e2.', 'Tårnet kan gå fram til og med ruta med den svarte bonden.', { e2: { type: 'p', color: 'b' } }),
  piece('lopar-skratt', 'Løparen går skrått', 'b', 'c1', 'd2 e3 f4 g5 h6', 'Merk den lange diagonalen frå c1 mot h6.', 'Alle rutene på diagonalen har same farge som c1.', 'Frå c1 aukar du bokstaven og talet saman.'),
  piece('lopar-to', 'Éin diagonal frå hjørnet', 'b', 'a8', 'b7 c6 d5 e4 f3 g2 h1', 'Merk alle lovlege mål for løparen på a8.', 'Hjørnet har éin diagonal vidare inn på brettet.', 'Frå a8 går du til b7. Kva blir den neste ruta?'),
  piece('lopar-sperre', 'Løparen blir stansa', 'b', 'c1', 'd2 e3', 'Merk måla på diagonalen fram mot g5.', 'Bonden på f4 er kvit. Løparen stoppar på ruta før.', 'Finn den kvite bonden på diagonalen.', { f4: { type: 'p', color: 'w' } }),
  piece('dronning', 'Dronninga tek begge vegane', 'q', 'a1', 'a2 a3 a4 a5 a6 a7 a8 b1 c1 d1 e1 f1 g1 h1 b2 c3 d4 e5 f6 g7 h8', 'Finn alle måla dronninga har frå a1.', 'Dronninga har vegane til tårnet og løparen samla i éi brikke.', 'Finn først ei line, så ei rad og til slutt ein diagonal.'),
  piece('springar-midten', 'Springaren hoppar', 'n', 'd4', 'c6 e6 b5 f5 b3 f3 c2 e2', 'Merk alle rutene springaren kan hoppe til frå d4.', 'I midten fekk du åtte mål. Ruter under hoppet sperrar ikkje.', 'Tel to steg i ei retning og eitt steg til sida.', { d5: { type: 'p', color: 'w' } }),
  piece('springar-hjornet', 'Springaren frå hjørnet', 'n', 'a1', 'b3 c2', 'Kor mange mål har springaren no? Merk dei.', 'Frå hjørnet får springaren berre to mål på brettet.', 'Prøv to steg opp med eitt til sida, så omvendt.'),
  piece('springar-kant', 'Springaren ved kanten', 'n', 'h4', 'g6 f5 f3 g2', 'Merk alle lovlege mål frå h4.', 'Ved denne kanten finst fire mål. Dei andre fell utanfor.', 'Alle mål ligg i f- eller g-lina.'),
  piece('kongen', 'Kongen tek eitt steg', 'k', 'e4', 'd3 e3 f3 d4 f4 d5 e5 f5', 'Merk dei åtte naborutene til kongen på e4.', 'Kongen kan gå eitt steg rett eller skrått når ruta er trygg.', 'Sjå etter ruta som deler ein kant eller eit hjørne.'),
  piece('bonde-steg', 'Bonden går fram', 'p', 'e2', 'e3 e4', 'Merk måla bonden har frå startruta når lina er open.', 'På første trekket kan den kvite bonden gå til e3 eller e4.', 'Kvit går mot høgare radtal.'),
  piece('bonde-slag', 'Bonden slår på skrå', 'p', 'e4', 'd5', 'Merk ruta der den kvite bonden kan slå.', 'Den kvite bonden slår éi rute fram på skrå. Brikka på e5 sperrar framvegen.', 'Sjå etter ei svart brikke på d5 eller f5.', { d5: { type: 'n', color: 'b' }, e5: { type: 'p', color: 'b' } }),

  move('sjakk-flytt', 2, 'Flytt kongen frå sjakk', 'k3r3/8/8/8/8/8/8/4K3 w - - 0 1', 'e1d1 e1f1 e1d2 e1f2', 'Det svarte tårnet gjev sjakk. Flytt kongen til ei trygg rute.', 'Kongen gjekk ut av e-lina. Tårnet når ikkje dit frå e8.', 'Sjå etter trygge ruter på d- eller f-lina.'),
  move('sjakk-sla', 2, 'Slå brikka som trugar', 'k7/8/8/8/8/8/4r3/4K3 w - - 0 1', 'e1e2', 'Kongen kan slå seg ut av sjakk. Prøv.', 'Tårnet på e2 står uverna. Kongen kan slå det.', 'Finn brikka som gjev sjakk, og sjekk om ho har vern.'),
  move('sjakk-steng', 2, 'Steng vegen', '1k2r3/8/8/8/8/8/R7/4K3 w - - 0 1', 'a2e2', 'Steng for sjakken med det kvite tårnet.', 'Tårnet på e2 stengjer lina mellom e8 og kongen på e1.', 'Kva rute på e-lina kan tårnet nå?'),
  move('bunden', 2, 'Hald lina stengd', 'k3r3/8/8/8/8/8/4R3/4K3 w - - 0 1', 'e2e8', 'Det kvite tårnet må halde seg i e-lina. Kan det slå det svarte?', 'Tårnet var bunde til kongen. Det kan slå i den same lina.', 'Følg lina mot den svarte brikka.'),
  move('matt-eller-patt', 2, 'Gje sjakk når kongen er stengd', '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1', 'mate', 'Kvit kan setje matt. Prøv eit dronningtrekk og sjå om svart står i sjakk.', 'Kongen står i sjakk og har ingen lovleg redning. Det er matt.', 'Den kvite kongen vernar rutene like ved seg.'),

  move('start-e4', 3, 'Opne ei line frå start', 'start', 'e2e4', 'Flytt kongebonden to steg fram.', 'Bonden opnar skrå vegar for løparen på f1 og dronninga på d1.', 'Bonden framfor kongen står på e2.'),
  move('start-springar', 3, 'Få springaren ut', 'start', 'g1f3 b1c3', 'Flytt ein springar inn mot sentrum.', 'Springaren er ute før bondane flyttar. Han kan hoppe over dei.', 'Sjå etter c3 eller f3.'),
  move('kort-rokade', 3, 'Kort rokade', 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1g1', 'Gjer kort rokade. Start med kongen på e1 og gå mot h-lina.', 'Kongen går til g1, og tårnet frå h1 går til f1 i same trekk.', 'Vel kongen først, så g1.'),
  move('lang-rokade', 3, 'Lang rokade med svart', 'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1', 'e8c8', 'Gjer lang rokade for svart.', 'Kongen går til c8 og tårnet frå a8 går til d8.', 'Kongen går to ruter mot a-lina.'),
  move('en-passant', 3, 'Slå bonden i forbifarten', '7k/8/8/3pP3/8/8/8/K7 w - d6 0 1', 'e5d6', 'Svart gjekk nett frå d7 til d5. Slå i forbifarten.', 'Bonden landar på d6 og den svarte på d5 forsvinn. Sjansen gjeld berre dette trekket.', 'Tenk at den svarte bonden berre gjekk til d6.'),
  move('forvandling', 3, 'Byt bonden til springar', '7k/P7/8/8/8/8/8/K7 w - - 0 1', 'a7a8n', 'Forvandle bonden til ein springar. Vel brikka når bonden kjem fram.', 'Ved forvandling kan du velje dronning, tårn, løpar eller springar.', 'Flytt bonden til a8. Vel så den brikka oppdraget spør etter.'),
  move('forvandling-slag', 3, 'Slå og forvandle', '1r5k/P7/8/8/8/8/8/K7 w - - 0 1', 'a7b8q', 'Slå tårnet og vel dronning.', 'Bonden vart ei dronning på b8 i det same trekket som han slo tårnet.', 'Eit bondeslag går på skrå.'),
  move('farge', 3, 'Svart går mot rad 1', '7k/4p3/8/8/8/8/8/K7 b - - 0 1', 'e7e5', 'Flytt den svarte bonden to ruter fram.', 'Svart går mot lågare radtal. Bonden har lov til å ta to steg frå e7.', 'Gå frå rad 7 til 5.'),

  move('gaffel', 4, 'Springaren trugar to', '8/4k3/7r/8/8/4N3/8/K7 w - - 0 1', 'e3f5', 'Gje sjakk og trug tårnet med same hopp.', 'Springaren trugar kongen på e7 og tårnet på h6. Svart må fyrst svare på sjakken.', 'Teikn eit springarhopp frå kvar av dei svarte brikkene.'),
  move('uverna', 4, 'Sjå etter uverna brikker', '7k/8/4n3/8/8/8/4R3/K7 w - - 0 1', 'e2e6', 'Finn ei svart brikke som tårnet kan slå.', 'Springaren på e6 har ingen brikke som kan slå att.', 'Følg e-lina frå tårnet mot rad 8.'),
  move('bakre', 4, 'Matt på bakre rad', '6k1/5ppp/8/8/8/8/R7/K7 w - - 0 1', 'mate', 'Set matt med tårnet. Kvar kan den svarte kongen gå?', 'Bøndene stengjer flukta nedover. Tårnet dekkjer heile den bakre rada.', 'Bruk rad 8.'),

  move('slutt-matt', 5, 'Konge og tårn samarbeider', '7k/8/6K1/8/8/8/R7/8 w - - 0 1', 'mate', 'Set matt med tårnet medan kongen stengjer fluktrutene.', 'Kongen dekkjer f7, g7 og h7. Tårnet dekkjer den bakre rada.', 'Tårnet kan flytte til ei rute på rad 8.'),
  move('slutt-unnga-patt', 5, 'Lat kongen få eit trekk', '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1', 'playable', 'Prøv eit trekk som let partiet halde fram. Svart skal framleis ha minst eitt lovleg trekk.', 'Svart har eit lovleg trekk etter dette. Ved patt står kongen utan lovlege trekk og er ikkje i sjakk.', 'Prøv å trekkje dronninga unna den øvste delen av brettet.'),

  move('italiensk', 6, 'Ein løpar ut i italiensk', 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', 'f1c4', 'Flytt den kvite løparen slik at han ser mot f7.', 'Løparen på c4 peikar mot f7, og f1 er frigjord for kort rokade.', 'Følg diagonalen frå f1 via e2 og d3.'),
  move('dronninggambit', 6, 'Utfordre d5', 'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2', 'c2c4', 'Flytt c-bonden slik at han trugar den svarte bonden på d5.', 'c4 pressar d5 frå sida. Svart kan slå, verne d5 eller utvikle ei brikke.', 'Bonden må stå på c4 for å truge d5.')
];

export function lessonFen(lesson) { return lesson.fen === 'start' ? undefined : lesson.fen; }

export function lessonMoveCorrect(lesson, before, move) {
  const goal = lesson.goal[0];
  if (goal === 'mate' || goal === 'playable' || goal === 'escape') {
    const next = before.at(before.line.length);
    next.move(move);
    if(goal==='mate') return next.chess.isCheckmate();
    if(goal==='escape') return next.line.at(-1).piece==='q' && next.legal.length>0 &&
      !next.legal.some(m=>m.captured==='q');
    return !next.result;
  }
  return lesson.goal.includes(move);
}
