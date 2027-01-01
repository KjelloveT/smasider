// SPDX-License-Identifier: GPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,uci} from '../js/game.mjs';
import {lessons} from '../js/lessons.mjs';
import {Exercise} from '../js/exercises.mjs';
import {course,checks,example,defence} from '../js/progresjon.mjs';
import {extend,Practice} from '../js/scenarios.mjs';
import {deeperPositions} from '../js/training.mjs';
import {frame} from '../js/gambit.mjs';
import {repertoire} from '../js/opening-repertoire.mjs';

test('40 døme og nye situasjonar, utan automatisk godkjenning',()=>{
  assert.deepEqual([5,13,19,24,32,35,37,39].map(i=>lessons[i].id),Object.keys(checks));
  for(const item of lessons){
    const {rule,task}=course(item);
    assert(rule.length>20,item.id);
    assert.notEqual(item.prompt,task.prompt);
    for(const part of [item,task]){
      const ex=new Exercise(part);
      ex.flipped=true;
      if(part===item){
        ex.rule=rule;
        assert(example(ex,1).text);
        assert(example(ex,2).text);
      }
      for(let i=0;i<5;i++) assert(ex.help(),item.id);
      assert(!ex.done && !ex.found.size && !ex.game?.line.length);
      if(part.diagram){
        for(const square of part.squares){
          assert.match(square,/^[a-h][1-8]$/);
          assert.notEqual(part.diagram[square]?.color,'w');
          ex.choose(square);
        }
      } else {
        const moves=ex.answers();
        assert(moves.length,item.id);
        if(!['mate','escape','playable'].includes(part.goal[0])) assert.deepEqual(moves.sort(),[...part.goal].sort());
        for(const code of moves){
          const game=new Game(ex.game.start);
          assert(game.move(code));
          if(part.goal[0]==='mate') assert(game.chess.isCheckmate());
          if(part.goal[0]==='escape') assert(game.legal.length && game.line.at(-1).piece==='q');
        }
        ex.move(moves[0]);
        if(ex.follow) ex.move(ex.follow);
      }
      assert(ex.done,item.id);
    }
  }
});
test('Gaffel mot alle svar og bonden som endrar planen',()=>{
  const first=lessons.find(l=>l.id==='gaffel');
  for(const item of [first,course(first).task]){
    const replies=new Set();
    for(let i=0;i<7;i++){
      const ex=new Exercise(item);
      ex.rule=course(first).rule;
      ex.move(item.goal[0]);
      assert(!ex.done);
      replies.add(uci(ex.game.line[1]));
      assert(ex.game.legal.some(m=>uci(m)===ex.follow));
      ex.move(ex.follow);
      assert(ex.done && ex.game.line.at(-1).captured==='r' && ex.game.chess.isInsufficientMaterial());
    }
    assert.equal(replies.size,7);
  }
  const test=new Exercise(first);
  test.rule=course(first).rule;
  assert.match(test.move('e3d5'),/ikkje tårnet/);
  const ex=new Exercise(defence);
  assert(ex.game.chess.isCheck());
  assert.deepEqual(ex.game.legal.filter(m=>m.captured).map(uci),['g6f5']);
  ex.move('g6f5');
  assert(ex.done && !ex.game.chess.isCheck());
});
test('Ti innleiingar held fram etter alle dei opphavlege svara',()=>{
  for(const l of deeperPositions){
    const item=extend(l);
    assert.deepEqual(new Set(item.paths.map(p=>p[0])),new Set(l.goal));
    for(const path of item.paths){
      const ex=new Practice(item);
      ex.routes=[path];
      const g=new Game(item.fen);
      for(const [i,m] of path.entries()){
        assert(g.move(m),item.id+' '+m);
        if(i%2===0) ex.move(m);
      }
      assert(ex.done);
      assert.equal(ex.game.chess.fen(),g.chess.fen());
    }
  }
});
test('Alle 280 liner kan visast stegvis med pil og forklaring',()=>{
  let count=0;
  for(const e of repertoire) for(const line of e.lines){
    const moves=[...e.start,...line.moves];
    for(let i=1;i<=moves.length;i++){
      const f=frame(e,line,i);
      assert(f.why?.length>10,e.id);
      assert.equal(f.arrow.join(''),moves[i-1]);
      assert.equal(f.game.line.length,i);
    }
    count++;
  }
  assert.equal(count,280);
});

test('Eit trygt val, alle fluktruter og to slag på same rute',()=>{
  const task=id=>new Exercise(course(lessons.find(l=>l.id===id)).task);
  const safe=task('slutt-unnga-patt');
  assert.match(safe.move('b6a7'),/ta dronninga/);
  assert(!safe.done);
  for(const code of safe.answers()){
    const g=safe.game.at(0);
    g.move(code);
    assert(g.legal.length && !g.legal.some(m=>m.captured==='q'));
  }
  assert.deepEqual(new Set(task('uverna').answers()),new Set(['g2b2','a1b2']));
  for(const item of deeperPositions.filter(l=>l.id.startsWith('bakre-rad'))){
    const plan=extend(item);
    assert.equal(plan.paths.length,6);
    for(const path of plan.paths){
      const g=new Game(item.fen);
      g.move(path[0]);g.move(path[1]);
      assert(g.chess.isCheck());
      assert.deepEqual(g.legal.map(uci),[path[2]]);
    }
  }
});
