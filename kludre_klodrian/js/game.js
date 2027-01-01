(function () {
  'use strict';
  const get = id => document.getElementById(id);
  const sea = get('sea');
  const modes = [...get('modes').children];
  const ops = [...get('ops').children];
  const buttons = [...get('answers').children];
  let level = 1, fast = false, active = [0], round, question, previous;
  let remaining, lastTick, delay, pending, missed, bag;
  const playing = () => sea.dataset.view === 'play';
  document.querySelectorAll('[data-symbol]').forEach(node => {
    node.innerHTML = ICON(node.dataset.symbol,24);
  });
  function screen(view) {
    sea.querySelectorAll('.reward').forEach(icon=>icon.remove());
    sea.dataset.view = view;
    sea.style.setProperty('--aim','51%');
    get('clock').hidden = !fast;
    for (const id of ['menu','play','rest','home','end']) get(id).hidden = view!==id;
    VyrdepilAppShell.setGameActive(view!=='menu');
    sea.classList.toggle('fast',fast && ['play','rest','end'].includes(view));
    get('fish').className = '';
    const rect = sea.getBoundingClientRect();
    if (rect.top < 0 || (view!=='menu' && rect.bottom > innerHeight)) sea.scrollIntoView({block:'center',behavior:'instant'});
  }
  function setup() {
    modes.forEach((b,i)=>b.setAttribute('aria-pressed',String(Boolean(i)===fast)));
    ops.forEach((b,i)=>b.setAttribute('aria-pressed',String(active.includes(i))));
    get('info').textContent = fast ? '60 sekund · Få bonus for tre rette på rad!' : '10 oppgåver · Ta den tida du treng.';
    get('prev').disabled = level===0;
    get('next').disabled = level===KludreMath.levels.length-1;
    get('level').textContent = (level+1)+' · '+KludreMath.levels[level];
    get('example').textContent = KludreMath.make(level,active.at(-1),true).text+' = ?';
  }
  modes.forEach((b,i)=>b.onclick=()=>{fast=!!i;setup();});
  ops.forEach((b,i)=>b.onclick=()=>{
    if (!active.includes(i)) active.push(i);
    else if (active.length>1) active = active.filter(n=>n!==i);
    setup();
  });
  get('prev').onclick = () => {level--;setup();};
  get('next').onclick = () => {level++;setup();};
  const waters = {
    reef:'Korallrevet', kelp:'Tareskogen', wreck:'Skipsvraket', crystal:'Krystallgrotta', deep:'Djuphavet'
  };
  // Choose from the playing surface, which can change shape in fullscreen.
  function portrait() {
    return sea.clientWidth <= sea.clientHeight * .82;
  }
  function sceneUrl(area) {
    return new URL('resources/'+area+(portrait() ? '-mobile' : '')+'.jpg',document.baseURI).href;
  }
  function paintScene() {
    if (round?.stage===undefined) return;
    sea.classList.toggle('portrait-water',portrait());
    sea.style.setProperty('--water','url("'+sceneUrl(round.route[round.stage])+'")');
    const nextArea = round.route[round.stage+1];
    if (nextArea) new Image().src = sceneUrl(nextArea);
  }
  new ResizeObserver(()=>{
    if (sea.classList.contains('portrait-water')===portrait()) return;
    sea.querySelector('.departing')?.remove();
    paintScene();
  }).observe(sea);
  function travel(stage) {
    if (stage===round.stage) return;
    const area = round.route[stage];
    if (round.stage!==undefined && !sea.classList.contains('still')) {
      const old = Vy.el('div','departing');
      old.style.backgroundImage = sea.style.getPropertyValue('--water');
      sea.append(old);
      const fade = old.animate([{opacity:1},{opacity:0}],{duration:650});
      fade.onfinish = fade.oncancel = () => old.remove();
    }
    round.stage = stage;
    sea.dataset.area = area;
    paintScene();
  }
  function start(tasks) {
    KludreReward.unlock();
    const first = fast ? 'deep' : 'reef';
    const route = [first,...Vy.shuffle(Object.keys(waters).filter(key=>key!==first))];
    round = {history:[],tasks,earned:0,combo:0,best:0,route};
    remaining = 60000;
    bag = [];
    screen('play');
    next();
  }
  function showTime() {
    const secs = Math.ceil(remaining/1000);
    const label = secs+' s';
    if (get('seconds').textContent!==label) get('seconds').textContent = label;
    get('clock').classList.toggle('urgent',secs<=10);
    get('flow').style.transform = 'scaleX('+(remaining/60000)+')';
  }
  function update() {
    const title = waters[round.route[round.stage]];
    if (fast) showTime();
    const line = fast ? 'Kombo '+round.combo
      : Math.min(round.history.length+1,round.tasks?.length || 10)+' av '+(round.tasks?.length || 10);
    get('status').replaceChildren(Vy.el('b','',title),Vy.el('span','',line),KludreReward.amount(round.earned));
  }
  function next() {
    sea.querySelectorAll('.reward').forEach(icon=>icon.remove());
    const index = round.history.length;
    if ((!fast && index>=(round.tasks?.length || 10)) || remaining<=0) return finish();
    if (fast) {
      if (!index) travel(0);
    } else travel(Math.floor(index/2));
    if (round.tasks) {
      const task = round.tasks[index];
      question = {...task,choices:Vy.shuffle(task.choices)};
    } else {
      if (!bag.length) bag = Vy.shuffle(active);
      const op = bag.pop();
      const mastered = round.history.filter(r=>r.answer===r.question.answer).length;
      for (let i=0;i<12;i++) {
        question = KludreMath.make(level,op,false,Math.min(round.stage, Math.floor(mastered/2)));
        if (previous!==question.text) break;
      }
    }
    previous = question.text;
    sea.style.setProperty('--aim','51%');
    pending = null;
    missed = null;
    get('question').textContent = question.text+' = ?';
    get('question').classList.toggle('long',question.text.length>8);
    get('feedback').hidden = true;
    get('hint').hidden = fast;
    get('fish').className = '';
    buttons.forEach((b,i)=>{
      b.textContent = question.choices[i];
      b.className = 'vp-button';
      b.classList.toggle('wide',b.textContent.length>3);
      b.disabled = false;
    });
    update();
    get('question').focus({preventScroll:true});
    lastTick = performance.now();
  }
  function tell(text) {
    get('feedback').hidden = false;
    get('feedback').textContent = text;
  }
  function choose(i) {
    if (!playing() || pending || buttons[i].disabled) return;
    if (fast && performance.now()-lastTick>=remaining) return finish();
    const answer = question.choices[i];
    const ok = question.answer===answer;
    const fish = get('fish');
    fish.style.setProperty('--lane',buttons[i].offsetTop+'px');
    fish.className = ok ? 'swim' : 'puff';
    buttons[i].classList.add(ok ? 'good' : 'bad');
    buttons[i].disabled = true;
    get('hint').hidden = true;
    if (!ok && !fast) {
      missed ??= answer;
      const left = buttons.filter(b=>!b.disabled);
      tell(left.length===1 ? 'Prøv '+question.answer+'.' : 'Prøv på nytt! '+question.hint);
      left[0].focus({preventScroll:true});
      pending = 'retry';
      delay = 550;
      return;
    }
    round.history.push({question,answer:missed??answer});
    round.combo = ok && missed===null ? round.combo+1 : 0;
    round.best = Math.max(round.best,round.combo);
    const correct = buttons[question.choices.indexOf(question.answer)];
    correct.classList.add('good');
    const gain = fast && round.combo%3===0 ? 2 : 1;
    if (ok) {
      round.earned += gain;
      KludreShop.earn(gain);
      tell(gain===2 ? 'Bonus! +2 perler' : missed===null ? 'Rett! +1 perle' : 'Der sat han! +1 perle');
    } else tell(question.text+' = '+question.answer);
    pending = 'next';
    delay = ok ? (fast ? 480 : 950) : 1250;
    update();
    if (ok) KludreReward.fly(buttons[i],gain,fast);
  }
  function aim(i) {
    if (!playing() || pending || buttons[i].disabled) return;
    sea.style.setProperty('--aim',['37%','51%','65%'][i]);
  }
  buttons.forEach((b,i)=>{
    b.onpointerenter = b.onfocus = b.onpointerdown = () => aim(i);
    b.onclick = () => choose(i);
  });
  get('play').onpointermove = e => {
    if (e.pointerType!=='mouse' || e.target.closest('button')) return;
    const rect = sea.getBoundingClientRect();
    const y = (e.clientY-rect.top)/rect.height;
    aim(y<.38 ? 0 : y>.645 ? 2 : 1);
  };
  function pause() {
    if (!playing()) return;
    screen('rest');
    get('resume').focus({preventScroll:true});
  }
  function resume() {
    screen('play');
    lastTick = performance.now();
    get('question').focus({preventScroll:true});
  }
  function tick(now) {
    requestAnimationFrame(tick);
    if (!playing()) return;
    const elapsed = Math.max(0,now-lastTick);
    lastTick = now;
    if (pending) {
      delay -= elapsed;
      if (delay<=0) {
        if (pending==='next') next();
        else { pending = null; get('fish').className = ''; }
      }
    } else if (fast) {
      remaining = Math.max(0,remaining-elapsed);
      if (!remaining) finish();
      else {
        const stage = Math.floor((60000-remaining)/12000);
        if (stage!==round.stage) {
          travel(stage);
          update();
        } else showTime();
      }
    }
  }
  function finish() {
    screen('end');
    const wrong = round.history.filter(r=>r.answer!==r.question.answer);
    const count = round.history.length;
    const correct = count-wrong.length;
    get('summary').textContent = (count ? correct+' av '+count+' rette på fyrste forsøk' : 'Ingen svar denne gongen')
      +' · '+round.earned+(round.earned===1?' perle':' perler')+(fast?' · Beste kombo '+round.best:'');
    get('review').replaceChildren(...round.history.map(({question:q,answer})=>
      Vy.el('div','',q.text+' = '+q.answer+(answer===q.answer?' · Rett':' · Du svara '+answer))));
    get('review').parentElement.open = false;
    get('review').parentElement.hidden = !count;
    get('retry').hidden = !wrong.length;
    get('retry').textContent = 'Øv på nytt utan tidspress ('+wrong.length+')';
    get('retry').onclick = () => {fast=false;start(wrong.map(r=>r.question));};
    get('again').focus({preventScroll:true});
  }
  get('start').onclick = get('again').onclick = () => start(null);
  get('hint').onclick = () => {get('hint').hidden = true; tell(question.hint);};
  get('vpMenuTrigger')?.addEventListener('click',pause);
  get('pause').onclick = pause;
  get('resume').onclick = resume;
  document.querySelectorAll('.back').forEach(b=>b.onclick=()=>{
    screen('menu');
    setup();
    get('start').focus({preventScroll:true});
  });
  document.querySelectorAll('.shop').forEach(b=>b.onclick=()=>{
    screen('home');
    KludreShop.open();
    get('home').querySelector('button').focus({preventScroll:true});
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause();});
  window.addEventListener('blur',pause);
  document.addEventListener('keydown',e=>{
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]')) return;
    if (e.key.toLowerCase()==='p' && sea.dataset.view==='rest') return resume();
    if (!playing()) return;
    if (e.key==='Escape' || e.key.toLowerCase()==='p') return pause();
    if (/^[123]$/.test(e.key)) choose(Number(e.key)-1);
    if (['ArrowUp','ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const list = buttons.filter(b=>!b.disabled);
      const index = list.indexOf(document.activeElement);
      const step = e.key==='ArrowUp' ? -1 : 1;
      list[(index<0 ? (step===1?0:list.length-1) : (index+step+list.length)%list.length)]?.focus();
    }
  });
  screen('menu');
  setup();
  requestAnimationFrame(tick);
})();
