// SPDX-License-Identifier: GPL-3.0-only
import {Game,nameMove,uci,sideName} from './game.mjs';

// Each line alternates learner and opponent. Repeated prefixes share the same goal.
const milestones={
  kvadrat:'Du korta vegen til to steg. Kongen må framleis krysse fleire liner.',
  inn:'Du kom inn i kvadratet. Tel no kor mange steg kongen har att til ei rute ved b1.',
  opposisjon:'Kongen på f7 kontrollerer e8 og vernar ruta framfor bonden.',
  folgje:'Kongen kom nær nok til å verne den nye brikka på c8.',
  dronning:'Kongen din tek g8 og g7. Berre h7 står att.',
  tarn:'Du tok to fluktruter og lét éi stå att. Sjå kva kant svart må bruke.',
  sentrum:'Bonden tek plass og opnar ein veg ut for løparen.',
  ly:'Løparen rettar seg mot f7 og frigjer f1 for kongen.',
  svart:'Springaren vernar bonden på e5. No kan den andre springaren bli aktiv.',
  line:'Tårnet kan gå rett opp d-lina. Sjå kva det kan angripe frå sjuande rad.',
  byte:'Svart kan slå att. Kven passar på ruta der det andre tårnet ditt kan gå inn?',
  gaffel:'Springaren på f6 angrip kongen og tårnet. Sjakk må svarast på først.'
};
const chapter=(theme,id,title,fen,focus,intro,steps,paths,reason)=>({
  theme,id:'plan-'+id,milestone:milestones[id],title,fen,focus:focus.split(' '),intro,steps,paths:paths.map(p=>p.split(' ')),reason
});
const end=(...args)=>chapter('Sluttspel',...args);
const plan=(...args)=>chapter('Strategi',...args);
export const scenarios=[
 end('kvadrat','Rekk kongen fram?','7k/8/8/2P5/8/8/8/K7 w - - 0 1','c5 c8 f8 f5',
 'Sjå for deg eit kvadrat frå bonden til siste rad. Kongen står utanfor. Ikkje gje han eit ekstra tempo.',
 ['Start kappløpet med bonden.','Bonden har to steg att. Hald farten.','Vel ei brikke som kan setje matt med berre eigen konge til hjelp.'],
 ['c5c6 h8g7 c6c7 g7f7 c7c8q','c5c6 h8g7 c6c7 g7f7 c7c8r','c5c6 h8g8 c6c7 g8f8 c7c8q','c5c6 h8g8 c6c7 g8f8 c7c8r'],
 'Kongen nådde ikkje inn i kvadratet. Ei tung brikke og kongen kan no setje matt.'),
 end('inn','Stopp fribonden','7k/8/8/8/1p6/8/8/5K2 w - - 0 1','b4 b1 e1 e4',
 'Frå b4 til b1 er det tre steg. Tel tre steg ut til sida òg. Kjem kongen inn i dette kvadratet, kan han stoppe bonden.',
 ['Kom inn i kvadratet på rad 2. Kva rute rekk du?','Gå eitt steg mot b-lina på same rad.','Hald fram på same rad og dekk forvandlingsruta.'],
 ['f1e2 b4b3 e2d2 b3b2 d2c2'],
 'Kongen passar på b1. Sjølv ei ny dronning kan takast straks.'),
 end('opposisjon','Kongen ryddar veg','3k4/8/4K3/4P3/8/8/8/8 w - - 0 1','d8 e6 e5',
 'Etter opposisjonen har svart vike til d-lina. Bruk plassen på den andre sida.',
 ['Gå fram med kongen slik at han dekkjer både e8 og bonden si neste rute.','Før bonden inn på ruta kongen din forlét.'],
 ['e6f7 d8d7 e5e6','e6f7 d8c7 e5e6'],
 'Kongen står framfor bonden og vernar han på e6. Svart kan ikkje gå inn på e8.'),
 end('folgje','Vern forvandlingsruta','7k/2P5/1K6/8/8/8/8/8 w - - 0 1','c7 c8 b6',
 'Ein bonde heilt ved målet kan få hjelp av kongen. Prøv å dekkje ruta før du går inn.',
 ['Gå rett fram med kongen så han vernar c8.','Vel ei brikke som kan setje matt saman med kongen.'],
 ['b6b7 h8g7 c7c8q','b6b7 h8g7 c7c8r','b6b7 h8h7 c7c8q','b6b7 h8h7 c7c8r'],
 'Kongen vernar den nye brikka. Her kunne du òg ha forvandla straks.'),
 end('dronning','Dronninga og kongen','7k/8/4K3/8/8/8/4Q3/8 w - - 0 1','g8 g7 h7',
 'Dekk to fluktruter. Stengjer du alle utan å gje sjakk, blir det patt.',
 ['Set matt i to trekk. Kvar kan kongen dekkje både g8 og g7?','No har svart berre h-lina. Gje matt med dronninga.'],
 ['e6f7 h8h7 e2h5','e6f7 h8h7 e2h2'],
 'Dronninga stengjer h-lina og kongen tek fluktrutene.'),
 end('tarn','To vegar til tårnmatt','k7/8/2K5/8/8/8/4R3/8 w - - 0 1','a7 b8 b7',
 'Kongen kan presse motstandaren mot ei rad eller ei line. Tårnet ventar til kongane står rett.',
 ['Set matt i to trekk. Lat svart ha éi fluktrute.','Tårnet skal gje sjakk langs kanten. Finn matt.'],
 ['c6c7 a8a7 e2a2','c6b6 a8b8 e2e8'],
 'Tårnet tek kanten medan kongen sperrar vegen inn. Prøv den andre retninga òg.'),
 plan('sentrum','Press frå begge sider','rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1','d4 e4 d5 e5',
 'Dei fire rutene i midten gjev mange vegar vidare. Kombiner ein bonde med ein springar.',
 ['Flytt ein sentrumsbonde to steg.','Få ut ein springar som angrip den svarte sentrumsbonden.'],
 ['e2e4 e7e5 g1f3','d2d4 d7d5 b1c3'],
 'No gjer springaren to jobbar. Han er utvikla og legg press på sentrum.'),
 plan('ly','Bygg ly for kongen','r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3','e1 f1 g1 f7',
 'Springaren har flytta. Berre éi brikke står mellom kongen og tårnet på h1.',
 ['Utvikle løparen slik at han peikar mot f7.','Flytt kongen og tårnet i same trekk.'],
 ['f1c4 f8c5 e1g1','f1c4 g8f6 e1g1'],
 'Kort rokade gjev ly. Sjå etter om motspelaren òg trugar ein bonde.'),
 plan('svart','Svar på press','rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2','f3 e5 b8',
 'Du er svart. Springaren angrip e5. Lat ei ny brikke forsvare bonden.',
 ['Utvikle ein springar som vernar e5.','Utvikle den andre springaren med press på e4.'],
 ['b8c6 f1c4 g8f6','b8c6 b1c3 g8f6'],
 'Begge springarane er aktive. Du forsvarte først og laga så ei eiga trussel.'),
 plan('line','Inn på sjuande rad','6k1/pp3ppp/8/8/8/8/PP3PPP/R5K1 w - - 0 1','d1 d4 d7',
 'Ingen bønder sperrar d-lina. Eit tårn kan bruke henne til å kome bak bøndene.',
 ['Set tårnet på d-lina.','Gå inn på sjuande rad med tårnet.'],
 ['a1d1 g7g6 d1d7','a1d1 h7h6 d1d7'],
 'Frå d7 pressar du bønder på begge sider. Sjå langs rada.'),
 plan('byte','Byt når du er føre','3r1rk1/5ppp/8/8/8/4N3/5PPP/R2R2K1 w - - 0 1','d8 d1 e3',
 'Kvit har ein springar meir. Byt eit tårnpar og bruk den opne lina på nytt.',
 ['Byt bort eit tårnpar på den opne d-lina.','Utfordre det svarte tårnet på same line. Kven vernar d1?', 'Kom ut av sjakken og bevar overtaket ditt.'],
 ['d1d8 f8d8 a1d1 d8d1 e3d1'],
 'Springaren verna d1. Begge tårnpara er borte, og du har ein springar meir.'),
 plan('gaffel','Frå utpost til gaffel','4k3/7r/8/3N4/8/8/P7/4K3 w - - 0 1','e8 h7',
 'Ei rute langt framme kan bli eit springbrett. Finn ei rute som når både kongen og tårnet.',
 ['Gje sjakk med springaren og trug tårnet samstundes.','Kongen kom unna. Hent tårnet.'],
 ['d5f6 e8d8 f6h7','d5f6 e8f8 f6h7'],
 'Når kongen må svare på sjakken, kan ikkje tårnet flytte.')
];

