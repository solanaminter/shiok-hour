import * as T from './vendor/three.module.min.js'

const points = [
  [0, 1.35, 0],
  [-2, 1.26, -21],
  [6, 2.4, -49],
  [3, 4.7, -84],
  [15, 9, -124],
  [41, 7, -142],
  [71, 5, -145],
  [114, 2, -165],
  [153, 1.2, -148],
  [164, 1.4, -111],
  [141, 3, -70],
  [148, 4, -30],
  [177, 10, 10],
  [166, 12, 52],
  [132, 7, 76],
  [85, 5, 68],
  [52, 2, 86],
  [17, 2, 84],
  [-12, 3, 66],
  [-16, 4, 37],
]
const track = new T.CatmullRomCurve3(
  points.map((p) => new T.Vector3(...p)),
  true,
)
track.arcLengthDivisions = 4096
export const length = track.getLength()
export function at(distance) {
  const progress = T.MathUtils.euclideanModulo(distance, length) / length
  const center = track.getPointAt(progress)
  const tangent = track.getTangentAt(progress)
  const right = new T.Vector3(-tangent.z, 0, tangent.x).normalize()
  return { center, tangent, right }
}
export function ground(frame, offset) {
  const p = frame.center.clone().addScaledVector(frame.right, offset)
  const x = Math.abs(offset)
  const shore = Math.sin(p.z * 0.042 + p.x * 0.018 + 1) * Math.sign(offset)
  const bank = T.MathUtils.smoothstep(shore, -0.58, 0.7)
  const wave = 0.52 + 0.27 * Math.sin(p.x * 0.217 + p.z * 0.081) + 0.21 * Math.sin(p.z * 0.23)
  const slope = T.MathUtils.smoothstep(x, 2, 12)
  const width = 3.3 + bank * 10 + wave * 2.5
  p.y += slope * (wave * 4.2 * bank - 0.67)
  p.y = T.MathUtils.lerp(p.y, -2, T.MathUtils.smoothstep(x, width, width + 6))
  return p
}
export function randomSequence(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}
export function texture(image, repeat = false) {
  const map = new T.Texture(image)
  if (repeat) map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 2
  map.needsUpdate = true
  return map
}
