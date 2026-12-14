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
  const nose = 6 * bell(x, 9) * bell(y + 1, 27) + 11 * bell(x, 10) * bell(y + 19, 9)
    + 4 * bell(u - 8, 6) * bell(y + 22, 6)
  const brow = 4 * bell(u - 30, 23) * bell(y - 22, 8)
  const socket = 3 * bell(u - 31, 18) * bell(y - 7, 11)
  const cheek = 6 * bell(u - 39, 19) * bell(y + 12, 17)
  const mouth = 4 * bell(x, 23) * bell(y + 41, 14) + 3 * bell(x, 18) * bell(y + 71, 9)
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
  portrait.grid(skin, 60, 48, (u, t) => {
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
    const k = 1 - 0.17 * bell(uEye, 21) * bell(y - 8, 10) - 0.21 * bell(x, 16) * bell(y + 28, 5)
      - 0.14 * bell(x, 27) * bell(y + 51, 5) - 0.4 * smooth(y, 50, 88)
    const blush = bell(abs(x) - 44, 20) * bell(y + 15, 11)
    const tint = 0xed0000 + Math.round(172 - 27 * blush) * 256 + Math.round(131 - 4 * blush)
    return [x, chin, face(x, y), k, tint]
  }, true)
  for (const s of sides) {
    portrait.grid('#a0503b', 6, 2, (u, v) => {
      const x = s * (4 + 4 * u), y = -24 + 1.4 * sin(PI * u) * v
      return [x, y, face(x, y) - 0.6]
    })
    portrait.grid('#372121', 20, 3, (u, v) => {
      const x = s * (13 + 40 * u)
      const y = 26 + 5.4 * sin(u * 2.86) - u + v * (1 + 3.4 * sin(PI * u + 0.6))
      return [x, y, face(x, y) - 1.5, 1.5 - 0.9 * u]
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
    portrait.grid(s > 0 ? '#b85248' : '#e77d6a', 24, 5, (u, v) => {
      const x = (u - 0.5) * 49
      const edge = sin(u * PI)
      const fullness = s > 0 ? 2 + 1.4 * bell(abs(x) - 7, 4.5) : 4.8
      const y = -33 - 7 * edge + s * fullness * v * edge
      return [x, y, face(x, y) - 1.2 - (2.7 - 2 * v ** 2) * edge, v === 0 ? 0.26 : 1]
    })
  }
  portrait.finish(head, 'Portrait', 0.75, 0, 0)
}

function eyes(head) {
  const eye = new Surface()
  for (const s of sides) {
    const lid = (u, v) => {
      const x = 13 + u * 38
      const y = 4.6 + u * 2 + sin(PI * u) ** 0.76 * v
      return [s * x, y, face(x, y) - 1.3 - sin(PI * u) * (5 - 0.035 * v * v)]
    }
    eye.grid('#fff9e9', 16, 7, (u, v) => [...lid(u, blend(-6.9, 10.1, v)), 1 - v * 0.21])
    // Fit the iris to the curved white of the eye, cropped at both lids.
    eye.grid('#28141a', 24, 5, (u, v, i, j) => {
      const r = [0, 4, 4.9, 8, 8.7, 9.5][j]
      const x = 30.8 + r * cos(u * TAU)
      const f = (x - 13) / 38
      const y = (2.4 + r * sin(u * TAU) - f * 2) / sin(PI * f) ** 0.76
      const [px, py, pz] = lid(f, Math.max(-6.9, Math.min(10.1, y)))
      const amber = y < 1 ? '#ae622e' : '#64332a'
      return [px, py, pz - 0.6, 1, j === 2 || j === 3 ? amber : null]
    }, true)
    eye.grid('#271517', 22, 3, (u, v) => {
      const [x, y, z] = lid(u, 9.9)
      return [x + s * u ** 6 * 5, y + v * (0.7 + 3.1 * sin(PI * u)) + 3 * u ** 6, z - v * 0.7]
    })
    eye.grid('#955540', 21, 2, (u, v) => {
      const [x, y] = lid(u, 15.2)
      return [x, y + v, face(x, y + v) - 0.8]
    })
    const [x, y, z] = lid(0.47 + s * 0.092, 5)
    eye.bead('#fffce7', x, y, z - 1.3, 2, 2, 1.5, 8)
    const [x2, y2, z2] = lid(0.47 - s * 0.102, -3)
    eye.bead('#ffe2a1', x2, y2, z2 - 0.9, 1, 1, 1, 6)
  }
  const wink = deform(eye.finish(head, 'Eyes and lashes', 0.46))
  const closed = new Surface()
  for (const s of sides) {
    closed.grid('#38202a', 16, 2, (u, v) => {
      const x = s * (13 + u * 38)
      const y = 5 - 3 * sin(PI * u) + v * 2.3
      return [x, y, face(x, y) - 1.4]
    })
  }
  const lash = closed.finish(head, 'Closed lids')
  lash.visible = false
  let previous = 0
  return (t) => {
    const blink = bell((t + 1.2) % 4.1 - 2.1, 0.064)
    if (!previous && blink < 0.001) return
    previous = blink < 0.001 ? 0 : blink
    lash.visible = previous > 0.78
    wink((x, y, z, p, i) => p.setXYZ(i, x, blend(y, 4, previous), z + previous * 2.7))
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
    const a = TAU * i / 51
    cap.grid(locks[i % locks.length], 2, 12, (u, t) => {
      const b = a + (u - 0.5) * (0.065 + 0.04 * cos(i * 4)) + t * (1.15 * sin(a) + 0.3)
      return groom(b, t * 0.94, -15 + (17 + 2 * sin(PI * u)) * smooth(t, 0, 0.1))
    })
  }
  for (const s of sides) {
    // Short, asymmetrical fringe, swept out of the eyes.
    for (let i = 0; i < 6; i++) {
      const x = i * 8
      cap.tube(locks[i % 5], [[-10 + s * x, 93, -43, 6],
        [-9 + s * (x + 7), 79, -73 + x * 0.31, 11],
        [-6 + s * (x + 17), 63, -87 + x * 0.44, 9],
        [s * (x + 26), 52 + 4 * s, -88 + x * 0.54, 6],
        [s * (x + 35), 37 + 7 * sin(i) + 4 * s, -86 + x * 0.82, 0.35]], null, 12, 7)
    }
    for (let i = 0; i < 9; i++) {
      const x = 59 + i * 2.2, z = -54 + i * 4.3, f = sin(i * 4 + s)
      cap.tube(locks[i % 5], [[53 * s, 74, z - 6, 2], [(x + 2) * s, 47, z - 1, 4],
        [(x + 7) * s, 19, z + f * 7, 3.6], [(x + 6 + f * 4) * s, -8, z + 5, 2],
        [(x + 13) * s, -27 - 13 * f, z + 15, 1],
        [(x + 19 + f * 10) * s, -35 - 16 * f, z + 48 + i, 0.12]], null, 11, 5)
    }
  }
  cap.bead(hair, 0, 67, 86, 49, 47, 43, 14)
  cap.bead('#a6201b', 0, 72, 115, 36, 36, 21, 14)
  cap.bead('#e33121', 0, 77, 121, 37, 34, 13, 16)
  cap.finish(head, 'Swept hair and temple wisps', 0.48)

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
