import { Surface, V, TAU, sides, group, deform, smooth } from './cyclist-surface.js'

const { sin, cos, PI } = Math
const shell = '#e86a1b', orange = '#ff8027', binding = '#89351a', leather = '#673522'
const brass = '#e2ab56', thread = '#f5cb92', red = '#d31621', ruby = '#a31016'

function pack(torso) {
  const canvas = new Surface(), hardware = new Surface()
  const crease = (x, y, z, a, t, k) => {
    const fold = sin(8 * a + y * 0.026) + 0.8 * sin(5 * a - y * 0.058) + 0.45 * sin(17 * a + y * 0.013)
    return [x + 2 * fold, y, z + 2.4 * fold, k + 0.056 * fold]
  }
  canvas.loft(shell, [[93, 0, 0, 171, 0.41], [96, 108, 61, 171, 0.65],
    [119, 138, 77, 176, 0.86], [199, 149, 88, 173, 1], [314, 143, 78, 169, 1],
    [385, 148, 78, 170, 0.75], [434, 135, 62, 167, 0.54],
    [452, 114, 43, 161, 0.71], [461, 0, 0, 169, 0.8]], 32, 0.46, crease, 27)
  canvas.loft(leather, [[89, 0, 0, 172], [93, 109, 62, 172],
    [113, 140, 82, 176], [133, 148, 84, 175]], 28, 0.43)
  canvas.loft(orange, [[360, 139, 78, 168, 0.51], [365, 155, 89, 171, 0.91],
    [402, 153, 88, 172, 1], [443, 155, 77, 172, 1], [468, 131, 53, 171, 1],
    [469, 92, 32, 171, 0.8], [465, 0, 0, 171, 0.67]], 32, 0.44, crease)
  canvas.loft('#f57420', [[143, 75, 12, 259, 0.49], [155, 116, 27, 261, 0.85],
    [206, 122, 32, 259, 1], [269, 119, 34, 253, 1], [291, 111, 31, 252, 0.77],
    [304, 93, 18, 244, 0.9], [308, 0, 0, 241, 1]], 28, 0.42, crease)
  canvas.tube(binding, [[-119, 216, 267], [-108, 267, 282], [-63, 271, 286],
    [44, 271, 286], [109, 266, 280], [119, 213, 273]], 5, 20)
  canvas.tube('#ffc063', [[-109, 279, 273], [-73, 281, 283], [54, 281, 283], [111, 276, 276]], 3, 12)
  hardware.tube(brass, [[83, 271, 285], [98, 266, 291], [91, 240, 297], [84, 259, 293], [83, 271, 285]], 3, 8)
  canvas.tube(leather, [[-57, 453, 136], [-47, 508, 136], [0, 518, 135], [48, 505, 134],
    [57, 453, 136]].map(p => [...p, 9, 13]), null, 16, 8, V(0, 0, 1))
  for (const s of sides) {
    // Webbing bears on the shoulder, returns under the arm to the lower seam.
    const web = [[s * 85, 360, 138], [s * 100, 489, 87], [s * 107, 521, 37],
      [s * 106, 519, -38], [s * 110, 460, -101], [s * 116, 390, -132],
      [s * 123, 333, -129], [s * 141, 293, -95], [s * 161, 231, 12], [s * 141, 154, 139]]
    canvas.tube(leather, web.map(p => [...p, 23, 9]), null, 26, 10, V(1, 0, 0))
    hardware.tube(brass, [[s * 97, 356, -143], [s * 97, 375, -143],
      [s * 141, 375, -143], [s * 141, 356, -143], [s * 97, 356, -143]], 3, 10)
    const strap = [[s * 87, 432, 117], [s * 87, 469, 133], [s * 87, 475, 179],
      [s * 87, 462, 235], [s * 87, 406, 263], [s * 87, 365, 264],
      [s * 87, 324, 250], [s * 87, 298, 253]]
    canvas.tube(leather, strap.map(p => [...p, 15, 5]), null, 20, 8, V(1, 0, 0))
    const x = s * 87
    hardware.tube(brass, [[x - 20, 369, 265], [x - 20, 338, 265], [x + 20, 338, 265],
      [x + 20, 369, 265], [x - 20, 369, 265]], 4, 12)
    hardware.tube(brass, [[x, 341, 269], [x, 365, 269]], 3)
    hardware.bead(brass, x, 318, 256, 5)
    for (const edge of sides)
      for (let j = 0; j < 7; j++)
        canvas.tube(thread, [[x + edge * 11, 377 + j * 9, 264 - 0.18 * j * j],
          [x + edge * 11, 382 + j * 9, 264 - 0.18 * j * j]], 1.2, 1, 4)
    canvas.tube(binding, [[s * 108, 115, 248], [s * 134, 161, 233],
      [s * 135, 250, 224], [s * 133, 353, 224]], 3.7, 12)
  }
  // Embroidered floral roundel.
  canvas.bead('#fcd482', 0, 210, 292, 37, 37, 6, 16)
  canvas.bead('#165858', 0, 210, 295, 33, 33, 5, 16)
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5
    canvas.grid('#fff3d8', 3, 6, (u, t) => {
      const r = 28 * t, w = (u - 0.38) * sin(t * PI) * 19
      return [r * sin(a) + w * cos(a), 210 + r * cos(a) - w * sin(a), 302 - 3 * t]
    })
  }
  canvas.bead('#ffa228', 0, 210, 302, 6, 6, 2)
  canvas.finish(torso, 'Saffron canvas roll-top', 0.85)
  hardware.finish(torso, 'Buckles and zip', 0.3, 0.55)
}

