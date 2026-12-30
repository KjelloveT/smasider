// SPDX-License-Identifier: GPL-3.0-only
import { Game, uci, nameMove, sideName } from './game.mjs';

const route = (prompt, squares, reason, origin, type, extra = {}) => ({
  prompt, squares:squares.split(' '), reason, origin,
  diagram:origin ? { [origin]:{type,color:'w'}, ...extra } : {}
});
const pawn = (square,color='w') => ({[square]:{type:'p',color}});
const play = (prompt,fen,goal,reason) => ({prompt,fen,goal:goal.split(' '),reason});
const after = moves => {
  const game=new Game();
  for(const code of moves.split(' ')) if(!game.move(code)) throw Error(code);
  return game.chess.fen();
};

// Each pair gives the rule before play and a second task with different evidence.
const pairs = {
  a1:['Les bokstaven nedst. Følg lina til talet på sida.',
    route('Finn f3.','f3','Du fann krysset mellom f-lina og rad 3.')],
  h8:['Talet aukar frå kvit mot svart. Bokstavane går frå a til h sett frå kvit.',
    route('Merk begge hjørna på h-lina.','h1 h8','Same bokstav bind saman hjørna på den eine kanten.')],
  rad:['Ei rad går på tvers. Talet er likt heile vegen.',
    route('Merk rada frå g6 til c6, med begge endane.','c6 d6 e6 f6 g6','Talet 6 held seg sjølv når du går mot venstre.')],
  line:['Ei line går mellom dei to spelarane. Bokstaven er lik heile vegen.',
    route('Merk lina frå c7 til c3, med begge endane.','c3 c4 c5 c6 c7','Du heldt deg på c og endra berre talet.')],
  diagonal:['På ein diagonal går du eitt steg bort og eitt opp eller ned om gongen.',
    route('Merk heile diagonalen frå b7 til f3.','b7 c6 d5 e4 f3','Bokstaven aukar medan talet minkar. Du heldt same rutefarge.')],
  snu:['Les kantane på nytt når du snur brettet. Namnet følgjer ruta.',
    route('Finn g2 sett frå svart si side.','g2','Frå svart ligg g nær venstre kant og 2 nær toppen.')],
  'tarn-rad':['Eit tårn går rett. På ei rad kan det gå begge vegar.',
    route('Merk alle mål på same rad som tårnet.','a6 b6 c6 d6 e6 g6 h6','Du såg på begge sider av f6.','f6','r')],
  'tarn-line':['Tårnet kan også følgje ein bokstav opp og ned.',
    route('Merk alle mål på same line som tårnet.','c1 c2 c4 c5 c6 c7 c8','Alle sju mål ligg på c-lina.','c3','r')],
  'tarn-sperre':['Du kan aldri lande på eller gli gjennom ei eiga brikke.',
    route('Merk alle mål på rada, på begge sider av tårnet.','d6 e6 g6 h6','Bonden stengjer vegen til c6 og vidare.','f6','r',pawn('c6'))],
  'tarn-slag':['Å slå er å ta plassen til ei motbrikke. Du stansar der.',
    route('Merk alle mål på lina mellom bøndene. Ta med moglege slag.','d3 d5 d6 d7','Kvit sperrar på d2. Svart kan takast på d7.','d4','r',{...pawn('d2'),...pawn('d7','b')})],
  'lopar-skratt':['Løparen glir på skrå og held same rutefarge.',
    route('Merk vegen frå løparen til a3. Ta med a3.','e7 d6 c5 b4 a3','Begge koordinatane minkar for kvart steg.','f8','b')],
  'lopar-to':['Sjå etter alle skrå vegar som blir verande på brettet.',
    route('Merk alle måla til løparen ved kanten.','b3 c2 d1 b5 c6 d7 e8','Frå kanten har løparen to vegar inn på brettet.','a4','b')],
  'lopar-sperre':['Ein løpar kan slå på skrå. Ei eiga brikke sperrar.',
    route('Merk alle mål på diagonalen frå h8 mot a1.','g7 f6 e5 d4','Du kan slå på d4, men ikkje gli forbi.','h8','b',pawn('d4','b'))],
  dronning:['Dronninga går rett eller skrått. Ho kan ikkje svinge i same trekk.',
    route('Merk berre dei svarte bøndene dronninga kan slå no.','d7 g4 b2','d7 ligg rett opp, g4 rett bort og b2 på skrå. f5 krev ein sving.','d4','q',
      {...pawn('d7','b'),...pawn('g4','b'),...pawn('b2','b'),...pawn('f5','b')})],
  'springar-midten':['Springaren hoppar i ein L. Tel to rett og eitt til sida. Han kan hoppe over brikker.',
    route('Merk berre bøndene springaren kan slå.','d7 g6 c4','Alle tre ligg eit L-hopp unna. g7 ligg på ein diagonal.','e5','n',
      {...pawn('d7','b'),...pawn('g6','b'),...pawn('c4','b'),...pawn('g7','b')})],
  'springar-hjornet':['Eit hopp må ende på brettet. Prøv å starte både langs rada og langs lina.',
    route('Merk alle hopp frå hjørnet som endar på ei ledig rute.','f7','Den eigne bonden på g6 tek det andre målet.','h8','n',pawn('g6'))],
  'springar-kant':['Prøv alle fire retningane for det lange steget. Kva får plass?',
    route('Merk alle hopp frå b2.','a4 c4 d3 d1','To steg ned eller til venstre ville ført ut av brettet.','b2','n')],
  kongen:['Kongen går eitt steg. Han får aldri gå til ei rute motstandaren angrip.',
    route('Merk alle moglege steg for kongen i hjørnet.','a7 b7','Løparen på b8 tek den tredje naboruta.','a8','k',{b8:{type:'b',color:'w'}})],
  'bonde-steg':['Kvit bonde går rett mot rad 8. Frå rad 2 kan han gå to dersom begge rutene er frie.',
    route('Merk alle moglege steg for bonden på c3.','c4','Bonden har forlate startrada og kan berre gå eitt steg.','c3','p')],
  'bonde-slag':['Bonden går rett fram på tom rute, men slår eitt steg på skrå framover.',
    route('Merk alle lovlege mål, både steg og slag.','f6 g6','f6 er ledig og g6 har ein motspelar. Du kan ikkje slå bakover på e4.','f5','p',
      {...pawn('g6','b'),...pawn('e4','b')})],
  'sjakk-flytt':['Sjakk betyr at kongen er angripen. Du må få han trygg med ein gong.',
    play('Flytt kongen ut av sjakk. Pass på den svarte bonden.','k7/8/8/8/8/5p2/8/r3K3 w - - 0 1','e1d2 e1f2','Tårnet tek rada. Bonden tek e2, men ikkje den ruta du valde.')],
  'sjakk-sla':['Du kan slå brikka som gjev sjakk dersom kongen blir trygg etter slaget.',
    play('Slå den uverna brikka som gjev sjakk.','k7/8/8/8/8/4p3/3n4/3rK3 w - - 0 1','e1d1','Bonden vernar springaren på d2. Ingen vernar tårnet på d1.')],
  'sjakk-steng':['Du kan stanse ein sjakk langs ei line ved å setje ei brikke imellom.',
    play('Steng for sjakken med løparen.','k2r4/8/8/8/8/8/2B5/3K4 w - - 0 1','c2d3','Løparen på d3 bryt sambandet mellom tårnet og kongen.')],
  bunden:['Ei bunden brikke kan ikkje flytte slik at eigen konge kjem i sjakk.',
    play('Slå tårnet som bind det kvite tårnet til kongen.','7k/8/8/8/8/8/8/r4RK1 w - - 0 1','f1a1','Tårnet held seg på rada og fjernar sjølve trugsmålet.')],
  'matt-eller-patt':['Matt er sjakk utan redning. Ingen lovlege trekk utan sjakk er patt og remis, altså uavgjort.',
    play('Set matt med dronninga. Pass på fluktrutene.','k7/8/2K5/1Q6/8/8/8/8 w - - 0 1','mate','Kongen er i sjakk og kan korkje slå, stengje eller rømme.')],
  'start-e4':['Bonden framfor kongen blir kalla kongebonden. Bak han ventar to brikker som går skrått.',
    play('Opne for løparen på c1 med eit dobbeltsteg på d-lina.','start','d2d4','Bonden gav løparen ein veg ut over d2 og tek plass i midten.')],
  'start-springar':['Sentrum er d4, e4, d5 og e5. Å utvikle ei brikke er å få henne ut i spel.',
    play('Utvikle ein springar som angrip den svarte bonden i sentrum.',after('e2e4 e7e5'),'g1f3','Frå f3 kan springaren hoppe til e5. Du utvikla med eit trugsmål.')],
  'kort-rokade':['Rokade flyttar kongen to steg mot tårnet og tårnet forbi kongen. Begge må vere urørte, vegen fri og kongen trygg før, under og etter.',
    play('Gjer kort rokade med svart. Vel kongen først.','r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1','e8g8','Kongen enda på g8 og tårnet på f8.')],
  'lang-rokade':['Ved lang rokade går kongen to steg mot a-lina. Det må vere tomt heilt fram til tårnet.',
    play('Gjer den rokaden som er lovleg. Svart angrip f1.','1k3r2/8/8/8/8/8/8/R3K2R w KQ - 0 1','e1c1','Kort rokade ville ført kongen gjennom eit angrep på f1.')],
  'en-passant':['Når ein bonde går to steg forbi din, kan du slå som om han gjekk eitt. Berre på trekket rett etterpå.',
    play('Kvit gjekk nett frå c2 til c4. Slå i forbifarten med svart.','7k/8/8/8/2Pp4/8/8/K7 b - c3 0 1','d4c3','Svart landa på den passerte ruta c3. Bonden på c4 forsvann.')],
  forvandling:['På siste rad må bonden bli dronning, tårn, løpar eller springar.',
    play('Forvandle slik at den nye brikka gjev sjakk med eit L-hopp.','8/2P1k3/8/8/8/8/8/K7 w - - 0 1','c7c8n','Berre springaren når kongen på e7 frå c8.')],
  'forvandling-slag':['Eit slag på siste rad gir både fangst og ny brikke i same trekk.',
    play('Slå det kvite tårnet og vel ei brikke som gjev sjakk langs rada.','7k/8/8/8/8/8/6p1/K4R2 b - - 0 1','g2f1q g2f1r','Både dronning og tårn kan gje sjakk frå f1.')],
  farge:['Svart går frå rad 7 mot rad 1. Les tala sjølv når du snur brettet.',
    play('Flytt den svarte bonden slik at han angrip begge springarane.','7k/8/2p5/8/1N1N4/8/8/K7 b - - 0 1','c6c5','På c5 angrip bonden både b4 og d4.')],
  gaffel:['Ein gaffel trugar to brikker i eitt trekk. Sjakk tvingar fram eit svar.',
    play('Vinn tårnet med ein gaffel. Spel heilt til du har teke det.','8/3k4/6r1/8/8/3N4/8/K7 w - - 0 1','d3e5','Frå e5 når springaren både d7 og g6. Svart må svare på sjakken.')],
  uverna:['Ei uverna brikke kan takast utan at ei anna brikke slår tilbake.',
    play('Slå ein uverna springar. Pass på den svarte kongen.','7k/6n1/8/8/8/8/1n4R1/K7 w - - 0 1','g2b2 a1b2','Kongen på h8 vernar g7. På b2 var det ingen som kunne slå att.')],
  bakre:['Bøndene framfor kongen kan stengje hans eigen veg ut. Sjå langs rada bak dei.',
    play('Set matt med svart på den bakarste rada til kvit.','7k/7r/8/8/8/8/PPP5/1K6 b - - 0 1','mate','Tårnet stengjer rad 1 og dei kvite bøndene tek resten av fluktrutene.')],
  'slutt-matt':['Kongen din kan sperre vegen inn mot midten medan tårnet tek kanten.',
    play('Set matt langs ei line i staden for ei rad.','8/8/8/8/8/1R6/2K5/k7 w - - 0 1','mate','Kongen tek b1 og b2. Tårnet stengjer a-lina.')],
  'slutt-unnga-patt':['Tel lovlege svar. Ved patt har motstandaren ingen, men står heller ikkje i sjakk.',
    play('Gje svart minst eitt lovleg svar. Flytt dronninga utan å la svart ta henne.','k7/8/1QK5/8/8/8/8/8 w - - 0 1','escape','Du heldt fram spelet ved å la kongen få ei utgangsdør.')],
  italiensk:['Utvikle ei brikke slik at ho både får ei oppgåve og gir plass til rokade.',
    play('Utvikle svart sin løpar slik at han peikar mot f2.',after('e2e4 e7e5 g1f3 b8c6 f1c4'),'f8c5','Frå c5 går diagonalen gjennom d4 og e3 til f2.')],
  dronninggambit:['Ein gambit tilbyr materiell for noko anna. Her tilbyr kvit ein bonde for å utfordre sentrum.',
    play('Vern bonden på d5 med ein annan bonde.',after('d2d4 d7d5 c2c4'),'c7c6 e7e6','Både c6 og e6 vernar d5. c6 held vegen ut for løparen på c8 open.')]
};

