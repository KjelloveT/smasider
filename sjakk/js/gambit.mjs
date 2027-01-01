// SPDX-License-Identifier: GPL-3.0-only
import { effect } from './progresjon.mjs';
import { Game, nameMove, sideName } from './game.mjs';


export const branches = [
  ['e7e6','Avslått','Vern med e-bonden'],
  ['c7c6','Slavisk','Vern med c-bonden'],
  ['d5c4','Akseptert','Ta bonden'],
  ['b8c6','Chigorin','Ut med springaren'],
  ['e7e5','Albin','Tilby ein bonde']
];
const plans = {
  d2d4:'Bonden tek plass i sentrum og passar på e5. Løparen på c1 får fri veg.',
  d7d5:'Svart stansar den kvite bonden og held auge med e4.',
  c2c4:'Kvit tilbyr ein bonde for å presse bonden på d5 frå sida. Vil svart ta eller verne?',
  c7c6:'Bonden frå c7 støttar bonden på d5 på skrå. Løparen på c8 har framleis fri veg.',
  e7e6:'Bonden frå e7 vernar d5. Løparen på f8 får plass, men den på c8 får mindre rom.',
  d5c4:'Den svarte bonden frå d5 tek den kvite bonden på c4. Kvit får meir plass i sentrum.',
  b8c6:'Springaren ser mot d4 og e5. Bonden på c7 får mindre plass.',
  e7e5:'Svart tilbyr ein bonde. Tek kvit han, kan den svarte d-bonden rykkje fram.',
  b1c3:'Springaren kontrollerer d5 og e4 frå den nye ruta.',
  g8f6:'Springaren dekkjer d5 og e4 og gjer plass til rokade.',
  g1f3:'Springaren vernar d4 og passar på e5.',
  f8e7:'Løparen kjem ut og gjer plass til kort rokade.',
  e8g8:'Kongen får ly bak bøndene. Tårnet kjem nærare sentrum.',
  e1g1:'Kongen kjem unna sentrum og tårnet kjem i spel.',
  c1g5:'Løparen legg press på springaren på f6.',
  c4d5:'Kvit byter bort ein sidebonde mot ein sentrumsbonde.',
  e6d5:'Svart tek att og får ein bonde i sentrum på nytt.',
  c6d5:'Svart tek att med sidebonden. Begge c-bøndene har forlate c-lina.',
  c1f4:'Løparen får ein lang diagonal mot c7.',
  c8f5:'Løparen kjem ut før ein bonde på e6 kan stengje vegen.',
  e2e3:'Bonden vernar d4 og opnar for løparen på f1.',
  f1c4:'Løparen vinn bonden tilbake og ser mot f7 langs diagonalen.',
  c7c5:'Svart utfordrar den kvite bonden på d4 frå sida.',
  e2e4:'Kvit tek plass og får kontroll over d5 og f5.',
  b8d7:'Springaren støttar f6 og kan hjelpe til i sentrum.',
  a1c1:'Tårnet kjem inn på c-lina. Det kan bli aktivt når lina opnar seg.',
  h7h6:'Bonden jagar løparen på g5.',
  g5h4:'Løparen trekkjer seg unna og held blikket på f6.',
  d1c2:'Dronninga kjem nærare sentrum og frigjer d1.',
  f1d3:'Løparen kjem i spel og peikar mot kongesida.',
  d3c4:'Løparen tek tilbake bonden og held seg aktiv.',
  f6d5:'Springaren tek plass midt på brettet og ser mot c3.',
  f6e4:'Springaren går fram og angrip mellom anna c3.',
  g1e2:'Springaren kjem i spel og dekkjer c3.',
  f8e8:'Tårnet blir klart til å bruke e-lina.',
  g2g3:'Kvit lagar plass til løparen på g2.',
  f1g2:'Løparen får den lange diagonalen mot a8 når springaren flyttar.',
  c8e6:'Løparen kjem i spel og dekkjer d5.',
  c5d4:'Svart fjernar ein kvit sentrumsbonde.',
  f3d4:'Springaren tek att og får ei sentral rute.',
  f8c5:'Løparen legg press på springaren på d4.',
  c5c4:'Bonden tek plass og passar på d3.',
  d5c3:'Springaren byter seg mot den kvite springaren og lokkar ein bonde inn på c-lina.',
  b2c3:'Kvit tek att og får ein bonde som støttar d4.',
  c3d4:'Kvit tek att og får to bønder side om side i sentrum.',
  f8b4:'Løparen går ut på diagonalen mot e1.',
  c1d2:'Løparen kjem mellom den svarte løparen og kongen.',
  b4d2:'Svart byter løparar og gjev sjakk.',
  f8d6:'Løparen ser mot h2 langs diagonalen.',
  d1e2:'Dronninga frigjer d1 slik at eit tårn kan kome dit.',
  d8e7:'Dronninga bind saman tårna på bakre rad.',
  d4c5:'Kvit løyser opp spenninga og opnar d-lina.',
  d6c5:'Løparen tek att og får ein diagonal mot f2.',
  a2a4:'Bonden passar på b5 slik at svart får vanskelegare for å verne c4.',
  a7a6:'Svart gjer klar eit bondeframstøyt til b5.',
  b7b5:'Bonden tek plass og dekkjer c4.',
  c4d3:'Løparen kjem unna bonden og peikar mot h7.',
  c8b7:'Løparen kjem ut på den lange diagonalen mot g2.',
  g5f6:'Kvit byter bort løparen for å fjerne springaren.',
  d8f6:'Dronninga tek att og får ei aktiv rute.',
  e4e5:'Bonden jagar springaren på f6.',
  g7g5:'Svart angrip løparen på h4, men svekkjer bondeskjoldet.',
  f3g5:'Springaren tek bonden og opnar vegen for motspel på kongesida.',
  d8d5:'Dronninga tek att. Kvit kan utvikle ein springar med angrep på henne.',
  b4c3:'Svart tek springaren og gjev frå seg løparparet.',
  d2c3:'Løparen tek att og ser mot e5.',
  e5d4:'Bonden tek i sentrum og angrip løparen på c3.',
  c8g4:'Løparen legg press på springaren på f3.',
  d1a4:'Dronninga gjev sjakk langs diagonalen mot e8.',
  d4e5:'Kvit tek imot bonden, men slepper den svarte d-bonden fram.',
  d5d4:'Svart tek plass og held den kvite springaren unna c3.',
  b1d2:'Springaren finn ei anna rute og støttar e4.',
  f7f6:'Svart utfordrar bonden på e5 for å vinne han att.',
  c4b3:'Løparen kjem unna bonden og held diagonalen mot f7.',
  a4c4:'Dronninga vinn bonden tilbake.',
  c4c2:'Dronninga trekkjer seg ut av sentrum og ser mot h7.'
};
export function idea(code,game) {
  const ply=game.line.length;
  if (code==='d1a4' && !game.chess.isCheck()) return 'Dronninga bind springaren på c6 til kongen.';
  if (ply>4 && code==='c7c6') return game.chess.get('d5')?.color==='b'?'Bonden støttar d5 frå sida.':'Bonden stengjer diagonalen mot kongen og dekkjer d5.';
  if (ply>4 && code==='e7e6') return 'Bonden dekkjer d5 og f5 og gjev løparen på f8 meir rom.';
  if (ply>4 && code==='e7e5') return 'Svart tek plass og aukar presset på d4.';
  if (code==='b8c6' && ply>4) return 'Springaren kjem i spel og kontrollerer d4 og e5.';
  if (code==='c4d5' && game.line.at(-1).captured!=='p') return 'Kvit slår i sentrum.';
  return plans[code];
}

