import { art, clamp, fit, mix, oval, sprite, tau } from './canvas.js'

const { sin, cos, exp, PI } = Math
const fract = (x) => x - Math.floor(x)
const seed = (i) => fract(sin(i * 41.279 + 1) * 43971.7)
const ease = (n) => clamp(n) ** 2 * (3 - 2 * clamp(n))

// All plates use top-left coordinates. The water pass takes a second, transparent
// reflection plate. On glass the same texture slot carries the finger's wipe mask.
const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.);
  uv = vec2(p.x, 1. - p.y);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`

const film = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 frag;
uniform sampler2D plate, layer, grain;
uniform vec2 size;
uniform vec4 rect;
uniform float time;
vec2 project(vec2 p) {
  return (p * size - rect.xy) / rect.zw;
}
vec3 noise(vec2 p) {
  return textureLod(grain, p / 256., 0.).rgb - .5;
}
void expose(vec3 rgb) {
  vec2 d = uv - .5;
  float dust = noise(gl_FragCoord.xy + fract(time) * 256.).x;
  frag = vec4(rgb * (1.04 - .48 * dot(d,d)) + dust * .025, 1.);
}`

const water =
  film +
  `
uniform float night,focus;
uniform vec4 impact; // screen position, age (seconds), strength
void main() {
  vec2 p = project(uv);
  // Keep jetty piles and kelong pilings stationary.
  float edge = mix(.505 + .138 * pow(max(0., 1. - p.x * 2.25), 1.4), .56, night);
  float depth = smoothstep(edge, 1., p.y);
  vec2 pos = (p - vec2(.5,edge)) * vec2(1.79,1.);
  vec2 offset = vec2(0.);
  vec3 light = vec3(0.);
  float shade = 1.;
  if (pos.y > 0.) {
    // Project ripples onto the surface. Two swells cross in opposite
    // directions, carrying smaller ripples and breaking up the reflections.
    vec2 plane = vec2(pos.x, -1.45) / (pos.y + .16);
    vec2 a = noise(plane * vec2(3.,5.) + time * vec2(.9,-1.2)).xy;
    vec2 b = noise(plane * vec2(6.,11.) + time * vec2(-1.3,-2.) + a * .7).yz;
    vec2 fine = noise(plane * vec2(16.,26.) + time * vec2(1.4,-3.) + a + b).xy;
    vec2 slope = a + .62*b + .24*fine;
    float fade = smoothstep(0.,.12,pos.y);
    offset = slope * vec2(.012,.022) * (.18 + depth) * fade;
    shade += (slope.x * .12 + fine.y * .14) * fade;
    float glint = smoothstep(.34,.61,slope.y + fine.x*.43);
    float path = exp(-abs(pos.x) * 10.);
    light = mix(vec3(1.,.84,.54),vec3(.72,.81,1.),night)
          * glint * (.17 + .94*path) * fade;
    if (impact.w > 0.) {
      vec2 delta = (uv * size - impact.xy) / min(size.x,size.y);
      delta.y *= 4.;
      // The front bends around existing swells and breaks up in the troughs.
      float distanceOut = impact.z * .23;
      float chop = smoothstep(0.,.19,distanceOut);
      vec2 crosswave = noise(delta * vec2(16.,10.) + time * vec2(1.2,-2.1)).xy;
      delta += (a * .045 + b * .018 + crosswave * .036) * (.25 + chop);
      float radius = length(delta);
      float phase = radius - distanceOut;
      float crest = smoothstep(-.34,.28,slope.y + .45*fine.x + .6*crosswave.x);
      float swell = exp(-abs(phase)*18.) * impact.w * (.27 + .85*crest);
      float wave = sin(phase * 143. + fine.x*1.9) * swell;
      offset += delta / max(.001,radius) * wave * .015;
      light += mix(vec3(1.,.92,.73), vec3(.64,.87,1.),night) * max(wave,0.) * .51;
    }
  }
  float defocus = focus*(1. + smoothstep(.0,.42,abs(p.y-.71)));
  vec3 rgb = textureLod(plate, p + offset, defocus).rgb * shade;
  vec2 reflection = uv + (offset * 1.35 + noise(vec2(p.x*100.,p.y*350.-time*5.)).xy
                    * vec2(.006,.022)) * rect.zw / size;
  vec4 object = texture(layer,reflection);
  rgb = rgb * (1. - object.a) + object.rgb + light;
  expose(rgb);
}`

const glass =
  film +
  `
uniform sampler2D bus;
uniform vec4 traffic;
vec3 street(vec2 st, float blur) {
  vec3 scene = textureLod(plate,project(st),blur).rgb;
  vec2 q = (st*size - traffic.xy) / traffic.zw;
  if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) {
    vec4 vehicle = textureLod(bus,q,blur + .65);
    scene = mix(scene, vehicle.rgb, vehicle.a);
  }
  return scene;
}

// A spherical cap with a slightly non-circular contact line. xy are projected
// surface normals, z the meniscus and w the area cleared by running drops.
vec4 beads(vec2 point, float speed) {
  vec2 cell = floor(point);
  float f = textureLod(grain,(vec2(cell.x,0.)+.5)/256.,0.).r;
  float clock = time * speed * (.13 + f*f);
  point.y += f*9. - clock + .24*sin(4.*clock + f*25.);
  vec3 rnd = textureLod(grain, (floor(point)+.5)/256.,0.).rgb;
  vec2 q = fract(point) - .5;
  q.x += (rnd.x - .5)*.49 + .047*sin(point.y * 9. + rnd.z*53.);
  q.y += (rnd.y - .5)*.32;
  float r = .032 + .175 * rnd.z*rnd.z;
  q.y *= .97 - .19*speed;
  q /= r;
  float wet = 1.-smoothstep(.74,1.,length(q));
  float trail = (1.-smoothstep(.02,.58,abs(q.x))) * smoothstep(0.,.19,-r*q.y) * speed;
  return vec4(q * wet, wet, trail);
}
void main() {
  vec2 point = uv * size / min(size.x,size.y);
  vec2 grainUV = point * 100.;
  vec3 rough = noise(grainUV);
  vec3 moisture = noise(point * 32.);
  vec2 contact = uv + (rough.xy * .004 + moisture.xy * .009) * min(size.x,size.y)/size;
  float wipe = smoothstep(.075,.93,texture(layer,contact).a);
  // Sample across the outside edge of the whole drawing. Overlapping
  // strokes pool into one rim, which fades as the glass steams up.
  vec3 stepUV = vec3(max(1.2,min(size.x,size.y)*.0025)/size,0.);
  vec4 neighbors = vec4(texture(layer,contact + stepUV.xz).a,
                        texture(layer,contact - stepUV.xz).a,
                        texture(layer,contact + stepUV.zy).a,
                        texture(layer,contact - stepUV.zy).a);
  vec4 edge = smoothstep(vec4(.11),vec4(.4),neighbors);
  vec2 wet = max(neighbors.xz,neighbors.yw);
  vec2 slope = edge.xz-edge.yw;
  // The lower lip holds more water. Only patches of it catch the light.
  float ridge = min(1.,length(slope)*1.65) * max(wet.x,wet.y);
  float shine = smoothstep(-.11,.24,moisture.z + rough.z*.52 - .33*slope.y);
  vec4 drop = beads(point*vec2(19.,12.),.86);
  vec4 small = beads(point*vec2(39.,31.) + 3.,.036);
  vec4 mist = beads(point*vec2(98.,79.),0.);
  vec4 film = drop + small*.78 + mist*.51;
  vec2 lens = film.xy;
  float clear = clamp(film.z + film.w*.58,0.,1.);
  // Moisture scatters streetlight. A fingertip and rivulets remove different
  // thicknesses of mist, leaving the beads on the outer pane intact.
  float fog = (1.-wipe) * (1.-clear);
  fog *= clamp(.87 + noise(point*6.).r*.32 + rough.x*.26,0.,1.);
  vec2 st = uv + (-lens*.056 + vec2(0.,film.z*.021) + rough.yz*.004*fog + slope*.009) *
                 min(size.x,size.y)/size;
  float blur = .24 + 4.24 * fog;
  vec3 col = street(st,blur);
  vec3 bloom = textureLod(plate,project(st),6.).rgb;
  col = mix(col, bloom*.76 + vec3(.137,.2,.22), fog*.34);
  col += (lens.y*.35 - dot(lens,lens)*.26) * (.52 + bloom);
  float highlight = 1.-smoothstep(.04,.27,length(lens - vec2(-.34,-.49)));
  col += highlight * (.4 + bloom);
  col += ridge * (1.-film.z) * mix(-.48 * col, (.34 + .57 * bloom)*shine, smoothstep(.01,.16,wipe));
  // Streaks behind the glass follow the wind instead of the camera.
  vec2 wind = vec2(point.x + point.y*.14,point.y);
  float rain = noise(wind*vec2(330.,20.) - vec2(0.,time*33.)).r;
  col += max(0.,rain-.27) * (.24 + bloom) * (1.-.74*fog);
  col += vec3(.12,.17,.2) * pow(max(0.,cos(time*.46 - 2.)),190.);
  expose(col);
}`

function canvas2d() {
  return document.createElement('canvas').getContext('2d')
}

function shader(gl, type, source) {
  const part = gl.createShader(type)
  gl.shaderSource(part, source)
  gl.compileShader(part)
  if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part))
  return part
}

function optics(image, bus) {
  const surface = document.createElement('canvas')
  const gl = surface.getContext('webgl2', { alpha: false, antialias: false, depth: false })
  if (!gl) return
  const close = () => gl.getExtension('WEBGL_lose_context')?.loseContext()
  try {
    const program = gl.createProgram()
    gl.attachShader(program, shader(gl, gl.VERTEX_SHADER, vertex))
    gl.attachShader(program, shader(gl, gl.FRAGMENT_SHADER, bus ? glass : water))
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    const location = (name) => gl.getUniformLocation(program, name)
    const [time, size, camera, impact, traffic, night, defocus] = [
      'time',
      'size',
      'rect',
      'impact',
      'traffic',
      'night',
      'focus',
    ].map(location)
    function texture(unit, name, source, repeat = false) {
      gl.activeTexture(gl.TEXTURE0 + unit)
      const tex = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.uniform1i(location(name), unit)
      const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
      const mips = source && !repeat
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
      )
      if (source) {
        upload(source)
        if (mips) gl.generateMipmap(gl.TEXTURE_2D)
      }
    }
    function upload(source) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    }
    const noise = new ImageData(256, 256)
    for (let i = 0; i < noise.data.length; i++) noise.data[i] = Math.random() * 255
    texture(0, 'plate', image)
    texture(1, 'grain', noise, true)
    if (bus) texture(2, 'bus', bus)
    texture(3, 'layer')
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    return {
      close,
      draw({ c, w, h, t }, rect, layer, options, focus) {
        if (gl.isContextLost()) return false
        const scale = Math.min(
          c.canvas.width / w,
          1920 / Math.max(w, h),
          Math.sqrt(1800000 / (w * h)),
        )
        const width = Math.round(w * scale)
        const height = Math.round(h * scale)
        if (surface.width !== width || surface.height !== height) {
          surface.width = width
          surface.height = height
          gl.viewport(0, 0, width, height)
        }
        upload(layer)
        gl.uniform1f(time, t)
        gl.uniform2f(size, w, h)
        gl.uniform4fv(camera, rect)
        if (bus) gl.uniform4fv(traffic, options)
        else {
          gl.uniform4fv(impact, options)
          gl.uniform1f(night, image === art.ubin ? 1 : 0)
          gl.uniform1f(defocus, focus)
        }
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        c.drawImage(surface, 0, 0, w, h)
        return true
      },
    }
  } catch (error) {
    console.warn('Using canvas water effects', error)
    close()
  }
}

// The full frame is composited back into the shared 2D canvas so a postcard
// always sees the same composition, even after WebGL discards the framebuffer.
function scene(image, animate, bus) {
  const gpu = optics(image, bus)
  const layer = canvas2d()
  let canvas
  function draw(view) {
    const { w, h, c } = view
    if (!w || !h) return
    canvas = c.canvas
    const scale = Math.min(1.5, 1050 / Math.max(w, h))
    const width = Math.round(w * scale)
    const height = Math.round(h * scale)
    if (width !== layer.canvas.width || height !== layer.canvas.height) {
      layer.canvas.width = width
      layer.canvas.height = height
      layer.setTransform(width / w, 0, 0, height / h, 0, 0)
    }
    animate(view, layer, (rect, options, focus) =>
      gpu?.draw(view, rect, layer.canvas, options, focus),
    )
  }
  draw.close = () => gpu?.close()
  draw.capture = () => canvas?.toDataURL()
  return draw
}

