import * as T from './coast/vendor/three.module.min.js'
import { art, clamp, mix, oval, tau } from './canvas.js'

const destinations = [
  'Kopi O',
  'The whirlpool',
  'Old Airport Road',
  'Marina Bay',
  'Singapore',
  'Beyond',
]
const lens = 1.12
const magnification = 5.6
const random = (a, b) => mix(a, b, Math.random())

function printPlate(photo) {
  const plate = document.createElement('canvas')
  plate.width = photo.width
  plate.height = photo.height
  const c = plate.getContext('2d')
  c.drawImage(photo, 0, 0)
  return c
}

// Re-letter the sloping menu strip above the hanging birds in Chai Chee's stall.
function chickenRice() {
  const c = printPlate(art.hawker)
  c.transform(1, 0.39, -0.16, 1, 409, 355)
  const amber = c.createLinearGradient(0, 0, 124, 0)
  amber.addColorStop(0, '#f8b562')
  amber.addColorStop(0.4, '#ffcc80')
  amber.addColorStop(1, '#ffc36d')
  c.fillStyle = amber
  c.fillRect(-3, -3, 131, 29)
  c.font = 'bold 29px sans-serif'
  c.scale(123 / c.measureText('CHICKEN RICE').width, 1)
  c.strokeStyle = '#fff0c9'
  c.lineWidth = 3
  c.strokeText('CHICKEN RICE', 0, 22)
  c.fillStyle = '#46425b'
  c.fillText('CHICKEN RICE', 0, 22)
  return c.canvas
}

// Pin the fine dust to the spiral arms so it rolls and magnifies with the plate.
function starField() {
  const c = printPlate(art.kopiGalaxy)
  const { width, height } = c.canvas
  c.translate(width / 2, height / 2)
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 1800; i++) {
    const angle = i * 2.4
    const r = height * random(0.03, 0.32)
    const size = random(0.28, 0.92)
    const x = Math.cos(angle) * r
    const y = Math.sin(angle) * r
    c.globalAlpha = random(0.21, 0.86) * (1 - T.MathUtils.smoothstep(r / height, 0.17, 0.32))
    oval(c, x, y, size, size, i % 5 ? '#ffde9c' : '#83d6ff')
    if (i % 29 === 0) glint(c, x, y, size * 6)
  }
  return c.canvas
}

