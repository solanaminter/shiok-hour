import * as T from './vendor/three.module.min.js'
import { at, randomSequence, length } from './course.js'

// Butterflies cluster in pockets beside the path. As the wheels approach,
// they lift off the flower heads and scatter in different directions.
export function breeze(scene, time, rider) {
  const wings = new T.InstancedBufferGeometry()
  const vertices = []
  for (const side of [-1, 1]) {
    const outline = [
      [0, -0.18],
      [0.49, -0.55],
      [0.9, -0.62],
      [1, -0.41],
      [0.85, -0.02],
      [0.61, 0.07],
      [0.72, 0.34],
      [0.48, 0.56],
      [0.21, 0.48],
      [0, 0.19],
    ]
    for (let i = 1; i < outline.length; i++) {
      const [x, z] = outline[i - 1]
      const [u, v] = outline[i]
      vertices.push(0, 0, 0, x * side, 0, z, u * side, 0, v)
    }
  }
  const random = randomSequence(533)
  const seeds = []
  for (let d = 4; d < length; d += 12 + random() * 19) {
    const direction = random() < 0.5 ? -1 : 1
    for (let j = 0; j < 11; j++) {
      const road = at(d + random() * 6)
      const p = road.center.addScaledVector(road.right, direction * (1.5 + 2.15 * random()))
      seeds.push(p.x, p.y + 0.53 + random(), p.z, random())
    }
  }
  wings.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  wings.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(seeds), 4))
  wings.instanceCount = seeds.length / 4
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { time, cyclist: { value: rider.position } },
    vertexShader: `
      attribute vec4 seed;
      uniform float time;
      uniform vec3 cyclist;
      varying vec2 wing;
      varying float species,shine;
      void main(){
        float phase=seed.w*62.+time*(1.1+seed.w);
        vec3 center=seed.xyz+vec3(.47*sin(phase),.32*cos(phase*1.6),.61*sin(phase*.7));
        float rush=1.-smoothstep(1.,8.,distance(seed.xyz,cyclist));
        center+=vec3(sin(phase*.53),1.+seed.w,cos(phase*.7))*rush*1.48;
        float d=distance(cameraPosition,center);
        float size=(.06+.048*seed.w)*smoothstep(.45,1.5,d)*(1.-smoothstep(12.,26.,d));
        float beat=.35+sin(time*24.+seed.w*51.)*.89;
        vec3 p=position;
        p.y=abs(p.x)*sin(beat);
        p.x*=cos(beat);
        p.xz=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*p.xz;
        species=seed.w;
        shine=.77+.53*sin(beat);
        wing=position.xz;
        gl_Position=projectionMatrix*viewMatrix*vec4(center+size*p,1.);
      }`,
    fragmentShader: `
      varying vec2 wing;
      varying float species,shine;
      void main(){
        vec2 p=vec2(abs(wing.x),wing.y);
        vec3 color=species<.4?vec3(.02,.68,1.3):vec3(1.36,.52,.08);
        if(species>.73) color=vec3(1.4,1.28,.82);
        float pattern=sin(atan(p.y,p.x)*18.);
        if(p.x<.07||p.x>.73-.14*p.y||pattern>.95)color=vec3(.024,.018,.031);
        if(distance(p,vec2(.82,-.38))<.076)color=vec3(1.);
        gl_FragColor=vec4(shine*color,1.);
      }`,
  })
  const swarm = new T.Mesh(wings, material)
  swarm.frustumCulled = false
  scene.add(swarm)
}

// Wind carries fallen petals off the verge. A passing wheel kicks them up,
// then gravity and drag carry them back down behind the rider.
export function petals(scene, time, rider) {
  const petals = new T.InstancedBufferGeometry()
  const verts = []
  for (let i = 0; i < 10; i++) {
    for (const a of [i, i + 1]) {
      const angle = a * Math.PI * 0.2
      const tip = Math.sin(angle)
      verts.push(Math.cos(angle) * (0.57 + tip * 0.16), 0.22 + 0.28 * tip * tip, tip)
    }
    verts.push(0, 0, 0)
  }
  const random = randomSequence(492)
  const seeds = []
  for (let s = 0; s < length; s += 0.23) {
    const frame = at(s)
    const p = frame.center.addScaledVector(frame.right, random() * 5 - 2.5)
    seeds.push(p.x, p.y, p.z, random())
  }
  petals.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  petals.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(seeds), 4))
  petals.instanceCount = seeds.length / 4
  const mat = new T.ShaderMaterial({
    uniforms: { time, cyclist: { value: rider.position } },
    side: T.DoubleSide,
    vertexShader: `
      attribute vec4 seed;
      uniform float time;
      uniform vec3 cyclist;
      varying vec3 color;
      mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
      void main(){
        float d=distance(seed.xyz,cameraPosition);
        if(d>23.){gl_Position=vec4(2.,2.,2.,1.);return;}
        float phase=seed.w*137.;
        float gust=time*(1.+seed.w)+phase;
        float lift=1.-smoothstep(.0,4.,distance(cyclist,seed.xyz));
        float height=.05+pow(.5+.5*sin(gust*.65),4.)*(.5+1.7*seed.w)+lift*lift*1.2;
        vec3 p=position;
        p.yz=spin(gust*1.62)*p.yz;
        p.xy=spin(phase+gust)*p.xy;
        p.xz=spin(gust+height)*p.xz;
        p*=(.023+.033*seed.w)*(1.-smoothstep(12.,23.,d))*smoothstep(.5,1.2,d);
        color=seed.w>.7?vec3(1.36,.27,.22):vec3(1.9,.98,.27);
        if(seed.w<.34)color=vec3(1.42,1.38,1.07);
        color*=.8+.28*position.z+.13*cos(phase);
        vec3 center=seed.xyz+vec3((lift+.3)*sin(gust),height,.48*cos(gust));
        gl_Position=projectionMatrix*viewMatrix*vec4(center+p,1.);
      }`,
    fragmentShader: `
      varying vec3 color;
      void main(){gl_FragColor=vec4(color,1.);}`,
  })
  const drifting = new T.Mesh(petals, mat)
  drifting.frustumCulled = false
  scene.add(drifting)
}
