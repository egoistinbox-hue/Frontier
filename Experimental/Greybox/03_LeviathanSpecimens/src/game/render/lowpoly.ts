import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export interface Place {
  p?: [number, number, number];
  r?: [number, number, number];
  s?: number | [number, number, number];
  /** Wind response, 0 = rigid. */
  sway?: number;
  /** Organic vertex noise. */
  jitter?: number;
  emit?: number;
}
/** Merges tinted primitives into one flat-shaded, vertex-coloured mesh. */
export class Lo {
  private parts: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, color: number, o: Place = {}) {
    const q = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(q.attributes)) if (k !== "position") q.deleteAttribute(k);
    if (o.jitter) {
      const a = q.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) {
        const x = a.getX(i),
          y = a.getY(i),
          z = a.getZ(i);
        const h = (k: number) => {
          const v = Math.sin(Math.round(x * 97) * 12.9 + Math.round(y * 97) * 78.2 + Math.round(z * 97) * 37.7 + k) * 43758.5;
          return (v - Math.floor(v) - 0.5) * 2 * o.jitter!;
        };
        a.setXYZ(i, x + h(1), y + h(2), z + h(3));
      }
    }
    const s = o.s ?? 1;
    q.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(...(o.p ?? [0, 0, 0])),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r ?? [0, 0, 0]))),
        typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s),
      ),
    );
    q.computeVertexNormals();
    const n = q.attributes.position.count,
      c = new THREE.Color(color),
      col = new Float32Array(n * 3),
      ex = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      c.toArray(col, i * 3);
      ex[i * 2] = o.sway ?? 0;
      ex[i * 2 + 1] = o.emit ?? 0;
    }
    q.setAttribute("color", new THREE.BufferAttribute(col, 3));
    q.setAttribute("aEx", new THREE.BufferAttribute(ex, 2));
    this.parts.push(q);
    return this;
  }
  build() {
    const g = mergeGeometries(this.parts)!;
    for (const p of this.parts) p.dispose();
    return g;
  }
}
export const cyl = (a: number, b: number, h: number, n = 6) => new THREE.CylinderGeometry(a, b, h, n, 1).translate(0, h / 2, 0);
export const cone = (r: number, h: number, n = 7) => new THREE.ConeGeometry(r, h, n, 1).translate(0, h / 2, 0);
export const ico = (r: number, d = 0) => new THREE.IcosahedronGeometry(r, d);
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
