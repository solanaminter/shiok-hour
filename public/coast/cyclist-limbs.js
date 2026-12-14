import { Quaternion } from './vendor/three.module.min.js'
import { Surface, V, group, profile, smooth, deform, sides } from './cyclist-surface.js'
import { grip } from './cyclist-bicycle.js'

const { sin, cos, PI } = Math
const skin = '#d89468', denim = '#28364b', cream = '#f7e7c7'
const sage = '#306358', sole = '#c68856', binding = '#69402d'

// Form a single, unbroken skin between the two bones. Positions in the pattern
// are relative to the hip/shoulder with -Y along the straightened limb.
function joint(parent, surface, name, upper, lower, pole, width) {
  const mesh = surface.finish(parent, name, 0.76, 0, 74)
  const bend = deform(mesh)
  const down = V(0, -1, 0)
  const q1 = new Quaternion(), q2 = new Quaternion()
  const axis = V(), middle = V(), normal = V(), a = V(), b = V()
  return (start, end) => {
    axis.subVectors(end, start)
    const length = axis.length()
    axis.normalize()
    normal.copy(pole).addScaledVector(axis, -pole.dot(axis)).normalize()
    const along = (length ** 2 + upper ** 2 - lower ** 2) / (2 * length)
    const height = Math.sqrt(Math.max(0, upper ** 2 - along ** 2))
    middle.copy(start).addScaledVector(axis, along).addScaledVector(normal, height)
    q1.setFromUnitVectors(down, a.subVectors(middle, start).normalize())
    q2.setFromUnitVectors(down, b.subVectors(end, middle).normalize())
    bend((x, y, z, position, i) => {
      const offset = y + upper
      const w = smooth(offset, -width, width)
      a.set(x, y, z).applyQuaternion(q1).add(start)
      b.set(x, y + upper + lower, z).applyQuaternion(q2).add(end)
      a.lerp(b, 1 - w)
      // Preserve the volume on the outside of the kneecap / elbow.
      a.addScaledVector(normal, w * (1 - w) * height * 0.19)
      position.setXYZ(i, a.x, a.y, a.z)
    })
  }
}

function sneaker(root, side) {
  const shoe = group(root, 'Pedal and trainer')
  const upper = new Surface()
  upper.loft('#23282a', [[-12, 44, 32, 0], [-8, 52, 39, 0], [7, 52, 39, 0],
    [12, 45, 32, 0], [12, 0, 0, 0]], 16, 0.3)
  upper.bead('#f79931', 0, 0, 39, 31, 6, 3)
  const last = (x, y, z, angle, t, shade) => {
    const toe = smooth(-z, 31, 89)
    const arch = smooth(z, 0, 85)
    return [x * (1 - arch * 0.13) - side * toe * 8, y + 14 * toe, z, shade]
  }
  upper.loft(sole, [[12, 1, 1, 37], [12, 43, 124, 37], [17, 48, 128, 37],
    [21, 48, 129, 37]], 24, 0.62, last)
  upper.loft('#e9d7b6', [[18, 48, 128, 37, 0.8], [23, 49, 130, 37, 1],
    [34, 49, 129, 37, 1], [39, 46, 127, 37, 0.79]], 24, 0.62, last)
  upper.loft('#f0ede2', [[36, 46, 125, 37, 0.75], [52, 46, 121, 40, 1],
    [65, 45, 99, 58, 1], [82, 41, 73, 79, 0.9], [100, 41, 59, 94, 1],
    [107, 37, 50, 101, 0.78], [100, 30, 44, 101, 0.42]], 24, 0.74, last)
  upper.loft(sage, [[61, 40, 26, 136], [87, 37, 23, 135], [110, 31, 20, 131],
    [110, 29, 17, 131]], 16, 0.57)
  for (const s of sides) {
    upper.tube(sage, [[43 * s, 46, -18, 1, 2], [46 * s, 54, 22, 3, 7],
      [42 * s, 72, 65, 3, 9], [38 * s, 77, 129, 2, 3]], null, 9, 7, V(1, 0, 0))
    upper.tube(binding, [[35 * s, 65, -12], [34 * s, 87, 27], [30 * s, 99, 45]], 3)
    for (let i = 0; i < 4; i++) {
      const z = -14 + i * 14, y = 65 + i * 9
      upper.tube(cream, [[32 * s, y, z], [0, y + 12, z + 6], [-31 * s, y + 7, z + 13]], 2.9, 4, 5)
    }
  }
  upper.finish(shoe, 'Suede, canvas, laces and rubber', 0.76)
  return shoe
}

