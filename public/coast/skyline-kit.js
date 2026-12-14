import * as T from './vendor/three.module.min.js'
import { randomSequence, texture } from './course.js'

export const vec = (...p) => new T.Vector3(...p)
export const tau = 2 * Math.PI
export const up = vec(0, 1, 0)
export const yaw = (angle) => new T.Quaternion().setFromAxisAngle(up, angle)

// Shared with the bicycle. Only allocate shapes that occur in this batch.
const primitives = {
  block: () => new T.BoxGeometry(),
  crown: () => new T.IcosahedronGeometry(1, 1),
  leaf: () => new T.IcosahedronGeometry(1),
  stone: () => new T.DodecahedronGeometry(1),
  rod: () => new T.CylinderGeometry(1, 1, 1, 7),
  taper: () => new T.CylinderGeometry(1, 0.4, 1, 9),
  wire: () => new T.CylinderGeometry(1, 1, 1, 4, 1, true),
  disc: () => new T.CylinderGeometry(1, 1, 1, 24),
}

export function builder(material = new T.MeshLambertMaterial(), shapes = {}) {
  const batches = new Map()
  const rotation = new T.Quaternion()
  const scale = vec()
  function add(shape, color, point, dimensions, orientation = rotation) {
    if (!batches.has(shape)) batches.set(shape, [])
    const matrix = new T.Matrix4().compose(point, orientation, scale.fromArray(dimensions))
    batches.get(shape).push([matrix, new T.Color(color)])
  }
  function link(color, a, b, r, shape = 'rod') {
    const axis = b.clone().sub(a)
    add(
      shape,
      color,
      a.clone().lerp(b, 0.5),
      [r, axis.length(), r],
      new T.Quaternion().setFromUnitVectors(up, axis.normalize()),
    )
  }
  function finish(parent) {
    for (const [shape, objects] of batches) {
      const [geometry, surface] = shapes[shape] || [primitives[shape](), material]
      const mesh = new T.InstancedMesh(geometry, surface, objects.length)
      objects.forEach(([transform, color], i) => {
        mesh.setMatrixAt(i, transform)
        mesh.setColorAt(i, color)
      })
      parent.add(mesh)
    }
  }
  return { add, link, finish }
}

// Join arbitrary strips of cladding in one draw. U and V are physical distances
// on the surface, so windows stay the same size through bends and setbacks.
export function panels(material) {
  const positions = [],
    colors = [],
    coords = [],
    indices = []
  const color = new T.Color()
  function quad(a, b, c, d, tint, u = 0, v = 0, width = a.distanceTo(b), height = a.distanceTo(d)) {
    const i = positions.length / 3
    color.set(tint)
    for (const point of [a, b, c, d]) {
      positions.push(point.x, point.y, point.z)
      colors.push(color.r, color.g, color.b)
    }
    coords.push(u, v, u + width, v, u + width, v + height, u, v + height)
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  // Share vertices within a curved panel so its normal varies continuously.
  function curved(columns, rows, sample, tint) {
    color.set(tint)
    const stride = columns + 1
    for (let y = 0; y <= rows; y++) {
      for (let x = 0; x <= columns; x++) {
        const i = positions.length / 3
        const p = sample(x / columns, y / rows)
        positions.push(p.x, p.y, p.z)
        colors.push(color.r, color.g, color.b)
        coords.push(x / columns, y / rows)
        if (x && y) indices.push(i - stride - 1, i - stride, i, i - stride - 1, i, i - 1)
      }
    }
  }
  function finish(parent) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    parent.add(new T.Mesh(geometry, material))
  }
  return { quad, curved, finish }
}

export function paint(width, height, draw, repeat = true) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'))
  return texture(canvas, repeat)
}

// Seamless multiscale noise. Share the same mip chain across granite,
// timber, brushed metal and the reflected haze in the curtain walls.
function grain() {
  const random = randomSequence(938)
  return paint(512, 512, (ctx) => {
    const tile = document.createElement('canvas')
    const brush = tile.getContext('2d')
    for (let size = 8; size <= 512; size *= 2) {
      tile.width = tile.height = size + 1
      const pixels = brush.createImageData(size + 1, size + 1)
      for (let y = 0; y <= size; y++) {
        for (let x = 0; x <= size; x++) {
          const i = 4 * (y * (size + 1) + x)
          const source = 4 * ((y % size) * (size + 1) + (x % size))
          for (let j = 0; j < 3; j++)
            pixels.data[i + j] = source === i ? random() * 255 : pixels.data[source + j]
          pixels.data[i + 3] = 255
        }
      }
      brush.putImageData(pixels, 0, 0)
      ctx.globalAlpha = size === 8 ? 1 : 0.24
      ctx.drawImage(tile, 0.5, 0.5, size, size, 0, 0, 512, 512)
    }
  })
}

