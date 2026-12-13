import * as T from './vendor/three.module.min.js'
import { builder } from './structures.js'

const vec = (...p) => new T.Vector3(...p)
const tau = Math.PI * 2
const jade = '#047e80',
  ink = '#23323d',
  ivory = '#fff3d7',
  chestnut = '#90421c'
const gold = '#f2b853',
  amber = '#ff761e',
  red = '#da2910',
  hair = '#211c26',
  skin = '#edaa75'
const tilt = (angle) => new T.Quaternion().setFromAxisAngle(vec(1, 0, 0), angle)

function part(parent, geometry, color) {
  const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ color, roughness: 0.77 }))
  parent.add(mesh)
  return mesh
}

function bicycle(root) {
  const { link, add, finish } = builder()
  const rear = vec(0, 0.345, 0.56),
    front = vec(0, 0.345, -0.56)
  const seat = vec(0, 0.95, 0.18),
    hub = vec(0, 0.335, 0.025),
    bar = vec(0, 0.91, -0.38)
  const wheels = [front, rear].map((point) => {
    const wheel = new T.Group()
    wheel.position.copy(point)
    root.add(wheel)
    const spokes = builder()
    for (let i = 0; i < 24; i++) {
      const a = (tau * i) / 24
      spokes.link(
        '#a59e85',
        vec(((i % 2) - 0.5) * 0.061, 0, 0),
        vec(0, 0.32 * Math.sin(a), 0.32 * Math.cos(a)),
        0.0033,
      )
    }
    spokes.finish(wheel)
    for (const [radius, width, color] of [
      [0.323, 0.025, ink],
      [0.298, 0.009, gold],
    ]) {
      part(wheel, new T.TorusGeometry(radius, width, 8, 44), color).rotation.y = Math.PI / 2
    }
    link(gold, point.clone().add(vec(0.065, 0, 0)), point.clone().add(vec(-0.065, 0, 0)), 0.037)
    return wheel
  })
  link(jade, hub, seat, 0.023)
  link(jade, hub, bar, 0.026)
  link(jade, bar, vec(0, 0.79, 0.14), 0.021)
  link(gold, bar, vec(0, 1.09, -0.39), 0.021)
  link(ink, vec(-0.335, 1.09, -0.39), vec(0.335, 1.09, -0.39), 0.017)
  for (const s of [-1, 1]) {
    const a = rear.clone().add(vec(s * 0.052, 0, 0))
    link(jade, a, seat, 0.014)
    link(jade, a, hub, 0.017)
    link(jade, front.clone().add(vec(s * 0.045, 0, 0)), bar, 0.017)
    link(chestnut, vec(s * 0.34, 1.09, -0.39), vec(s * 0.225, 1.09, -0.39), 0.024)
    link(ink, a, vec(s * 0.065, 0.734, 0.59), 0.011)
    add('block', chestnut, vec(s * 0.103, 0.564, 0.56), [0.116, 0.259, 0.256])
    add('block', '#c5682b', vec(s * 0.103, 0.665, 0.56), [0.127, 0.076, 0.268])
    for (const z of [0.49, 0.63]) {
      add('block', '#633c2a', vec(s * 0.103, 0.64, z), [0.134, 0.146, 0.027])
      add('block', gold, vec(s * 0.17, 0.616, z), [0.013, 0.033, 0.034])
    }
  }
  add('crown', chestnut, seat, [0.13, 0.047, 0.172])
  add('block', ink, vec(0, 0.733, 0.56), [0.18, 0.026, 0.32])
  add('crown', red, vec(0, 0.727, 0.74), [0.043, 0.036, 0.024])
  add('crown', ivory, vec(0, 0.935, -0.462), [0.057, 0.057, 0.05])
  add('taper', '#bb7a41', vec(0, 0.884, -0.629), [0.23, 0.228, 0.184])
  for (let i = 0; i < 6; i++)
    add('rod', '#e9ad63', vec(0, 0.81 + i * 0.036, -0.629), [
      0.118 + i * 0.023,
      0.014,
      0.094 + i * 0.019,
    ])
  for (let i = 0; i < 15; i++) {
    const x = Math.sin(i * 5) * 0.138,
      z = -0.65 + 0.091 * Math.cos(i * 21)
    const bloom = vec(x, 1.07 + 0.036 * Math.sin(i * 9), z)
    link('#467642', vec(0, 0.94, -0.637), bloom, 0.008)
    add('crown', [ivory, '#ffb817', '#fb7244'][i % 3], bloom, [0.047, 0.045, 0.049])
  }
  finish(root)
  return wheels
}

