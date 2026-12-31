// Keyboard, gamepad and touch merged into one analogue control state.
import { clamp } from '../bison/gait';

type Edge = 'horn' | 'camera' | 'reset' | 'pause';
export class Input {
  throttle = 0; steer = 0; hand = false; boost = false; back = false; touch = { throttle: 0, steer: 0, boost: false, hand: false };
  private keys = new Set<string>(); private edges = new Set<Edge>(); private pad: boolean[] = []; private smooth = 0; enabled = true; onPause?: () => void; onAny?: () => void;
  private down = (e: KeyboardEvent) => {
    if (e.repeat) { if (HANDLED.has(e.code)) e.preventDefault(); return; } if (e.target instanceof HTMLInputElement) return; if (this.enabled && HANDLED.has(e.code)) e.preventDefault(); this.keys.add(e.code); if (e.code === 'Escape' || e.code === 'KeyP') this.onPause?.(); else if (e.code === 'KeyH' || e.code === 'KeyF') this.edges.add('horn'); else if (e.code === 'KeyC') this.edges.add('camera'); else if (e.code === 'KeyR') this.edges.add('reset'); if (e.code === 'Space' || e.code === 'Enter') this.onAny?.();
  };
  private up = (e: KeyboardEvent) => { this.keys.delete(e.code); };
  private blur = () => { this.keys.clear(); this.touch = { throttle: 0, steer: 0, boost: false, hand: false }; };
  constructor() { addEventListener('keydown', this.down); addEventListener('keyup', this.up); addEventListener('blur', this.blur); }
  dispose() { removeEventListener('keydown', this.down); removeEventListener('keyup', this.up); removeEventListener('blur', this.blur); }
  clear() { this.edges.clear(); this.smooth = 0; this.touch = { throttle: 0, steer: 0, boost: false, hand: false }; }
  press(e: Edge) { this.edges.add(e); }
  take(e: Edge) { return this.edges.delete(e); }
  poll(dt: number) {
    const k = this.keys, on = (...c: string[]) => c.some((x) => k.has(x)); let t = (on('KeyW', 'ArrowUp') ? 1 : 0) - (on('KeyS', 'ArrowDown') ? 1 : 0), s = (on('KeyA', 'ArrowLeft') ? 1 : 0) - (on('KeyD', 'ArrowRight') ? 1 : 0);
    // Digital steering ramps in and snaps back, so weaving feels analogue.
    const rate = s === 0 ? 9 : Math.sign(s) !== Math.sign(this.smooth) ? 13 : 5.2; this.smooth += clamp(s - this.smooth, -rate * dt, rate * dt); s = this.smooth; let hand = on('Space'), boost = on('ShiftLeft', 'ShiftRight'), back = on('KeyQ', 'KeyB');
    const p = navigator.getGamepads?.().find((g) => g && g.mapping === 'standard'); if (p) { const ax = Math.abs(p.axes[0]) > 0.12 ? p.axes[0] : 0; if (ax) s = -Math.sign(ax) * Math.pow(Math.abs(ax), 1.35); const gt = p.buttons[7].value - p.buttons[6].value; if (Math.abs(gt) > 0.05) t = gt; hand ||= p.buttons[0].pressed; boost ||= p.buttons[2].pressed || p.buttons[5].pressed; back ||= p.buttons[1].pressed; const edge = (i: number, e: Edge) => { const d = p.buttons[i]?.pressed ?? false; if (d && !this.pad[i]) { if (e === 'pause') this.onPause?.(); else this.edges.add(e); if (i === 0) this.onAny?.(); } this.pad[i] = d; }; edge(3, 'horn'); edge(4, 'camera'); edge(8, 'reset'); edge(9, 'pause'); }
    const c = this.touch; if (c.throttle) t = c.throttle; if (c.steer) s = c.steer; this.throttle = clamp(t, -1, 1); this.steer = clamp(s, -1, 1); this.hand = hand || c.hand; this.boost = boost || c.boost; this.back = back;
  }
  rumble(strong: number, weak: number, ms: number) { const p = navigator.getGamepads?.().find((g) => g) as (Gamepad & { vibrationActuator?: { playEffect?: (t: string, o: object) => Promise<unknown> } }) | null | undefined; void p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(strong), weakMagnitude: clamp(weak) }); if (this.touch.throttle && 'vibrate' in navigator) navigator.vibrate(Math.min(200, ms * strong)); }
}
const HANDLED = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyH', 'KeyF', 'KeyC', 'KeyR', 'KeyQ', 'KeyB']);
