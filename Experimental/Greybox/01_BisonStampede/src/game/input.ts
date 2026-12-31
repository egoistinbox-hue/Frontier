import { clamp } from './math';

export type Action = 'horn' | 'reset' | 'camera' | 'pause' | 'confirm' | 'mute';
const MAP: Record<string, Action> = { KeyE: 'horn', KeyH: 'horn', KeyR: 'reset', KeyC: 'camera', Escape: 'pause', KeyP: 'pause', Enter: 'confirm', KeyM: 'mute' };
const DRIVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyB', 'KeyF']);

/** Keyboard, gamepad and touch merged into one set of analogue values. */
export class Input {
  steer = 0; throttle = 0; brake = 0; hand = 0; boost = false; back = false;
  /** written by the on-screen controls */
  readonly touch = { steer: 0, brake: false, boost: false, active: false };
  onAction: ((a: Action) => void) | null = null;
  private keys = new Set<string>();
  private pad: boolean[] = [];

  constructor() {
    addEventListener('keydown', this.down);
    addEventListener('keyup', this.up);
    addEventListener('blur', this.clear);
  }
  dispose() { removeEventListener('keydown', this.down); removeEventListener('keyup', this.up); removeEventListener('blur', this.clear); }
  private down = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (DRIVE.has(e.code)) { if (!(e.target instanceof HTMLButtonElement) || e.code !== 'Space') e.preventDefault(); this.keys.add(e.code); }
    const a = MAP[e.code];
    if (a && !e.repeat && !(a === 'confirm' && e.target instanceof HTMLButtonElement)) this.onAction?.(a);
  };
  private up = (e: KeyboardEvent) => { this.keys.delete(e.code); };
  private clear = () => this.keys.clear();
  private has(...c: string[]) { return c.some((k) => this.keys.has(k)); }
  poll() {
    const t = this.touch;
    this.steer = Number(this.has('KeyA', 'ArrowLeft')) - Number(this.has('KeyD', 'ArrowRight'));
    this.throttle = Number(this.has('KeyW', 'ArrowUp')); this.brake = Number(this.has('KeyS', 'ArrowDown'));
    this.hand = Number(this.has('Space')); this.boost = this.has('ShiftLeft', 'ShiftRight'); this.back = this.has('KeyB');
    if (t.active) { this.steer = clamp(this.steer + t.steer, -1, 1); this.throttle = t.brake ? 0 : 1; this.brake = Math.max(this.brake, t.brake ? 1 : 0); this.boost ||= t.boost; }
    const g = navigator.getGamepads?.()[0];
    if (g) {
      const x = g.axes[0] ?? 0, b = (i: number) => g.buttons[i]?.value ?? 0;
      if (Math.abs(x) > 0.12) this.steer = clamp(-Math.sign(x) * ((Math.abs(x) - 0.12) / 0.88) ** 1.4, -1, 1);
      this.throttle = Math.max(this.throttle, b(7)); this.brake = Math.max(this.brake, b(6)); this.hand = Math.max(this.hand, b(1)); this.boost ||= b(0) > 0.5; this.back ||= b(4) > 0.5;
      ([[2, 'horn'], [3, 'camera'], [8, 'reset'], [9, 'pause']] as [number, Action][]).forEach(([i, a]) => { const on = b(i) > 0.5; if (on && !this.pad[i]) this.onAction?.(a); this.pad[i] = on; });
    }
  }
  rumble(power: number, ms: number) {
    const g = navigator.getGamepads?.()[0] as (Gamepad & { vibrationActuator?: { playEffect(t: string, o: object): Promise<unknown> } }) | null | undefined;
    void g?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(power), weakMagnitude: clamp(power * 0.7) }).catch(() => undefined);
    if (this.touch.active && power > 0.4) navigator.vibrate?.(ms * 0.5);
  }
}