function seaPlate(
  view,
  image,
  layer,
  render,
  zoom,
  pan,
  impact = [0, 0, 0, 0],
  kick = 0,
  focus = 0,
) {
  const { c, w, h, t } = view
  const rect = fit(view, image, zoom, 0.5 + 0.04 * sin(t * 0.35) + pan * 0.13)
  rect[0] += w * (0.009 * sin(t * 0.71) - pan * 0.036)
  rect[1] += h * (0.008 * sin(t * 1.12) + kick)
  if (!render(rect, impact, focus)) {
    c.drawImage(image, ...rect)
    const [left, top, width, height] = rect
    const row = Math.max(1, h / 400)
    for (let y = h * 0.565; y < h; y += row) {
      const wave = sin((84 * y) / h - t * 3) * 3 + sin((170 * y) / h + t * 4) * 2
      const dy = wave * (y / h - 0.565)
      c.drawImage(
        image,
        0,
        ((y - top + dy) / height) * image.height,
        image.width,
        (row / height) * image.height,
        left + dy,
        y,
        width,
        row + 0.3,
      )
      c.drawImage(
        layer.canvas,
        0,
        (y / h) * layer.canvas.height,
        layer.canvas.width,
        (row / h) * layer.canvas.height,
        wave,
        y,
        w,
        row + 0.4,
      )
    }
  }
}

function glow(c, x, y, r, color, opacity = 1) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha *= opacity
  const gradient = c.createRadialGradient(x, y, 0, x, y, r)
  gradient.addColorStop(0, color)
  gradient.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = gradient
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
  c.restore()
}

// Build the vehicle and its footprint together so the wet pavement follows
// the sloping sill, including at the far end of the bus. Coordinates are
// measured on bus33 scaled to 1100 x 531, with room for the tyres and road.
function busPlate() {
  const ctx = canvas2d()
  ctx.canvas.width = 1180
  ctx.canvas.height = 750
  ctx.translate(40, 10)
  ctx.save()
  ctx.transform(1, -0.091, 0, 1, 0, 548)
  const shadow = ctx.createLinearGradient(0, -135, 0, 155)
  shadow.addColorStop(0, '#060c1200')
  shadow.addColorStop(0.24, '#060c12')
  shadow.addColorStop(0.47, '#080d16fa')
  shadow.addColorStop(0.7, '#101b2aba')
  shadow.addColorStop(1, '#17223100')
  ctx.fillStyle = shadow
  ctx.shadowColor = '#040812'
  ctx.shadowBlur = 23
  ctx.beginPath()
  ctx.roundRect(12, -135, 1060, 290, 96)
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.shadowColor = 'transparent'
  // Compress and fracture the reflected windows and running lights.
  for (let y = 0; y < 142; y += 2) {
    ctx.globalAlpha = (0.46 + seed(y) * 0.42) * (1 - ease(y / 145))
    const row = 648 - 3.7 * y + seed(y + 7) * 30
    const ripple = (seed(y + 1) - 0.5) * (8 + y * 0.2)
    ctx.drawImage(art.bus33, 0, row, art.bus33.width, 8, ripple, y, 1100, 2)
  }
  ctx.restore()
  ctx.save()
  ctx.scale(1, 2.7)
  glow(ctx, 28, 202, 36, '#ffac52', 0.79)
  glow(ctx, 253, 208, 39, '#ffa951', 0.86)
  ctx.restore()

  // Trim the baked-in scraps of road and continue the tyre silhouettes
  // past the cut edge of the photograph.
  oval(ctx, 566, 468, 45, 80, '#06090c')
  oval(ctx, 958, 410, 28, 54, '#070a0e')
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(1100, 0)
  ctx.lineTo(1100, 398)
  ctx.lineTo(985, 427)
  ctx.lineTo(982, 443)
  ctx.quadraticCurveTo(960, 472, 935, 435)
  ctx.lineTo(610, 484)
  ctx.lineTo(602, 514)
  ctx.quadraticCurveTo(569, 550, 528, 511)
  ctx.lineTo(528, 496)
  ctx.lineTo(335, 518)
  ctx.lineTo(0, 488)
  ctx.clip()
  ctx.drawImage(art.bus33, 0, 0, 1100, 531)
  return ctx.canvas
}

function windowFallback(view, mask, rect, bus, busRect, haze) {
  const { w, h, c, t } = view
  c.drawImage(art.tiong, ...rect)
  c.drawImage(bus, ...busRect)
  if (haze.canvas.width !== mask.width || haze.canvas.height !== mask.height) {
    haze.canvas.width = mask.width
    haze.canvas.height = mask.height
  }
  haze.globalCompositeOperation = 'copy'
  haze.filter = 'blur(8px)'
  haze.drawImage(c.canvas, -24, -24, mask.width + 48, mask.height + 48)
  haze.filter = 'none'
  haze.globalCompositeOperation = 'source-over'
  haze.fillStyle = '#bed4dc38'
  haze.fillRect(0, 0, mask.width, mask.height)
  haze.globalCompositeOperation = 'destination-out'
  haze.drawImage(mask, 0, 0)
  haze.globalCompositeOperation = 'source-atop'
  haze.globalAlpha = 0.17
  haze.drawImage(mask, 0, 2)
  haze.globalAlpha = 1
  c.drawImage(haze.canvas, 0, 0, w, h)
  for (let i = 1; i <= 540; i++) {
    const x = seed(i) * w + 2 * sin(i + t)
    const y = fract(seed(i + 2) + t * seed(i + 5) ** 5 * 0.21) * h
    const r = Math.min(w, h) * (0.001 + 0.006 * seed(i + 10) ** 3)
    oval(c, x, y, r, r * 1.24, '#08182966')
    oval(c, x, y + r * 0.5, r * 0.74, r * 0.54, '#cfe8f783')
    oval(c, x - r * 0.32, y - r * 0.63, r * 0.24, r * 0.2, '#fffff2')
  }
}

// The feathered edge builds up with each pass. Sample by distance so fast
// swipes and slow curves leave the same fine streaks in the condensation.
function fingertip() {
  const stamp = canvas2d()
  stamp.canvas.width = stamp.canvas.height = 128
  const fade = stamp.createRadialGradient(64, 64, 0, 64, 64, 64)
  fade.addColorStop(0, '#fff')
  fade.addColorStop(0.6, '#ffffffa0')
  fade.addColorStop(0.79, '#ffffff88')
  fade.addColorStop(0.85, '#ffffff07')
  fade.addColorStop(0.91, '#ffffff18')
  fade.addColorStop(1, '#ffffff00')
  stamp.fillStyle = fade
  stamp.fillRect(0, 0, 128, 128)
  return stamp.canvas
}

// Runoff gathers at the low points of the stroke and creeps down the pane.
function pooledWater(c, runs, t) {
  for (let i = runs.length - 1; i >= 0; i--) {
    const { x, y, radius, born } = runs[i]
    const age = t - born
    if (age > 4) {
      runs.splice(i, 1)
      continue
    }
    c.save()
    c.translate(x, y)
    c.scale(radius, radius)
    c.globalAlpha = ease(age * 5) * (1 - ease((age - 1.4) / 2.6))
    for (let j = -1; j <= 1; j++) {
      const n = seed(x + j)
      if (j && n < 0.31) continue
      const length = (j ? 0.04 : 0.18) + (j ? 0.47 : 1.11) * n * ease(age / (0.9 + n))
      const dx = j * 0.21 + (n - 0.5) * 0.15
      const r = (j ? 0.032 : 0.062) + 0.027 * n
      const tip = dx + 0.028 * sin(length * 9 + n)
      c.beginPath()
      c.moveTo(dx, -0.09)
      c.bezierCurveTo(dx - r, 0.04, tip + r, length * 0.4, tip, length)
      c.lineWidth = r * 1.13
      c.strokeStyle = '#12212a4d'
      c.stroke()
      c.lineWidth = r * 0.36
      c.strokeStyle = '#fff7da85'
      c.stroke()
      oval(c, tip, length, r, r * 1.42, '#07141d95')
      oval(c, tip, length + r * 0.58, r * 0.76, r * 0.54, '#e0faff8c')
      oval(c, tip - r * 0.3, length - r * 0.67, r * 0.27, r * 0.31, '#fffbe8')
    }
    c.restore()
  }
}

export function monsoon() {
  const bus = busPlate()
  const stamp = fingertip()
  const runs = []
  const trail = []
  let previous, haze, paneWidth, paneHeight
  let distance = 0
  let descending = false
  let fogTime = 0
  return scene(art.tiong, (view, mask, render) => {
    const { c, w, h, t, dt, x, y, held, pressed, hint } = view
    const size = Math.min(w, h)
    // Decay in steps so the 8-bit mask keeps fading even at 120 Hz.
    fogTime += dt
    if (fogTime > 0.19) {
      mask.globalCompositeOperation = 'destination-out'
      mask.fillStyle = 'rgba(0,0,0,' + (1 - exp(-fogTime * 0.19)) + ')'
      mask.fillRect(0, 0, w, h)
      fogTime = 0
    }
    mask.globalCompositeOperation = 'source-over'
    if (paneWidth !== w || paneHeight !== h) {
      paneWidth = w
      paneHeight = h
      previous = null
      runs.length = 0
    }
    const radius = size * (w < h ? 0.073 : 0.091)
    if (held || pressed) {
      if (!previous || pressed) {
        previous = { x, y }
        trail.length = 0
        distance = 0
        descending = false
      }
      const dx = x - previous.x
      const dy = y - previous.y
      const length = Math.hypot(dx, dy)
      const spacing = 0.13
      const step = radius * spacing
      const steps = Math.floor(length / step)
      const tip = radius * 0.58
      if (!steps && !fogTime && trail.length) {
        // The contact patch stays clear while a finger rests on the pane.
        mask.drawImage(stamp, x - tip, y - tip, tip * 2, tip * 2)
      }
      // The fingertip leads a wider pressure patch by half a radius, so
      // lifting the finger naturally leaves a narrower end.
      for (let i = trail.length ? 1 : 0; i <= steps; i++) {
        const f = (i * step) / (length || 1)
        const px = previous.x + dx * f
        const py = previous.y + dy * f
        const pressure = 0.94 + 0.09 * sin(distance * 1.43) + 0.035 * sin(distance * 3.5)
        const r = radius * pressure * (0.56 + 0.44 * ease(distance / 1.5))
        mask.drawImage(stamp, px - tip, py - tip, tip * 2, tip * 2)
        trail.push({ px, py, r })
        if (trail.length > 5) {
          const pad = trail.shift()
          mask.drawImage(stamp, pad.px - pad.r, pad.py - pad.r, pad.r * 2, pad.r * 2)
        }
        distance += spacing
      }
      if (steps) {
        if (descending && dy < 0) {
          runs.push({ x: previous.x, y: previous.y + radius * 0.79, radius, born: t })
          descending = false
        }
        if (dy > length * 0.35) descending = true
        const last = trail[trail.length - 1]
        previous = { x: last.px, y: last.py }
      }
    }
    if (!held && previous) {
      if (descending) runs.push({ x: previous.x, y: previous.y + radius * 0.47, radius, born: t })
      previous = null
    }
    const rect = fit(view, art.tiong, 1.125 + 0.035 * sin(t * 0.41), 0.735 + 0.085 * sin(t * 0.31))
    rect[0] += 0.029 * w * sin(t * 0.69)
    rect[1] += h * (0.006 * sin(t * 1.45) + 0.001 * sin(t * 13.1))
    const width = h * 1.11
    const busRect = [
      w + 0.2 * width - fract((t + 8) / 14) * (w + width * 1.4) * 4 - width * 40 / 1100,
      h * 0.428,
      width * bus.width / 1100,
      width * bus.height / 1100,
    ]
    if (!render(rect, busRect))
      windowFallback(view, mask.canvas, rect, bus, busRect, (haze ??= canvas2d()))
    pooledWater(c, runs, t)
    // A fluorescent strip in the cabin doubles in the laminated pane.
    c.save()
    c.rotate(-0.079)
    for (let i = 0; i < 2; i++) {
      const y = h * (0.105 + 0.009 * i)
      const bar = c.createLinearGradient(0, y, 0, y + size * 0.03)
      bar.addColorStop(0, '#f4fff900')
      bar.addColorStop(0.55, '#e5fff212')
      bar.addColorStop(1, '#ffffed00')
      c.fillStyle = bar
      c.fillRect(w * 0.15 + 3 * sin(t), y, w * 0.66, size * 0.03)
    }
    c.restore()
    hint('Draw on the steamed-up window')
  }, bus)
}

// Let the loose droplets carry past the edges of the photographed spray.
let spraySheet, sprayCloud
const foamSheets = {}
function featherSpray() {
  const sheet = canvas2d()
  const { width, height } = art.spray
  sheet.canvas.width = width
  sheet.canvas.height = height
  sheet.drawImage(art.spray, 0, 0)
  sheet.globalCompositeOperation = 'destination-in'
  const across = sheet.createLinearGradient(0, 0, width, 0)
  const vertical = sheet.createLinearGradient(0, 0, 0, height)
  for (const gradient of [across, vertical]) {
    gradient.addColorStop(0, 'transparent')
    gradient.addColorStop(0.13, 'black')
    gradient.addColorStop(0.91, 'black')
    gradient.addColorStop(1, 'transparent')
    sheet.fillStyle = gradient
    sheet.fillRect(0, 0, width, height)
  }
  return sheet.canvas
}

