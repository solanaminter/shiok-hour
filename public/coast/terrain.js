import * as T from './vendor/three.module.min.js'
import { at, ground, length, randomSequence, texture } from './course.js'

const haze = `
  vec3 haze(vec3 col,float d){
    return mix(col,vec3(.74,.863,.886),1.-exp(-.000019*d*d));
  }`

function landscape(scene, art, shadows) {
  const cyclist = { value: new T.Vector4() }
  const vertices = [],
    coords = [],
    indices = [],
    shade = []
  const steps = Math.ceil(length / 0.82)
  const half = [0, 1, 1.65, 2.05, 2.6, 3.4, 4.3, 5.4, 6.7, 8, 9.5, 11, 12.5, 14, 16, 18, 20, 22, 24]
  const cross = half
    .slice(1)
    .reverse()
    .map((x) => -x)
    .concat(half)
  for (let i = 0; i <= steps; i++) {
    const d = (length * i) / steps
    const frame = at(d)
    cross.forEach((offset, j) => {
      const pos = ground(frame, offset)
      const k = vertices.length / 3
      vertices.push(...pos.toArray())
      coords.push(offset, d)
      let light = 0.94 + 0.09 * Math.sin(pos.x * 0.17 + pos.z * 0.21) + 0.04 * Math.cos(pos.z * 0.62)
      for (const [base, r] of shadows) {
        const dx = pos.x - base.x - r * 0.68,
          dz = pos.z - base.z - r * 0.6
        light -= 0.27 * (1 - T.MathUtils.smoothstep(dx * dx + dz * dz, r * r * 0.42, r * r * 1.3))
      }
      shade.push(Math.max(0.49, light))
      if (i && j) {
        const prev = k - cross.length
        indices.push(prev - 1, prev, k, prev - 1, k, k - 1)
      }
    })
  }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  mesh.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
  mesh.setAttribute('shade', new T.Float32BufferAttribute(shade, 1))
  mesh.setIndex(indices)
  mesh.computeVertexNormals()
  const material = new T.ShaderMaterial({
    uniforms: {
      cyclist,
      grass: { value: texture(art.meadow, true) },
      road: { value: texture(art.sand, true) },
    },
    side: T.DoubleSide,
    vertexShader: `
      attribute float shade;
      varying vec2 path;
      varying vec3 world;
      varying float light;
      void main(){
        world=position;
        path=uv;
        light=shade*(.82+.21*dot(normal,normalize(vec3(.6,1.,.18))));
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D grass,road;
      uniform vec4 cyclist;
      varying vec2 path;
      varying vec3 world;
      varying float light;
      ${haze}
      void main(){
        vec3 leaves=texture2D(grass,world.xz*.118).rgb;
        vec3 dirt=texture2D(road,world.xz*.235).rgb;
        float grain=texture2D(grass,world.xz*.73).g;
        float edge=abs(path.x)+1.1*(grain-.65)+.13*sin(path.y*2.)+.22*cos(path.y*.43);
        vec3 meadow=leaves*vec3(1.,.91,.86)*(.67+.45*grain);
        vec3 gravel=dirt*vec3(.96,.88,.81)*(.65+.49*grain);
        gravel+=.036*cos(path.x*5.);
        vec3 col=mix(gravel,meadow,smoothstep(1.55,2.25,edge));
        col=mix(dirt,col,smoothstep(-.05,.47,world.y));
        vec2 rel=world.xz-cyclist.xy;
        vec2 local=vec2(dot(rel,cyclist.zw),dot(rel,vec2(-cyclist.w,cyclist.z)));
        float contact=length(local*vec2(3.3,1.05));
        col*=.55+.45*smoothstep(.05,1.,contact);
        col*=.72+.28*smoothstep(.28,.86,length(rel-vec2(.53,.45)));
        col*=light*(.84+.16*smoothstep(.0,.72,abs(edge-2.28)));
        gl_FragColor=vec4(haze(col,length(cameraPosition-world)),1.);
      }`,
  })
  // Share the vertices and normals at sector boundaries so bends have no seams.
  const sectorSize = 52 * (cross.length - 1) * 6
  for (let start = 0; start < indices.length; start += sectorSize) {
    const sector = new T.BufferGeometry()
    for (const [name, data] of Object.entries(mesh.attributes)) sector.setAttribute(name, data)
    sector.setIndex(mesh.index)
    sector.setDrawRange(start, Math.min(sectorSize, indices.length - start))
    const bounds = new T.Box3()
    const point = new T.Vector3()
    for (let i = start; i < Math.min(indices.length, start + sectorSize); i++) {
      bounds.expandByPoint(point.fromBufferAttribute(mesh.attributes.position, indices[i]))
    }
    sector.boundingSphere = bounds.getBoundingSphere(new T.Sphere())
    scene.add(new T.Mesh(sector, material))
  }
  return cyclist.value
}

