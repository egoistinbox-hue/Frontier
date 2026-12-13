import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { UNDERWATER_GEOLOGY_EXHIBITS, bakeGeologyExhibitGeometry } from '../src/UnderwaterGeologyCatalog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../assets/geology');
fs.mkdirSync(OUT_DIR, { recursive: true });

const filterIds = process.argv.slice(2);
const targets = filterIds.length
  ? UNDERWATER_GEOLOGY_EXHIBITS.filter((e) => filterIds.includes(e.id) || filterIds.includes(e.code))
  : UNDERWATER_GEOLOGY_EXHIBITS;

for (const spec of targets) {
  const highResSpec = { ...spec, resolution: Math.max(spec.resolution || 64, 76) };
  const t0 = Date.now();
  const { geometry, triangles, bakeMs } = bakeGeologyExhibitGeometry(highResSpec, 4107);
  const pos = geometry.getAttribute('position').array;
  const nrm = geometry.getAttribute('normal').array;
  const col = geometry.getAttribute('color').array;
  const ao = geometry.getAttribute('aAO').array;
  const idx = geometry.getIndex().array;
  const bb = geometry.boundingBox;

  const vertCount = pos.length / 3;
  const idxCount = idx.length;
  // Binary layout:
  // Header: 10 float32s [vertCount, idxCount, minX, minY, minZ, maxX, maxY, maxZ, 0, 0]
  // Followed by: pos (3*V f32), nrm (3*V f32), col (3*V f32), ao (V f32), idx (I u32)
  const headerBytes = 40;
  const posBytes = pos.byteLength;
  const nrmBytes = nrm.byteLength;
  const colBytes = col.byteLength;
  const aoBytes = ao.byteLength;
  const idxBytes = idxCount * 4;
  const totalBytes = headerBytes + posBytes + nrmBytes + colBytes + aoBytes + idxBytes;

  const buf = Buffer.allocUnsafe(totalBytes);
  const header = new Float32Array(buf.buffer, buf.byteOffset, 10);
  header[0] = vertCount;
  header[1] = idxCount;
  header[2] = bb.min.x;
  header[3] = bb.min.y;
  header[4] = bb.min.z;
  header[5] = bb.max.x;
  header[6] = bb.max.y;
  header[7] = bb.max.z;
  header[8] = triangles;
  header[9] = highResSpec.resolution;

  let offset = headerBytes;
  Buffer.from(pos.buffer, pos.byteOffset, posBytes).copy(buf, offset); offset += posBytes;
  Buffer.from(nrm.buffer, nrm.byteOffset, nrmBytes).copy(buf, offset); offset += nrmBytes;
  Buffer.from(col.buffer, col.byteOffset, colBytes).copy(buf, offset); offset += colBytes;
  Buffer.from(ao.buffer, ao.byteOffset, aoBytes).copy(buf, offset); offset += aoBytes;
  const u32 = new Uint32Array(idx.length);
  u32.set(idx);
  Buffer.from(u32.buffer, u32.byteOffset, idxBytes).copy(buf, offset);

  const outPath = path.join(OUT_DIR, `${spec.id}.bin`);
  fs.writeFileSync(outPath, buf);
  console.log(`${spec.code} ${spec.id}: res=${highResSpec.resolution} tris=${triangles} bytes=${(totalBytes/1024).toFixed(0)}KB wall=${Date.now()-t0}ms`);
}
