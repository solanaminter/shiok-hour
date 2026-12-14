import * as T from './vendor/three.module.min.js'

// Patterns and frame measurements are in millimetres within the cyclist group.
export const V = (x, y, z) => new T.Vector3(x, y, z)
export const TAU = 2 * Math.PI
export const sides = [-1, 1]
export const power = (x, e) => Math.sign(x) * Math.abs(x) ** e
export const smooth = T.MathUtils.smoothstep
export const blend = T.MathUtils.lerp

export function group(parent, name, x = 0, y = 0, z = 0) {
  const part = new T.Group()
  part.position.set(x, y, z)
  part.name = name
  parent?.add(part)
  return part
}

// Cubic interpolation of arbitrary cross-section channels, including radii and tint.
export function profile(rows, t) {
  const f = Math.max(0, Math.min(1, t)) * (rows.length - 1)
  const i = Math.min(rows.length - 2, Math.floor(f))
  const a = rows[Math.max(0, i - 1)], b = rows[i]
  const c = rows[i + 1], d = rows[Math.min(i + 2, rows.length - 1)]
  const u = f - i
  return b.map((v, j) => {
    const m = (c[j] - a[j]) * 0.5
    const n = (d[j] - v) * 0.5
    return blend(v, c[j], u * u * (3 - 2 * u)) + u * (1 - u) * ((1 - u) * m - u * n)
  })
}

// A small shared tile of interlaced threads and uneven yarn. Project it once on
// the unposed pattern so folds and limbs carry the weave with them. Mipmaps
// filter out the individual threads at gameplay distances.
let grain
function weave(geometry, scale) {
  if (!grain) {
    const size = 128
    const data = new Uint8Array(size * size * 4)
    let seed = 8492
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
    const thread = Array.from({ length: size }, () => random() * 42)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const index = 4 * (x + y * size)
        const warp = (x ^ y) & 2
        const k = 138 + 40 * random() + (warp ? thread[x] : thread[y]) + ((warp ? x : y) % 2) * 28
        data.set([k, k, k, 255], index)
      }
    }
    grain = new T.DataTexture(data, size, size)
    grain.magFilter = T.LinearFilter
    grain.minFilter = T.LinearMipmapLinearFilter
    grain.generateMipmaps = true
    grain.wrapS = grain.wrapT = T.RepeatWrapping
    grain.needsUpdate = true
  }
  const p = geometry.attributes.position
  const uv = new T.BufferAttribute(new Float32Array(2 * p.count), 2)
  for (let i = 0; i < p.count; i++)
    uv.setXY(i, (p.getX(i) + p.getZ(i) * 0.76) / scale, (p.getY(i) - p.getZ(i) * 0.48) / scale)
  geometry.setAttribute('uv', uv)
  return grain
}

// Bake many surface patches into one indexed mesh per moving part/material.
// Vertex four is a linear ambient-occlusion / dye multiplier.
export class Surface {
  points = []
  colors = []
  index = []

  grid(color, columns, rows, point, wrap = false) {
    const start = this.points.length / 3
    const stride = columns + (wrap ? 0 : 1)
    const tint = new T.Color(color)
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i < stride; i++) {
        const [x, y, z, k = 1, paint] = point(i / columns, j / rows, i, j)
        this.points.push(x, y, z)
        const c = paint ? new T.Color(paint) : tint
        this.colors.push(c.r * k, c.g * k, c.b * k)
        if (j === rows || i === columns) continue
        const a = start + j * stride + i
        const b = a + (i === stride - 1 ? 1 - stride : 1)
        this.index.push(a, a + stride, b, b, a + stride, b + stride)
      }
    }
  }

  // Horizontal sections [height, half width, half depth, depth offset, shade].
  loft(color, sections, count = 24, exponent = 1, shape, steps = (sections.length - 1) * 2) {
    let section
    this.grid(color, count, steps, (u, t, i) => {
      if (!i) section = profile(sections, t)
      const [y, width, depth, offset, shade = 1] = section
      const a = u * TAU
      const x = width * power(Math.cos(a), exponent)
      const z = offset + depth * power(Math.sin(a), exponent)
      return shape ? shape(x, y, z, a, t, shade) : [x, y, z, shade]
    }, true)
  }

  // Parallel transport avoids a seam or a sudden twist through inflections.
  // Curve controls [x,y,z,radius,second radius] may also use a constant radius.
  tube(color, controls, radius, segments = controls.length - 1, count = 7, guide) {
    const axis = V(), tangent = V(), other = V(), center = V()
    let rx, rz
    this.grid(color, count, segments, (u, t, i) => {
      if (!i) {
        const p = profile(controls, t)
        center.fromArray(p)
        rx = radius ?? p[3]
        rz = p[4] ?? rx
        tangent.fromArray(profile(controls, t + 0.001))
          .sub(other.fromArray(profile(controls, t - 0.001))).normalize()
        if (t === 0) axis.copy(guide || (Math.abs(tangent.x) < 0.9 ? V(1, 0, 0) : V(0, 1, 0)))
        other.crossVectors(axis, tangent).normalize()
        axis.crossVectors(tangent, other)
      }
      return center.clone().addScaledVector(axis, rx * Math.cos(u * TAU))
        .addScaledVector(other, rz * Math.sin(u * TAU)).toArray()
    }, true)
  }

  bead(color, x, y, z, rx, ry = rx, rz = rx, count = 10) {
    this.grid(color, count, Math.ceil(count / 2), (u, t) => {
      const r = Math.sin(t * Math.PI)
      return [x + rx * r * Math.cos(u * TAU), y - ry * Math.cos(t * Math.PI),
        z + rz * r * Math.sin(u * TAU)]
    }, true)
  }

  finish(parent, name, roughness = 0.75, metalness = 0, textureScale = 155) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.points, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    geometry.setIndex(this.index)
    geometry.computeVertexNormals()
    const material = new T.MeshStandardMaterial({
      vertexColors: true, roughness, metalness, side: T.DoubleSide,
    })
    if (roughness >= 0.53 && textureScale > 0) {
      material.map = weave(geometry, textureScale)
      material.color.setScalar(1.32)
    }
    const mesh = new T.Mesh(geometry, material)
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
}

// For moving fabric and bending joints only. Always warp the original pattern
// so arbitrary frame captures are repeatable and animation never accumulates drift.
export function deform(mesh) {
  const geometry = mesh.geometry
  const position = geometry.attributes.position
  const rest = position.array.slice()
  position.setUsage(T.DynamicDrawUsage)
  geometry.attributes.normal.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  return (warp) => {
    for (let i = 0, j = 0; i < position.count; i++, j += 3)
      warp(rest[j], rest[j + 1], rest[j + 2], position, i)
    position.needsUpdate = true
    geometry.computeVertexNormals()
  }
}
