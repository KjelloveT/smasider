// SPDX-License-Identifier: GPL-3.0-only
import { openingAdditions, openingExtensions } from './opening-expansion.mjs';
const line = (group, name, more) => ({ group, name, moves: more.split(' ') });
const positions = moves => moves.split(' ');

const foundation = [
  {
    id: 'italiensk', name: 'Italiensk', aliases: 'giuoco piano italian game', eco: 'C50–C57', level: 'Start',
    start: positions('e2e4 e7e5 g1f3 b8c6'), key: 'f1c4',
    idea: 'Kvit utviklar løparen til c4. Han peikar mot f7, som kongen enn så lenge vernar åleine.',
    white: 'Utvikle brikkene, gjer klar rokade og vel om du vil byggje eit sentrum med c3 og d4 eller spele roleg med d3.',
    black: 'Forsvar sentrum og utvikle deg. Løpar til c5, springar til f6 og løpar til e7 gir tre ulike oppsett.',
    lines: [
      line('giuo', 'Giuoco Pianissimo', 'f1c4 f8c5 d2d3 g8f6 b1c3'),
      line('giuo', 'Klassisk sentrum', 'f1c4 f8c5 c2c3 g8f6 d2d4 e5d4 c3d4'),
      line('giuo', 'Lukka klassisk', 'f1c4 f8c5 c2c3 d8e7'),
      line('to', 'To springarar · roleg', 'f1c4 g8f6 d2d3 f8c5'),
      line('to', 'To springarar · angrep på f7', 'f1c4 g8f6 f3g5 d7d5 e4d5'),
      line('to', 'To springarar · ope sentrum', 'f1c4 g8f6 d2d4'),
      line('ungarsk', 'Ungarsk forsvar', 'f1c4 f8e7 d2d4 e5d4 c2c3 g8f6')
    ],
    moves: {
      f1c4: 'Løparen kjem ut med press mot f7 og opnar f1 for rokade.',
      f8c5: 'Giuoco Piano. Svart utviklar løparen til c5 og legg press på f2 langs diagonalen.',
      g8f6: 'Forsvaret med to springarar (Two Knights). Springaren på f6 trugar e4-bonden direkte.',
      f8e7: 'Løparen gjer plass til rokade utan å binde seg til c5.',
      d2d3: 'd3 vernar e4 og opnar diagonalen til c1-løparen.',
      c2c3: 'c3 førebur d4. Kvit kan i nokre liner slå att på d4 med c-bonden.',
      f3g5: 'Springaren aukar presset på f7. ...d5 bryt opp angrepslina; dette krev presist spel.'
    },
    positions: {
      'f1c4 f8c5': 'Giuoco Piano. Følg diagonalen frå c5 mot f2. Korleis kan kvit byggje sentrum eller støtte e4-bonden?',
      'f1c4 g8f6': 'Forsvaret med to springarar. Springaren på f6 trugar e4. Kan du verne bonden eller svare aktivt i sentrum?'
    },
    traps: [
      ['f1c4 f8c5', 'g2g4', 'g-bonden går fram før kongen er trygg. I denne øvinga utviklar du sentrum med c3 eller d3.']
    ]
  }, {
    id: 'dronninggambit', name: 'Dronninggambit', aliases: 'queens gambit', eco: 'D06–D60', level: 'Start',
    start: positions('d2d4 d7d5'), key: 'c2c4',
    idea: 'c-bonden trugar d5. Svart kan støtte sentrum, byte på c4 eller utfordre kvit med ein springar eller bonde.',
    white: 'Legg press på d5. Om svart tek c4-bonden, kan du utvikle deg og førebu å ta han att.',
    black: 'Støtt d5 med ...e6 eller ...c6, ta på c4, utvikle mot d4 med ...Nc6 eller angrip d4 med Albin sitt ...e5.',
    lines: [
      line('avslege', 'Avslege · utvikle dronningspringaren', 'c2c4 e7e6 b1c3 g8f6 g1f3 f8e7 e2e3 e8g8'),
      line('avslege', 'Avslege · utvikle kongespringaren', 'c2c4 e7e6 g1f3 g8f6 b1c3 f8e7 c1g5 e8g8'),
      line('avslege', 'Avbyte', 'c2c4 e7e6 g1f3 g8f6 b1c3 b8c6 c4d5 e6d5 c1g5 f8e7'),
      line('slavisk', 'Slavisk · tre springarar', 'c2c4 c7c6 g1f3 g8f6 b1c3'),
      line('slavisk', 'Slavisk avbyte', 'c2c4 c7c6 c4d5 c6d5 b1c3 g8f6 g1f3 b8c6 c1f4 c8f5'),
      line('teke', 'Akseptert · utvikling', 'c2c4 d5c4 g1f3 g8f6 e2e3 e7e6 f1c4 c7c5 e1g1'),
      line('teke', 'Akseptert · sentrum', 'c2c4 d5c4 e2e4 e7e5 f1c4')
    ],
    moves: {
      c2c4: 'c4 legg press på den svarte d5-bonden frå sida.',
      e7e6: 'e6 vernar d5 og opnar for løparen på f8. Løparen på c8 blir innestengd ei stund.',
      c7c6: 'c6 vernar d5 og held diagonalen frå c8 open. Dette opnar for slavisk eller seinare semi-slavisk.',
      b8c6: 'Chigorin. Springaren utviklar seg, angrip d4 og sperrar vegen for svart sin c-bonde.',
      e7e5: 'Albin-motgambit. Svart tilbyr e-bonden for å få plass med ...d4 etter dxe5.',
      c7c5: 'Svart utfordrar d4 med ein bonde. Sjekk om svart tek att på d5 med ein bonde eller ein springar.',
      a7a6: 'I dette slaviske oppsettet held ...a6 b5 klar for eit mogleg seinare bondeframrykk.',
      b7b5: 'Svart tek plass på dronningsida. Dersom svart alt tok på c4, kan b5 støtte den bonden.',
      d5c4: 'Svart tek bonden og gjev opp d5. Det er vanleg å prioritere utvikling framfor å halde c4.',
      c4d5: 'Avbytet endrar bondestrukturen. Sjå på linene som blir opna før du vel plan.',
      e2e3: 'e3 støttar d4 og lèt f1-løparen få veg mot c4.'
    },
    positions: {
      'c2c4 e7e6': 'Svart støttar d5, men c8-løparen er mellombels stengd. Kva kan kvit utvikle medan spenninga i sentrum står ved lag?',
      'c2c4 c7c6': 'c6 vernar d5 i det slaviske oppsettet. Vil du endre bondestrukturen med eit avbyte, eller utvikle deg?',
      'c2c4 d5c4': 'I akseptert dronninggambit står den svarte bonden på c4. Korleis kan kvit få han att, eller ta plass i sentrum medan svart utviklar seg?',
      'c2c4 b8c6': 'I Chigorin angrip springaren på c6 d4. Kva kan kvit gjere med spenninga på d5?',
      'c2c4 e7e5': 'I Albin-motgambiten angrip e5 d4. Kva skjer med d5-bonden dersom kvit tek på e5?',
      'c2c4 e7e6 b1c3 c7c5': 'I Tarrasch set ...c5 d4 under press. Sjå kva bonde svart kan slå att med om kvit byter på d5.',
      'c2c4 e7e6 b1c3 g8f6 c4d5 e6d5': 'I Carlsbad-strukturen står svart på d5 med e-bonden. Sjå på den halvopne c-lina når svart seinare spelar ...c6.'
    },
    traps: [
      ['c2c4', 'h7h6', 'h6 svarar ikkje på presset mot d5 og utviklar inga brikke. Samanlikn dei tre dokumenterte planane i denne stillinga.']
    ]
  }, {
    id: 'siciliansk', name: 'Siciliansk', aliases: 'sicilian defense', eco: 'B22–B90', level: 'Fordjuping',
    start: positions('e2e4'), key: 'c7c5',
    idea: 'Svart pressar d4 med c-bonden. Kampen om sentrum blir ulik frå kvar side.',
    white: 'I open siciliansk førebur Nf3 og d4 eit slag på d4. Alapin førebur d4 med c3. Lukka siciliansk utviklar først.',
    black: 'Ta opp kampen om d4. Sjå kva kvit vel før du bestemmer om du vil bruke ...d6, ...Nc6 eller ...e6.',
    lines: [
      line('open', 'Klassisk', 'c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 b8c6 f1e2'),
      line('open', 'Dragen', 'c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 g7g6 g2g3'),
      line('open', 'Najdorf', 'c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6'),
      line('open', 'Ope med ...Nc6', 'c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6'),
      line('open', 'Scheveningen', 'c7c5 g1f3 e7e6 d2d4 c5d4 f3d4 g8f6 b1c3 d7d6'),
      line('alapin', 'Alapin med ...Nf6', 'c7c5 c2c3 g8f6 e4e5 f6d5 d2d4 c5d4'),
      line('alapin', 'Alapin med ...d5', 'c7c5 c2c3 d7d5 e4d5 d8d5 d2d4 b8c6 g1f3'),
      line('lukka', 'Lukka med fianchetto', 'c7c5 b1c3 b8c6 g2g3 g7g6 f1g2 f8g7')
    ],
    moves: {
      c7c5: 'c5 tek kontroll over d4 frå sida. Det er kjenneteiknet på siciliansk.',
      c2c3: 'c3 førebur d4, men tek c3-ruta frå dronningspringaren.',
      d2d4: 'd4 utfordrar c5. Ved ...cxd4 kan springaren ofte slå att.',
      c5d4: 'Svart byter ein sidebonde mot ein sentrumsbonde og får ei halvopen c-line.',
      g7g6: 'g6 førebur løpar til g7, som får ein lang diagonal.',
      a7a6: 'a6 dekkjer b5 og førebur ofte ...b5. Det er karakteristisk i Najdorf.'
    }
  }, {
    id: 'spansk', name: 'Spansk', aliases: 'ruy lopez spanish', eco: 'C64–C86', level: 'Fordjuping',
    start: positions('e2e4 e7e5 g1f3 b8c6'), key: 'f1b5',
    idea: 'Bb5 aukar presset på springaren som vernar e5. Det oppstår ein kamp om sentrum, sjølv om c-bonden framleis står på c2.',
    white: 'Gjer kongen trygg og bygg opp under e4. Etter ...a6 kan du dra løparen attende til a4.',
    black: 'Utvikle deg og gjer det vanskeleg for kvit å vinne tid eller e5. ...a6, ...Nf6 og ...Bc5 er dokumenterte system.',
    lines: [
      line('morphy', 'Lukka med d4', 'f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 d2d4'),
      line('morphy', 'Lukka med d3', 'f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 d2d3'),
      line('berlin', 'Berlin med rokade', 'f1b5 g8f6 e1g1 f6e4 d2d4 f8e7'),
      line('berlin', 'Anti-Berlin', 'f1b5 g8f6 d2d3 f8c5 c1e3'),
      line('klassisk', 'Klassisk · press i sentrum', 'f1b5 f8c5 c2c3 d8e7'),
      line('klassisk', 'Klassisk · byt på d5', 'f1b5 f8c5 c2c3 d7d5')
    ],
    moves: { f1b5: 'Løparen trugar springaren på c6, som forsvarar e5.', a7a6: 'Svart spør kvar løparen skal stå.', g8f6: 'Springaren pressar e4. Svart får aktivt spel heller enn berre å forsvare.', b5a4: 'Løparen vik unna og held fram med å peike mot c6.', e1g1: 'Rokade får kongen ut av sentrum og tårnet nærare e-lina.' }
  }, {
    id: 'caro-kann', name: 'Caro–Kann', aliases: 'caro-kann caro kann', eco: 'B12–B19', level: 'Start',
    start: positions('e2e4 c7c6 d2d4'), key: 'd7d5',
    idea: 'c6 stør opp under eit tidleg ...d5 mot det kvite sentrumet.',
    white: 'Du kan skyve e-bonden, byte han av eller utvikle ein springar som kan slå att på e4.',
    black: 'Utfordre e4 med ...d5. I fleire liner får c8-løparen kome ut før ...e6.',
    lines: [
      line('fram', 'Framrykk · kort variant', 'd7d5 e4e5 c8f5 g1f3'),
      line('fram', 'Framrykk · ny utfordring', 'd7d5 e4e5 c6c5'),
      line('avbyte', 'Avbyte · utvikling', 'd7d5 e4d5 c6d5 g1f3 b8c6'),
      line('avbyte', 'Avbyte · løparen ut', 'd7d5 e4d5 c6d5 c1f4'),
      line('hovud', 'Klassisk · trykk frå h-bonden', 'd7d5 b1d2 d5e4 d2e4 c8f5 e4g3 f5g6 h2h4 h7h6 g1f3 b8d7'),
      line('hovud', 'Klassisk · f-bonden fram', 'd7d5 b1d2 d5e4 d2e4 c8f5 e4g3 f5g6 f2f4')
    ],
    moves: { d7d5: 'Bonden på d5 angrip e4 med støtte frå c6.', e4e5: 'Kvit får meir plass, men svart kan seinare peike nye brikker eller bønder mot bonderekkja.', c8f5: 'Løparen kjem utanfor bonderekkja før ...e6.', e4d5: 'Avbytet løyser den direkte spenninga mellom sentrumsbøndene.', c6c5: 'Svart utfordrar d4 med ein gong, i staden for å utvikle løparen først.' }
  }, {
    id: 'fransk', name: 'Fransk', aliases: 'french defense', eco: 'C01–C19', level: 'Start',
    start: positions('e2e4 e7e6 d2d4'), key: 'd7d5',
    idea: 'Med e6 og d5 utfordrar svart den kvite e-bonden. Kvit kan rykkje fram, byte eller forsvare sentrum.',
    white: 'Etter e5 kan c3 støtte d4. Nc3 vernar e4, medan Nd2 held c-bonden fri.',
    black: 'Spel mot d4 med c-bonden. Mot Nc3 kan du binde springaren med ...Bb4 eller utvikle med ...Nf6.',
    lines: [
      line('fram', 'Framrykk · støtt d4', 'd7d5 e4e5 c7c5 c2c3'),
      line('fram', 'Framrykk · springaren ut', 'd7d5 e4e5 c7c5 g1f3'),
      line('avbyte', 'Avbyte · Nf3', 'd7d5 e4d5 e6d5 g1f3'),
      line('avbyte', 'Avbyte · Nc3', 'd7d5 e4d5 e6d5 b1c3'),
      line('springar', 'Klassisk · Steinitz', 'd7d5 b1c3 g8f6 e4e5'),
      line('springar', 'Klassisk · Bg5', 'd7d5 b1c3 g8f6 c1g5'),
      line('springar', 'Winawer · framrykk', 'd7d5 b1c3 f8b4 e4e5'),
      line('tarrasch', 'Tarrasch · ope system', 'd7d5 b1d2 c7c5 g1f3'),
      line('tarrasch', 'Tarrasch · Guimard', 'd7d5 b1d2 b8c6 g1f3 g8f6')
    ],
    moves: {
      d7d5: 'e6 støttar d5, som angrip e4.',
      e4e5: 'Kvit vinn plass. Svart kan angripe foten på d4 med ...c5.',
      c7c5: 'c5 set d4 under press frå sida.',
      b1d2: 'Springaren vernar e4 utan å sperre c-bonden.',
      f8b4: 'Løparen bind c3-springaren mot kongen og gjer e4 vanskelegare å verne.',
      e4d5: 'Avbytet opnar e-lina når svart slår att med e-bonden.'
    }
  }, {
    id: 'slavisk', name: 'Slavisk forsvar', aliases: 'slav defense', eco: 'D10–D18', level: 'Start',
    start: positions('d2d4 d7d5 c2c4'), key: 'c7c6',
    idea: 'c6 støttar d5 og held diagonalen frå c8 open for den svarte løparen.',
    white: 'Du kan byte på d5 eller utvikle springarane og halde spenninga. Etter ...dxc4 hindrar ofte a4 at svart held bonden med ...b5.',
    black: 'Utvikle kongespringaren. Vurder å få c8-løparen ut før bonden går til e6.',
    lines: [
      line('avbyte', 'Avbyte · symmetrisk', 'c7c6 c4d5 c6d5 b1c3 g8f6 g1f3 b8c6 c1f4 c8f5'),
      line('avbyte', 'Avbyte etter Nf3', 'c7c6 g1f3 g8f6 c4d5 c6d5'),
      line('tre', 'Tsjekkisk · klassisk', 'c7c6 g1f3 g8f6 b1c3 d5c4 a2a4 c8f5 e2e3'),
      line('tre', 'Tsjekkisk · springar til e5', 'c7c6 g1f3 g8f6 b1c3 d5c4 a2a4 c8f5 f3e5'),
      line('tre', 'Schlechter · lang diagonal', 'c7c6 g1f3 g8f6 b1c3 g7g6'),
      line('roleg', 'Roleg · ...Bf5', 'c7c6 g1f3 g8f6 e2e3 c8f5 b1c3 e7e6'),
      line('roleg', 'Roleg · ...Bg4', 'c7c6 g1f3 g8f6 e2e3 c8g4')
    ],
    moves: {
      c7c6: 'c6 vernar d5 og held c8-diagonalen open.',
      c4d5: 'Avbytet gir symmetrisk bondestruktur når c-bonden tek att.',
      d5c4: 'Svart gjev slepp på d5 og må utvikle seg aktivt.',
      a2a4: 'a4 gjer det vanskeleg å halde c4 med ...b5.',
      c8f5: 'Løparen kjem ut før e6 stengjer diagonalen.'
    }
  }, {
    id: 'engelsk', name: 'Engelsk', aliases: 'english opening', eco: 'A15–A36', level: 'Fordjuping',
    start: [], key: 'c2c4',
    idea: 'Kvit pressar d5 frå sida og ventar med å velje kvar d- og e-bonden skal stå.',
    white: 'Utvikle springarane og vurder g3 og Bg2. Sjå på svaret i sentrum før du flyttar d-bonden.',
    black: 'Spegl med ...c5, ta plass med ...e5 eller hald fleire bondeval opne med ...Nf6.',
    lines: [
      line('symmetri', 'Symmetrisk · begge løparane ut', 'c2c4 c7c5 g2g3 g7g6 f1g2 f8g7 b1c3 b8c6'),
      line('symmetri', 'Symmetrisk · fire springarar', 'c2c4 c7c5 g1f3 g8f6 b1c3 b8c6 g2g3 e7e6'),
      line('omvend', 'Fire springarar · fleksibel d-bonde', 'c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 d2d3'),
      line('omvend', 'Fire springarar · støtt d4', 'c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 e2e3'),
      line('indisk', 'Anglo-indisk · to lange diagonalar', 'c2c4 g8f6 g1f3 g7g6 g2g3 b7b6 f1g2 c8b7'),
      line('indisk', 'Anglo-Grünfeld · tidleg ...d5', 'c2c4 g8f6 b1c3 d7d5 c4d5 f6d5 g1f3')
    ],
    moves: {
      c2c4: 'Bonden pressar d5 frå sida.',
      c7c5: 'Svart speglar oppsettet og pressar d4.',
      e7e5: 'Svart tek plass i midten. Bøndene står som i siciliansk med fargane bytte.',
      g8f6: 'Springaren pressar e4 og held bondevala opne.',
      g2g3: 'g3 ryddar g2 for løparen på den lange diagonalen.'
    }
  }, {
    id: 'kongeindisk', name: 'Kongeindisk forsvar', aliases: 'kings indian king’s indian defense', eco: 'E60–E93', level: 'Fordjuping',
    start: positions('d2d4 g8f6 c2c4'), key: 'g7g6',
    idea: 'Svart førebur løpar på g7 og trygg konge, medan kvit kan byggje eit stort bondesentrum.',
    white: 'Vel eit stort sentrum med e4 eller løparoppsett på g2. Planlegg svaret når svart bryt i sentrum.',
    black: 'Få løparen til g7 og gjer kongen trygg. ...d6 førebur brot med ...e5 eller ...c5.',
    lines: [
      line('stort', 'Sämisch · støtt e4 med f3', 'g7g6 b1c3 f8g7 e2e4 d7d6 f2f3 e8g8 g1e2'),
      line('stort', 'Fire bønder · raskt rom', 'g7g6 b1c3 f8g7 e2e4 d7d6 f2f4 e8g8 g1f3 c7c5 d4d5'),
      line('stort', 'Petrosian · steng sentrum', 'g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8 f1e2 e7e5 d4d5 b8d7'),
      line('utvikle', 'Semiklassisk · roleg e3', 'g7g6 b1c3 f8g7 g1f3 e8g8 e2e3 d7d6'),
      line('utvikle', 'Fianchetto · utvikle før g3', 'g7g6 b1c3 f8g7 g1f3 d7d6 g2g3 e8g8'),
      line('utvikle', 'Fianchetto · tidleg g3', 'g7g6 g2g3 f8g7 f1g2 e8g8 b1c3 d7d6')
    ],
    moves: {
      g7g6: 'g6 ryddar g7 for løparen og førebur rokade.',
      e2e4: 'Kvit får to bønder i sentrum og meir plass.',
      d7d6: 'd6 dekkjer e5 og held fleire seinare brot opne.',
      f2f3: 'f3 støttar e4 i Sämisch. Springaren på g1 får ei anna utviklingsrute.',
      f2f4: 'Kvit tek meir plass. Utvikling og kongetryggleik hastar.',
      g2g3: 'Løparen på g2 kan støtte sentrum utan eit tidleg e4.'
    }
  }
];

