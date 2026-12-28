import * as THREE from 'three';
/** hero cameras. yaw = compass bearing of the view (clockwise from true north), angles in degrees. All poses were recovered from the photograph (tools/camsolve.py, h1, h2, h3457, h5c, h6); hero 4 is composed to include the clock tower and changes to its photograph's pose in compare mode. shift = principal point offset of a cropped photo, in image heights */
export type Pose = { pos: [number, number, number]; yaw: number; pitch: number; roll: number; fov: number; shift?: [number, number]; near?: number };
export type Hero = Pose & { name: readonly [string, string]; ref: string; aspect: number; dist: number; note: string; raised?: boolean; cmp?: Pose };
export const HEROES: Hero[] = [
  { name: ['Door wall and Black Stone corner', 'جدار الباب وركن الحجر الأسود'], pos: [47.64, 5.33, -58.16], yaw: 219.32, pitch: 8.01, roll: -.24, fov: 57.02, ref: 'hero1.jpg', aspect: 4 / 3, dist: 70, note: '2024_b88f19' },
  { name: ['Hijr Ismail and Mizab', 'حِجر إسماعيل والميزاب'], pos: [18.09, 1.65, -38.03], yaw: 202.04, pitch: 35.30, roll: -.01, fov: 68.48, ref: 'hero2.jpg', aspect: 3 / 4, dist: 42, note: '2025_e2426d' },
  { name: ['Upper floor view', 'من الدور العلوي'], pos: [61.5, 17.07, -22.27], yaw: 256.95, pitch: -4.28, roll: .78, fov: 35.01, ref: 'hero3.jpg', aspect: 4 / 3, dist: 78, note: '2020_c7c511' },
  { name: ['Aerial with minarets and clock tower', 'من الجو مع المآذن وبرج الساعة'], pos: [120, 215, -470], yaw: 197.5, pitch: -4, roll: 0, fov: 52, ref: 'hero4.jpg', aspect: 1.487, dist: 480, note: '2019_2b43e6 (compare pose)', cmp: { pos: [-111.17, 180.42, 348.24], yaw: 19.91, pitch: -20.49, roll: 1.07, fov: 56.15, near: 60 } },
  { name: ['Door, curtain and belt', 'الباب والستارة والحزام'], pos: [8.4, .98, -1.85], yaw: 210.76, pitch: 46.22, roll: 5.88, fov: 69.41, shift: [-.1194, .058], ref: 'hero5.jpg', aspect: 1.5, dist: 8, note: '2025_2d7b99', raised: true },
  { name: ['Arcade bay and carving', 'الأروقة والزخارف'], pos: [62.8, 6.38, -7.89], yaw: 274.84, pitch: -2.79, roll: 1.01, fov: 19.11, ref: 'hero6.jpg', aspect: 1.5, dist: 130, note: '2025_80990a', raised: true },
  { name: ['Minaret crown above the mataf', 'أعلى المئذنة فوق المطاف'], pos: [-47.32, 222.3, 264.74], yaw: 12.04, pitch: -39.94, roll: .3, fov: 6.69, ref: 'hero7.jpg', aspect: 1.78, dist: 150, note: '2026_e8b043', raised: true },
];
const NEAR = .15;
export function applyHero(c: THREE.PerspectiveCamera, h: Pose & { dist?: number }, focus: THREE.Vector3) {
  const r = Math.PI / 180; c.position.set(...h.pos); c.rotation.order = 'YXZ'; c.rotation.set(h.pitch * r, -h.yaw * r, -h.roll * r); c.fov = h.fov; c.near = h.near ?? NEAR; if (h.shift) c.setViewOffset(1000 * c.aspect, 1000, -h.shift[0] * 1000, -h.shift[1] * 1000, 1000 * c.aspect, 1000); else if (c.view) c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld(); focus.set(0, 0, -(h.dist ?? 60)).applyMatrix4(c.matrixWorld);
}
