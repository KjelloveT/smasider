(function(L){
  'use strict';
  const {el,box,button,bold,h,p,navButton:nav,forestView:V}=L;

  function forest(index,host,finish,mark){
    const mission=L.missions[index],path=[];
    const [red,blue]=mission.v;
    let state={balls:index===4?[]:Vy.shuffle(V.total(red,red+blue)),out:null,
      counted:[],draws:[],estimate:5,secret:index===4?1+L.randomInt(9):null};
    const live=el('div','forest-status');
    live.setAttribute('role','status');
    host.replaceChildren(live);
    let message='',solved=false;

    function update(patch,tip=''){
      state={...state,...patch};
      message=tip;
      render(false);
    }
    function advance(patch={},moving=null){
      const source=moving===null?null:host.querySelector('[data-ball="'+moving+'"] img')?.getBoundingClientRect();
      let old;
      if(index===4&&path.length===3&&!L.reduced.matches){
        old={};
        for(const img of host.querySelectorAll('.forest-hundred img')){
          (old[img.src]??=[]).push(img.getBoundingClientRect());
        }
      }
      path.push(state);
      state={...state,...patch};
      message='';
      if(path.length===lessons.length-1){
        solved=true;
        mark(index);
      }
      render(true);
      if(old)V.sortDraws(host,old);
      if(source)V.moveBall(host,{id:moving,x:source.x,y:source.y});
    }
    function back(){
      state=path.pop();
      message='';
      render(true);
    }
    const lessons=L.forestLessons(index,{
      advance,update,tip:text=>update({},text),
      next:(label,patch,move)=>button(label,()=>advance(patch,move),'primary'),
      action:(label,fn)=>button(label,fn,'primary'),
      choices:options=>box('forest-choices',...options.map(([label,response])=>
        button(label,typeof response==='function'?response:()=>update({},response),'tool'))),
      step:(tag,title,help,visual,...actions)=>({tag,title,help,visual,actions})
    });

    function render(newStep){
      const pos=path.length;
      const {tag,title,help,visual,actions}=lessons[pos](state);
      const prev=document.activeElement;
      const keep=!newStep&&host.contains(prev)?prev.dataset.ball??prev.getAttribute('aria-label')??prev.textContent:null;
      const header=box('forest-head',
        nav('Til stien','verd-1-'+(index+1),'arrowLeft'),
        box('forest-heading',el('span','','Trekkjeskogen · Oppdrag '+(index+1)+' av 5'),h(mission.name)),
        button('Del oppdraget',()=>L.copyRoute('steg-'+(index+1)),'quiet'));
      const progress=box('forest-progress',...lessons.map((_,i)=>el('span',i<pos||solved?'past':i===pos?'now':'')));
      progress.setAttribute('aria-hidden','true');
      const lead=box('forest-lead',bold('Steg '+(pos+1)+' av '+lessons.length+' · '+tag),progress);
      const question=el('h3','forest-question',title);
      question.tabIndex=-1;
      const intro=box('forest-intro',lead,question,p(help));
      const feedback=el('p','forest-feedback',message);
      const instructions=intro.lastChild;
      instructions.id='forest-instructions';
      question.setAttribute('aria-describedby',instructions.id);
      const tools=box('forest-tools',feedback,...actions);
      if(solved){
        tools.append(button(index===4?'Til neste verd':'Neste oppdrag',()=>finish(index),'positive'),
          button('Prøv igjen',()=>forest(index,host,finish,mark),'quiet'));
      }else if(pos)tools.append(button('Førre steg',back,'quiet'));
      const scene=box('forest-visual',...visual);
      const body=box('forest-work',intro,scene,tools);
      const card=box('vp-panel vp-panel--plain forest-lesson',header,body);
      card.dataset.lesson=index+1;
      card.dataset.step=pos+1;
      if(host.firstElementChild===live)host.prepend(card);
      else host.firstElementChild.replaceWith(card);
      live.textContent=newStep?'':message||[title,...[...card.querySelectorAll('.forest-caption,.forest-counter strong,.forest-totals')].map(n=>n.innerText)].join('. ');
      if(newStep){
        question.focus({preventScroll:true});
        if(body.getBoundingClientRect().top<0)body.scrollIntoView({block:'start'});
      }else if(keep!=null){
        const match=[...card.querySelectorAll('button')].find(b=>(b.dataset.ball??b.getAttribute('aria-label')??b.textContent)===keep);
        (match&&!match.disabled?match:question).focus({preventScroll:true});
      }
    }
    render(true);
  }
  L.forest=forest;
})(Lab);
