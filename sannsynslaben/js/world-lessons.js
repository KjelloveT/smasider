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
        if(hints&&i!==0){
          const level=s.hintLevel??0;
          api.hint(s,'Ikkje heilt. '+hints[Math.min(level,hints.length-1)]);
          return;
        }
        api.advance({},null,{question:title,label:answer,correct:i===0,expected:answers[0]});
      },'tool')));
      // Keep each question's order steady while varying the correct position.
      if(hints){
        for(let i=0;i<title.length%answers.length;i++)group.append(group.firstChild);
      }
      group.setAttribute('role','group');
      group.setAttribute('aria-labelledby','forest-question');
      return screen(key,label,title,help,visual,group,hints?null:choice);
    }
    function note(label,text){
      return box('forest-line',bold(label),el('span','',text));
    }
    return {screen,question,note};
  }
  L.worldLessons=lessons;
  L.registerWorldLessons=register;
  L.worldLessonTools=tools;
})(Lab);
