import { Surface, V, TAU, group, sides } from './cyclist-surface.js'

const paint = '#078c8c', highlight = '#26bab2', rubber = '#241f21'
const leather = '#8d4228', trim = '#492627', alloy = '#b7c3c5', brass = '#dea653'
const { sin, cos, PI } = Math
export const grip = (side) => V(274 * side, 1070, -373)

function wheel(parent, z) {
  const rim = group(parent, 'Wheel', 0, 345, z)
  const tires = new Surface(), metal = new Surface()
  // Radial lathe. Gum sidewalls meet the darker contact patch flush.
  const revolve = (batch, color, profile, n = 64) => {
    batch.grid(color, n, profile.length - 1, (u, t, i, j) => {
      const [x, r, k] = profile[j]
      return [x, r * sin(u * TAU), r * cos(u * TAU), k]
    }, true)
  }
  revolve(tires, rubber, [[-20, 332], [-16, 339], [-8, 344], [0, 345], [8, 344], [16, 339], [20, 332]])
  for (const s of sides) {
    revolve(tires, '#ba8152', [[14 * s, 307, 0.6], [19 * s, 313, 0.8], [21 * s, 322], [20 * s, 332, 0.8]])
    revolve(metal, alloy, [[0, 288], [12 * s, 290], [13 * s, 305], [15 * s, 309], [13 * s, 310]])
    revolve(metal, '#38424c', [[12.4 * s, 293], [13.2 * s, 302]])
    revolve(metal, alloy, [[30 * s, 12], [31 * s, 27], [35 * s, 27], [37 * s, 14], [47 * s, 12]], 20)
    metal.bead(brass, 59 * s, 0, 0, 8, 11, 11)
  }
  revolve(metal, alloy, [[-53, 10], [-24, 13], [22, 13], [53, 10]], 16)
  for (let i = 0; i < 32; i++) {
    const a = TAU * i / 32, b = a + (i % 4 < 2 ? 0.83 : -0.83)
    const end = [0, 290 * sin(a), 290 * cos(a)]
    metal.tube(alloy, [[i % 2 ? -33 : 33, 23 * sin(b), 23 * cos(b)], end], 2.1, 1, 5)
  }
  metal.tube(brass, [[0, 290, 0], [0, 265, 0]], 3)
  tires.finish(rim, 'Touring tyres', 0.87)
  metal.finish(rim, 'Cross-laced rims', 0.3, 0.65)
  return rim
}

function mudguard(batch, z, front) {
  const begin = front ? -0.75 : -1.12, end = front ? 1.32 : 1.69
  batch.grid(paint, 8, 40, (u, v) => {
    const a = begin + (end - begin) * v, b = (u - 0.5) * 2.7
    const r = 342 + 26 * cos(b)
    return [29 * sin(b), 345 + r * cos(a), z + r * sin(a), u === 0 || u === 1 ? 0.55 : 1]
  })
  for (const s of sides) {
    batch.tube(alloy, [[s * 56, 345, z], [s * 31, 424, z + 346]], 3)
  }
}

function transmission(frame, root) {
  const crank = group(root, 'Crankset', 0, 335, 25)
  const drive = new Surface()
  for (const s of sides) {
    drive.tube(alloy, [[s * 69, 0, 0, 19], [s * 72, 0, s * 50, 13],
      [s * 76, 0, s * 143, 10], [s * 76, 0, s * 163, 11]], null, 5, 10)
    drive.bead(alloy, 71 * s, 0, 0, 14, 20, 20)
    drive.bead('#435565', 83 * s, 0, 0, 5, 10, 10)
    drive.tube(alloy, [[s * 70, 0, s * 163], [s * 117, 0, s * 163]], 8)
    frame.tube('#3e4946', [[61, 335 + 92 * s, 25], [61, 345 + 36 * s, 560]], 5, 1, 6)
  }
  drive.grid(alloy, 56, 3, (u, t) => {
    const r = t < 0.5 ? 74 : 94
    return [t === 0 || t === 1 ? 56 : 66, r * sin(u * TAU), r * cos(u * TAU)]
  }, true)
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5
    drive.tube(alloy, [[61, 0, 0], [61, 84 * sin(a), 84 * cos(a)]], 8)
    drive.bead(brass, 66, 81 * sin(a), 81 * cos(a), 5)
  }
  frame.tube('#6d787a', [[56, 345, 560], [66, 345, 560]], 37, 1, 20)
  drive.finish(crank, 'Polished crank arms', 0.26, 0.7)
  return crank
}

