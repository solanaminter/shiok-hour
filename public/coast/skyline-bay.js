import * as T from './vendor/three.module.min.js'
import { builder, panels, vec, tau, yaw } from './skyline-kit.js'
import { randomSequence } from './course.js'

const ivory = '#fff6dc'
const pearl = '#d2d7ce'
const bronze = '#b49877'
const basalt = '#39494c'
const seaGlass = '#245069'
const across = new T.Quaternion().setFromAxisAngle(vec(1, 0, 0), Math.PI / 2)

// Architectural glazing, including the return faces around corners.
function clad(walls, bottom, top, tint, v, height, u = 0) {
  bottom.forEach((a, i) => {
    const j = (i + 1) % bottom.length
    const width = a.distanceTo(bottom[j])
    walls.quad(a, bottom[j], top[j], top[i], tint, u, v, width, height)
    u += width
  })
}

export function skyline(scene, mats) {
  const random = randomSequence(92)
  const tints = ['#284058', '#2f636f', '#50667a', '#456174', '#697784', '#286378', '#746454']
  // Four staggered streets with height concentrated around two CBD clusters.
  for (let district = 0; district < 3; district++) {
    const build = builder(mats.alloy)
    const walls = panels(mats.glass)
    for (let row = 0; row < 4; row++) {
      for (let lot = 0; lot < 11; lot++) {
        const x = -119 + district * 132 + lot * 12 + random() * 4
        const z = -247 - row * 21 - random() * 6
        const peak = Math.max(Math.exp(-(((x - 122) / 54) ** 2)), Math.exp(-((x / 58) ** 2)))
        const h = 7 + row * 3 + (0.22 + peak) * random() ** 1.6 * (row ? 53 : 22)
        const w = 6 + random() * 5
        const depth = 6 + random() * 7
        const rotation = yaw((random() - 0.5) * 0.86)
        const origin = vec(x, 0, z)
        const at = (dx, y, dz) => vec(dx, y, dz).applyQuaternion(rotation).add(origin)
        const kind = Math.floor(random() * 5)
        const tint = tints[Math.floor(random() * tints.length)]
        const trim = kind === 2 ? bronze : kind === 4 ? basalt : pearl
        const tiered = kind === 0
        const sail = kind === 4 && h > 23
        const curve = kind === 3
        function outline(level, scale) {
          if (curve) {
            return Array.from({ length: 16 }, (_, i) => {
              const angle = (tau * i) / 16
              return at(w * 0.5 * Math.sin(angle), level, depth * 0.5 * Math.cos(angle))
            })
          }
          const a = (w * scale) / 2,
            b = (depth * scale) / 2
          const setback = sail ? (level / h) ** 3 * w * 0.48 : 0
          return [
            at(-a + setback, level, b),
            at(a, level, b),
            at(a, level, -b),
            at(-a + setback, level, -b),
          ]
        }
        const tiers = sail ? [0, 0.32, 0.63, 0.85, 1] : tiered ? [0, 0.67, 0.91, 1] : [0, 1]
        for (let i = 1; i < tiers.length; i++) {
          const scale = tiered ? 1 - (i - 1) * 0.19 : 1
          const base = tiers[i - 1] * h
          const top = tiers[i] * h
          const from = outline(base, scale),
            to = outline(top, scale)
          clad(walls, from, to, tint, base + row * 4.8, top - base, lot * 1.6)
          if (sail) {
            for (const j of [0, 3]) build.link(ivory, from[j], to[j], 0.17, 'wire')
            build.link(pearl, to[0], to[1], 0.14, 'wire')
            build.link(pearl, to[2], to[3], 0.14, 'wire')
            if (top === h)
              build.add('block', pearl, at(w * 0.24, h, 0), [w * 0.53, 0.54, depth + 0.1], rotation)
          } else if (curve) {
            build.add('disc', trim, at(0, top, 0), [w * 0.51, 0.55, depth * 0.51])
          } else {
            build.add(
              'block',
              trim,
              at(0, top, 0),
              [w * scale + 0.12, 0.45, depth * scale + 0.12],
              rotation,
            )
            for (const p of from)
              build.add(
                'block',
                trim,
                p.clone().setY((top + base) / 2),
                [0.23, top - base, 0.23],
                rotation,
              )
          }
        }
        if (kind === 1) {
          for (let level = 5; level < h; level += 4.8)
            build.add('block', trim, at(0, level, 0), [w + 0.19, 0.27, depth + 0.19], rotation)
        }
        if (kind === 2) {
          for (let i = -3; i <= 3; i++) {
            const height = h * (1.07 + i * 0.02)
            build.add(
              'block',
              trim,
              at((w * i) / 8, height / 2, depth / 2),
              [0.31, height, 0.42],
              rotation,
            )
          }
        }
        const plant = 0.6 + random() * 1.5
        const topX = sail ? w * 0.24 : 0
        build.add(
          'block',
          basalt,
          at(topX, h + plant / 2, 0),
          [w * 0.44, plant, depth * 0.42],
          rotation,
        )
        if (h > 40 && random() > 0.43) {
          const mast = h * (0.06 + random() * 0.12)
          build.link(pearl, at(topX, h, 0), at(topX, h + mast, 0), 0.11, 'wire')
          build.link('#fa8156', at(topX, h + mast, 0), at(topX, h + mast + 0.5, 0), 0.14, 'wire')
        }
      }
    }
    walls.finish(scene)
    build.finish(scene)
  }
}

