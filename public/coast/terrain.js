import * as T from './vendor/three.module.min.js'
import { at, ground, length, randomSequence, texture } from './course.js'

const haze = `
  vec3 haze(vec3 col,float d){
    // Apply the same atmospheric perspective as the shoreline foliage
    // before linearizing, so mist doesn't bleach the soil behind the roots.
    vec3 mist=mix(col,vec3(.757,.855,.922),1.-exp(-.0000115*d*d));
    return pow(max(mist,vec3(0.)),vec3(2.2));
  }`

const steps = Math.ceil(length / 0.65)
const half = [0, 1, 1.65, 2.05, 2.6, 3.4, 4.3, 5.4, 6.7, 8, 9.5, 11, 12.5, 14, 16, 18, 20, 22, 24]
const cross = half
  .slice(1)
  .reverse()
  .map((x) => -x)
  .concat(half)

// Sample the exact same triangles for the terrain and the roots. Analytic
// ground heights can miss the visible surface on steep banks.
export function trail() {
  const rows = Array.from({ length: steps + 1 }, (_, i) => {
    const frame = at((length * i) / steps)
    return cross.map((offset) => ground(frame, offset))
  })
  function surface(distance, offset) {
    const s = (distance * steps) / length
    const row = Math.floor(s)
    const along = s - row
    const j = cross.findIndex((x) => x > offset) - 1
    const across = (offset - cross[j]) / (cross[j + 1] - cross[j])
    const corner = rows[row][j].clone()
    return corner
      .multiplyScalar(1 - Math.max(along, across))
      .addScaledVector(rows[row + 1][j + 1], Math.min(along, across))
      .addScaledVector(
        along > across ? rows[row + 1][j] : rows[row][j + 1],
        Math.abs(along - across),
      )
  }
  return { rows, surface, occlusion: roots() }
}

// A painted occlusion atlas follows the course UVs. The seam repeats with
// the track, so clumps on either side of the start cast onto the same dirt.
function roots() {
  const ground = document.createElement('canvas')
  ground.width = 256
  ground.height = 4096
  const c = ground.getContext('2d')
  c.fillStyle = 'white'
  c.fillRect(0, 0, ground.width, ground.height)
  const spot = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  spot.addColorStop(0, '#000000a1')
  spot.addColorStop(0.45, '#00000055')
  spot.addColorStop(1, '#00000000')
  c.fillStyle = spot
  const map = texture(ground)
  map.flipY = false
  map.wrapT = T.RepeatWrapping
  function shade(d, x, r) {
    c.setTransform(
      (ground.width * r) / 48,
      0,
      0,
      (ground.height * r) / length,
      ground.width * (0.5 + x / 48),
      (ground.height * d) / length,
    )
    c.fillRect(-1, -1, 2, 2)
    if (d < r) c.fillRect(-1, length / r - 1, 2, 2)
    if (d + r > length) c.fillRect(-1, -length / r - 1, 2, 2)
  }
  return { map, shade }
}

