import * as T from './vendor/three.module.min.js'
import { at, ground, length, randomSequence } from './course.js'
import { builder, materials, panels, tau, up, vec, yaw } from './skyline-kit.js'
import { flyer, marina, skyline } from './skyline-bay.js'
import { garden, granite, greenery, waterfalls } from './skyline-gardens.js'

export { builder }

function headlands(scene, mats, foliage, crag) {
  const random = randomSequence(538)
  const grove = randomSequence(182)
  const land = panels(mats.rock)
  const shoals = builder(mats.rock, { stone: [crag, mats.rock] })
  for (let row = 0; row < 3; row++) {
    const r = 204 + 44 * row
    const tint = ['#48603d', '#6a8267', '#738d83'][row]
    const point = (a, top) => {
      const offset = 4 * Math.cos(a * 23 + row)
      const radius = r + offset + (top ? 29 : 0)
      const profile =
        0.6 + 0.21 * Math.sin(a * 11 + row) + 0.16 * Math.cos(a * 17) + 0.05 * Math.sin(a * 49)
      const height = top ? (7 + row * 12) * profile : -0.32
      return vec(80 + Math.sin(a) * radius, height, Math.cos(a) * radius - 25)
    }
    for (let i = 0; i < 288; i++) {
      const a = (i * tau) / 288,
        b = ((i + 1) * tau) / 288
      const tree = point(a, true)
      land.quad(point(b, false), point(a, false), tree, point(b, true), tint)
      if (row === 0) {
        // Low thickets leave windows onto the warm stone waterline.
        const root = point(a, false)
        const neighbor = point(b, false)
        for (let j = 0; j < 3; j++) {
          const spot = root.clone().lerp(tree, (j + random()) * 0.31)
          spot.lerp(neighbor, grove() * 0.38)
          const size = 1.3 + 4.7 * random() * (0.7 + 0.3 * Math.sin(a * 32))
          const light = 0.73 + random() * 0.4
          const width = size * (1.1 + grove() * 1.5)
          if (grove() < 0.22) continue
          spot.y += size * grove() * 0.22
          foliage.bush(spot, width, size * (0.74 + grove()), light)
          for (let k = 0; k < 3; k++) {
            const crown = spot.clone().lerp(neighbor, grove() * 0.62)
            crown.y += (grove() - 0.24) * size * 0.52
            foliage.bush(crown, width * (0.36 + grove() * 0.57), size * 0.84, light * 0.82)
          }
        }
        const radius = 0.85 + 2.65 * random()
        shoals.add('stone', '#91816d', root, [radius, radius * 0.57, radius], yaw(a * 29))
      }
      const size = 3 + random() * 6
      foliage.bush(tree, size * 2.3, size, 0.67 + random() * 0.27)
    }
  }
  land.finish(scene)
  shoals.finish(scene)
  foliage.finish(scene)
}

