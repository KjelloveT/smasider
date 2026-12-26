const test=require('node:test'),assert=require('node:assert/strict');
global.window=global;
require('../../js/vyrdepil-util.js');
for(const name of ['model','missions','experiment','board'])require('../js/'+name+'.js');
const {matchesTarget,missions,worlds,valid,defaults,decodeBoard,experiment,theory}=Lab;

test('Oppdrag 2.2 vurderer skåla, uavhengig av trekkreglane',()=>{
  for(const count of [1,2])for(const replace of [0,1]){
    assert.ok(matchesTarget('bowl',[2,2,count,replace],[1,2]));
    assert.ok(!matchesTarget('bowl',[3,1,count,replace],[1,2]));
  }
});
test('Seks verder med fem ulike oppdrag og gyldige startoppsett',()=>{
  assert.equal(worlds.length,6);
  assert.equal(missions.length,30);
  assert.equal(new Set(missions.map(m=>m.name)).size,30);
  for(const m of missions)assert.ok(valid(m.id,m.v)&&m.guess);
  for(const m of missions.slice(5)){
    assert.ok(m.choices.length>=2&&m.answers.length>=2&&m.why&&m.question&&m.action);
    assert.equal(new Set(m.answers).size,m.answers.length);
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
