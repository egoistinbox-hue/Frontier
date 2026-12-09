// Loader for the baked .bin produced by tools/bake.mjs
export async function loadHyena(url = '/hyena.bin') {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`failed to fetch ${url}: ${res.status}`);
  const buf = await res.arrayBuffer();
  const dv = new DataView(buf);
  let o = 0;
  const u8 = () => dv.getUint8(o++);
  const u32 = () => {
    const v = dv.getUint32(o, true);
    o += 4;
    return v;
  };
  const ascii = (n) => {
    let s = '';
    for (let i = 0; i < n; i++) s += String.fromCharCode(dv.getUint8(o + i));
    o += n;
    return s;
  };
  const magic = ascii(4);
  if (magic !== 'HYN1') throw new Error('bad asset magic');
  const count = u32();
  const parts = [];
  const MATS = ['skin', 'eye', 'lid', 'nose', 'claw', 'whisker'];
  for (let p = 0; p < count; p++) {
    const nameLen = u8();
    const name = ascii(nameLen);
    const mat = MATS[u8()] || 'skin';
    const verts = u32();
    const idxCount = u32();
    const pos = new Float32Array(buf.slice(o, o + verts * 12));
    o += verts * 12;
    const nrm = new Float32Array(buf.slice(o, o + verts * 12));
    o += verts * 12;
    let ao = null;
    if (mat === 'skin') {
      ao = new Uint8Array(buf.slice(o, o + verts));
      o += verts;
    }
    const idx = new Uint32Array(buf.slice(o, o + idxCount * 4));
    o += idxCount * 4;
    parts.push({ name, mat, pos, nrm, ao, idx });
  }
  return { parts };
}