// The two hotel slabs lean together, forming an open atrium below the join.
function hotel(build, walls, x, at, rotation) {
  for (const side of [-1, 1]) {
    const offset = (y) => side * (1.78 + (side > 0 ? 4.35 : 1.86) * (1 - y / 28) ** 2.7)
    const level = (y) => {
      const z = offset(y)
      return [
        at(x - 5, y, z + 1.76),
        at(x + 5, y, z + 1.76),
        at(x + 5, y, z - 1.76),
        at(x - 5, y, z - 1.76),
      ]
    }
    for (let i = 0; i < 8; i++) {
      const y = i * 3.5
      clad(walls, level(y), level(y + 3.5), seaGlass, y * 1.2 + x * 0.32, 4.2, x * 0.256)
      for (const edge of [-1, 1]) {
        const outer = (v) => at(x + 5 * edge, v, offset(v) + 1.74 * side)
        const inside = (v) => at(x + 5 * edge, v, offset(v) - 1.7 * side)
        build.link(ivory, outer(y), outer(y + 3.5), 0.235)
        build.link(pearl, inside(y), inside(y + 3.5), 0.145)
        build.link(pearl, inside(y), outer(y), 0.08, 'wire')
      }
    }
    for (let floor = 2; floor <= 54; floor++) {
      const y = floor * 0.5
      const service = floor % 14 === 0
      build.add(
        'block',
        service ? ivory : '#b6c7c7',
        at(x, y, offset(y) + side * 1.8),
        [10.1, service ? 0.145 : 0.052, service ? 0.24 : 0.1],
        rotation,
      )
    }
    for (let i = -5; i <= 5; i++) {
      const p = (y) => at(x + i * 0.84, y, offset(y) + side * 1.84)
      for (let y = 0; y < 28; y += 7) build.link('#cfdfdc', p(y), p(y + 7), 0.028, 'wire')
    }
  }
  build.add('block', pearl, at(x, 27.62, 0), [10.25, 0.45, 7.5], rotation)
  build.add('block', basalt, at(x, 28, 0), [9.46, 0.62, 6.8], rotation)
}