function facade() {
  const random = randomSequence(1147)
  // R = transmission, G = warm interior light, B = metal trim.
  return paint(512, 1024, (ctx) => {
    function rect(x, y, w, h, shade, glow = 0, trim = 0) {
      ctx.fillStyle = 'rgb(' + shade + ',' + glow + ',' + trim + ')'
      ctx.fillRect(x, y, w, h)
    }
    for (let y = 0; y < 1024; y += 32) {
      const occupied = random() < 0.32
      let light = 0
      for (let x = 0; x < 512; x += 16) {
        if (x % 48 === 0 || random() < 0.18)
          light = random() < (occupied ? 0.6 : 0.07) ? 80 + random() * 110 : 0
        const shade = Math.floor(99 + random() * 142)
        rect(x, y, 16, 32, shade, light)
        rect(x, y, 16, 6, 58) // insulated spandrel
        rect(x, y + 6, 16, 3, 33, light * 0.4)
        rect(x, y + 9, 16, 1, 202, light * 1.5)
        if (random() < 0.33) {
          const blind = 2 + random() * 15
          rect(x, y + 10, 16, blind, shade * 0.68, light * 0.68, 28)
          for (let k = 0; k < blind; k += 2) rect(x, y + 10 + k, 16, 0.5, 100)
        }
        rect(x + random() * 8, y + 25, 7, 6, shade * 0.8, light * 0.6)
        rect(x, y, 1, 32, 30)
        rect(x + 1, y, 0.8, 32, 160, 0, x % 64 ? 60 : 168)
        rect(x, y, 16, 1.3, 180, 0, 135)
        rect(x, y + 31, 16, 1, 32)
      }
    }
  })
}

const vertexShader = `
  varying vec3 world, norm, tint;
  varying vec2 coords;
  void main() {
    vec4 p = vec4(position,1.);
    vec3 n = normal;
    #ifdef USE_INSTANCING
      mat3 basis = mat3(instanceMatrix);
      n = basis * (n / vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));
      p = instanceMatrix * p;
      tint = instanceColor;
    #else
      tint = color;
    #endif
    world = (modelMatrix * p).xyz;
    norm = normalize(mat3(modelMatrix) * n);
    coords = uv;
    gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
  }`

