// SPDX-License-Identifier: GPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../js/game.mjs';
import {readProgress} from '../js/progress.mjs';
import {makeRound,remaining} from '../js/exercises.mjs';
import {scenarios,Practice} from '../js/scenarios.mjs';
import {frame,branches} from '../js/gambit.mjs';
import {mateTree} from '../js/study.mjs';
import {repertoire} from '../js/opening-repertoire.mjs';
import {evidenceFor} from '../js/opening-workshop.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
test('Alle teoristeg har lovleg stilling, forklaring og rett pil',()=>{
  const e=repertoire.find(e=>e.id==='dronninggambit');
  const lines=evidenceFor(e,read('opningar'));
  assert.equal(lines.length,33);
  assert.deepEqual(new Set(lines.map(l=>l.moves[1])),new Set(branches.map(b=>b[0])));
  for(const line of lines){
    assert(line.reference);
    const path=[...e.start,...line.moves];
    for(let i=1;i<=path.length;i++){
      const f=frame(e,line,i);
      assert(f.why.length>10);
      assert.equal(f.arrow.join(''),path[i-1]);
      if(i===4 && path[3]==='c7c6') assert(f.game.chess.attackers('d5','b').includes('c6'));
      if(i===4 && path[3]==='d5c4') assert.equal(f.game.line.at(-1).captured,'p');
    }
  }
});
test('Planar, motspel og alle mattløysingar',()=>{
  assert.equal(scenarios.length,12);
  for(const item of scenarios){
    for(const path of item.paths){
      const practice=new Practice(item);
      practice.routes=[path];
      assert.equal(path.length,item.steps.length*2-1);
      const game=new Game(item.fen);
      for(const [i,m] of path.entries()){
        assert(game.move(m),item.id+' '+m);
        if(i%2===0){assert(practice.prompt);assert(practice.answers().includes(m));assert(practice.move(m));}
      }
      assert(practice.done);
      assert.equal(game.chess.fen(),practice.game.chess.fen());
    }
    if(['plan-tarn','plan-dronning'].includes(item.id)){
      const tree=mateTree(new Game(item.fen).chess,3);
      const paths=Object.entries(tree).flatMap(([m,n])=>Object.entries(n).flatMap(([r,a])=>Object.keys(a).map(k=>[m,r,k].join(' '))));
      assert.deepEqual(paths.sort(),item.paths.map(p=>p.join(' ')).sort());
    }
  }
});
test('Heile utvalet utan repetisjon, alle nivå, 30 108 lagra resultat',()=>{
  const items=['notter','notter-ekstra',...['temapakkar','taktikkpakkar'].flatMap(n=>read(n).packs.map(p=>p.id))].flatMap(n=>read(n).puzzles);
  const done=readProgress({a1:2,...Object.fromEntries(items.map(p=>[p.id,1]))});
  assert.equal(Object.keys(done).length,30109);
  const seen=new Set();
  for(const side of ['w','b'])for(const level of ['start','mid','deep']){
    const pool=makeRound(items,0,side,done,level);
    for(const p of pool){
      assert.equal(p.fen.split(' ')[1],side);
      assert.equal(p.rating<1000?'start':p.rating<1600?'mid':'deep',level);
      assert(!seen.has(p.id));seen.add(p.id);
    }
    const ids=pool.map(p=>p.id);
    assert.equal(remaining(pool,{seen:ids}).length,0);
    assert.equal(remaining(pool,{seen:ids.slice(0,13),current:ids[15]})[0].id,ids[15]);
  }
  assert.equal(seen.size,30108);
});

test('Sluttmåla held i kvar grein, også etter gjenslag',()=>{
  for(const item of scenarios) for(const path of item.paths) {
    const g=new Game(item.fen);
    for (const [i,code] of path.entries()) {
      assert(g.move(code));
      if(item.id==='plan-byte' && i===3) assert(g.chess.isCheck()&&!g.chess.isCheckmate());
    }
    const c=g.chess;
    const covers=(from,to,side='w')=>c.attackers(to,side).includes(from);
    switch(item.id){
      case 'plan-byte':
        assert(!c.isCheck() && c.get('d1').type==='n');
        assert(!c.board().flat().some(p=>p?.type==='r'));break;
      case 'plan-inn':
        assert(covers('c2','b1'));assert(g.move('b2b1q'));assert(g.move('c2b1'));break;
      case 'plan-folgje':assert(covers('b7','c8'));
      case 'plan-kvadrat':assert('qr'.includes(c.get('c8').type)&&!g.result);break;
      case 'plan-opposisjon':assert(covers('f7','e6')&&covers('f7','e8'));break;
      case 'plan-dronning':case 'plan-tarn':assert(c.isCheckmate());break;
      case 'plan-sentrum':assert(covers('f3','e5')||covers('c3','d5'));break;
      case 'plan-ly':assert(c.get('g1').type==='k'&&c.get('f1').type==='r');break;
      case 'plan-svart':assert(covers('c6','e5','b')&&covers('f6','e4','b'));break;
      case 'plan-line':assert(covers('d7','b7')&&covers('d7','f7'));break;
      case 'plan-gaffel':assert(c.get('h7').type==='n'&&g.line.at(-1).captured==='r');break;
      default:assert.fail(item.id);
    }
  }
});
