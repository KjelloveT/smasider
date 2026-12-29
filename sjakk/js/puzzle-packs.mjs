// SPDX-License-Identifier: GPL-3.0-only
import { makeRound, remaining } from './exercises.mjs';
import { showSetup } from './forms.mjs';
import { installedPuzzleFiles } from './offline.mjs';
import { loadData } from './study.mjs';
import { button, element, selectField } from './ui.mjs';

const filename = pack => pack.id + '.json';
const extra = { id: 'notter-ekstra', count: 2700 };

function validPack(pack) {
  return pack && /^(?:[a-z-]+-[12]|taktikk-[a-z-]+)$/.test(pack.id) &&
    Number.isInteger(pack.bytes) && pack.bytes > 0 &&
    Number.isInteger(pack.count) && pack.count > 0 && typeof pack.title === 'string';
}

async function readPack(pack) {
  const data = await loadData(filename(pack));
  if (data.version !== 1 || data.puzzles.length !== pack.count ||
    (pack.tag && !data.puzzles.every(item => item.mate === (pack.mate || 0) && item.tags.includes(pack.tag)))) {
    throw new Error('Pakka er ufullstendig.');
  }
  return data.puzzles.map(item => ({ ...item, theme: pack.tag }));
}

// One download session per page. Moving between views never starts a second
// transfer. Only the active chooser subscribes to status and new positions.
let bank;
function puzzleBank() {
  const items=new Map(), pending=new Map();
  let listener=()=>{}, active=false, retry=false, cached=[], packs=[];
  const emit=()=>listener();
  const total=()=>[...items.values()].reduce((n,a)=>n+a.length,0);
  const storage=async()=>{cached=await installedPuzzleFiles();};
  const load=async pack=>{
    if(pending.has(pack.id)) return pending.get(pack.id);
    if(!navigator.onLine && !cached.includes(filename(pack))) return;
    const job=(async()=>{
      try {
        const puzzles=await readPack(pack);
        if(!items.has(pack.id)) items.set(pack.id,puzzles);
      } catch { /* Keep working sets intact until the next connection. */ }
      finally {pending.delete(pack.id);emit();}
    })();
    pending.set(pack.id,job);
    return job;
  };
  async function sync(){
    if(active){retry=true;return;}
    active=true;emit();
    try {
      if(!packs.length){
        const data=await Promise.all(['temapakkar.json','taktikkpakkar.json'].map(loadData));
        const valid=data.flatMap(index=>index.version===1?index.packs.filter(validPack):[]);
        if(valid.length!==18) throw Error('Ufullstendig indeks');
        packs=valid;emit();
      }
      await storage();
      const queue=[extra,...packs].filter(p=>!items.has(p.id)||
        (navigator.serviceWorker?.controller&&!cached.includes(filename(p))));
      // Read cached packs before queued network requests.
      queue.sort((a,b)=>Number(cached.includes(filename(b)))-Number(cached.includes(filename(a))));
      async function worker(){
        while(queue.length) {
          const pack=queue.shift();
          await load(pack);
          await new Promise(resolve=>setTimeout(resolve,0));
        }
      }
      await Promise.all([worker(),worker(),worker()]);
      await storage();
    } catch { /* An unavailable index must not block the first 300. */ }
    finally {
      active=false;emit();
      if(retry){retry=false;sync();}
    }
  }
  window.addEventListener('online',sync);
  navigator.serviceWorker?.addEventListener('controllerchange',sync);
  return {items,load,sync,get packs(){return packs;},get busy(){return active;},
    subscribe(fn){listener=fn;},
    get status(){
      const n=total();
      if(n===30108 && ['notter.json','temapakkar.json','taktikkpakkar.json',...[extra,...packs].map(filename)].every(f=>cached.includes(f)))
        return '30 108 nøtter klare utan nett';
      if(active) return 'Gjer klart i bakgrunnen · '+n+' av 30 108';
      if(n===30108) return 'Alle nøttene er klare i økta. Lagring utan nett er ikkje stadfesta.';
      return n+' nøtter klare. Resten blir henta når nettet er tilbake.';
    }
  };
}

