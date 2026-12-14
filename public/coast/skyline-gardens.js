import * as T from './vendor/three.module.min.js'
import { randomSequence } from './course.js'
import { builder, paint, tau, vec, yaw } from './skyline-kit.js'

// Paint clusters from back to front with progressively lighter leaf edges.
// Separate hanging and mounded growth so their stem anchors can bend differently.
function foliageMap(hanging) {
  const random = randomSequence(hanging ? 784 : 903)
  return paint(
    hanging ? 192 : 512,
    512,
    (ctx) => {
      const width = ctx.canvas.width
      function spray(x, y, size, light) {
        for (let i = 0; i < 37; i++) {
          const a = random() * tau
          const r = Math.sqrt(random()) * size
          const dx = Math.sin(a) * r,
            dy = Math.cos(a) * r
          const s = size * (0.09 + random() * 0.18)
          const shade = light + random() * 22 - (dy * 13) / size
          ctx.fillStyle = 'hsl(' + (78 + random() * 31) + ',42%,' + shade + '%)'
          ctx.beginPath()
          ctx.ellipse(x + dx, y + dy, s * 0.48, s, a + random(), 0, tau)
          ctx.fill()
        }
      }
      if (hanging) {
        ctx.translate(9, 9)
        ctx.scale(0.9, 0.95)
        for (let i = 0; i < 11; i++) {
          const root = width * (0.18 + random() * 0.64)
          const drop = 480 * (1 - Math.abs(i - 5) / 7)
          let x = root
          const top = 23 + random() * 28
          for (let y = top; y < drop; y += 11) {
            const next = root + 12 * Math.sin(i + y * 0.038) + 7 * Math.cos(y * 0.076)
            ctx.strokeStyle = '#45442b'
            ctx.lineWidth = 1.4
            ctx.beginPath()
            ctx.moveTo(x, y - 12)
            ctx.lineTo(next, y)
            ctx.stroke()
            x = next
            if (random() < 0.8) spray(x, y, 4 + (1 - y / drop) * 17, 9 + i)
          }
        }
      } else {
        for (let i = 0; i < 330; i++) {
          const a = i * 2.4
          const r = Math.sqrt(random()) * 204
          const x = 256 + Math.sin(a) * r,
            y = 256 + Math.cos(a) * r
          spray(x, y, 17 + random() * 24, 9 + i * 0.029 + (257 - y) * 0.042)
        }
      }
    },
    false,
  )
}

export function greenery(mats) {
  const random = randomSequence(651)
  const bushMap = foliageMap(false),
    vineMap = foliageMap(true)
  const species = [bushMap, vineMap].map((map, index) => {
    const material = new T.ShaderMaterial({
      uniforms: { ...mats.uniforms, leaves: { value: map }, hanging: { value: index } },
      vertexShader: `
        uniform float time, hanging;
        attribute vec3 base, params;
        varying vec2 leafUV;
        varying vec3 lighting;
        varying float fog, bloom;
        void main(){
          vec3 right = vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
          vec3 vertical = mix(vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),vec3(0.,1.,0.),hanging);
          float phase = base.x*.46+base.z*.22;
          float wave = sin(phase+time*1.36+uv.y*2.)+.42*sin(phase+time*2.41-uv.y*4.);
          vec3 p = base + right*(uv.x-.5)*params.x + vertical*(uv.y-.5-.5*hanging)*params.y;
          float flex = mix(uv.y*.014,(1.-uv.y)*(1.-uv.y)*.051,hanging);
          p.xz += vec2(1.,.43)*wave*flex*params.y;
          p += right*params.x*hanging*.12*sin(phase+uv.y*5.4);
          leafUV = uv;
          vec3 sun = normalize(vec3(-.56,.41,-.88));
          float back = pow(max(0.,dot(normalize(base-cameraPosition),sun)),4.);
          float shine = max(0.,uv.y-.38+(uv.x-.5)*dot(right,sun));
          lighting = params.z*(vec3(.78+.14*sin(phase),.88,.88)+vec3(.96,.58,.28)*shine*(1.+back));
          // Flowering crowns follow the same patches of light around the lip.
          float patchLight = sin(base.x*.53+base.z*.37)+cos(base.z*.87);
          bloom = (1.-hanging)*step(25.,base.y)*step(3.,params.y)*smoothstep(.64,1.25,patchLight);
          vec3 d = cameraPosition-base;
          fog = 1.-exp(-.0000115*dot(d,d));
          gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        uniform sampler2D leaves;
        uniform vec3 haze;
        varying vec2 leafUV;
        varying vec3 lighting;
        varying float fog, bloom;
        void main(){
          vec4 tex = texture2D(leaves,leafUV);
          vec2 edge = min(leafUV,1.-leafUV);
          if(tex.a*smoothstep(0.,.045,min(edge.x,edge.y))<.35) discard;
          vec3 flower = mix(vec3(.62,.16,.29),vec3(1.,.88,.68),smoothstep(.24,.78,tex.g));
          vec3 leaf = mix(tex.rgb,flower,bloom*smoothstep(.21,.52,tex.g));
          gl_FragColor = vec4(pow(max(vec3(.0),mix(leaf*lighting,haze,fog)),vec3(2.2)),1.);
        }`,
      side: T.DoubleSide,
    })
    return { material, points: [], scales: [] }
  })
  function plant(index, p, w, h, light) {
    species[index].points.push(p.x, p.y, p.z)
    species[index].scales.push(w * (random() < 0.5 ? 1 : -1), h, light * (0.83 + random() * 0.35))
  }
  function finish(scene) {
    for (const { points, scales, material } of species) {
      if (!points.length) continue
      const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1, 1, 4))
      const base = new T.InstancedBufferAttribute(new Float32Array(points), 3)
      geo.setAttribute('base', base)
      geo.setAttribute('params', new T.InstancedBufferAttribute(new Float32Array(scales), 3))
      geo.instanceCount = base.count
      geo.boundingSphere = new T.Box3()
        .setFromBufferAttribute(base)
        .getBoundingSphere(new T.Sphere())
      geo.boundingSphere.radius += Math.max(...scales)
      scene.add(new T.Mesh(geo, material))
      points.length = scales.length = 0
    }
  }
  return {
    bush: (p, w, h, light) => plant(0, p, w, h, light),
    vine: (p, w, h, light) => plant(1, p, w, h, light),
    finish,
  }
}