// Batch the plants into patches. Rotate only around the trunk,
// preserving the root's position as the camera orbits.
function foliage(scene, image, plants, time, limit, anchor, patches) {
  const mat = new T.ShaderMaterial({
    uniforms: {
      picture: { value: texture(image) },
      time,
      limit: { value: limit },
      anchor: { value: anchor },
    },
    vertexShader: `
      uniform float time,limit,anchor;
      attribute vec3 base,params;
      varying vec2 vUv;
      varying float dist,lum;
      void main(){
        dist=distance(cameraPosition,base);
        vec4 view=viewMatrix*vec4(base,1.);
        if(dist>limit||view.z>-.3||abs(view.x)*projectionMatrix[0][0]>-view.z+params.x*2.){
          gl_Position=vec4(0.,0.,2.,1.);return;
        }
        vUv=uv;
        float fade=1.-smoothstep(limit*.76,limit,dist);
        float size=params.x*fade*smoothstep(.48,1.85,dist);
        float gust=.052*sin(base.z*.83+base.x*.34+time*1.65)+.017*sin(time*3.+base.x);
        vec3 across=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
        vec3 p=base+across*size*((uv.x-anchor)*params.y+gust*uv.y*uv.y*min(1.,2./params.x));
        p.y+=size*uv.y;
        lum=params.z*(.54+.52*uv.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform sampler2D picture;
      varying vec2 vUv;
      varying float dist,lum;
      ${haze}
      void main(){
        vec4 sampleColor=texture2D(picture,vUv);
        if(sampleColor.a<.39)discard;
        gl_FragColor=vec4(haze(sampleColor.rgb*lum,dist),1.);
      }`,
    side: T.DoubleSide,
  })
  const cells = new Map()
  const size = limit > 100 ? 150 : 46
  for (const p of plants) {
    const key = Math.floor(p[0] / size) + ',' + Math.floor(p[2] / size)
    if (!cells.has(key)) cells.set(key, [])
    cells.get(key).push(p)
  }
  for (const cell of cells.values()) {
    const geometry = new T.InstancedBufferGeometry()
    geometry.copy(new T.PlaneGeometry(1, 1, 1, 2))
    geometry.instanceCount = cell.length
    geometry.setAttribute(
      'base',
      new T.InstancedBufferAttribute(new Float32Array(cell.flatMap((p) => p.slice(0, 3))), 3),
    )
    geometry.setAttribute(
      'params',
      new T.InstancedBufferAttribute(new Float32Array(cell.flatMap((p) => p.slice(3))), 3),
    )
    const bounds = new T.Box3().setFromBufferAttribute(geometry.attributes.base)
    const sphere = bounds.getBoundingSphere(new T.Sphere())
    sphere.radius += Math.max(...cell.map((p) => p[3] * 2))
    geometry.boundingSphere = sphere
    const group = new T.Mesh(geometry, mat)
    scene.add(group)
    patches.push({ group, sphere, limit })
  }
}

