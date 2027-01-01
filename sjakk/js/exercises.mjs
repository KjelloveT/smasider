// SPDX-License-Identifier: GPL-3.0-only
import { effect, course } from './progresjon.mjs';
import { Game, nameMove, sideName, uci } from './game.mjs';
import { lessonFen, lessonMoveCorrect } from './lessons.mjs';
import { orderPuzzles } from './progress.mjs';

const tactics = {
  material: ['Vinn materiell. Rekn med det sterkaste motspelet.',
    'Samanlikn slag, sjakkar og trugsmål. Kva kan motstandaren slå att?',
    'Du vinn materiell i denne greina, også etter eit gjenslag.'],
  defend: ['Finn eit forsvar. Hald stillinga mot det sterkaste svaret.',
    'Kva trugar motstandaren? Sjekk vern, avbyte og mottrugsmål.',
    'Forsvaret held stand i den prøvde greina.'],
  advantage: ['Finn ei sterk fortsetjing i sluttspelet.',
    'Sjå etter aktive brikker, fribønder og ruter kongen kan bruke.',
    'Du held på ein klar fordel i den prøvde greina.']
};

const forkVisits=new Map();
export class Exercise {
  constructor(item, teacher = false, replies = new Map()) {
    this.item = item;
    if(item.group!=null && !item.transfer && !teacher) this.rule=course(item).rule;
    this.game = item.diagram ? null : new Game(item.mate ? item.fen : lessonFen(item));
    this.diagram = item.diagram;
    this.found = new Set();
    this.tree = item.tree;
    this.hint = 0;
    this.marks = [];
    this.arrow = [];
    this.done = false;
    this.teacher = teacher;
    this.replies = replies;
    this.reply = '';
  }

  get prompt() {
    if(this.follow) return 'Kongen har flytta. Ta tårnet med springaren.';
    if (this.item.prompt) return this.item.prompt;
    if (this.item.goal && this.tree) return tactics[this.item.goal][0];
    return sideName(this.game.turn) + ' trekkjer. Set matt ' + (this.item.mate === 1 ? 'i eitt trekk.' : 'innan to trekk.');
  }

  answers() {
    if(this.follow) return [this.follow];
    if (this.tree) return Object.keys(this.tree);
    return this.game?.legal.map(uci).filter(move => lessonMoveCorrect(this.item, this.game, move)) || [];
  }

  choose(square) {
    if (this.done) return '';
    this.missed = '';
    if (this.item.id === 'snu' && !this.flipped && !this.item.transfer) return 'Snu brettet fyrst. Finn så ' + this.item.squares[0] + '.';
    if (!this.item.squares.includes(square)) {
      this.missed = square;
      if (this.item.group === 0 && this.item.squares.length === 1) {
        const [f,r] = this.item.squares[0];
        const lead = square[0] === f ? 'Rett line! Følg henne til rad ' + r :
          square[1] === r ? 'Rett rad! Følg henne til ' + f + '-lina' :
          'Finn ' + f + ' nedst og ' + r + ' langs sida';
        return 'Du valde ' + square + '. ' + lead + '. Prøv att.';
      }
      if (!this.item.transfer && this.item.id === 'springar-midten' && square === 'e5') {
        this.arrow = ['d4', 'e5'];
        return 'Frå d4 til e5 er det eitt steg bort og eitt opp. Springaren treng to steg den eine vegen. Prøv ei anna rute.';
      }
      if(this.item.origin) {
        const from=this.item.origin;
        if(square===from) return 'Det er startruta. Merk rutene brikka kan gå til.';
        if(this.diagram[square]?.color==='w') return 'På '+square+' står ei eiga brikke. Ho kan du ikkje slå.';
        if(this.diagram[from].type==='n') {
          const steps=[Math.abs(from.charCodeAt(0)-square.charCodeAt(0)),Math.abs(+from[1]-square[1])];
          return 'Til '+square+' tel eg '+steps[0]+' bort og '+steps[1]+' på langs. Eit L-hopp treng to og eitt.';
        }
      }
      return square + ' passar ikkje her. ' + (this.rule || this.item.hint);
    }
    if (this.found.has(square)) return square + ' er alt merkt.';
    this.arrow = [];
    this.found.add(square);
    this.done = this.found.size === this.item.squares.length;
    return this.done ? this.item.reason : square + ' passar. ' + this.found.size + ' av ' + this.item.squares.length + ' funne.';
  }

