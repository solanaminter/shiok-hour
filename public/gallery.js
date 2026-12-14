import * as T from './coast/vendor/three.module.min.js'
import { art, load } from './canvas.js'

// Each cover has a separate relative depth map, so e.g. the wildflowers
// move past the rider while distant buildings stay anchored.
export function gallery(container) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let renderer
  try {
    renderer = new T.WebGLRenderer({ powerPreference: 'high-performance' })
  } catch {
    return
  }
  const gl = renderer.getContext()
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const software =
    info && /swiftshader|llvmpipe|softpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  if (software || reduced.matches) {
    renderer.dispose()
    return { software }
  }
  const surface = renderer.domElement
  surface.setAttribute('aria-hidden', 'true')
  surface.addEventListener('webglcontextlost', pause)
  surface.addEventListener('webglcontextrestored', () => {
    if (cover) show(cover)
  })
  container.append(surface)
  const image = new T.Texture()
  const depth = new T.Texture()
  const crop = new T.Vector4()
  const aim = new T.Vector2()
  const motion = new T.Vector2()
  const material = new T.ShaderMaterial({
    uniforms: {
      image: { value: image },
      depth: { value: depth },
      crop: { value: crop },
      motion: { value: motion },
    },
    vertexShader: `
      varying vec2 st;
      void main(){st=uv; gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader: `
      varying vec2 st;
      uniform vec4 crop;
      uniform vec2 motion;
      uniform sampler2D image,depth;
      void main(){
        vec2 q=(st-.5)*.956+.5;
        vec2 origin=crop.xy+q*crop.zw;
        vec2 ray=motion*crop.zw;
        float d=texture2D(depth,origin).r;
        vec2 uv=origin+ray*(d-.12);
        float surface=texture2D(depth,uv).r;
        uv=origin+ray*(mix(d,surface,.62)-.12);
        gl_FragColor=texture2D(image,uv);
      }
    `,
  })
  const screen = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  const camera = new T.Camera()
  screen.frustumCulled = false
  let cover,
    focus,
    request,
    version = 0
  function draw(now) {
    const { clientWidth: w, clientHeight: h } = container
    const ratio = Math.min(devicePixelRatio, 2048 / Math.max(w, h))
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio)
    if (surface.width !== width || surface.height !== height) renderer.setSize(width, height, false)
    const aspect = w / h / (image.image.width / image.image.height)
    const u = Math.min(aspect, 1),
      v = Math.min(1 / aspect, 1)
    crop.set((1 - u) * focus, (1 - v) * 0.5, u, v)
    motion.x += 0.055 * (aim.x + 0.011 * Math.sin(now * 0.00052) - motion.x)
    motion.y += 0.055 * (aim.y + 0.008 * Math.cos(now * 0.0007) - motion.y)
    // A context reset during shader compilation can invalidate the program
    // before Three.js reads its log. Leave the painted CSS cover visible.
    try {
      renderer.render(screen, camera)
    } catch (error) {
      if (!gl.isContextLost()) throw error
    }
    if (gl.isContextLost()) return pause()
    surface.style.opacity = '1'
    request = requestAnimationFrame(draw)
  }
  window.addEventListener('pointermove', (event) => {
    aim.set((event.clientX / innerWidth - 0.5) * 0.021, (0.5 - event.clientY / innerHeight) * 0.018)
  })
  function pause() {
    version++
    cancelAnimationFrame(request)
    surface.style.opacity = '0'
  }
  async function show(scene) {
    pause()
    cover = scene
    const current = version
    const name = scene.art[0]
    try {
      await load([name, name + 'Depth'])
    } catch {
      return
    }
    if (current !== version || gl.isContextLost()) return
    image.image = art[name]
    depth.image = art[name + 'Depth']
    image.needsUpdate = depth.needsUpdate = true
    focus = (scene.focus || 50) / 100
    draw(performance.now())
  }
  return {
    show,
    stop() {
      cover = undefined
      pause()
    },
  }
}