function seaFoam(light = 'moon') {
  if (foamSheets[light]) return foamSheets[light]
  const [red, green, blue] = light === 'sunset' ? [255, 241, 207] : [207, 247, 255]
  const foam = canvas2d()
  foam.canvas.width = 420
  foam.canvas.height = 191
  foam.drawImage((spraySheet ??= featherSpray()), 0, 0, 420, 191)
  // The photograph has a black background. Use luminance as coverage
  // so the dark spaces stay transparent even in the reflection layer.
  const pixels = foam.getImageData(0, 0, 420, 191)
  const rgba = pixels.data
  for (let i = 0; i < rgba.length; i += 4) {
    const x = (i / 4) % 420
    const y = Math.floor(i / 4 / 420)
    const edge = Math.min(x / 95, (419 - x) / 95, y / 37, (190 - y) / 52)
    rgba[i + 3] *= Math.sqrt(rgba[i + 1] / 255) * ease(edge)
    rgba[i] = red
    rgba[i + 1] = green
    rgba[i + 2] = blue
  }
  foam.putImageData(pixels, 0, 0)
  foamSheets[light] = foam.canvas
  return foam.canvas
}

// Isolate a tuft of backlit foam for the dense root of each jet. The
// photographed splash as a whole has a very distinctive V-shaped silhouette.
function sprayTuft() {
  const tuft = canvas2d()
  tuft.canvas.width = tuft.canvas.height = 144
  const { width, height } = art.spray
  tuft.drawImage(art.spray, width * 0.2, height * 0.4, width * 0.31, height * 0.6, 0, 0, 144, 144)
  const edge = tuft.createRadialGradient(72, 72, 4, 72, 72, 72)
  edge.addColorStop(0, 'white')
  edge.addColorStop(0.46, '#ffffff87')
  edge.addColorStop(0.83, '#ffffff0b')
  edge.addColorStop(1, 'transparent')
  tuft.globalCompositeOperation = 'destination-in'
  tuft.fillStyle = edge
  tuft.fillRect(0, 0, 144, 144)
  return tuft.canvas
}

function splash(c, x, y, width, age, front = true, direction = 0) {
  if (age < 0 || age > 1.45) return
  c.save()
  c.translate(x, y)
  c.scale(width, width)
  c.globalCompositeOperation = 'screen'
  const tuft = (sprayCloud ??= sprayTuft())
  // Stagger the jets and let the faster beads clear the frothy core.
  for (let j = 0; j < 11; j++) {
    const n = j * 27 + (front ? 0 : 410)
    const side = direction || (j % 2 ? -1 : 1)
    const origin = (seed(n) * 0.27 - 0.064) * side
    const speed = (0.15 + seed(n + 1) * 1.25) * side
    const lift = (0.49 + seed(n + 2) * 1.11) * (front ? 0.86 : 1)
    for (let i = 0; i < 8; i++) {
      const f = i / 8
      const flight = age - 0.11 * seed(n + 3) - 0.17 * (1 - f)
      const dx = origin + speed * (0.48 + 0.54 * f) * flight
      const dy = flight * (1.55 * flight - lift * (0.55 + 0.52 * f))
      if (flight < 0 || dy > 0) continue
      const r = (0.04 + 0.16 * (1 - f)) * (0.45 + seed(n + i + 4))
      c.globalAlpha = (0.52 - 0.16 * f) * (1 - ease(flight * 1.4)) * ease(-dy * 26)
      c.drawImage(tuft, dx - r / 2, dy - r * 0.63, r, r * 1.2)
    }
  }
  // A bead transmits the colour behind it. Only a small cap catches
  // the light, even where several flights cross the same patch of foam.
  c.globalCompositeOperation = 'source-over'
  for (let i = front ? 0 : 1; i < 420; i += 2) {
    const flight = age - seed(i) * 0.12
    const vx = (seed(i + 9) - 0.5) * 1.98 + direction * 0.64
    const dx = (seed(i + 21) - 0.5) * 0.24 + vx * flight
    const lift = 0.26 + seed(i + 17) * 1.38
    const dy = flight * (1.52 * flight - lift)
    if (flight < 0 || dy > 0) continue
    const radius = 0.0011 + 0.0032 * seed(i + 5) ** 5
    const length = radius * (1 + Math.abs(3.04 * flight - lift))
    const tilt = Math.atan2(vx, lift - 3.04 * flight)
    const fade = ease(-dy * 85) * (1 - ease(age - 0.3))
    const glint = seed(i + 6) ** 2
    c.globalAlpha = fade * (0.24 + 0.65 * glint)
    oval(c, dx, dy, radius, length, i % 3 ? '#fff0ce' : '#b5e1e4', tilt)
    if (radius > 0.002) {
      c.globalAlpha = fade * (0.36 + 0.55 * glint)
      oval(c, dx - radius * 0.27, dy - radius * 0.43, radius * 0.48, radius * 0.62, '#fffce9', tilt)
    }
  }
  c.restore()
}

// Broken sheets fold over the silhouette where it meets the surface.
// Keep the dark undersides between the brighter, wind-torn tips.
function froth(c, x, y, width, height, t, opacity, light) {
  if (opacity <= 0) return
  const foam = seaFoam(light)
  c.save()
  c.translate(x, y)
  for (let i = 0; i < 24; i++) {
    const u = (i + 0.5) / 24
    const phase = 5 * t + i * 0.83
    const dx = width * (u - 0.5 + 0.023 * sin(phase))
    const dy = height * (0.11 * sin(phase) + 0.08 * seed(i))
    const w = width * (0.12 + 0.21 * seed(i + 4))
    const crest = sin(PI * u) ** 0.61
    const h = height * (0.38 + seed(i + 7)) * (0.57 + 0.23 * cos(phase * 1.6) + 0.29 * crest)
    const alpha = opacity * crest
    c.save()
    c.transform(1, 0, 1.5 * (0.5 - u) + 0.24 * sin(phase), 1, dx, dy)
    c.globalAlpha = alpha * 0.14
    oval(c, 0, h * 0.11, w * 0.36, h * 0.15, '#063543')
    c.globalAlpha = alpha * 0.67
    c.drawImage(foam, -w / 2, -h * 0.79, w, h)
    c.drawImage(foam, -w * 0.64, -h * 0.15, w * 1.28, h * 0.33)
    c.restore()
  }
  c.restore()
}

function reflection(ctx, x, y, opacity, paint) {
  ctx.save()
  ctx.globalAlpha *= opacity
  // A submerged part of an object casts no reflection above the waterline.
  ctx.beginPath()
  ctx.rect(0, y, ctx.canvas.width / ctx.getTransform().a, ctx.canvas.height / ctx.getTransform().d)
  ctx.clip()
  ctx.translate(x, y)
  ctx.scale(1, -0.75)
  paint(ctx)
  ctx.restore()
}

function ring(c, x, y, r, alpha) {
  c.save()
  c.translate(x, y)
  c.scale(1, 0.195)
  c.beginPath()
  for (let i = 0; i <= 96; i++) {
    const a = tau * i / 96
    const chop = sin(5 * a + r * 0.032) + 0.58 * cos(13 * a - r * 0.055)
    const radius = r * (1 + 0.054 * chop)
    const px = radius * cos(a)
    const py = radius * sin(a) + r * 0.068 * sin(9 * a + r * 0.051)
    if (i === 0 || chop < -0.72) c.moveTo(px, py)
    else c.lineTo(px, py)
  }
  for (let i = 0; i < 2; i++) {
    c.strokeStyle = i ? '#fff7db' : '#081b22'
    c.lineWidth = i ? 2 : 5
    c.globalAlpha = alpha * (i ? 0.72 : 0.53)
    c.stroke()
  }
  c.restore()
}

function line(c, x, y, endX, endY, sag = 0) {
  c.save()
  c.beginPath()
  c.moveTo(x, y)
  c.quadraticCurveTo((x + endX) * 0.5, (y + endY) * 0.5 + sag, endX, endY)
  c.lineWidth = 1.9
  c.strokeStyle = '#08161877'
  c.stroke()
  c.lineWidth = 0.9
  c.strokeStyle = '#ffffefdb'
  c.stroke()
  c.restore()
}

// The leader disappears behind the chair and returns through the right
// opening. Keep the swivel at the origin as the weight swings below it.
function snaggedChair(ctx, width, height) {
  ctx.save()
  ctx.scale(width, height)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(0.061, 0.187)
  ctx.lineWidth = 0.009
  ctx.strokeStyle = '#1b1617'
  ctx.stroke()
  ctx.lineWidth = 0.004
  ctx.strokeStyle = '#ffc47c'
  ctx.stroke()
  // The far foot peeks out directly behind the front one in the plate.
  // Trace the near edge and splay a shorter copy of the back leg into
  // the opening. Both legs then swing and reflect with the same seat.
  ctx.save()
  ctx.translate(-0.33, 0.034)
  ctx.scale(1 / art.chair.width, 1 / art.chair.height)
  ctx.save()
  ctx.transform(1, 0, 0.17, 1, 532, 584)
  ctx.drawImage(art.chair, 174, 672, 118, 440, 0, 0, 101, 397)
  ctx.restore()
  const outline = new Path2D()
  outline.rect(0, 0, art.chair.width, art.chair.height)
  outline.moveTo(525, 738)
  outline.quadraticCurveTo(528, 850, 540, 966)
  outline.lineTo(598, 966)
  outline.lineTo(598, 684)
  outline.quadraticCurveTo(543, 703, 525, 738)
  ctx.clip(outline, 'evenodd')
  ctx.drawImage(art.chair, 0, 0)
  ctx.restore()
  ctx.beginPath()
  ctx.moveTo(0.061, 0.187)
  ctx.quadraticCurveTo(0.006, 0.195, -0.015, 0.168)
  ctx.lineTo(-0.036, 0.039)
  ctx.lineTo(0, 0)
  ctx.lineWidth = 0.01
  ctx.strokeStyle = '#27111bc9'
  ctx.stroke()
  ctx.lineWidth = 0.004
  ctx.strokeStyle = '#fff1c9'
  ctx.stroke()
  oval(ctx, 0, 0, 0.013, 0.017, '#2b2022')
  oval(ctx, -0.004, -0.004, 0.006, 0.009, '#ffe3a0')
  ctx.restore()
}

// Fan the photographed rays around the tail stock, keeping their bronze
// highlights. Trim the fork to the rounded rim of a barramundi's tail.
let barramundi
function fanTail() {
  const fin = canvas2d()
  const { width, height } = art.fish
  fin.canvas.width = width
  fin.canvas.height = height
  fin.scale(width / 538, height / 640)
  fin.beginPath()
  fin.moveTo(0, 0)
  fin.lineTo(385, 0)
  fin.lineTo(385, 480)
  fin.bezierCurveTo(415, 356, 503, 399, 519, 450)
  fin.bezierCurveTo(540, 512, 462, 537, 405, 556)
  fin.lineTo(405, 640)
  fin.lineTo(0, 640)
  fin.clip()
  fin.drawImage(art.fish, 0, 0, 538, 640)
  // Choke the pale matte just inside the fin rays before fanning the tail.
  // The four shifted silhouettes also lift isolated flecks off the edge.
  fin.globalCompositeOperation = 'destination-in'
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    fin.drawImage(art.fish, dx, dy, 538, 640)
  }
  fin.globalCompositeOperation = 'destination-over'
  fin.translate(391, 537)
  for (const angle of [-0.15, 0.14, -0.32, 0.32, 0.44, 0.55, 0.67]) {
    fin.save()
    fin.rotate(angle)
    fin.drawImage(art.fish, width * 0.75, height * 0.6, width * 0.25, height * 0.28,
      12, -153, 134.5, 179.2)
    fin.restore()
  }
  return fin.canvas
}

// Follow a bend from the tail stock to the tip. Each strip spans two
// samples of the curve, so the silhouette stays continuous as it flexes.
function flexTail(ctx, image, root, width, height, bend, top = 0) {
  const step = (1 - root) / 32
  let y = 0
  for (let i = 0; i < 32; i++) {
    const u = root + i * step
    const next = bend((i + 1) / 32)
    ctx.save()
    ctx.translate(u * width, top * height + y)
    ctx.transform(1, (next - y) / (step * width), 0, 1, 0, 0)
    ctx.drawImage(image, u * image.width, top * image.height, step * image.width, (1 - top) * image.height,
      0, 0, step * width + 0.75, (1 - top) * height)
    ctx.restore()
    y = next
  }
}

