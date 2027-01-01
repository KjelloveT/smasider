const test=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
require('../../js/vyrdepil-util.js');
for(const name of ['model','experiment','board','desk-state','desk-library'])require('../js/'+name+'.js');
const D=Lab.desk;
const board=(route='tavle',skip=true)=>D.create(route,()=>{},()=>skip);

test('Felles framside og eitt startforsøk. Deling tek berre med aktive oppsett',()=>{
  const m=board();
  assert.equal(m.screen,'home');
  const free=board('tavle-fri');
  assert.equal(free.screen,'free');
  assert.equal(free.invalid,false);
  assert.equal(free.active().length,1);
  assert.equal(board('undervisning').screen,'library');
  assert.equal(board('tavle-%').invalid,true);
  assert.equal(m.active().length,1);
  assert.equal(m.slots[0].model.simple,'1/4');
  m.run(m.active(),10);
  m.compare();
  const [a,b]=m.active();
  assert.equal(a.data.n,10);
  assert.equal(b.data.n,0);
  assert.notEqual(a.v,b.v);
  m.run([b],1);m.run([a,b],10);
  assert.deepEqual(m.active().map(s=>s.data.n),[20,11]);
  m.choose('dice',1);
  m.slots[1].show=true;
  const shared=board(D.shareSetup(m.active(),1000));
  assert.equal(shared.screen,'free');
  assert.equal(shared.dual,true);
  assert.deepEqual(shared.active().map(s=>[s.id,s.data.n,s.show]),[['bowl',0,false],['dice',0,true]]);
  m.dual=false;
  assert.equal(board(D.shareSetup(m.active(),1)).dual,false);
  m.choose('bag',0);m.slots[0].show=true;
  assert.deepEqual(Lab.decodeBoard(D.shareSetup(m.active(),10)),[1,[['bag',[],false]],10]);
});

test('Å velje ei kule endrar berre det synlege utvalet. Ingen trekk frå ei tom skål',()=>{
  const m=board(),s=m.slots[0];
  s.out=0;
  assert.equal(D.inspect(s).model.raw,'1/7');
  m.run([s],1);
  assert.equal(s.data.n,0);
  s.out=7;
  assert.equal(D.inspect(s).model.raw,'2/7');
  s.out=null;
  assert.equal(D.inspect(s).model.raw,'2/8');
  m.run([s],1);
  assert.equal(s.data.n,1);
  s.change([1,0,1,1]);s.out=0;
  assert.equal(D.inspect(s).model,null);
});

test('Førehandsvising, endring og angring gjeld rett serie',()=>{
  const m=board();
  m.compare();m.run(m.active(),10);
  const [a,b]=m.active();
  m.editSlot(1);
  m.edit.draft.change([2,6,2,0]);
  assert.equal(m.edit.draft.model.simple,'1/28');
  assert.equal(b.model.simple,'1/4');
  m.apply();
  assert.equal(m.slots[0],a);
  assert.equal(m.slots[1].data.n,0);
  m.restore();assert.equal(m.slots[1],b);
  m.reset([0,1]);m.restore();
  assert.deepEqual(m.active().map(s=>s.data.n),[10,10]);
  m.editSlot(0);m.apply();
  assert.equal(m.slots[0],a);
  m.reset([1]);m.run(m.active(),10);
  assert.equal(m.undo,null);
});

test('Kvart par tel éin gong. To like kuler krev tilbakelegging',()=>{
  const m=board(),a=m.make(['bowl',[1,1,2,0],false]),b=m.make(['bowl',[1,0,2,1],false]);
  m.run([a,b],100);
  assert.equal(a.data.hits,0);
  assert.equal(b.data.hits,100);
  assert.equal(a.data.traces.length,10);
  for(const [x,y] of a.data.traces)assert.notEqual(x,y);
  for(const [x,y] of b.data.traces)assert.equal(x,y);
  assert.equal(Lab.theory('bowl',[2,6,2,1]).simple,'1/16');
  assert.equal(Lab.theory('bowl',[2,6,2,0]).simple,'1/28');
});

test('Alle para i 6 × 6 og 6 × 8 stemmer med modellen, også endesummane',()=>{
  for(const n of [6,8]){
    const seen=new Set();
    for(let sum=2;sum<=6+n;sum++){
      const pairs=D.markedPairs([n,sum]);
      assert.equal(pairs.length/(6*n),Lab.theory('dice',[n,sum]).p);
      for(const [a,b] of pairs){
        assert.equal(a+b,sum);
        assert.ok(a>=1&&a<=6&&b>=1&&b<=n);
        seen.add(a+'-'+b);
      }
    }
    assert.equal(seen.size,6*n);
  }
  const m=board();
  m.choose('dice',0);
  const s=m.slots[0];
  s.built=[1,1];m.run([s],20);
  assert.equal(s.built,null);
  s.explore(2);
  assert.equal(s.goal,2);
  assert.deepEqual(s.v,[6,7]);
  assert.equal(s.data.n,20);
  assert.equal(s.data.hits,s.data.bins[7]||0);
});

test('Pause, avbrot, gå rett til resultatet og lukk begge visingane',()=>{
  const m=board('tavle',false),s=m.slots[0];
  for(const n of [-1,0,0.1,100001,NaN])m.run([s],n);
  assert.equal(s.data.n,0);
  m.run([s],10);m.pause();m.run([s],1);
  assert.equal(s.data.n,1);
  m.pause();assert.equal(s.data.n,2);
  m.skip();assert.equal(s.data.n,10);assert.equal(m.job,null);
  m.run([s],100000);m.stop();
  assert.ok(s.data.n>10&&s.data.n<100010);
  m.close();
  const count=s.data.n;
  m.run([s],5);assert.equal(s.data.n,count);
});

test('Rørsla får berre det verkelege siste kastet og lagar ingen ekstra kast',()=>{
  for(const reduced of [false,true])for(const id of ['die','dice','coin']){
    const seen=[];
    const m=D.create('tavle-fri',(targets=[])=>targets.forEach(s=>seen.push(s.data.last)),()=>reduced);
    m.choose(id,0);
    const s=m.active()[0];
    m.run([s],1);
    assert.deepEqual(seen,reduced?[]:[s.data.last]);
    seen.length=0;
    m.run([s],100);
    assert.equal(s.data.n,101);
    assert.deepEqual(seen,reduced?[]:[s.data.last]);
    seen.length=0;
    m.run([s],10);
    if(!reduced)m.skip();
    assert.equal(s.data.n,111);
    assert.equal(seen.length,reduced?0:1);
    m.close();
  }
});

test('Alle korte økter har fem steg, rett tidsramme og eigne rundar',()=>{
  for(const id of D.focusIds){
    const t=D.lessons[id],m=board('tavle-okt-'+id);
    assert.equal(m.screen,'class');assert.equal(m.lesson,id);
    assert.equal(t.steps.length,5);
    assert.equal(t.steps.reduce((time,step)=>time+step[1],0),t.time);
    const [a,b]=m.rounds;
    assert.equal(a.id,id);assert.equal(b.id,id);
    m.run([a],1);m.run([a],9);
    assert.equal(a.data.n,10);assert.equal(b.data.n,0);
    assert.equal(m.slots[0].data.n,0);
    m.begin(id);
    assert.equal(m.rounds[0].data.n,0);
  }
});