export function leg(root, side) {
  const pattern = new Surface()
  // Rolled dark twill shorts. Bias creases follow the hip and the cuff.
  pattern.loft(denim, [[-298, 68, 71, -1, 0.57], [-268, 74, 78, 0, 0.9],
    [-195, 83, 89, 0, 0.95], [-90, 92, 102, 5, 1], [0, 85, 108, 5, 0.87],
    [54, 70, 86, 11, 0.9], [89, 4, 10, 13, 0.6]], 22, 1,
  (x, y, z, angle, t, k) => {
    const fold = sin(angle * 7 + t * 16) + sin(angle * 3 - t * 32)
    return [x + 2 * fold - side * smooth(y, -150, 0) * 9, y, z + 2 * fold, k + 0.07 * fold]
  }, 21)
  pattern.loft('#41526a', [[-307, 67, 69, -1, 0.55], [-303, 76, 79, -1, 1],
    [-282, 80, 84, 0, 1], [-276, 73, 76, 0, 0.7]], 20)
  pattern.tube('#967552', [[side * 74, -301, 0], [side * 79, -242, 0],
    [side * 87, -170, 4], [side * 90, -104, 15], [side * 78, -18, 23]], 1.6, 9, 4)
  pattern.loft(skin, [[-851, 26, 30, 0, 0.54], [-821, 32, 36, 0, 0.65],
    [-779, 27, 32, 6, 1], [-712, 29, 36, 6, 1], [-638, 38, 47, 11, 1],
    [-565, 52, 57, 13, 1], [-516, 53, 56, 14, 1], [-460, 47, 51, 6, 1],
    [-424, 51, 54, -1, 0.95], [-395, 53, 59, -3, 1], [-334, 64, 67, -4, 0.96],
    [-304, 65, 66, -3, 0.57], [-268, 59, 62, -3, 0.4]], 18)
  pattern.loft(cream, [[-857, 32, 44, 2, 0.55], [-823, 36, 43, 0, 0.65],
    [-792, 32, 38, 4, 1], [-774, 32, 38, 5, 0.91], [-752, 33, 38, 5, 1],
    [-748, 29, 35, 5, 0.89]], 18)
  for (const y of [-773, -760])
    pattern.loft(sage, [[y, 33, 39, 5], [y + 5, 33, 39, 5]], 18)
  const solve = joint(root, pattern, 'Leg', 420, 405, V(0.07 * side, 0, -1), 93)
  const shoe = sneaker(root, side)
  const ankle = V()
  return (hip, phase) => {
    const a = phase + (side < 0 ? PI : 0)
    shoe.position.set(129 * side, 335 + 163 * sin(a), 25 + 163 * cos(a))
    shoe.rotation.x = -0.11 - 0.16 * cos(a - 0.25)
    ankle.set(0, 109, 100).applyQuaternion(shoe.quaternion).add(shoe.position)
    solve(hip, ankle)
  }
}

