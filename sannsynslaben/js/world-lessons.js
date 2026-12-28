(function(L){
  'use strict';
  const {box,bold,el,button}=L;
  const lessons={};
  function register(ids,build){
    ids.forEach(id=>{lessons[id]=(index,host,finish,mark)=>L.forest(index,host,finish,mark,build);});
  }
  function tools(api){
    function screen(key,label,title,help,visual,...actions){
      return {...api.step(label,title,help,visual,...actions),stepKey:key};
    }
    function question(s,key,label,title,help,visual,answers,hints){
      const choice=button('Hopp over gissinga',()=>api.advance(),'quiet');
      const group=box('forest-choices',...answers.map((answer,i)=>button(answer,()=>{
        if(key==='gjett'){
          api.advance({},null,{question:title,label:answer,prediction:true});
          return;
        }
        if(i!==0){
          const level=s.hintLevel??0;
          api.hint(s,'Ikkje heilt. '+hints[Math.min(level,hints.length-1)]);
          return;
        }
        api.advance({},null,{question:title,label:answer,correct:true});
      },'tool')));
      // Keep each question's order steady while varying the correct position.
      if(key!=='gjett'){
        for(let i=0;i<title.length%answers.length;i++)group.append(group.firstChild);
      }
      group.setAttribute('role','group');
      group.setAttribute('aria-labelledby','forest-question');
      return screen(key,label,title,help,visual,group,key==='gjett'?choice:null);
    }
    function note(label,text){
      return box('forest-line',bold(label),el('span','',text));
    }
    return {screen,question,note};
  }
  // One tab stop per matrix. Restore it when an answer redraws the grid.
  function gridKeys(grid,columns){
    const cells=[...grid.querySelectorAll('button')];
    const select=cell=>cells.forEach(b=>{b.tabIndex=b===cell?0:-1;});
    select(cells[0]);
    grid.addEventListener('focusin',e=>select(e.target));
    grid.addEventListener('keydown',e=>{
      const i=cells.indexOf(e.target);
      if(i<0||e.altKey||e.ctrlKey||e.metaKey)return;
      const col=i%columns;
      const target={ArrowLeft:col>0?i-1:i,ArrowRight:col<columns-1?i+1:i,
        ArrowUp:i-columns,ArrowDown:i+columns,Home:i-col,End:i-col+columns-1}[e.key];
      if(!Number.isInteger(target))return;
      e.preventDefault();
      cells[target]?.focus();
    });
  }
  L.gridKeys=gridKeys;
  L.worldLessons=lessons;
  L.registerWorldLessons=register;
  L.worldLessonTools=tools;
})(Lab);
