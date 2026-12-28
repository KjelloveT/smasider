(function(L){
  'use strict';
  const {box,el,bold,p,row,range,fmt,randomInt,percent}=L;
  const P=L.paths;
  const {tiles,chip,faces,bars,matrix,question:q}=P;
  function tree(replace,s,{counter}){
    const a=s.a??0,b=s.b??0,d=replace?5:4,paths=P.draws(2,5,replace,2);
    const valid=a===(replace?2:1)&&b===2;
    const branch=(name,x)=>box('path-picture',bold(name),
      tiles([chip('R '+x+'/'+d,x>0),chip('B '+(d-x)+'/'+d,false)],2));
    const view=box('path-picture',L.forestView.contents('Start',L.forestView.total(2,5)),
      box('path-tree',branch('R 2/5',a),branch('B 3/5',b)),
      valid?tiles(paths.map(x=>chip(x.labels+' · '+x.a+'/'+x.b,x.labels[0]!==x.labels[1])),2):null);
    return q(replace?'Legg tilbake før neste trekk':'Fyll ut greinene',view,
      'Kva er sjansen for akkurat éi raud på to trekk?',replace?[12,25]:[12,20],
      'RB og BR kan ikkje skje samtidig. Vi gongar langs kvar veg og legg saman dei to vegane. Kvar forgreining har sum 1.',
      'Følg dei to vegane der R står éin gong.','RB gir 2/5 × 3/'+d+'. BR gir 3/5 × 2/'+d+'.',
      {guess:'Er den neste sjansen lik på begge greinene?',experiment:(replace?'Legg tilbake kula.':'La den første kula liggje ute.')+' R er raud og B er blå. Still inn kor mange raude som er att etter R og etter B.',
        actions:[counter('etter R','a',a,0,d),counter('etter B','b',b,0,d),
          bold(valid?'Begge greinene stemmer.':replace?'Skåla er den same etter kvart trekk.':'Etter R er éi raud ute. Etter B er alle raude att.')],
        ready:valid,guide:'6/'+(5*d)+' + 6/'+(5*d)});
  }
  function overlap(two,s,{pick}){
    const labels=two?['KK','KM','MK','MM']:['1','2','3','4','5','6'];
    const goal=two?['KK','KM','MK']:['2','4','5','6'];
    const selected=s.picks??[],valid=selected.length===goal.length&&goal.every(x=>selected.includes(x));
    const view=box('path-picture',two?L.art('coin'):faces(),s.stage===1?
      tiles(labels.map(x=>pick(x,x)),two?2:3):tiles(labels.map(x=>chip(x,goal.includes(x))),two?2:3),
      s.stage>=2?bars('Tel gruppene kvar for seg',two?[2,2,1]:[3,3,2],two?['K først','K sist','Begge']:['Partal','Over 3','Begge']):null);
    return q(two?'Minst éin kron':'Ei rute i begge gruppene',view,two?'Kva er sjansen for minst éin kron på to rettferdige kast?':'Kva er sjansen for partal eller over tre på ein vanleg terning?',
      [goal.length,labels.length],two?'Berre MM ligg utanfor. 1 − 1/4 = 3/4. KK skal teljast éin gong.':'Fire og seks høyrer til begge. Tre pluss tre minus to gir fire ulike treff.',
      two?'Finn det eine paret som manglar K.':'Kva tal er både partal og over tre?',
      two?'Trekk sjansen for MM frå 1.':'Trekk frå tala i begge grupper éin gong.',
      {guess:'Kan vi leggje saman dei to gruppene utan å telje noko dobbelt?',
        experiment:two?'K er kron og M er mynt. Merk alle para med minst éin kron.':'Merk alle partal og alle tal over tre. Kvar rute skal berre teljast éin gong.',
        actions:[bold(valid?'Du har alle treffa.':two?'Prøv også to kron.':'Sjekk 4 og 6. Begge passar to gonger.')],
        ready:valid,guide:two?'2 + 2 − 1 = 3':'3 + 3 − 2 = 4'});
  }
  function host(random,s,{action}){
    const cases=P.hosts(random),n=s.opened??0;
    const counts=label=>cases.filter(c=>c.result===label).length;
    const view=box('path-picture',L.art('monty'),bold('Du vel dør 1. To lodd per premieplass.'),
      tiles([bold('Premie'),bold('Opna'),bold('Resultat'),...cases.flatMap((c,i)=>[
        el('span','',c.prize),el('span','',i<n?c.open:'?'),chip(i<n?c.result:'?',i<n&&c.result==='Avbroten')])],3));
    if(n===6)view.append(bars('Alle seks lodd',['Byte','Bli','Avbroten'].map(counts),['Byte','Bli','Avbroten'],6));
    return q(random?'Verten vel i blinde':'Verten veit kvar premien er',view,
      'Når verten har opna ei tom dør, kva er sjansen for å vinne ved byte?',random?[2,4]:[4,6],
      random?'I to av seks tilfelle kjem premien til syne. Dei rundane stoppar. Byte vinn 2 av alle 6, men 2 av dei 4 som held fram.':
        'Verten viser alltid ei tom dør. Byte vinn 4 av 6, altså 2 av 3.',
      'Sjå bort frå rundar som stansar.','Tel Byte og del på talet på Byte og Bli til saman.',
      {guess:'Løner det seg å byte når du ser ei tom dør?',
        experiment:random?'Verten trekkjer lodd mellom dør 2 og 3. Ser vi premien, stansar runden. Opne radene.':
          'Verten opnar ei anna tom dør. Når begge er tomme, trekkjer han lodd. Sjå dei seks like sannsynlege tilfella.',
        actions:n<6?[action('Vis to lodd',()=>({opened:n+2}))]:[],ready:n===6,
        guide:random?'2 / (2 + 2)':'4 / (4 + 2)'});
  }
  function alarm(change,s,{options,action}){
    const rate=s.rate??1,{bad,good,yes,no}=P.alarms(rate);
    const ready=change?rate!==1:s.tested;
    const view=box('path-picture',bold('Modell · 10 000 delar. Kvar rute står for 100.'),
      tiles(range(100).map(i=>el('i',i<rate?'fault':'sound')),10),
      bold(rate+' % har feil · '+fmt(bad)+' med feil og '+fmt(good)+' utan feil'));
    if(ready)view.append(bars('Venta alarmar',[yes,no],['Med feil','Utan feil']),bold(fmt(yes+no)+' alarmar i alt'));
    const pct=+(100*yes/(yes+no)).toFixed(1);
    return q(change?'Endre delen med feil':'Kontroll på fabrikken',view,
      'Kor mange prosent av alarmane gjeld delar med feil? Rund av til éin desimal.',pct,
      fmt(yes)+' av '+fmt(yes+no)+' alarmar er ekte. Når feildelen aukar, blir fleire av alarmane ekte sjølv med same maskin.',
      'Av dei feilfrie gir 5 % falsk alarm. Samanlikn dei med dei ekte alarmane.','Del talet på ekte alarmar på alle alarmane og gong med 100.',
      {guess:'Har over halvparten av delane som gir alarm, feil?',
        experiment:'Maskina varslar om 90 % av dei defekte og slepper gjennom 95 % av dei feilfrie. '+(change?'Vel ein større feildel.':'Finn dei venta varsla.'),
        actions:change?[options([1,5,10,20],'rate',['1 %','5 %','10 %','20 %'])]:
          [action('Vis alarmane',()=>({tested:true}))],ready,unit:'%',guide:fmt(yes)+' / ('+fmt(yes)+' + '+fmt(no)+') × 100'});
  }
  function birthday(fixed,s,{options,action}){
    const n=s.n??5,days=s.days??[];
    const hit=(list,i)=>fixed?i!==0&&list[i]===list[0]||i===0&&list.slice(1).includes(list[0]):
      list.some((x,j)=>i!==j&&x===list[i]);
    function batch(){
      const groups=range(100).map(()=>range(n).map(()=>1+randomInt(365)));
      const hits=groups.filter(g=>g.some((_,i)=>hit(g,i))).length;
      return {days:groups[0],hits,seen:[...new Set([...(s.seen??[]),n])]};
    }
    const view=box('path-picture',bold('Dagnummer · 365 like sannsynlege dagar'),
      days.length?tiles(days.map((x,i)=>chip((hit(days,i)?'✓ ':'')+x,hit(days,i))),5):L.art('numbers'),
      days.length?bars('100 grupper med '+n,[s.hits,100-s.hits],['Samsvar','Ingen'],100):null);
    const chance=P.birthday(n,fixed);
    if(s.stage>=2)view.append(bold('Modell · ingen samsvar ≈ '+fmt(100*(1-chance),1)+' %'),
      p(fixed?'(364/365) opphøgd i '+(n-1):'364/365 × 363/365 × … × '+(366-n)+'/365'));
    const ready=[5,23,40].every(x=>s.seen?.includes(x))&&days.length>0;
    return q(fixed?'Same dag som den første':'Minst eitt par',view,
      'Modellen gjeld '+n+' personar. Kva er sjansen i prosent for minst eitt samsvar? Rund til éin desimal.',+(chance*100).toFixed(1),
      'Trekk sjansen for ingen samsvar frå 1. '+(fixed?'Kvar ny person må berre unngå éin bestemt dag.':'For kvar ny person må vi unngå alle dagane som alt er brukte.')+
      ' Med 23 er sjansen om lag 50,7 % for eit par og 5,9 % for treff med den første.',
      'Bruk modellen, ikkje dei hundre gruppene.','Samsvar og ingen samsvar utgjer 100 % til saman.',
      {guess:'Er sjansen over ein halv med 23 personar?',experiment:(fixed?'Tel berre par med første person. ':'Alle par tel. ')+
        'Prøv 5, 23 og 40 personar. ✓ viser treff i den første gruppa.',
        actions:[options([5,23,40],'n',['5','23','40'],{days:[],hits:null}),action('Lag 100 grupper',batch),
          bold('Prøvd · '+(s.seen?.join(', ')||'ingen'))],ready,unit:'%',guide:'100 − '+fmt(100*(1-chance),1)});
  }
  function rare(big,s,{options,action}){
    const denoms=[L.choose(5,2),L.choose(34,7),L.factorial(52)];
    const i=s.model??(big?1:0),den=denoms[i],times=s.times??1,count=den*BigInt(times);
    const chance=P.wait(den,count),label=['2 av 5','7 av 34','52 kort'][i];
    const view=box('path-picture',L.art(i===2?'shuffle':'numbers'),bold(label+' · eitt fullt treff per '+(i===2?'52!':fmt(Number(den)))+' forsøk i snitt'),
      p(i===2?'Alle 52 plassane må stemme. Det er 52 val først, så 51 og vidare ned til 1.':i===1?'Vi skal treffe sju bestemte tal. Alle rekkjefølgjer av dei sju tel som same utval.':'Fem val først og fire etterpå gir 20 par. Kvart par står to gonger, så vi har ti utval.'),
      bold('Logaritmisk skala · kvart hakk er ti gonger så mange'),
      ...denoms.map((d,j)=>{
        const fill=el('i');fill.style.width=Math.log10(Number(d))/70*100+'%';
        return box('path-scale',bold(['10','5 379 616','52! ≈ 8,066 × 10⁶⁷'][j]),box('path-track',fill));
      }),L.fold('Eksakt tal på moglege utfall',p(String(den))));
    if(s.batch)view.append(tiles(s.batch.map(x=>chip(x?'Treff':'Bom',x)),5),
      bold('Observert · '+s.batch.filter(Boolean).length+' av 10'));
    if(big||s.stage>=2)view.append(bold('Modell · venta treff N × p = '+times),p('Minst eitt treff · 1 − (1 − p)ᴺ ≈ '+fmt(chance*100,1)+' %'));
    return q(big?'Frå sju tal til ein heil stokk':'Ventetid er ingen lovnad',view,
      big?'Kor mange prosent er sjansen for null treff? Rund til éin desimal.':'Er minst eitt treff sikkert når vi ventar eitt i snitt?',big?+((1-chance)*100).toFixed(1):'Nei',
      'Kvart forsøk startar på nytt. Sjansen for berre bom er (1 − p)ᴺ. Trekk han frå 1 for å finne sjansen for minst eitt treff. Null treff tyder ikkje null sjanse.',
      'Finn prosentdelen i modellen.','Samanlikn med 100 %. Det som manglar, er sjansen for berre bom.',
      {guess:'Må du få treff om du ventar like lenge som gjennomsnittet?',experiment:big?
        'Samanlikn 7 av 34 og 52 kort. Vel til slutt 52 kort og to ventetider. Vi reknar ut sjansen utan å simulere enorme seriar.':
        'Vi vel 1 og 2 av fem tal. Trekk to ulike tal ti gonger med ny start kvar gong.',
        actions:big?[options([1,2],'model',['7 av 34','52 kort']),options([1,2],'times',['Éi ventetid','To ventetider']),
          bold('N = '+times+' × '+(i===2?'52!':'5 379 616')+' · p = 1/'+(i===2?'52!':'5 379 616'))]:
          [action('Trekk ti gonger',()=>({batch:range(10).map(()=>L.trial('numbers',[5,2]).hit)}))],
        ready:big?s.model===2&&s.times===2:!!s.batch,choices:big?null:['Ja','Nei'],unit:big?'%':'',guide:'Berre bom ≈ '+fmt((1-chance)*100,1)+' %'});
  }
  Object.assign(P,{grein:tree,overlapp:overlap,vert:host,alarm,dag:birthday,sjeldan:rare});
})(Lab);