function catchPose(view, chair, spot, age) {
  const { w, h } = view
  const size = Math.min(w, h)
  const rise = 1 - (1 - clamp((age - 0.055) / 0.63)) ** 3
  const height = Math.min(h * 0.55, size * 0.76) * (0.31 + 0.69 * rise)
  const swing = sin(8 * age - 0.4) * exp(-1.74 * age)
  const x =
    mix(spot * w, 0.5 * w, ease(age / 0.69)) + size * (0.092 * swing + 0.022 * sin(age * 2.8))
  // As the catch swings in towards the lens, the patch of water below
  // it comes closer too. Portrait framing already has room for the lift.
  const closeUp = ease((size / h - 0.57) / 0.37) * ease(age / 0.49)
  const surface = h * (0.71 + closeUp * (chair ? 0.059 : 0.072))
  const y =
    mix(h * 0.75, h * (0.435 - closeUp * (chair ? 0.034 : 0.046)) - height * 0.5, rise) -
    size * 0.114 * sin(PI * rise) +
    size * (0.049 * sin(10 * age) * exp(-age * 1.26) + 0.014 * sin(age * 3))
  const rotation = (chair ? 0.24 : 0.32) + swing * 0.67 + 0.06 * sin(2.8 * age)
  function paint(ctx) {
    ctx.save()
    ctx.rotate(rotation)
    const image = chair ? art.chair : (barramundi ??= fanTail())
    const width = (height * image.width) / image.height
    if (chair) snaggedChair(ctx, width, height)
    else {
      // The mouth stays on the hook as a slower kick travels out along
      // the curled part of the fish, which points across the image.
      const kick = age * 8.4 + 1.2 * sin(age * 3.4)
      const strength = 0.129 + 0.07 * exp(-age * 1.2)
      ctx.translate(-width * 0.2, 0)
      // Ease the sideways swing in below the gills. Match the slope at
      // the waist, where the spine turns to run across the image.
      const sway = 0.17 * sin(kick)
      const waist = 0.55
      const step = waist / 18
      for (let i = 0; i < 18; i++) {
        const v = step * i
        ctx.save()
        ctx.translate(height * sway * v * v / (2 * waist), height * v)
        ctx.transform(1, 0, sway * (v + step / 2) / waist, 1, 0, 0)
        ctx.drawImage(image, 0, v * image.height, image.width, step * image.height,
          0, 0, width, step * height + 0.75)
        ctx.restore()
      }
      ctx.transform(1, 0, sway, 1, -height * sway * waist / 2, 0)
      // Start beyond the right edge of the waist so the join stays sealed.
      const root = 0.47
      ctx.drawImage(image, 0, waist * image.height, image.width * root, image.height * (1 - waist),
        0, waist * height, width * root + 0.75, height * (1 - waist))
      flexTail(ctx, image, root, width, height,
        (f) => height * ease(f) * (0.024 + strength * sin(kick - f * 1.68)), waist)
    }
    ctx.restore()
  }
  return { x, y, height, paint, surface, chair, rotation }
}

function chairDrips(c, pose, age) {
  const { x, y, height, rotation, surface } = pose
  // Last drops gather at the barnacles, fall free and leave small rings.
  const fade = ease(age - 0.32) * (1 - ease((age - 2) / 3))
  if (!fade) return
  for (const [u, v] of [[0.16, 1.031], [0.49, 0.862], [-0.056, 0.902], [0.274, 0.81]]) {
    const dx = x + height * (u * cos(rotation) - v * sin(rotation))
    const dy = y + height * (u * sin(rotation) + v * cos(rotation))
    const f = fract(age * 1.13 + u)
    const drop = clamp(f * 2)
    const r = height * 0.0037 * fade
    if (drop < 1) {
      const bottom = mix(dy, surface, drop * drop)
      oval(c, dx, bottom, r * 1.48, r * (2 + 3 * drop), '#18474a96')
      oval(c, dx - r * 0.3, bottom, r, r * (1.4 + 3 * drop), '#fff9dae8')
    } else ring(c, dx, surface, height * (f - 0.5) * 0.22, fade * (1 - f))
  }
}

function landed(view, pose, age, spot) {
  const { c, w, h } = view
  const { x, y, height, paint, chair } = pose
  const surface = h * 0.71
  const span = Math.min(w, h) * (chair ? 0.86 : 0.69)
  // The chair hauls up a broad curtain. The fish kicks a single high
  // plume off its curled tail, followed by a low counter-splash.
  const direction = w * (1 - spot) < span * 0.55 ? -1 : 1
  const origin = spot * w
  if (chair) splash(c, origin + span * 0.04, surface, span * 0.85, age, false, -1)
  else splash(c, origin, surface, span, age - 0.035, false, direction)
  c.save()
  c.beginPath()
  c.rect(0, 0, w, surface)
  if (age < 0.41) c.clip()
  line(c, x, chair ? y : y + 6, w * 0.5, -h * 0.09)
  c.translate(x, y)
  paint(c)
  c.restore()
  if (age < 0.43) {
    const contact = x + height * (chair ? 0.11 : 0.19) - (surface - y) * sin(pose.rotation)
    const lift = ease(age * 14) * (1 - ease((age - 0.22) / 0.21))
    froth(c, contact, surface, height * (chair ? 1.12 : 0.64), height * 0.11, age, lift, 'sunset')
  }
  // Water running off the catch accelerates and dwindles.
  for (let i = 0; i < 44; i++) {
    const life = fract(age * 1.5 + seed(i))
    const dx = (seed(i + 15) - 0.5) * height * 0.47
    const dy = height * (seed(i + 7) * 0.42 + 0.44 + life * life * 0.6)
    if (dy + y > pose.surface || seed(i + 8) > exp(-age * 0.83)) continue
    const glint = 0.27 + seed(i + 49) * 0.52
    oval(c, x + dx, y + dy, height * 0.002, height * (0.002 + 0.012 * life),
      'rgba(255,250,223,' + glint + ')')
  }
  if (chair) {
    chairDrips(c, pose, age)
    splash(c, origin - span * 0.04, surface, span * 0.78, age - 0.052, true, 1)
  } else {
    splash(c, origin - direction * span * 0.09, surface, span * 0.64, age - 0.052, true, -direction)
    if (age > 0.12 && age < 1.32) {
      // Leave the tail slap at the point of emergence as the line swings away.
      const contact = catchPose(view, false, spot, 0.235)
      const slap = clamp(contact.x - contact.height * 0.26, span * 0.09, w - span * 0.09)
      const beat = age - 0.12
      ring(c, slap, surface, span * (0.047 + beat * 0.26), 1 - ease(beat))
      splash(c, slap, surface, span * 0.49, beat * 1.45, false, -1)
    }
  }
}

function rod(view, reach, bend, spot) {
  const { c, w, h, t } = view
  const size = Math.min(w, h)
  const portrait = ease((h / w - 0.86) * 2)
  const baseX = w * (0.93 + portrait * 0.044)
  const baseY = h + size * 0.1
  const reachLeft = Math.min(size * (0.295 - portrait * 0.11), baseX - w * spot - size * 0.1)
  const dx = -reachLeft * (1 - 0.8 * reach) - size * 0.013 * sin(t * 1.7)
  const dy = -h * (0.6 - portrait * 0.1 + 0.017 * sin(t * 1.25) + reach * 0.235)
  const length = Math.hypot(dx, dy)
  const angle = Math.atan2(dy, dx) + PI / 2
  const deflection = size * bend
  // The upper section flexes towards the water as tension comes on.
  const at = (f) => [-deflection * f ** 3, -length * f + deflection * 0.82 * f ** 4]
  const radius = (f) => size * (0.0015 + 0.012 * (1 - f) ** 2)
  let guideX = -size * 0.052
  let guideY = 0
  c.save()
  c.translate(baseX, baseY)
  c.rotate(angle)
  // Tapered carbon blank, metal ferrules and guide eyes.
  for (let i = 0; i < 54; i++) {
    const f = i / 54
    const r = radius(f)
    const [x, y] = at(f)
    const [nextX, nextY] = at(f + 1 / 54)
    const segment = Math.hypot(nextX - x, nextY - y)
    c.save()
    c.translate(x, y)
    const tilt = Math.atan2(nextX - x, y - nextY)
    c.rotate(tilt)
    const graphite = c.createLinearGradient(-r, 0, r, 0)
    const ferrule = [10, 23, 34, 43, 50, 53].includes(i)
    graphite.addColorStop(0, '#080f13')
    graphite.addColorStop(0.14, ferrule ? '#fffbd3' : '#888c7d')
    graphite.addColorStop(0.29, ferrule ? '#ed7440' : '#2a3841')
    graphite.addColorStop(0.72, ferrule ? '#661c09' : '#080c12')
    graphite.addColorStop(1, '#252528')
    c.fillStyle = graphite
    c.fillRect(-r, -segment, r * 2, segment + 0.6)
    if (ferrule) {
      const eye = Math.max(1.8, r * 1.45)
      const offset = r + eye
      const along = i === 53 ? segment : segment * 0.5
      const gx = x - offset * cos(tilt) + along * sin(tilt)
      const gy = y - offset * sin(tilt) - along * cos(tilt)
      c.strokeStyle = '#1c1712'
      c.lineWidth = Math.max(1, size * 0.002)
      c.beginPath()
      c.ellipse(-offset, -along, eye, eye * 1.21, 0.48, 0, tau)
      c.stroke()
      c.beginPath()
      c.ellipse(-offset, -along, eye, eye * 1.21, 0.48, PI, PI * 1.51)
      c.lineWidth *= 0.54
      c.strokeStyle = '#ffe0ac'
      c.stroke()
      c.fillStyle = '#ddcba4'
      c.fillRect(-r, 0, r * 2, 0.8)
      c.restore()
      line(c, guideX, guideY, gx, gy)
      guideX = gx
      guideY = gy
    } else {
      c.restore()
    }
  }
  c.restore()
  return [
    baseX + guideX * cos(angle) - guideY * sin(angle),
    baseY + guideX * sin(angle) + guideY * cos(angle),
  ]
}

const floatEye = 2.84

function bobber(c, r, rotation) {
  c.save()
  c.rotate(rotation)
  c.scale(r, r)
  c.beginPath()
  c.arc(0, -floatEye, 0.135, 0, tau)
  c.lineWidth = 0.104
  c.strokeStyle = '#2c201b'
  c.stroke()
  c.fillStyle = '#f7db8a'
  c.fillRect(-0.12, -2.73, 0.24, 0.11)
  c.fillStyle = '#231415'
  c.fillRect(-0.086, -2.67, 0.172, 2)
  c.fillStyle = '#ff621c'
  c.fillRect(-0.104, -2.7, 0.208, 0.7)
  c.scale(1, 1.13)
  const paint = c.createLinearGradient(0, -1, 0, 1)
  paint.addColorStop(0, '#ffbd54')
  paint.addColorStop(0.24, '#ff4911')
  paint.addColorStop(0.54, '#c11e08')
  paint.addColorStop(0.55, '#281516')
  paint.addColorStop(0.62, '#fffcec')
  paint.addColorStop(0.82, '#84bc9c')
  paint.addColorStop(1, '#1e5949')
  oval(c, 0, 0, 1, 1, paint)
  const gloss = c.createRadialGradient(-0.5, -0.55, 0, -0.3, -0.4, 1.37)
  gloss.addColorStop(0, '#fffce9')
  gloss.addColorStop(0.19, '#fffcee18')
  gloss.addColorStop(0.63, '#24090719')
  gloss.addColorStop(1, '#0c171cc9')
  oval(c, 0, 0, 1, 1, gloss)
  const rim = c.createLinearGradient(-1, 0, 1, 0)
  rim.addColorStop(0, '#ffbd46')
  rim.addColorStop(0.16, '#ffda775e')
  rim.addColorStop(0.39, '#ffec9a00')
  rim.addColorStop(0.81, '#07503200')
  rim.addColorStop(1, '#549e7eaa')
  oval(c, 0, 0, 1, 1, rim)
  oval(c, -0.59, -0.42, 0.088, 0.21, '#fff4c9db', 0.63)
  c.restore()
}

// Carry the float's meniscus on the passing chop. Use the same profile
// for the occlusion and the slivers of sunset on the lip.
function floatCrest(x, y, radius, t, pull) {
  const lip = new Path2D()
  for (let i = -32; i <= 32; i++) {
    const u = i / 18
    const wave = 0.105 * sin(3.6 * u - t * 4) + 0.062 * sin(7 * u + t * 5.2) +
      0.031 * cos(15 * u - t * 9)
    const level = (0.16 + 0.12 * pull) * (1 - Math.min(1, u * u)) + wave * (1 + pull)
    lip.lineTo(x + u * radius, y + level * radius)
  }
  return lip
}

