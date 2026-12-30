const test=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
require('../../js/vyrdepil-util.js');
for(const file of ['model','missions','paths-model','experiment','board','desk-state','desk-library',
  'desk-investigate','desk-chance','desk-order','desk-courses'])require('../js/'+file+'.js');

const D=Lab.desk;
const board=id=>D.create('tavle-okt-'+id,()=>{},()=>true);

test('Alle elleve forsøka har eiga femstegsøkt, tidsplan og direkteinngang',()=>{
  assert.deepEqual([...D.lessonIds].sort(),Object.keys(Lab.names).sort());
  for(const id of D.lessonIds){
    const t=D.lessons[id],m=board(id);
    assert.equal(t.steps.length,5);
    assert.equal(t.steps.reduce((sum,x)=>sum+x[1],0),t.time,id);
    assert.equal(m.screen,'class');
    assert.equal(m.rounds[0].id,id);
    assert.equal(m.rounds[0].data.n,0);
    assert.equal(m.answer,false);
    assert.equal(m.guess,null);
    for(const key of ['adapt','deep','pit','reply','facts'])assert(t[key].length>15,id+' '+key);
    for(const step of t.steps)assert(step[2]&&step[3]&&step[4]);
    if(D.focusIds.includes(id))continue;
    assert(Lab.valid(id,t.values),id);
    assert(t.tasks.length>=2);
    for(const key of t.tasks){
      assert(typeof key==='number'?Lab.missions[key-1]:Lab.paths.parse('tur-'+key+'-1'),id+' '+key);
    }
    const [answers,index,why]=t.exit;
    assert.equal(answers.length,new Set(answers).size);
    assert(answers[index]&&why);
    assert(D.stations[id].work&&D.stations[id].math);
    assert(!t.guess||t.conclusion);
  }
});

test('Øktene kan byggje opp ein heil serie frå eitt forsøk. Frie seriar blir ikkje endra',()=>{
  for(const id of Object.keys(D.stations)){
    const m=board(id),s=m.rounds[0],t=D.lessons[id];
    m.run([s],1);
    m.run([s],t.count-1);
    assert.equal(s.data.n,t.count,id);
    if(id==='wheel'){
      assert.equal(s.data.traces.length,10);
      assert.equal(s.data.traces.at(-1),s.data.last.bin);
      assert.equal(s.data.hits,s.data.bins[0]||0);
      assert.deepEqual(D.tally([0,0,1,1,1,1,2,2]),[2,4,2]);
    }
    s.study.found=['eige val'];
    assert.equal(m.slots[0].data.n,0);
    m.begin(id);
    assert.deepEqual(m.rounds[0].study,{});
    assert.equal(m.rounds[0].data.n,0);
    assert.deepEqual(t.values,s.v);
  }
});

test('Kron og mynt i to kast, også for skeiv mynt og ytterpunkta',()=>{
  for(const n of [0,1,25,50,75,99,100]){
    const pairs=D.coinPairs(n);
    assert.deepEqual(pairs.map(p=>p.hit),[true,true,true,false]);
    const weight=list=>list.reduce((sum,p)=>sum+p.weight,0);
    assert.equal(weight(pairs),10000);
    assert.equal(weight(pairs.filter(p=>p.hit)),10000-(100-n)**2);
  }
});

test('Same pose gjennom begge seriane. Ny pose og angre tek vare på førre forsøk',()=>{
  const m=board('bag'),s=m.rounds[0],secret=s.secret;
  s.estimate=4;
  m.run([s],10);
  s.estimate=6;
  m.run([s],90);
  assert.equal(s.data.n,100);
  assert.equal(s.study.first,4);
  assert.equal(s.params[0],secret);
  assert.equal(s.model.p,secret/10);
  m.choose('bag',0);
  const before=m.slots[0];
  m.run([before],10);
  assert.equal(before.study.first,undefined);
  m.preset(0,[]);
  assert.notEqual(m.slots[0],before);
  m.restore();
  assert.equal(m.slots[0],before);
  assert.equal(before.data.n,10);
});

test('Førstevalet og begge dørstrategiane høyrer til same runde',()=>{
  for(const swap of [true,false])for(const n of [3,10,100]){
    const m=board('monty'),s=m.make(['monty',[n],false]);
    s.pick(n-1);
    const doors=s.pending;
    m.run([s],10);
    assert.equal(s.data.n,0);
    s.finish(swap);
    assert.equal(s.data.n,1);
    assert.equal(s.data.last,s.played.round);
    assert.equal(s.played.swap,swap);
    assert.equal(s.won,swap===(doors.first!==doors.prize));
    assert.equal(s.data.hits,Number(doors.first!==doors.prize));
    assert.equal(s.model.p,(n-1)/n);
  }
});

test('Rekkjefølgja skil to kortrekkjer, men ikkje to talutval',()=>{
  for(const [id,n] of [['shuffle',6],['numbers',10]]){
    const rows=D.options(id);
    assert.equal(rows.length,n);
    assert.equal(new Set(rows.map(row=>D.outcomeKey(id,row))).size,n);
    for(const row of rows){
      assert.equal(row.length,new Set(row).size);
      assert.equal(D.outcomeKey(id,row)===D.outcomeKey(id,[...row].reverse()),id==='numbers');
    }
    assert.equal(board(id).rounds[0].model.p,1/n);
  }
});

test('Fasitane i klasseøktene stemmer med modellane og nye døme',()=>{
  const answers={coin:'3 av 4',wheel:'3',bag:'Om lag 6',cards:'13 av 51',monty:'9 av 10',walk:'2 av 4',shuffle:'24',numbers:'15'};
  for(const [id,answer] of Object.entries(answers)){
    const [options,key]=D.lessons[id].exit;
    assert.equal(options[key],answer);
  }
  assert.equal(board('cards').rounds[0].model.simple,'1/17');
  assert.equal(board('walk').rounds[0].model.simple,'3/8');
  assert.equal(D.traceCode([0,1,1,0]),'VHHV');
  assert.equal(board('wheel').rounds[0].model.simple,'1/2');
  assert.equal(Lab.theory('walk',[2,1,1]).raw,'2/4');
  assert.equal(Lab.theory('shuffle',[4]).raw,'1/24');
  assert.equal(Lab.theory('numbers',[6,2]).raw,'1/15');
});
