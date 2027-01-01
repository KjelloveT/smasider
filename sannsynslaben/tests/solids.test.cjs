const test=require('node:test');
const assert=require('node:assert/strict');
global.Lab={};
require('../js/solids.js');
const {six,eight,pips,pose}=Lab.solids;
const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' ≠ '+b);

test('Terningauga er eintydige og motståande sider har sum sju',()=>{
  for(const [i,n] of six.entries()){
    const side=i+1;
    assert.equal(pips[side].length,side);
    assert.equal(new Set(pips[side]).size,side);
    assert.ok(pips[side].every(pos=>pos>=0&&pos<9));
    assert.equal(dot(n,six[6-side]),-1);
    assert.equal(six.filter(v=>dot(n,v)===0).length,4);
  }
});
for(const shape of [six,eight]){
  const count=shape.length;
  test(count+' sider – fast geometri i heile rørsla og rett resultat øvst',()=>{
    for(const [i,n] of shape.entries())for(const blue of [false,true]){
      for(const t of [0,.15,.4,.63,.8,1]){
        const rotate=pose(i+1,count,t,blue);
        const faces=shape.map(rotate);
        for(const [j,f] of faces.entries()){
          close(dot(f,faces[i]),dot(n,shape[j]));
          close(dot(f,faces[count-1-j]),-dot(f,f));
        }
        if(t===1)close(faces[i][1],-Math.hypot(...n));
      }
    }
  });
}