// Let the wake run out of the sun path even on a wide screen.
function escapeWake(c, x, y, size, age, distance, submerged) {
  if (age >= 3.2) return
  const rush = 1 - exp(-2.4 * age)
  const fade = 1 - ease(age / 3.2)
  const travel = Math.abs(distance) / size
  const steps = Math.ceil(48 + 32 * travel)
  const arc = (u) => -u * 0.092 + 0.014 * sin(6 * u) + 0.005 * sin(17 * u)
  c.save()
  c.translate(x, y)
  c.scale(Math.sign(distance) * size, size)
  const foam = seaFoam('sunset')
  if (submerged) {
    c.globalAlpha = 0.68 * ease(age * 10) * (1 - ease(age / 1.35))
    oval(c, rush * travel, arc(rush), 0.079, 0.017, '#073d3f', -0.16)
  }
  // The shader adds sun glitter after reflections. Shade the trough on
  // the final plate before putting the sunlit spray back on its rim.
  const trough = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  trough.addColorStop(0, '#022c32')
  trough.addColorStop(1, '#07383f00')
  for (const side of [-1, 1]) {
    for (let i = 0; i < steps; i++) {
      const n = i + side * 73
      const u = (i + seed(n) * 0.9) / steps
      if (u > rush) break
      const trail = rush - u
      const dx = u * travel
      const center = arc(u)
      const dy = center + side * trail * (0.052 + age * 0.019) +
        0.006 * sin(12 * u + age * 2) + 0.004 * sin(33 * u - age * 3 + side) +
        (seed(n + 5) - 0.5) * (0.007 + trail * 0.019)
      const slope = (arc(u + 0.01) - center) / (0.01 * travel) - side * (0.09 + age * 0.04)
      const crest = ease(0.46 + 0.36 * sin(22 * u + side - age * 4) + 0.56 * seed(n + 2))
      const strength = fade * (1 - 0.57 * trail) * ease(trail * 24) * crest
      const width = 0.021 + 0.074 * seed(n + 6)
      const height = (0.011 + 0.035 * seed(n + 1)) * (1 - 0.55 * trail)
      c.save()
      c.translate(dx, dy)
      c.rotate(slope + 0.17 * sin(33 * u - age * 3 + side))
      if (submerged) {
        c.globalAlpha = strength * 0.69
        oval(c, 0, 0.006, width * 0.65, height * 0.38, '#0c4543')
        c.globalAlpha = strength * 0.77
        c.drawImage(foam, -width, -height * 0.64, width * 2, height)
      } else {
        c.save()
        c.globalCompositeOperation = 'multiply'
        c.globalAlpha = strength * 0.39
        c.translate(0, height * 0.29)
        c.scale(width * 0.98, height * 0.78)
        c.fillStyle = trough
        c.fillRect(-1, -1, 2, 2)
        c.restore()
        c.globalCompositeOperation = 'screen'
        c.globalAlpha = strength * 0.68
        c.drawImage(foam, -width * 0.7, -height * 0.21, width * 1.4, height * 0.38)
        c.globalAlpha = strength * (0.46 + 0.53 * seed(n + 4))
        c.drawImage(spraySheet, -width / 2, -height * 0.84, width, height)
      }
      c.restore()
    }
  }
  c.restore()
  if (!submerged) {
    const tip = x + distance * rush
    froth(c, tip, y + size * arc(rush), size * 0.19, size * 0.058, age,
      ease(age * 9) * (1 - ease(age / 1.6)), 'sunset')
  }
}

// A quick backlit crown on the downstroke, then a much lower, spreading
// collar of foam. Dark water inside each bead keeps it visible over glare.
function biteSpray(c, x, y, radius, pulse, tug, side) {
  const tuft = (sprayCloud ??= sprayTuft())
  const spread = (side > 0 ? 1.16 : 0.7) + 0.56 * seed(tug)
  c.save()
  c.translate(x, y)
  c.scale(side * radius, radius)
  // A lateral kick throws a handful of plumes and a lower backwash.
  // Each bead inherits the motion of the plume it broke away from.
  for (let j = 0; j < 9; j++) {
    const n = tug + j * 47
    const dir = j < 6 ? 1 : -1
    const delay = seed(n + 1) * 0.15
    const flight = (pulse - delay) / (0.69 + 0.24 * seed(n + 2))
    if (flight <= 0 || flight >= 1) continue
    const root = dir * (0.6 + 1.8 * seed(n + 3))
    const speed = dir * (1.7 + 7 * seed(n + 4)) * spread
    const lift = (2.3 + 4.3 * seed(n + 5)) * (dir > 0 ? 1 : 0.39) / Math.sqrt(spread)
    const fade = ease(flight * 7) * (1 - ease((flight - 0.36) / 0.64))
    c.globalCompositeOperation = 'screen'
    for (let i = 0; i < 8; i++) {
      const u = i / 8
      const dx = root + speed * flight * (0.23 + u * u)
      const dy = -lift * 4 * flight * (1 - flight) * u
      const r = (2.8 - 1.9 * u) * (0.74 + seed(n + i + 6) * 0.62)
      c.globalAlpha = fade * (0.88 - 0.31 * u)
      c.drawImage(tuft, dx - r * 0.5, dy - r * 0.68, r, r * 1.32)
    }
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = fade
    for (let i = 0; i < 12; i++) {
      const k = n + 14 + i
      const vx = speed + 7 * (seed(k) - 0.5)
      const vy = lift * (0.68 + 0.79 * seed(k + 12))
      const dx = root + vx * flight
      const dy = -4 * vy * flight * (1 - flight)
      const r = 0.031 + 0.112 * seed(k + 24) ** 3
      const tilt = Math.atan2(vx, 4 * vy * (1 - 2 * flight))
      oval(c, dx, dy, r, r * 1.75, '#0a434ac9', tilt)
      oval(c, dx, dy - r * 0.55, r * 0.78, r * 1.36, '#fffadf', tilt)
    }
  }
  c.restore()
  const wash = ease(pulse * 8) * (1 - ease((pulse - 0.23) / 0.7))
  froth(c, x + side * radius * pulse, y, radius * (7 + 12 * pulse), radius * 2, pulse, wash, 'sunset')
}

export function fishing() {
  let state = 'ready',
    start = 0,
    spot = 0.5,
    casts = 0,
    catches = 0
  const biting = (age) => age > 1.85 && age < 3.35
  return scene(art.bedok, (view, layer, render) => {
    const { c, w, h, t, x, pressed, hint, tone } = view
    const size = Math.min(w, h)
    if (pressed) {
      if (state === 'waiting') {
        state = biting(t - start) ? 'caught' : 'missed'
        if (state === 'caught') {
          catches++
          tone?.(220, 960, 0.43)
        }
      } else {
        spot = clamp(x / w, 0.15, 0.85)
        casts++
        state = 'waiting'
        tone?.(660, 123, 0.33)
      }
      start = t
    }
    if (state === 'waiting' && t - start >= 3.35) {
      state = 'missed'
      start = t
    }
    const age = t - start
    const waiting = state === 'waiting'
    const bite = waiting && biting(age)
    const chair = catches % 2 === 1
    const caught = state === 'caught'
    const X = w * spot
    const Y = h * 0.71
    const cast = clamp(age * 2)
    const radius = Math.max(10, size * (0.021 + 0.005 * ease(h / w - 0.8)))
    const rotation = 0.16 * sin(t * 3) + (bite ? 0.53 * sin(age * 29) : 0)
    const cycle = (age - 1.85) * 1.67
    const pulse = bite ? fract(cycle) : age - 0.5
    const pull = bite ? sin(PI * clamp(pulse / 0.58)) : 0
    const rebound = bite ? sin(PI * clamp((pulse - 0.58) / 0.42)) : 0
    const bobY = Y + radius * (0.12 * sin(t * 5) - 0.47 + 0.81 * pull - 1.28 * rebound)
    const pose = caught && catchPose(view, chair, spot, age)
    layer.clearRect(0, 0, w, h)
    let impact
    const escapeDistance = ((spot > 0.5 ? 0.14 : 0.86) - spot) * w
    if (state === 'missed') {
      escapeWake(layer, X, Y, size, age, escapeDistance, true)
      impact = [X, Y, age, 1 - ease(age * 0.55)]
    }
    if (waiting && cast === 1) {
      reflection(layer, X, Y, 0.63, (ctx) => {
        ctx.translate(0, bobY - Y)
        bobber(ctx, radius, rotation)
      })
      impact = [X, Y, pulse, (1 - ease(pulse)) * 0.85]
    }
    if (caught) {
      reflection(layer, pose.x, pose.surface, 0.45, (ctx) => {
        ctx.translate(0, pose.y - pose.surface)
        pose.paint(ctx)
      })
      impact = [X, Y, age, 1.3 * (1 - ease(age * 0.52))]
    }
    const punch = caught ? 0.225 * ease(age * 2) : 0
    const kick = caught ? 0.039 * sin(age * 21) * exp(-age * 4) : 0.013 * sin(t * 0.7)
    const pan = (spot - 0.5) * (waiting ? ease(age * 1.5) : 1 - ease(age * 1.5))
    seaPlate(
      view,
      art.bedok,
      layer,
      render,
      1.095 + 0.015 * sin(t * 0.49) + punch,
      pan,
      impact,
      kick,
      punch * 8,
    )
    if (caught) {
      landed(view, pose, age, spot)
      hint(chair ? 'Wah, a whole chair. Tap to cast again.' : 'A barramundi! Tap to cast again.')
      return
    }
    if (state === 'missed') {
      escapeWake(c, X, Y, size, age, escapeDistance, false)
      splash(c, X, Y, size * 0.23, age * 1.5)
    }
    const reach = waiting ? sin(PI * cast) : 0
    const bend = bite ? 0.066 + 0.072 * pull - 0.038 * rebound : 0.055 * reach + 0.012
    const [tipX, tipY] = rod(view, reach, bend, waiting ? mix(0.5, spot, cast) : 0.5)
    if (!waiting) {
      const endX = tipX + sin(t * 2.5) * size * 0.018
      const endY = tipY + size * 0.123
      bobAt(c, tipX, tipY, endX, endY, radius * 1.26, 0.13 * sin(t * 2.5))
      hint(state === 'ready' ? 'Tap the water to cast' : 'It got away! Tap to recast.')
      return
    }
    const bx = mix(tipX, X, cast)
    const by = mix(tipY + size * 0.123, bobY, cast) - sin(PI * cast) * h * 0.27
    if (cast === 1) {
      // A shape circling just beneath the float telegraphs the bite.
      c.save()
      c.translate(X + cos(age * 3.4) * size * 0.094, Y + size * (0.021 + sin(age * 3.4) * 0.022))
      c.scale(1, 0.45)
      c.rotate(1.25 + age * 3.4)
      c.globalAlpha = 0.3 * ease(age - 0.56)
      c.globalCompositeOperation = 'multiply'
      oval(c, 0, 0, size * 0.077, size * 0.023, '#274147')
      oval(c, -size * 0.078, size * 0.009 * sin(age * 21), size * 0.017, size * 0.023, '#274147')
      c.restore()
      splash(c, X, Y, size * 0.177, (age - 0.5) * 1.7)
      // The deeper face of the wave breaks the sun path behind the stem.
      // Leave the near ripples in sunlight as the float dips through them.
      c.save()
      c.translate(X, Y - radius * (0.83 + rebound * 0.47))
      c.scale(radius * (1 + 0.55 * pull), radius * (0.58 + 0.48 * pull))
      const trough = c.createRadialGradient(0, 0, 0.82, 0, 0, 6.6)
      trough.addColorStop(0, '#12424bea')
      trough.addColorStop(0.35, '#235d61a3')
      trough.addColorStop(0.69, '#3675713c')
      trough.addColorStop(1, '#123d4400')
      c.globalCompositeOperation = 'multiply'
      const shadow = 0.58 + 0.37 * ease((age - 1.55) * 3.4) + pull * 0.05
      c.globalAlpha = ease((age - 0.5) * 5) * shadow
      c.fillStyle = trough
      c.fillRect(-7, -7, 14, 14)
      c.restore()
      if (bite) {
        const tug = Math.round(start * 100) + Math.round(spot * 1000) + Math.floor(cycle)
        const side = (casts + Math.floor(cycle)) % 2 ? -1 : 1
        biteSpray(c, X, Y, radius, pulse, tug, side)
      }
      for (let i = 0; i < 3; i++) {
        const phase = fract((age - 0.5) * (bite ? 1.43 : 0.56) + i / 3)
        ring(c, X, Y, radius * 1.18 + size * phase * 0.15, (1 - phase) ** 2)
      }
    }
    const lip = cast === 1 && floatCrest(X, Y, radius, t, pull)
    c.save()
    if (lip) {
      // Cut the float and taut line together along the near lip of the wave.
      const mask = new Path2D(lip)
      mask.lineTo(w, Y)
      mask.lineTo(w, 0)
      mask.lineTo(0, 0)
      mask.lineTo(0, Y)
      c.clip(mask)
    }
    const sag = reach * size * 0.23 + (bite ? 0 : size * 0.044 * cast)
    bobAt(c, tipX, tipY, bx, by, radius * (1.26 - 0.26 * cast), rotation + reach * 3, sag)
    c.restore()
    if (lip) {
      c.save()
      const shine = c.createLinearGradient(X - 1.8 * radius, Y, X + 1.8 * radius, Y)
      for (let i = 0; i <= 20; i++) {
        const alpha = sin(PI * i / 20) ** 0.5 * ease(0.62 + 0.54 * sin(t * 5 + i * 0.85))
        shine.addColorStop(i / 20, 'rgba(255,248,201,' + alpha + ')')
      }
      c.lineJoin = 'round'
      c.lineWidth = radius * 0.24
      c.strokeStyle = '#0b333992'
      c.stroke(lip)
      c.lineWidth = radius * 0.107
      c.strokeStyle = shine
      c.stroke(lip)
      c.globalCompositeOperation = 'screen'
      c.globalAlpha = 0.39 + 0.54 * pull
      c.drawImage(seaFoam('sunset'), X - radius * 1.6, Y - radius * 0.42, radius * 3.2, radius * 0.72)
      c.restore()
    }
    hint(bite ? 'Quick, tap to reel in!' : 'Wait for the float to jump…')
  })
}