function luggage(frame) {
  frame.tube(alloy, [[-78, 736, 402], [-76, 736, 690], [-59, 736, 732],
    [59, 736, 732], [76, 736, 690], [78, 736, 402]], 6, 18)
  for (const z of [432, 580, 683])
    frame.tube(alloy, [[-78, 735, z], [78, 735, z]], 4)
  frame.bead(trim, 0, 728, 740, 35, 24, 17)
  frame.bead('#fe2920', 0, 729, 749, 30, 19, 15)
  for (const s of sides) {
    for (const z of [437, 695])
      frame.tube(alloy, [[s * 53, 345, 560], [s * 74, 734, z]], 5)
    frame.tube(alloy, [[s * 78, 736, 435], [s * 30, 751, 145]], 5)
    // Waxed leather saddlebag, overlapping gussets, pin buckles and edging.
    const body = (x, y, z, a, t, k) => [
      x + s * (120 + 3 * sin(2 * a + t * 7)), y, z + 576, k,
    ]
    frame.loft('#88462c', [[445, 0, 0, 0, 0.55], [449, 44, 97, 0, 0.75],
      [475, 53, 122, 0, 1], [576, 57, 126, 0, 0.86], [645, 52, 122, 0, 0.43],
      [710, 43, 111, 0, 0.6]], 24, 0.39, body)
    frame.loft('#ad5d32', [[611, 58, 130, 0], [620, 62, 135, 0], [681, 57, 131, 0],
      [705, 51, 126, 0], [718, 31, 112, 0], [721, 0, 0, 0]], 24, 0.41, body)
    for (const z of [507, 643]) {
      frame.tube(trim, [[67 * s, 688, z], [88 * s, 723, z], [155 * s, 721, z],
        [178 * s, 690, z], [184 * s, 623, z], [179 * s, 552, z], [174 * s, 527, z]].map(p => [...p, 13, 4]),
      null, 14, 8, V(0, 0, 1))
      frame.tube(brass, [[182 * s, 598, z - 15], [182 * s, 574, z - 15],
        [182 * s, 574, z + 15], [182 * s, 598, z + 15], [182 * s, 598, z - 15]], 3)
      frame.bead(brass, 180 * s, 547, z, 4)
    }
  }
}

function basket(batch) {
  // Two-tone interlacing and doubled rim, with a spray of small frangipani.
  const willow = ['#91512c', '#bb783c', '#cf924b', '#ac6838']
  const weave = (a, v, bias) => [(137 + v * 46 + bias) * cos(a),
    791 + v * 212, -635 + (104 + v * 29 + bias) * sin(a)]
  for (let i = 0; i < 32; i++)
    batch.tube(willow[i % 3], [weave(i * TAU / 32, 0, 0), weave(i * TAU / 32, 1, 0)], 5, 1, 5)
  batch.bead(trim, 0, 792, -635, 140, 9, 109, 20)
  for (let i = 0; i <= 17; i++) {
    batch.grid(willow[i % 4], 64, 2, (u, v) => {
      const a = u * TAU
      return [...weave(a, (i + 1.06 * v) / 18, 4.5 * cos(a * 16 + i * PI) + sin(v * PI)),
        (v === 0 ? 0.53 : 1) + 0.13 * cos(a * 16 + i * PI)]
    }, true)
  }
  for (const v of [0, 1])
    batch.tube('#cb9357', Array.from({ length: 41 }, (_, i) => weave(i * TAU / 40, v, 1)), 8)
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, r = Math.sqrt(i / 26)
    const x = r * 170 * cos(a), y = 1110 - r * 62 + 32 * sin(i * 7), z = r * 128 * sin(a) - 635
    batch.tube('#446034', [[x * 0.25, 904, -635], [x, y, z]], 3, 1, 4)
    batch.grid(i % 2 ? '#466532' : '#74853b', 2, 5, (u, v) => {
      const w = (u - 0.5) * 54 * sin(v * PI)
      return [x * (0.6 + v) + w * sin(a), 951 + 89 * sin(v * 2.25) - Math.abs(w) / 3,
        (z + 635) * (0.6 + v) - 635 - w * cos(a), 0.5 + v * 0.6]
    })
    if (i % 3 === 1) continue
    for (let p = 0; p < 5; p++) {
      const b = p * TAU / 5 + a
      batch.grid(i % 4 === 0 ? '#f67342' : '#fff4d8', 2, 4, (u, v) => {
        const w = (u - 0.5) * 32 * sin(v * 2.86)
        return [x + 37 * v * cos(b) + w * sin(b), y + 12 * sin(v * 2) + 8 * u + 15 * v * cos(b - a),
          z + 37 * v * sin(b) - w * cos(b), 0.62 + 0.37 * v]
      })
    }
    batch.bead('#ffa328', x, y + 10, z, 10, 8, 10, 6)
  }
}