// A continuous travelling matte. Both photographs move through the same lens
// at a fixed zoom ratio. Coordinates are in picture heights, with +y down.
const diveShader = /* glsl */ `
  varying vec2 screen;
  uniform sampler2D front, back;
  uniform float aspect, film, phase, scale, ratio, clock, rush;
  uniform int scene, nextScene;
  uniform vec2 tilt;

  mat2 turn(float angle) {
    float s = sin(angle), c = cos(angle);
    return mat2(c,s,-s,c);
  }

  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x+q.y)*q.z);
  }

  float noise(vec2 v) {
    vec2 p = floor(v);
    vec2 f = fract(v);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(p),hash(p+vec2(1,0)),f.x),
               mix(hash(p+vec2(0,1)),hash(p+vec2(1)),f.x),f.y);
  }

  // Focus follows the distant end of the aisle and then the slot between
  // towers. Pin each optical axis before bringing in the next shot.
  vec2 target(int id) {
    if (id==2) return vec2(0.,-.085);
    if (id==3) return vec2(.092,-.122);
    if (id==4) return vec2(.033,.044);
    return vec2(0.);
  }

  vec4 expose(sampler2D photo, int id, vec2 p, float age, float edge) {
    float d = length(p);
    float travel = smoothstep(0.,.63,age);
    vec2 focus = target(id)*travel;
    float roll = .014*sin(.9*clock);
    if (id==1 || id==5) roll += .34*age;
    if (id==4) roll -= .12*age;
    p = turn(roll)*p;

    // Offset foreground and background planes at different rates. Positive
    // parallax is strongest on the counter, the aisle walls and the water.
    float near = smoothstep(.05,.55,d);
    if (id==2) near = smoothstep(.05,.55,max(abs(p.x),p.y));
    if (id==3) near = smoothstep(.08,.46,p.y+focus.y);
    p += focus + near*(tilt+vec2(.013*sin(.85*clock),.007*cos(1.3*clock)));
    if (id==2) p *= 1. + .08*near*(.3-travel);

    if (id==0 || id==1 || id==5) {
      float spin = id==0 ? 1.-smoothstep(.11,.211,d) : 1.-smoothstep(.17,.48,d);
      float flow = id==5 ? -.21 : .92;
      p = turn(-spin*(age*flow + .06*sin(18.*d-1.4*clock))) * p;
      if (id!=5) {
        p += spin*.003*vec2(sin(45.*p.y+1.5*clock),cos(27.*p.x-clock));
      }
    }
    if (id==3) {
      float waves = sin(p.y*532.+clock*2.1+sin(64.*p.x+clock));
      p.y += smoothstep(.17,.42,p.y)*waves*.0034;
    }
    // Compress the far periphery into the available negative as the iris opens.
    vec2 offset = p / vec2(film,1.);
    vec2 margin = max(vec2(0.),abs(offset)-.42);
    vec2 uv = .5 + sign(offset)*(min(abs(offset),vec2(.42)) + .077*margin/(margin+.077));
    uv.y = 1. - uv.y;
    vec3 color = texture2D(photo,uv).rgb;
    vec2 split = (uv-.5)*edge*(.0013+.008*rush);
    color.r = mix(color.r,texture2D(photo,uv+split).r,.68);
    color.b = mix(color.b,texture2D(photo,uv-split).b,.68);

    // Backlit vapour sliding across the coffee and the cooking stations.
    if (id==0 || id==2) {
      vec2 v = 8.*p + vec2(.17*clock,.48*clock);
      v.x += .64*sin(2.*v.y+noise(v*2.));
      float steam = smoothstep(.31,.88,noise(v)*.68+.32*noise(2.7*v));
      float zone = id==0 ? 1.-smoothstep(.04,.28,length(p*vec2(1.,.62))) :
        smoothstep(.16,.48,abs(p.x)) * (1.-smoothstep(.04,.34,abs(p.y)));
      color += (1.-color)*steam*zone*vec3(.21,.19,.15);
    }
    if (id==4) {
      float lights = smoothstep(.45,.99,color.r);
      color += lights*.11*sin(2.8*clock+noise(p*140.)*9.);
    }
    // Distance inside the opening under the SkyPark, in the original plate.
    // The inner edge of the right tower slopes away from the middle tower.
    float gap = min(min(p.x-.060, .120+.052*(p.y+.19)-p.x),
                    min(p.y+.194, -.042-p.y));
    return vec4(color,gap);
  }

  void main() {
    vec2 q = screen * vec2(aspect,1.);
    float edge = dot(screen,screen)*2.;
    vec2 axis = target(scene)*(1.-smoothstep(0.,.63,phase));
    vec2 p = q * (1.+edge*(.024+.023*rush)) / scale;
    vec2 incoming = (p-axis)*ratio;
    vec4 foreground = expose(front,scene,p,phase,edge);
    vec3 a = foreground.rgb;

    if (phase>.22) {
      if (scene==3) incoming /= mix(.46,1.,smoothstep(.49,.93,phase));
      vec3 b = expose(back,nextScene,incoming,phase-1.,edge).rgb;
      // Let the next view first appear as a reflection. Carry the rippled
      // transition out past the edges before exchanging the two textures.
      vec2 r = incoming/vec2(film,1.);
      float rim = length(r);
      float ripple = noise(9.*incoming+clock*.18) - .5;
      float opening = rim + .08*ripple + .085*(a.r-.5);
      if (scene==2 || scene==3) opening += .1*(1.-a.r);
      float reveal = smoothstep(.24,.54,phase);
      float spread = smoothstep(.43,1.,phase);
      float feather = 1.-smoothstep(.05+.29*spread,.48+.13*spread,opening);
      float matte = reveal*mix(feather,1.,smoothstep(.74,.99,phase));
      // Keep all four photograph edges in the penumbra.
      matte *= mix(1.-smoothstep(.36,.49,max(abs(r.x),abs(r.y))),1.,smoothstep(.8,1.,phase));
      if (scene==3) {
        float exitGap = smoothstep(.67,.96,phase);
        float penumbra = .002+.09*exitGap;
        float slot = smoothstep(-penumbra,penumbra,foreground.a+.065*exitGap);
        matte *= mix(slot,1.,exitGap);
      }
      a = mix(a,b,matte);
      float bloom = matte*(1.-matte);
      a += bloom * vec3(.48,.26,.12);
      if (scene==2 || scene==3) {
        float flare = exp(-abs(incoming.y)*24.) * exp(-abs(incoming.x)*1.6);
        a += vec3(.39,.24,.12)*flare*sin(3.14159*reveal);
        a += vec3(.65,.45,.32)*bloom;
      }
    }
    a *= 1.04-.33*edge;
    a += .015*(hash(gl_FragCoord.xy+floor(clock*24.))-.5);
    gl_FragColor = vec4(a,1.);
  }
`