function skyPark(build, walls, at, rotation, foliage, random) {
  // A long cantilever, rounded bow and a narrower, chamfered stern.
  const outline = (angle, inset, y) => {
    const x = Math.sign(Math.sin(angle)) * Math.abs(Math.sin(angle)) ** 0.66
    const z = Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** 0.64
    return at(
      -3.65 + (28.8 - inset) * x,
      y + 0.75 * x ** 4,
      (5.62 - inset * 0.86) * z - 0.82 * x * x,
    )
  }
  for (let i = 0; i < 64; i++) {
    const a = (i * tau) / 64,
      b = ((i + 1) * tau) / 64
    const rim = (angle) => outline(angle, 0, 30)
    const keel = (angle) => outline(angle, 2.3, 28.25)
    const runner = (angle) => outline(angle, 1.43, 28.57)
    const mid = (angle) => outline(angle, 0.64, 29.08)
    const fascia = (angle) => outline(angle, 0.09, 30.34)
    const parapet = (angle) => outline(angle, 0.12, 30.82)
    const floor = at(-3.65, 28.05, 0)
    const deck = at(-3.65, 30.34, 0)
    // Winding follows the outside of the hull and returns over the deck.
    build.skin.quad(keel(a), keel(b), runner(b), runner(a), bronze)
    build.skin.quad(runner(a), runner(b), mid(b), mid(a), '#d6b68f')
    build.skin.quad(mid(a), mid(b), rim(b), rim(a), ivory)
    build.skin.quad(rim(a), rim(b), fascia(b), fascia(a), pearl)
    build.skin.quad(fascia(a), fascia(b), deck, deck, '#a38a61')
    build.skin.quad(keel(b), keel(a), floor, floor, '#9b7754')
    walls.quad(fascia(a), fascia(b), parapet(b), parapet(a), '#4d8386')
    build.link(ivory, parapet(a), parapet(b), 0.055, 'wire')
    build.link('#fff1b7', rim(a), rim(b), 0.09, 'wire')
    build.link('#7e715b', mid(a), mid(b), 0.065, 'wire')
    build.link('#fedc94', runner(a), runner(b), 0.049, 'wire')
    build.link(pearl, mid(a), rim(a), 0.04, 'wire')
  }
  build.add('block', '#1a8587', at(-1, 30.48, 2.06), [26, 0.23, 2.56], rotation)
  build.add('block', basalt, at(14.5, 30.69, 0), [7, 1.03, 4], rotation)
  build.add('block', ivory, at(14.5, 31.28, 0), [8.5, 0.2, 5], rotation)
  for (let j = 0; j < 66; j++) {
    const x = random() * 45 - 24
    const z = random() * 3.85 - 3.3
    const h = 0.65 + random() * 1.6
    const p = at(x, 30.4, z)
    build.link(basalt, p, at(x, 30.4 + h * 0.7, z), 0.057, 'wire')
    foliage.bush(at(x, 30.4 + h * 0.73, z), h * 1.18, h, 0.95)
  }
}

// Fan-shaped roof petals on the waterfront, with a dark recessed skylight.
function museum(build, walls, foliage, at) {
  const center = at(-23, 0, 11)
  const point = (angle, radius, y) =>
    center.clone().add(vec(radius * Math.sin(angle), y, radius * Math.cos(angle)))
  const random = randomSequence(378)
  // A shaded glass drum, reflecting pool and timber walk wrap the lotus.
  build.add('disc', '#574c41', point(0, 0, 0.1), [7.5, 1.42, 7.5])
  build.add('disc', bronze, point(0, 0, 0.85), [7.54, 0.12, 7.54])
  build.add('disc', '#467676', point(0, 0, 0.93), [6.49, 0.1, 6.49])
  build.add('disc', pearl, point(0, 0, 1.02), [3.1, 0.2, 3.1])
  for (let i = 0; i < 64; i++) {
    const a = (i * tau) / 64
    const b = a + tau / 64
    walls.quad(
      point(a, 2.5, 1.1),
      point(b, 2.5, 1.1),
      point(b, 2.5, 2.8),
      point(a, 2.5, 2.8),
      seaGlass,
      a * 2.5,
    )
    build.link(bronze, point(a, 2.51, 1.1), point(a, 2.51, 2.8), 0.032, 'wire')
    build.link(pearl, point(a, 7.42, 1.23), point(b, 7.42, 1.23), 0.032, 'wire')
    build.link(basalt, point(a, 7.42, 0.9), point(a, 7.42, 1.23), 0.026, 'wire')
    if (i % 4 === 0) build.link(ivory, point(a, 2.56, 1.1), point(a, 3.48, 3.09), 0.09)
    if (Math.cos(4 * a) < 0.2) {
      const width = 0.8 + random() * 1.1
      foliage.bush(point(a, 6.1, 1.2), width, 0.44 + random() * 0.91, 0.93)
      foliage.vine(point(a, 7.55, 0.95), width * 0.7, 0.36 + random() * 0.69, 1.06)
    }
    const radius = 0.41 + random() * 0.79
    build.add('stone', '#97816c', point(a, 7.5, 0.06), [radius, radius * 0.55, radius], yaw(b))
  }
  for (let i = 0; i < 10; i++) {
    const angle = (tau * i) / 10
    const height = 5.4 + 2.7 * Math.cos(angle + 0.6) ** 2
    const bearing = (fraction) => angle + (fraction - 0.5) * 0.616
    const petal = (fraction, t) => {
      const u = bearing(fraction)
      const curve = Math.cos((u - angle) * 4.8)
      return point(
        u,
        1.7 + t * (4.45 + 0.96 * curve),
        2.7 + t * t * (height - 2.7) + curve * 0.81 * t,
      )
    }
    const segments = 24
    build.skin.curved(segments, 18, petal, ivory)
    for (let j = 0; j < segments; j++) {
      const a = j / segments
      const b = (j + 1) / segments
      build.skin.quad(
        petal(b, 1),
        petal(a, 1),
        point(bearing(a), 4.2, height - 0.82),
        point(bearing(b), 4.2, height - 0.82),
        pearl,
      )
      build.link(ivory, petal(a, 1), petal(b, 1), 0.073, 'wire')
    }
  }
}