function landscape(scene, art, shadows, projection, rows, occlusion, time) {
  const cyclist = { value: new T.Vector4() }
  const vertices = [],
    coords = [],
    indices = [],
    shade = []
  for (let i = 0; i <= steps; i++) {
    const d = (length * i) / steps
    cross.forEach((offset, j) => {
      const pos = rows[i][j]
      const k = vertices.length / 3
      vertices.push(...pos.toArray())
      coords.push(offset, d)
      let light =
        0.94 + 0.09 * Math.sin(pos.x * 0.17 + pos.z * 0.21) + 0.04 * Math.cos(pos.z * 0.62)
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
      occlusion: { value: occlusion },
      time,
      silhouette: { value: projection.target.texture },
      sunCamera: { value: projection.matrix },
      canopyCamera: { value: projection.surroundingsMatrix },
      canopy: { value: projection.surroundings.depthTexture },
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
        light=shade*(.86+.36*dot(normal,normalize(vec3(-.56,.34,-.88))));
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D grass,road,occlusion;
      uniform float time;
      uniform vec4 cyclist;
      uniform mat4 sunCamera,canopyCamera;
      uniform highp sampler2DShadow canopy;
      uniform sampler2D silhouette;
      varying vec2 path;
      varying vec3 world;
      varying float light;
      ${haze}
      void main(){
        vec2 foothillUV=vec2(path.y*.2,(world.y+abs(path.x)*.31)*.24);
        vec3 slopeGrass=texture2D(grass,foothillUV).rgb;
        vec3 leaves=mix(texture2D(grass,world.xz*.25).rgb,slopeGrass,smoothstep(3.,8.,abs(path.x)));
        // Offset the second sand layer to break the repeated pebble pattern.
        vec3 dirt=texture2D(road,path*.158).rgb;
        dirt=mix(dirt,texture2D(road,path.yx*.073+vec2(.13,.61)).rgb,.33);
        float grain=texture2D(grass,world.xz*.39).g;
        float edge=abs(path.x)+1.1*(grain-.65)+.13*sin(path.y*2.)+.22*cos(path.y*.43);
        vec3 meadow=mix(vec3(.39,.54,.215),leaves,.48)*vec3(1.25,1.05,.71)*(.71+.51*grain);
        vec3 gravel=dirt*vec3(1.05,.97,.92)*(.9+.22*grain);
        gravel+=.038*cos(path.x*5.)+.04*(texture2D(road,path*.046).r-.5);
        vec3 col=mix(gravel,meadow,smoothstep(1.55,2.25,edge));
        col=mix(dirt,col,smoothstep(-.05,.47,world.y));
        vec2 rel=world.xz-cyclist.xy;
        vec2 local=vec2(dot(rel,cyclist.zw),dot(rel,vec2(-cyclist.w,cyclist.z)));
        float contact=length(local*vec2(3.3,1.05));
        col*=.56+.44*smoothstep(.05,1.,contact);
        float foot=length(vec2(local.x,abs(local.y)-.56)*vec2(8.,4.));
        col*=.61+.39*smoothstep(.0,1.,foot);
        float ao=texture2D(occlusion,vec2(.5+path.x/48.,path.y/${length})).r;
        col*=mix(vec3(.26,.32,.43),vec3(1.),ao);
        vec2 sunUV=(sunCamera*vec4(world,1.)).xy*.5+.5;
        float bikeShade=0.;
        if(length(rel)<8.){
          float penumbra=(.00031+.00052*length(rel));
          vec2 offset=vec2(penumbra,0.);
          float value=texture2D(silhouette,sunUV).r*.28;
          value+=.18*(texture2D(silhouette,sunUV+offset).r+
                     texture2D(silhouette,sunUV-offset).r+
                     texture2D(silhouette,sunUV+offset.yx).r+
                     texture2D(silhouette,sunUV-offset.yx).r);
          value=mix(value,1.,smoothstep(5.5,8.,length(rel)));
          bikeShade=1.-value;
        }
        vec3 shadeUV=(canopyCamera*vec4(world,1.)).xyz*.5+.5;
        float border=max(abs(shadeUV.x-.5),abs(shadeUV.y-.5));
        if(border<.49){
          float shade=0.;
          for(int x=-1;x<=1;x+=2)for(int y=-1;y<=1;y+=2){
            vec2 coord=shadeUV.xy+vec2(float(x),float(y))*.58/1536.;
            shade+=1.-texture(canopy,vec3(coord,shadeUV.z-.00035));
          }
          shade*=(1.-smoothstep(.37,.49,border))/4.;
          col*=mix(vec3(1.),vec3(.59,.68,.8),shade);
          // The canopy already blocks the direct sun. Only the contact
          // shadow and a little reflected-light occlusion remain there.
          bikeShade*=1.-.66*shade;
        }
        col*=mix(vec3(1.),vec3(.51,.57,.71),bikeShade);
        float cloud=sin(world.x*.22+world.z*.17-time*.58)+cos(world.z*.19+time*.23);
        float dapple=smoothstep(.93,1.61,cloud+grain*.51);
        col*=mix(vec3(1.),vec3(.78,.86,.96),dapple);
        col*=light*(.78+.22*smoothstep(.0,.72,abs(edge-2.28)));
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
      varying float dist,lum,warmth;
      void main(){
        // Keep the full silhouette in the orthographic sun pass.
        dist=projectionMatrix[3][3]==1. ? 10. : distance(cameraPosition,base);
        vec4 view=viewMatrix*vec4(base,1.);
        if(dist>limit||view.z>-.3||abs(view.x)*projectionMatrix[0][0]>-view.z+params.x*2.){
          gl_Position=vec4(0.,0.,2.,1.);return;
        }
        vUv=uv;
        float fade=1.-smoothstep(limit*.76,limit,dist);
        float size=params.x*fade*smoothstep(.48,1.85,dist);
        float gust=.083*sin(base.z*.83+base.x*.34+time*1.65)+.017*sin(time*3.+base.x);
        vec3 across=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
        // Tilt the whole plant around its root so the outer petals stay intact.
        float tilt=limit==74. ? .28*sin(8.3*base.x-2.9*base.z) : 0.;
        vec2 local=vec2((uv.x-anchor)*params.y,uv.y);
        local=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*local;
        // Broaden one side of a crown and bend its leader away from the
        // main fork. The lower trunk stays fixed at its planting point.
        if(limit>100.){
          float fork=smoothstep(.24,.82,uv.y);
          float lean=sin(base.z*1.79+base.x);
          local.x+=fork*(lean*.13+.11*abs(local.x)*cos(base.x));
          local.y+=fork*local.x*.15*sin(base.z);
        }
        vec3 p=base+across*size*(local.x+gust*uv.y*uv.y*min(1.,2./params.x));
        p.y+=size*local.y;
        lum=params.z*(.39+.88*uv.y);
        warmth=limit==74. ? sin(base.x*3.7+base.z*2.1) : 0.;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform sampler2D picture;
      varying vec2 vUv;
      varying float dist,lum,warmth;
      ${haze}
      void main(){
        vec4 sampleColor=texture2D(picture,vUv);
        float fringe=.09+.105*abs(vUv.x-.5)+.046*sin(21.*vUv.x);
        if(sampleColor.a*smoothstep(.0,fringe,vUv.y)<.46)discard;
        vec3 col=sampleColor.rgb*lum*vec3(1.1,.98,.87);
        // Vary the pigment of blossoms without tinting the green leaves.
        float bloom=smoothstep(.04,.34,sampleColor.r-sampleColor.g);
        float white=smoothstep(.58,.9,min(sampleColor.r,sampleColor.b));
        col+=white*vec3(-.04,-.12,-.22)*warmth;
        col+=vec3(.03,-.095,.13)*bloom*warmth;
        col=mix(col,col.gbr*.85,.06+.055*cos(lum*5.));
        gl_FragColor=vec4(haze(col,dist),1.);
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
    geometry.copy(limit > 100 ? new T.PlaneGeometry(1, 1, 4, 5) : new T.PlaneGeometry(1, 1, 1, 2))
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
    if (limit >= 74) group.layers.enable(3)
    scene.add(group)
    patches.push({ group, sphere, limit })
  }
}

export function terrain(scene, art, time, projection, { rows, surface, occlusion }) {
  const random = randomSequence(431)
  const kinds = {
    ferns: [],
    coral: [],
    grass: [],
    tree: [],
    palm: [],
    pink: [],
    cosmos: [],
    flowers: [],
  }
  const shadows = []
  const understory = randomSequence(8234)
  function plant(kind, pos, height) {
    if (pos.y < 0.24) return
    // Keep an open view of the bay at the first bend after the Flyer.
    if (kind === 'tree' && Math.abs(pos.station - 67) < 9) {
      pos.station -= 13
      pos.offset = Math.sign(pos.offset) * 5
      pos.copy(surface(pos.station, pos.offset))
    }
    const variation = Math.sin(pos.x * 43 + pos.z * 11)
    if (kind === 'grass' && variation > 0.28) kind = 'ferns'
    if (kind === 'grass' && variation < -0.76) kind = 'flowers'
    if (kind === 'cosmos' || kind === 'pink' || kind === 'flowers') {
      // Interrupt broad fields of colour with shorter herbs and mixed blooms.
      const pocket = Math.cos(pos.z * 2.14 + pos.x * 1.32)
      if (pocket > 0.74) {
        kind = variation < 0.18 ? 'ferns' : 'grass'
        height *= 0.68
      } else if (variation > 0.82) kind = 'coral'
      else if (variation < -0.69) kind = pocket < 0 ? 'flowers' : 'cosmos'
      else if (pocket < -0.66) kind = variation < 0 ? 'pink' : 'cosmos'
      // Flower heads break into smaller groups where the meadow thins.
      const density = Math.sin(pos.x * 3.78 + pos.z * 2.12)
      if (density < -0.53 && kind !== 'grass') kind = density < -0.85 ? 'coral' : 'ferns'
      height *= 0.86 + 0.29 * Math.sin(pos.x * 7.1 - pos.z * 5.4) + 0.13 * density
    }
    // Mix narrow and spreading fronds with tussocks on the same bank.
    const frond = Math.cos(pos.x * 6.3 + pos.z * 4.4)
    if (kind === 'ferns' && frond < -0.44) {
      kind = 'grass'
      height *= 0.84 + 0.25 * variation
    }
    const spread = kind === 'ferns' ? 0.67 + 0.81 * frond ** 2 : 1
    const scale = (spread * art[kind].width) / art[kind].height
    const flip = random() > 0.5 ? 1 : -1
    const size = height * (0.72 + random() * 0.55)
    let sink = kind === 'grass' ? 0.39 : 0.095
    if (kind === 'tree' && pos.station !== undefined) sink = 0.16
    if (pos.station !== undefined)
      occlusion.shade(pos.station, pos.offset, size * (kind === 'tree' ? 0.17 : 0.69))
    kinds[kind].push([
      pos.x,
      pos.y - sink * size,
      pos.z,
      size,
      (kind === 'grass' ? 1.78 : 1) * scale * flip * (1 + 0.19 * Math.sin(pos.x * 32)),
      (kind === 'grass' ? 0.49 : 0.76) + random() * 0.36,
    ])
    // Ground cover at the base of the taller blooms, rooted on the same
    // triangles even where the ground drops steeply towards the water.
    if (size > 0.64 && ['pink', 'coral', 'flowers'].includes(kind)) {
      for (const side of [-1, 1]) {
        const root = surface(pos.station, pos.offset + side * size * 0.23)
        const rise = 0.23 + 0.38 * understory()
        kinds.ferns.push([
          root.x,
          root.y - 0.12 * rise,
          root.z,
          rise,
          side * (1.1 + understory()),
          0.72 + 0.21 * understory(),
        ])
      }
    }
    if (kind === 'tree' || kind === 'palm')
      shadows.push([pos, size * (kind === 'tree' ? 0.49 : 0.23)])
  }
  for (let s = 0; s < length; s += 0.37) {
    const frame = at(s)
    for (const sign of [-1, 1]) {
      const field = Math.sin(0.06 * s + sign * 2) + 0.33 * Math.sin(0.21 * s)
      const shade = Math.sin(s * 0.036) * sign
      const point = (x) => Object.assign(surface(s, sign * x), { station: s, offset: sign * x })
      const bank = point(6).y - frame.center.y
      const low = bank < -0.64
      const border = 1.96 + 0.32 * Math.cos(0.42 * s + sign) + 0.35 * Math.sin(0.16 * s)
      if (random() < 0.48) plant('grass', point(border + random()), 0.13 + random() * 0.29)
      if (random() < 0.36) plant('grass', point(2.44 + random() * 2.6), 0.39)
      if (random() < 0.33) plant('grass', point(2.25 + random() * 5), 0.67)
      if (field > -0.69 && (!low || field > 0.86)) {
        const color = shade < -0.56 ? 'pink' : 'cosmos'
        const height = (low ? 0.32 : 0.68) + field * 0.23 + 0.17 * Math.sin(s * 0.64)
        if (random() < 0.79) plant(color, point(border + 0.28 + random() * 1.47), height)
        if (random() < 0.75)
          plant(
            color === 'cosmos' || Math.cos(s * 1.4) > 0 ? 'flowers' : color,
            point(3.6 + random() * 2.7),
            height * 1.18,
          )
        if (random() < 0.58) plant(color, point(5.9 + random() * 4.1), height * 1.27)
      }
      if (random() < 0.022 && field < 0.4)
        plant(shade > 0.14 ? 'tree' : 'palm', point(6.8 + random() * 7.4), 7.6 + random() * 4)
      if (random() < 0.031 && shade < 0.4)
        plant('tree', point(13 + random() * 5.3), 6.5 + random() * 4)
    }
  }
  // Patchy pockets of mangrove foliage follow the drop down to the bay.
  const bankRandom = randomSequence(291)
  for (let s = 0; s < length; s += 0.48) {
    for (const sign of [-1, 1]) {
      const x = sign * (4.9 + bankRandom() * 7.2)
      const root = surface(s, x)
      const drop = at(s).center.y - root.y
      if (drop < 0.65 || root.y < 0.26 || Math.sin(s * 0.68) + bankRandom() < 0.07) continue
      const kind = bankRandom() < 0.48 ? 'ferns' : 'coral'
      plant(kind, Object.assign(root, { station: s, offset: x }), 1 + 1.8 * bankRandom())
    }
  }
  for (let i = 0; i < 690; i++) {
    const a = i * 2.4,
      r = 218 + random() * 53
    plant(
      'tree',
      new T.Vector3(80 + Math.sin(a) * r, 0.28, Math.cos(a) * r - 25),
      6 + random() * 12,
    )
  }
  // Frame the museum with rain trees on the western point of the promenade.
  for (const [x, z, height] of [
    [46, -81, 7.7],
    [45, -78, 4.8],
    [48, -73, 6.1],
    [47, -76, 3.5],
    [65, -61, 4.2],
    [69, -62, 4.9],
  ]) {
    plant('tree', new T.Vector3(x, 0.86, z), height)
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
    foliage(scene, art[kind], plants, time, tree ? 360 : kind === 'grass' ? 34 : 74, 0.5, patches)
  }
  verge(scene, patches, time, random, surface)
  const shadow = landscape(
    scene,
    art,
    shadows.filter(([p]) => p.y > 1 && p.y < 20),
    projection,
    rows,
    occlusion.map,
    time,
  )
  return (camera, position, right) => {
    shadow.set(position.x, position.z, right.x, right.z)
    for (const { group, sphere, limit } of patches) {
      group.visible = sphere.distanceToPoint(camera.position) <= limit
    }
  }
}

// Bend the individual blades from their roots. Each instance is a tuft, with
// the same gust travelling across neighbouring patches in world space.
function verge(scene, patches, time, random, surface) {
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { time },
    vertexShader: `
      uniform float time;
      attribute vec4 root;
      varying vec3 tint;
      void main(){
        float d=distance(cameraPosition,root.xyz);
        float scale=root.w*(1.-smoothstep(14.,25.,d));
        vec3 blade=position;
        float tip=position.y;
        float sway=sin(root.x*.8+root.z*1.3+time*2.)*.23;
        blade.x+=tip*tip*(.27+sway);
        vec3 p=root.xyz + blade*vec3(.38,scale,.38);
        float light=.5+.35*sin(p.z*.65+p.x*.82)+.15*cos(p.x*3.1);
        tint=mix(vec3(.078,.14,.022),vec3(.91,.79,.23),clamp(tip*light,0.,1.));
        tint*=.73+.4*root.w;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 tint;
      void main(){gl_FragColor=vec4(tint,1.);}`,
  })
  const blades = []
  for (let n = 0; n < 16; n++) {
    const x = random() - 0.5,
      z = random() - 0.5,
      rise = 0.36 + random() * 0.7
    const dx = 0.02 * Math.sin(n),
      dz = 0.02 * Math.cos(n)
    blades.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x * 1.34, rise, z * 1.34)
  }
  const vertices = new T.Float32BufferAttribute(blades, 3)
  const count = Math.ceil(length / 12)
  for (let i = 0; i < count; i++) {
    const geometry = new T.InstancedBufferGeometry()
    geometry.setAttribute('position', vertices)
    const roots = []
    const bounds = new T.Box3()
    for (let j = 0; j < 50; j++) {
      const station = (length * (i + j / 50)) / count
      for (const side of [-1, 1]) {
        for (let k = 0; k < 25; k++) {
          const dist = 1.88 + random() * 0.24 + k * 0.24 + Math.max(k - 17, 0) * 0.53
          const pos = surface(station, dist * side)
          if (pos.y < 0.1) continue
          const size = (0.18 + random() * 0.29) * T.MathUtils.smoothstep(dist, 1.9, 2.75)
          roots.push(pos.x, pos.y - 0.036, pos.z, size)
          bounds.expandByPoint(pos)
        }
      }
    }
    geometry.setAttribute('root', new T.InstancedBufferAttribute(new Float32Array(roots), 4))
    geometry.instanceCount = roots.length / 4
    const sphere = bounds.getBoundingSphere(new T.Sphere())
    sphere.radius += 1
    geometry.boundingSphere = sphere
    const group = new T.Mesh(geometry, material)
    scene.add(group)
    patches.push({ group, sphere, limit: 25 })
  }
}
