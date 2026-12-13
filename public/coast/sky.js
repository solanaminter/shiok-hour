import * as T from './vendor/three.module.min.js'
import { texture } from './course.js'

const skyColor = `
uniform sampler2D clouds;
uniform float time;
vec3 skyColor(vec3 ray){
  float u=atan(ray.x,-ray.z)/6.2831853+.23+.00057*time;
  float v=clamp(.19+1.06*asin(clamp(ray.y,-1.,1.)),0.,1.);
  // The panorama wraps twice. Explicit derivatives avoid the mip seam at atan's cut.
  vec2 uv=vec2(u*2.,v);
  vec3 sky=textureGrad(clouds,uv,clamp(dFdx(uv),-.01,.01),clamp(dFdy(uv),-.01,.01)).rgb;
  sky=mix(vec3(.81,.919,.935),sky,smoothstep(-.04,.13,ray.y));
  sky=mix(sky,vec3(.065,.34,.645),smoothstep(.54,.81,ray.y));
  float sun=max(0.,dot(ray,normalize(vec3(-.56,.41,-.88))));
  return sky+vec3(1.,.86,.54)*(.28*pow(sun,9.)+.74*pow(sun,225.)+pow(sun,3800.));
}`

export function atmosphere(scene, art, time) {
  const clouds = texture(art.heavens)
  clouds.wrapS = T.MirroredRepeatWrapping
  const uniforms = { time, clouds: { value: clouds } }
  const sky = new T.Mesh(
    new T.SphereGeometry(730, 44, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `
      varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+dir,1.);
      }`,
      fragmentShader: `
      varying vec3 dir;
      ${skyColor}
      void main(){gl_FragColor=vec4(skyColor(normalize(dir)),1.);}`,
    }),
  )
  sky.renderOrder = 10
  sky.frustumCulled = false
  scene.add(sky)
  const ocean = new T.Mesh(
    new T.PlaneGeometry(1160, 1160).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: { ...uniforms, ripples: { value: texture(art.meadow, true) } },
      vertexShader: `
      varying vec3 p;
      void main(){
        p=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      varying vec3 p;
      uniform sampler2D ripples;
      ${skyColor}
      void main(){
        vec2 uv=p.xz*vec2(.047,.19);
        float a=texture2D(ripples,uv+time*.019).g;
        float b=texture2D(ripples,uv*1.71-time*.022).r;
        vec3 n=normalize(vec3((b-.47)*.36,1.,(a-.63)*.55));
        vec3 ray=normalize(p-cameraPosition);
        vec3 reflected=reflect(ray,n);
        float glints=pow(max(0.,dot(reflected,normalize(vec3(-.5,.27,-.87)))),120.);
        float fresnel=pow(1.-max(.0,-dot(ray,n)),4.);
        vec3 sea=mix(vec3(.02,.59,.67),vec3(.25,.88,.8),a*b);
        vec3 col=mix(sea,skyColor(reflected),.17+.52*fresnel);
        col+=glints*vec3(1.,.88,.61)+.66*smoothstep(.65,.83,a*b);
        col=mix(col,vec3(.81,.919,.935),smoothstep(70.,310.,length(cameraPosition-p)));
        gl_FragColor=vec4(col,1.);
      }`,
    }),
  )
  scene.add(ocean)
  scene.fog = new T.FogExp2('#b8d9e6', 0.00445)
  scene.add(new T.HemisphereLight(0xfff6ed, 0xa6b9c6, 1.94))
  const sun = new T.DirectionalLight(0xffedcd, 2.06)
  sun.position.set(-6, 9, -5)
  scene.add(sun)
  flock(scene, time)
}

function flock(scene, time) {
  const geometry = new T.InstancedBufferGeometry()
  const vertices = []
  for (const s of [-1, 1]) {
    vertices.push(
      0,
      0,
      0,
      0.39 * s,
      0.15,
      -0.08,
      0.42 * s,
      0.13,
      0.15,
      0,
      0,
      0,
      0.42 * s,
      0.13,
      0.15,
      0,
      0,
      0.31,
    )
    vertices.push(0.39 * s, 0.15, -0.08, 0.92 * s, 0.12, 0.23, 0.42 * s, 0.13, 0.15)
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.instanceCount = 56
  const material = new T.ShaderMaterial({
    uniforms: { time },
    side: T.DoubleSide,
    vertexShader: `
      uniform float time;
      varying float fog;
      void main(){
        float id=float(gl_InstanceID);
        float group=floor(id/8.);
        float bird=mod(id,8.);
        float turn=group*2.4+.078*time+bird*.052;
        vec3 center=vec3(71.,13.+mod(group*11.,17.)+sin(turn*4.+bird),-30.);
        center.xz+=vec2(cos(turn),sin(turn))*(63.+mod(group*32.,62.)+abs(bird-3.)*3.);
        vec3 p=position;
        p.y+=abs(p.x)*.37*sin(time*5.+id*4.)*max(.13,sin(time*.8+id));
        p.xz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p.xz;
        fog=smoothstep(40.,185.,length(center-cameraPosition));
        gl_Position=projectionMatrix*viewMatrix*vec4(center+p,1.);
      }`,
    fragmentShader: `
      varying float fog;
      void main(){gl_FragColor=vec4(mix(vec3(.13,.2,.24),vec3(.74,.82,.87),fog),1.);}`,
  })
  const birds = new T.Mesh(geometry, material)
  birds.frustumCulled = false
  scene.add(birds)
}
