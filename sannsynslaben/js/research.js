(function(L){
  'use strict';
  const {el,box,row,panel,bold,p,h,button,art,fold,fmt,percent,range}=L;
  const R=L.research,P=L.paths,V=L.forestView;
  const stages=['Vel spørsmål','Bygg planen','Hypotese','Prøv planen','Les data','Tolk resultata','Forskarnotat'];
  const action=(label,fn)=>button(label,fn,'primary');
  const group=(...children)=>box('study-group',...children);
  const caption=(v,i)=>['A','B'][i]+' · '+R.topics[v.id].setting(i?v.b:v.a);
  const observed=({hits,n})=>fmt(hits)+' av '+fmt(n)+' · '+percent(hits/n);
  const comparison=(sign,subject)=>subject+[' er mindre i B enn i A.',' er lik i A og B.',' er større i B enn i A.'][sign+1];
  function picture(id,v,last=null,explain=false){
    const [a,b,,replace]=v;
    if(id==='bowl'){
      const balls=V.total(a,10);
      if(explain){
        const first=V.contents('Første trekk',balls,true);
        const next=V.contents('Etter raud',replace?balls:balls.slice(1),true);
        return group(first,next,bold(a+'/10 × '+(replace?a:a-1)+'/'+(replace?10:9)));
      }
      if(last){
        const [x,y]=last.cards;
        return group(V.contents('Før første trekk',balls),
          V.contents('Før andre trekk',replace?balls:balls.filter((_,i)=>i!==x)),
          row(art(x<a?'red':'blue'),bold(x<a?'Raud':'Blå'),bold('→'),art(y<a?'red':'blue'),bold(y<a?'Raud':'Blå')));
      }
      return group(V.bowl({balls,out:null}),bold(V.redCount(a)+' og '+b+' blå'),
        V.contents('Etter éi raud',replace?balls:balls.slice(1)));
    }
    if(id==='dice'){
      if(explain){
        const table=P.matrix(6,a,(i,j)=>P.chip(i+j,i+j===b));
        table.firstChild.textContent='+';
        return group(table,
          p('Éi rute per talpar. Ramma viser summen '+b+'.'));
      }
      if(last){
        const dice=L.scene({id,v,data:{last}});
        dice.querySelectorAll('.lab-solid + strong').forEach((label,i)=>{
          label.textContent=(i?'Andre':'Første')+' · '+last.cards[i];
        });
        return group(dice,L.solids.result(bold(last.cards.join(' + ')+' = '+last.bin)));
      }
      return group(a===8?L.scene({id,v,data:{}}):art('dice'),P.tiles(range(a).map(i=>i+1),a),p('Sidene på den andre terningen'));
    }
    if(id==='walk'){
      const turns=last?.turns??[];
      return group(explain?L.walkTree(a,b,[]):L.walkDiagram(v,turns),last?bold(turns.map(x=>x?'H':'V').join(' ')+' · plass '+(2*last.bin-a)):
        p(explain?'Kvart tal tel vegar til punktet. Ringen viser null.':'Start øvst. Eitt steg til venstre eller høgre per rad.'));
    }
    if(last)return L.scene({id,v,data:{last},animate:false});
    return P.wheel(v);
  }
  function evidence(s){
    const {id,v,data,model}=s;
    const graph=L.graph({...s,show:true});
    const actual=P.describe(data.hits,data.n);
    const theory=P.describe(...model.raw.split('/').map(Number));
    return group(box('study-readings',bold('Observert'),p(actual),bold('Teori'),p(theory)),
      graph,fold('Kor kjem teorien frå?',picture(id,v,null,true),p({
        bowl:'Begge trekka må bli raude. Vi gongar sjansen på første trekk med sjansen på neste etter ein raud.',
        wheel:'Kvar tidel tek 36°. Raudt dekkjer '+(v[0]*36)+'° av 360°.',
        dice:'Alle '+(6*v[0])+' para er like sannsynlege. Tel rutene som gir rett sum.',
        walk:'Legg saman vegane inn frå kvar side. Av '+fmt(2**v[0])+' like sannsynlege vegar endar '+L.choose(v[0],v[1])+' på null.'
      }[id])));
  }
  function open(host,hash){
    let v=R.decode(hash),stage=v?1:0,trial,level=0,previous,reference;
    let hypothesis='',reason='',interpretation='';
    let invalid=!v&&hash!=='forskar';
    const topic=()=>R.topics[v.id];
    const settings=i=>topic().values(i?v.b:v.a,v.common);
    const pair=fn=>box('study-pair',...[0,1].map(i=>box('study-card',h(caption(v,i)),fn(i))));
    const summary=()=>group(bold(topic().goal(v.common)),p('Vi endrar '+topic().variable+'. '+fmt(v.n)+' rundar i kvar serie.'));
    function go(next){
      level=0;stage=next;render();
    }
    function reset(){
      invalid=false;hypothesis=reason=interpretation='';trial=previous=reference=v=null;
      history.replaceState(null,'','#forskar');
      go(0);
    }
    function field(label,placeholder,value,onchange){
      const area=el('textarea','vp-input');
      area.rows=3;area.maxLength=500;area.placeholder=placeholder;
      area.autocomplete='off';area.spellcheck=false;
      area.value=value;
      area.oninput=()=>onchange(area.value);
      const wrap=el('label','study-field');
      wrap.append(bold(label),area);
      return wrap;
    }
    function help(lines){
      const wrap=group();
      const next=button('Hint',()=>{
        if(level===3){
          level=0;wrap.replaceChildren(next);next.textContent='Hint';next.focus();return;
        }
        wrap.insertBefore(p(lines[level++]),next);
        next.textContent=level===3?'Lukk hint':'Neste hint';
      },'quiet');
      wrap.setAttribute('aria-live','polite');
      wrap.append(...lines.slice(0,level).map(p),next);
      next.textContent=level===3?'Lukk hint':level?'Neste hint':'Hint';
      return wrap;
    }
    function choose(){
      const items=Object.entries(R.topics).map(([id,t])=>{
        const b=button('',()=>{v=R.plan(id);go(1);},'tool');
        b.append(id==='walk'?L.walkIcon():art(id),group(bold(t.title),el('span','',t.question)));
        return b;
      });
      return group(invalid?p('Lenkja hadde eit ugyldig oppsett. Vel eit nytt spørsmål.'):null,
        p('Vel eitt spørsmål. Lag så ein plan, prøv han og bruk tala til å forklare kva du fann.'),
        box('study-options',...items));
    }
    function select(label,items,value,change,format=String){
      const input=el('select','vp-input');
      input.setAttribute('aria-label',label);
      for(const x of items){
        const opt=el('option','',format(x));opt.value=x;input.append(opt);
      }
      input.value=value;
      input.onchange=()=>{change(+input.value);render(label);};
      const wrap=el('label','study-field');wrap.append(bold(label),input);
      return wrap;
    }
    function plan(){
      const t=topic();
      const edit=(i,x)=>{
        const key=i?'b':'a',other=i?'a':'b';
        if(x===v[other])v[other]=v[key];
        v[key]=x;
      };
      return group(h(t.question),summary(),
        pair(i=>group(picture(v.id,settings(i)),select('Oppsett '+(i?'B':'A'),t.choices,i?v.b:v.a,x=>edit(i,x),t.setting))),
        p('Vel du same innstilling som i den andre serien, byter A og B plass.'),
        row(t.label?select(t.label+' i begge',t.common,v.common,x=>v.common=x):null,
          select('Rundar i kvar serie',R.sizes,v.n,x=>v.n=x,x=>fmt(x))),
        help(['Samanlikn A og B. Kva er likt?', 'Berre éin skilnad skal kunne forklare at sjansen endrar seg.',
          'Her er skilnaden «'+t.setting(v.a)+'» mot «'+t.setting(v.b)+'». Treffer du på same måte i begge?']),
        row(button('Vel anna spørsmål',reset,'quiet'),action('Lag hypotese',()=>go(2))));
    }
    function predict(){
      const start=action('Start forsøket',()=>{trial=R.study(v);go(3);});
      start.disabled=!hypothesis.trim();
      return group(h(topic().question),summary(),pair(i=>picture(v.id,settings(i))),
        field('Kva trur du, og kvifor?','Eg trur at … fordi …',hypothesis,x=>{hypothesis=x;start.disabled=!x.trim();}),
        p('Ei hypotese kan vere usikker. Ho blir ikkje retta. Skriv berre om forsøket, utan namn eller personopplysningar.'),
        help(['Tenk på ein ny runde. Kvar trur du det er lettast å få treff?',{
          bowl:'Etter ei raud kule, kor mange raude er med i neste trekk?',
          dice:'Kan same sum lagast på fleire måtar? Kor mange moglege par er det?',
          wheel:'Sjå på kor stor del av sirkelen raudt dekkjer.',
          walk:'Kor mange steg må gå kvar veg for å ende på null?'
        }[v.id],'Prøv «Eg trur sjansen i B er større, mindre eller lik sjansen i A fordi …»']),
        row(button('Endre planen',()=>go(1),'quiet'),start));
    }
    function extra(){
      return fold('Samanlikn to seriar med same reglar',
        p('Denne ekstra serien brukar same oppsett som A. Han er ikkje med i samanlikninga av A og B.'),
        P.bars('Treff av '+fmt(v.n),[trial.pair[0].data.hits,reference.hits],['A','A på nytt'],v.n),
        p('Same sjanse kan gi ulike treffdelar.'));
    }
    function run(){
      const s=trial.current()??trial.pair[1],i=trial.pair.indexOf(s);
      const {data}=s,done=data.n===v.n;
      const execute=rest=>{
        trial.run(rest);
        if(s.data.n===v.n)level=0;
        render('run');
        if(!rest&&s.id==='dice')L.solids.animate(host);
      };
      const status=group(bold(fmt(data.n)+' av '+fmt(v.n)+' rundar'),
        data.n?bold('Treff · '+observed(data)):p('Ingen rundar enno.'));
      status.setAttribute('role','status');
      const play=done?action('Samanlikn data',()=>go(4)):
        action(data.n?'Éin runde til':'Prøv '+(i?'B':'A')+' éin gong',()=>execute(false));
      play.dataset.perform='yes';
      return group(h(caption(v,i)),bold(topic().goal(v.common)),
        box('study-pair',box('study-card',data.n?bold('Siste runde · '+(data.last.hit?'treff':'bom')):null,
          picture(s.id,s.v,data.last)),
          group(i?bold('A ferdig · '+observed(trial.pair[0].data)):null,status,
            data.n>1?group(p('Siste '+data.recent.length+' rundar · hake tyder treff'),
              P.tiles(data.recent.map(x=>P.chip(x?'✓':'–',x)),Math.min(5,data.recent.length))):null,
            play,data.n&&data.n<v.n-1?button('Køyr resten av '+(i?'B':'A'),()=>execute(true),'tool'):null)),
        reference?extra():i&&!data.n?button('Prøv A på nytt før B',()=>{
          reference=trial.repeatA();render('run');
          const details=host.querySelector('details');details.open=true;
          details.firstChild.focus();
        },'quiet'):null,
        help(['Sjå etter kva som tel som treff.', 'Éin runde viser eitt utfall. Køyr fleire for å sjå kor ofte du får treff.',
          'Treffdelen er talet på treff delt på talet på gjennomførte rundar. Han kan variere frå serie til serie.']),
        fold('Hypotesen min',p(hypothesis)));
    }
    function overview(){
      const table=el('table','study-overview');
      const line=(title,values)=>{
        const r=el('tr'),label=el('th','',title);
        label.scope='row';
        r.append(label,...values.map(t=>el('td','',t)));
        table.append(r);
      };
      const head=el('tr');
      for(const title of ['Serie','A','B']){
        const label=el('th','',title);label.scope='col';head.append(label);
      }
      table.append(head);
      line('Treff',trial.pair.map(s=>fmt(s.data.hits)+'/'+fmt(s.data.n)));
      line('Observert',trial.pair.map(s=>percent(s.data.hits/s.data.n)));
      line('Teori',trial.pair.map(s=>percent(s.model.p)));
      return table;
    }
    function results(){
      const {observed:obs,model}=trial.compare();
      const [a,b]=trial.pair;
      const delta=(b.data.hits-a.data.hits)*100/v.n;
      return group(summary(),overview(),pair(i=>evidence(trial.pair[i])),
        box('study-note',bold(comparison(obs,'Treffdelen')),p(comparison(model,'Den teoretiske sjansen')),
          p('Skilnaden mellom treffdelane er '+fmt(Math.abs(delta))+' prosentpoeng. Ein ny serie kan gi ein annan skilnad.')),
        reference?extra():null,
        previous?fold('Førre forsøk med same plan',...previous.map((d,i)=>p(caption(v,i)+' · '+observed(d)))):null,
        help(['Les av talet på treff i A og B. Nemnaren er lik i begge.',
          'Heil linje er treffdelen undervegs. Stipla linje er sjansen i modellen. Samanlikn dei mot høgre.',
          'I B fekk du '+fmt(b.data.hits)+' treff. Ut frå modellen ventar vi i snitt om lag '+fmt(v.n*b.model.p,2)+' på '+fmt(v.n)+' rundar. Snittet er ingen garanti.']),
        row(button('Gjenta begge seriane',async()=>{
          if((reason||interpretation)&&!await Vy.confirmAction('Ei ny måling fjernar utkastet til konklusjon. Vil du halde fram?','Gjenta begge seriane','Gjenta'))return;
          reference=null;
          previous=trial.pair.map(({data:{hits,n}})=>({hits,n}));
          trial=R.study(v);reason=interpretation='';go(3);
        },'quiet'),action('Tolk resultata',()=>go(5))));
    }
    function conclusion(){
      const finish=action('Vis forskarnotatet',()=>go(6));
      function check(){finish.disabled=!reason.trim()||!interpretation.trim();}
      check();
      return group(h(topic().question),box('study-note',bold('Hypotesen min'),p(hypothesis)),
        pair(i=>{
          const s=trial.pair[i];
          return P.bars('Prosent',[100*s.data.hits/v.n,100*s.model.p],['Observert','Teori'],100);
        }),
        field('Kva viser tala? Bruk både A og B.','Eg fekk … i A og … i B.',reason,x=>{reason=x;check();}),
        field('Kva meiner du om hypotesen no? Grunngi med modellen.','Eg vil halde på eller endre hypotesen fordi …',interpretation,x=>{interpretation=x;check();}),
        help(['Bruk observasjonane til å fortelje kva som hende, og teorien til å forklare kvifor.',
          'Kva gjorde endringa med sjansen for treff? Sjå på dei to søylene merkte «Teori».',
          'Kan tilfeldige utslag forklare eit avvik? Fortel kva du ville undersøkt med fleire rundar.']),
        row(button('Sjå data igjen',()=>go(4),'quiet'),finish));
    }
    function notebook(){
      return group(h(topic().question),summary(),bold('Hypotesen min'),p(hypothesis),
        pair(i=>{
          const s=trial.pair[i];
          return group(p('Observert · '+observed(s.data)),p('Teori · '+L.fraction(s.model)+' · '+percent(s.model.p)));
        }),
        group(bold('Eg observerte'),p(reason),bold('Konklusjonen min'),p(interpretation)),
        box('study-note',bold('Sjekk sjølv'),p('Har du brukt tal frå begge seriane? Har du skilt mellom det du såg og det som kan skje neste gong?')),
        row(button('Endre konklusjonen',()=>go(5),'quiet'),button('Ny undersøking',async()=>{
          if(await Vy.confirmAction('Vil du fjerne notatet og starte på nytt?','Ny undersøking','Start på nytt'))reset();
        },'primary')));
    }
    function render(focus){
      const title=h('Forskarverkstad');title.tabIndex=-1;
      const share=v?button('Del tom plan',()=>L.copyRoute(R.encode(v)),'compact'):null;
      const card=panel(row(title,share),bold((stage+1)+' av '+stages.length+' · '+stages[stage]),
        [choose,plan,predict,run,results,conclusion,notebook][stage](),
        p('Svar og resultat forsvinn når du går ut eller lastar inn på nytt. Berre planen blir delt.'));
      card.classList.add('study');
      host.replaceChildren(card);
      const target=focus==='run'?card.querySelector('[data-perform]'):
        [...card.querySelectorAll('select')].find(x=>x.getAttribute('aria-label')===focus);
      if(target)target.focus();
      else {title.focus({preventScroll:true});host.scrollIntoView({block:'start'});}
    }
    render();
  }
  // Discard a notebook if the browser keeps the page in its back/forward cache.
  window.addEventListener('pageshow',e=>{
    if(e.persisted&&document.querySelector('#lab .study'))L.trailRoute(location.hash.slice(1));
  });
  R.open=open;
})(Lab);