function rider(root) {
  const body = new T.Group()
  root.add(body)
  const { add, link, finish } = builder()
  add('crown', '#233758', vec(0, 1.04, 0.153), [0.172, 0.162, 0.165])
  add('crown', ivory, vec(0, 1.281, 0.047), [0.204, 0.314, 0.159], tilt(-0.4))
  add('crown', ivory, vec(0, 1.158, 0.093), [0.218, 0.126, 0.18])
  link(skin, vec(0, 1.402, -0.014), vec(0, 1.612, -0.083), 0.079)
  add('crown', skin, vec(0, 1.664, -0.107), [0.151, 0.185, 0.145])
  add('crown', hair, vec(0, 1.716, -0.068), [0.174, 0.182, 0.184])
  add('crown', skin, vec(0, 1.636, -0.242), [0.022, 0.025, 0.024])
  link('#a54635', vec(-0.028, 1.588, -0.23), vec(0.028, 1.588, -0.23), 0.007)
  for (const sign of [-1, 1]) {
    const shoulder = vec(0.17 * sign, 1.409, -0.029)
    const elbow = vec(0.291 * sign, 1.216, -0.126)
    const hand = vec(0.288 * sign, 1.103, -0.39)
    link(ivory, elbow, shoulder, 0.092, 'taper')
    add('crown', ivory, shoulder, [0.093, 0.097, 0.095])
    add('crown', ivory, elbow, [0.065, 0.061, 0.069])
    link(skin, elbow, hand, 0.043)
    add('crown', skin, hand, [0.045, 0.047, 0.06])
    add('crown', hair, vec(sign * 0.137, 1.661, -0.112), [0.041, 0.134, 0.078])
    add('crown', skin, vec(sign * 0.143, 1.644, -0.078), [0.032, 0.044, 0.03])
    add('crown', gold, vec(sign * 0.154, 1.61, -0.08), [0.014, 0.024, 0.014])
    add('crown', hair, vec(0.056 * sign, 1.669, -0.241), [0.019, 0.026, 0.012])
    add('crown', ivory, vec(0.054 * sign, 1.677, -0.252), [0.006, 0.008, 0.004])
    link(hair, vec(0.037 * sign, 1.709, -0.242), vec(0.078 * sign, 1.711, -0.23), 0.006)
    link(chestnut, vec(0.159 * sign, 1.455, -0.05), vec(0.14 * sign, 1.25, -0.055), 0.025)
    link(chestnut, vec(0.158 * sign, 1.456, -0.06), vec(0.123 * sign, 1.42, 0.171), 0.028)
  }
  // Canvas roll-top pack, brass clips, shoulder webbing.
  add('block', '#cc5219', vec(0, 1.29, 0.212), [0.282, 0.34, 0.18], tilt(-0.32))
  add('crown', amber, vec(0, 1.403, 0.19), [0.184, 0.096, 0.136])
  add('block', amber, vec(0, 1.238, 0.318), [0.238, 0.153, 0.077], tilt(-0.28))
  for (const sign of [-1, 1]) {
    link(chestnut, vec(sign * 0.087, 1.441, 0.273), vec(sign * 0.087, 1.327, 0.328), 0.017)
    add('block', gold, vec(sign * 0.087, 1.345, 0.334), [0.043, 0.042, 0.015])
  }
  add('crown', ivory, vec(0, 1.25, 0.362), [0.029, 0.029, 0.014])
  add('crown', red, vec(0, 1.515, -0.042), [0.163, 0.068, 0.172])
  add('crown', '#ff5320', vec(0, 1.542, -0.062), [0.151, 0.04, 0.15])
  add('crown', red, vec(0, 1.802, 0.106), [0.066, 0.066, 0.053])
  for (let i = 0; i < 8; i++)
    add(
      'crown',
      hair,
      vec(0.105 * Math.sin(i * 0.86), 1.793, -0.184 + 0.02 * Math.cos(i)),
      [0.059, 0.079, 0.066],
    )
  finish(body)
  return body
}