  move(notation) {
    if (this.done) return '';
    const move = this.game.legal.find(candidate => uci(candidate) === notation);
    if (!move) return 'Det trekket er ulovleg i denne stillinga.';
    const answer = this.answers().includes(notation);
    if (!answer) {
      this.attempt = this.game.at(this.game.line.length);
      this.attempt.move(notation);
      if (this.attempt.chess.isStalemate()) return 'Patt. ' + sideName(this.attempt.turn) + ' står utan sjakk og utan lovlege trekk. Prøv att.';
      if(this.item.mate || this.item.goal?.[0]==='mate') {
        const reply=this.attempt.legal.find(m=>m.piece==='k') || this.attempt.legal[0];
        if(reply && (this.item.mate!==2 || this.game.line.length)) {
          this.arrow=[reply.from,reply.to];
          return 'Slik kan '+sideName(reply.color).toLowerCase()+' sleppe unna. '+nameMove(reply)+'. Prøv å stengje den vegen òg.';
        }
      }
      if(this.item.defence) return 'Kongen kom unna, men tårnet er framleis truga. Kan du fjerne springaren?';
      if(this.item.id==='gaffel' && !this.follow && !this.item.defence)
        return this.attempt.chess.isCheck()?'Du gav sjakk, men springaren trugar ikkje tårnet. Finn eit hopp som gjer begge delar.':'Kongen står framleis trygt. Kva hopp vil gje sjakk?';
      if(this.item.goal?.[0]==='escape') {
        const capture=this.attempt.legal.find(m=>m.captured==='q');
        if(capture) {
          this.arrow=[capture.from,capture.to];
          return 'Svart fekk eit trekk, men kan ta dronninga på '+capture.to+'. Hald henne utanfor rekkevidd eller gje henne vern.';
        }
        if(this.attempt.chess.isCheckmate()) return 'Det vart matt! Denne gongen vil vi la svart få eit trekk.';
        return 'Du flytta kongen. Prøv å lage ei opning ved å flytte dronninga.';
      }
      if(this.rule) return nameMove(move)+'. Trekket er lovleg, men oppgåva krev meir. '+this.rule;
      return nameMove(move) + '. ' + (this.item.mate
        ? 'Det finst ei redning etter dette trekket. Sjå etter ei anna sjakk eller bruk eit hint.'
        : this.tree
          ? 'Dette lovlege trekket er utanfor dei kontrollerte greinene. ' + tactics[this.item.goal][1]
          : this.item.hint);
    }
    this.attempt = null;
    this.arrow = [];
    this.game.move(notation);
    this.marks = [];
    this.hint = 0;
    if(this.item.id==='gaffel' && !this.item.defence && !this.teacher) {
      if(this.follow) {
        this.done=true;
        this.arrow=[move.from,move.to];
        return 'Du vann tårnet. Kongen måtte vekk før tårnet fekk tid til å flytte. Med berre konge og springar att er partiet remis.';
      }
      const replies=this.game.legal;
      const n=forkVisits.get(this.item.fen)||0;
      forkVisits.set(this.item.fen,n+1);
      const reply=this.game.move(uci(replies[n%replies.length]));
      this.arrow=[reply.from,reply.to];
      this.follow=move.to+(this.item.transfer?'g6':'h6');
      return 'Dobbel trussel! Kongen gjekk frå '+reply.from+' til '+reply.to+'. Kva står att?';
    }
    if (!this.tree) {
      this.done = true;
      return !this.item.transfer && this.item.id === 'matt-eller-patt' && notation === 'f7g7'
        ? this.item.reason + ' Kongen på g6 vernar dronninga på g7.' : this.item.reason;
    }
    this.tree = this.tree[notation];
    if (this.game.chess.isCheckmate()) {
      this.done = true;
      const info=effect(this.game);
      this.marks=info.marks;
      this.arrow=[move.from,move.to];
      return 'Sjakk matt. '+info.text;
    }
    const replies = Object.keys(this.tree);
    if (!replies.length) {
      this.done = true;
      return tactics[this.item.goal][2]+' '+this.game.line.filter(m=>m.captured).map(m=>sideName(m.color)+' tek '+({p:'bonde',b:'løpar',n:'springar',r:'tårn',q:'dronning'})[m.captured]+' på '+m.to+'.').join(' ');
    }
    const key = this.game.chess.fen();
    const visits = this.replies.get(key) || 0;
    const response = replies[visits % replies.length];
    this.replies.set(key, visits + 1);
    const reply = this.game.move(response);
    this.tree = this.tree[response];
    this.arrow=[reply.from,reply.to];
    return 'Godt trekk. ' + sideName(reply.color) + ' svarar med ' + nameMove(reply) +
      (this.item.mate ? '. Finn matt no.' : '. Vurder stillinga på nytt før du held fram.');
  }