export function granite() {
  const geometry = new T.IcosahedronGeometry(1, 1)
  const positions = geometry.attributes.position
  const p = vec()
  for (let i = 0; i < positions.count; i++) {
    p.fromBufferAttribute(positions, i)
    const ripple = 0.99 + 0.1 * Math.sin(p.x * 8 + p.z * 9) + 0.11 * Math.cos(p.y * 7 + p.z * 5)
    p.multiplyScalar(ripple)
    positions.setXYZ(i, p.x + p.y * 0.19, Math.min(p.y, 0.71 + p.x * 0.24), p.z)
  }
  const original = geometry.attributes.normal.clone()
  geometry.computeVertexNormals()
  const normals = geometry.attributes.normal
  for (let i = 0; i < normals.count; i++) {
    p.fromBufferAttribute(normals, i).lerp(vec().fromBufferAttribute(original, i), 0.47).normalize()
    normals.setXYZ(i, p.x, p.y, p.z)
  }
  return geometry
}

function supertree(build, foliage, root, h, random) {
  function radial(a, radius, height) {
    return root.clone().add(vec(Math.sin(a) * radius * h, height * h, Math.cos(a) * radius * h))
  }
  const center = (y) => radial(0, 0, y)
  build.add('disc', '#3f4931', center(0.42), [0.091 * h, 0.85 * h, 0.091 * h])
  build.add('disc', '#613c46', center(0.905), [0.15 * h, 0.095 * h, 0.15 * h])
  build.add('disc', '#e9a76e', center(0.95), [0.155 * h, 0.012 * h, 0.155 * h])
  build.add('disc', '#76545b', center(0.981), [0.115 * h, 0.044 * h, 0.115 * h])
  for (let j = 0; j < 90; j++) {
    const a = j * 2.4
    const y = random() * 0.78 + 0.08
    const size = h * (0.09 + random() * 0.065)
    foliage.bush(radial(a, 0.088, y), size, size * 1.13, 0.79 + random() * 0.33)
  }
  const count = 16
  const step = tau / count
  for (let i = 0; i < count; i++) {
    const angle = i * step
    const color = i % 2 ? '#bf527b' : '#9f4266'
    const branch = (p, q, r, tint = color) => build.link(tint, p, q, h * r, 'wire')
    const foot = radial(angle, 0.2, 0)
    const knee = radial(angle + 0.04, 0.143, 0.26)
    const waist = radial(angle + 0.12, 0.118, 0.51)
    const crotch = radial(angle + 0.23, 0.151, 0.704)
    branch(foot, knee, 0.009)
    branch(knee, waist, 0.008)
    branch(waist, crotch, 0.007)
    branch(knee, radial(angle + step + 0.12, 0.118, 0.51), 0.003, '#86646a')
    branch(waist, radial(angle + step + 0.23, 0.151, 0.704), 0.003, '#ab7a79')
    for (const side of [-1, 1]) {
      const a = angle + 0.25 + side * step * 0.25
      const fork = radial(a, 0.24, 0.846)
      const tip = radial(a + 0.09, 0.424, 1)
      branch(crotch, fork, 0.006)
      branch(fork, tip, 0.0055, '#e06893')
      branch(fork, radial(a - 0.09, 0.424, 1), 0.0034, '#bd7390')
      branch(fork, radial(a + step / 2, 0.24, 0.846), 0.0035, '#a3596d')
      branch(tip, radial(a + 0.09 + step / 2, 0.424, 1), 0.0048, '#ffbe8a')
      branch(fork, radial(a, 0.144, 0.927), 0.0046, '#874263')
    }
    foliage.bush(radial(angle, 0.137, 0.891), h * 0.115, h * 0.074, 0.85)
    if (i % 2 === 0) foliage.vine(radial(angle, 0.148, 0.892), h * 0.06, h * 0.16, 0.84)
  }
  return center(0.57)
}