export function clothing(torso) {
  pack(torso)
  const shirt = new Surface()
  const pleats = (x, y, z, a, t, shade) => {
    const loose = 1 - smooth(y, 142, 436)
    const f = sin(a * 9 + 5 * t) * 0.65 + sin(a * 14 - 8 * t) * 0.3 + 0.2 * cos(21 * a + 14 * t)
    const crease = sin(a * 3 - t * 23) * sin(5 * a + 6 * t)
    const fold = (3 + 10 * loose) * f + 7 * crease
    return [x + fold * cos(a), y + loose * (7 * sin(a * 5) - 27 * sin(a)),
      z + fold * sin(a), shade + fold * 0.011]
  }
  shirt.loft('#f8e9cc', [[45, 179, 133, 12, 0.75], [68, 182, 136, 9, 0.95],
    [136, 164, 128, 3, 1], [203, 151, 117, -2, 1], [273, 153, 117, -10, 1],
    [334, 175, 137, -16, 1], [388, 180, 134, -15, 1], [441, 193, 110, -3, 1],
    [477, 196, 94, 0, 1], [499, 158, 82, 3, 1], [517, 75, 63, 5, 0.63],
    [518, 0, 0, 2, 0.52]], 44, 0.92, pleats, 36)
  shirt.loft('#ead4ac', [[42, 170, 124, 11, 0.6], [45, 182, 137, 12, 1],
    [55, 183, 138, 10, 1]], 44, 0.92,
    (x, y, z, a, t, k) => pleats(x, y, z, a, t * 0.03, k))
  const placket = [[0, 86, -130], [0, 152, -129], [0, 253, -134], [0, 341, -157],
    [0, 397, -154], [0, 466, -107], [0, 506, -73]]
  shirt.tube('#efdbbb', placket.map(p => [...p, 12, 5]), null, 20, 8, V(1, 0, 0))
  for (const [, y, z] of placket.slice(1, 6)) shirt.bead('#fffce1', 0, y, z - 5, 6, 6, 3)
  for (const s of sides) {
    shirt.grid('#fff2d8', 5, 6, (u, v) => {
      const a = 27 + 75 * u
      return [s * (a + v * (67 - a)), 521 - 21 * u - v * (104 - 21 * u),
        -86 - 57 * v + u * 24 * (1 - v), 0.93 + 0.07 * v]
    })
  }
  const flutter = deform(shirt.finish(torso, 'Windblown linen', 0.9))
  return (t, wind) => {
    flutter((x, y, z, p, i) => {
      const slack = (1 - smooth(y, 35, 342)) * wind
      const wave = sin(t * 7 - z * 0.024 + y * 0.018) + 0.6 * sin(t * 10 + x * 0.039 - y * 0.01)
      p.setXYZ(i, x + slack * wave * x * 0.04, y + slack * 11 * wave, z + slack * (14 + 9 * wave))
    })
  }
}