export async function puzzleSetup({current,onRound,note,local}) {
  const loading=element('p','Gjer klar nøttene …');
  loading.setAttribute('role','status');
  showSetup(loading);
  try {
    bank ||= puzzleBank();
    if(!bank.items.has('notter')) {
      const data=await loadData('notter.json');
      bank.items.set('notter',data.puzzles);
    }
    if(!current())return;
    const stream=local.state.stream;
    stream.seen ||= [];
    const goal=selectField('Tema',[['','Blanda'],['1','Matt i eitt'],['2','Matt i to']]);
    const level=selectField('Nivå',[['','Alle nivå'],['start','Lett · under 1000'],['mid','Middels · 1000–1599'],['deep','Avansert · frå 1600']]);
    const side=selectField('Side',[['','Begge fargar'],['w','Kvit'],['b','Svart']]);
    const fields={goal,level,side};
    const info=element('p');
    info.setAttribute('role','status');
    const status=element('small','','bank-status');
    const options=element('details','','vp-accordion');
    const summary=element('summary','Vel tema, nivå og farge');
    const controls=element('div','','chess-actions');
    controls.append(goal.wrapper,level.wrapper,side.wrapper,button('Bruk vala',apply,'primary'));
    options.append(summary,controls,element('p','Tala viser vanskegraden til nøtta på Lichess. Du kan spele medan fleire nøtter blir klare.'));
    showSetup(options,info,status);
    const basic=['','1','2'];
    if(stream.goal && !basic.includes(stream.goal)) goal.select.add(new Option('Valt tema',stream.goal));
    for(const [key,f] of Object.entries(fields)) if([...f.select.options].some(o=>o.value===stream[key])) f.select.value=stream[key];
    let pool,queue,loaded,waiting=false,left=0,themeCount=0,resuming=false;
    const label=()=>{summary.textContent=Object.values(fields).map(f=>f.select.selectedOptions[0]?.text.split(' · ')[0]).join(' · ');};
    function count(amount){
      left=amount;
      info.textContent=pool.length+(pool.length===1?' nøtt':' nøtter')+' med desse vala · '+left+' att';
    }
    function repeat(){
      const ids=new Set(pool.map(p=>p.id));
      stream.seen=stream.seen.filter(id=>!ids.has(id));
      apply();
    }
    function finish(){
      waiting=true;
      if(bank.busy && basic.includes(stream.goal)){
        info.textContent='Ser etter fleire nøtter med desse vala …';return;
      }
      info.replaceChildren('Du har sett alle '+pool.length+' med desse vala. ',button('Øv ein gong til',repeat,'positive'));
      options.open=true;
      info.querySelector('button').focus();
    }
    function update(){
      if(!current())return;
      status.textContent=bank.status;
      if(themeCount!==bank.packs.length) {
        const old=goal.select.value;
        goal.select.options.length=3;
        for(const p of bank.packs) goal.select.add(new Option(p.title+' · '+p.count,p.id));
        goal.select.value=old;themeCount=bank.packs.length;
        if(old===stream.goal)label();
      }
      const added=[];
      for(const [id,items] of bank.items){
        if(loaded.has(id)||(!basic.includes(stream.goal)&&id!==stream.goal))continue;
        loaded.add(id);added.push(...items);
      }
      if(added.length){
        const batch=makeRound(added,Number(stream.goal)||0,stream.side,local.state.completed,stream.level);
        pool.push(...batch);
        const next=remaining(batch,stream);
        // Never replace a puzzle already on the board. Shuffle new positions
        // into the unplayed tail only.
        const keep=queue.length-Math.max(0,left-1);
        for(const item of next){
          const i=keep+Math.floor(Math.random()*(queue.length-keep+1));
          queue.push(item);
          [queue[i],queue[queue.length-1]]=[item,queue[i]];
        }
        left+=next.length;
      }
      if(resuming && bank.busy && !queue.some(p=>p.id===stream.current)){
        info.textContent='Hentar nøtta du heldt på med …';return;
      }
      if(waiting&&left){
        resuming=false;
        waiting=false;
        queue=queue.slice(-left);
        const resume=queue.findIndex(p=>p.id===stream.current);
        if(resume>0)queue.unshift(...queue.splice(resume,1));
        options.open=false;count(left);onRound(queue,finish,count);
      } else if(!waiting) count(left);
      else if(bank.busy) info.textContent='Ser etter nøtter med desse vala …';
      else if(pool.length)finish();
      else {
        options.open=true;
        info.textContent='Ingen lokale nøtter passar. Vala dine står fast. Prøv alle nivå eller begge fargar.';
      }
    }
    function apply(initial=false){
      resuming=initial===true && Boolean(stream.current);
      for(const [key,f] of Object.entries(fields))stream[key]=f.select.value;
      local.save();onRound(null);label();
      pool=[];queue=[];loaded=new Set();waiting=true;left=0;
      const target=bank.packs.find(p=>p.id===stream.goal);
      if(target&&!bank.items.has(target.id))bank.load(target);
      else if(basic.includes(stream.goal)&&stream.level&&!bank.items.has(extra.id))bank.load(extra);
      update();
    }
    bank.subscribe(()=>{});
    bank.sync();
    bank.subscribe(update);
    apply(true);
  } catch(error) {
    if(current())showSetup(element('p',error.message),button('Prøv att',()=>puzzleSetup({current,onRound,note,local})));
  }
}