const workshopGroups = [
  ['Opne spel · 1.e4 e5', ['italiensk','spansk','skotsk','fire-springarar','petroff','wien','kongegambit']],
  ['Andre svar på 1.e4', ['siciliansk','fransk','caro-kann','skandinavisk','pirc','moderne','alekhine']],
  ['Dronningbondespel · 1.d4', ['dronninggambit','slavisk','london','katalansk','dronningindisk','kongeindisk','nimzo','grunfeld','benoni','nederlandsk','trompowsky']],
  ['Flankeopningar', ['engelsk','reti','bird']]
];

export const repertoire = [...foundation, ...openingAdditions].map(entry => {
  const lines = [...entry.lines, ...(openingExtensions[entry.id] || [])];
  const codes = [...entry.eco.matchAll(/[A-E][0-9]{2}/g)].map(match => match[0]);
  codes.push(...lines.flatMap(line => line.source ? [line.source[0]] : []));
  codes.sort();
  const first = codes[0], last = codes.at(-1);
  return {
    ...entry,
    eco: first === last ? first : first + '–' + last,
    category: workshopGroups.find(([, ids]) => ids.includes(entry.id))?.[0],
    lines
  };
});

export const openingGroupName = line => line.groupLabel || ({
  giuo: 'Giuoco Piano', to: 'To springarar', ungarsk: 'Ungarsk forsvar',
  avslege: 'Avslege · utvikling og avbyte', slavisk: 'Slavisk forsvar', teke: 'Akseptert',
  open: 'Open siciliansk', alapin: 'Alapin', lukka: 'Lukka spel', morphy: 'Lukka Morphy',
  berlin: 'Berlin', klassisk: 'Klassisk', fram: 'Framrykk', avbyte: 'Avbyte', hovud: 'Hovudline',
  springar: 'Springar til c3', tarrasch: 'Tarrasch', tre: 'Tre springarar', roleg: 'Roleg',
  symmetri: 'Symmetrisk', omvend: 'Omvend siciliansk', indisk: 'Anglo-indisk',
  stort: 'Stort sentrum', utvikle: 'Vidare utvikling'
})[line.group] || line.name;
