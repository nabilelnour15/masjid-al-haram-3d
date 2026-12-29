import * as THREE from 'three';
/** The view follows the phone or tablet: turning the device turns the view by the same angle. Only the change since the last reading counts, never the reading itself, so the view
 *  stays where it is when this is switched on, however the device is held, and a finger can still turn it. iPhones ask for permission, which works only after a tap and over https. */
type Ask = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };
const RAD = Math.PI / 180, X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), BACK = new THREE.Quaternion().setFromAxisAngle(X, -Math.PI / 2);
export class Motion {
  on = false; private last: THREE.Quaternion | null = null; private yaw = 0; private pitch = 0; private seen: (() => void) | null = null; private e = new THREE.Euler(); private q = new THREE.Quaternion(); private d = new THREE.Quaternion(); private r = new THREE.Vector3(); private turned = new THREE.Quaternion();
  /** a device held in the hand, with a sensor the page may read */
  static get can() { return 'DeviceOrientationEvent' in window && isSecureContext && matchMedia('(pointer:coarse)').matches; }
  /** iPhones and iPads: the question of the browser has to follow a tap */
  static get asks() { return typeof (window.DeviceOrientationEvent as Ask | undefined)?.requestPermission === 'function'; }
  async start(): Promise<'on' | 'denied' | 'none'> {
    if (this.on) return 'on'; if (!Motion.can) return 'none'; if (Motion.asks) { try { if (await (DeviceOrientationEvent as Ask).requestPermission!() !== 'granted') return 'denied'; } catch { return 'denied'; } }
    this.stop(); addEventListener('deviceorientation', this.read); const ok = await new Promise<boolean>(r => { const t = setTimeout(() => r(false), 1500); this.seen = () => { clearTimeout(t); r(true); }; }); this.seen = null; if (!ok) { this.stop(); return 'none'; } this.on = true; this.yaw = this.pitch = 0; return 'on';
  }
  stop() { this.on = false; this.last = null; this.yaw = this.pitch = 0; removeEventListener('deviceorientation', this.read); }
  private read = (v: DeviceOrientationEvent) => {
    if (v.beta === null || v.gamma === null) return; this.seen?.(); const side = screen.orientation?.angle ?? 0; this.q.setFromEuler(this.e.set(v.beta * RAD, (v.alpha ?? 0) * RAD, -v.gamma * RAD, 'YXZ')).multiply(BACK).multiply(this.turned.setFromAxisAngle(Z, -side * RAD));
    if (!this.last) { this.last = this.q.clone(); return; } const d = this.d.copy(this.last).invert().premultiply(this.q); this.last.copy(this.q); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); if (d.w < .97) return; // a jump: the screen has turned over, or the compass has corrected itself
    // the small turn as an arrow in the room: its upright part turns the view, its part along the lower edge of the screen tilts it. That holds for a phone lying flat as well
    const r = this.r.copy(X).applyQuaternion(this.q); r.y = 0; r.normalize(); this.yaw += 2 * d.y; this.pitch += 2 * (d.x * r.x + d.z * r.z);
  };
  /** the turn to make in this picture, slightly smoothed against the trembling of the hand */
  take(dt: number): [number, number] { const k = 1 - Math.exp(-dt * 24), a = this.yaw * k, b = this.pitch * k; this.yaw -= a; this.pitch -= b; return [a, b]; }
}