  help() {
    if (this.done) return '';
    if (this.item.id === 'snu' && !this.flipped && !this.item.transfer) return 'Snu brettet før du vel ruta.';
    this.missed = ''; this.arrow = []; this.marks = [];
    const squares = this.item.squares?.filter(square => !this.found.has(square));
    const answer = this.answers()[0];
    this.hint = Math.min(4, this.hint + 1);
    this.attempt = null;
    this.usedHint=true;
    if(this.hint===1) {
      if(this.follow) return 'Springaren angrip framleis den andre brikka.';
      if(this.tree) return tactics[this.item.goal]?.[1] || 'Finn kongen. Kva ruter kan han flykte til? Kan ei anna brikke stengje eller slå?';
      if(!this.item.transfer && this.item.group===0) return this.item.hint;
      return this.rule || this.item.hint;
    }
    const from=this.item.origin || answer?.slice(0,2);
    const to=squares?.[0] || answer?.slice(2,4);
    if(!to) return '';
    if(!from) {
      if(this.hint===2) return this.item.squares.length===1?
        'Følg den stripa '+to[0]+'-lina. Kvar møter ho rad '+to[1]+'?':
        'Følg mønsteret på brettet. Stopp ved endane i oppgåva.';
      this.marks=[to];
      return 'Sjå på den merkte ruta '+to+'. Vel henne sjølv.';
    }
    this.marks=[from];
    if(this.hint===2) return 'Sjå på brikka på '+from+'. Kva vegar har ho?';
    if(this.hint===3) {
      if(this.item.diagram?.[from]?.type==='n') {
        const corner=Math.abs(from[1]-to[1])===2?from[0]+to[1]:to[0]+from[1];
        this.arrow=[from,corner];
        return 'Pila viser dei to første stega i L-en. Kvar kan du gå eitt steg til sida?';
      }
      return 'Sjå etter eit mål på rad '+to[1]+'. Kva ruter der passar til oppgåva?';
    }
    this.marks=[from,to];
    this.arrow=[from,to];
    return answer ? 'Prøv sjølv. '+nameMove(this.game.legal.find(m=>uci(m)===answer))+'.' : 'Vel den merkte ruta '+to+'.';
  }
}

export function makeRound(puzzles, goal, side, completed = {}, level = '') {
  const available = [...new Map(puzzles.filter(item =>
    (goal === 'tactics' ? !item.mate : !goal || item.mate === goal) &&
    (!side || item.fen.split(' ')[1] === side) &&
    (!level || level === (item.rating < 1000 ? 'start' : item.rating < 1600 ? 'mid' : 'deep'))
  ).map(item=>[item.id,item])).values()];
  const {due, new:fresh} = orderPuzzles(available,completed);
  const queued = new Set([...due,...fresh]);
  function shuffle(a) {
    for (let i=a.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  return [...due,...shuffle(fresh),...shuffle(available.filter(item=>!queued.has(item)))];
}

export function remaining(pool, stream) {
  const seen = new Set(stream.seen);
  const queue = pool.filter(item=>!seen.has(item.id));
  const resume = queue.findIndex(item=>item.id===stream.current);
  if (resume>0) queue.unshift(...queue.splice(resume,1));
  return queue;
}