export function course(item) {
  const [rule, task]=pairs[item.id];
  return {rule,task:{...task,id:item.id,group:item.group,hint:rule,transfer:true}};
}

export const checks = {
  snu:['Når du snur brettet, kva endrar seg for g2?', 'Plassen på skjermen', 'Namnet på ruta', 'Les g og 2 frå dei nye kantane. Den same ruta heiter framleis g2.'],
  dronning:['Kvifor står bonden på f5 att?', 'Dronninga måtte ha svinga', 'Dronninga kan berre slå rett', 'Frå d4 ligg f5 to bort og eitt opp. Det er eit sprang, ingen rett eller skrå veg.'],
  'bonde-slag':['Kvifor står bonden på e4 att?', 'Han står bak den kvite bonden', 'Ein bonde kan berre slå mot høgre', 'Kvit slår på skrå mot høgare tal, til begge sider.'],
  'matt-eller-patt':['Kvifor er dette matt og ikkje patt?', 'Kongen står i sjakk utan redning', 'Kongen har ingen trekk og er trygg', 'Dronninga angrip kongen, og den kvite kongen vernar dronninga.'],
  farge:['Kan den svarte bonden slå begge i neste trekk?', 'Nei, han kan berre slå éi brikke om gongen', 'Ja, han angrip begge', 'To trugsmål gir to val dersom begge står att. Eitt slag endar på éi rute.'],
  bakre:['Kva hindrar kongen i å gå fram?', 'Dei eigne bøndene', 'Tårnet dekkjer to rader', 'Tårnet tek rad 1. Bøndene fyller alle dei tre naborutene på rad 2.'],
  'slutt-unnga-patt':['Kva dersom svart stod utan trekk og utan sjakk?', 'Patt og uavgjort', 'Kvit vinn med dronning meir', 'Ved patt tel det ikkje kor mange brikker du har att.'],
  dronninggambit:['Kva er skilnaden på c6 og e6?', 'På e6 står bonden i vegen for løparen på c8', 'Berre c6 vernar d5', 'Begge vernar d5. Frå c8 går den eine diagonalen via d7 til e6.']
};

