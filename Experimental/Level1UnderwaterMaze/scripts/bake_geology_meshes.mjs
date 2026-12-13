import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  UNDERWATER_GEOLOGY_EXHIBITS,
  UNDERWATER_GEOLOGY_VARIANTS,
  getGeologyAssetFilename,
  bakeGeologyExhibitGeometry
} from '../src/UnderwaterGeologyCatalog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../assets/geology');
fs.mkdirSync(OUT_DIR, { recursive: true });

const args = process.argv.slice(2);
let variantKeys = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9', 'v10'];
let skipExisting = false;
const filterIds = [];

for (const arg of args) {
  if (arg.startsWith('--variants=')) {
    variantKeys = arg.slice('--variants='.length).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  } else if (arg === '--skip-existing') {
    skipExisting = true;
  } else {
    filterIds.push(arg);
  }
}

const targets = filterIds.length
  ? UNDERWATER_GEOLOGY_EXHIBITS.filter((e) => filterIds.includes(e.id) || filterIds.includes(e.code))
  : UNDERWATER_GEOLOGY_EXHIBITS;

const variants = UNDERWATER_GEOLOGY_VARIANTS.filter((v) => variantKeys.includes(v.key));

for (const spec of targets) {
  for (const variant of variants) {
    const filename = getGeologyAssetFilename(spec, variant);
    const outPath = path.join(OUT_DIR, filename);
    if (skipExisting && fs.existsSync(outPath)) {
      console.log(`SKIP ${spec.code} ${variant.key} (${filename})`);
      continue;
    }

    const t0 = Date.now();
    const { geometry, triangles, resolution } = bakeGeologyExhibitGeometry(spec, 4107, variant);
    const pos = geometry.getAttribute('position').array;
    const nrm = geometry.getAttribute('normal').array;
    const col = geometry.getAttribute('color').array;
    const ao = geometry.getAttribute('aAO').array;
    const idx = geometry.getIndex().array;
    const bb = geometry.boundingBox;

    const vertCount = pos.length / 3;
    const idxCount = idx.length;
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
    header[9] = resolution;

    let offset = headerBytes;
    Buffer.from(pos.buffer, pos.byteOffset, posBytes).copy(buf, offset); offset += posBytes;
    Buffer.from(nrm.buffer, nrm.byteOffset, nrmBytes).copy(buf, offset); offset += nrmBytes;
    Buffer.from(col.buffer, col.byteOffset, colBytes).copy(buf, offset); offset += colBytes;
    Buffer.from(ao.buffer, ao.byteOffset, aoBytes).copy(buf, offset); offset += aoBytes;
    const u32 = new Uint32Array(idx.length);
    u32.set(idx);
    Buffer.from(u32.buffer, u32.byteOffset, idxBytes).copy(buf, offset);

    fs.writeFileSync(outPath, buf);
    const spanX = (bb.max.x - bb.min.x).toFixed(1);
    const spanY = (bb.max.y - bb.min.y).toFixed(1);
    const spanZ = (bb.max.z - bb.min.z).toFixed(1);
    console.log(`${spec.code} ${variant.key} (${variant.sizeTag}) ${spec.id}: res=${resolution} tris=${triangles} size=${spanX}x${spanY}x${spanZ}m bytes=${(totalBytes / 1024).toFixed(0)}KB wall=${Date.now() - t0}ms`);
  }
}
