/* Trekka kjem frå forsøksmotoren. Avspelinga viser dei i den same rekkjefølgja
   og gjer ingen nye trekk ved pause, avslutning eller redusert rørsle. */
(function(L){
  'use strict';
  const {el,button,box,bold,art,range,forestView:V}=L;

  function listen(name){
    const audio=el('audio');
    audio.preload='none';
    audio.src='audio/'+name+'.mp3';
    const errorMessage=el('span','forest-audio-error');
    errorMessage.setAttribute('role','status');
    const icon=el('span','lab-icon');
    icon.setAttribute('aria-hidden','true');
    function setPlaying(playing){
      icon.innerHTML=ICON(playing?'stop':'volume',22);
      control.title=playing?'Stopp opplesinga':'Høyr teksten';
      control.setAttribute('aria-label',control.title);
    }
    const control=button('',async()=>{
      if(!audio.paused){
        audio.pause();
        audio.currentTime=0;
        return;
      }
      errorMessage.textContent='';
      try{await audio.play();}
      catch(error){
        if(!control.isConnected||error.name==='AbortError')return;
        setPlaying(false);
        errorMessage.textContent='Kunne ikkje spele av. Prøv igjen.';
      }
    },'quiet');
    control.classList.add('vp-button--icon');
    setPlaying(false);
    audio.onplaying=()=>setPlaying(true);
    audio.onpause=audio.onended=()=>setPlaying(false);
    control.append(icon);
    return box('forest-listen',control,audio,errorMessage);
  }

  function openBag(){
    const back=art('bag-open'),front=art('bag-open');
    const pocket=box('draw-pocket',back,front);
    const stage=box('forest-stage draw-bag',pocket);
    stage.setAttribute('role','img');
    stage.setAttribute('aria-label','Open pose. Kvar kule går ut og inn att.');
    return {stage,lift(hit,fast){
      const ball=art(hit?'red':'blue');
      pocket.insertBefore(ball,front);
      const top=fast?'translateY(-162%)':'translateY(-228%)';
      const inside={transform:'translateY(0) scale(.72)'};
      const motion=ball.animate([inside,{transform:top,offset:.39},{transform:top,offset:.61},inside],
        {duration:fast?78:700,easing:'ease-in-out'});
      motion.onfinish=()=>ball.remove();
      return motion;
    }};
  }

  function record(before,size){
    const values=[...before,...Array(size-before.length).fill(null)];
    const fast=size===100;
    const track=fast?box('forest-hundred',...range(10).map(i=>V.strip(values.slice(i*10,i*10+10)))):V.strip(values);
    track.setAttribute('aria-hidden','true');
    const cells=track.querySelectorAll('.forest-strip>*');
    const progress=bold(''),tally=el('span');
    const node=box('forest-key draw-record',box('forest-caption',progress,tally),track);
    let hits=V.count(before);
    function show(n){
      progress.textContent=n+' av '+size+' trekk';
      tally.textContent=V.redCount(hits)+' og '+(n-hits)+' blå';
    }
    show(before.length);
    return {node,add(i,hit){
      cells[i].replaceWith(art(hit?'red':'blue'));
      if(hit)hits++;
      show(i+1);
    }};
  }

  function play(host,batch,before,finish){
    if(L.reduced.matches)return finish();
    const card=host.querySelector('.forest-lesson');
    const intro=card.querySelector('.forest-intro'),tools=card.querySelector('.forest-tools');
    const scene=card.querySelector('.forest-visual');
    const isBag=batch[0].slot===undefined;
    const bag=isBag?openBag():null;
    const size=before.length+batch.length;
    const log=record(before,size);
    const stage=isBag?bag.stage:scene.querySelector('.forest-stage');
    const target=isBag?'posen':'skåla';
    const view=box('draw-view'+(size===100?' draw-fast':''),stage,log.node);
    scene.replaceChildren(view);
    card.classList.remove('forest-rounds');
    card.querySelector('.forest-navigation').replaceChildren();
    intro.replaceChildren(el('h3','forest-question',before.length?'90 trekk til':batch.length+' trekk med tilbakelegging'),
      L.p('Kvar kule går tilbake i '+target+' før vi trekkjer den neste.'));
    let i=0,current=null,stopped=false;
    const pause=button('Pause',()=>{
      if(!current)return;
      if(current.playState==='paused'){
        current.play();
        pause.textContent='Pause';
      }else{
        current.pause();
        pause.textContent='Hald fram';
      }
    },'primary');
    const skip=button('Hopp over animasjonen',()=>end(true),'quiet');
    tools.replaceChildren(pause,skip);
    pause.focus({preventScroll:true});
    if(view.getBoundingClientRect().top<0||view.getBoundingClientRect().bottom>innerHeight)
      view.scrollIntoView({block:'center'});
    const leave=()=>end(false);
    const reduce=()=>{if(L.reduced.matches)end(true);};
    window.addEventListener('hashchange',leave);
    L.reduced.addEventListener('change',reduce);
    function end(complete){
      if(stopped)return;
      stopped=true;
      window.removeEventListener('hashchange',leave);
      L.reduced.removeEventListener('change',reduce);
      current?.cancel();
      if(complete&&card.isConnected)finish();
    }
    function next(){
      if(stopped||!card.isConnected)return end(false);
      if(i===batch.length)return end(true);
      const {hit,slot}=batch[i];
      current=isBag?bag.lift(hit,size===100):V.drawAndReturn(card,slot,790);
      if(!current)return end(true);
      current.addEventListener('finish',()=>{
        log.add(before.length+i,hit);
        i++;
        next();
      },{once:true});
    }
    next();
  }
  L.forestMedia={play,listen};
})(Lab);