export function example(ex,step) {
  const item=ex.item;
  const rule=course(item).rule;
  if(item.diagram) {
    const targets=item.squares;
    const first=targets[0];
    const last=targets.at(-1);
    const arrow=item.origin ? [item.origin,first] : first===last ? [] : [first,last];
    const marks=step===1 ? (item.origin?[item.origin]:[]) : targets;
    return {diagram:item.diagram,marks,arrow:step===1?[]:arrow,found:new Set(step===1?[]:targets),
      item,hint:step===1?2:3,done:step===2,
      text:step===1?rule:item.reason};
  }
  const game=ex.game.at(0);
  const code=item.goal[0]==='playable'?'f7f5':item.goal[0]==='mate'?ex.answers()[0]:item.goal[0];
  const arrow=[code.slice(0,2),code.slice(2,4)];
  if(step===2) game.move(code);
  if(step===2 && item.id==='slutt-unnga-patt') {
    const reply=game.legal[0];
    return {game,item,arrow,marks:[reply.to],text:'Svart kan svare med dette trekket. '+nameMove(reply)+'. Det er ikkje patt.'};
  }
  if(item.id==='gaffel' && step===2) return {game,item,marks:['e7','h6'],arrows:[['f5','e7'],['f5','h6']],text:item.reason};
  return {game,item,marks:arrow,arrow,hint:0,text:step===1?rule:nameMove(game.line.at(-1)) + '. ' + item.reason};
}