export function frame(entry,line,ply) {
  const path=[...entry.start,...line.moves];
  const game=new Game();
  for(const code of path.slice(0,ply)) if(!game.move(code,{study:true})) throw Error(code);
  const move=game.line.at(-1);
  const code=path[ply-1];
  if(entry.id!=='dronninggambit') {
    const info=effect(game);
    return {game,ply,line,path,arrow:[move.from,move.to],marks:info.marks,title:sideName(move.color)+' · '+nameMove(move),
      why:info.text+(ply===entry.start.length+1?' '+entry.idea:'')};
  }
  const support=['c7c6','e7e6','c2c4'].includes(code) && game.chess.get('d5')?.type==='p';
  return {game,ply,line,path,arrow:[move.from,move.to],marks:support?['d5']:[],
    title:sideName(move.color)+' · '+nameMove(move),
    why:idea(code,game)};
}

export function choices(pilot,entry,go,{element,button,selectField}) {
  const box=element('div','','forks');
  if(entry.id!=='dronninggambit') {
    const lines=pilot.lines;
    const variant=selectField('Vel framhald',lines.map((l,i)=>[String(i),l.name]));
    variant.select.value=String(lines.indexOf(pilot.line));
    variant.select.onchange=()=>{
      const next=lines[Number(variant.select.value)];
      const path=[...entry.start,...next.moves];
      const fork=path.findIndex((m,i)=>pilot.path[i]!==m);
      go(next, fork<0?path.length:fork+1);
    };
    box.append(variant.wrapper,element('p',pilot.game.turn==='w'?entry.white:entry.black,'vp-help'));
    return box;
  }
  if(pilot.ply<3) return box;
  box.append(element('strong','Korleis svarar svart?'));
  const grid=element('div','','fork-grid');
  for(const [code,title,plan] of branches) {
    const line=entry.lines.find(l=>l.moves[1]===code);
    const b=button(title,()=>go(line,4),'quiet');
    b.append(element('small',plan));
    b.setAttribute('aria-pressed',String(pilot.ply>=4 && pilot.path[3]===code));
    grid.append(b);
  }
  box.append(grid);
  if(pilot.ply>=4) {
    const lines=entry.lines.filter(l=>l.moves[1]===pilot.path[3]);
    const variant=selectField('Utforsk vidare · '+lines.length+' liner',lines.map((l,i)=>[String(i),l.name]));
    variant.select.value=String(lines.indexOf(pilot.line));
    variant.select.onchange=()=>go(lines[Number(variant.select.value)],4);
    box.append(variant.wrapper);
  }
  return box;
}