export function marina(scene, mats, foliage, crag) {
  const random = randomSequence(4632)
  const shapes = {
    stone: [crag, mats.rock],
    disc: [new T.CylinderGeometry(1, 1, 1, 80), mats.alloy],
  }
  const build = { ...builder(mats.alloy, shapes), skin: panels(mats.alloy) }
  const walls = panels(mats.glass)
  const rotation = yaw(-0.27)
  const origin = vec(78, 0, -73)
  const at = (x, y, z) => vec(x, y, z).applyQuaternion(rotation).add(origin)
  for (const x of [-15, 0, 15]) hotel(build, walls, x, at, rotation)
  skyPark(build, walls, at, rotation, foliage, random)
  museum(build, walls, foliage, at)
  build.add('disc', '#968575', at(0, -0.58, 0), [37, 2.58, 18.5], rotation)
  build.add('disc', '#384f37', at(0, 0.74, 0), [36.8, 0.17, 18.3], rotation)
  // Low retail podium with folded roof fins stepping down to the promenade.
  for (let i = -2; i <= 2; i++) {
    const x = 7.6 * i
    build.add('block', basalt, at(x, 1.84, 10.4), [7.52, 2.55, 6.38], rotation)
    for (let j = 0; j <= 7; j++) {
      const dx = x + j - 3.5
      build.link(ivory, at(dx, 3.1, 7), at(dx, 3.66, 11), 0.082, 'wire')
      build.link(pearl, at(dx, 3.66, 11), at(dx, 2.1, 14.5), 0.091, 'wire')
    }
  }
  for (let i = 0; i < 165; i++) {
    const a = tau * random()
    const r = random() * 0.15 + 0.81
    const x = Math.sin(a) * 36 * r,
      z = Math.cos(a) * 18 * r
    if (Math.hypot(x + 23, z - 11) < 8) continue
    foliage.bush(at(x, 1.32, z), 1.5 + random() * 3, 1 + random() * 2.7, 0.84)
  }
  // Low planted terraces soften the sea wall below the promenade.
  for (let i = 0; i < 232; i++) {
    const a = (tau * i) / 232
    const offset = 0.46 * Math.sin(17 * a) + random() * 0.56
    const x = Math.sin(a) * (36.9 + offset)
    const z = Math.cos(a) * (18.4 + offset)
    if (Math.hypot(x + 23, z - 11) < 7.4) continue
    const size = 0.68 + random() * 1.13
    build.add('stone', '#968678', at(x, 0.18, z), [size, size * 0.59, size * 0.86], yaw(a * 17))
    if (random() < 0.82)
      foliage.bush(at(x, 0.73, z), size * 1.62, size * 0.87, 0.87 + 0.27 * random())
    if (random() < 0.53) {
      const r = random() * 0.68 + 0.43
      const p = at(x + Math.sin(a) * size, 0.04, z + Math.cos(a) * size)
      build.add('stone', '#756a5c', p, [r, r * 0.66, r], yaw(i))
    }
  }
  build.finish(scene)
  build.skin.finish(scene)
  walls.finish(scene)
}

