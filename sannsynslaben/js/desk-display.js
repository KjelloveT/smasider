/* To visingar av den same tavla på éin PC. Ingen meldingar, elevkontoar eller lagring. */
(function(L,D){
  'use strict';
  const {el,box,p,bold,navButton}=L;
  const {line,spread,stack,area,panel,title,label,action}=D;
  const focusables='button,select,input,a,summary';
  function key(node){
    const name=node.dataset.key||node.getAttribute('aria-label')||node.textContent;
    return (node.closest('[data-desk]')?.dataset.desk||'')+'|'+name;
  }
  function mount(host,content,transition){
    const doc=host.ownerDocument,focused=doc.activeElement;
    const target=host.contains(focused)?key(focused):null;
    const expanded=transition?[]:[...host.querySelectorAll('details[open]')].map(d=>key(d.firstChild));
    VyrdepilDesign.initSelections(content);
    for(const d of content.querySelectorAll('details'))d.open=expanded.includes(key(d.firstChild));
    host.replaceChildren(content);
    if(target){
      const match=[...host.querySelectorAll(focusables)].find(n=>key(n)===target&&!n.disabled);
      const pause=host.querySelector('[data-key="pause"]');
      if(!transition&&match)match.focus({preventScroll:true});
      else if(pause)pause.focus({preventScroll:true});
      else{
        const h=host.querySelector('.desk-question')||host;
        h.tabIndex=-1;h.focus({preventScroll:true});
      }
    }
  }
  function fullScreen(doc){
    if(!doc.fullscreenEnabled)return null;
    return action(doc.fullscreenElement?'Avslutt fullskjerm':'Fullskjerm',async()=>{
      try{
        if(doc.fullscreenElement)await doc.exitFullscreen();
        else await doc.documentElement.requestFullscreen();
      }catch{Vy.toast('Nettlesaren støttar ikkje fullskjerm her.');}
    },'quiet','maximize','full');
  }
  function openBoard(host,route){
    const tabs=document.querySelector('#tabs');
    const m=D.create(route,render);
    let surface=null,previous='',blocked=false,closed=false,options=false;
    const compact=window.matchMedia('(max-width: 760px)');
    const working=()=>m.screen==='free'||m.screen==='class';
    const showing=()=>!!surface?.shown&&working();
    const opened=()=>surface&&!surface.window.closed;
    function disconnect(){
      if(!surface)return;
      const current=surface;
      surface=null;m.notes=false;
      clearInterval(current.poll);
      if(!current.window.closed)current.window.close();
    }
    function guard(){
      if(!surface)return;
      let gone=!opened();
      try{gone ||= surface.window.document!==surface.doc;}catch{gone=true;}
      if(gone){disconnect();render();}
    }
    // Samhald også når læraren opnar tabellen utan å ta eit nytt trekk.
    function syncPanels(){
      const left=host.querySelectorAll('.board-slot details');
      const right=surface.work.querySelectorAll('.board-slot details');
      for(const [i,a] of left.entries()){
        const b=right[i];
        if(!b||key(a.firstChild)!==key(b.firstChild))continue;
        b.open=a.open;
        for(const [here,there] of [[a,b],[b,a]]){
          here.ontoggle=()=>{
            if(!there.isConnected||there.open===here.open)return;
            there.open=here.open;
            if(here.open)there.scrollIntoView({block:'start'});
          };
        }
      }
    }
    function connect(){
      const win=window.open('','_blank','popup,width=1120,height=780');
      blocked=!win;
      if(!win){render();return;}
      const doc=win.document;
      doc.title='Elevskjerm · Open tavle';
      doc.documentElement.lang='nn';
      for(const sheet of document.querySelectorAll('link[rel=stylesheet]')){
        const link=doc.createElement('link');
        link.rel='stylesheet';link.href=sheet.href;doc.head.append(link);
      }
      doc.body.className='vp-page';
      doc.body.setAttribute('data-vp-design','');
      const main=el('main','vp-shell vp-shell--wide lab teaching trail-mode desk-display');
      const top=box('vp-toolbar'),work=box('desk-stack');
      const live=announce.cloneNode(false);
      main.append(top,work,live);doc.body.append(main);
      surface={window:win,doc,top,work,live,locked:false,shown:false,poll:setInterval(guard,500)};
      doc.addEventListener('fullscreenchange',render);
      render();
    }
    function share(){
      L.copyRoute(m.screen==='class'?'tavle-okt-'+m.lesson:D.shareSetup(m.active(),m.count));
    }
    function home(){
      history.replaceState(null,'','#tavle');
      options=false;m.go('home');
    }
    function toolbar(){
      const start=m.screen==='home';
      const head=start?label('Open tavle','presentation'):action('Tavlestart',home,'quiet','arrowLeft');
      const group=line();
      const guide=start?action('Ny på tavla?',()=>m.begin('guide'),'tool','helpCircle'):null;
      if(start)group.append(navButton('Til elevstien','sti','map'),navButton('Labmeny','meny','menu'));
      if((m.screen==='class'&&m.lesson!=='guide')||(m.screen==='free'&&!m.edit&&m.pick===null)){
        group.append(action(m.screen==='class'?'Del økta':'Del oppsett',share,'quiet','link'));
      }
      if(m.screen==='free')group.append(action('Økter',()=>m.go('library'),'quiet','bookOpen'));
      if(!surface)group.append(action('Opne elevskjerm',connect,'tool','monitor'));
      else group.append(action('Lukk elevskjerm',()=>{disconnect();render();},'quiet','x'));
      const full=fullScreen(document);
      if(full&&!start)group.append(full);
      if(!compact.matches)return spread(head,line(guide,group));
      const menu=action('Tavleval',()=>{options=!options;render();},'quiet','chevronDown');
      menu.setAttribute('aria-expanded',options);
      return spread(head,line(guide,menu),options?group:null);
    }
    function controls(){
      if(blocked)return area('warm',p('Nettlesaren stansa det nye vindauget. Tillat sprettoppvindauge for Vyrdepil eller bruk tavla på denne skjermen.'));
      if(!surface)return null;
      const {locked,shown}=surface;
      const help='Bruk utvida skrivebord. Flytt elevvindauget til tavla. Vis berre det vindauget til klassen.';
      const tools=line(action(shown?'Skjul elevvising':'Vis på elevskjermen',()=>{
        surface.shown=!shown;m.notes=false;render();
      },'tool',shown?'eyeOff':'eye','project'));
      if(showing()){
        tools.append(action(locked?'La elevane styre':'Berre læraren styrer',()=>{surface.locked=!locked;render();},'quiet','users','lock'));
        if(m.screen==='class'&&m.lesson!=='guide')
          tools.append(action(m.notes?'Skjul lærarnotat':'Vis lærarnotat',()=>{m.notes=!m.notes;render();},'quiet','bookOpen','notes'));
      }
      return stack(area(shown?'mint':'warm',spread(bold(!shown?help:!working()?'Elevskjermen ventar på eit forsøk eller ei økt.':
        locked?'Tavla følgjer lærar-PC-en.':'Begge skjermane kan styre tavla.'),tools)));
    }
    // Lærarsider blir aldri bygde i elevvindauget.
    function renderPupils(transition){
      const {doc,top,work,locked}=surface;
      const visible=showing();
      const caption=visible?(locked?'Læraren styrer':'Prøv på tavla'):'Open tavle';
      mount(top,spread(label(caption,'presentation'),fullScreen(doc)),false);
      const content=visible?(m.screen==='free'?D.free(m):D.lesson(m)):
        panel(title('Sannsynslaben'),p('Vi er snart klare til å starte.'));
      if(visible)content.inert=locked;
      mount(work,content,transition);
      if(transition)surface.window.scrollTo(0,0);
    }
    function animate(root,targets,duration){
      for(const s of targets){
        const container=m.screen==='class'?root:root.querySelector('[data-desk="'+(m.slots[0]===s?'A':'B')+'"]');
        if(!container)continue;
        if(s.id==='bowl')D.bowl.animate(container,s,duration);
        else if(D.stations[s.id])D.animateTrial(container,s,duration);
        else for(const f of container.querySelectorAll('.desk-faces .die-face')){
          f.animate([{transform:'translateY(-9px) rotate(-14deg)'},{transform:'rotate(5deg)'},{transform:'none'}],
            {duration:Math.min(300,duration),easing:'ease-out'});
        }
      }
    }
    function render(targets=[],duration=0){
      if(closed)return;
      if(surface&&!opened())disconnect();
      if(m.screen==='free')m.started=true;
      const view=[m.screen,m.step,m.pick,m.edit?.index,m.dual,m.active().findIndex(s=>s.grid)].join(':');
      const transition=view!==previous;
      previous=view;
      if(transition){options=false;document.querySelector('#notice').replaceChildren();}
      mount(tabs,toolbar(),false);
      if(surface)renderPupils(transition);
      const body={home:D.home,library:D.library,prep:D.prep,class:D.lesson,free:D.free}[m.screen](m);
      const withNotes=showing()&&m.screen==='class'&&m.notes;
      const board=stack(controls(),withNotes?box('desk-with-notes',body,D.teacherNotes(m)):body);
      if(working()&&!m.job){
        const trials=m.screen==='class'?m.rounds:m.active();
        const info=trials.filter(s=>s.data.n).map(s=>L.names[s.id][0]+' · '+s.data.hits+' treff på '+s.data.n+' forsøk');
        const summary=info.join('. ');
        if(announce.textContent!==summary)announce.textContent=summary;
      }else if(!working())announce.textContent='';
      mount(host,board,transition);
      if(surface){
        const summary=showing()?announce.textContent:'';
        if(surface.live.textContent!==summary)surface.live.textContent=summary;
        if(showing()&&m.screen==='free')syncPanels();
      }
      if(transition){
        if(innerHeight>=800&&innerWidth>760)window.scrollTo(0,0);
        else tabs.scrollIntoView({block:'start'});
      }
      if(Array.isArray(targets)&&targets.length&&!L.reduced.matches){
        animate(host,targets,duration);
        if(showing())animate(surface.work,targets,duration);
      }
      for(const s of m.active())s.animate=false;
    }
    const announce=el('span','desk-announce');
    announce.setAttribute('role','status');host.after(announce);
    const close=()=>{
      closed=true;m.close();disconnect();announce.remove();
      document.removeEventListener('fullscreenchange',render);
      compact.removeEventListener('change',render);
      window.removeEventListener('pagehide',disconnect);
    };
    document.addEventListener('fullscreenchange',render);
    compact.addEventListener('change',render);
    window.addEventListener('pagehide',disconnect);
    render();
    return close;
  }
  L.openBoard=openBoard;
})(Lab,Lab.desk);
