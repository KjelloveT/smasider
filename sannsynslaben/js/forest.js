(function(L){
  'use strict';
  const {el,box,button,bold,h,p,navButton:nav,forestView:V}=L;

  function forest(index,host,finish,mark,buildLessons){
    const mission=L.missions[index],path=[];
    const forestWorld=mission.world===0;
    const [red,blue]=mission.v;
    let state=forestWorld?{balls:index===4?[]:Vy.shuffle(V.total(red,red+blue)),out:null,
      counted:[],draws:[],series:[],estimate:5,secret:index===4?1+L.randomInt(9):null}:{hintLevel:0};
    const live=el('div','forest-status');
    live.setAttribute('role','status');
    host.replaceChildren(live);
    let message='',solved=false;

    function update(patch,tip='',drawn=null){
      state={...state,...patch};
      message=tip;
      render(false);
      if(drawn!==null)V.drawAndReturn(host,drawn);
    }
    function advance(patch={},moving=null,reply=null){
      const source=moving===null?null:host.querySelector('[data-ball="'+moving+'"] img')?.getBoundingClientRect();
      let old;
      if(index===4&&path.length===3&&!L.reduced.matches){
        old={};
        for(const img of host.querySelectorAll('.forest-hundred img')){
          (old[img.src]??=[]).push(img.getBoundingClientRect());
        }
      }
      path.push(state);
      state={...state,hintLevel:0,reply,...patch};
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
    function choices(options,expected){
      const group=box('forest-choices',...options.map(([label,result])=>button(label,()=>{
        if(typeof result==='string')return update({},'Ikkje heilt. Du svarte «'+label+'». '+result);
        advance(result,null,{
          question:host.querySelector('.forest-question').textContent,
          label,correct:expected===undefined||label===expected,expected
        });
      },'tool')));
      group.setAttribute('role','group');
      group.setAttribute('aria-labelledby','forest-question');
      return group;
    }
    const build=buildLessons??(index<5?L.forestLessons:L.forestMath);
    const lessons=build(index,{
      advance,update,
      hint:(s,text)=>update({hintLevel:(s.hintLevel??0)+1},text),
      tip:text=>update({},text),
      play:(batch,before,finishRound)=>L.forestMedia.play(host,batch,before,finishRound),
      next:(label,patch,move)=>button(label,()=>advance(patch,move),'primary'),
      action:(label,fn)=>button(label,fn,'primary'),
      choices,
      step:(tag,title,help,visual,...actions)=>({tag,title,help,visual,actions})
    });

    function render(newStep){
      const pos=path.length;
      const {tag,title,help,visual,actions,hint,stepKey}=lessons[pos](state);
      const prev=document.activeElement;
      const key=node=>node.dataset.ball??node.dataset.control??node.getAttribute('aria-label')??node.textContent;
      const keep=!newStep&&host.contains(prev)?key(prev):null;
      const practice=index===L.forestPracticeId;
      const section=practice?'Valfri øving':'Oppdrag '+mission.number+' av '+L.mainSteps[mission.world].length;
      const header=box('forest-head',
        nav('Til stien','verd-'+(mission.world+1)+'-'+mission.number,'arrowLeft'),
        box('forest-heading',el('span','',L.worlds[mission.world][0]+' · '+section),h(mission.name)),
        button('Del oppdraget',()=>L.copyRoute('steg-'+(index+1)),'quiet'));
      const total=lessons.length-(practice?1:0);
      const progress=box('forest-progress',...L.range(total).map((_,i)=>el('span',i<pos||solved?'past':i===pos?'now':'')));
      progress.setAttribute('aria-hidden','true');
      const label=practice?(solved?'Oppsummering':'Øving '+(pos+1)+' av '+total):'Steg '+(pos+1)+' av '+total;
      const lead=box('forest-lead',bold(label+' · '+tag),progress);
      const question=el('h3','forest-question',title);
      question.tabIndex=-1;
      question.id='forest-question';
      const intro=box('forest-intro');
      const instructions=box('forest-instructions');
      instructions.id='forest-instructions';
      let reply;
      if(state.reply){
        const {question:asked,label,correct,expected,prediction}=state.reply;
        const verdict=prediction?'Du valde «'+label+'».':correct?'Rett! Du svarte «'+label+'».':'Du svarte «'+label+'». Rett svar er «'+expected+'».';
        reply=box('forest-reply'+(prediction?' prediction':correct?'':' revise'),bold(asked),el('span','',verdict));
        reply.id='forest-reply';
      }
      const prompt=title.endsWith('?')||(index===4&&pos===0);
      if(!prompt){
        const clip=index===1&&(pos===2?'ein-halv':pos===4?'tre-par':null);
        intro.append(clip?box('forest-title',question,L.forestMedia.listen(clip)):question);
      }
      if(help)instructions.append(p(help));
      intro.append(instructions);
      question.setAttribute('aria-describedby',(state.reply?'forest-reply ':'')+instructions.id);
      const feedback=box('forest-feedback',message?p(message):null,hint);
      feedback.id='forest-feedback';
      const tools=box('forest-tools',prompt?question:null,...actions,feedback);
      const navigation=box('forest-navigation');
      if(solved){
        navigation.append(button(index===29?'Fullfør stien':mission.number>=L.mainSteps[mission.world].length?'Til neste verd':'Neste oppdrag',()=>finish(index),'positive'),
          button(practice?'Ny øvingsrunde':'Start oppdraget på nytt',()=>forest(index,host,finish,mark,buildLessons),'quiet'));
      }else if(pos)navigation.append(button('Førre steg',back,'quiet'));
      const scene=box('forest-visual',...visual);
      const body=box('forest-work',lead,reply,intro,scene,tools,navigation);
      if(index===0&&solved)body.classList.add('forest-rounds');
      const card=box('vp-panel vp-panel--plain forest-lesson',header,body);
      VyrdepilDesign.initSelections(card);
      card.dataset.lesson=mission.number;
      card.dataset.step=pos+1;
      if(stepKey)card.dataset.textId='steg-'+(index+1)+'-'+stepKey;
      const old=host.firstElementChild;
      if(old===live)host.prepend(card);
      else old.replaceWith(card);
      if(index===30&&!newStep)L.forestMathMotion(old,card);
      live.textContent=newStep?'':message?feedback.innerText:[title,...[...card.querySelectorAll('.forest-caption,.forest-counter strong,.forest-totals,.forest-solution,.forest-readout')].slice(0,4).map(n=>n.innerText)].join('. ');
      if(state.solution){
        tools.querySelector('button').focus({preventScroll:true});
      }else if(message&&card.querySelector('input')){
        const field=card.querySelector('input');
        field.setAttribute('aria-invalid','true');
        field.focus({preventScroll:true});
        field.select();
      }else if(newStep){
        question.focus({preventScroll:true});
        if(body.getBoundingClientRect().top<0)body.scrollIntoView({block:'start'});
      }else if(keep!=null){
        const match=[...card.querySelectorAll('button')].find(b=>key(b)===keep);
        (match&&!match.disabled?match:question).focus({preventScroll:true});
      }
      if(message&&hint&&feedback.getBoundingClientRect().bottom>innerHeight)feedback.scrollIntoView({block:'nearest'});
    }
    render(true);
  }
  L.forest=forest;
})(Lab);
