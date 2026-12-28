(function(L){
  'use strict';
  const {box,bold,el,button,range,card}=L;
  const orders=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];

  function build(index,api){
    const m=L.missions[index], {screen,question,note}=L.worldLessonTools(api);
    function cards(ids){
      return box('stars-cards',...ids.map(card));
    }
    function three(s,matching=false){
      const current=s.shuffled??[0,1,2];
      return [box('stars-group',bold(s.shuffled?'Stokka rekkje':'Startrekkja'),cards(current)),
        ...(matching&&s.shuffled?[note('Samanlikn','Finn den same rekkja blant vala.')]:[])];
    }
    function inserts(s,interactive=false){
      return box('stars-cards',...range(7).map(i=>{
        if(i%2)return card(Math.floor(i/2));
        if(!interactive)return el('span','stars-slot',s.slots?.includes(i/2)?'4':'·');
        const selected=s.slots??[];
        const b=button(selected.includes(i/2)?'4':'+',()=>api.update({
          slots:selected.includes(i/2)?selected.filter(x=>x!==i/2):[...selected,i/2]
        }),'compact','Plass '+(1+i/2));
        b.setAttribute('aria-pressed',selected.includes(i/2));
        return b;
      }));
    }
    function pairTable(s,interactive=false){
      const grid=box('stars-pairs');
      grid.append(bold('A / B'),...range(5).map(i=>bold(i+1)));
      for(let a=1;a<=5;a++){
        grid.append(bold(a));
        for(let b=1;b<=5;b++){
          const key=a*10+b;
          if(!interactive){
            grid.append(el('span',a<b?'bridge-hit':'',a<b?a+' · '+b:'–'));
            continue;
          }
          const selected=s.pairs??[];
          const control=button(a+' · '+b,()=>api.update({pairs:selected.includes(key)?
            selected.filter(x=>x!==key):[...selected,key]}),'compact','Par '+a+' og '+b);
          control.setAttribute('aria-pressed',selected.includes(key));
          grid.append(control);
        }
      }
      if(interactive)L.gridKeys(grid,5);
      return grid;
    }
    function numbers(s){
      const chosen=box('stars-numbers',...range(34).map(i=>{
        const tag=el('span',i<7?'wanted':'',i+1);
        tag.setAttribute('aria-label',String(i+1)+(i<7?', valt tal':''));
        return tag;
      }));
      return [note('Valet vårt','Tala 1–7. Rekkefølgja tel ikkje.'),chosen,
        ...(s.bins?[box('stars-group',bold('Treff i 1\u00a0000 forsøk'),...s.bins.map((count,i)=>
          (()=>{
            const bar=el('span','stars-bar');
            bar.style.setProperty('--bar',count/Math.max(...s.bins)*100+'%');
            bar.setAttribute('aria-hidden','true');
            return box('stars-bin',el('span','',i+(i===1?' rett':' rette')),bar,bold(count));
          })()))]:[])];
    }
    function positions(s){
      if(!s.shuffled)return [L.art('shuffle'),note('Start','Heile stokken i fast rekkjefølgje')];
      const grid=box('stars-numbers',...s.shuffled.map((cardId,i)=>{
        const same=cardId===i;
        const tag=el('span',same?'wanted':'',i+1);
        tag.setAttribute('aria-label','Plass '+(i+1)+(same?', same kort':', anna kort'));
        return tag;
      }));
      return [note('På same plass',s.shuffled.filter((id,i)=>id===i).length+' av 52. Ramme viser lik plass.'),grid];
    }
    const visual=s=>[
      ()=>three(s),()=>[inserts(s),note('Fire plassar','Før, etter eller mellom korta.')],
      ()=>[pairTable(s),note('Slik tel vi','Det minste talet står først.')],
      ()=>numbers(s),()=>positions(s)
    ][index-25]();

    function practice(s){
      if(index===25){
        return screen('rekkje','Prøv',s.shuffled?'Finn den stokka rekkja':'Stokk dei tre korta',
          'Les frå venstre mot høgre. Same kort på ulike plassar gir ei ny rekkje.',
          three(s,true),s.shuffled?box('forest-choices',...orders.map(order=>{
            const name=order.map(i=>['A','2','3'][i]).join(' – ');
            return button(name,()=>order.every((id,i)=>s.shuffled[i]===id)?api.advance():
              api.hint(s,(s.hintLevel??0)?'Samanlikn første og andre plass før du vel.':'Sjå på kortet lengst til venstre.'),'tool');
          })):api.action('Stokk korta',()=>api.update({shuffled:L.trial('shuffle',[3]).cards})));
      }
      if(index===26){
        return screen('plassar','Prøv','Finn plassane til kort 4',
          'Trykk på kvar plass der du kan setje inn kort 4 utan at A, 2 og 3 byter rekkjefølgje. Trykk igjen for å fjerne valet.',
          [inserts(s,true)],s.slots?.length===4?api.next('Neste steg'):
            button('Hint',()=>api.hint(s,(s.hintLevel??0)?'Sjå også etter ein plass før første og etter siste kort.':'Det er ein plass i kvart mellomrom.'),'quiet'));
      }
      if(index===27){
        const selected=s.pairs??[];
        return screen('par','Prøv','Finn para med to ulike tal',
          'Vel kvart par éin gong. Bruk den ruta der det minste talet står først.',
          [pairTable(s,true)],note('Valde par',selected.length+' · Du kan flytte deg med piltastane.'),
          selected.length===10&&selected.every(k=>Math.floor(k/10)<k%10)?api.next('Neste steg'):
            button('Hint',()=>api.hint(s,(s.hintLevel??0)?'Dei rette rutene ligg over diagonalen med like tal.':
              'Prøv 1 saman med 2, 3, 4 og 5. Gå så til rada for 2.'),'quiet'));
      }
      if(index===28)return screen('serie','Prøv','Trekk sju ulike tal',
        'Vi trekkjer sju ulike tal i kvart forsøk. Etter kvart forsøk er alle 34 tala med igjen.',
        numbers(s),api.action('Prøv 1\u00a0000 forsøk',()=>{
          const bins=Array(8).fill(0);
          for(let i=0;i<1000;i++)bins[L.trial('numbers',[34,7]).bin]++;
          api.update({bins});
        }),s.bins?api.next('Neste steg'):null);
      return screen('stokk','Prøv','Samanlikn plassane i stokken',
        'Kvar rute er ein plass i stokken. Etter stokkinga er ein plass markert når same kort ligg der som før.',
        positions(s),api.action('Stokk 52 kort',()=>api.update({shuffled:L.trial('shuffle',[52]).cards})),
        s.shuffled?api.next('Neste steg'):null);
    }

    const hints=[
      ['Tel dei ulike rekkjene.', 'Kvar av dei seks rekkjene har same sjanse. Startrekkja er éi av dei.'],
      ['Tenk på éi av dei seks rekkjene om gongen.', 'Fire plassar for det nye kortet i kvar av seks rekkjer gir 6 × 4.'],
      ['Tel dei valde rutene i kvar rad.', 'Første rad gir fire par, neste tre, så to og til slutt eitt.'],
      ['Kor mange forsøk køyrde du? Samanlikn det med talet på moglege utval.',
        'Vi vel éi fast gruppe. Trekkinga kan framleis gi nett den gruppa, sjølv om ho sjeldan gjer det.'],
      ['Samanlikn kvar plass for seg. Vil eitt kort på feil plass gi ei identisk rekkje?', 'Rekkja er identisk berre om ingen av dei 52 plassane har eit anna kort.']
    ][index-25];
    return [
      s=>question(s,'gjett','Gjett',m.guess,[
        'Tenk på kva kort som kan liggje først, og kva du då kan velje som neste kort.',
        'Hald A, 2 og 3 i same rekkjefølgje. Tenk deg at du får eit kort til.',
        'Vel to ulike tal frå 1 til 5. Tenk deg at du set ring rundt tala på eit ark.',
        'Vi vel sju tal på førehand. Alle sju må vere med i trekkinga.',
        'Vi stokkar alle korta. Samanlikn med rekkja vi starta med.'
      ][index-25],index===26?[cards([0,1,2])]:index===27?[note('To tal','1 og 3 eller 3 og 1')]:visual(s),m.choices),
      ...(index===28?[()=>screen('utval','Samanlikn','Frå to tal til sju',
        'Med to tal av fem kan vi telje alle para. Sjå kor mange fleire utval vi får når vi vel sju av 34.',
        [pairTable({}),note('2 av 5','4 + 3 + 2 + 1 = 10 par. Berre eitt av para gir to rette.'),
          note('7 av 34','5\u00a0379\u00a0616 ulike utval. Berre eitt gir alle rette.')],api.next('Neste steg'))]:[]),
      practice,
      s=>question(s,'grunn','Forstå',s.bins?.[7]>0?'Du fekk alle rette. Kva kan skje i ein ny serie?':m.question,
        index===28?'Skil mellom det som hende i serien, og det som er mogleg i modellen.':
          index===27?'Kvifor tel vi berre rutene over diagonalen?':
          index===29?'Tenk deg at to kort byter plass. Er rekkja framleis den same?':
            index===26?'Kvart av dei seks opphavlege oppsetta får like mange nye rekkjer.':
              'Alle dei seks rekkjene er like sannsynlege.',visual(s),
        s.bins?.[7]>0?['Det kan skje igjen','Det skjer alltid','Det kan aldri skje igjen']:m.answers,hints),
      s=>screen('forklaring','Forklaring',[
        'Tre val, to val, eitt val','Fire nye for kvar gammal rekkje','Ti ulike par',
        'Svært liten sjanse kan framleis gi treff','Alle plassane må stemme'
      ][index-25],m.why,[
        ...visual(s),...(index===28?[note('Teoretisk sjanse','1 av 5\u00a0379\u00a0616 ≈ 0,000019 %')]:[]),
        ...(index===29?[note('Kor mange rekkjer?','52 val først, så 51, så 50 og vidare. Vi skriv 52 × 51 × … × 1 som 52!'),
          note('Teoretisk sjanse','1 av 52! · om lag 1,24 × 10⁻⁶⁸')]:[])
      ])
    ];
  }

  L.registerWorldLessons([25,26,27,28,29],build);
})(Lab);
