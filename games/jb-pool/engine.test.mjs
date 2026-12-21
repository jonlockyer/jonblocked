import {test} from "node:test";
import assert from "node:assert/strict";
import {active,drillAt,drillCount,finish,hit,moving,plan,rack,simulate,targets} from "./engine.mjs";

function run(balls,angle,power,spin){
  const shot=hit(balls,angle,power,spin);
  for(let i=0;i<2400&&moving(balls);i++)simulate(balls,shot,1/240);
  assert.equal(moving(balls),false);
  return shot;
}
test("replaying a break reproduces every position and pocket",()=>{
  const a=rack(),b=structuredClone(a);
  const spin={x:.4,y:-.5};
  const first=run(a,0,135,spin);
  assert.equal(first.first,1);
  assert.deepEqual(run(b,0,135,spin),first);
  assert.deepEqual(a,b);
  assert.equal(targets(a,null).some(b=>b.id===8),false);
});
test("draw, stun and follow separate after the same straight hit",()=>{
  function cue(y){
    const balls=rack().slice(0,2);
    balls[0].x=504;
    const shot=hit(balls,0,45,{x:0,y});
    for(let i=0;i<100;i++)simulate(balls,shot,1/240);
    return balls[0].vx;
  }
  assert.ok(cue(1)<0);
  assert.equal(cue(0),0);
  assert.ok(cue(-1)>0);
});
test("opposite sides of cue contact reverse cushion deflection",()=>{
  for(const x of [-1,1]){
    const balls=rack().slice(0,1);
    balls[0].x=794;
    const shot=hit(balls,0,40,{x,y:0});
    for(let i=0;i<60;i++)simulate(balls,shot,1/240);
    assert.ok(balls[0].vx<0&&balls[0].vy*x>0);
  }
});
test("every drill can be cleared without a scratch",()=>{
  for(let i=0;i<drillCount;i++){
    const {balls}=drillAt(i);
    for(let n=1;n<balls.length;n++){
      const {angle,power}=plan(balls,active(balls).slice(1),"master",()=>.5);
      const shot=run(balls,angle,power);
      assert.equal(shot.potted.includes(0),false);
    }
    assert.deepEqual(active(balls).map(b=>b.id),[0]);
  }
});
test("open break, groups, fouls and the final eight",()=>{
  const groups=[null,null];
  function play(first,potted,legal,opening=false){
    return finish({first,potted,rail:false},{opening,groups,turn:0,legal});
  }
  assert.equal(play(1,[8,3],[1],true).respotted,true);
  assert.deepEqual(groups,[null,null]);
  assert.equal(play(10,[10],[10]).again,true);
  assert.deepEqual(groups,["stripes","solids"]);
  assert.equal(play(2,[3],[11]).foul,"Wrong ball first");
  assert.ok(play(11,[],[11]).foul);
  assert.equal(play(11,[8],[11]).winner,1);
  assert.equal(play(8,[8,0],[8]).winner,1);
  assert.equal(play(8,[8],[8]).winner,0);
});
