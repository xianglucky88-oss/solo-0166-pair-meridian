import assert from 'node:assert/strict';
import {objective,denseReference,finiteDifference,compareBatches} from '../src/index.js';
const row=(id,vector,weight)=>({id,vector,weight});
const input={shards:[{name:'west',left:[row('u',[1,2,3],2),row('v',[2,1,1])],right:[row('b',[2,2,1])]},
  {name:'north',left:[row('w',[-1,2,2],0)],right:[row('a',[1,1,3]),row('c',[1,0,2]), row('d',[-1,1,0])]}],
  positives:[['u','a'],['u','b'],['v','c']],exclusions:[['v','d']]};
const close=(a,b,eps=1e-10)=>assert.ok(Math.abs(a-b)<eps,`${a} not close to ${b}`);
const flat=(report,side)=>Object.fromEntries(report.gradients.flatMap(s=>s[side]).map(x=>[x.id,x.gradient]));
const demos={
  reference(){const result=objective(input,{tileSize:1});close(result.loss,denseReference(input).loss);return result;},
  order(){const a=objective(input,{tileSize:1}), b=objective({...input,shards:[...input.shards].reverse()},{tileSize:64});
    const change=compareBatches(a,b);close(change.loss,0);close(change.left.max,0);close(change.right.max,0);for(const side of ['left','right'])for(const [id,g] of Object.entries(flat(a,side)))g.forEach((v,k)=>close(v,flat(b,side)[id][k]));return a.pairEvaluations;},
  gradients(){const result=objective(input);for(const side of ['left','right'])for(const [id,g] of Object.entries(flat(result,side)))g.forEach((v,axis)=>close(v,finiteDifference(input,{side,id,axis}),2e-8));return '21 coordinates agree';},
  ownership(){const result=objective(input,{rightFraction:0});assert.ok(flat(result,'right').d.some(g=>g!==0));assert.equal(result.right.loss,null);assert.equal(result.left.skipped,1);return result.gradients;},
  masks(){assert.throws(()=>objective({...input,exclusions:[['u','a']]}),/Excluded positive/);assert.throws(()=>objective({...input,positives:[['u','absent']]}),/absent/);return 'invalid pairing rejected before calculation';},
  saturated(){const result=objective(input,{temperature:1e-6});assert.ok(Number.isFinite(result.loss));close(result.loss,denseReference(input,{temperature:1e-6}).loss,1e-8);return result.loss;},
};
console.log(JSON.stringify(demos[process.argv[2]]()));