function createLens(photos) {
  const renderer = new T.WebGLRenderer({ alpha: false, depth: false, stencil: false })
  const textures = photos.map((image) => {
    const texture = new T.Texture(image)
    texture.needsUpdate = true
    return texture
  })
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = {
    front: { value: textures[0] },
    back: { value: textures[1] },
    scene: { value: 0 },
    nextScene: { value: 1 },
    aspect: { value: 1 },
    film: { value: photos[0].width / photos[0].height },
    ratio: { value: magnification },
    scale: { value: 1 },
    clock: { value: 0 },
    rush: { value: 0 },
    phase: { value: 0 },
    tilt: { value: new T.Vector2() },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 screen;
      void main() {
        screen = vec2(uv.x-.5,.5-uv.y);
        gl_Position = vec4(position.xy,0.,1.);
      }
    `,
    fragmentShader: diveShader,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  const canvas = renderer.domElement
  let failed = false
  renderer.debug.onShaderError = () => {
    failed = true
  }
  return {
    draw({ c, w, h, t }, { index, next, phase, rush, dx, dy, zoom }) {
      if (failed || renderer.getContext().isContextLost()) return false
      const density = Math.min(c.canvas.width / w, Math.sqrt(1600000 / (w * h)))
      const width = Math.round(w * density)
      const height = Math.round(h * density)
      if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false)
      uniforms.aspect.value = w / h
      uniforms.front.value = textures[index]
      uniforms.back.value = textures[next]
      uniforms.scene.value = index
      uniforms.nextScene.value = next
      uniforms.clock.value = t
      uniforms.phase.value = phase
      uniforms.scale.value = zoom
      uniforms.rush.value = rush
      uniforms.tilt.value.set(dx, dy)
      renderer.render(quad, camera)
      if (failed) return false
      c.drawImage(canvas, 0, 0, w, h)
      return true
    },
    close() {
      textures.forEach((texture) => texture.dispose())
      material.dispose()
      quad.geometry.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}

// The same log camera on machines without WebGL, using an offscreen alpha matte.
function opticalPrint({ c, w, h, t }, state, photos, buffer) {
  const { index, next, phase, zoom, dx, dy } = state
  const width = (h * zoom * photos[index].width) / photos[index].height
  const bay = index === 3
  const travel = T.MathUtils.smoothstep(phase, 0, 0.63)
  const centerX = w / 2 + dx * h
  const centerY = h / 2 + dy * h
  const roll = 0.014 * Math.sin(t)
  function print(ctx, id, scale, age) {
    ctx.save()
    ctx.translate(centerX, centerY)
    ctx.rotate(roll)
    if (bay) {
      const offset = h * zoom * (id === 3 ? -travel : 1 - travel)
      ctx.translate(0.092 * offset, -0.122 * offset)
    }
    ctx.scale(scale, scale)
    if (id === 1 || id === 5) ctx.rotate(age * 0.42)
    ctx.drawImage(photos[id], -width / 2, (-h * zoom) / 2, width, h * zoom)
    ctx.restore()
  }
  print(c, index, 1, phase)
  if (phase < 0.25) return
  if (buffer.width !== c.canvas.width || buffer.height !== c.canvas.height) {
    buffer.width = c.canvas.width
    buffer.height = c.canvas.height
  }
  const layer = buffer.getContext('2d')
  layer.save()
  layer.setTransform(c.getTransform())
  layer.clearRect(0, 0, w, h)
  const scale = bay ? mix(0.46, 1, T.MathUtils.smoothstep(phase, 0.49, 0.93)) : 1
  print(layer, next, scale / magnification, phase - 1)
  const radius = (h * zoom * scale) / magnification
  if (bay) {
    layer.translate(centerX, centerY)
    layer.rotate(roll)
    layer.translate(0.092 * h * zoom * (1 - travel), -0.122 * h * zoom * (1 - travel))
    layer.save()
    layer.scale(h * zoom, h * zoom)
    layer.globalCompositeOperation = 'destination-out'
    layer.globalAlpha = 1 - T.MathUtils.smoothstep(phase, 0.65, 0.97)
    layer.beginPath()
    layer.rect(-1, -1, 2, 2)
    layer.moveTo(-0.032, -0.072)
    layer.lineTo(0.028, -0.072)
    layer.lineTo(0.036, 0.08)
    layer.lineTo(-0.032, 0.08)
    layer.closePath()
    layer.fill('evenodd')
    layer.restore()
  } else layer.translate(w / 2, h / 2)
  layer.scale(width / (h * zoom), 1)
  // Fade the mask out as the new image fills the viewport.
  layer.globalAlpha = 1 - T.MathUtils.smoothstep(phase, 0.88, 1)
  layer.globalCompositeOperation = 'destination-out'
  const inverse = layer.createRadialGradient(0, 0, 0, 0, 0, radius * 0.48)
  inverse.addColorStop(0.12 + 0.49 * phase, 'transparent')
  inverse.addColorStop(1, 'black')
  layer.fillStyle = inverse
  layer.fillRect(-w, -h, 2 * w, 2 * h)
  layer.restore()
  c.save()
  c.globalAlpha = T.MathUtils.smoothstep(phase, 0.25, 0.59)
  c.drawImage(buffer, 0, 0, w, h)
  c.restore()
}

export function kopi() {
  const photos = [art.kopi, art.crema, chickenRice(), art.city, art.strait, starField()]
  const buffer = document.createElement('canvas')
  let camera
  try {
    camera = createLens(photos)
  } catch {
    // WebGL can be disabled by policy or exhausted by other tabs.
  }
  const state = { rush: 0, dx: 0, dy: 0 }
  let distance = 0
  function frame(view) {
    const { w, h, c, held, dt, t, x, y } = view
    const ease = 1 - Math.exp(-6 * dt)
    state.rush = mix(state.rush, held ? 1 : 0, ease)
    state.dx = mix(state.dx, held ? 0.045 * (clamp(x / w) - 0.5) : 0, ease)
    state.dy = mix(state.dy, held ? 0.034 * (clamp(y / h) - 0.5) : 0, ease)
    distance += dt * mix(0.285, 1.04, state.rush)
    const level = Math.floor(distance)
    const phase = distance - level
    const index = level % photos.length
    const next = (index + 1) % photos.length
    const full = Math.max(1, (w * photos[0].height) / (h * photos[0].width))
    const zoom = lens * full * magnification ** phase
    if (index !== state.index && held && state.index !== undefined) {
      const pitch = [262, 330, 392, 494, 587, 784][index]
      view.tone?.(pitch, pitch * 0.99, 0.64)
    }
    Object.assign(state, { index, next, phase, zoom })
    if (!camera?.draw(view, state)) opticalPrint(view, state, photos, buffer)

    // Lens-side dust catches sunlight, then becomes a field of near stars.
    c.save()
    c.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 92; i++) {
      const z = (i * 0.618 + distance * 0.68) % 1
      const angle = i * 3.9 + 0.07 * t
      const r = h * 0.055 * 20 ** z
      const px = w / 2 + Math.cos(angle) * r
      const py = h / 2 + Math.sin(angle) * r
      const size = h * (0.00038 + z ** 5 * 0.003) * (1 + (i % 5) * 0.21)
      c.globalAlpha = 0.42 * Math.sin(z * Math.PI) * (0.62 + 0.38 * Math.sin(t * 1.5 + i))
      oval(c, px, py, size + r * state.rush * 0.022, size, '#ffd589', angle)
      if ((index === 4 || index === 5) && i % 6 === 0) {
        c.globalAlpha *= Math.sin(phase * Math.PI)
        glint(c, px, py, size * 7)
      }
    }
    c.restore()
    view.hint('Hold to dive deeper  ·  ' + destinations[phase < 0.72 ? index : next])
  }
  frame.close = () => camera?.close()
  return frame
}

// Sugar Crash uses the 800-unit square of the matched plates as world space.
// Shared coordinates keep chips, impacts and the silhouette locked to the bowl
// across camera kicks, device rotation and different pixel densities.
const sundae = new Path2D(`
  M259 488 L265 478 280 475 285 462 295 456 298 430 302 421 314 406
  315 381 321 366 331 354 330 342 333 332 340 327 341 319
  345 311 346 301 355 280 359 273 360 261 370 257 378 249
  383 241 401 237 407 243 419 243 424 254 432 253 436 265
  444 271 444 280 452 300 459 322 464 328 463 335 476 361
  482 390 491 395 496 420 505 462 511 460 526 473 536 468
  552 486 Q545 493 529 497 Q408 522 276 499 Q260 496 259 488 Z
`)

function fractureMap(c) {
  const cells = []
  for (let row = 0; row < 15; row++) {
    for (let col = 0; col < 16; col++) {
      const x = 268 + col * 18 + random(-7, 7)
      const y = 246 + row * 18 + random(-6, 6)
      if (c.isPointInPath(sundae, x, y)) cells.push({ x, y, row })
    }
  }
  for (const cell of cells) {
    // Nearby bites overlap. Leave an uneven, rounded edge in the syrup.
    cell.bite = new Path2D()
    for (let i = 0; i < 55; i++) {
      const angle = (i * tau) / 55
      const r = random(15, 19)
      cell.bite.lineTo(cell.x + r * Math.cos(angle), cell.y + r * Math.sin(angle))
    }
    cell.bite.closePath()
    cell.below = cells.filter((b) => b.row === cell.row + 1 && Math.abs(b.x - cell.x) < 25)
  }
  return cells
}

// Trace two continuous ridges over the surviving clumps. The far wall slopes
// more gently into a scoop, so even a deep central hit exposes ice down to
// the syrup instead of cutting a hole through the serving.
function scoop(cells) {
  const live = cells.filter((cell) => !cell.gone)
  const front = new Path2D()
  const back = new Path2D()
  for (let x = 250; x <= 560; x += 0.5) {
    let lip = 540
    let wall = 457 + (x - 400) ** 2 / 355
    for (const cell of live) {
      const dx = x - cell.x
      lip = Math.min(lip, cell.y - 12 + (dx * dx) / 21)
      wall = Math.min(wall, cell.y - 22 + (dx * dx) / 112)
    }
    // A stable, multi-scale crumb edge stays in place between blows.
    const rough = 1.1 * Math.sin(0.59 * x) + 0.8 * Math.sin(1.37 * x) + Math.sin(4.35 * x)
    front.lineTo(x, lip + rough)
    back.lineTo(x, wall - rough)
  }
  for (const ridge of [front, back]) {
    ridge.lineTo(560, 540)
    ridge.lineTo(250, 540)
    ridge.closePath()
  }
  return { front, back }
}

// Combine syrup with a finer layer of crystals. Mirror the smaller tiles
// at their edges so there is no seam even in the widest exposed areas.
function crushedIce(tile) {
  const c = tile.cloneNode().getContext('2d')
  c.scale(3, 3)
  c.translate(-250, -230)
  c.drawImage(art.granita, 225, 218, 356, 313)
  c.save()
  c.translate(405, 373)
  c.rotate(-0.14)
  c.globalAlpha = 0.44
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      c.save()
      c.translate((i - 1) * 120, (j - 1) * 120)
      c.scale(i % 2 ? -1 : 1, j % 2 ? -1 : 1)
      c.drawImage(art.granita, -60, -60, 120, 120)
      c.restore()
    }
  }
  c.restore()
  c.globalAlpha = 0.44
  c.globalCompositeOperation = 'soft-light'
  c.drawImage(art.ice, 0, 0, 800, 800)
  c.globalAlpha = 1
  c.globalCompositeOperation = 'source-over'
  const shade = c.createLinearGradient(295, 345, 503, 389)
  shade.addColorStop(0, '#ffcf8152')
  shade.addColorStop(0.44, '#52112218')
  shade.addColorStop(1, '#321f244f')
  c.fillStyle = shade
  c.fillRect(250, 230, 310, 286)
  for (let i = 0; i < 5100; i++) {
    const x = random(270, 534)
    const y = random(241, 508)
    const r = random(0.24, 1.35)
    oval(c, x, y, r, r * 0.77, i % 4 ? '#fffde97d' : '#5f3b3545', i)
  }
  const syrup = c.createLinearGradient(0, 444, 0, 505)
  syrup.addColorStop(0, '#8d182000')
  syrup.addColorStop(1, '#660a22a3')
  c.fillStyle = syrup
  c.fillRect(250, 444, 310, 72)
  return c.canvas
}

// Bake only after a hit. Light grazes the far rim and falls away behind
// the nearer lip, where the untouched syrup and toppings cast a soft shadow.
function redrawIce(c, shell, core, cells) {
  const { front, back } = scoop(cells)
  shell.save()
  shell.clearRect(0, 0, shell.canvas.width, shell.canvas.height)
  shell.scale(3, 3)
  shell.translate(-250, -230)
  shell.clip(front)
  shell.drawImage(art.ice, 0, 0, 800, 800)
  shell.globalCompositeOperation = 'destination-out'
  const bites = new Path2D()
  for (const cell of cells) if (cell.gone) bites.addPath(cell.bite)
  shell.fill(bites)
  shell.restore()

  c.save()
  c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  c.scale(3, 3)
  c.translate(-250, -230)
  c.clip(sundae)
  c.clip(back)
  c.drawImage(core, 250, 230, 310, 286)
  c.lineJoin = 'round'
  c.strokeStyle = '#fff7c869'
  c.lineWidth = 1.8
  c.stroke(back)
  c.shadowColor = '#301327e0'
  c.shadowBlur = 35
  c.shadowOffsetX = 10
  c.shadowOffsetY = 18
  c.drawImage(shell.canvas, 250, 230, 310, 286)
  c.restore()
}

function fracture(cells, x, y, hit) {
  const live = cells.filter((cell) => !cell.gone)
  const count = Math.ceil(live.length / (9 - hit))
  // The exposed surface gives way first. Prefer the side under the finger.
  const cost = (s) => Math.hypot(s.x - x, 0.72 * (s.y - y)) + 0.58 * (s.y - 240)
  live.sort((a, b) => cost(a) - cost(b))
  const broken = live.slice(0, count)
  for (const cell of broken) cell.gone = true
  // Detach unsupported overhangs from the bottom up.
  for (let i = cells.length - 1; i >= 0; i--) {
    const s = cells[i]
    if (broken.length >= live.length - (8 - hit)) break
    if (!s.gone && s.below.length && s.below.every((base) => base.gone)) {
      s.gone = true
      broken.push(s)
    }
  }
  return broken
}

// Small uneven rosettes of crushed ice. Sample real syrup and crystals
// once per bowl so even the slow-motion burst only draws textured sprites.
function flakes() {
  const atlas = document.createElement('canvas')
  atlas.width = 96 * 20
  atlas.height = 96
  const c = atlas.getContext('2d')
  const syrup = [
    [347, 386],
    [397, 393],
    [439, 414],
    [464, 422],
  ]
  for (let i = 0; i < 20; i++) {
    c.save()
    c.translate(i * 96 + 48, 48)
    const flake = new Path2D()
    const aspect = random(0.52, 0.93)
    for (let j = 0; j < 45; j++) {
      const angle = (j * tau) / 45
      const r = random(24, 40) + 5 * Math.sin(angle * 5 + i)
      flake.lineTo(r * Math.cos(angle), r * aspect * Math.sin(angle))
    }
    flake.closePath()
    for (let j = 0; j < 22; j++) {
      const angle = random(0, tau)
      const x = Math.cos(angle) * random(28, 40)
      const y = Math.sin(angle) * aspect * random(30, 40)
      const r = random(2, 7)
      flake.moveTo(x + r, y)
      flake.arc(x, y, r, 0, tau)
    }
    c.clip(flake)
    c.drawImage(art.granita, random(0, 1090), random(0, 1090), 186, 186, -48, -48, 96, 96)
    const [x, y] = syrup[i % syrup.length]
    c.globalAlpha = i < 12 ? 0.72 : 0.12
    c.drawImage(art.ice, -x * 3, -y * 3, 2400, 2400)
    c.globalAlpha = 1
    const light = c.createLinearGradient(-14, -24, 18, 25)
    light.addColorStop(0, '#fff7c8ad')
    light.addColorStop(0.4, '#fffde900')
    light.addColorStop(1, '#361f2e85')
    c.fillStyle = light
    c.fillRect(-48, -48, 96, 96)
    for (let j = 0; j < 46; j++) {
      oval(c, random(-35, 35), random(-30, 20), random(1, 3), random(1, 2.5), '#ffffedbf')
    }
    c.restore()
  }
  return atlas
}

function chip(cell, x, y, final, small = false) {
  const force = final ? 1.34 : 1
  const velocity = new T.Vector3(
    clamp((cell.x - x) * 5, -260, 260) + random(-185, 185),
    random(-545, -155) + clamp((cell.y - y) * 3, -90, 150),
    random(18, 410),
  ).multiplyScalar(force)
  let topping = null
  if (!small && (cell.y < 300 || cell.y > 460) && Math.random() < 0.64) {
    topping = cell.y < 300 && Math.random() < 0.5 ? 'corn' : 'bean'
  }
  const flavor = cell.x < 376 ? 0 : cell.x < 425 ? 1 : cell.x < 451 ? 2 : 3
  return {
    velocity,
    position: new T.Vector3(cell.x, cell.y, 0),
    spin: random(5, 18),
    angle: random(0, tau),
    age: 0,
    bounces: 0,
    topping,
    radius: topping ? 8 : small ? random(2.5, 5.5) : random(6, 13),
    sprite: flavor + Math.floor(random(0, 5)) * 4,
  }
}

const focalLength = 660
function updatePiece(s, dt) {
  s.age += dt
  s.angle += dt * s.spin
  s.velocity.y += 1170 * dt
  s.position.addScaledVector(s.velocity, dt)
  // The camera is slightly above the table. Close chips fall past the lens,
  // distant ones skip and skid along the wet laminate.
  if (s.position.y > 572 && s.velocity.y > 0 && s.position.z < 242) {
    s.position.y = 572
    s.velocity.y *= s.bounces++ < 2 ? -0.34 : 0
    s.velocity.x *= 0.61
    s.velocity.z *= 0.55
    s.spin *= 0.63
  }
}

// These sprites use details from the actual serving so the coffee-coloured
// beans and kernels retain their individual highlights as they tumble.
function drawTopping(c, s) {
  const bean = s.topping === 'bean'
  const u = bean ? 394 : 393
  const v = bean ? 286 : 309
  c.rotate(s.angle)
  c.scale(0.86 + 0.22 * Math.cos(s.angle * 0.83), 0.85)
  c.beginPath()
  c.ellipse(0, 0, bean ? 7.4 : 7.8, bean ? 12 : 8.5, 0.15, 0, tau)
  c.clip()
  c.drawImage(art.ice, -u, -v, 800, 800)
  c.fillStyle = 'rgba(255,243,200,' + (0.075 + 0.075 * Math.sin(s.angle)) + ')'
  c.fill()
}

function drawChip(c, s, atlas) {
  const { x, y, z } = s.position
  const zoom = focalLength / (focalLength - z)
  c.save()
  c.translate(400 + (x - 400) * zoom, 400 + (y - 400) * zoom)
  c.scale(zoom, zoom)
  c.globalAlpha = clamp((1.95 - s.age) * 2) * clamp((540 - z) / 145)
  if (s.topping) {
    drawTopping(c, s)
  } else {
    const r = s.radius
    c.rotate(s.angle)
    c.scale(1, 0.8 + 0.2 * Math.sin(s.angle * 1.7))
    c.drawImage(atlas, 96 * s.sprite, 0, 96, 96, -r, -r, 2 * r, 2 * r)
  }
  c.restore()
}

function contactShadow(c, piece) {
  const { x, y, z } = piece.position
  const height = Math.max(0, 572 - y)
  if (z >= 242 || height > 90) return
  const zoom = focalLength / (focalLength - z)
  const radius = piece.radius * (1.3 + height * 0.018)
  c.save()
  c.translate(400 + (x - 400 + height * 0.18) * zoom, 400 + (172 + piece.radius * 0.65) * zoom)
  c.scale(zoom, zoom * (0.36 + 0.002 * height))
  c.globalAlpha = clamp((1.95 - piece.age) * 2) * (1 - height / 90) ** 2
  const shade = c.createRadialGradient(0, 0, 0, 0, 0, radius)
  shade.addColorStop(0, '#180e0ab0')
  shade.addColorStop(0.45, '#140c0a63')
  shade.addColorStop(1, '#120a0800')
  c.fillStyle = shade
  c.fillRect(-radius, -radius, 2 * radius, 2 * radius)
  c.restore()
}

// Small ejecta are ballistic too. The nearest droplets streak with velocity.
function spray(drops, x, y, count) {
  for (let i = 0; i < count; i++) {
    const angle = random(-3.35, 0.22)
    const speed = random(85, 620)
    const red = x < 375
    drops.push({
      x: x + random(-21, 21),
      y: y + random(-17, 17),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 50,
      size: random(0.45, 2.85),
      life: random(0.4, 1.05),
      color: i % 3 ? '#ffffef' : red ? '#cd0a31' : '#ffbe57',
    })
  }
}

function drawSpray(c, drops, dt) {
  c.save()
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i]
    d.life -= dt
    d.x += d.vx * dt
    d.y += d.vy * dt
    d.vy += 1130 * dt
    if (d.life <= 0 || d.y > 610) {
      drops.splice(i, 1)
      continue
    }
    c.globalAlpha = 0.82 * clamp(d.life * 4)
    const speed = Math.hypot(d.vx, d.vy)
    oval(c, d.x, d.y, d.size * 0.83 + speed * 0.004, d.size * 0.65, d.color, Math.atan2(d.vy, d.vx))
    if (d.size > 2)
      oval(c, d.x - d.size * 0.3, d.y - d.size * 0.2, d.size * 0.37, d.size * 0.22, '#ffffff')
  }
  c.restore()
}

// The square plates share a pair of defocused extensions. Feather the
// transition into the rafters and carry the wet table past the bowl, using
// the clear patches of scratched laminate either side of the serving.
function portraitEdges() {
  const edge = document.createElement('canvas')
  edge.width = 1600
  edge.height = 1600
  const c = edge.getContext('2d')
  c.scale(2, 2)
  c.save()
  c.filter = 'blur(22px)'
  c.drawImage(art.empty, 0, 0, 800, 800)
  c.restore()
  const fade = c.createLinearGradient(0, 105, 0, 240)
  fade.addColorStop(0, '#0000')
  fade.addColorStop(0.42, '#000')
  fade.addColorStop(0.64, '#000')
  fade.addColorStop(1, '#0000')
  c.globalCompositeOperation = 'destination-in'
  c.fillStyle = fade
  c.fillRect(0, 0, 800, 800)

  const unit = art.empty.width / 800
  for (const right of [false, true]) {
    const texture = document.createElement('canvas')
    texture.width = 1000
    texture.height = 460
    const table = texture.getContext('2d')
    const left = right ? 565 * unit : 0
    table.drawImage(art.empty, left, 526 * unit, 235 * unit, 74 * unit, 0, 0, 1000, 460)
    const side = table.createLinearGradient(right ? 0 : 1000, 0, right ? 330 : 670, 0)
    side.addColorStop(0, '#0000')
    side.addColorStop(1, '#000')
    table.globalCompositeOperation = 'destination-in'
    table.fillStyle = side
    table.fillRect(0, 0, 1000, 460)
    c.globalCompositeOperation = 'source-over'
    c.drawImage(texture, right ? 300 : 0, 572, 500, 230)
  }
  const depth = c.createLinearGradient(0, 572, 0, 800)
  depth.addColorStop(0, '#0000')
  depth.addColorStop(0.08, '#0000')
  depth.addColorStop(0.19, '#0006')
  depth.addColorStop(0.5, '#0005')
  depth.addColorStop(1, '#0002')
  c.globalCompositeOperation = 'destination-in'
  c.fillStyle = depth
  c.fillRect(0, 572, 800, 228)
  return edge
}

function backdrop(c, span, drift, plate, edges) {
  // Extend the out-of-focus sides on ultrawide screens without stretching
  // the dessert or changing its hit target.
  if (span > 800) {
    const edge = (span - 800) / 2
    const px = plate.width * 0.14
    c.drawImage(plate, 0, 0, px, plate.height, -edge, 0, edge + 113, 800)
    c.drawImage(plate, plate.width - px, 0, px, plate.height, 687, 0, edge + 113, 800)
    c.drawImage(plate, px, 0, plate.width - 2 * px, plate.height, 112, 0, 576, 800)
  } else {
    c.drawImage(plate, 0, 0, 800, 800)
    if (edges) c.drawImage(edges, 0, 0, 800, 800)
  }
  c.save()
  c.globalCompositeOperation = 'screen'
  const sun = c.createRadialGradient(259 + drift, 184, 0, 259 + drift, 184, 250)
  sun.addColorStop(0, '#ffe5b667')
  sun.addColorStop(1, '#ffb15f00')
  c.fillStyle = sun
  c.fillRect(0, 0, 540, 500)
  c.restore()
}

function glint(c, x, y, size) {
  const halo = c.createRadialGradient(x, y, 0, x, y, size)
  halo.addColorStop(0, '#fffef7')
  halo.addColorStop(0.18, '#ffe6ae8f')
  halo.addColorStop(1, '#ffd68300')
  c.fillStyle = halo
  c.fillRect(x - size, y - size, size * 2, size * 2)
  oval(c, x, y, size * 0.85, 0.55, '#fff7ddca', -0.2)
  oval(c, x, y, 0.42, size * 0.48, '#fff7ddca', -0.2)
}

export function ice() {
  const tile = document.createElement('canvas')
  tile.width = 930
  tile.height = 858
  const layer = tile.getContext('2d')
  const shell = tile.cloneNode().getContext('2d')
  const atlas = flakes()
  const core = crushedIce(tile)
  let edges
  let cells = fractureMap(layer)
  let hits = 0
  let last
  let elapsed = 8
  let reset = 1
  const pieces = []
  const drops = []

  return (view) => {
    const { c, w, h, x, y, t, dt, pressed, held, hint } = view
    elapsed += dt
    reset += dt
    const finished = hits === 8
    const kick = Math.exp(-elapsed * 8) * (finished ? 2 : 1)
    const drift = 4 * Math.sin(t * 1.4)
    const size = Math.max(h / 762, Math.min(w / 357, h / 459))
    const zoom = size * (1.025 + 0.023 * Math.sin(0.9 * t) + 0.042 * kick + (0.042 * hits) / 8)
    const pan = drift + 4.3 * kick * Math.sin(44 * elapsed)
    const lift = 2.2 * Math.cos(t * 1.7) + kick * 7 * Math.cos(32 * elapsed)
    const px = 400 + (x - w / 2) / zoom - pan
    const py = 400 + (y - h / 2) / zoom - lift
    const onIce = Math.hypot((px - 400) * 1.08, py - 385) < 171
    const swiping = held && (!last || Math.hypot(px - last.x, py - last.y) > 34)
    if (finished && pressed) {
      hits = 0
      last = { x: px, y: py }
      reset = 0
      elapsed = 8
      cells = fractureMap(layer)
      pieces.length = drops.length = 0
    } else if (!finished && onIce && (pressed || swiping)) {
      last = { x: px, y: py }
      elapsed = 0
      hits++
      const broken = fracture(cells, px, py, hits)
      for (const cell of broken) {
        pieces.push(chip(cell, px, py, hits === 8), chip(cell, px, py, hits === 8, true))
      }
      if (hits < 8) redrawIce(layer, shell, core, cells)
      const epicentre = broken[Math.floor(broken.length / 2)]
      spray(drops, epicentre.x, epicentre.y, hits === 8 ? 213 : 88)
      view.tone?.(135 + hits * 24, 52, 0.14)
      view.tone?.(1000 + hits * 150, 415 + hits * 19, 0.12)
    }
    if (!held) last = null
    c.save()
    c.translate(w / 2, h / 2)
    c.scale(zoom, zoom)
    c.rotate(0.006 * Math.sin(t * 0.7) + 0.009 * kick * Math.sin(elapsed * 40))
    c.translate(pan - 400, lift - 400)
    if (w < h) edges ??= portraitEdges()
    backdrop(c, w / zoom + 38, drift * 3, hits ? art.empty : art.ice, w < h && edges)
    if (hits && hits < 8) c.drawImage(tile, 250, 230, 310, 286)
    c.save()
    c.globalCompositeOperation = 'lighter'
    for (let i = 0; i < cells.length; i += 3) {
      const cell = cells[i]
      if (cell.gone) continue
      const sparkle = Math.sin(t * 3.5 + i * 37.1)
      if (sparkle > 0.984) glint(c, cell.x, cell.y, (10 * (sparkle - 0.984)) / 0.016)
    }
    if (reset < 0.32) {
      c.globalAlpha = 0.72 * (1 - reset / 0.32)
      c.fillStyle = '#ffc36b'
      c.fillRect(-w / zoom, 0, 800 + (2 * w) / zoom, 800)
    }
    c.restore()

    // Brief hit stop, followed by a longer slow-motion final burst.
    const step = dt * mix(0.31, 1, T.MathUtils.smoothstep(elapsed, 0.03, hits === 8 ? 0.65 : 0.27))
    for (let i = pieces.length - 1; i >= 0; i--) {
      const s = pieces[i]
      updatePiece(s, step)
      if (s.position.z >= 540 || s.age >= 1.95 || s.position.y > 846) pieces.splice(i, 1)
    }
    for (const s of pieces) contactShadow(c, s)
    pieces.sort((a, b) => a.position.z - b.position.z)
    for (const s of pieces) {
      drawChip(c, s, atlas)
      const shine = Math.sin(s.angle)
      if (!s.topping && shine > 0.967 && s.position.z < 390 && s.age < 1.5) {
        const z = focalLength / (focalLength - s.position.z)
        glint(
          c,
          400 + (s.position.x - 400) * z,
          400 + (s.position.y - 400) * z,
          (shine - 0.967) * 42 * s.radius * z,
        )
      }
    }
    drawSpray(c, drops, step)
    c.restore()
    hint(
      hits === 8
        ? 'Brain freeze! Tap for another bowl.'
        : 'Tap or swipe the ice  ·  ' + hits + ' / 8',
    )
  }
}
