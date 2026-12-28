(function(L){
  'use strict';
  const {box,el,bold,button,range,card}=L;

  function build(index,api){
    const m=L.missions[index], {screen,question,note}=L.worldLessonTools(api);
    const V=L.forestView;
    const deck=removed=>box('bridge-deck',...range(4).map(suit=>
      box('bridge-suit',bold(['Hjarter','Spar','Ruter','Kløver'][suit]),
        box('bridge-cards',...range(13).map(i=>suit===0&&i===0&&removed?
          el('span','playing empty','Ute'):card(suit*13+i))))));
    const pools=(a,b)=>[V.contents('Før trekket',V.total(3,10),true),
      ...(a?[V.contents('Etter eitt raudt trekk',V.total(2,9),true)]:[]),
      ...(b?[V.contents('Etter to raude trekk',V.total(1,8),true)]:[])];
    const set=index===17?['Kron – kron','Kron – mynt','Mynt – kron','Mynt – mynt']:range(6).map(i=>String(i+1));
    const goal=index===17?[0,1,2]:[1,3,4,5];
    const labels=index===17?
      ['Første kast står til venstre. Andre kast står til høgre.','Kron må stå på minst éin plass. Sjå etter rekkja der begge kasta er mynt.']:
      ['«Eller» omfattar også tala som passar begge vilkåra.','Partala er 2, 4 og 6. Tala over tre er 4, 5 og 6. Tel kvar verdi éin gong.'];
    const tiles=(s,interactive=false,show=false)=>box('bridge-tiles',...set.map((label,i)=>{
      if(!interactive)return box('forest-line'+(show&&goal.includes(i)?' bridge-hit':''),bold(label),show?el('span','',goal.includes(i)?'Treff':'Ikkje treff'):null);
      const chosen=s.selected??[];
      const control=button(label,()=>api.update({selected:chosen.includes(i)?chosen.filter(x=>x!==i):[...chosen,i]}),'tool');
      control.setAttribute('aria-pressed',chosen.includes(i));
      return control;
    }));
    const hints=[
      ['Sjå på rada med hjarter. Kor mange plassar er det?', 'Det er fire rader med 13 kort. Hjarter er éi av radene.'],
      ['Tel dei hjartera som framleis er i stokken.', 'Eitt hjarter er ute. Trekk éin frå både 13 og 52.'],
      labels,labels,
      ['Følg begge dei raude greinene. Den første har 3 av 10 og den andre 2 av 9.',
        'Gong teljar med teljar og nemnar med nemnar. 6 av 90 kan forkortast med 6.']
    ][index-15];

    function firstView(s,show=false){
      if(index<=16)return [deck(s.removed),...(s.removed?[note('På bordet','Hjarter ess')]:[]),...(s.hits!=null?
        [note('I serien',s.hits+' hjarter av 52 trekk')]:[])];
      if(index<=18)return [tiles(s,false,show)];
      return pools(s.branch>=1,s.branch>=2);
    }
    function practice(s){
      if(index<=16){
        if(index===16)return screen('ta-ut','Prøv','Ta ut eitt hjarter',
          'Vi undersøkjer kva som blir att dersom det første kortet var hjarter. Vel hjarter ess og la det liggje på bordet.',
          firstView(s),s.removed?api.next('Neste steg'):api.action('Ta ut hjarter ess',()=>api.update({removed:true})));
        return screen('trekk','Prøv','Sjå hjarter i ein serie',
          'Start med full kortstokk kvar gong. Etter trekket legg vi kortet tilbake og stokkar stokken.',
          firstView(s),api.action('Trekk 52 gonger',()=>{
            const hits=range(52).filter(()=>L.trial('cards',[1,1]).hit).length;
            api.update({hits});
          }),s.hits!=null?api.next('Neste steg'):null);
      }
      if(index<=18){
        const chosen=s.selected??[];
        const ready=chosen.length===goal.length&&chosen.every(i=>goal.includes(i));
        return screen('merk','Prøv',index===17?'Finn minst éin kron':'Finn tala som passar',
          index===17?'Merk alle par med minst éin kron.':'Merk kvart tal som er eit partal, større enn tre, eller begge delar.',
          [tiles(s,true)],note('Valde',String(chosen.length)),ready?api.next('Neste steg'):
            button('Hint',()=>api.hint(s,labels[Math.min(s.hintLevel??0,1)]),'quiet'));
      }
      const n=s.branch??0;
      return screen('greiner','Prøv', 'Følg vegen til to raude',
        n===0?'Vel farge på første trekk.':n===1?'Den første raude kula ligg på bordet. Vel farge på neste trekk.':
          'Du valde raud på begge trekka. Kvar brøk gjeld den skåla du trekkjer frå.',
        [...pools(n>=1,n>=2),...(n?[note('Første raude','3 av 10')]:[]),...(n===2?[note('Neste raude','2 av 9')]:[])],
        n===2?api.next('Neste steg'):box('forest-choices',
          api.action('Raud · '+(n?'2 av 9':'3 av 10'),()=>api.update({branch:n+1})),
          button('Blå · '+(n?'7 av 9':'7 av 10'),()=>api.tip('Denne greina gir blå. Oppdraget spør etter to raude.'),'tool')));
    }
    return [
      s=>question(s,'gjett','Gjett',m.guess,[
        'På hjulet talde vi delar. No tel vi kort i ein stokk utan jokrar.',
        'Sist la vi kortet tilbake. No blir det liggjande på bordet.',
        'To kort gav to trekk. No kastar vi ein mynt to gonger. Det andre kastet er uavhengig av det første.',
        'Fleire myntpar gav treff. No kan eitt terningkast passe til to reglar samtidig.',
        'Som med korta legg vi ikkje tilbake det vi trekkjer. Kva endrar seg i skåla?'
      ][index-15],firstView(s),m.choices),
      practice,
      s=>question(s,'grunn','Forstå',m.question,index===19?'Bruk sjansen for første raude og sjansen for neste raude frå den endra skåla.':
        'Bruk det du såg i førre steg til å grunngi svaret.',firstView(s,true),m.answers,hints),
      s=>screen('forklaring','Forklaring',[
        'Éin kortsort av fire','Kortet på bordet er ute','Berre éi rekkje manglar kron',
        'Tel kvart tal éin gong','To raude på rad'
      ][index-15],m.why,firstView(s,true))
    ];
  }
  L.registerWorldLessons([15,16,17,18,19],build);
})(Lab);