function skyway(build, from, to, radius) {
  const point = (t, y, side) => {
    const p = from.clone().lerp(to, t)
    const arch = Math.sin(t * Math.PI)
    p.z += radius * (arch * 0.24 + 0.08) + side * 0.5
    p.y += y - radius * arch * 0.08
    return p
  }
  for (let i = 0; i < 18; i++) {
    const t = i / 18,
      next = (i + 1) / 18
    const a = point(t, 0, 0),
      b = point(next, 0, 0)
    const direction = b.clone().sub(a)
    const orientation = new T.Quaternion().setFromUnitVectors(vec(1, 0, 0), direction.normalize())
    build.add(
      'block',
      '#eca846',
      a.clone().lerp(b, 0.5),
      [a.distanceTo(b) + 0.1, 0.32, 1.06],
      orientation,
    )
    for (const side of [-1, 1]) {
      const post = point(t, 0.61, side)
      build.link('#edd6ad', post, point(next, 0.61, side), 0.054, 'wire')
      build.link('#bc7a39', point(t, 0, side), post, 0.045, 'wire')
    }
    if (i % 3 === 0) {
      const anchor = (i < 9 ? from : to).clone()
      anchor.y += radius * 0.31
      build.link('#d6b285', a, anchor, 0.047, 'wire')
    }
  }
}