export function flyer(scene, mats, foliage) {
  const site = new T.Group()
  site.position.set(-57, 22, -82)
  site.rotation.y = 1.03
  scene.add(site)
  const wheel = new T.Group()
  site.add(wheel)
  const build = builder(mats.alloy)
  const rim = builder(mats.alloy)
  const polar = (angle, r, z) => vec(r * Math.cos(angle), r * Math.sin(angle), z)
  const count = 28,
    step = tau / count
  const radius = 17.75
  for (let i = 0; i < count; i++) {
    const a = step * i
    const joint = polar(a, radius, 0)
    rim.link(pearl, polar(a, radius, -0.93), polar(a, radius, 0.93), 0.124)
    rim.link(basalt, joint, polar(a, radius + 0.79, 0), 0.172)
    for (const side of [-1, 1]) {
      const outer = (angle) => polar(angle, radius, side * 0.86)
      const inner = (angle) => polar(angle, radius - 0.94, 0)
      for (let k = 0; k < 2; k++) {
        const start = a + (k * step) / 2,
          end = start + step / 2
        const node = inner((start + end) / 2)
        rim.link(ivory, outer(start), outer(end), 0.146)
        rim.link(pearl, outer(start), node, 0.066, 'wire')
        rim.link(pearl, outer(end), node, 0.066, 'wire')
        if (side === 1) rim.link(pearl, node, inner(end + step / 4), 0.117, 'wire')
      }
    }
  }
  // Subpixel cable cylinders sparkle when the wheel is far away. Compute
  // the fractional coverage of each spoke across a pixel on the wheel plane.
  const cables = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: { pairs: { value: count * 2 } },
    vertexShader: `
      varying vec2 radial;
      void main(){
        radial = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 radial;
      uniform float pairs;
      void main(){
        float r=max(.01,length(radial));
        float angle=atan(radial.y,radial.x)*pairs/6.2831853;
        float d=abs(fract(angle+.5)-.5);
        float width=max(.001,fwidth(angle));
        float cable=.052*pairs/(6.2831853*r);
        float coverage=clamp((cable-d)/width+.5,0.,1.);
        coverage=min(coverage,2.*cable/width);
        gl_FragColor=vec4(.24,.23,.24,coverage*.74);
      }`,
  })
  wheel.add(new T.Mesh(new T.CircleGeometry(radius, 112), cables))
  rim.finish(wheel)
  for (const side of [-1, 1]) {
    const hub = vec(0, 0, side * 2.28)
    for (const end of [-1, 1]) {
      const foot = vec(end * 7, -21, side * 5.6)
      build.link(ivory, hub, foot, 0.54)
      build.link(pearl, hub, hub.clone().lerp(foot, 0.17), 0.65)
      build.add('block', bronze, foot, [1.92, 1.3, 2.18])
    }
    build.add('disc', pearl, hub, [1.12, 0.77, 1.12], across)
    build.add('disc', basalt, vec(0, 0, side * 2.69), [0.76, 0.09, 0.76], across)
    build.add('disc', ivory, vec(0, 0, side * 2.78), [0.53, 0.1, 0.53], across)
    build.add('block', seaGlass, vec(0, -20.77, side * 4.23), [13, 2.74, 2.38])
    build.add('block', ivory, vec(0, -19.37, side * 4.23), [13.4, 0.19, 2.57])
  }
  build.add('disc', pearl, vec(), [0.87, 4.55, 0.87], across)
  build.add('disc', '#90806d', vec(0, -22, 0), [14, 1.42, 10])
  for (let i = 0; i < 65; i++) {
    const p = vec(Math.cos(i * 2.4) * 12, -20.73, Math.sin(i * 2.4) * 8)
    foliage.bush(site.localToWorld(p), 2.86, 1.6 + Math.cos(i) * 0.89, 0.91)
  }
  build.finish(site)

  // The cabins move with the wheel but the passengers' floors stay level.
  const profile = [
    [0, -1.31],
    [0.62, -1.25],
    [0.76, -1.08],
    [0.79, -0.84],
    [0.79, 0.84],
    [0.76, 1.08],
    [0.62, 1.25],
    [0, 1.31],
  ].map(([r, z]) => new T.Vector2(r, z))
  const hull = new T.LatheGeometry(profile, 16).rotateX(Math.PI / 2)
  const cabins = new T.InstancedMesh(hull, mats.cabin, count)
  for (let i = 0; i < count; i++) cabins.setColorAt(i, new T.Color('#285478'))
  cabins.instanceMatrix.setUsage(T.DynamicDrawUsage)
  cabins.boundingSphere = new T.Sphere(vec(), 20)
  site.add(cabins)
  const matrix = new T.Matrix4()
  function turn(t) {
    wheel.rotation.z = t * 0.017
    for (let i = 0; i < count; i++) {
      const a = i * step + wheel.rotation.z
      matrix.makeTranslation((radius + 0.84) * Math.cos(a), (radius + 0.84) * Math.sin(a), 0)
      cabins.setMatrixAt(i, matrix)
    }
    cabins.instanceMatrix.needsUpdate = true
  }
  turn(0)
  return turn
}
