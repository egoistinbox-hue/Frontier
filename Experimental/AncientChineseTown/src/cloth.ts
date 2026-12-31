import * as T from "three";
import type { Fabric } from "./builder";
export function fabrics(scene: T.Scene, list: Fabric[]) {
  const materials = new Map<number, T.MeshLambertMaterial>();
  const sheets = list.map(({ p, y, a, w, h, color, cover }) => {
    const n = 8,
      m = 9,
      g = new T.PlaneGeometry(w, h, n, m),
      pos = g.attributes.position,
      old: T.Vector3[] = [],
      now: T.Vector3[] = [],
      pinned: boolean[] = [],
      links: [number, number, number][] = [];
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const t = j / m,
          v = new T.Vector3(
            (i / n - 0.5) * w,
            cover ? -0.3 * t - 0.2 * Math.sin(t * Math.PI) : -h * t,
            cover ? t * (h - 0.18) : 0.04 * Math.sin(i * 2) * t,
          ),
          k = now.length;
        now.push(v);
        old.push(v.clone());
        pinned.push(!j || (cover && j === m));
        pos.setXYZ(k, v.x, v.y, v.z);
        if (i) links.push([k, k - 1, w / n]);
        if (j) links.push([k, k - n - 1, h / m]);
        if (i * j) links.push([k, k - n - 2, Math.hypot(w / n, h / m)]);
      }
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshLambertMaterial({ color, side: T.DoubleSide }),
      );
    const mesh = new T.Mesh(g, materials.get(color));
    mesh.position.set(p.x, y, p.z);
    mesh.rotation.y = a;
    mesh.receiveShadow = true;
    scene.add(mesh);
    const v = new T.Vector3();
    return (camera: T.Vector3, time: number, wind: number) => {
      const d = camera.distanceToSquared(mesh.position);
      mesh.visible = d < 12500;
      if (d > 1800) return;
      const gust =
          (0.56 +
            0.38 * Math.sin(time * 1.8 + p.x * 0.14) +
            0.21 * Math.cos(time * 3 + p.z)) *
          wind,
        dir = time * 0.32 - a;
      now.forEach((q, i) => {
        if (pinned[i]) return;
        v.subVectors(q, old[i]).multiplyScalar(cover ? 0.92 : 0.975);
        old[i].copy(q);
        q.add(v);
        q.y -= 0.004;
        q.x += Math.sin(dir) * 0.002 * gust;
        q.z +=
          (Math.cos(dir) * 0.009 + 0.003 * Math.sin(q.x * 4 + time * 6)) *
          gust *
          (cover ? 0.21 : 1);
      });
      for (let it = 0; it < 4; it++)
        for (const [i, j, len] of links) {
          const x = now[i],
            z = now[j];
          v.subVectors(x, z);
          v.multiplyScalar(
            (1 - len / (v.length() || 1)) * (cover ? 0.47 : 0.39),
          );
          if (!pinned[i]) x.sub(v);
          if (!pinned[j]) z.add(v);
        }
      now.forEach((q, i) => {
        if (!pinned[i]) {
          q.z = Math.max(cover ? 0 : -0.72, q.z);
          if (cover) q.y = Math.max(-1.45, q.y);
        }
        pos.setXYZ(i, q.x, q.y, q.z);
      });
      pos.needsUpdate = true;
      g.computeVertexNormals();
    };
  });
  return (camera: T.Vector3, time: number, wind: number) => {
    for (const solve of sheets) solve(camera, time, wind);
  };
}