function bobAt(c, tipX, tipY, x, y, radius, rotation, sag = 0) {
  const stem = floatEye * radius
  const eyeX = x + stem * sin(rotation)
  const eyeY = y - stem * cos(rotation)
  // As the stem swings past the tip, take up the loop before it folds
  // back on itself in the narrow portrait cast.
  const slack = Math.min(sag, Math.abs(tipX - eyeX) + 0.5 * Math.abs(tipY - eyeY))
  line(c, tipX, tipY, eyeX, eyeY, slack)
  c.save()
  c.translate(x, y)
  bobber(c, radius, rotation)
  c.restore()
}

// Repaint the second launch at its own scale. Keep the planking and amber
// windows, with a jade gunwale and a sun-bleached canvas roof.
function distantLaunch() {
  const boat = canvas2d()
  boat.canvas.width = 305
  boat.canvas.height = 125
  boat.scale(0.5, 0.5)
  boat.drawImage(art.boat, 0, 0, 610, 250)
  boat.globalCompositeOperation = 'source-atop'
  boat.fillStyle = '#ffe7b7c9'
  boat.beginPath()
  boat.moveTo(50, 56)
  boat.lineTo(466, 27)
  boat.lineTo(468, 58)
  boat.lineTo(50, 82)
  boat.fill()
  boat.fillStyle = '#138786eb'
  boat.beginPath()
  boat.moveTo(0, 127)
  boat.quadraticCurveTo(180, 155, 410, 123)
  boat.lineTo(431, 148)
  boat.quadraticCurveTo(160, 189, 0, 156)
  boat.fill()
  boat.fillStyle = '#badbff26'
  boat.fillRect(0, 0, 610, 250)
  return boat.canvas
}

function ferry(ctx, height, heading, pitch, image = art.boat) {
  ctx.save()
  ctx.scale(heading, 1)
  ctx.rotate(pitch)
  sprite(ctx, image, 0, height * 0.124, height)
  glow(ctx, -height * 0.16, -height * 0.48, height * 0.42, '#ff952a', 0.25)
  ctx.restore()
}

// The water pass refracts the trail in the same coordinate space as the
// reflection. Older eddies drift outwards and the phosphorescence dies down.
function wakeTrail(layer, view, wake) {
  const { w, h, t } = view
  const size = Math.min(w, h)
  layer.save()
  layer.scale(1, 0.32)
  layer.globalCompositeOperation = 'lighter'
  for (const point of wake) {
    const age = t - point.born
    const x = w * point.u
    const y = (h * point.v) / 0.32
    const spread = size * (0.033 + age * 0.093)
    const alpha = (1 - age / 2.4) ** 2
    glow(layer, x, y, spread, '#00d8ff', 0.23 * alpha)
    for (let i = 0; i < 22; i++) {
      const n = i * 7.345 + point.born * 10
      const side = i % 2 ? 1 : -1
      const dx = (seed(n) - 0.5) * spread * 2
      const dy = side * spread * (0.5 + seed(n + 1))
      layer.globalAlpha = alpha * (0.37 + sin(n + t * 3) * 0.27)
      oval(
        layer,
        x + dx,
        y + dy,
        size * 0.014 * seed(n + 3),
        size * 0.007,
        i % 3 ? '#12fffb' : '#dcffff',
      )
    }
    layer.globalAlpha = 1
  }
  layer.restore()
}

// Clip the hull against the same moving contour that carries its foam.
function waterline(c, x, y, width, heading, t, power, pitch, paint) {
  const chop = (u) =>
    0.009 * sin(22 * u + t * 3.4) + 0.006 * sin(41 * u - t * 4.8) +
    0.003 * sin(87 * u + t * 6.5)
  c.save()
  const opacity = c.globalAlpha
  c.translate(x, y)
  c.save()
  c.beginPath()
  c.moveTo(-width * heading, -width)
  for (let i = 0; i <= 100; i++) {
    const u = i * 0.012 - 0.6
    c.lineTo(u * width * heading, chop(u) * width)
  }
  c.lineTo(width * heading, -width)
  c.clip()
  paint(c)
  c.restore()
  c.scale(heading * width, width)
  // A narrow, broken contact shadow separates the hull from the
  // brightest glints in the reflection without hiding the amber light.
  const shade = c.createLinearGradient(0, -0.01, 0, 0.049)
  shade.addColorStop(0, '#031720cc')
  shade.addColorStop(1, '#05233100')
  for (let i = 0; i < 20; i++) {
    const u = i / 22 - 0.46
    c.globalAlpha = opacity * (0.53 + 0.31 * sin(u * 32 + t * 5))
    oval(c, u, chop(u) + 0.014, 0.078, 0.023, shade)
  }
  c.globalCompositeOperation = 'screen'
  const bow = 0.407 - pitch * 0.27
  const surge = 0.23 + power * (0.7 + 0.15 * sin(t * 9))
  const foam = seaFoam()
  for (let i = 0; i < 26; i++) {
    const age = fract(seed(i) + t * (0.28 + 0.45 * seed(i + 2)))
    const crest = Math.abs(1 - age * 2) ** 3
    const x = bow - 0.95 * age
    const y = chop(x) + sin(t * 5 + i) * 0.006 - crest * 0.016
    // Foam gathers at the bow and stern. Between them only the high
    // points of the moving waterline brush up white against the hull.
    const breaking = ease(0.42 - 38 * chop(x) + 0.21 * sin(29 * x + t * 4))
    const span = (0.042 + seed(i + 6) * 0.11) * (0.8 + 0.65 * crest)
    const height = 0.016 + (0.009 + 0.027 * seed(i + 7) + crest * 0.065) * surge
    c.globalAlpha = opacity * mix(0.05 + breaking * 0.44, 1, crest) * sin(PI * age) ** 0.38
    c.drawImage(foam, x - span / 2, y - height * 0.76, span, height)
  }
  c.save()
  c.transform(1, 0, -0.58, 1, bow, 0)
  c.globalAlpha = opacity * surge * 0.86
  c.drawImage(spraySheet, -0.109, -0.092 * surge, 0.154, 0.101 * surge)
  c.restore()
  c.lineCap = 'round'
  for (let i = 0; i < 96; i++) {
    const age = fract(seed(i) + t * (1.1 + seed(i + 1)))
    const spray = i < 41
    const x = spray ? bow + age * (seed(i + 6) - 0.6) * 0.17 : bow - age * 0.97
    const y = chop(x) + (seed(i + 5) - 0.4) * 0.03 -
      (spray ? sin(age * PI) * surge * seed(i + 8) * 0.097 : 0)
    c.globalAlpha = opacity * (0.22 + seed(i + 2) * 0.71) * sin(PI * age) * surge
    if (!spray) c.globalAlpha *= ease(0.5 - 32 * chop(x))
    c.lineWidth = 0.002 + seed(i + 3) * 0.005
    c.strokeStyle = i % 3 ? '#d6ffff' : '#73e9f8'
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x - (spray ? 0.002 : 0.024 * seed(i + 7)), y + 0.006 * (age - 0.5))
    c.stroke()
  }
  c.restore()
}

function beacon(ctx, height, t) {
  const light = (0.5 + 0.5 * sin(t * 4.6)) ** 2
  const buoy = art.lightBuoy
  const width = height * buoy.width / buoy.height
  ctx.save()
  ctx.translate(0, height * 0.047)
  ctx.rotate(0.038 * sin(t * 2.9))
  const y = -height * 0.897
  const shade = ctx.createRadialGradient(0, y, 0, 0, y, height * 0.64)
  shade.addColorStop(0, '#111629ed')
  shade.addColorStop(0.36, '#1116299e')
  shade.addColorStop(1, '#11162900')
  oval(ctx, 0, y, height * 0.64, height * 0.64, shade)
  glow(ctx, 0, y, height * 1.19, '#ff5709', 0.13 + 0.18 * light)
  glow(ctx, 0, y, height * 0.43, '#ff8e12', 0.49 + 0.39 * light)
  ctx.save()
  ctx.translate(-width / 2, -height)
  ctx.scale(width / buoy.width, height / buoy.height)
  ctx.drawImage(buoy, 0, 0)
  // Keep the ironwork legible over the moon path at phone sizes.
  ctx.strokeStyle = '#201523e6'
  ctx.lineWidth = Math.max(9, 1.35 * buoy.height / height)
  ctx.beginPath()
  for (const x of [55, 108, 141, 196]) {
    ctx.moveTo(x, 131)
    ctx.lineTo(x, 320)
  }
  for (const y of [131, 227, 320]) {
    ctx.moveTo(52, y)
    ctx.lineTo(199, y)
  }
  ctx.stroke()
  // Enamel hood and rim silhouette the flashing lens against moonlight.
  oval(ctx, 125, 15, 58, 12, '#241626')
  oval(ctx, 125, 93, 46, 10, '#301a21')
  oval(ctx, 125, 52, 22, 30, '#ffb51c')
  oval(ctx, 125, 52, 13, 26, '#fffed7')
  ctx.restore()
  glow(ctx, 0, y, height * 0.158, '#fff783', 0.65 + light * 0.35)
  ctx.translate(0, y)
  ctx.scale(1, 0.033)
  glow(ctx, 0, 0, height * (1.13 + light), '#ffbf71', 0.25 + 0.32 * light)
  ctx.restore()
}

// The spray falls back almost immediately, but the patch of aerated water
// keeps spreading under the leap. Paint it into the refracted water pass.
function churn(layer, x, y, span, age) {
  if (age < 0 || age >= 2.8) return
  const opacity = ease(age * 4) * (1 - ease((age - 0.66) / 2.14))
  const width = span * (0.52 + 0.28 * age)
  layer.save()
  layer.translate(x, y)
  layer.scale(1, 0.19)
  glow(layer, 0, 0, width * 0.59, '#56e3ff', opacity * 0.43)
  const foam = seaFoam()
  for (let i = 0; i < 21; i++) {
    const u = seed(i) - 0.5
    const v = seed(i + 8) - 0.5
    const f = fract(age * 1.3 + seed(i + 4))
    const size = width * (0.13 + seed(i + 11) * 0.39)
    layer.globalAlpha = opacity * (1 - Math.abs(u)) * sin(PI * f)
    layer.drawImage(
      foam,
      width * u - size / 2,
      width * v * 0.51 - size * 0.44,
      size,
      size * (0.72 - 0.47 * f),
    )
  }
  layer.restore()
  ring(layer, x, y, width * 0.58, opacity * 0.74)
}

// Strips along the chin, belly, pectoral fins and flukes, in sprite space.
const runoff = [
  [0.08, 0.19, 0.16, 0.27], [0.17, 0.28, 0.27, 0.4],
  [0.36, 0.45, 0.53, 0.52], [0.56, 0.51, 0.75, 0.56],
  [0.38, 0.8, 0.425, 0.87], [0.55, 0.55, 0.603, 0.615],
  [0.798, 0.96, 0.87, 0.825], [0.89, 0.765, 0.969, 0.82],
]

// A scalloped lip rolls off each fluke. Follow its edge in sprite space
// so the sheet stays attached even as the tail flexes, then shed beads
// from the longer lobes as the thin film breaks apart.
function flukeWater(c, project, strip, age, flow, far) {
  const [a, b, endA, endB] = strip
  const wind = 0.24 + 0.19 * sin(age * 4) + (far ? 0.15 : 0)
  const phase = age * 8 + (far ? 2 : 0)
  for (let i = 0; i < 32; i++) {
    const u = i / 32
    const [x, y] = project(mix(a, endA, u), mix(b, endB, u))
    const [nx, ny] = project(mix(a, endA, u + 1 / 32), mix(b, endB, u + 1 / 32))
    const lobe = ease(0.54 + 0.39 * sin(13 * u + phase) + 0.17 * cos(31 * u - phase))
    const body = flow * sin(PI * u) ** 0.5 * (0.19 + 0.81 * lobe)
    const fall = body * (0.061 + 0.086 * seed(i + 19))
    const curl = 0.023 * body * cos(7 * u + phase * 0.73)
    const dx = wind * fall + curl
    c.fillStyle = i % 4 ? '#a7deed' : '#fff6dc'
    c.globalAlpha = body * (0.32 + 0.49 * seed(i + 31))
    c.beginPath()
    c.moveTo(x, y - 0.004)
    c.lineTo(nx, ny - 0.004)
    c.quadraticCurveTo(nx + dx * 0.47, ny + fall * 0.25, nx + dx, ny + fall)
    c.quadraticCurveTo(x + dx * 0.47, y + fall * 0.25, x, y - 0.004)
    c.fill()
    for (let j = 0; j < 3; j++) {
      const n = i + j * 41
      const f = fract(seed(n + 11) + age * (1.8 + seed(n)))
      const vx = wind * 0.25 + 0.13 * (seed(n + 24) - 0.5)
      const r = (0.0016 + 0.003 * seed(n + 6) ** 3) * (1 - 0.57 * f)
      c.globalAlpha = flow * (0.51 + 0.49 * lobe) * (1 - ease(f))
      oval(c, x + dx + f * vx, y + fall + f * (0.059 + f * 0.35),
        r, r * (1.15 + 1.7 * f), '#e5fcff', -Math.atan2(vx, 0.059 + f * 0.7))
    }
  }
}

