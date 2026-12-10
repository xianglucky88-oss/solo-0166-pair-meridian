import assert from 'node:assert/strict';
import {objective,denseReference,finiteDifference,compareBatches,checkCoordinate} from '../src/index.js';
const row=(id,vector,weight)=>({id,vector,weight});
const input={shards:[{name:'west',left:[row('u',[1,2,3],2),row('v',[2,1,1])],right:[row('b',[2,2,1])]},
  {name:'north',left:[row('w',[-1,2,2],0)],right:[row('a',[1,1,3]),row('c',[1,0,2]), row('d',[-1,1,0])]}],
  positives:[['u','a'],['u','b'],['v','c']],exclusions:[['v','d']]};
const close=(a,b,eps=1e-10)=>assert.ok(Math.abs(a-b)<eps,`${a} not close to ${b}`);
const flat=(report,side)=>Object.fromEntries(report.gradients.flatMap(s=>s[side]).map(x=>[x.id,x.gradient]));

// Coordinate-level independent check of one tower/sample/axis against the full
// dense batch loss. Exercises the large-coordinate collapse, the saturated
// exact-zero case and shard-order identity stability.
const probeDemo=()=>{
  const analytic=flat(objective(input),'left');
  const normal=checkCoordinate(input,{side:'left',id:'u',axis:1},1e-5);
  assert.equal(normal.status,'verified');
  assert.equal(normal.lossesEqual,false);
  close(normal.rate,analytic.u[1],2e-8);
  assert.notEqual(normal.minusCoordinate,input.shards[0].left[0].vector[1]);
  assert.notEqual(normal.plusCoordinate,input.shards[0].left[0].vector[1]);

  const edge={shards:[{name:'edge',left:[
    row('big',[1e12,1,0]), row('sat',[5,0,0]), row('plain',[1,2,3]),
  ],right:[row('r1',[1,0,0]),row('r2',[0,1,0]),row('r3',[0,0,1])]}],
    positives:[['big','r2'],['sat','r1'],['plain','r1'],['plain','r2']]};

  // The caller amplitude is an upper bound: 1e-5 is below the float spacing
  // at coordinate 1e12, so both sides collapse to the original value and the
  // checker must report unverifiable instead of a false zero.
  const tight=checkCoordinate(edge,{side:'left',id:'big',axis:0},1e-5);
  assert.equal(tight.status,'unverifiable');
  assert.equal(tight.rate,null);
  assert.equal(tight.reasons.minus,'coordinate-unchanged');
  assert.equal(tight.reasons.plus,'coordinate-unchanged');
  assert.throws(()=>finiteDifference(edge,{side:'left',id:'big',axis:0},{},1e-5),/Cannot verify/);

  // A bound large enough to reach distinct representable coordinates verifies
  // and rates the change by the actual reached span.
  const wide=checkCoordinate(edge,{side:'left',id:'big',axis:0},1e-2);
  assert.equal(wide.status,'verified');
  assert.notEqual(wide.minusCoordinate,1e12);
  assert.notEqual(wide.plusCoordinate,1e12);
  assert.equal(wide.rate,(wide.lossPlus-wide.lossMinus)/wide.span);

  // Axis-aligned saturated coordinate: both probes move the raw number but the
  // L2-normalized direction is identical, so the losses are exactly equal and
  // the verified rate is genuinely zero (distinct from the collapse case).
  const saturated=checkCoordinate(edge,{side:'left',id:'sat',axis:0},1e-5);
  assert.equal(saturated.status,'verified');
  assert.equal(saturated.lossesEqual,true);
  assert.equal(saturated.changeKind,'exact-equal-losses');
  assert.equal(saturated.rate,0);
  const tangential=checkCoordinate(edge,{side:'left',id:'sat',axis:1},1e-5);
  assert.equal(tangential.lossesEqual,false);

  // Reorder rows/shards: the check still binds to the same identity sample.
  const reordered={...edge,shards:[{name:'edge',
    left:[...edge.shards[0].left].reverse(),right:[...edge.shards[0].right].reverse()}]};
  const first=checkCoordinate(edge,{side:'left',id:'plain',axis:1},1e-5);
  const again=checkCoordinate(reordered,{side:'left',id:'plain',axis:1},1e-5);
  assert.equal(again.target.id,'plain');
  assert.equal(again.shard,'edge');
  assert.equal(again.originalCoordinate,first.originalCoordinate);
  assert.equal(again.minusCoordinate,first.minusCoordinate);
  assert.equal(again.plusCoordinate,first.plusCoordinate);
  close(again.rate,first.rate,1e-9);

  // Ordinary numeric calls keep returning a number.
  assert.equal(typeof finiteDifference(input,{side:'right',id:'c',axis:0}),'number');

  return {
    normal:{rate:normal.rate,minusCoordinate:normal.minusCoordinate,plusCoordinate:normal.plusCoordinate},
    largeTight:{status:tight.status,reasons:tight.reasons},
    largeWide:{status:wide.status,minusCoordinate:wide.minusCoordinate,plusCoordinate:wide.plusCoordinate,rate:wide.rate,lossesEqual:wide.lossesEqual},
    saturated:{status:saturated.status,lossesEqual:saturated.lossesEqual,rate:saturated.rate,minusCoordinate:saturated.minusCoordinate,plusCoordinate:saturated.plusCoordinate},
    order:{sample:again.target.id,rateDelta:Math.abs(again.rate-first.rate)},
  };
};

const demos={
  reference(){const result=objective(input,{tileSize:1});close(result.loss,denseReference(input).loss);return result;},
  order(){const a=objective(input,{tileSize:1}), b=objective({...input,shards:[...input.shards].reverse()},{tileSize:64});
    const change=compareBatches(a,b);close(change.loss,0);close(change.left.max,0);close(change.right.max,0);for(const side of ['left','right'])for(const [id,g] of Object.entries(flat(a,side)))g.forEach((v,k)=>close(v,flat(b,side)[id][k]));return a.pairEvaluations;},
  gradients(){const result=objective(input);for(const side of ['left','right'])for(const [id,g] of Object.entries(flat(result,side)))g.forEach((v,axis)=>close(v,finiteDifference(input,{side,id,axis}),2e-8));return '21 coordinates agree';},
  ownership(){const result=objective(input,{rightFraction:0});assert.ok(flat(result,'right').d.some(g=>g!==0));assert.equal(result.right.loss,null);assert.equal(result.left.skipped,1);return result.gradients;},
  masks(){assert.throws(()=>objective({...input,exclusions:[['u','a']]}),/Excluded positive/);assert.throws(()=>objective({...input,positives:[['u','absent']]}),/absent/);return 'invalid pairing rejected before calculation';},
  saturated(){const result=objective(input,{temperature:1e-6});assert.ok(Number.isFinite(result.loss));close(result.loss,denseReference(input,{temperature:1e-6}).loss,1e-8);return result.loss;},
  probe:probeDemo,
  coordinate:probeDemo,
  'coordinate-check':probeDemo,
  'gradient-probe':probeDemo,
};
console.log(JSON.stringify(demos[process.argv[2]]()));
