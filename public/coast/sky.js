import * as T from './vendor/three.module.min.js'
import { texture } from './course.js'

const skyColor = `
uniform sampler2D clouds;
uniform float time;
vec3 skyColor(vec3 ray){
  float u=atan(ray.x,-ray.z)/6.2831853+.378+.00057*time;
  float v=clamp(.135+1.19*asin(clamp(ray.y,-1.,1.)),0.,1.);
  // Cross-fade a second strip over the panorama join. Vary the cloud
  // altitude around the horizon so the formations do not mirror each other.
  v+=.04*sin(6.2831853*u)*smoothstep(.12,.35,v);
  vec2 uv=vec2(u*2.,v);
  vec3 sky=textureGrad(clouds,uv,clamp(dFdx(uv),-.01,.01),clamp(dFdy(uv),-.01,.01)).rgb;
  float join=abs(fract(uv.x+.5)-.5);
  vec2 stripUV=vec2(.46+.16*ray.x+.12*ray.z,v*.9+.08);
  sky=mix(texture2D(clouds,stripUV).rgb,sky,smoothstep(.02,.17,join));
  sky=mix(vec3(1.,.862,.72),sky,smoothstep(-.04,.11,ray.y));
  sky=mix(sky,vec3(.006,.21,.50),smoothstep(.61,.80,ray.y));
  float sun=max(0.,dot(ray,normalize(vec3(-.56,.34,-.88))));
  return pow(sky,vec3(2.2))+vec3(1.,.63,.28)*(.18*pow(sun,10.)+1.75*pow(sun,245.)+7.*pow(sun,5400.));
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
  sky.layers.enable(2)
  sky.frustumCulled = false
  scene.add(sky)
  const mirror = new T.WebGLRenderTarget(1, 1)
  const ocean = new T.Mesh(
    new T.PlaneGeometry(1160, 1160).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: {
        ...uniforms,
        ripples: { value: texture(art.tide, true) },
        reflection: { value: mirror.texture },
      },
      vertexShader: `
      varying vec3 p;
      varying vec4 clip;
      void main(){
        p=position;
        clip=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_Position=clip;
      }`,
      fragmentShader: `
      varying vec3 p;
      varying vec4 clip;
      uniform sampler2D ripples, reflection;
      ${skyColor}
      void main(){
        // Two independently advected samples of a baked Blender ocean spectrum.
        vec2 uv=p.xz/35.;
        vec3 swell=texture2D(ripples,uv+time*vec2(.035,.012)).rgb-.5;
        vec3 chop=texture2D(ripples,uv.yx*3.7-time*vec2(.041,.032)).rgb-.5;
        vec2 slope=swell.xy*.76+chop.yx*.37;
        vec3 n=normalize(vec3(slope.x,1.,slope.y));
        vec3 ray=normalize(p-cameraPosition);
        vec3 reflected=reflect(ray,n);
        float glints=pow(max(0.,dot(reflected,normalize(vec3(-.56,.34,-.88)))),460.);
        float fresnel=pow(1.-max(.0,-dot(ray,n)),4.);
        vec3 sea=mix(vec3(.001,.142,.268),vec3(.027,.56,.60),.48+swell.b+chop.b*.46);
        vec2 screen=clip.xy/clip.w*vec2(-.5,.5)+.5;
        vec3 image=texture2D(reflection,screen+slope*vec2(.071,.108)).rgb;
        vec3 col=mix(sea,image,.12+.61*fresnel);
        col+=glints*vec3(4.,2.63,1.2);
        col=mix(col,vec3(.68,.84,.86),smoothstep(75.,340.,length(cameraPosition-p)));
        gl_FragColor=vec4(col,1.);
      }`,
    }),
  )
  scene.add(ocean)
  scene.fog = new T.FogExp2('#d4e6ed', 0.0037)
  const ambient = new T.HemisphereLight(0xd8e7ff, 0xd5b497, 1.85)
  ambient.layers.enable(2)
  scene.add(ambient)
  const sun = new T.DirectionalLight(0xffe4b8, 3.28)
  sun.position.set(-0.56, 0.34, -0.88).normalize()
  sun.layers.enable(2)
  scene.add(sun)
  flock(scene, time)
  return { mirror, sun: sun.position }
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
        float turn=group*2.4+.078*time+bird*.052+.32;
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
  birds.layers.enable(2)
  scene.add(birds)
}
