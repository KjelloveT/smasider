const test=require('node:test'),assert=require('node:assert/strict');
global.window=global;
require('../../js/vyrdepil-util.js');
for(const name of ['model','experiment','board','walk'])require('../js/'+name+'.js');
const {trial,valid,theory,walkCoordinates,walkGoal,experiment,decodeBoard}=Lab;

test('Kvar av dei 2044 rutene har rett endeplass i begge visingar',()=>{
  for(let n=2;n<=10;n++){
    const hist=Array(n+1).fill(0);
    for(let r=0;r<2**n;r++){
      const path=r.toString(2).padStart(n,'0');
      const right=path.split('1').length-1;
      const x=right-(n-right);
      hist[right]++;
      for(const mode of [0,1]){
        const v=[n,right,mode];
        let i=0;
        const t=trial('walk',v,size=>{
          assert.equal(size,2);
          return Number(path[i++]);
        });
        assert.equal(i,n);
        assert.equal(t.bin,right);
        assert.equal(t.hit,true);
        assert.equal(walkCoordinates(t.turns).at(-1),x);
        assert.equal(walkGoal(v),'Land på plass '+x);
        assert.ok(valid('walk',v));
      }
    }
    for(const [k,num] of hist.entries()){
      const p=num/2**n;
      assert.equal(theory('walk',[n,k,0]).p,p);
      assert.equal(theory('walk',[n,k,1]).p,p);
      assert.equal(num,hist[n-k]);
    }
  }
});
test('Nullpunkt, ytterkant og omveg',()=>{
  assert.equal(theory('walk',[4,2,0]).simple,'3/8');
  assert.equal(theory('walk',[10,5,1]).simple,'63/256');
  assert.equal(theory('walk',[10,0,0]).p,1/1024);
  assert.deepEqual(walkCoordinates([0,1,0,0,1]),[0,-1,0,-1,-2,-1]);
  assert.equal(trial('walk',[5,2,1],()=>1).hit,false);
});
test('Berre gyldige oppsett blir delte',()=>{
  const link=v=>'tavle-'+encodeURIComponent(JSON.stringify([1,[['walk',v,true]],100]));
  for(const v of [[1,0,1],[11,0,0],[3,4,0],[6,-1,0],[4,2,2],[3,2.5,0],[4,1],[4,1,0,0]]){
    assert.ok(!valid('walk',v));
    assert.equal(decodeBoard(link(v)),null);
  }
  assert.deepEqual(decodeBoard(link([7,4,1]))[1],[['walk',[7,4,1],true]]);
});
test('Tavleseriane er uavhengige og tel turar, ikkje steg',()=>{
  const a=experiment('walk',[4,2,0],()=>{}),b=experiment('walk',[6,0,1],()=>{});
  a.run(1000);b.run(20);
  assert.equal(Object.values(a.data.bins).reduce((x,y)=>x+y),1000);
  assert.equal(a.data.hits,a.data.bins[2]||0);
  a.change([4,5,0]);assert.equal(a.data.n,1000);
  a.change([4,0,0]);assert.equal(a.data.n,0);
  assert.equal(b.data.n,20);
});
