import * as THREE from 'three';
import { buildRiwaq } from './scene/riwaq';
import { buildFittings } from './scene/fittings';
import { buildMarble } from './scene/marble';
import { buildMinarets } from './scene/minaret';
import { buildContext } from './scene/context';
import { Crowd } from './scene/people';
import { mat } from './mats';
import { x } from './i18n';
import type { Light } from './light';
export async function buildWorld(scene: THREE.Scene, prog: (f: number, t: string) => Promise<unknown>, light: Light) {
  await prog(.3, x('Sandstone arcade', 'الرواق العثماني')); buildRiwaq(scene); buildFittings(scene); await prog(.45, x('Marble arcade', 'الأروقة الرخامية')); buildMarble(scene); await prog(.65, x('Minarets', 'المآذن')); buildMinarets(scene); await prog(.75, x('Gates and city', 'الأبواب والمدينة')); await buildContext(scene); await prog(.86, x('People', 'الناس')); const crowd = new Crowd(scene);
  // green light on the minaret tops and the clock, as in the 2016 night video
  const night = (n: number) => { const k = Math.max(0, n * 1.4 - .4); mat('greenroof').emissive.set(0x1f8f52).multiplyScalar(.55 * k); }; light.onNight.push(night); night(light.flood);
  return { crowd };
}