const rotation=new Map();
export class Practice {
  constructor(item) {
    this.item=item;
    this.game=new Game(item.fen);
    this.routes=item.paths;
    this.index=this.hint=0;
    this.marks=[];
    this.done=false;
  }
  get prompt(){return this.done?'Planen er gjennomført.':this.item.steps[this.index/2];}
  answers(){return [...new Set(this.routes.map(r=>r[this.index]))];}
  move(code){
    if(this.done) return '';
    if(!this.answers().includes(code)) {
      const test=this.game.at(this.game.line.length);
      const move=test.move(code);
      if(!move) return 'Vel eit lovleg trekk.';
      this.attempt=test;
      this.arrow=[]; this.marks=[];
      if(test.chess.isStalemate()) return 'Patt. Kongen er trygg, men har ingen trekk. Prøv ei brikke som tek færre ruter.';
      if(this.item.id==='plan-gaffel' && test.chess.isCheck()) return 'Du gav sjakk. Kan springaren også nå tårnet herfrå?';
      return nameMove(move)+'. Det er lovleg, men utanfor planen vi øver på. '+this.prompt;
    }
    const move=this.game.move(code,{study:true});
    this.routes=this.routes.filter(r=>r[this.index]===code);
    const replies=[...new Set(this.routes.map(r=>r[this.index+1]).filter(Boolean))];
    this.marks=[move.from,move.to];
    this.hint=0;
    this.arrow=[];
    if(!replies.length) {this.done=true;return this.item.reason;}
    const key=this.item.id+this.index+code;
    const seen=rotation.get(key)||0;
    rotation.set(key,seen+1);
    const answer=replies[seen%replies.length];
    this.routes=this.routes.filter(r=>r[this.index+1]===answer);
    const reply=this.game.move(answer,{study:true});
    this.arrow=[reply.from,reply.to];
    this.index+=2;
    const reason=this.index===2 ? (this.item.reasonBeforeReply || this.item.milestone)+' ' : 'Bra! ';
    return reason+sideName(reply.color)+' svarar. '+nameMove(reply).replace(/^./,c=>c.toUpperCase())+'.';
  }
  help(){
    const code=this.answers()[0];
    this.hint=Math.min(4,this.hint+1);
    this.attempt=null;
    if(this.hint===1) {
      if(!this.index) this.marks=this.item.focus;
      else this.arrow=this.game.line.slice(-1).flatMap(m=>[m.from,m.to]);
      return this.index?'Følg svarpila. Kva endra seg for brikkene dine?':this.item.intro;
    }
    this.marks=[code.slice(0,2)];
    if(this.hint===2) return 'Sjå på brikka på '+this.marks[0]+'.';
    this.arrow=[this.marks[0],code.slice(2,4)];
    return this.hint===3?'Følg pila.':'Eitt forslag er '+nameMove(this.game.legal.find(m=>uci(m)===code))+'.';
  }
}