function cockpit(fork) {
  const bars = new Surface(), cargo = new Surface()
  bars.tube(alloy, [[0, 885, -398], [0, 1000, -363], [0, 1053, -429]], 15, 7, 12)
  bars.tube(alloy, [[-337, 1070, -373], [-219, 1070, -373], [-98, 1050, -425],
    [0, 1053, -429], [98, 1050, -425], [219, 1070, -373], [337, 1070, -373]], 12, 24, 10)
  for (const s of sides) {
    bars.tube(paint, [[0, 840, -411, 21], [s * 48, 741, -441, 17],
      [s * 52, 454, -515, 13], [s * 52, 345, -560, 10]], null, 14, 12)
    bars.tube(leather, [[s * 218, 1070, -373], [s * 336, 1070, -373]], 16, 1, 12)
    for (const x of [215, 335]) {
      bars.tube(brass, [[s * x, 1070, -373], [s * (x + 6), 1070, -373]], 17, 1, 12)
    }
    bars.bead(leather, s * 341, 1070, -373, 4, 16, 16, 12)
    bars.tube(alloy, [[s * 206, 1070, -378], [s * 211, 1065, -416], [s * 259, 1051, -435],
      [s * 319, 1045, -427]], 5, 9)
    bars.tube(rubber, [[s * 211, 1065, -414], [s * 118, 981, -468], [s * 81, 908, -457],
      [s * 12, 816, -421]], 3, 14, 5)
    bars.tube(trim, [[s * 50, 345, -560], [s * 75, 790, -670]], 5)
    bars.tube(alloy, [[s * 73, 1003, -515], [s * 57, 1003, -413], [0, 1004, -374]], 6)
  }
  bars.bead(brass, -179, 1092, -394, 29, 21, 29, 16)
  bars.bead(trim, 0, 752, -769, 44, 44, 42, 16)
  bars.bead(brass, 0, 752, -790, 42, 42, 20, 16)
  bars.bead('#fff5c6', 0, 752, -797, 38, 38, 23, 16)
  bars.tube(trim, [[0, 789, -716], [0, 753, -763]], 8)
  mudguard(bars, -560, true)
  basket(cargo)
  cargo.finish(fork, 'Wicker and flowers', 0.86)
  bars.finish(fork, 'Fork, brake levers and cables', 0.35, 0.33)
}

export function bicycle(root) {
  const frame = new Surface(), enamel = new Surface()
  const pivot = group(root, 'Headset', 0, 930, -384)
  const fork = group(pivot, 'Steering assembly', 0, -930, 384)
  const axis = V(0, 1, 0.3).normalize()
  const front = wheel(fork, -560), rear = wheel(root, 560)
  const crank = transmission(enamel, root)
  cockpit(fork)
  mudguard(enamel, 560, false)
  enamel.tube(paint, [[0, 335, 25], [0, 825, 136]], 18, 1, 16)
  enamel.tube(paint, [[0, 335, 25, 25], [0, 436, -122, 25], [0, 747, -328, 22],
    [0, 840, -410, 20]], null, 16, 16)
  enamel.tube(paint, [[0, 662, 97], [0, 696, -117], [0, 830, -327], [0, 913, -390]], 14, 16, 12)
  enamel.tube(paint, [[0, 813, -419], [0, 960, -375]], 26, 1, 16)
  enamel.tube(alloy, [[0, 821, 136], [0, 930, 161]], 13, 1, 12)
  enamel.tube(paint, [[-54, 335, 25], [54, 335, 25]], 29, 1, 16)
  for (const s of sides) {
    enamel.tube(paint, [[s * 48, 345, 560], [s * 45, 638, 293], [s * 9, 793, 132]], 10, 8, 10)
    enamel.tube(paint, [[s * 48, 345, 560], [s * 44, 337, 235], [s * 31, 335, 25]], 12, 8, 10)
    enamel.tube(highlight, [[s * 16, 670, 95], [s * 16, 744, 115]], 3)
    enamel.tube(brass, [[s * 15, 949, 26], [s * 21, 911, 145], [s * 53, 935, 237]], 4, 7)
  }
  for (const y of [819, 844, 932, 956])
    enamel.tube(brass, [[0, y, -384 + (y - 930) * 0.3], [0, y + 6, -384 + (y - 924) * 0.3]], 27, 1, 16)
  frame.loft(leather, [[926, 1, 1, 195], [932, 66, 96, 165], [947, 86, 138, 139],
    [963, 81, 137, 139], [974, 63, 117, 153], [978, 0, 0, 173]], 28, 0.8,
    (x, y, z) => [x * (0.32 + 0.68 * Math.min(1, z / 191)), y, z])
  luggage(frame)
  frame.finish(root, 'Leather saddle and panniers', 0.58)
  enamel.finish(root, 'Enamel step-through frame', 0.27, 0.42)
  return (distance, phase, steer) => {
    front.rotation.x = rear.rotation.x = -distance / 0.345
    crank.rotation.x = -phase
    pivot.quaternion.setFromAxisAngle(axis, -steer)
    pivot.updateMatrix()
    fork.updateMatrix()
    return pivot.matrix.clone().multiply(fork.matrix)
  }
}
