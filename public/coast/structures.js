import * as T from './vendor/three.module.min.js'
import { at, ground, length, randomSequence } from './course.js'

// Batch geometry by shape so the city, fences and distant hills cost a handful of draws.
export function builder() {
  const batches = new Map()
  const matrix = new T.Matrix4()
  const up = new T.Vector3(0, 1, 0)
  const shapes = {
    block: new T.BoxGeometry(),
    crown: new T.IcosahedronGeometry(1, 1),
    leaf: new T.IcosahedronGeometry(1),
    stone: new T.DodecahedronGeometry(1),
    rod: new T.CylinderGeometry(1, 1, 1, 7),
    taper: new T.CylinderGeometry(1, 0.4, 1, 9),
  }
  function add(shape, color, point, scale, rotation = new T.Quaternion()) {
    if (!batches.has(shape)) batches.set(shape, [])
    matrix.compose(point, rotation, new T.Vector3(...scale))
    batches.get(shape).push([matrix.clone(), new T.Color(color)])
  }
  function link(color, a, b, r, shape = 'rod') {
    const axis = b.clone().sub(a)
    const len = axis.length()
    add(
      shape,
      color,
      a.clone().lerp(b, 0.5),
      [r, len, r],
      new T.Quaternion().setFromUnitVectors(up, axis.normalize()),
    )
  }
  function finish(parent) {
    const mat = new T.MeshLambertMaterial()
    for (const [shape, objects] of batches) {
      const mesh = new T.InstancedMesh(shapes[shape], mat, objects.length)
      objects.forEach(([transform, color], i) => {
        mesh.setMatrixAt(i, transform)
        mesh.setColorAt(i, color)
      })
      parent.add(mesh)
    }
  }
  return { add, link, finish }
}

const vec = (...p) => new T.Vector3(...p)
const tau = 2 * Math.PI
function city(build, random) {
  const { add, link } = build
  const glass = ['#478598', '#699fac', '#468197', '#84adbb', '#83a7ad']
  for (let i = 0; i < 120; i++) {
    const x = -94 + random() * 335
    const z = -253 - random() * 92
    const h = (12 + random() ** 2 * 56) * (0.7 + 0.3 * Math.cos(x * 0.05))
    const w = 4 + random() * 8
    add('block', glass[i % glass.length], vec(x, h / 2, z), [w, h, w])
    add('block', '#ede3cd', vec(x, h, z), [w + 0.3, 1, w + 0.3])
    for (let j = 3; j < h; j += 6) add('block', '#b5d6d9', vec(x, j, z), [w + 0.15, 0.35, w + 0.15])
  }
  // Three hotel towers and the cantilevered roof garden across the lagoon.
  const atBay = (x, y, z) => vec(78 + x, y, -73 + z)
  add('crown', '#568159', atBay(0, -2, 0), [38, 4, 16])
  for (const x of [-15, 0, 15]) {
    for (const k of [-1, 1]) {
      add('block', '#5b95a1', atBay(x, 14, 2.2 * k), [10.3, 28, 3.6])
      for (let j = 0; j < 22; j++)
        add('block', '#a9caca', atBay(x, j * 1.24 + 1, 4.06 * k), [10.4, 0.22, 0.22])
      for (const i of [-1, 1]) {
        link('#fdf0d7', atBay(x + i * 5.1, 0, 6 * k), atBay(x + i * 5.1, 28, 1.7 * k), 0.69)
      }
    }
    add('block', '#dfd8be', atBay(x, 27.5, 0), [10.8, 1.8, 9.1])
  }
  add('crown', '#f2e4c6', atBay(-2, 29.2, 0), [30, 1.9, 6.7])
  add('block', '#ffffea', atBay(-2, 29.9, 0), [51, 1.2, 10])
  add('block', '#4a8162', atBay(-2, 30.56, 0), [49, 0.33, 9.6])
  for (let i = 0; i < 43; i++)
    add('crown', i % 2 ? '#698642' : '#336955', atBay(random() * 47 - 26, 31, random() * 8 - 4), [
      1,
      random() * 1.4 + 0.48,
      1,
    ])
  for (let i = 0; i < 32; i++) {
    const a = (tau * i) / 32
    add('crown', '#388467', atBay(Math.cos(a) * 30, 1, Math.sin(a) * 12), [4, 2.35, 3])
  }
}