// Describe only relations present on the board after the move.
export function effect(game) {
  const move=game.line.at(-1);
  const chess=game.chess;
  const squares=chess.board().flat().filter(Boolean);
  const enemy=squares.find(p=>p.type==='k' && p.color===game.turn);
  if(chess.isCheck()) {
    const marks=chess.attackers(enemy.square,move.color);
    return {marks:[...marks,enemy.square],text:'Sjakk frå '+marks.join(' og ')+'. '+(chess.isCheckmate()?
      'Kongen på '+enemy.square+' har inga trygg rute. Ingen kan slå seg fri eller stengje for sjakken.':
      sideName(game.turn)+' må få kongen trygg.')};
  }
  if(move.san.startsWith('O-O')) return {marks:[move.to],text:'Kongen og tårnet kom i spel i eitt trekk.'};
  const targets=squares.filter(p=>p.square!==move.to && chess.attackers(p.square,move.color).includes(move.to));
  const hit=targets.find(p=>p.color!==move.color);
  const guard=targets.find(p=>p.type==='p');
  const central=['e4','d4','e5','d5'].find(s=>chess.attackers(s,move.color).includes(move.to));
  const target=hit||guard;
  const start='Frå '+move.to;
  if(target) {
    const names={k:'kongen',q:'dronninga',r:'tårnet',b:'løparen',n:'springaren',p:'bonden'};
    return {marks:[target.square],text:'No'+(hit?' angrip ':' vernar ')+names[chess.get(move.to).type]+' på '+move.to+' '+names[target.type]+' på '+target.square+'.'};
  }
  if(central) return {marks:[central],text:start+' har brikka kontroll over '+central+' i sentrum.'};
  return {marks:[],text:move.captured?'Her forsvinn ei motbrikke frå brettet.':'Samanlikn vegane inn mot sentrum før og etter trekket.'};
}

