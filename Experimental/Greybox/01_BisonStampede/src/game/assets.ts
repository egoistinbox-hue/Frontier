import * as THREE from 'three';
import herdUrl from '../assets/bison/herd.bin?url';
import colorUrl from '../assets/bison/color.jpg?url';
import normalUrl from '../assets/bison/normal.jpg?url';
import ormUrl from '../assets/bison/orm.jpg?url';
import dirtUrl from '../assets/tex/dirt.jpg?url';
import grassUrl from '../assets/tex/grass.jpg?url';
import rockUrl from '../assets/tex/rock.jpg?url';

export interface Assets {
  lods: THREE.BufferGeometry[];
  bison: { color: THREE.Texture; normal: THREE.Texture; orm: THREE.Texture };
  dirt: THREE.Texture;
  grass: THREE.Texture;
  rock: THREE.Texture;
}

/** The production build inlines binaries as data URIs; decode those without touching the network. */
async function loadBinary(url: string): Promise<ArrayBuffer> {
  if (url.startsWith('data:')) {
    const raw = atob(url.slice(url.indexOf(',') + 1));
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out.buffer;
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error('Asset failed to load: ' + url);
  return res.arrayBuffer();
}

function parseHerd(buf: ArrayBuffer): THREE.BufferGeometry[] {
  const head = new Uint32Array(buf, 0, 2);
  if (head[0] !== 0x32534942) throw new Error('Unexpected bison asset');
  const n = head[1], info = new Uint32Array(buf, 8, n * 3), pad = (v: number) => (v + 3) & ~3;
  let o = 8 + n * 12;
  const lods: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const [verts, count, textured] = info.subarray(i * 3, i * 3 + 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(buf, o, verts * 4), 4, true)); o += pad(verts * 8);
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, o, verts * 4), 4, true)); o += pad(verts * 4);
    if (textured) g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf, o, verts * 2), 2, true));
    else g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(buf, o, verts * 4), 4, true));
    o += pad(verts * 4);
    g.setAttribute('aSkinI', new THREE.BufferAttribute(new Uint8Array(buf, o, verts * 4), 4, false)); o += pad(verts * 4);
    g.setAttribute('aSkinW', new THREE.BufferAttribute(new Uint8Array(buf, o, verts * 4), 4, true)); o += pad(verts * 4);
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o, count), 1)); o += pad(count * 2);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.4, 0), 1.2);
    lods.push(g);
  }
  return lods;
}

export async function loadAssets(onProgress: (f: number) => void): Promise<Assets> {
  const loader = new THREE.TextureLoader();
  let done = 0;
  const total = 7;
  const step = <T,>(p: Promise<T>) => p.then((v) => { onProgress(++done / total); return v; });
  const tex = async (url: string, srgb: boolean, repeat: boolean) => {
    const t = await loader.loadAsync(url);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = repeat ? 4 : 8;
    return t;
  };
  const [bin, color, normal, orm, dirt, grass, rock] = await Promise.all([
    step(loadBinary(herdUrl)), step(tex(colorUrl, true, false)), step(tex(normalUrl, false, false)), step(tex(ormUrl, false, false)),
    step(tex(dirtUrl, true, true)), step(tex(grassUrl, true, true)), step(tex(rockUrl, true, true)),
  ]);
  for (const t of [color, normal, orm]) t.flipY = false;
  return { lods: parseHerd(bin), bison: { color, normal, orm }, dirt, grass, rock };
}
