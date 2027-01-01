/* Éin serie per skål / terningoppsett. Begge vindauga brukar same tilstand. */
(function(L,D){
  'use strict';
  const focusIds=['bowl','die','dice'];
  const lessonIds=[...focusIds,'coin','wheel','bag','cards','monty','walk','shuffle','numbers'];
  const config=s=>[s.id,s.v.slice(),s.show];
  const same=(a,b)=>a.id===b.id && a.v.join()===b.v.join();
  function markedPairs([sides,sum]){
    return L.range(6).map(i=>[i+1,sum-i-1]).filter(([,b])=>b>0&&b<=sides);
  }
  function inspect(s){
    const [r,b]=s.v,removed=s.out===null?0:1;
    const left=r-Number(removed&&s.out<r),n=r+b-removed;
    return {left,n,model:n?L.ratio(left,n):null};
  }
  function create(route,paint,reduced=()=>L.reduced.matches){
    const lesson=lessonIds.find(k=>route==='tavle-okt-'+k);
    const library=route==='undervisning';
    const payload=L.decodeBoard(route==='tavle-fri'?'tavle':route);
    const [,setup,count]=payload||L.decodeBoard('tavle');
    const m={
      screen:library?'library':route==='tavle'||!payload?'home':'free',
      invalid:!payload&&!lesson&&!library,slots:[],dual:setup.length===2,count,
      more:null,edit:null,pick:null,undo:null,job:null,lesson:null,step:0,level:0,
      notes:false,answer:false,rounds:[]
    };
    let timer=null,closed=false;
    function refresh(){
      if(!closed)paint();
    }
    function make([id,values,show]){
      const s=L.experiment(id,values,refresh);
      Object.assign(s,{out:null,show,study:{},marks:[],hint:0,grid:false,goal:id==='dice'?values[1]:values[0],peek:false});
      const change=s.change;
      s.change=values=>{
        if(L.valid(id,values)&&s.v.join()!==values.join())s.study={};
        change(values);
      };
      const finish=s.finish;
      s.finish=swap=>{
        if(s.pending)s.played={swap,round:s.pending};
        finish(swap);
      };
      s.explore=goal=>{s.goal=goal;s.grid=true;s.hint=0;s.marks=[];s.peek=false;s.built=null;refresh();};
      return s;
    }
    m.slots=setup.map(make);
    const active=()=>m.slots.slice(0,m.dual?2:1);
    function cancel(){
      clearTimeout(timer);timer=null;m.job=null;
    }
    function go(screen){
      cancel();
      Object.assign(m,{screen,more:null,pick:null,edit:null,invalid:false,notes:false});
      refresh();
    }
    function choose(id,index){
      if(m.slots[index]?.id!==id){
        const spec=id==='bowl'?D.starter():[id,L.defaults[id],false];
        replace(index,make(spec));
      }
      go('free');
    }
    function preset(index,values){
      const s=m.slots[index];
      if(s.id!=='bag'&&values.join()===s.v.join())return;
      replace(index,make([s.id,values,false]));
      go('free');
    }
    function compare(){
      if(!m.slots[1])m.slots.push(make(config(m.slots[0])));
      m.dual=true;go('free');
    }
    function replace(index,next){
      m.undo=m.slots[index]?[{index,old:m.slots[index]}]:null;
      m.slots[index]=next;
    }
    function edit(index){
      const current=m.slots[index],draft=make(config(current));
      if(current.order)draft.order=current.order.slice();
      m.edit={index,draft};m.more=null;refresh();
    }
    function apply(){
      const {index,draft}=m.edit;
      if(!same(draft,m.slots[index])){
        draft.show=false;draft.goal=draft.v[draft.id==='dice'?1:0];
        replace(index,draft);
      }
      m.edit=null;refresh();
    }
    function reset(indices){
      cancel();m.more=null;
      m.undo=indices.map(index=>{
        const old=m.slots[index],next=make(config(old));
        if(old.id==='bag'){next.secret=old.secret;next.reset();next.estimate=old.estimate;}
        if(old.order)next.order=old.order.slice();
        m.slots[index]=next;
        return {index,old};
      });
      refresh();
    }
    function restore(){
      for(const {index,old} of m.undo)m.slots[index]=old;
      m.undo=null;refresh();
    }
    // Læraren kan setje ein lang serie på pause utan å miste ferdige forsøk.
    function tick(){
      const j=m.job;
      if(!j||j.paused||closed)return;
      const amount=Math.min(j.left,j.step);
      for(const s of j.targets){
        if(s.id==='bowl'&&s.v[2]===2||s.id==='wheel'){
          const t=s.data.traces??=[];
          for(let i=0;i<amount;i++){
            const trial=L.trial(s.id,s.params);
            L.record(s.data,trial);t.push(s.id==='wheel'?trial.bin:trial.cards);if(t.length>10)t.shift();
          }
        }else s.run(amount);
      }
      j.left-=amount;
      // Lat den siste kula kome tilbake før samanlikninga tek plassen til skåla.
      if(j.left)timer=setTimeout(tick,j.interval);
      else if(m.screen==='class'&&m.lesson==='bowl'&&m.step===2&&j.interval>100){
        timer=setTimeout(()=>{cancel();refresh();},j.interval);
      }else cancel();
      // Lange seriar går i bolkar. Vis det siste kastet utan å gjere eit nytt forsøk.
      const last=j.showLast&&!j.left?j.targets.filter(s=>['die','dice','coin'].includes(s.id)):[];
      paint(j.interval>100?j.targets:last,j.showLast?720:j.interval);
    }
    function run(targets,n){
      if(closed||m.job||!targets.length||!Number.isInteger(n)||n<1||n>100000||targets.some(s=>s.pending||s.out!==null))return;
      const slow=!reduced()&&n<=20;
      const time=Math.max(...targets.map(s=>s.id==='bowl'?(s.v[2]===2?1150:700):
        ({die:780,dice:780,bag:680,coin:820,wheel:800,cards:650,walk:570,shuffle:720,numbers:770,monty:720})[s.id]||340));
      m.more=null;m.undo=null;
      for(const s of targets){
        s.built=null;s.replay=null;
        if(s.id==='bag'&&!s.data.n&&m.screen==='class')s.study.first=s.estimate;
      }
      m.job={targets,total:n,left:n,paused:false,showLast:n>20&&!reduced(),step:slow?1:n<=1000?100:2000,interval:slow?time:55};
      tick();
    }
    function pause(){
      const j=m.job;
      if(!j)return;
      j.paused=!j.paused;
      if(j.paused){clearTimeout(timer);refresh();}
      else tick();
    }
    function skip(){
      if(!m.job)return;
      clearTimeout(timer);
      Object.assign(m.job,{paused:false,showLast:false,step:2000,interval:25});tick();
    }
    function prepare(id){
      m.guess=null;m.exit=null;
      m.lesson=id;m.step=0;m.answer=false;
      const init=id==='guide'||id==='bowl'?D.starter():[id,D.lessons?.[id]?.values||L.defaults[id],false];
      m.rounds=[make(init),make(init)];
      m.rounds[1].order=m.rounds[0].order?.slice();
    }
    function begin(id){
      prepare(id);go('class');
    }
    Object.assign(m,{make,active,refresh,choose,preset,compare,editSlot:edit,apply,go,begin,run,pause,skip,reset,restore,
      stop:()=>{cancel();refresh();},close:()=>{closed=true;cancel();}});
    if(lesson){prepare(lesson);m.screen='class';}
    return m;
  }
  Object.assign(D,{focusIds,lessonIds,markedPairs,inspect,create,same});
})(Lab,Lab.desk);