function legs(root) {
  const pivots = [-1, 1].map((side) => {
    const thigh = part(root, new T.CylinderGeometry(0.083, 0.064, 1, 13), '#263957')
    const shin = part(root, new T.CylinderGeometry(0.057, 0.034, 1, 12), skin)
    const knee = part(root, new T.SphereGeometry(0.065, 12, 9), skin)
    const shoe = part(root, new T.SphereGeometry(1, 14, 10), ivory)
    shoe.scale.set(0.055, 0.055, 0.122)
    const pedal = part(root, new T.BoxGeometry(0.115, 0.024, 0.071), ink)
    const crank = part(root, new T.CylinderGeometry(0.012, 0.012, 1, 8), gold)
    const hip = vec(side * 0.102, 1.015, 0.148)
    const hub = vec(side * 0.109, 0.335, 0.025)
    const angle = side > 0 ? 0 : Math.PI
    return { side, thigh, shin, knee, shoe, pedal, crank, hip, hub, angle }
  })
  const up = vec(0, 1, 0),
    axis = vec()
  function align(mesh, a, b) {
    mesh.position.lerpVectors(a, b, 0.5)
    mesh.scale.y = axis.subVectors(a, b).length()
    mesh.quaternion.setFromUnitVectors(up, axis.normalize())
  }
  return (phase) => {
    for (const { side, thigh, shin, knee, shoe, pedal, crank, hip, hub, angle } of pivots) {
      const a = phase + angle
      pedal.position.set(side * 0.133, 0.335 + 0.163 * Math.sin(a), 0.025 + 0.163 * Math.cos(a))
      shoe.position.copy(pedal.position).add(vec(0, 0.063, 0.024))
      const ankle = shoe.position.clone().add(vec(0, 0.037, 0.053))
      // Solve a two-link knee in the plane of the pedal stroke.
      const dy = hip.y - ankle.y,
        dz = hip.z - ankle.z
      const d = Math.hypot(dy, dz)
      const bend = Math.sqrt(Math.max(0.0, 0.428 ** 2 - (d * d) / 4))
      knee.position
        .lerpVectors(hip, ankle, 0.5)
        .add(vec(side * 0.022, (bend * dz) / d, (-bend * dy) / d))
      align(thigh, hip, knee.position)
      align(shin, knee.position, ankle)
      align(crank, hub, pedal.position)
    }
  }
}

function wind(body) {
  const cloth = new T.PlaneGeometry(1, 1, 8, 32)
  const mesh = part(body, cloth, red)
  mesh.material.side = T.DoubleSide
  mesh.material.vertexColors = true
  const coords = cloth.attributes.position
  const colors = []
  for (let i = 0; i < coords.count; i++) {
    const edge = i % 9 === 1 || i % 9 === 7 || Math.floor(i / 9) === 31
    colors.push(...(edge ? [1.4, 6, 1.5] : [1, 0.85, 0.9]))
  }
  cloth.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  mesh.frustumCulled = false
  const locks = Array.from({ length: 9 }, (_, i) => {
    const lock = part(body, new T.SphereGeometry(0.069 - i * 0.004, 9, 6), hair)
    lock.scale.z = 1.5
    lock.scale.y = 1.25
    return lock
  })
  return (t, v) => {
    const lift = Math.min(1, 0.12 + v / 9)
    for (let j = 0; j <= 32; j++) {
      const f = j / 32,
        flutter = t * 5 - f * 8
      for (let i = 0; i <= 8; i++) {
        const u = i / 8 - 0.5
        const x = -0.095 - f * (0.68 + 0.18 * Math.sin(flutter * 0.48)) + 0.36 * u
        const y =
          1.54 +
          f * (0.15 * Math.sin(flutter) + 0.09 * Math.sin(t * 2 + f * 5) - 0.76 * (1 - lift)) +
          0.09 * u * Math.sin(flutter * 1.3) +
          0.017 * Math.sin(u * 10 + flutter)
        coords.setXYZ(j * 9 + i, x, y, 0.08 + f * (1.03 + 0.65 * lift) - 0.07 * Math.abs(u))
      }
    }
    coords.needsUpdate = true
    cloth.computeVertexNormals()
    locks.forEach((lock, i) => {
      const u = i / 9
      lock.position.set(
        (0.14 + 0.098 * Math.sin(t * 4 - u * 4)) * u,
        1.804 + 0.05 * Math.sin(u * 3.8) - u * u * (0.36 - 0.21 * lift),
        0.13 + u * (0.23 + 0.21 * lift),
      )
    })
  }
}

export function buildCyclist() {
  const root = new T.Group()
  const wheels = bicycle(root)
  const body = rider(root)
  const step = legs(root)
  const flutter = wind(body)
  function update(t, distance, phase, v) {
    for (const wheel of wheels) wheel.rotation.x = -distance / 0.345
    body.position.y = 0.008 * Math.sin(phase * 2)
    body.rotation.z = 0.012 * Math.sin(phase)
    step(phase)
    flutter(t, v)
  }
  return { root, update }
}