function promenade(scene, mats, foliage, crag, { surface, occlusion }) {
  const random = randomSequence(1982)
  const grove = randomSequence(602)
  const shapes = {
    crag: [crag, mats.rock],
    timber: [new T.BoxGeometry(), mats.wood],
  }
  const steel = '#778182'
  const teak = '#b47749'
  const shore = randomSequence(531)
  const scrub = randomSequence(462)
  const posts = Math.ceil(length / 2.56)
  const path = Array.from({ length: posts }, (_, i) => at((i * length) / posts))
  // Local batches let the renderer cull street furniture around the bends.
  for (let start = 0; start < posts; start += 42) {
    const build = builder(mats.alloy, shapes)
    for (const side of [-1, 1]) {
      let last
      for (let i = start; i <= Math.min(start + 42, posts); i++) {
        const frame = path[i % posts]
        const center = ground(frame, side * 2.85)
        const bank = ground(frame, side * 7)
        const exposed = bank.y < center.y - 0.92 && Math.cos(((i * length) / posts) * 0.065) > 0.01
        if (exposed) {
          const post = center.clone().addScaledVector(up, 0.91)
          if (last) {
            const axis = post.clone().sub(last)
            const span = axis.length()
            const rotation = new T.Quaternion().setFromUnitVectors(up, axis.normalize())
            build.add(
              'timber',
              i % 3 ? teak : '#af7043',
              last.clone().lerp(post, 0.5),
              [0.116, span + 0.044, 0.116],
              rotation,
            )
            // Brass ferrules bridge the mitres between lengths of timber.
            build.add('block', '#c59d67', post, [0.126, 0.078, 0.126], rotation)
            for (const drop of [0.26, 0.51, 0.74]) {
              const a = last.clone().addScaledVector(up, -drop)
              const b = post.clone().addScaledVector(up, -drop)
              build.link('#d7d3bb', a, b, 0.015, 'wire')
            }
          }
          last = post
          if (i < start + 42 && i < posts) {
            const rotation = yaw(Math.atan2(frame.tangent.x, frame.tangent.z))
            build.add(
              'block',
              steel,
              center.clone().addScaledVector(up, 0.37),
              [0.094, 1.04, 0.086],
              rotation,
            )
            build.add(
              'block',
              '#404341',
              center.clone().addScaledVector(up, 0.055),
              [0.2, 0.24, 0.2],
              rotation,
            )
            build.add(
              'block',
              '#e5a24b',
              post.clone().addScaledVector(up, -0.158),
              [0.11, 0.065, 0.1],
              rotation,
            )
          }
        } else last = null
        if (i === start + 42 || i === posts) continue
        // Sample the rendered triangles at the final station of each stone.
        // Translating a sampled point along the tangent lifts it off steep banks.
        const station = (i * length) / posts
        function stone(distance, x, size, tint, angle) {
          const d = T.MathUtils.euclideanModulo(distance, length)
          const position = surface(d, side * x)
          position.y -= size * 0.22
          occlusion.shade(d, side * x, size * 1.6)
          build.add('crag', tint, position, [size, size * 0.65, size * 1.12], yaw(angle))
        }
        let dry = 2,
          wet = 24
        for (let step = 0; step < 8; step++) {
          const mid = (dry + wet) / 2
          if (surface(station, side * mid).y > 0.1) dry = mid
          else wet = mid
        }
        const radius = 0.32 + shore() ** 2 * 0.93
        stone(station, dry, radius, '#947968', i * 6.7)
        // Follow the falling contours with broken granite ledges and sea
        // hibiscus. These thickets stay visible from across the reservoir.
        const slope = center.y - surface(station, side * (dry - 1)).y
        const depth = Math.min(dry - 4.8, 1 + slope * 0.64)
        // Stagger overlapping swathes of low growth by surface distance.
        // Steep faces need more rows for the same horizontal span.
        const span = Math.min(dry - 4.6, 6)
        if (span > 0 && center.y > 1.8) {
          const height = surface(station, side * (dry - span)).y
          const rows = Math.ceil(Math.hypot(span, height) / 1.12)
          for (let j = 0; j < rows; j++) {
            const d = (station + scrub() * 2.56) % length
            const x = dry - (span * (j + scrub())) / rows
            const root = surface(d, side * x)
            if (root.y < 0.22) continue
            const patch = Math.sin(d * 0.61 + root.y * 0.76 + side)
            const drop = center.y - root.y
            const size =
              (1.3 + 0.36 * patch + scrub() * 0.82) *
              (0.45 + 0.55 * T.MathUtils.smoothstep(drop, 0, 2))
            occlusion.shade(d, side * x, size * 0.74)
            foliage.bush(root, size * 2.65, size * 1.48, 0.74 + scrub() * 0.28)
          }
        }
        if (slope > 1.2 && depth > 0) {
          const density = 0.6 + 0.4 * Math.cos(station * 0.38 + side)
          for (let j = 0; j < 5; j++) {
            const d = (station + grove() * 2.55) % length
            const x = dry - depth * grove()
            const root = surface(d, side * x)
            if (root.y < 0.1) continue
            const size = 0.59 + grove() * density * 1.63
            if (j === 0 || grove() < 0.23) {
              const radius = Math.min(size, (x - 3.3) * 0.55)
              stone(d, x, radius, '#776950', d)
              stone(d + 0.7 * radius, x, radius * 0.66, '#91846d', d * 2)
            } else {
              occlusion.shade(d, side * x, size * 1.65)
              root.y += size * 0.14
              foliage.bush(root, size * (1.9 + grove()), size * 1.3, 0.71 + grove() * 0.49)
              const crest = surface(d, side * (x - 0.6))
              foliage.bush(crest, size * 1.8, size, 0.94)
              if (grove() < 0.4) foliage.vine(root, size, size * 1.4, 0.94)
            }
          }
        }
        if (exposed || Math.cos(i * 0.77) > -0.13) {
          for (let j = 0; j < 3; j++) {
            const d = station + shore() * 2.3 - 1.15
            const x = dry - shore() * 0.43
            stone(d, x, 0.21 + shore() * 0.65, j ? '#aa9276' : '#797b76', i + j)
          }
        }
        for (const offset of [5.2, 7, 9, 12, 14, 16, 18]) {
          const x = offset + random()
          if (Math.abs(surface(station, side * x).y) > 0.57 || random() < 0.46) continue
          const size = 0.34 + random() * 0.89
          stone(station, x, size, random() > 0.5 ? '#9f927e' : '#75685a', i)
          if (random() > 0.5) stone(station + size * 1.1, x, size * 0.51, '#736966', offset)
        }
      }
    }
    const section = new T.Group()
    build.finish(section)
    foliage.finish(section)
    section.traverse((object) => object.layers.enable(3))
    scene.add(section)
  }
}

export function structures(scene, route) {
  const time = { value: 0 }
  const mats = materials(scene, time)
  const foliage = greenery(mats)
  const crag = granite()
  skyline(scene, mats)
  marina(scene, mats, foliage, crag)
  foliage.finish(scene)
  const turn = flyer(scene, mats, foliage)
  foliage.finish(scene)
  const falls = []
  garden(scene, mats, foliage, crag, vec(9, 46, -111), 20, 529, falls)
  garden(scene, mats, foliage, crag, vec(187, 59, 48), 22, 831, falls)
  garden(scene, mats, foliage, crag, vec(-102, 32, 71), 12, 394, falls)
  waterfalls(scene, mats, falls)
  headlands(scene, mats, foliage, crag)
  promenade(scene, mats, foliage, crag, route)
  return (t) => {
    time.value = t
    turn(t)
  }
}
