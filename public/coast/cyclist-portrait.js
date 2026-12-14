import { Surface, TAU, group, profile, blend, smooth, sides, deform } from './cyclist-surface.js'

const { sin, cos, exp, sqrt, abs, PI } = Math
const skin = '#edac83', hair = '#211c24'
const locks = ['#211b1e', '#1e191e', '#271f20', '#171417', '#322625']
const bell = (x, width) => exp(-((x / width) ** 2))

// Cranium sections measured every 10 mm up from the chin. The depths are
// independent so the mandible can turn under the ear into the nape.
const skull = [
  [1, -71, -69], [20, -82, -29], [34, -85, -1], [47, -85, 21], [56, -86, 42],
  [63, -86, 55], [68, -87, 65], [71, -87, 76], [74, -87, 85], [74, -86, 90],
  [73, -85, 95], [74, -86, 98], [75, -87, 99], [76, -87, 98], [77, -86, 95],
  [77, -83, 91], [76, -79, 86], [73, -73, 80], [67, -65, 74], [58, -53, 66],
  [45, -40, 54], [29, -25, 37], [0, 5, 6],
]
function contours(x, y) {
  const u = abs(x)
  const nose = 6 * bell(x, 11) * bell(y + 1, 29) + 10 * bell(x, 12) * bell(y + 19, 10)
    + 2 * bell(u - 8, 8) * bell(y + 22, 7)
  const brow = 2.8 * bell(u - 30, 26) * bell(y - 23, 12)
  const socket = 2 * bell(u - 31, 21) * bell(y - 7, 12)
  const cheek = 5 * bell(u - 39, 24) * bell(y + 14, 21)
  const mouth = 4 * bell(x, 26) * bell(y + 41, 17) + 2 * bell(x, 21) * bell(y + 71, 12)
  return nose + brow - socket + cheek + mouth
}

function face(x, y) {
  const [width, front, back] = profile(skull, (y + 90) / 220)
  return front + 0.5 * (back - front) * (1 - sqrt(Math.max(0, 1 - (abs(x) / Math.max(1, width)) ** 2.28)))
    - contours(x, y)
}

function complexion(head) {
  const portrait = new Surface()
  // Concentrate more samples across the face than the hair-covered occiput.
  portrait.grid(skin, 72, 60, (u, t) => {
    const y = t * 220 - 90
    const chin = y + 8.5 * (1 - t * 17) * (1 - smooth(y, -90, -59))
    const [radius, front, back] = profile(skull, t)
    const width = radius * (1 - 0.13 * smooth(y, 40, 79))
    const a = (u - 0.5) * PI * 1.5
    const x = width * sin(a)
    if (abs(a) > PI / 2) {
      const phi = (abs(a) - PI / 2) * 2
      return [Math.sign(a) * width * cos(phi), chin, (front + back + (back - front) * sin(phi)) / 2]
    }
    const uEye = abs(x) - 31
    const k = 1 - 0.12 * bell(uEye, 23) * bell(y - 14, 14) - 0.12 * bell(x, 15) * bell(y + 27, 6)
      - 0.09 * bell(x, 24) * bell(y + 51, 8) - 0.4 * smooth(y, 50, 88)
    const blush = bell(abs(x) - 42, 23) * bell(y + 16, 15)
    const tint = 0xed0000 + Math.round(172 - 25 * blush) * 256 + Math.round(131 - 4 * blush)
    return [x, chin, face(x, y), k, tint]
  }, true)
  for (const s of sides) {
    portrait.grid('#a0503b', 6, 2, (u, v) => {
      const x = s * (4 + 4 * u), y = -24 + 1.4 * sin(PI * u) * v
      return [x, y, face(x, y) - 0.6]
    })
    portrait.grid('#372121', 20, 3, (u, v) => {
      const arch = sin(PI * u)
      const x = s * (14 + 40 * u - sin(PI * v) * (1 - u) ** 8)
      const y = 27 + 5.2 * arch - u + v * (3.2 * (1 - u) + 3.6 * arch)
      return [x, y, face(x, y) - 1.5, 1.4 - 0.6 * u]
    })
    portrait.bead('#c57c59', s * 73, -4, -4, 11, 29, 16, 14)
    portrait.bead('#8f4d3e', s * 80, -4, -4, 6, 18, 9)
    portrait.tube(skin, [[s * 80, -18, -4, 2], [s * 83, -5, 1, 4],
      [s * 84, 11, 1, 5], [s * 81, 14, -6, 4], [s * 80, -1, -10, 2]], null, 11, 6)
    portrait.bead('#ffd36a', s * 80, -24, -9, 4.6)
    portrait.tube('#f3b957', Array.from({ length: 19 }, (_, i) => {
      const a = i * TAU / 18
      return [s * (80 + 4 * sin(a)), -36 + 13 * cos(a), -8 + 11 * sin(a)]
    }), 1.8, 18, 5)
  }
  // Cupid's bow, soft lower lip and the crease lifting at the corners.
  for (const s of sides) {
    portrait.grid(s > 0 ? '#aa433f' : '#e47262', 24, 5, (u, v) => {
      const x = (u - 0.5) * 51
      const edge = sin(u * PI)
      const fullness = s > 0 ? 2.8 + 1.4 * bell(abs(x) - 7, 4.5) : 5.7
      const y = -32 - 8 * edge + s * fullness * v * edge
      return [x, y, face(x, y) - 1.2 - (2.7 - 2 * v ** 2) * edge, 0.18 + 0.82 * smooth(v, 0, 0.45)]
    })
  }
  portrait.finish(head, 'Portrait', 0.88, 0, 0)
}

