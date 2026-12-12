const assert = require('node:assert/strict');
const {encode} = require('../pendant.js');
const rgba = new Uint8Array(240*240*4);
const set = (x,y,p) => rgba.set([...p,255],4*(240*y+x));
set(0,0,[11,22,33]);
set(239,0,[44,55,66]);
set(0,239,[77,88,99]);
set(239,239,[100,101,102]);
const bmp=Buffer.from(encode(rgba));
assert.equal(bmp.toString('ascii',0,2),'BM');
assert.equal(bmp.length,172854);
for (const [off,val] of [[2,bmp.length],[10,54],[14,40],[18,240],[22,240],[30,0],[34,172800]]) {
  assert.equal(bmp.readUInt32LE(off), val);
}
assert.equal(bmp.readUInt16LE(26),1);
assert.equal(bmp.readUInt16LE(28),24);
for (const [off,expected] of [[54,[99,88,77]],[771,[102,101,100]],[bmp.length-720,[33,22,11]],[bmp.length-3,[66,55,44]]]) {
  assert.deepEqual([...bmp.subarray(off,off+3)],expected);
}
assert.throws(()=>encode([]),RangeError);
console.log('Pendant frame verified: 240x240, 24-bit BMP, correct orientation and BGR channels.');
const {quantize,stripOffset}=require('../pendant.js');
const pixels=new Uint8ClampedArray(240*240*4);
for (const i of [0,4,960,964]) pixels.set([106,48,13,255],i);
pixels.set([20,21,19,255],8);
quantize(pixels);
assert.deepEqual([...pixels.slice(0,12)],[102,51,51,255,102,51,0,255,20,20,20,255]);
assert.deepEqual([...pixels.slice(960,968)],[102,51,0,255,102,51,0,255]);
assert.throws(()=>quantize([]),RangeError);
const f={bass:1,kick:1,mid:1,snare:1,high:1,hat:1};
// Generated from firmware/entropy.py splice() with all levels/pulses at one.
for(const [phase,expected] of [
  [0,[10,27,-9,2,31,26,-33,-28,9,19,-31,-25]],
  [64,[23,32,-14,-10,13,9,-44,-31,16,33,-12,-8]]
]){
  assert.deepEqual(Array.from({length:12},(_,i)=>stripOffset(phase,i,f)),expected);
}
console.log('Splice preview verified: ramp, dither and horizontal motion.');
