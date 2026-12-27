/* Tala blir valde éin gong per øvingsrunde. Både figur og fasit brukar delen
   i oppgåva. Vi godtek likeverdige brøkar og både komma og punktum. */
(function(L){
  'use strict';
  function accepts(task,answer){
    const {kind,a,b}=task;
    if(kind==='build')return answer===a;
    if(kind==='pick')return answer===task.answer;
    if(kind==='match')return answer.length===task.matches.length&&task.matches.every(x=>answer.includes(x));
    const text=String(answer).trim();
    if(kind==='fraction'){
      const match=/^(\d{1,6})\s*\/\s*(\d{1,6})$/.exec(text);
      return !!match&&Number(match[2])>0&&Number(match[1])*b===Number(match[2])*a;
    }
    const raw=kind==='percent'?text.replace(/\s*%$/,''):text;
    const parts=/^(\d{0,3})(?:[,.](\d{1,8}))?$/.exec(raw);
    if(!parts||!raw)return false;
    const digits=parts[2]||'';
    return Number(parts[1]+digits)*b===a*(kind==='percent'?100:1)*10**digits.length;
  }

  function practiceSet(){
    const any=values=>values[L.randomInt(values.length)];
    const first=any([2,3,4,6,7,8]),quarter=any([1,3]),squares=any([15,35,45,65,85]);
    const fifth=any([1,2,3,4]),tenths=any([3,4,6,7,8]),blue=any([2,3,6,7]);
    const half=any([2,3,4]),sample=any([4,6,8]);
    const pct=(a,b)=>L.percent(a/b),dec=(a,b)=>L.fmt(a/b);
    const questions=[
      {
        tag:'Tel i skåla',kind:'fraction',a:first,b:10,scene:'bowl',
        help:'Alle kulene har like stor sjanse til å bli trekte. Tel dei raude og tel alle.',
        question:'Kva brøk viser sjansen for raud?',
        guide:'redFraction',hint:'Tel raude først. Tel så alle kulene.',
        why:'Det er '+first+' raude blant 10 kuler. Kvar kule står for éin tidel.'
      },{
        tag:'Bygg ei skål',kind:'build',a:quarter,b:4,scene:'build',
        help:'Trykk på ei kule for å byte farge. Du har fire kuler å fordele.',
        question:'Kan du lage '+pct(quarter,4)+' sjanse for raud?',
        guide:'buildQuarter',hint:'Hundre prosent skal delast likt på fire kuler.',
        why:'Kvar kule står for ein firedel. '+quarter+' av 4 er det same som '+(25*quarter)+' av 100.'
      },{
        tag:'Les rutene',kind:'decimal',a:squares,b:100,scene:'grid',
        help:'Alle dei hundre rutene er like store. Ei heil rad er ein tidel. Éi rute er ein hundredel.',
        question:'Kva desimaltal viser den raude delen?',
        guide:'readGrid',hint:'Tel heile raude rader først.',
        why:(squares===15?'Éi heil rad':Math.floor(squares/10)+' heile rader')+' og 5 ruter til gir '+squares+' hundredelar. Det skriv vi '+dec(squares,100)+'.'
      },{
        tag:'Frå brøk til prosent',kind:'percent',a:fifth,b:5,scene:'share',
        help:'Du skal trekkje éi kule frå ei skål. '+(fifth===1?'Éi av dei fem kulene er raud.':fifth+' av dei fem kulene er raude.'),
        question:'Kor mange prosent er sjansen for raud?',
        guide:'fifths',hint:'Kor mange ruter får kvar av dei fem kulene?',
        why:'Gong både '+fifth+' og 5 med 20. Då får du '+(20*fifth)+' av 100.'
      },{
        tag:'Samanlikn',kind:'pick',a:2,b:4,scene:'compare',
        help:'Skål A har to raude kuler. Skål B har fire. Du får trekkje éi kule og vil helst få raud.',
        question:'Kvar er sjansen for raud størst?',
        answer:'Skål A',options:['Skål A','Skål B','Like stor'],
        guide:'compare',hint:'Sjå etter skåla der halvparten er raude.',
        why:'I A er 2 av 4 raude, altså 50 %. I B er 4 av 10 raude, altså 40 %. A har størst sjanse sjølv om B har fleire raude.'
      },{
        tag:'Bygg frå eit desimaltal',kind:'build',a:tenths,b:10,scene:'build',
        help:'Kvar av dei ti kulene har like stor sjanse til å bli trekt. Byt farge på kulene til skåla passar.',
        question:'Korleis kan du få sjansen for raud til å bli '+dec(tenths,10)+'?',
        guide:'buildTenths',hint:'Kvar kule er ein tidel.',
        why:dec(tenths,10)+' tyder '+tenths+' tidelar. I ei skål med 10 kuler treng du då '+tenths+' raude.'
      },{
        tag:'Finn alle som passar',kind:'match',a:1,b:2,scene:'bowl',red:half,total:2*half,
        help:'Vel alle svara som passar til skåla.',
        question:'Kva uttrykk viser sjansen for raud?',
        options:['0,5','5 %','1/2','0,05','50 %','2/5'],matches:['0,5','1/2','50 %'],
        guide:'matchHalf',hint:'Lag par med éi raud og éi blå.',
        why:'Halvparten er raude. 0,05 er berre fem hundredelar, og 2/5 er 40 %.'
      },{
        tag:'Skift farge',kind:'percent',a:blue,b:10,scene:'bowl',red:10-blue,
        help:'No gjeld det dei blå kulene. Sjansen for raud er '+pct(10-blue,10)+'. Du får anten raud eller blå.',
        question:'Kor mange prosent er sjansen for blå?',
        guide:'blue',hint:'Dei prikkete kulene er blå.',
        why:'100 % − '+pct(10-blue,10)+' = '+pct(blue,10)+'. '+blue+' av dei 10 kulene er blå.'
      },{
        tag:'Finn feilen',kind:'pick',a:5,b:100,scene:'grid',
        help:'Iben ser fem raude ruter av hundre og skriv 0,5. Amir skriv 0,05.',
        question:'Kven har skrive den raude delen rett?',
        options:['Iben','Amir','Begge'],answer:'Amir',
        guide:'findMistake',hint:'Éi rute er ein hundredel.',
        why:'Fem hundredelar er 0,05. Fem tidelar er ti gonger så mykje, nemleg 0,5.'
      },{
        tag:'Frå prosent til brøk',kind:'fraction',a:3,b:4,scene:'grid',
        help:'75 % av rutene er raude. Du kan tenkje på heile rutenettet eller dele det i fire like store delar.',
        question:'Kva brøk kan du skrive i staden for 75 %?',
        guide:'percentFraction',hint:'Prosent tyder «av hundre».',
        why:'75/100 og 3/4 er like mykje. Del både 75 og 100 på 25, så får du 3/4.'
      },{
        tag:'Ei kule ut',kind:'decimal',a:2,b:4,scene:'out',
        help:'Før var 3 av 5 kuler raude. Du tok ut ei raud kule. Ho ligg på bordet under neste trekk.',
        question:'Kva er sjansen for raud no, som desimaltal?',
        guide:'removed',hint:'Kula på bordet er ute.',
        why:'Både talet på raude og talet på alle går ned med éin. 2 av 4 er ein halv, altså 0,5.'
      },{
        tag:'Les av eit forsøk',kind:'percent',a:sample,b:20,scene:'draws',
        help:'Vi trekte 20 gonger med tilbakelegging. Kvar rad viser ti trekk. No skal du bruke det som faktisk hende.',
        question:'Kor mange prosent av trekka gav raudt?',
        guide:'observed',hint:'Tel raude i begge radene.',
        why:sample+' av 20 trekk gav raudt. Gong begge tala med 5 for å få '+(5*sample)+' av 100. Dette er resultatet av serien.'
      },{
        tag:'Sikkert eller umogleg',kind:'build',a:0,b:5,scene:'build',
        help:'Du kan byte farge på kvar av dei fem kulene. Vi vil vere heilt sikre på å få blå.',
        question:'Korleis får du 100 % sjanse for blå?',
        guide:'certain',hint:'Kan du framleis trekkje ei raud kule?',
        why:'Alle fem er blå. Då er sjansen for blå 5/5 = 1 = 100 %, og sjansen for raud er 0 %.'
      },{
        tag:'Om lag',kind:'pick',a:2,b:9,scene:'bowl',
        help:'To av ni kuler er raude. 2 delt på 9 blir 0,222… Tala held fram. Vel den næraste heile prosenten.',
        question:'Om lag kor stor er sjansen for raud?',
        options:['2 %','22 %','29 %','90 %'],answer:'22 %',
        guide:'round',hint:'Éin tidel er ti prosent.',
        why:'0,222… svarar til 22,222… %. Vi rundar av til 22 %. Det er eit overslag, så vi skriv ≈.'
      },{
        tag:'Samanlikn tal',kind:'match',a:1,b:4,scene:'share',
        help:'Du får raud med sjansen 1/4. Du kan byte til ein annan pose. Vel alle posane som gir større sjanse.',
        question:'Kva sjansar er større enn ein firedel?',
        options:['20 %','0,3','2/10','1/2','25 %','0,05'],matches:['0,3','1/2'],
        guide:'greater',hint:'Del hundre i fire like store delar.',
        why:'0,3 er 30 %, og 1/2 er 50 %. Begge er større enn 25 %.'
      },{
        tag:'Tenk som ein forskar',kind:'pick',a:3,b:10,scene:'trial',
        help:'I skåla er 3 av 10 kuler raude. Du legg tilbake kula kvar gong. Du fekk raudt i fem av dei ti første trekka.',
        question:'Kva kan du seie om det neste trekket?',
        options:['Sjansen er 0,5','Sjansen er 30 %','No må eg få blå'],answer:'Sjansen er 30 %',
        guide:'next',hint:'Kula er lagd tilbake. Sjå på skåla.',
        why:'50 % av trekka gav raudt. Skåla har framleis tre raude av ti, så sjansen ved neste trekk er 30 %.'
      }
    ];
    return questions.map(q=>({
      ...q,options:q.options&&Vy.shuffle(q.options),
      balls:Vy.shuffle(L.forestView.total(q.red??q.a,q.total??q.b))
    }));
  }
  Object.assign(L,{forestPractice:{practiceSet,accepts}});
})(Lab);
