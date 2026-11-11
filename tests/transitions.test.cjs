const assert=require('node:assert/strict');
const {Journey,routeFor,reveal,families,ease}=require('../transitions.js');
const j=new Journey('field:strata');
j.request('field:dust',{duration:6});assert.equal(j.progress,0);j.tick(2);assert.equal(j.current,'field:strata');assert.ok(Math.abs(j.progress-1/3)<1e-10);
const active=j.active;j.request('field:cells',{duration:4});j.request('image:shards',{duration:3});
assert.equal(j.active,active,'new requests must not replace the live transition');assert.equal(j.pending.to,'image:shards','latest queued request wins');
j.tick(4);assert.equal(j.current,'field:dust');assert.equal(j.active,null);j.tick(.36);assert.equal(j.active.from,'field:dust');assert.equal(j.active.to,'image:shards');
j.tick(3);assert.equal(j.current,'image:shards');assert.equal(j.progress,1);j.reset('field:strata');assert.equal(j.pending,null);
assert.equal(routeFor('field:cells','image:dust'),'corrode');assert.equal(routeFor('field:strata','field:shards'),'reshuffle');assert.equal(routeFor('field:strata','field:dust'),'coalesce');assert.equal(routeFor('field:strata','field:dust','weave'),'weave');
for(const family of Object.values(families))assert.ok(family.styles.length>=2&&new Set(family.styles).size===family.styles.length);
assert.equal(families.complete.styles.length,9);assert.deepEqual(families.spectral.styles,['echo','raster','prism']);
assert.equal(routeFor('field:arc','image:prism'),'reshuffle');assert.equal(routeFor('image:raster','field:prism'),'weave');assert.equal(routeFor('field:relief','image:dust'),'corrode');
for(const kind of ['corrode','weave'])for(const field of [0,.2,.5,.8,1]){
  assert.equal(reveal(0,field,kind),0);assert.equal(reveal(1,field,kind),1);
  let last=0;for(let p=0;p<=1;p+=.001){const value=reveal(p,field,kind);assert.ok(value>=last&&value<=1);last=value;}
}
assert.ok(ease(.001)<1e-7&&1-ease(.999)<1e-7,'endpoint easing must have no hard start/stop');
console.log('PASS: live handoffs, duration, queued selection, reset, pair-aware routes and continuous masks.');
