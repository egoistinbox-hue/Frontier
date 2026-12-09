import fs from 'node:fs';
const buf = fs.readFileSync('public/hyena.bin');
const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
let o = 0;
const str = (n) => { const s = buf.toString('ascii', o, o+n); o += n; return s; };
console.log('magic', str(4));
const pc = dv.getUint32(o, true); o += 4;
console.log('parts', pc);
for (let i = 0; i < pc; i++) {
  const nl = dv.getUint8(o); o += 1;
  const name = str(nl);
  const mat = dv.getUint8(o); o += 1;
  const vc = dv.getUint32(o, true); o += 4;
  const ic = dv.getUint32(o, true); o += 4;
  const p = new Float32Array(buf.buffer.slice(buf.byteOffset + o, buf.byteOffset + o + vc * 12)); o += vc * 12;
  const n = new Float32Array(buf.buffer.slice(buf.byteOffset + o, buf.byteOffset + o + vc * 12)); o += vc * 12;
  let ao = null;
  if (mat === 0) { ao = new Uint8Array(buf.buffer.slice(buf.byteOffset + o, buf.byteOffset + o + vc)); o += vc; }
  const idx = new Uint32Array(buf.buffer.slice(buf.byteOffset + o, buf.byteOffset + o + ic * 4)); o += ic * 4;
  let mn = [9,9,9], mx = [-9,-9,-9];
  for (let k = 0; k < vc*3; k++) for (let a=0;a<3;a++){}
  for (let v = 0; v < Math.min(vc,50000); v++) for (let a=0;a<3;a++){ mn[a]=Math.min(mn[a],p[v*3+a]); mx[a]=Math.max(mx[a],p[v*3+a]); }
  let bad = 0; for (let k = 0; k < ic; k++) if (idx[k] >= vc) bad++;
  const aoMean = ao ? (ao.reduce((a,b)=>a+b,0)/ao.length/255).toFixed(2) : 'n/a';
  console.log(name.padEnd(9), 'mat', mat, 'verts', vc, 'tris', ic/3, 'aoMean', aoMean, 'idxOK', bad===0, 'bounds', mn.map(v=>v.toFixed(2)).join(','), mx.map(v=>v.toFixed(2)).join(','));
}
console.log('bytes consumed', o, 'of', buf.length);