function peelingWater(c, span, age, rise, project) {
  const flow = rise * (1 - ease((age - 1.12) / 1.6))
  if (!flow) return
  c.save()
  c.scale(span, span)
  c.globalCompositeOperation = 'screen'
  const mist = (sprayCloud ??= sprayTuft())
  for (let i = 0; i < runoff.length; i++) {
    if (i >= 6) {
      flukeWater(c, project, runoff[i], age, flow, i === 7)
      continue
    }
    const [a, b, endA, endB] = runoff[i]
    const belly = i === 2 || i === 3
    const count = belly ? 7 : 4
    for (let j = 0; j < count; j++) {
      const n = i * 29 + j
      const u = (j + seed(n) * 0.92) / count
      const [x, y] = project(mix(a, endA, u), mix(b, endB, u))
      const pulse = 0.5 + 0.5 * sin(age * 7 + u * 12 + i)
      const volume = flow * (0.33 + 0.49 * pulse + 0.41 * seed(n + 3))
      const fall = (belly ? 0.15 : 0.096) * volume
      const drift = 0.29 + 0.24 * cos(i + age * 4) +
        0.31 * (seed(n + 1) - 0.5)
      const width = (0.005 + seed(n + 5) * 0.013) * volume
      c.save()
      c.translate(x, y)
      c.globalAlpha = 0.64 * volume
      c.transform(1, 0, drift, 1, 0, 0)
      c.drawImage(mist, -0.056, -fall * 0.43, 0.112, fall * 1.62)
      // The bright rim forks and thins as gravity pulls it apart.
      for (let k = 0; k < 3; k++) {
        const length = fall * (0.39 + 0.69 * seed(n + k + 11))
        const bend = length * (0.18 + 0.39 * sin(n + age * 5) + (k - 1) * 0.23)
        const r = width * (k ? 0.31 : 1)
        const end = bend * 0.29
        c.globalAlpha = (k ? 0.76 : 0.48) * volume
        c.fillStyle = k ? '#ddf7ff' : '#7dbed4'
        c.beginPath()
        c.moveTo(-r, -0.006)
        c.quadraticCurveTo(bend - r * 0.52, length * 0.24, end, length)
        c.quadraticCurveTo(bend + r * 0.52, length * 0.24, r, -0.006)
        c.fill()
        const f = fract(age * 3.3 + seed(n + k + 7))
        c.globalAlpha = clamp(volume * (1 - f))
        oval(c, end - f * bend * 0.82, length + f * 0.021 + 0.084 * f * f,
          0.0016, 0.002 + 0.004 * (1 - f), '#e3faff', -drift)
      }
      c.restore()
    }
  }
  c.restore()
}

// The front of the wave throws spray outwards. Stagger and feather
// the inner jets where the spray passes in front of the flipper.
function surge(c, x, y, span, age, side) {
  if (age <= 0 || age >= 1.76) return
  const foam = seaFoam()
  const tuft = (sprayCloud ??= sprayTuft())
  c.save()
  c.translate(x, y)
  c.scale(side * span, span)
  // Spokes of the fan start together and separate at different speeds.
  // Shear each tuft in the direction of travel to keep the base dense.
  for (let i = 0; i < 19; i++) {
    const n = i + side * 63
    const f = (age - 0.18 * seed(n + 2)) / (0.83 + 0.75 * seed(n + 11))
    if (f <= 0 || f >= 1) continue
    const lift = sin(PI * f ** 0.56)
    const u = i / 18
    const height = (0.27 + 0.74 * seed(n) ** 2) * (1 - 0.46 * u) * lift
    const width = (0.085 + seed(n + 1) * 0.24) * (0.83 + f)
    const dx = (u - 0.4) * (0.21 + f * 0.56) + (seed(n + 5) - 0.5) * 0.13
    const dy = 0.027 * (seed(n + 3) - 0.28)
    const opacity = lift * (0.21 + 0.79 * ease(u * 3.9))
    c.save()
    c.transform(1, 0, -0.19 - u * 0.66 + 0.32 * (seed(n + 9) - 0.5), 1, dx, dy)
    c.globalAlpha = opacity * 0.49
    c.drawImage(foam, -width * 0.63, -height * 0.51, width * 1.3, height * 0.56)
    c.globalCompositeOperation = 'screen'
    for (let j = 0; j < 4; j++) {
      const curl = (j / 3) ** 2
      const r = width * (1.36 - curl * 0.58)
      c.globalAlpha = opacity * (0.62 - 0.29 * curl)
      c.drawImage(tuft, -r * 0.5 + curl * width * (seed(n + 6) - f),
        -height * (0.49 + j * 0.18), r, height * (0.62 - 0.16 * curl))
    }
    c.restore()
  }
  c.restore()
}

function landingSwell(c, x, y, span, age) {
  if (age <= 0 || age >= 2.38) return
  // An advancing crest curls around the impact crater. The shaded
  // leading face gives way to broken lace as the wave flattens out.
  const spread = Math.sqrt(age + 0.15)
  const strength = ease(age * 5) * (1 - ease((age - 0.42) / 1.96))
  const foam = seaFoam()
  c.save()
  c.translate(x, y)
  c.scale(span, span)
  for (let i = 0; i < 88; i++) {
    // Angular spacing sweeps the shoulders back around the crater. Leave
    // channels of dark water between crests and strand foam behind them.
    const angle = ((i + seed(i)) / 88 - 0.5) * 3.52
    const u = sin(angle)
    const current = 0.46 + 0.38 * sin(13 * angle + age * 1.6) +
      0.24 * cos(29 * angle - age * 2.5) + 0.24 * seed(i + 2)
    const crest = ease(current - age * 0.21)
    const radius = spread * (1 + 0.068 * sin(6 * angle + age) - 0.19 * seed(i + 9) ** 3)
    const dx = 1.13 * radius * u - 0.11 * spread
    const dy = 0.267 * radius * cos(angle) + 0.041 * (seed(i + 3) - 0.5)
    const width = 0.074 + 0.19 * seed(i)
    const height = (0.044 + 0.14 * seed(i + 4)) * strength * (0.42 + 0.64 * crest)
    const alpha = (0.63 - 0.18 * u) * strength * ease(1.76 - Math.abs(angle)) *
      (0.12 + 0.88 * crest)
    c.save()
    c.translate(dx, dy)
    c.rotate(-u * 0.36 + 0.14 * sin(angle * 17 + age))
    c.globalAlpha = alpha
    const face = c.createLinearGradient(0, -height * 0.56, 0, height * 0.29)
    face.addColorStop(0, '#65dfed00')
    face.addColorStop(0.32, '#49bbc9a1')
    face.addColorStop(0.67, '#032438b5')
    face.addColorStop(1, '#03243800')
    oval(c, 0, -height * 0.12, width * 0.51, height * 0.43, face)
    c.globalAlpha = alpha * 1.26
    c.drawImage(foam, -width / 2, -height * 0.94, width, height * 0.72)
    c.drawImage(foam, -width * 0.68, -height * 0.54, width * 1.3, height * 0.44)
    c.globalAlpha = strength * (0.11 + 0.38 * crest)
    c.drawImage(foam, -width * 0.91, -0.03 - seed(i + 5) * 0.094 * spread,
      width * 1.55, height * 0.32)
    c.restore()
  }
  c.restore()
}

// Below the belly the two pectoral fins are separated by transparent
// space. Sweep them independently from their roots, lagging the body roll.
function whaleFins(ctx, span, sweep) {
  const image = art.whale
  const height = span * 0.526
  ctx.drawImage(image, 0, 0, image.width * 0.64, image.height * 0.52,
    0, 0, span * 0.64 + 0.75, height * 0.52 + 0.75)
  for (const [x, width] of [[0, 0.45], [0.45, 0.19]]) {
    for (let i = 0; i < 24; i++) {
      const y = 0.52 + i * 0.02
      const dx = sweep(x, y)
      const shear = (sweep(x, y + 0.02) - dx) / (height * 0.02)
      ctx.save()
      ctx.translate(x * span + dx, y * height)
      ctx.transform(1, 0, shear, 1, 0, 0)
      ctx.drawImage(image, x * image.width, y * image.height, width * image.width,
        0.02 * image.height, 0, 0, width * span + 0.75, height * 0.02 + 0.75)
      ctx.restore()
    }
  }
}

function breach(view, layer, age, level, track) {
  if (age < 0 || age > 4.7) return
  const { w, h } = view
  const size = Math.min(w, h)
  const u = clamp(age / 3.15)
  const rise = 4 * u * (1 - u)
  const span = size * 0.618
  // In portrait launch left of the final lantern, then follow the
  // whale west so the landing and its reflection stay inside the frame.
  const launch = -track.portrait * size * 0.207
  const center = w * 0.5 + track.shift
  const x = center + span * (0.53 - 1.06 * u) + launch * (1 - ease(u * 2))
  // Use the extra sky in a tall crop to silhouette the fins against
  // the moon. Meet the original descent as the flukes touch down.
  const clearance = mix(0.071, 0.158, ease((h / w - 0.72) / 1.16))
  const arc = ease((age - 0.18) / 1.28) * (1 - ease((age - 1.46) / 0.74))
  const plunge = ease((age - 1.79) / 0.55) * (1 - ease((age - 2.315) / 0.54))
  const y = level + span * (0.555 - 0.885 * rise + 0.115 * plunge) - h * clearance * arc
  const angle = 0.92 - u * 1.52
  const scale = 1 - 0.13 * sin(u * PI)
  const sweep = (a, b) => {
    if (a < 0.45) {
      const reach = clamp((b - 0.52) / 0.39)
      return span * 0.125 * sin(age * 3.8 - 0.48 * reach) * reach ** 1.35
    }
    return span * 0.046 * sin(age * 3.8 - 1.2) * ease((b - 0.56) / 0.09)
  }
  const tail = (f) => span * (
    0.104 * ease(f / 0.79) * sin(age * 3.9 - f) +
    0.078 * ease((f - 0.49) / 0.51) * sin(age * 4.2 - 1.75)
  )
  function project(a, b) {
    const dx = a - 0.5 + (a < 0.64 ? sweep(a, b) / span : 0)
    const dy = ((b - 0.5) * 0.526 + tail(clamp((a - 0.64) / 0.36)) / span) * scale
    return [
      x / span + dx * cos(angle) - dy * sin(angle),
      y / span + dy * cos(angle) + dx * sin(angle),
    ]
  }
  function paint(ctx) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(1, scale)
    ctx.translate(-span * 0.5, -span * 0.263)
    whaleFins(ctx, span, sweep)
    flexTail(ctx, art.whale, 0.64, span, span * 0.526, tail)
    ctx.restore()
  }
  reflection(layer, 0, level, 0.64, (ctx) => {
    ctx.translate(0, -level)
    paint(ctx)
  })
  const takeoff = center + span * 0.42 + launch
  const landing = center - span * 0.42
  // The flukes skim the water first, followed by the far fin, then
  // the belly. Follow the point of entry up the tail as it disappears.
  const flukes = age - 2.04
  const fin = age - 2.11
  const impact = age - 2.31
  const bowWave = impact + 0.145
  const [tailX] = project(0.87 - 0.27 * ease(flukes / 0.64), 0.63)
  const [finX] = project(0.36, 0.74)
  const tailWake = center + span * 0.17
  churn(layer, takeoff, level, span, age - 0.1)
  churn(layer, tailWake, level, span * 0.56, flukes)
  churn(layer, landing, level, span * 1.18, bowWave)
  landingSwell(layer, landing, level, span, bowWave)
  return (c) => {
    c.save()
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(w, 0)
    c.lineTo(w, level)
    for (let i = 64; i >= -64; i--) {
      const chop = sin(i * 0.51 - age * 8) + 0.43 * sin(i * 2.4 + age * 13)
      c.lineTo(x + i * span * 0.01, level + 0.006 * span * chop)
    }
    c.lineTo(0, level)
    c.clip()
    peelingWater(c, span, age, rise, project)
    paint(c)
    // Strands cling to the rotating animal, then break up into silver rain.
    c.globalCompositeOperation = 'screen'
    for (let i = 0; i < 270; i++) {
      const [a, b, endA, endB] = runoff[i % runoff.length]
      const along = seed(i + 34)
      const [ox, oy] = project(mix(a, endA, along), mix(b, endB, along))
      const fall = fract(seed(i) + age * (1.1 + seed(i + 3) * 0.76))
      const drift = (seed(i + 9) - 0.22) * 0.25
      const px = span * (ox + drift * fall)
      const py = span * (oy + fall * (0.05 + 0.4 * fall))
      const r = span * (0.0009 + 0.0027 * seed(i + 23) ** 2)
      const stretch = 1 + 5 * seed(i + 8) * (1 - fall) ** 5
      c.globalAlpha = rise * (1 - fall * 0.74) * (0.27 + seed(i + 12) * 0.68)
      oval(c, px, py, r, r * stretch, i % 3 ? '#e0faff' : '#fff0d3', -drift / (0.2 + fall))
    }
    c.restore()
    splash(c, takeoff, level, span * 0.85, (age - 0.08) * 0.69)
    froth(c, takeoff, level, span * 0.68, span * 0.095, age,
      ease(age * 5) * (1 - ease((age - 0.75) * 1.8)))
    froth(c, tailX * span, level, span * 0.4, span * 0.085, age,
      ease(flukes * 9) * (1 - ease((flukes - 0.4) * 2)))
    froth(c, finX * span, level, span * 0.34, span * 0.068, age,
      ease(fin * 9) * (1 - ease(fin * 2)))
    froth(c, landing, level, span * 1.04, span * 0.087, age,
      ease((impact + 0.045) * 9) * (1 - ease(impact)))
    surge(c, tailWake, level, span * 0.46, flukes, 1)
    surge(c, landing - span * 0.16, level, span, bowWave, -1)
    surge(c, landing + span * 0.29, level, span * 0.8, impact - 0.036, 1)
    splash(c, landing - span * 0.16, level, span * 1.38, bowWave * 0.79, false, -1)
    splash(c, landing + span * 0.24, level, span, (impact - 0.036) * 0.87, true, 1)
  }
}

