import * as THREE from "three";

interface Tag {
  el: HTMLDivElement;
  a: HTMLElement;
  b: HTMLElement;
  used: boolean;
  text: string;
  sub: string;
  cls: string;
}
/** Pooled DOM tags pinned to world positions; only transforms change per frame. */
export class Labels {
  private root: HTMLElement;
  private tags = new Map<string, Tag>();
  private v = new THREE.Vector3();
  private cam!: THREE.Camera;
  private w = 1;
  private h = 1;
  constructor(root: HTMLElement) {
    this.root = root;
  }
  begin(cam: THREE.Camera, w: number, h: number) {
    this.cam = cam;
    this.w = w;
    this.h = h;
    for (const t of this.tags.values()) t.used = false;
  }
  put(key: string, x: number, y: number, z: number, cls: string, text: string, sub: string, color: string, alpha: number) {
    this.v.set(x, y, z);
    const d = this.v.distanceTo((this.cam as THREE.PerspectiveCamera).position);
    this.v.project(this.cam);
    if (this.v.z > 1 || Math.abs(this.v.x) > 1.05 || Math.abs(this.v.y) > 1.05) return;
    let t = this.tags.get(key);
    if (!t) {
      const el = document.createElement("div"),
        a = document.createElement("b"),
        b = document.createElement("i");
      el.append(a, b);
      this.root.append(el);
      t = { el, a, b, used: true, text: "", sub: "", cls: "" };
      this.tags.set(key, t);
    }
    t.used = true;
    if (t.cls !== cls) t.el.className = "tag " + (t.cls = cls);
    if (t.text !== text) t.a.textContent = t.text = text;
    if (t.sub !== sub) t.b.textContent = t.sub = sub;
    const px = (this.v.x * 0.5 + 0.5) * this.w,
      py = (-this.v.y * 0.5 + 0.5) * this.h;
    t.el.style.setProperty("--c", color);
    t.el.style.opacity = String(Math.min(alpha, d < 6 ? d / 6 : 1));
    t.el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -100%)`;
  }
  end() {
    for (const [k, t] of this.tags)
      if (!t.used) {
        t.el.remove();
        this.tags.delete(k);
      }
  }
  clear() {
    for (const t of this.tags.values()) t.el.remove();
    this.tags.clear();
  }
}
