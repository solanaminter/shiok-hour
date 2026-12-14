import { Surface, V, group, sides, smooth } from './cyclist-surface.js'
import { bicycle } from './cyclist-bicycle.js'
import { arm, leg } from './cyclist-limbs.js'
import { clothing, scarf } from './cyclist-wardrobe.js'
import { portrait } from './cyclist-portrait.js'

function rider(frame) {
  const torso = group(frame, 'Rider')
  const neck = new Surface()
  neck.loft('#dc9368', [[475, 80, 72, -7, 0.81], [535, 53, 55, -12, 1],
    [590, 48, 51, -22, 0.83], [657, 54, 59, -34, 0.62]], 20)
  neck.finish(torso, 'Neck', 0.76, 0, 0)
  const hips = new Surface()
  hips.loft('#28364b', [[958, 0, 0, 174, 0.49], [966, 104, 80, 177, 0.78],
    [1000, 160, 106, 185, 0.88], [1041, 169, 118, 175, 1], [1094, 157, 103, 155, 0.85],
    [1162, 131, 95, 121, 0.6]], 28, 0.85)
  hips.finish(frame, 'Tailored shorts')
  const shirt = clothing(torso)
  const silk = scarf(torso)
  const head = portrait(torso)
  const limbs = sides.map(side => ({
    shoulder: V(side * 163, 463, 0),
    hip: V(side * 91, 1047, 169),
    reach: arm(frame, side),
    pedal: leg(frame, side),
  }))
  const anchor = V()
  return (t, phase, speed, steer, steering) => {
    const effort = smooth(speed, 1, 13)
    const wind = Math.min(1, 0.11 + speed / 11 + 0.044 * Math.sin(2 * t))
    const sway = Math.sin(phase) * effort
    torso.position.set(4 * sway, 1047 + 6 * effort * Math.sin(2 * phase), 169)
    torso.rotation.set(-0.38 - 0.06 * effort + 0.008 * Math.sin(t * 3),
      -0.4 * steer + 0.028 * sway, 0.023 * sway)
    torso.updateMatrix()
    for (const limb of limbs) {
      anchor.copy(limb.shoulder).applyMatrix4(torso.matrix)
      limb.reach(anchor, steering)
      limb.pedal(limb.hip, phase)
    }
    shirt(t, wind)
    silk(t, wind)
    head(t, phase, steer, wind)
  }
}

export function buildCyclist() {
  const root = group(null, 'Cyclist')
  const frame = group(root, 'Bicycle')
  frame.scale.setScalar(0.001)
  const roll = bicycle(frame)
  const animate = rider(frame)
  const right = V()
  function update(t, distance, phase, speed) {
    // The caller banks the whole bike about its local -Z axis. Recover the
    // bank on hills from the world-space right vector to steer into that turn.
    right.set(1, 0, 0).applyQuaternion(root.quaternion)
    const steer = -right.y * Math.min(0.52, 11 / (speed ** 2 + 4))
    const steering = roll(distance, phase, steer)
    animate(t, phase, speed, steer, steering)
  }
  update(0, 0, 0, 0)
  return { root, update }
}