// Leave the lantern's heat on the water as the cage dissolves. The same
// refraction pass that breaks up the hull reflection catches these glints.
function lanternEcho(c, x, y, size, age) {
  const fade = 1 - ease(age / 1.12)
  const radius = size * (0.064 + 0.135 * (1 - exp(-age * 3.7)))
  c.save()
  c.translate(x, y)
  c.scale(1, 0.24)
  glow(c, 0, 0, radius * 1.42, '#ff7819', 0.81 * fade)
  glow(c, 0, 0, radius * 0.46, '#ffe98c', fade)
  for (let i = 0; i < 52; i++) {
    const a = tau * seed(i)
    const r = radius * (0.63 + 0.33 * seed(i + 7))
    c.globalAlpha = fade * (0.52 + 0.45 * sin(i + age * 9))
    oval(c, cos(a) * r, sin(a) * r, radius * (0.025 + seed(i + 8) * 0.13),
      size * 0.005, i % 4 ? '#ffdb76' : '#afffff', -cos(a) * 0.44)
  }
  c.restore()
}

// A glint of lantern gold among the cool sparks of the wake. Stagger
// the flash so the first few frames resolve into individual lights.
function lanternSparks(c, x, surface, size, age, height) {
  const y = surface - height
  const f = age / 1.6
  const burst = 1 - (1 - f) ** 3
  const fade = (1 - f) ** 1.4
  // Carry embers from the vanished beacon up past the gunwale to
  // connect the burst above the roof with its reflection below.
  for (let i = 0; i < 24; i++) {
    const u = (age - 0.47 * seed(i)) / (0.29 + 0.24 * seed(i + 8))
    if (u <= 0 || u >= 1) continue
    const px = x + size * (0.04 + 0.074 * u) * (seed(i + 27) - 0.5)
    const py = surface - u * (height + size * 0.093)
    const r = size * 0.0023 * sin(PI * u) * fade
    glow(c, px, py, r * 6.4, i % 3 ? '#ff9b25' : '#45edff', 0.67 * fade)
    oval(c, px, py, r, r * 2.26, '#fff6c3')
  }
  glow(c, x, y, size * 0.15, '#ffad3c', 0.43 * fade)
  for (let i = 0; i < 52; i++) {
    const flash = fade * ease((age - seed(i + 8) * 0.126) * 15)
    if (!flash) continue
    const drift = (seed(i) - 0.5) * (0.042 + 0.46 * burst)
    const lift = (0.12 + 0.44 * seed(i + 3)) * burst - 0.084 * f * f
    const px = x + size * drift
    const py = y - size * lift
    const glint = (0.5 + 0.5 * sin(age * 13 + i * 17)) ** 4
    const r = size * (0.0018 + 0.0027 * glint) * flash
    const color = i % 3 ? '#42e9ff' : '#ffac38'
    glow(c, px, py, r * 4.4, color, flash * (0.22 + 0.7 * glint))
    oval(c, px, py, r * 0.67, r * (1 + 2 * glint), '#fffadf', drift * 2)
    if (glint > 0.5) oval(c, px, py, r * 2 * glint, r * 0.41, '#fffada', drift * 2)
  }
}

export function sailing() {
  const launch = distantLaunch()
  let followingLight = false
  let buoy, pickup
  let boatX = 0.38,
    boatY = 0.8,
    course = 0,
    heading = 1
  let power = 0,
    turn = 0,
    pan = 0,
    lastLight = -4
  const markers = [
    [0.74, 0.67],
    [0.25, 0.7],
    [0.6, 0.83],
    [0.13, 0.78],
    [0.82, 0.66],
  ]
  const wake = []
  return scene(art.ubin, (view, layer, render) => {
    const { c, w, h, t, x, y, held, dt, hint, tone } = view
    const size = Math.min(w, h)
    const heightAt = (v) => size * (v - 0.32) * 0.405
    const widthAt = (v) => (heightAt(v) * art.boat.width) / art.boat.height
    const portrait = ease((h / w - 0.72) * 3.4)
    const clearance = (v) => Math.max(0.05, widthAt(v) / (2 * w) + 0.012 + portrait * 0.052)
    markers[3][0] = Math.max(0.13, clearance(markers[3][1]) + 0.012)
    markers[4][0] = Math.min(0.82, 1 - clearance(markers[4][1]) - 0.012)
    const lightHeight = Math.max(43, size * 0.12)
    const target = markers[course]
    // Remember a tap even when it lands between frames. A drag away
    // from the glowing cage immediately returns steering to the pointer.
    if (view.pressed || held) {
      followingLight =
        !!target &&
        Math.abs(x - target[0] * w) < Math.max(24, lightHeight * 0.43) &&
        y >= target[1] * h - Math.max(lightHeight * 1.65, heightAt(target[1]) * 1.22) &&
        y <= target[1] * h + size * 0.056
    }
    const inset = clearance(boatY)
    const coast = 0.65 + Math.max(0, 0.45 - boatX) * 0.28
    const aimX = followingLight ? target[0] : x / w
    const aimY = followingLight ? target[1] : y / h
    const steering = held || followingLight
    const dx = steering ? clamp(aimX, inset, 1 - inset) - boatX : 0
    const dy = steering ? clamp(aimY, coast, 0.88) - boatY : 0
    const moving = Math.abs(dx) + Math.abs(dy) > 0.006
    if (Math.abs(dx) > 0.015 && Math.sign(dx) !== heading) {
      heading = Math.sign(dx)
      turn = 1
    }
    boatY += clamp(dy, -dt * 0.22, dt * 0.22)
    boatX = clamp(boatX + clamp(dx, -dt * 0.29, dt * 0.29), clearance(boatY), 1 - clearance(boatY))
    power = mix(power, moving ? 1 : 0, 1 - exp(-dt * 5))
    pan = mix(pan, boatX - 0.5, 1 - exp(-dt * 2))
    turn *= exp(-dt * 6)
    if (course < markers.length) {
      const [u, v] = markers[course]
      if (Math.hypot((u - boatX) * w, (v - boatY) * h) < size * 0.075) {
        followingLight = false
        pickup = buoy ?? [u, v]
        buoy = undefined
        course++
        tone?.(320 + course * 55, 880 + course * 160, 0.64)
        lastLight = t
      }
    }

    const final = course === markers.length
    const since = t - lastLight
    const pitch = sin(3 * t) * 0.029 + sin(t * 5.39) * 0.012 - 0.038 * power
    const height = heightAt(boatY)
    const width = widthAt(boatY)
    const bx = w * boatX
    const by = h * boatY + size * (0.006 * sin(t * 3.18) + 0.004 * cos(t * 5.3))
    const face = heading * (1 - 0.48 * turn)
    if (moving && (!wake.length || t - wake[wake.length - 1].born >= 0.036)) {
      wake.push({ u: boatX - (face * 0.33 * width) / w, v: boatY, born: t })
    }
    while (wake.length && t - wake[0].born >= 2.4) wake.shift()
    layer.clearRect(0, 0, w, h)
    const paintBoat = (ctx) => ferry(ctx, height, face, pitch)
    const level = h * 0.598 + 0.008 * h * sin(t * 1.12)
    // Start the first breach on the fifth pickup, even on a slow crossing.
    const age = final ? since % 17 : -1
    // The distant ferry crosses between leaps, leaving the splash zone
    // clear. Fade its current crossing if a collection triggers a new leap.
    const interrupted = final && since < 0.65
    const cycle = final && !interrupted ? 17 : 22
    const crossing = final && !interrupted ? age : (t + 14) % 22
    const farX = (1.14 - 1.28 * ((crossing - 4.8) / (cycle - 4.8))) * w
    const farY = level + size * 0.023
    const farHeight = size * 0.046
    const farPitch = sin(t * 4) * 0.032
    const far = (ctx) => ferry(ctx, farHeight, -1, farPitch, launch)
    const farAlpha = crossing < 4.8 ? 0 : 1 - (interrupted ? ease(since / 0.65) : 0)
    if (farAlpha) reflection(layer, farX, farY, 0.72 * farAlpha, far)
    const follow = portrait * ease((age - 1.38) / 1.12) * (1 - ease((age - 3.44) / 1.85))
    const whale = breach(view, layer, age, level, { portrait, shift: size * follow * 0.176 })
    let lightX, lightY
    const paintLight = (ctx) => beacon(ctx, lightHeight, t)
    reflection(layer, bx, by, 0.79, paintBoat)
    if (!final) {
      lightX = markers[course][0] * w
      lightY = markers[course][1] * h + sin(t * 3) * size * 0.006
      // The bow wave pushes the drum out and towards the camera. Keep
      // the entire cage within tapping distance and below the cabin roof.
      const alongside = ease((width * 0.68 - Math.abs(lightX - bx)) / (size * 0.09))
      const near = alongside * ease(1 - Math.abs(lightY - by) / (size * 0.12))
      lightX += clamp((lightX - bx) * 0.34, -size * 0.026, size * 0.026) * near
      const foreground = (1 - portrait) * ease((0.73 - markers[course][1]) / 0.06)
      lightY += size * mix(0.031 * foreground, 0.047, near)
      buoy = [lightX / w, lightY / h]
      reflection(layer, lightX, lightY, 0.82, paintLight)
    }
    wakeTrail(layer, view, wake)
    const collecting = since >= 0 && since < 1.6
    const pulse = collecting
      ? [pickup[0] * w, pickup[1] * h, since, 1 - ease(since / 1.6)]
      : [bx, by, 0.19, 0.22 * power]
    if (collecting && since < 1.12) lanternEcho(layer, pulse[0], pulse[1], size, since)
    const zoom = 1.082 + 0.014 * sin(t * 0.44) + (final ? 0.095 * ease(since / 3) : 0)
    seaPlate(view, art.ubin, layer, render, zoom, pan - follow * 0.31, pulse)
    if (farAlpha) {
      c.save()
      c.globalAlpha = farAlpha
      c.translate(farX, farY)
      waterline(c, 0, 0, farHeight * 2.44, -1, t, 0.6, farPitch, far)
      c.restore()
    }
    whale?.(c)
    function drawTarget() {
      c.save()
      c.translate(lightX, lightY)
      c.save()
      c.scale(1, 0.24)
      glow(c, 0, 0, lightHeight * 0.85, '#ff932e', 0.63)
      c.restore()
      paintLight(c)
      c.restore()
      froth(c, lightX, lightY, lightHeight * 0.89, lightHeight * 0.085, t, 0.58)
      ring(
        c,
        lightX,
        lightY,
        lightHeight * (0.31 + 0.48 * fract(t * 0.83)),
        0.45 * (1 - fract(t * 0.83)),
      )
    }
    if (!final && lightY < by) drawTarget()
    waterline(c, bx, by, width, face, t, power, pitch, paintBoat)
    if (!final && lightY >= by) drawTarget()
    if (collecting) {
      const [x, y] = pulse
      const roof = heightAt(y / h) * 0.96
      lanternSparks(c, x, y, size, since, Math.max(lightHeight * 0.85, roof))
    }
    hint(
      final ? 'Made it to Ubin. Stay for a swim?' : course + ' / 5  ·  Tap a light or hold to steer',
    )
  })
}