const concepts={
  fork:'Ein gaffel er eit angrep på to brikker i same trekk.',
  pin:'Ei binding oppstår når ei brikke skjermer kongen eller ei verdifull brikke bak seg.',
  skewer:'Ved spidding må den fremste brikka vike og slepper angriparen til bak henne.',
  discoveredAttack:'Ved avdekt angrep flyttar ei brikke og opnar vegen for ei anna.',
  hangingPiece:'Sjå etter brikker som kan takast utan eit godt gjenslag.',
  deflection:'Avleiing går ut på å lokke ein forsvarar bort frå oppgåva si.',
  backRankMate:'På bakarste rad kan eigne bønder sperre flukta til kongen.',
  sacrifice:'Ved eit offer gir du frå deg materiell for å oppnå noko anna.'
};
export function concept(item) {
  return item.tags?.map(t=>concepts[t]).find(Boolean) || (item.mate?
    'Matt er sjakk utan redning. Sjekk om kongen kan flytte, få hjelp eller slå tilbake.':
    'Materiell er brikkene du har att. Tel kva begge sider kan slå gjennom heile trekkfølgja.');
}

export const defence={
  id:'gaffel', transfer:true, defence:true,
  fen:'8/4k3/6pr/5N2/8/8/8/K7 b - - 1 1',
  prompt:'Du er svart. Springaren har nett hoppa til f5. Redd tårnet ved å slå springaren.',
  hint:'Kongen treng ikkje flytte dersom ei anna brikke kan ta springaren.',
  goal:['g6f5'],
  reason:'Bonden på g6 kunne slå springaren. Sjekk alltid om motstandaren kan ta brikka som lagar gaffelen.'
};

// Replay a completed line or the current plan without changing the live exercise.
export function replay(ex,step) {
  const game=ex.game.at(0);
  const path=ex.done?ex.game.line.map(uci):ex.routes[0];
  for(const code of path.slice(0,step)) {
    if(!game.move(code)) throw Error('Ulovleg dømetrekk '+code);
  }
  const move=game.line.at(-1);
  const info=effect(game);
  const final=step===path.length;
  const special={
    opposisjon:['e5'], 'opposisjon-svart':['e4'], 'tarn-open':['e8'],
    'tarn-bak-fribonde':['a5'], 'steng-tarn':['e1','e8'], 'springar-forsvar':['f3'],
    'plan-ly':['f7','f1'], 'plan-svart':['e5'], 'plan-gaffel':['e8','h7'],
    'plan-dronning':['g8','g7','h7'], 'plan-folgje':['c8'], 'plan-opposisjon':['e8','e6']
  };
  const marks=step===1 && ex.item.paths ? special[ex.item.id] || ex.item.focus : final && ex.item.paths ? [] : info.marks;
  const text=final && ex.item.reason?ex.item.reason:
    step===1 && ex.item.goal && ex.item.paths ? ex.item.reasonBeforeReply:
    step===1 && ex.item.paths ? ex.item.milestone || ex.item.intro:info.text;
  return {step,game,item:ex.item,length:path.length,arrow:[move.from,move.to],marks,
    title:sideName(move.color)+' · '+nameMove(move),text};
}