function hand(root, side) {
  const palm = group(root, 'Grip')
  const fingers = new Surface()
  // Sweep the heel of the hand from the wrist over the leather grip.
  fingers.loft(skin, [[-65, 23, 19, 23, 0.85], [-50, 27, 22, 19, 1],
    [-34, 33, 23, 16, 1], [-22, 37, 21, 17, 1], [-12, 39, 14, 24, 1],
    [0, 39, 11, 27, 0.96], [12, 35, 9, 27, 0.95], [19, 28, 5, 23, 0.85],
    [20, 0, 0, 21, 0.78]], 24, 0.76, (x, z, y, a, t, k) => {
      const knuckles = smooth(z, -26, 9)
      const slope = side * x / 39
      return [x, y - knuckles * (2 * slope + 2 * slope ** 2), -z + knuckles * 5 * slope, k]
    })
  for (let i = 0; i < 4; i++) {
    const x = [-28, -9, 10, 27][i]
    const r = [9.8, 10, 9.5, 8.5][i]
    const reach = [28, 29, 27, 25][i]
    const lift = [0, 1, -1, -3][i]
    const bend = [-20, -22, -20, -16][i]
    // Y, Z, section angle, radius and shade along each curling finger.
    const curl = [[25, 14, 0, r, 0.96], [28 + lift, -4, 0.12, r + 1.4, 1],
      [25 + lift, 10 - reach, 0.5, r, 1.03], [13 + lift, -reach, 1.25, r + 0.3, 1.1],
      [8 + lift, -reach, 1.6, r - 0.5, 0.89], [-4, 3 - reach, 1.91, r - 0.5, 0.98],
      [-13, 8 - reach, 2.3, r - 1, 0.8], [bend, -11, 2.8, r - 1.6, 0.69],
      [-22, 7 - i * 3, PI, 0, 0.52]]
    let section
    fingers.grid('#dc9269', 12, 24, (u, t, j) => {
      if (!j) section = profile(curl, t)
      const [y, z, angle, radius, tint] = section
      const flank = cos(2 * PI * u)
      const depth = radius * sin(2 * PI * u)
      const shade = tint * (1 - 0.48 * flank ** 4)
      return [side * (x + radius * flank - 3 * t * t), y + depth * cos(angle),
        z - depth * sin(angle), shade]
    }, true)
  }
  fingers.tube(skin, [[-19 * side, 18, 34, 14], [-32 * side, 9, 24, 15],
    [-41 * side, -4, 18, 12], [-42 * side, -16, 11, 11], [-40 * side, -22, 0, 10],
    [-38 * side, -21, -10, 7], [-37 * side, -20, -13, 0]], null, 18, 12)
  fingers.finish(palm, 'Fingers', 0.78, 0, 0)
  return palm
}

export function arm(root, side) {
  const pattern = new Surface()
  pattern.loft(skin, [[-561, 21, 19, 3, 0.7], [-534, 28, 22, 2, 1],
    [-494, 27, 25, 1, 1], [-442, 31, 32, -1, 1], [-377, 40, 40, -1, 1],
    [-335, 44, 44, 0, 1], [-299, 40, 42, 3, 0.98], [-273, 39, 40, 3, 1],
    [-221, 45, 48, -4, 0.92], [-200, 46, 49, -3, 0.6], [-168, 51, 50, 0, 0.37]], 18)
  const drape = (x, y, z, a, t, k) => {
    const fold = (sin(9 * a + 5 * t) + sin(5 * a - 7 * t) + cos(3 * a + 21 * t)) * (1 - t)
    return [x * (1 + 0.04 * fold), y + 4 * fold, z + 4 * fold, k + fold * 0.085]
  }
  pattern.loft(cream, [[-199, 52, 53, 4, 0.7], [-183, 60, 61, 2, 0.95],
    [-146, 70, 72, 8, 1], [-63, 74, 78, 1, 1], [-10, 73, 76, 0, 1],
    [36, 60, 65, 0, 1], [57, 35, 40, 0, 1], [65, 0, 0, 0, 1]], 22, 1, drape, 21)
  pattern.loft('#f1d8b5', [[-214, 45, 48, 4, 0.59], [-217, 61, 63, 3, 0.84],
    [-210, 68, 69, 4, 1], [-184, 71, 72, 2, 1], [-178, 60, 61, 2, 0.67]], 22, 1, drape)
  if (side < 0) {
    pattern.loft(binding, [[-505, 30, 29, 2], [-484, 30, 29, 2]], 16)
    pattern.bead('#d69c41', -26, -494, 0, 8, 18, 18)
    pattern.bead('#29393c', -29, -494, 0, 7, 15, 15)
  }
  const solve = joint(root, pattern, 'Arm and rolled sleeve', 289, 253, V(0.54 * side, -0.6, 1), 72)
  const palm = hand(root, side)
  const handle = grip(side), wrist = V()
  return (shoulder, steering) => {
    palm.position.copy(handle).applyMatrix4(steering)
    palm.quaternion.setFromRotationMatrix(steering)
    wrist.set(0, 19, 50).applyQuaternion(palm.quaternion).add(palm.position)
    solve(shoulder, wrist)
  }
}