export function scarf(torso) {
  const collar = group(torso, 'Silk neckerchief', 0, 534, -13)
  collar.rotation.x = 0.38
  const neck = new Surface()
  neck.loft(red, [[-48, 78, 82, 5, 0.63], [-33, 98, 97, 2, 1],
    [-14, 95, 93, -4, 0.83], [-5, 99, 94, -7, 1], [9, 89, 88, -10, 0.75],
    [26, 86, 84, -8, 1], [34, 60, 59, -7, 0.74]], 34, 1,
    (x, y, z, a, t, k) => [x + 3 * sin(a * 6 + 4 * t), y + 11 * sin(a + 3 * t) + 0.15 * z,
      z + 4 * sin(7 * a + 7 * t), k])
  neck.bead(ruby, -88, 4, 37, 43, 43, 35, 14)
  neck.tube('#ef382c', [[-107, -23, 6], [-113, -3, 28], [-99, 32, 58]], 21, 7, 10)
  neck.finish(collar, 'Bias folds and knot', 0.54)
  const tails = new Surface()
  // Cut a rounded bias into the flat pattern so the trim and all the folds
  // follow the same curve right up to the tip.
  const rows = 60
  for (const layer of [0, 1]) {
    const length = layer ? 761 : 1125
    tails.grid(layer ? '#c41416' : '#ec1b1c', 20, rows, (u, v, i, j) => {
      const edge = Math.min(i, 20 - i, rows - j)
      const paint = edge === 1 ? '#ffba68' : edge === 3 ? '#ff4b31' : null
      const bias = 54 * (u - 0.24) ** 2 + 23 * (2 * u - 1) ** 8
      const distance = length * v - bias * smooth(v, 0.72, 1)
      return [190 * (u - 0.5), layer, distance, (0.6 + 0.4 * smooth(v, 0, 0.15)) * (edge ? 1 : 0.81), paint]
    })
  }
  const stream = deform(tails.finish(collar, 'Silk tails', 0.53))
  return (t, wind) => {
    stream((x0, layer, distance, p, i) => {
      // A gust reaches both tails at the same distance from the knot.
      // Let the shorter one hang below the main wave, with a slight lag.
      const u = x0 / 190, v = distance / 1125
      const gust = t * 5.4 - 8.5 * v
      const wave = gust - layer * 0.38
      const twist = 0.84 + 0.62 * sin(gust * 0.58 + 0.6) + 0.16 * cos(t * 4.7 - v * 9)
      const spread = smooth(v, 0, 0.44)
      const hem = x0 * (layer ? 0.72 : 1) * (0.24 + 0.76 * spread)
      const billow = (0.4 + 0.6 * spread) * (11 * sin(wave + 7 * u) + 5 * cos(13 * u - v * 6))
      const x = -95 - 132 * smooth(v, 0, 0.28) - distance * (0.16 + layer * 0.10 + 0.092 * sin(gust * 0.48))
      const ripple = 104 * sin(wave) + 17 * cos(wave * 1.65)
      const y = 9 + v * (wind * ripple - 193 * layer) - distance * v * (0.85 - wind * 0.83)
      p.setXYZ(i, x - hem * cos(twist) + billow * sin(twist),
        y + hem * sin(twist) + billow * cos(twist),
        39 + distance * (0.47 + 0.46 * wind))
    })
  }
}