// The spur below each garden is one continuous rock skin. Irregular lobes
// key the perimeter plants and the secondary boulders to the same surface.
function island(scene, build, foliage, mats, origin, radius, random, falls) {
  const ring = (a, depth, width) => {
    const rough =
      0.06 * Math.sin(7 * a) + 0.047 * Math.sin(a * 11 + depth) + 0.04 * Math.cos(a * 21)
    const r = radius * width * (1 + rough)
    return origin
      .clone()
      .add(
        vec(
          r * Math.sin(a) + depth * 0.12 * radius,
          radius * (0.04 - depth + width * 0.041 * Math.sin(a * 9)),
          r * Math.cos(a) * 0.87,
        ),
      )
  }
  const positions = [],
    colors = [],
    indices = []
  const layers = [
    [0.04, 0, '#414733'],
    [0, 0.81, '#485633'],
    [0.038, 1.037, '#62643a'],
    [0.17, 1.025, '#8d7961'],
    [0.33, 0.92, '#80634e'],
    [0.39, 0.85, '#443a36'],
    [0.56, 0.81, '#907866'],
    [0.69, 0.55, '#6a5f57'],
    [0.91, 0.41, '#685644'],
    [1.04, 0.22, '#72634f'],
    [1.1, 0, '#514a3e'],
  ]
  const segments = 72
  layers.forEach(([depth, width, tint], layer) => {
    for (let i = 0; i < segments; i++) {
      const p = ring((i * tau) / segments, depth, width)
      const shade = new T.Color(tint).multiplyScalar(0.82 + random() * 0.35)
      positions.push(p.x, p.y, p.z)
      colors.push(shade.r, shade.g, shade.b)
      if (layer > 0) {
        const a = layer * segments + i,
          b = layer * segments + ((i + 1) % segments)
        indices.push(a, b, a - segments, b, b - segments, a - segments)
      }
    }
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  scene.add(new T.Mesh(geo, mats.rock))
  for (let i = 0; i < 102; i++) {
    const depth = 0.16 + random() * 0.8
    const a = i * 2.4
    const width = 1.02 - 0.84 * depth ** 1.47
    const size = radius * (0.065 + random() * 0.155)
    const p = ring(a, depth, width)
    const tilt = new T.Quaternion().setFromAxisAngle(vec(1, 0, 0), (random() - 0.5) * 1.4)
    build.add(
      'crag',
      i % 2 ? '#806b55' : '#928473',
      p,
      [size, size * (0.92 + random()), size * 0.87],
      yaw(a).multiply(tilt),
    )
    if (i % 2 === 0) {
      const ledge = ring(a, depth - 0.023, width + (size / radius) * 0.86)
      foliage.bush(ledge, size * 1.44, size, 0.71)
      foliage.vine(ledge, size * 0.81, size * 2.7, 0.75)
    }
  }
  for (let i = 0; i < 208; i++) {
    const a = i * 2.4
    const s = radius * (0.115 + random() * 0.23)
    const p = ring(a, random() * 0.14 - 0.043, 0.96 + 0.12 * random())
    const light = 0.86 - 0.17 * Math.cos(a - 0.57)
    foliage.bush(p, s * 1.48, s, light)
    const root = ring(a, 0.025 + random() * 0.08, 1.066)
    const drop = radius * (0.13 + random() ** 2 * 0.82)
    foliage.vine(root, (0.18 + random() * 0.33) * s, drop, light)
  }
  for (const a of [-0.69, -0.58, 1.82, 3.61, 3.72]) {
    const root = ring(a, 0.028, 1.07)
    const width = (0.08 + random() * 0.14) * radius
    const drop = radius * (0.8 + random() * 0.61)
    falls.push({ root, width, drop, angle: a })
    foliage.bush(root, width * 1.6, width * 0.76, 0.9)
  }
}

// Streamlets leave the ledge, accelerate and break into windblown spray.
// A single batch shares the rock noise, sampled along the flow direction.
export function waterfalls(scene, mats, falls) {
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1, 1, 14))
  const origins = falls.flatMap(({ root }) => root.toArray())
  const params = falls.flatMap(({ width, drop, angle }) => [width, drop, angle])
  geometry.instanceCount = falls.length
  geometry.setAttribute('origin', new T.InstancedBufferAttribute(new Float32Array(origins), 3))
  geometry.setAttribute('params', new T.InstancedBufferAttribute(new Float32Array(params), 3))
  const material = new T.ShaderMaterial({
    uniforms: mats.uniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      uniform float time;
      attribute vec3 origin, params;
      varying vec2 coord;
      varying float phase, light;
      void main() {
        vec3 right = vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
        float t = 1.-uv.y;
        phase = origin.x*.21;
        float gust = sin(phase+time*1.6-t*5.)+.4*sin(time*3.1+phase+t*8.);
        vec3 p = origin+right*(uv.x-.5)*params.x*(1.+t*t*1.9);
        p.y -= params.y*t*t;
        p.xz += vec2(sin(params.z),cos(params.z))*params.y*.12*t;
        p.xz += vec2(1.,.6)*params.y*t*t*(.12+.047*gust);
        vec3 ray = normalize(origin-cameraPosition);
        float rim = pow(max(0.,dot(ray,normalize(vec3(-.56,.41,-.88)))),8.);
        light = (.6+.4*rim)*(1.-smoothstep(85.,266.,distance(cameraPosition,origin)));
        coord = vec2(uv.x,t);
        gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform sampler2D noiseMap;
      uniform float time;
      varying vec2 coord;
      varying float phase, light;
      void main() {
        float t = coord.y;
        vec2 flow = vec2(coord.x+phase,t-time*.4);
        vec3 strands = texture2D(noiseMap,flow*vec2(.52,.19)).rgb;
        vec3 spray = texture2D(noiseMap,flow*vec2(.83,1.7)).rgb;
        float edge = abs(coord.x-.5);
        float mist = (.35+.65*spray.b)*smoothstep(.25,.85,t);
        float water = smoothstep(.4,.68,strands.r+.17*spray.g-.14*t);
        float fade = smoothstep(.0,.17,t)*(1.-smoothstep(.46,1.,t));
        float alpha = (water+mist*.43)*fade*(1.-smoothstep(.11,.49,edge));
        gl_FragColor = vec4(mix(vec3(.67,.85,.89),vec3(1.,.95,.82),spray.r),alpha*light);
      }`,
  })
  const streams = new T.Mesh(geometry, material)
  streams.frustumCulled = false
  scene.add(streams)
}

export function garden(scene, mats, foliage, crag, origin, radius, seed, falls) {
  const random = randomSequence(seed)
  const build = builder(mats.alloy, { crag: [crag, mats.rock] })
  island(scene, build, foliage, mats, origin, radius, random, falls)
  const tree = (x, z, scale) =>
    supertree(
      build,
      foliage,
      origin.clone().add(vec(x * radius, 0, z * radius)),
      radius * scale,
      random,
    )
  const center = tree(0, 0, 1.48)
  const west = tree(-0.72, 0.05, 0.86)
  const east = tree(0.71, 0.1, 1.1)
  tree(0.29, -0.7, 0.77)
  skyway(build, west, center, radius)
  skyway(build, center, east, radius)
  build.finish(scene)
  foliage.finish(scene)
}