// Keep the original position and ID. Make the pupil play through the reply.
const escape=(rank,rook,king)=>['h','f','g'].flatMap(file=>[1,2].map(n=>{
  const dest=rank===2?rank+n:rank-n;
  return file+rank+file+dest+' '+rook+' '+king+file+rank;
}));
const continuations={
  opposisjon:['e3 e6','Opposisjon er når kongane står rett mot kvarandre med éi rute mellom. Den som må flytte, må vike.',
    'Gå på skrå fram på motsett side av den svarte kongen.',['e3e4 e6d6 e4f5','e3e4 e6f6 e4d5'],
    'Svart måtte vike. Du tok plass på den ledige sida og er framleis framfor bonden.'],
  'opposisjon-svart':['e6 e3','Ta opposisjon med svart. Kongane får aldri stå på naboruter.',
    'Gå på skrå mot rad 1 på den sida kvit lét stå open.',['e6e5 e3d3 e5f4','e6e5 e3f3 e5d4'],
    'Kvit gav frå seg plass. Kongen din gjekk fram utan å kome nær den kvite kongen.'],
  'unngaa-patt-tarn':['a7 c7','Patt er uavgjort. Sjekk kva fluktruter kvar ny brikke tek frå kongen.',
    'Steng b-lina med tårnet. Hald avstand til kongen.',['c7c8r a7a6 c8b8'],
    'Tårnet lét a6 stå ope. No tek det b-lina og held kongen ved kanten.'],
  'bakre-rad-forsvar':['a2 g8','Eigne bønder kan stengje kongen inne. Lag ein utgang før sjakken kjem.',
    'Gå ut av sjakken på ruta du nett opna.',escape(7,'a2a8','g8'),
    'Du førebudde flukta eitt trekk før sjakken kom.'],
  'bakre-rad-forsvar-2':['a7 g1','Sjå langs første rad. Kvar kan kongen søkje ly om tårnet kjem?',
    'Bruk den nye fluktruta til å kome ut av sjakk.',escape(2,'a7a1','g1'),
    'Du slapp unna fordi du rydda ei trygg naborute i tide.'],
  'tarn-open':['e1 e8','Ei open line har ingen bønder. Sjå om du kan bruke henne til å truge kongen.',
    'Gje sjakk på bakarste rad.',['a1e1 h7h6 e1e8','a1e1 g7g6 e1e8'],
    'Tårnet fekk fri veg til e8. Det er sjakk, men bondetrekket gav kongen ein utgang.'],
  'tarn-bak-fribonde':['a5 a8','Ein fribonde har ingen fiendebønder som kan stanse han framfor seg eller frå nabolinene.',
    'Flytt bonden vidare med vern frå tårnet.',['b1a1 h8g7 a5a6','b1a1 h8g8 a5a6'],
    'Tårnet vernar bonden like godt på a6 som på a5.'],
  'steng-tarn':['e1 e8','Når ei brikke stengjer for sjakken, kan angriparen slå henne. Sjå etter kva som skjer då.',
    'Løparen er tapt. Vel ei trygg rute for kongen.',
    ['e1d1','e1d2','e1f1','e1f2'].map(m=>'d2e3 e8e3 '+m),
    'Du kom ut av sjakk, men mista løparen. Å flytte kongen med ein gong ville spart brikka.'],
  'springar-forsvar':['e5 f3','Ein truga bonde kan somme tider gå fram med eit eige angrep.',
    'Springaren flytta. Rykk fram med bonden ein gong til.',['e5e4 f3d2 e4e3','e5e4 f3h2 e4e3'],
    'Bonden truga springaren og fekk gå vidare då han flytta. Kongen kan framleis stoppe bonden.'],
  'kongen-fram':['a1 d4','Ein konge kan nærme seg både rada og lina til bonden med eit skråsteg.',
    'Gå på skrå så kongen vernar bonden.',['a1b2 h8g7 b2c3','a1b2 h8h7 b2c3'],
    'To skråsteg var nok til å verne d4.']
};
export function extend(item) {
  const [focus,intro,second,paths,reason]=continuations[item.id];
  return {...item,reasonBeforeReply:item.reason,focus:focus.split(' '),intro,steps:[item.prompt,second],paths:paths.map(p=>p.split(' ')),reason};
}