function garden(scene, origin, radius, random) {
  const build = builder()
  const { add, link } = build
  function supertree(x, z, h) {
    const root = origin.clone().add(vec(x, 0, z))
    const circle = (angle, r, y) =>
      root.clone().add(vec(Math.sin(angle) * r * h, h * y, Math.cos(angle) * r * h))
    link('#584750', root, circle(0, 0, 0.94), 0.092 * h)
    link('#618940', circle(0, 0, 0.09), circle(0, 0, 0.7), 0.115 * h)
    for (let i = 0; i < 22; i++) {
      const a = (tau * i) / 22
      const col = i % 2 ? '#b14773' : '#db6a89'
      const foot = circle(a, 0.164, 0.0)
      const waist = circle(a + 0.34, 0.114, 0.55)
      const rim = circle(a + 0.53, 0.24, 0.82)
      const top = circle(a + 0.78, 0.405, 1)
      link(col, foot, waist, 0.012 * h)
      link(col, waist, rim, 0.011 * h)
      link(col, rim, top, 0.009 * h)
      link('#ffc395', top, circle(a + 0.78 + tau / 22, 0.405, 1), 0.008 * h)
      link('#b84675', rim, circle(a + 0.78 + tau / 22, 0.405, 1), 0.008 * h)
      link('#ffb692', rim, circle(a + 0.53 + tau / 22, 0.24, 0.82), 0.006 * h)
      add('crown', i % 3 ? '#a2bd54' : '#669045', circle(a, 0.2, 0.96), [
        h * 0.094,
        h * 0.044,
        h * 0.105,
      ])
    }
    add('rod', '#7c455d', circle(0, 0, 0.94), [h * 0.205, h * 0.04, h * 0.205])
  }
  add('crown', '#618755', origin.clone().add(vec(0, -radius * 0.12, 0)), [
    radius,
    radius * 0.24,
    radius * 0.88,
  ])
  for (let j = 0; j < 55; j++) {
    const a = j * 2.4,
      r = radius * Math.sqrt(random())
    const h = radius * (1.4 - r / radius) * (0.39 + random() * 0.44)
    const p = origin.clone().add(vec(r * Math.sin(a), -h / 2, r * Math.cos(a) * 0.87))
    add('stone', ['#635952', '#594f49', '#89705c', '#485556'][j % 4], p, [
      radius * 0.28,
      h * 0.7,
      radius * 0.25,
    ])
    p.y = origin.y + random() * 1.7
    add('crown', ['#537845', '#8ea444', '#487046', '#2e6652'][j % 4], p, [
      radius * 0.27,
      radius * 0.2,
      radius * 0.26,
    ])
    if (j % 2 === 0) link('#478055', p, p.clone().add(vec(0, -h * 0.85 - 3, 0)), 0.2)
  }
  // Trailing greenery over the lip of the island.
  const vines = randomSequence(194)
  for (let i = 0; i < 96; i++) {
    const angle = i * 2.4
    const root = origin
      .clone()
      .add(vec(Math.sin(angle) * radius * 1.08, 0, Math.cos(angle) * radius * 0.97))
    const drop = radius * (0.1 + vines() ** 2 * 0.69)
    link('#416545', root, root.clone().add(vec(0, -drop, 0)), 0.086)
    for (let j = 0; j < 5; j++) {
      const s = (1 - j * 0.18) * (0.46 + vines() * 1.6)
      add(
        'leaf',
        ['#7fa734', '#5e8e44', '#386452'][j % 3],
        root.clone().add(vec(vines() - 0.5, (-drop * j) / 5, 0)),
        [s, s * 1.48, s],
      )
    }
  }
  supertree(0, 0, radius * 1.48)
  supertree(-radius * 0.72, 1, radius * 0.86)
  supertree(radius * 0.71, 2, radius * 1.1)
  supertree(radius * 0.29, -radius * 0.7, radius * 0.77)
  build.finish(scene)
}

function flyer(scene, build) {
  const wheel = new T.Group()
  wheel.position.set(-57, 22, -82)
  wheel.rotation.y = 1.03
  scene.add(wheel)
  const rim = builder()
  function polar(angle, r, z) {
    return vec(r * Math.cos(angle), r * Math.sin(angle), z)
  }
  for (let i = 0; i < 40; i++) {
    const a = (tau * i) / 40
    for (const side of [-1, 1]) {
      rim.link('#fff8ee', polar(a, 18, side * 0.6), polar(a + tau / 40, 18, side * 0.6), 0.18)
      rim.link('#f1f7ed', polar(a, 18, 0), vec(0, 0, side * 1.4), 0.049)
    }
    rim.add('crown', '#2c6775', polar(a, 18.3, 0), [1, 0.7, 1.1])
  }
  rim.finish(wheel)
  for (const side of [-1, 1]) {
    const hub = wheel.localToWorld(vec(0, 0, side * 2))
    for (const end of [-1, 1])
      build.link('#fff1d4', hub, wheel.localToWorld(vec(end * 7, -23, side * 5)), 0.54)
  }
  return (t) => (wheel.rotation.z = t * 0.017)
}

export function structures(scene) {
  const build = builder(),
    random = randomSequence(92)
  const { add, link } = build
  city(build, random)
  const rotate = flyer(scene, build)
  garden(scene, vec(9, 46, -111), 20, random)
  garden(scene, vec(187, 59, 48), 22, random)
  garden(scene, vec(-102, 32, 71), 12, random)
  for (let i = 0; i < 76; i++) {
    const a = (tau * i) / 76
    add('crown', '#456751', vec(80 + Math.sin(a) * 244, -2, Math.cos(a) * 244 - 25), [
      34,
      5 + 2 * Math.cos(a * 16),
      34,
    ])
  }
  for (let i = 0; i < 92; i++) {
    const a = i * 2.4
    const r = 264 + random() * 128
    add('crown', i % 2 ? '#457965' : '#669773', vec(80 + Math.sin(a) * r, -7, Math.cos(a) * r - 25), [
      30 + random() * 50,
      10 + random() * 20,
      34,
    ])
  }
  for (const side of [-1, 1]) {
    let last
    for (let d = 0; d < length; d += 2.65) {
      const frame = at(d)
      const center = ground(frame, side * 2.85)
      const bank = ground(frame, side * 7)
      if (bank.y < center.y - 0.92 && Math.cos(d * 0.065) > 0.01) {
        const post = center.clone().add(vec(0, 0.84, 0))
        link('#996746', center, post, 0.078)
        if (last) {
          link('#c78c56', last, post, 0.069)
          link('#a2744d', last.clone().add(vec(0, -0.35, 0)), post.clone().add(vec(0, -0.35, 0)), 0.052)
        }
        last = post
      } else last = null
      for (const offset of [5.2, 7, 9, 12, 14, 16, 18]) {
        const rock = ground(frame, (offset + random()) * side)
        if (Math.abs(rock.y) < 0.54 && random() > 0.48) {
          const s = 0.28 + random() * 0.76
          add('stone', '#907f65', rock, [s, s * 0.72, s * 0.88])
        }
      }
    }
  }
  build.finish(scene)
  return rotate
}