function eyes(head) {
  const eye = new Surface()
  const inner = 11, span = 42, lower = -8.8, upper = 12.6
  const line = (u) => 4.3 + 2.8 * u
  const arch = (u) => sin(PI * u) ** 0.67
  const lid = (s, u, height) => {
    const x = inner + u * span
    const y = line(u) + arch(u) * height
    return [s * x, y, face(x, y) - 1.4 - sin(PI * u) * (4.8 - 0.022 * height ** 2)]
  }
  for (const s of sides) {
    eye.grid('#fff3df', 28, 10, (u, v) => [
      ...lid(s, u, blend(lower, upper, v)), 0.78 + 0.22 * arch(u) - 0.43 * v ** 3,
    ])
    // A deep limbal ring and a warm crescent beneath the pupil still read
    // when the entire eye spans just five pixels.
    const radii = [0, 6.8, 7.6, 10.4, 11.6, 13.2]
    const iris = (x, y) => {
      const u = (x - inner) / span
      const height = (y - line(u)) / arch(u)
      return lid(s, u, Math.max(lower, Math.min(upper, height)))
    }
    eye.grid('#1f111a', 36, radii.length - 1, (u, v, i, j) => {
      const radius = radii[j]
      const x = 31.6 + radius * cos(u * TAU)
      const y = 7.8 + radius * sin(u * TAU)
      const [px, py, pz] = iris(x, y)
      const light = smooth(8 - y, 0, 11)
      const amber = 0x472022 + Math.round(light * 136) * 65536 + Math.round(light * 80) * 256
      return [px, py, pz - 0.7, 1, j === 2 || j === 3 ? amber : null]
    }, true)
    // Paint the sky reflections directly onto the curved cornea.
    const glint = (color, x, y, radius) => {
      eye.grid(color, 14, 2, (u, v) => {
        const [px, py, pz] = iris(31.6 + s * x + radius * v * cos(u * TAU), y + radius * v * sin(u * TAU))
        return [px, py, pz - 1.4]
      }, true)
    }
    glint('#fffee9', 4.6, 11.3, 3.1)
    glint('#ffe49b', -5.8, 2.6, 1.5)
  }

  const lashes = eye.points.length / 3
  const lidCurve = []
  for (const s of sides) {
    // Follow the lid to the outer corner, then taper the lash into a flick.
    eye.grid('#25141c', 28, 3, (u, v) => {
      const [x, y, z] = lid(s, u, upper)
      lidCurve.push(arch(u))
      const wing = v * u ** 8
      const tip = x + s * 5 * wing
      const top = y + (v - 0.32) * (0.5 + (4.2 + 3.6 * u) * arch(u)) + 5 * wing
      return [tip, top, z - 1.8 + face(tip, top) - face(x, y)]
    })
    eye.grid('#aa5c48', 24, 2, (u, v) => {
      lidCurve.push(arch(u))
      const x = s * (inner + u * span)
      const y = line(u) + arch(u) * (20.8 + 1.2 * v)
      return [x, y, face(x, y) - 0.9]
    })
  }
  const rim = eye.points.length / 3
  for (const s of sides) {
    eye.grid('#7e3f35', 28, 2, (u, v) => {
      lidCurve.push(arch(u))
      const [x, y, z] = lid(s, u, lower)
      return [x, y - v * 1.7 * arch(u), z - 0.9]
    })
  }
  const wink = deform(eye.finish(head, 'Eyes and lashes', 0.92, 0, 0))
  let previous = 0
  return (t) => {
    const blink = Math.min(1, 1.1 * bell((t + 1.2) % 4.1 - 2.1, 0.068))
    if (!previous && blink < 0.001) return
    previous = blink < 0.001 ? 0 : blink
    // Slide the lids over a round iris. Clip the paint to their moving edges
    // so neither the pupil nor its highlights squash during a blink.
    const top = blend(upper, -3, previous)
    const bottom = blend(lower, -3, previous)
    wink((x, y, z, p, i) => {
      if (i >= lashes) {
        const a = lidCurve[i - lashes]
        const shift = i < rim ? top - upper : bottom - lower
        p.setXYZ(i, x, y + shift * a, z - previous * a * 2.8)
      } else {
        const u = (abs(x) - inner) / span
        const a = arch(u)
        const height = Math.max(bottom * a, Math.min(top * a, y - line(u)))
        p.setXYZ(i, x, line(u) + height, z)
      }
    })
  }
}