// Materials shade in display space and return linear colors to match
// the rest of the coast's custom shaders. Use the scene's horizon for haze.
export function materials(scene, time) {
  const uniforms = {
    time,
    noiseMap: { value: grain() },
    windows: { value: facade() },
    haze: { value: (scene.fog?.color.clone() || new T.Color('#c1daeb')).convertLinearToSRGB() },
  }
  function surface(body, twoSided = false) {
    return new T.ShaderMaterial({
      uniforms,
      vertexShader,
      vertexColors: true,
      side: twoSided ? T.DoubleSide : T.FrontSide,
      fragmentShader: `
        uniform sampler2D noiseMap, windows;
        uniform float time;
        uniform vec3 haze;
        varying vec3 world, norm, tint;
        varying vec2 coords;
        void main() {
          vec3 n = normalize(norm) * (gl_FrontFacing ? 1. : -1.);
          vec3 view = normalize(cameraPosition-world);
          vec3 sun = normalize(vec3(-.56,.41,-.88));
          vec3 ray = reflect(-view,n);
          float direct = max(0.,dot(n,sun));
          float edge = pow(1.-clamp(dot(view,n),0.,1.),4.);
          vec3 gold = vec3(1.,.79,.5);
          vec3 sky = vec3(.5,.54,.69)*(.74+.26*n.y);
          vec3 base = sqrt(tint);
          vec3 col;
          ${body}
          // A narrow apricot rim on backlit silhouettes, especially the trellises.
          float rim = edge*smoothstep(-.5,.35,dot(n,sun))*smoothstep(.1,.9,dot(-view,sun));
          col += vec3(1.,.67,.36)*rim*.36;
          vec3 delta = cameraPosition-world;
          float fog = 1.-exp(-.0000115*dot(delta,delta));
          gl_FragColor = vec4(pow(max(vec3(.0),mix(col,haze,fog)),vec3(2.2)),1.);
        }`,
    })
  }
  const alloy = surface(`
    float glint = pow(max(0.,dot(ray,sun)),42.);
    col = base * (sky + vec3(.18,.13,.09) + gold*.9*direct);
    col += .15*edge + gold*glint*.48;
    col *= .92+.16*texture2D(noiseMap,coords*vec2(.35,2.)).r;
  `)
  const glass = surface(
    `
    vec3 pane = texture2D(windows,coords/vec2(10.24,19.2)).rgb;
    float height = smoothstep(0.,38.,world.y);
    vec2 skyUV = vec2(ray.x*.8+ray.z*.41,ray.y+time*.0007);
    float clouds = smoothstep(.34,.67,texture2D(noiseMap,skyUV*1.3).r);
    float gleam = pow(max(0.,dot(ray,sun)),21.);
    vec3 sunset = mix(vec3(1.,.77,.69),haze,.4);
    vec3 reflected = mix(sunset,vec3(.26,.59,.8),smoothstep(.02,.4,ray.y));
    reflected = mix(reflected,vec3(.94,.89,.81),clouds*.55);
    reflected = mix(vec3(.14,.25,.3),reflected,smoothstep(-.04,.19,ray.y));
    reflected += gold*(gleam*1.65+.24*direct);
    col = mix(base,reflected,.43+.34*edge)*(.39+.68*pane.r)*(.66+.36*height);
    col += gold*pane.g*.73;
    col = mix(col,sky+.55*gold*direct,pane.b);
  `,
    true,
  )
  const rock = surface(`
    // Project both the lichen and the fine grit onto the exposed faces.
    // A single projection stretches into streaks on the mossy crowns.
    vec3 weights = n*n;
    vec3 scale = world*vec3(.17,.21,.17);
    vec3 seams = texture2D(noiseMap,scale.yz).rgb*weights.x+
                 texture2D(noiseMap,scale.xz).rgb*weights.y+
                 texture2D(noiseMap,scale.xy).rgb*weights.z;
    vec3 p = world*.47+seams*.14;
    vec3 grit = texture2D(noiseMap,p.yz).rgb*weights.x+
                texture2D(noiseMap,p.xz).rgb*weights.y+
                texture2D(noiseMap,p.xy).rgb*weights.z;
    float fissure = smoothstep(.015,.09,abs(seams.r-.55+.07*grit.b));
    float moss = smoothstep(.56,.79,seams.g+.28*grit.g+.12*n.y);
    float dry = smoothstep(.12,.42,world.y+.13*grit.r);
    base = mix(base,vec3(.33,.45,.21),moss*dry*mix(.38,1.,smoothstep(1.,3.,world.y)));
    base *= (.39+grit.r*1.25)*(.53+seams.b)*(.68+.32*fissure);
    vec3 bounce = max(-n.y,0.)*vec3(.2,.18,.29);
    float shade = mix(direct,smoothstep(.22,.42,direct),.24);
    col = base * (sky+.08+bounce+gold*shade*.95) * (.68+.32*dry);
    col += (1.-dry)*(.12*edge+gold*pow(max(0.,dot(ray,sun)),18.)*.75);
  `)
  const wood = surface(`
    vec3 fiber = texture2D(noiseMap,coords.xy*vec2(.54,1.75)).rgb;
    float grain = coords.x+.08*fiber.r+.017*sin(coords.y*19.);
    float lines = sin(42.*grain+fiber.b*5.)*(1.-smoothstep(.02,.08,fwidth(coords.x)));
    float polish = smoothstep(.38,.49,abs(coords.x-.5));
    col = base*(.47+fiber.g*.92+.14*lines+.27*polish)*(sky+gold*direct+.1);
    col += .19*edge + gold*pow(max(0.,dot(ray,sun)),17.)*.38;
  `)
  const cabin = surface(`
    float z = abs(coords.y-.5);
    float frame = smoothstep(.07,.09,z)*(1.-smoothstep(.22,.32,z));
    float keel = 1.-smoothstep(-.76,-.65,n.y);
    float roof = smoothstep(.79,.88,n.y);
    vec3 glass = mix(base*.45,haze,.62*smoothstep(-.12,.75,ray.y));
    glass += gold*pow(max(0.,dot(ray,sun)),12.)*.8;
    col = mix(glass,sky+gold*(direct+.25),max(frame,max(roof,keel)));
  `)
  return { alloy, glass, rock, wood, cabin, uniforms }
}
