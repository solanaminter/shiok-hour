import * as T from './vendor/three.module.min.js'

// Blender export. Each vertex stores XYZ in ten-thousandths of a half
// wingspan, followed by the material slot (skin, eye/fin, or gill).
function geometry(data) {
  const count = new DataView(data).getUint32(0, true)
  const points = new Int16Array(data, 4, count)
  const positions = [],
    slots = []
  for (let i = 0; i < count; i += 4) {
    positions.push(points[i] / 10000, points[i + 1] / 10000, points[i + 2] / 10000)
    slots.push(points[i + 3])
  }
  const body = new T.BufferGeometry()
  body.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  body.setAttribute('slot', new T.Float32BufferAttribute(slots, 1))
  body.setIndex(new T.BufferAttribute(new Uint16Array(data, 4 + count * 2), 1))
  body.computeVertexNormals()
  return body
}

export function shoal(scene, data, time) {
  const body = geometry(data)
  const rays = []
  for (const [size, delay] of [
    [12, 0],
    [5.4, 4],
    [3.65, 6.8],
  ]) {
    const skin = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { time, delay: { value: delay } },
      vertexShader: `
        uniform float time,delay;
        attribute float slot;
        varying vec3 local,n;
        varying float kind,d;
        void main(){
          local=position;
          kind=slot;
          vec3 p=position;
          float a=abs(p.x);
          float phase=time*1.19+delay-2.05*a-1.2*p.z;
          float bend=.62*sin(phase);
          float tail=smoothstep(.36,1.6,p.z);
          p.y+=bend*a*a+tail*.1*sin(time*1.7-5.*p.z);
          p.x+=tail*.14*cos(time*1.8-4.*p.z);
          p.x*=1.-.39*bend*bend*a;
          float slope=sign(p.x)*a*(2.*bend-1.27*a*cos(phase));
          n=normalize(mat3(modelMatrix)*vec3(normal.x-slope*normal.y,normal.y,normal.z));
          vec4 world=modelMatrix*vec4(p,1.);
          d=length(cameraPosition-world.xyz);
          gl_Position=projectionMatrix*viewMatrix*world;
        }`,
      fragmentShader: `
        varying vec3 local,n;
        varying float kind,d;
        float speckle(vec2 p){
          vec2 grid=floor(p);
          vec2 seed=fract(sin(vec2(dot(grid,vec2(4.7,13.3)),dot(grid,vec2(73.,8.9))))*5342.);
          return 1.-smoothstep(.08,.16,length(fract(p)-.24-.52*seed));
        }
        void main(){
          vec3 N=normalize(n);
          float belly=1.-smoothstep(-.055,.018,local.y+.055*local.x*local.x);
          vec3 skin=mix(vec3(.008,.068,.16),vec3(.64,.73,.74),belly);
          skin+=vec3(.59,.73,.71)*speckle(local.xz*26.)*(1.-belly);
          if(kind>.5)skin=kind>1.5?vec3(.24,.36,.45):vec3(.009,.013,.016);
          float light=dot(N,normalize(vec3(-.56,.34,-.88)));
          vec3 col=skin*(vec3(.32,.44,.59)+vec3(1.,.69,.36)*max(0.,light));
          col+=vec3(1.,.51,.21)*pow(1.-abs(N.y),4.)*.19;
          gl_FragColor=vec4(mix(col,vec3(.66,.79,.9),1.-exp(-.000022*d*d)),1.);
        }`,
    })
    const mesh = new T.Mesh(body, skin)
    mesh.layers.enable(2)
    mesh.scale.setScalar(size)
    scene.add(mesh)
    rays.push({ mesh, delay })
  }
  return (t) => {
    for (const { mesh, delay } of rays) {
      const angle = (t - delay) * 0.075 - 0.91
      const x = 34 + 108 * Math.sin(angle)
      const z = -56 + 91 * Math.cos(angle) - delay * 2
      mesh.position.set(x, 19 + Math.sin(t * 0.49 + delay) * 2 - delay * 0.9, z)
      mesh.rotation.order = 'YXZ'
      mesh.rotation.set(
        0.08 * Math.cos(t * 0.49),
        Math.atan2(-108 * Math.cos(angle), 91 * Math.sin(angle)),
        0.38 + 0.28 * Math.sin(t * 0.35 + delay),
      )
    }
  }
}