export function terrain(scene, art, time) {
  const random = randomSequence(431)
  const kinds = { grass: [], tree: [], palm: [], pink: [], cosmos: [], flowers: [] }
  const shadows = []
  function plant(kind, pos, height) {
    if (pos.y < 0.24) return
    const scale = art[kind].width / art[kind].height
    const flip = random() > 0.5 ? 1 : -1
    const size = height * (0.72 + random() * 0.55)
    const sink = kind === 'grass' ? 0.26 : 0.065
    kinds[kind].push([pos.x, pos.y - sink * size, pos.z, size, scale * flip, 0.81 + random() * 0.29])
    if (kind === 'tree' || kind === 'palm') shadows.push([pos, size * (kind === 'tree' ? 0.49 : 0.23)])
  }
  for (let s = 0; s < length; s += 0.37) {
    const frame = at(s)
    for (const sign of [-1, 1]) {
      const field = Math.sin(0.06 * s + sign * 2) + 0.33 * Math.sin(0.21 * s)
      const shade = Math.sin(s * 0.036) * sign
      const point = (x) => ground(frame, sign * x)
      const bank = point(6).y - frame.center.y
      const low = bank < -0.64
      const border = 1.96 + 0.32 * Math.cos(0.42 * s + sign) + 0.35 * Math.sin(0.16 * s)
      if (random() < 0.72) plant('grass', point(border + random()), 0.14 + random() * 0.45)
      plant('grass', point(2.44 + random() * 2.6), 0.48)
      if (random() < 0.65) plant('grass', point(2.25 + random() * 5), 0.78)
      if (field > -0.69 && (!low || field > 0.86)) {
        const color = shade < -0.56 ? 'pink' : 'cosmos'
        const height = (low ? 0.46 : 0.86) + field * 0.32 + 0.22 * Math.sin(s * 0.64)
        if (random() < 0.79) plant(color, point(border + 0.28 + random() * 1.47), height)
        if (random() < 0.75)
          plant(color === 'cosmos' ? 'flowers' : color, point(3.6 + random() * 2.7), height * 1.18)
        if (random() < 0.58) plant(color, point(5.9 + random() * 4.1), height * 1.27)
      }
      if (random() < 0.022 && field < 0.4)
        plant(shade > 0.14 ? 'tree' : 'palm', point(6.8 + random() * 7.4), 7.6 + random() * 4)
      if (random() < 0.031 && shade < 0.4) plant('tree', point(13 + random() * 5.3), 6.5 + random() * 4)
    }
  }
  for (let i = 0; i < 690; i++) {
    const a = i * 2.4,
      r = 218 + random() * 53
    plant('tree', new T.Vector3(80 + Math.sin(a) * r, 0.28, Math.cos(a) * r - 25), 6 + random() * 12)
  }
  for (const [x, z, y, r] of [
    [9, -111, 46, 20],
    [187, 48, 59, 22],
    [-102, 71, 32, 12],
  ]) {
    for (let i = 0; i < 31; i++) {
      plant(
        i % 4 ? 'tree' : 'palm',
        new T.Vector3(x + r * Math.sin(i * 2.4), y + 0.4, z + r * 0.87 * Math.cos(i * 2.4)),
        3 + random() * 6,
      )
    }
  }
  const patches = []
  for (const [kind, plants] of Object.entries(kinds)) {
    const tree = kind === 'tree' || kind === 'palm'
    foliage(
      scene,
      art[kind],
      plants,
      time,
      tree ? 360 : kind === 'grass' ? 34 : 74,
      kind === 'palm' ? 0.05 : 0.5,
      patches,
    )
  }
  const shadow = landscape(
    scene,
    art,
    shadows.filter(([p]) => p.y > 1 && p.y < 20),
  )
  return (camera, position, right) => {
    shadow.set(position.x, position.z, right.x, right.z)
    for (const { group, sphere, limit } of patches) {
      group.visible = sphere.distanceToPoint(camera.position) <= limit
    }
  }
}
