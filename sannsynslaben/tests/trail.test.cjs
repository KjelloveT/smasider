const test=require('node:test'),assert=require('node:assert/strict');
global.window=global;
require('../../js/vyrdepil-util.js');
for(const name of ['model','missions','experiment','board','world-lessons','mountain','wheel-lessons','bridge','doors-lessons','stars'])require('../js/'+name+'.js');
const {matchesTarget,missions,worlds,worldSteps,nextMission,afterMission,valid,defaults,decodeBoard,experiment,theory}=Lab;

test('Oppdrag 2.2 vurderer skåla, uavhengig av trekkreglane',()=>{
  for(const count of [1,2])for(const replace of [0,1]){
    assert.ok(matchesTarget('bowl',[2,2,count,replace],[1,2]));
    assert.ok(!matchesTarget('bowl',[3,1,count,replace],[1,2]));
  }
});
test('Seks verder med 32 ulike oppdrag og gyldige startoppsett',()=>{
  assert.equal(worlds.length,6);
  assert.equal(missions.length,32);
  assert.equal(new Set(missions.map(m=>m.name)).size,32);
  assert.deepEqual(worldSteps.map(ids=>ids.length),[7,5,5,5,5,5]);
  assert.deepEqual(worldSteps.flat().sort((a,b)=>a-b),Lab.range(missions.length));
  for(const m of missions)assert.ok(valid(m.id,m.v)&&m.guess);
  for(const m of missions.filter(m=>m.world!==0)){
    assert.ok(m.choices.length>=2&&m.answers.length>=2&&m.why&&m.question&&m.action);
    assert.equal(new Set(m.answers).size,m.answers.length);
  }
});
test('Alle oppdrag utanfor Trekkjeskogen har ei eiga stegvis løysing',()=>{
  const ids=worldSteps.slice(1).flat();
  assert.deepEqual(Object.keys(Lab.worldLessons).map(Number),ids);
  const routed=[];
  Lab.forest=(id,host,finish,mark,build)=>routed.push([id,typeof build]);
  for(const id of ids)Lab.worldLessons[id](id);
  assert.deepEqual(routed,ids.map(id=>[id,'function']));
});
test('Trekkjeskogen får to nye oppdrag utan å endre gamle delingslenkjer eller lagra framgang',()=>{
  assert.deepEqual(worldSteps[0],[0,1,2,3,4,30,31]);
  for(let id=5;id<30;id++){
    assert.equal(missions[id].world,Math.floor(id/5));
    assert.equal(missions[id].number,id%5+1);
  }
  const done=new Set(Lab.range(30));
  assert.equal(nextMission(done),30);
  assert.equal(afterMission(4),'verd-1-6');
  done.add(30);
  assert.equal(nextMission(done),0);
  assert.equal(afterMission(30),'overgang-1');
  assert.equal(afterMission(31),'overgang-1');
  done.add(31);
  assert.equal(nextMission(done),0);
  assert.equal(afterMission(29),'sti');
});
test('Hald fram følgjer heile stien og kan hoppe over einskildoppdrag som er ferdige',()=>{
  const done=new Set([3,30,6]);
  for(const ids of Lab.mainSteps)for(const id of ids){
    if(done.has(id))continue;
    assert.equal(nextMission(done),id);
    assert.equal(nextMission(done,missions[id].world),id);
    done.add(id);
  }
  assert.equal(nextMission(done,1),5);
});
test('Ei valfri øving sperrar aldri den neste verda eller gjer om på lagra oppdragsnummer',()=>{
  assert.deepEqual(Lab.mainSteps.map(ids=>ids.length),[6,5,5,5,5,5]);
  const done=new Set(Lab.mainSteps[0]);
  assert.equal(nextMission(done),5);
  assert.equal(missions[Lab.forestPracticeId].number,7);
  assert.equal(missions[Lab.forestPracticeId].name,'Øv på sannsyn');
  done.add(Lab.forestPracticeId);
  assert.equal(nextMission(done),5);
  for(const [w,ids] of Lab.mainSteps.entries()){
    assert.equal(afterMission(ids.at(-1)),w===5?'sti':'overgang-'+(w+1));
  }
});
test('Utvalde fasitar stemmer med modellen',()=>{
  for(const [i,f] of [[3,'1/15'],[8,'1/6'],[9,'1/8'],[10,'1/3'],[11,'1/2'],[16,'1/17'],[19,'1/15'],[23,'2/3'],[24,'99/100'],[25,'1/6'],[27,'1/10'],[28,'1/5379616']]){
    const {id,v}=missions[i];
    assert.equal(theory(id,v).simple,f);
  }
});
test('Tavleoppsett godtek berre validerte forsøk utan resultat',()=>{
  const parse=data=>decodeBoard('tavle-'+encodeURIComponent(JSON.stringify(data)));
  for(const [id,v] of Object.entries(defaults)){
    const data=[1,[[id,v,false]],100000];
    assert.deepEqual(parse(data),data);
  }
  const a=['coin',[50],true];
  for(const slots of [[],[a,a,a],[['coin',[101],false]],[['bag',[],true]],[['constructor',[],false]],[a.concat('data')]]){
    assert.equal(parse([1,slots,1]),null);
  }
  for(const n of [-1,0,1.5,100001,'10'])assert.equal(parse([1,[a],n]),null);
  assert.equal(decodeBoard('tavle-%'),null);
});
test('To samtidige forsøk har uavhengige seriar og innstillingar',()=>{
  const a=experiment('coin',[100],()=>{}),b=experiment('coin',[0],()=>{});
  a.run(100000);b.run(100000);
  assert.equal(a.data.hits,100000);
  assert.equal(b.data.hits,0);
  a.change([50]);
  assert.equal(a.data.n,0);
  assert.equal(b.data.n,100000);
  assert.deepEqual(b.v,[0]);
});

test('Tavlelenkjer bevarer lotterioppsett og eldre fri taltrekking',()=>{
  const setup=[1,[['numbers',[48,6,2],true],['numbers',[50,5,3],false]],1000];
  const route=data=>'tavle-'+encodeURIComponent(JSON.stringify(data));
  assert.deepEqual(decodeBoard(route(setup)),setup);
  const old=[1,[['numbers',[34,7],false]],10];
  assert.deepEqual(decodeBoard(route(old)),old);
  assert.equal(decodeBoard(route([1,[['numbers',[50,5,1],false]],10])),null);
});