function hairstyle(head) {
  const cap = new Surface()
  const groom = (a, t, relief) => {
    const start = -0.04 + 0.53 * cos(a) + 0.03 * cos(3 * a) + 0.039 * sin(4 * a)
    const b = blend(start, PI * 0.5, t)
    const radius = cos(b)
    const wave = 1.8 * sin(a * 16 + 6 * t) + 0.9 * sin(a * 37 - 3 * t)
    return [(91 + relief + wave) * sin(a) * radius, 8 + (132 + relief) * sin(b),
      5 - (108 + relief + wave) * cos(a) * radius + 16 * t, 0.94 + wave * 0.11]
  }
  cap.grid(hair, 72, 16, (u, v) => groom(TAU * u, v, v === 0 ? -16 : 1), true)
  for (let i = 0; i < 51; i++) {
    const a = TAU * (i + 0.23 * sin(i * 3.7)) / 51
    cap.grid(locks[i % locks.length], 2, 12, (u, t) => {
      const sweep = t * (1.15 * sin(a) + 0.3) + 0.09 * sin(5 * t + 2 * a) * sin(PI * t)
      const b = a + (u - 0.5) * (0.065 + 0.04 * cos(i * 4)) + sweep
      return groom(b, t * 0.94, -15 + (17 + 1.5 * sin(PI * u)) * smooth(t, 0, 0.1))
    })
  }
  for (const s of sides) {
    // Short, asymmetrical fringe, swept out of the eyes.
    for (let i = 0; i < 6; i++) {
      const x = i * 8, curl = sin(i * 2.7 + s)
      const tip = 41 + 6 * sin(i * 1.7) + 4 * s
      cap.tube(locks[i % 5], [[-10 + s * x, 97, -43, 6],
        [-9 + s * (x + 7), 82, -72 + x * 0.31, 11],
        [-6 + s * (x + 15 + 2 * curl), 65, -87 + x * 0.44, 9 + 1.6 * curl],
        [s * (x + 26), tip + 12, -88 + x * 0.54, 5.5],
        [s * (x + 34 + 4 * curl), tip, -86 + x * 0.82, 0.2]], null, 17, 8)
    }
    for (let i = 0; i < 9; i++) {
      const x = 59 + i * 2.2, z = -54 + i * 4.3, f = sin(i * 4 + s)
      cap.tube(locks[i % 5], [[53 * s, 74, z - 6, 2], [(x + 2) * s, 47, z - 1, 4],
        [(x + 7) * s, 19, z + f * 6, 3.4], [(x + 6 + f * 4) * s, -8, z + 3, 2],
        [(x + 13) * s, -27 - 13 * f, z + 18, 1],
        [(x + 19 + f * 10) * s, -35 - 16 * f, z + 48 + i, 0.12]], null, 21, 5)
    }
  }
  cap.bead(hair, 0, 67, 86, 49, 47, 43, 14)
  cap.bead('#a6201b', 0, 72, 115, 36, 36, 21, 14)
  cap.bead('#e33121', 0, 77, 121, 37, 34, 13, 16)
  cap.finish(head, 'Swept hair and temple wisps', 0.64, 0, 0)

  const tail = new Surface()
  // A dense core plus tapered, individually combed clumps. Z is arc distance.
  // Close the gaps between the locks against bright water.
  tail.grid(hair, 16, 18, (u, t) => {
    const r = (24 + 21 * sin(PI * t)) * (1 - t ** 4)
    return [r * cos(TAU * u), r * sin(TAU * u), 416 * t]
  }, true)
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4, outer = i > 13
    const length = 410 + 54 * sin(i * 5.3) - 44 * cos(a)
    tail.grid(locks[i % 5], outer ? 4 : 6, 16, (u, t) => {
      const radius = (outer ? 11 : 21 + 4 * cos(i)) * (1 - t ** 1.7)
      const spiral = a + t * 1.6 + 0.43 * sin(7 * t + i)
      const spread = Math.sqrt(i / 28) * (12 + 32 * sin(PI * t * 0.78) + 15 * t)
      return [spread * cos(spiral) + radius * sin(TAU * u),
        spread * sin(spiral) + radius * cos(TAU * u), t * length, 0.67 + 0.42 * sin(u * PI)]
    }, true)
  }
  const wave = deform(tail.finish(head, 'Ponytail', 0.47))
  return (t, wind) => {
    wave((x, y, z, p, i) => {
      const f = z / 425
      const curl = t * 4.4 - 6 * f + x * 0.01
      const lift = 56 * sin(f * PI * 1.26) - (213 - 146 * wind) * f * f
      p.setXYZ(i, x + f * (125 + 66 * sin(curl * 0.62)), 77 + y + lift + 23 * f * sin(curl),
        123 + z * (0.96 - (1 - wind) * f * 0.17) + 6 * sin(curl))
    })
  }
}

export function portrait(torso) {
  const head = group(torso, 'Head', 0, 669, -42)
  head.scale.setScalar(1.12)
  complexion(head)
  const blink = eyes(head)
  const ponytail = hairstyle(head)
  return (t, phase, steer, wind) => {
    const glance = smooth(sin(t * 0.67 - 1.4), 0.73, 0.99)
    head.rotation.set(0.405 + 0.024 * sin(phase * 2 - 0.5) + 0.03 * sin(t * 1.6) + 0.09 * glance,
      -1.35 * steer + 0.12 * sin(t * 0.86) + 0.33 * glance,
      0.03 * sin(t * 1.16) - 0.08 * glance, 'XYZ')
    blink(t)
    ponytail(t, wind)
  }
}
