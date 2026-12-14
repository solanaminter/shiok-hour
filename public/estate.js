import * as THREE from './coast/vendor/three.module.min.js'
import { art, clamp, cover, fit, mix, oval, tau } from './canvas.js'

function bloom(c, x, y, rx, ry, color) {
  c.save()
  c.translate(x, y)
  c.scale(rx, ry)
  const halo = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  halo.addColorStop(0, color)
  halo.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = halo
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}

function flare(c, x, y, radius) {
  bloom(c, x, y, radius, radius, '#ff922447')
  bloom(c, x, y, radius * 0.36, radius * 0.36, '#ffdb7cb0')
  bloom(c, x, y, radius * 2.6, radius * 0.028, '#ffb355ad')
  bloom(c, x, y, radius * 0.075, radius * 0.075, '#fffaddff')
}

function headlamps(c, nose, top, car, t) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  const y = top + car * 0.162
  for (const inset of [0.072, 0.014]) {
    const x = nose - inset * car
    const length = car * 0.63
    const beam = c.createLinearGradient(x, y, x + length, y)
    beam.addColorStop(0, '#ffdd9099')
    beam.addColorStop(0.27, '#ffdb8940')
    beam.addColorStop(1, '#ffe69f00')
    c.fillStyle = beam
    for (let i = 0; i < 6; i++) {
      c.globalAlpha = 0.114
      c.beginPath()
      c.moveTo(x, y - car * 0.008)
      c.lineTo(x + length, y - car * (0.02 + 0.006 * i))
      c.lineTo(x + length, y + car * (0.09 + 0.014 * i))
      c.lineTo(x, y + car * 0.008)
      c.fill()
    }
    c.globalAlpha = 0.8
    flare(c, x, y, car * (0.082 + 0.002 * Math.sin(11 * t)))
  }
  bloom(c, nose + car * 0.16, top + car * 0.275, car * 0.37, car * 0.012, '#ffd38386')
  c.restore()
}

function rollingStock({ c, t }, nose, rail, car, speed, braking) {
  const height = car * art.mrt.height / art.mrt.width
  const top = rail - height + speed * height * 0.012 * Math.sin(t * 37)
  c.fillStyle = '#0f1720'
  if (nose > car) c.fillRect(0, top + height * 0.14, nose - car * 0.1, height * 0.62)
  // Crop the driver cab off the trailing cars.
  let end = nose
  for (let i = 0; i < 6 && end > 0; i++) {
    const portion = i ? 0.87 : 1
    const start = end - car * portion
    c.drawImage(art.mrt, 0, 0, art.mrt.width * portion, art.mrt.height,
      start, top, car * portion, height)
    end = start - car * 0.009
    c.save()
    c.beginPath()
    c.rect(start + car * 0.02, top + height * 0.04, car * (portion - 0.055), height * 0.71)
    c.clip()
    // Moving streaks of sunset in the polished steel and window glass.
    const sheen = c.createLinearGradient(start, top, start + car * 0.32, top + car * 0.08)
    const phase = 0.5 + 0.48 * Math.sin(nose / car * 13 + i * 4)
    sheen.addColorStop(0, '#97cfff00')
    sheen.addColorStop(phase, '#fff1c323')
    sheen.addColorStop(1, '#ffc49000')
    c.fillStyle = sheen
    c.fillRect(start, top, car, height)
    for (let j = 0; j < 3; j++) {
      const x = start + car * (0.08 + j * 0.26)
      bloom(c, x, top + height * 0.32, car * 0.11, height * 0.29, '#ffae4324')
    }
    c.restore()
    if (braking && speed > 0) {
      c.save()
      c.globalCompositeOperation = 'lighter'
      for (let j = 1; j < 20; j++) {
        const phase = (t * 4 + j * 0.237) % 1
        const x = start + car * (0.77 - 0.013 * (j % 9) - phase * 0.19)
        const y = rail - height * (0.012 + phase * (1 - phase) * (j % 6) * 0.098)
        c.globalAlpha = (1 - phase) * clamp(speed * 10)
        oval(c, x, y, car * 0.007, car * 0.0014, '#ffac42', phase - 0.5)
      }
      c.restore()
    }
  }
  headlamps(c, nose, top, car, t)
}

function stopLine({ c, t, w }, rail, car, target, perfect) {
  const color = perfect ? '#8affd5' : '#ffdd65'
  const x = w * target
  const top = rail - car * 0.335
  const size = clamp(car * 0.026, 9, 20)
  const glow = c.createLinearGradient(x, top, x, rail)
  glow.addColorStop(0, color + '00')
  glow.addColorStop(0.7, color + '16')
  glow.addColorStop(1, color + '62')
  c.fillStyle = glow
  c.fillRect(x - 0.04 * w, top, w * 0.08, rail - top)
  c.shadowColor = '#0009'
  c.shadowBlur = 6
  c.fillStyle = color
  c.fillRect(x - 1.2, top, 2.4, rail - top + size * 0.45)
  c.fillRect(x - 0.04 * w, rail, w * 0.08, size * 0.3)
  c.beginPath()
  const tip = top - size * (0.21 + 0.15 * Math.cos(5 * t))
  c.moveTo(x - size, tip - size * 1.25)
  c.lineTo(x, tip)
  c.lineTo(x + size, tip - size * 1.25)
  c.lineTo(x, tip - size * 0.94)
  c.fill()
  c.shadowBlur = 0
  bloom(c, x, rail, size * 4, size * 1.3, color + 'aa')
}

export function train() {
  let front = -0.09
  let speed = 0.27
  let braking = false
  let stopped = false
  let tracking = 0
  return (view) => {
    const { c, w, h, t, pressed, dt, hint } = view
    const target = 0.76
    if (pressed) {
      if (stopped) {
        front = -0.09
        speed = 0.27
        stopped = braking = false
      } else braking = true
    }
    if (!stopped) {
      if (braking) speed = Math.max(0, speed - dt * 0.32)
      front += speed * dt
      stopped = speed === 0 || front > 1.08
    }
    const delta = Math.round((front - target) * 100)
    const hit = Math.abs(delta) <= 4
    tracking = mix(tracking, clamp(front + 0.1), 1 - Math.exp(-dt * 4))
    const zoom = 1.08 + tracking * 0.14 + 0.012 * Math.sin(t)
    const focus = mix(0.42, 0.71, tracking)
    const [left, top, width, height] = fit(view, art.viaduct, zoom, focus)
    const rail = top + height * 0.635
    const car = height * 0.68
    c.drawImage(art.viaduct, left, top, width, height)
    c.save()
    c.globalCompositeOperation = 'lighter'
    const sun = left + width * 0.684
    bloom(c, sun, top + height * 0.35, height * 0.28, height * 0.23, '#ffb56940')
    // Passing traffic behind the piers.
    for (let i = 0; i < 6; i++) {
      const u = (i * 0.181 + t * 0.073) % 1
      if (Math.abs(u - 0.24) < 0.026 || Math.abs(u - 0.81) < 0.025) continue
      const y = top + height * (0.882 - (i % 3) * 0.024)
      const tint = i % 2 ? '#ff592cc7' : '#ffe583a8'
      bloom(c, left + width * u, y, height * 0.047, height * 0.005, tint)
      bloom(c, left + width * u, y + height * 0.03, height * 0.025, height * 0.027, tint.slice(0, 7) + '42')
    }
    c.restore()
    rollingStock(view, front * w, rail, car, stopped ? 0 : speed, braking)
    // Bring the wet railing in front of the wheels.
    const edge = 0.636
    c.drawImage(art.viaduct, 0, edge * art.viaduct.height,
      art.viaduct.width, (0.69 - edge) * art.viaduct.height,
      left, top + height * edge, width, height * (0.69 - edge))
    for (let i = 1; i < 110; i++) {
      const x = w * ((i * 0.618 + t * 0.04) % 1)
      const y = h * ((i * 0.379 + t * (0.42 + i % 4 * 0.08)) % 1)
      oval(c, x, y, 0.42, 2 + i % 5, '#fff6da24', -0.14)
    }
    stopLine(view, rail, car, target, stopped && hit)
    if (stopped) {
      hint(
        (hit
          ? 'Spot on. Made the last train!'
          : Math.abs(delta) + ' m ' + (delta < 0 ? 'short' : 'past the stop')) +
          '  ·  Tap to retry',
      )
    } else hint(braking ? 'Braking…' : 'Tap to brake early. Stop at the yellow line.')
  }
}

// The app owns the visible canvas. Composite GPU passes into it so the normal
// postcard capture includes both the shader and the Canvas 2D light effects.
function makeRenderer() {
  const canvas = document.createElement('canvas')
  try {
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
    if (context) return new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  } catch {
    // Some devices expose WebGL but cannot allocate a second context.
  }
  return null
}

function composite(view, renderer, scene, camera) {
  const { c, w, h } = view
  const surface = renderer.domElement
  const scale = Math.min(c.getTransform().a, 1920 / Math.max(w, h))
  const width = Math.round(w * scale)
  const height = Math.round(h * scale)
  if (surface.width !== width || surface.height !== height) renderer.setSize(width, height, false)
  renderer.render(scene, camera)
  c.drawImage(surface, 0, 0, w, h)
}

function disposeRenderer(renderer, ...resources) {
  for (const resource of resources) resource.dispose()
  renderer.dispose()
  renderer.forceContextLoss()
}

const portalShader = `
  varying vec2 screen;
  uniform sampler2D dayPlate, nightPlate;
  uniform vec2 resolution, touch;
  uniform vec4 crop;
  uniform float time, blink, radius, toNight, reaction;

  // Coordinates measured in the common 1200 x 670 registration of the plates.
  float mask(vec2 offset, vec2 size) {
    vec2 uv = offset / size;
    return 1.0 - smoothstep(0.28, 1.0, dot(uv, uv));
  }

  vec2 pose(vec2 p) {
    float breath = sin(time * 2.25) + 0.24 * sin(time * 4.5);
    p.y += 3.3 * breath * mask(p - vec2(571., 364.), vec2(146., 103.));
    p.x += 2.2 * sin(time * 1.7) * mask(p - vec2(731., 568.), vec2(40., 72.));
    vec2 head = p - vec2(766., 389.);
    float weight = mask(p - vec2(766., 331.), vec2(125., 125.));
    float turn = 0.027 * sin(time * 1.3) + 0.058 * reaction * (touch.x - 0.5);
    p += weight * (turn * vec2(-head.y, head.x) + vec2(0., 1.65 * breath + 3.0 * reaction));
    float side = sign(p.x - 766.);
    float flick = pow(max(0., sin(2.24 * time + side)), 28.) * sin(18. * time);
    p.x += side * flick * 6. * mask(p - vec2(766. + 61. * side, 271.), vec2(31., 43.));
    vec2 eye = p - vec2(765.75 + side * 23.5, 337.);
    float lid = eye.y + side * eye.x * 0.11 + 0.021 * eye.x * eye.x - 1.5;
    float squeeze = (1. - smoothstep(7., 15., abs(eye.x))) * blink;
    p.y += squeeze * clamp(lid * 5., -9., 9.) * max(0., 1. - abs(lid) / 25.);
    p.x -= mask(eye, vec2(9., 8.)) * (sin(time * 1.44) * 0.7 + reaction * (touch.x - 0.5) * 3.);
    return p;
  }

  void main() {
    vec2 point = screen * resolution;
    vec2 delta = (screen - touch) * resolution;
    float d = length(delta);
    vec2 normal = delta / max(0.01, d);
    float angle = atan(normal.y, normal.x + 0.00001);
    float ripple = 0.55 * sin(angle * 9. - time * 6.) + 0.3 * cos(angle * 15. + time * 3.)
                   + 0.15 * sin(angle * 39. + time * 5.);
    float unit = min(resolution.x, resolution.y);
    float edge = (d - radius) / unit + ripple * 0.013;
    float wave = exp(-abs(edge) * 38.);
    point += normal * unit * wave * (0.025 + 0.009 * ripple);
    vec2 p = (point - crop.xy) / crop.zw * vec2(1200., 670.);
    // Let the stars slide against the roof line as the camera tracks in.
    float sky = mask(p - vec2(605., 56.), vec2(265., 124.));
    p.x += sky * 9. * sin(time * 0.21);
    vec2 coord = pose(p) / vec2(1200., 670.);
    coord.y = 1. - coord.y;
    float night = mix(toNight, 1. - toNight, smoothstep(-0.003, 0.003, edge));
    vec3 rgb = mix(texture2D(dayPlate, coord).rgb, texture2D(nightPlate, coord).rgb, night);
    vec3 flame = mix(vec3(1., .51, .21), vec3(.25, .73, 1.), toNight);
    rgb += flame * wave * (0.4 + 0.23 * ripple);
    rgb += vec3(1., .94, .78) * exp(-abs(edge) * 615.) * 1.38;
    rgb += flame * exp(-abs(edge + 0.021 + .005 * ripple) * 340.) * 0.19;
    gl_FragColor = vec4(rgb, 1.);
  }
`

function portal(renderer) {
  const scene = new THREE.Scene()
  const camera = new THREE.Camera()
  const dayPlate = new THREE.Texture(art.day)
  const nightPlate = new THREE.Texture(art.night)
  dayPlate.needsUpdate = nightPlate.needsUpdate = true
  const uniforms = {
    dayPlate: { value: dayPlate },
    nightPlate: { value: nightPlate },
    resolution: { value: new THREE.Vector2() },
    touch: { value: new THREE.Vector2() },
    crop: { value: new THREE.Vector4() },
    time: { value: 0 },
    toNight: { value: 0 },
    blink: { value: 0 },
    radius: { value: 0 },
    reaction: { value: 0 },
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 screen;
      void main() {
        screen = vec2(uv.x, 1. - uv.y);
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: portalShader,
  })
  const geometry = new THREE.PlaneGeometry(2, 2)
  scene.add(new THREE.Mesh(geometry, material))
  const draw = (view, crop, u, v, night, radius, blink, reaction) => {
    uniforms.resolution.value.set(view.w, view.h)
    uniforms.crop.value.set(...crop)
    uniforms.touch.value.set(u, v)
    uniforms.toNight.value = Number(night)
    uniforms.radius.value = radius
    uniforms.blink.value = blink
    uniforms.reaction.value = reaction
    uniforms.time.value = view.t
    composite(view, renderer, scene, camera)
  }
  draw.close = () => disposeRenderer(renderer, geometry, material, dayPlate, nightPlate)
  return draw
}

function paintPortal({ c, w, h }, crop, u, v, night, radius, blink) {
  const current = night ? art.night : art.day
  c.drawImage(night ? art.day : art.night, ...crop)
  c.save()
  c.beginPath()
  c.arc(u * w, v * h, radius, 0, tau)
  c.strokeStyle = night ? '#83ecff' : '#ffd183'
  c.shadowColor = c.strokeStyle
  c.shadowBlur = 18
  c.lineWidth = 5
  c.stroke()
  c.shadowBlur = 0
  c.clip()
  c.drawImage(current, ...crop)
  if (blink > 0) {
    c.translate(crop[0], crop[1])
    c.scale(crop[2] / 1200, crop[3] / 670)
    const scale = current.width / 1200
    for (const x of [742, 789]) {
      for (const side of [-1, 1]) {
        c.drawImage(current, (x - 10) * scale, (side < 0 ? 322 : 346) * scale,
          20 * scale, 6 * scale, x - 10, side < 0 ? 322 : 346 - blink * 9, 20, 6 + blink * 9)
      }
    }
  }
  c.restore()
}

function skyLights({ c, t, w, h }, crop, night, u, v, radius) {
  const [left, top, width, height] = crop
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.beginPath()
  if (!night) c.rect(0, 0, w, h)
  c.arc(w * u, h * v, radius, 0, tau)
  c.clip('evenodd')
  for (let i = 0; i < 97; i++) {
    const x = left + width * (0.54 + 0.212 * Math.sin(i * 649 + t * 0.002))
    const y = top + height * (0.13 + 0.12 * Math.cos(i * 367))
    const light = Math.max(0, Math.sin(t * (1 + i % 3) + i * 17)) ** 9
    c.globalAlpha = light * 0.7
    const size = (i % 5 + 1) * height * 0.00125
    bloom(c, x, y, size, size, '#75baff80')
    oval(c, x, y, 0.6, size, '#c6eaff')
    oval(c, x, y, size, 0.6, '#f5f5ff')
  }
  const streak = ((t + 4) % 5.2) / 0.95
  if (streak < 1) {
    const x = left + width * (0.72 - 0.3 * streak)
    const y = top + height * (0.02 + 0.23 * streak)
    c.globalAlpha = Math.sin(Math.PI * streak)
    const trail = c.createLinearGradient(x, y, x + width * 0.1, y - height * 0.077)
    trail.addColorStop(0, '#c2f4ff')
    trail.addColorStop(1, '#47aeff00')
    c.strokeStyle = trail
    c.lineWidth = 1.6
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + width * 0.1, y - height * 0.077)
    c.stroke()
    bloom(c, x, y, 12, 12, '#78dfff')
  }
  c.restore()
}

export function nightfall() {
  const renderer = makeRenderer()
  const effect = renderer && portal(renderer)
  let night = false
  let transition = 1
  let u = 0.5
  let v = 0.5
  const frame = (view) => {
    const { c, w, h, t, x, y, dt, pressed, hint } = view
    if (pressed && transition >= 1) {
      night = !night
      u = x / w
      v = y / h
      transition = 0
    }
    transition = clamp(transition + dt * 0.83)
    const reach = Math.hypot(w * Math.max(u, 1 - u), h * Math.max(v, 1 - v))
    const radius = (reach + 0.14 * Math.min(w, h)) * (1 - (1 - transition) ** 1.35)
    const pulse = Math.sin(transition * Math.PI)
    const zoom = 1.07 + 0.045 * Math.sin(t * 0.5) + pulse * 0.045
    const crop = fit(view, art.day, zoom, 0.665 + 0.021 * Math.sin(t * 0.39))
    crop[1] += (h - crop[3]) * (0.04 * Math.sin(t * 0.53) - 0.085)
    const blink = Math.max(
      clamp((0.155 - Math.abs((t % 4.9) - 2.25)) * 9),
      clamp((0.10 - Math.abs(transition - 0.11)) * 10),
    )
    const draw = effect && !renderer.getContext().isContextLost() ? effect : paintPortal
    draw(view, crop, u, v, night, radius, blink, pulse)
    skyLights(view, crop, night, u, v, radius)
    c.save()
    c.globalCompositeOperation = 'lighter'
    // Sparks cling to the wavefront, then settle into the garden as fireflies.
    for (let i = 1; i < 96; i++) {
      const angle = i * 2.4 + 0.16 * t
      const r = radius + Math.sin(i * 56.4 + t * 2) * 0.046 * Math.min(w, h)
      const ring = i > 30
      const X = ring ? u * w + Math.cos(angle) * r : w * (0.5 + 0.54 * Math.sin(angle * 0.53))
      const Y = ring ? v * h + Math.sin(angle) * r : h * (0.62 + 0.4 * Math.sin(angle * 0.7 + i))
      if (X < -16 || Y < -16 || X > w + 16 || Y > h + 16) continue
      const dark = night === (Math.hypot(X - u * w, Y - v * h) < radius)
      c.globalAlpha = (0.5 + 0.5 * Math.sin(t * 2.9 + i * 42)) * (ring ? pulse : dark ? 0.95 : 0.33)
      const size = 0.7 + (i % 6) * 0.28
      bloom(c, X, Y, size * 8, size * 8, '#ffac414e')
      oval(c, X, Y, size, size, '#ffdb76')
    }
    c.restore()
    hint(night ? 'Tap for the morning shift' : 'Tap anywhere to bring on the night')
  }
  frame.close = effect?.close
  return frame
}

function puzzleBackdrop() {
  const image = document.createElement('canvas')
  image.width = image.height = 512
  const ctx = image.getContext('2d')
  ctx.filter = 'blur(3px)'
  ctx.drawImage(art.katong, -18, -18, 548, 548)
  ctx.fillStyle = '#081b2592'
  ctx.fillRect(0, 0, 512, 512)
  return image
}

function courtyard(view, backdrop) {
  const { w, h, c, t } = view
  cover(view, backdrop, 1.04 + 0.03 * Math.cos(t * 0.52), 0.5 + 0.02 * Math.sin(t * 0.6))
  c.save()
  c.globalCompositeOperation = 'lighter'
  const radius = Math.max(w, h) * 0.6
  bloom(c, w * 0.08, h * 0.07, radius, radius, '#ff9e4c3a')
  // Dust and out-of-focus points of light in the sunlit arcade.
  for (let i = 1; i <= 74; i++) {
    const x = w * (0.5 + 0.54 * Math.cos(i * 73 + t * 0.06))
    const y = h * (0.5 + 0.52 * Math.sin(i * 64 + t * 0.08))
    const r = i % 9 ? radius * 0.0028 : radius * 0.028
    c.globalAlpha = (0.55 + 0.45 * Math.cos(i * 12 + t * 2)) * (i % 9 ? 0.8 : 0.22)
    oval(c, x, y, r, r, '#ffcc7e')
    bloom(c, x, y, r * 4, r * 4, '#ffbe672a')
  }
  c.restore()
}

function tray({ c, w, h }, edge) {
  c.save()
  c.translate(w / 2, h / 2)
  c.scale(edge, edge)
  const brass = c.createLinearGradient(-0.4, -0.5, 0.4, 0.5)
  for (const [stop, tint] of [[0, '#855632'], [0.14, '#ffe8a1'], [0.37, '#ac6928'],
    [0.66, '#fccc85'], [0.71, '#ffe1a4'], [1, '#8e5225']]) {
    brass.addColorStop(stop, tint)
  }
  function layer(radius, color) {
    c.fillStyle = color
    c.beginPath()
    c.roundRect(-radius, -radius, 2 * radius, 2 * radius, 0.019)
    c.fill()
  }
  c.shadowColor = '#000c'
  c.shadowBlur = edge * 0.052
  c.shadowOffsetY = edge * 0.041
  layer(0.534, '#1f0c08')
  c.shadowBlur = c.shadowOffsetY = 0
  c.translate(0, -0.006)
  layer(0.534, brass)
  layer(0.529, '#153c3d')
  layer(0.52, brass)
  layer(0.517, '#211912')
  c.restore()
}

function roundedTile() {
  const shape = new THREE.Shape()
  const r = 0.461
  const corner = 0.034
  shape.moveTo(-r + corner, -r)
  shape.lineTo(r - corner, -r)
  shape.quadraticCurveTo(r, -r, r, -r + corner)
  shape.lineTo(r, r - corner)
  shape.quadraticCurveTo(r, r, r - corner, r)
  shape.lineTo(-r + corner, r)
  shape.quadraticCurveTo(-r, r, -r, r - corner)
  shape.lineTo(-r, -r + corner)
  shape.quadraticCurveTo(-r, -r, -r + corner, -r)
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.139, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 4, curveSegments: 5,
  })
  geometry.translate(0, 0, -0.164)
  return geometry
}

function porcelain(texture, tile) {
  return new THREE.ShaderMaterial({
    uniforms: {
      photo: { value: texture },
      offset: { value: new THREE.Vector2(tile % 3, 2 - Math.floor(tile / 3)) },
      time: { value: 0 },
      focus: { value: 0 },
      shine: { value: 0 },
    },
    vertexShader: `
      varying vec3 local, facing, eye;
      void main() {
        local = position;
        facing = normalMatrix * normal;
        vec4 view = modelViewMatrix * vec4(position, 1.);
        eye = -view.xyz;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform sampler2D photo;
      uniform vec2 offset;
      uniform float focus, shine, time;
      varying vec3 local, facing, eye;
      void main() {
        vec2 uv = local.xy / .972 + .5;
        vec3 rgb = texture2D(photo, (offset + uv) / 3.).rgb;
        vec3 N = normalize(facing);
        float edge = smoothstep(.435, .47, max(abs(local.x), abs(local.y)));
        float diffuse = dot(N, normalize(vec3(-.56, .64, .69)));
        float metal = .4 + .6 * diffuse;
        vec3 gold = mix(vec3(.65,.37,.16), vec3(1.,.9,.57), metal);
        gold *= .87 + .23 * sin(local.z * 155.);
        gold += vec3(.4, .35, .2) * pow(max(0., diffuse), 14.);
        gold += focus * vec3(.57, .36, .06);
        rgb *= .82 + .26 * diffuse;
        rgb = mix(rgb, gold, max(edge * (.29 + .71 * focus), smoothstep(.0, .012, -local.z)));
        // Broad reflection of a window, broken up by the bevels.
        vec3 ray = reflect(-normalize(eye), N);
        float window = ray.x + .42 * ray.y + .045 * sin(time * .7);
        float gloss = pow(max(0., 1. - abs(window + .1)), 22.);
        rgb += vec3(.13, .15, .16) * gloss * (.55 + edge + focus);
        float sweep = shine - uv.x - .32 * uv.y;
        rgb += vec3(1., .84, .58) * exp(-abs(sweep) * 9.) * (.18 + .64 * edge);
        rgb += vec3(.08, .045, .01) * focus;
        gl_FragColor = vec4(rgb, 1.);
      }`,
  })
}

function puzzleWorld(renderer) {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera()
  const photo = new THREE.Texture(art.katong)
  photo.needsUpdate = true
  const shape = roundedTile()
  const tiles = Array.from({ length: 9 }, (_, i) => new THREE.Mesh(shape, porcelain(photo, i)))
  // A lifted piece casts a soft contact shadow onto the other pieces.
  const shadowMap = document.createElement('canvas')
  shadowMap.width = shadowMap.height = 128
  const ctx = shadowMap.getContext('2d')
  ctx.filter = 'blur(7px)'
  ctx.fillRect(19, 19, 90, 90)
  const alphaMap = new THREE.CanvasTexture(shadowMap)
  const plane = new THREE.PlaneGeometry(1.46, 1.46)
  const shadows = tiles.map(() => new THREE.Mesh(plane,
    new THREE.MeshBasicMaterial({ map: alphaMap, transparent: true, depthWrite: false })))
  scene.add(...tiles, ...shadows)
  const draw = (view, positions, edge) => {
    const { t, w, h } = view
    const distance = 12
    camera.position.set(0.29 * Math.sin(t * 0.65), -0.62 + 0.2 * Math.cos(t * 0.8), distance)
    camera.lookAt(0, 0, 0)
    camera.aspect = w / h
    camera.fov = 2 * Math.atan(1.5 * h / (edge * distance)) * 180 / Math.PI
    camera.updateProjectionMatrix()
    for (const pose of positions) {
      const { id, x, y, lift, focus, arc } = pose
      const mesh = tiles[id]
      mesh.position.set(x, -y, lift)
      mesh.rotation.set(0.14 * focus + 0.30 * arc, -0.18 * focus + 0.29 * arc, 0.14 * arc)
      const { uniforms } = mesh.material
      uniforms.focus.value = focus
      uniforms.shine.value = pose.shine
      uniforms.time.value = t
      const shadow = shadows[id]
      shadow.position.set(x + lift * 0.23, -y - lift * 0.3, 0.016)
      shadow.material.opacity = clamp(lift * 4) * 0.65
      shadow.visible = lift > 0.025
    }
    composite(view, renderer, scene, camera)
  }
  draw.close = () => disposeRenderer(renderer, shape, photo, plane, alphaMap,
    ...tiles.map(m => m.material), ...shadows.map(m => m.material))
  return draw
}

function paintTiles({ c, w, h }, positions, edge) {
  const cell = edge / 3
  const unit = art.katong.width / 3
  for (const { id, x, y, arc, lift, focus } of [...positions].sort((a, b) => a.lift - b.lift)) {
    c.save()
    c.translate(w / 2 + x * cell, h / 2 + y * cell)
    c.rotate(arc * 0.15 - focus * 0.05)
    c.scale(cell * (1 + lift * 0.14), cell * (1 + lift * 0.14))
    c.shadowColor = '#000c'
    c.shadowBlur = cell * 0.1
    c.shadowOffsetY = lift * cell * 0.21
    c.fillStyle = focus > 0.1 ? '#ffdb69' : '#af7e46'
    c.beginPath()
    c.roundRect(-0.49, -0.49, 0.98, 0.98, 0.05)
    c.fill()
    c.shadowBlur = c.shadowOffsetY = 0
    c.drawImage(art.katong, (id % 3) * unit, Math.floor(id / 3) * unit,
      unit, unit, -0.461, -0.461, 0.922, 0.922)
    c.restore()
  }
}

export function puzzle() {
  const tiles = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  for (let i = 8; i > 0; i--) {
    const j = Math.floor(Math.random() * i)
    ;[tiles[i], tiles[j]] = [tiles[j], tiles[i]]
  }
  const renderer = makeRenderer()
  const world = renderer && puzzleWorld(renderer)
  const backdrop = puzzleBackdrop()
  const poses = tiles.map((id, slot) => ({
    id, x: slot % 3 - 1, y: Math.floor(slot / 3) - 1,
    lift: 0, focus: 0, arc: 0, shine: -1, start: -1,
  }))
  let active = -1
  let moves = 0
  let solvedAt = Infinity
  const frame = (view) => {
    const { c, w, h, x, y, t, dt, pressed, hint } = view
    const edge = Math.min(w * 0.91, h * 0.71)
    const cell = edge / 3
    const left = (w - edge) / 2
    const top = (h - edge) / 2
    courtyard(view, backdrop)
    tray(view, edge)
    if (solvedAt === Infinity && pressed && x >= left && x < left + edge && y >= top && y < top + edge) {
      const pick = Math.floor((x - left) / cell) + 3 * Math.floor((y - top) / cell)
      if (active === -1) active = pick
      else {
        if (active !== pick) {
          // Start from the visible poses even on rapid, overlapping taps.
          for (const slot of [active, pick]) {
            const pose = poses[slot]
            pose.fromX = pose.x
            pose.fromY = pose.y
            pose.start = t
            pose.over = slot === active
          }
          ;[poses[active], poses[pick]] = [poses[pick], poses[active]]
          moves++
          if (poses.every((p, i) => p.id === i)) solvedAt = t
        }
        active = -1
      }
    }
    poses.forEach((pose, i) => {
      const elapsed = t - pose.start
      const progress = clamp(elapsed / 0.46)
      const ease = progress * progress * (3 - 2 * progress)
      const arc = Math.sin(Math.PI * progress)
      const selected = i === active ? 1 : 0
      pose.focus = mix(pose.focus, selected, 1 - Math.exp(-dt * 18))
      pose.arc = pose.over ? arc : -arc
      pose.x = mix(pose.fromX ?? pose.x, i % 3 - 1, ease) + pose.arc * 0.17
      pose.y = mix(pose.fromY ?? pose.y, Math.floor(i / 3) - 1, ease) - pose.arc * 0.2 - pose.focus * 0.066
      pose.lift = arc * (pose.over ? 0.92 : 0.36) + pose.focus * 0.39
      pose.shine = elapsed < 0.95 ? elapsed * 3.1 - 0.9 : (t % 5) * 2.2 - i % 3 - Math.floor(i / 3) * 0.3 - 0.3
    })
    const reveal = clamp((t - solvedAt - 0.48) * 2)
    if (reveal < 1) {
      const draw = world && !renderer.getContext().isContextLost() ? world : paintTiles
      draw(view, poses, edge)
    }
    if (reveal > 0) {
      c.globalAlpha = reveal
      c.drawImage(art.katong, left, top, edge, edge)
      c.globalAlpha = 1
    }
    c.save()
    c.globalCompositeOperation = 'lighter'
    const glint = (t % 4.8) * 0.61
    if (glint < 1) {
      c.globalAlpha = Math.sin(glint * Math.PI) * 0.86
      flare(c, left + glint * edge, top - edge * 0.026, edge * 0.075)
    }
    c.restore()
    hint(
      solvedAt < Infinity
        ? 'Katong in ' + moves + ' swaps!'
        : poses.filter((p, i) => p.id === i).length + ' / 9 in place  ·  Tap two tiles to swap',
    )
  }
  frame.close = world?.close
  return frame
}

// Keep a short time history in screen fractions. Sample by elapsed time, so
// a silk streamer follows the same path on 30 Hz and 120 Hz displays.
function tailPath(history, time) {
  let previous = 0
  const path = []
  for (let i = 0; i <= 64; i++) {
    const stamp = time - i * 0.018
    while (previous < history.length - 1 && history[previous + 1].t > stamp) previous++
    const a = history[previous]
    const b = history[previous + 1] ?? a
    const f = clamp((a.t - stamp) / Math.max(0.0001, a.t - b.t))
    path.push({ x: mix(a.x, b.x, f), y: mix(a.y, b.y, f) })
  }
  history.length = Math.min(history.length, previous + 2)
  return path
}

const silks = [
  ['#741731', '#d92123', '#ff7342'],
  ['#a03a0c', '#ff9e1e', '#ffea96'],
  ['#6f1114', '#e43b12', '#ffa351'],
  ['#9b4c21', '#ffc35f', '#fff8cc'],
  ['#8a0c1f', '#ec332a', '#ff9762'],
]

function streamer({ c, w, h, t }, path, span, index) {
  const colors = silks[index]
  const side = index - 2
  const length = 64 - 6 * Math.abs(side)
  const points = []
  for (let i = 0; i <= length; i++) {
    const s = i / length
    const wave = 4.5 * t - 11 * s + side * 0.6
    const spread = side * 0.116 + 0.14 * Math.sin(wave) + 0.06 * Math.sin(wave * 1.46)
    const wind = 0.34 * Math.sin(t * 0.89 - s * 2.4) - 0.23
    points.push({
      x: path[i].x * w + span * (side * 0.014 + s * (spread + wind)),
      y: path[i].y * h + span * s * (1.06 - Math.abs(side) * 0.085 + 0.065 * Math.cos(wave)),
    })
  }

  // Smooth cusps introduced by abrupt direction changes and slow frames.
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 1; i < length; i++) {
      const a = points[i - 1]
      const b = points[i + 1]
      points[i].x = mix(points[i].x, (a.x + b.x) / 2, 0.74)
      points[i].y = mix(points[i].y, (a.y + b.y) / 2, 0.74)
    }
  }

  let last
  for (let i = 0; i <= length; i++) {
    const { x, y } = points[i]
    const before = points[Math.max(0, i - 1)]
    const after = points[Math.min(length, i + 1)]
    const rot = Math.atan2(after.y - before.y, after.x - before.x)
    const s = i / length
    const twist = s * 12.5 - t * 4.8 + side * 0.93
    const face = Math.sin(twist)
    const width = (index % 2 ? 0.013 : 0.021) * span * (0.18 + 0.82 * Math.abs(face)) * (1 - 0.48 * s)
    const dx = Math.sin(rot) * width
    const dy = -Math.cos(rot) * width
    if (last) {
      // Shade across the curved fabric and stitch the two edges in gold.
      const shade = c.createLinearGradient(x - dx, y - dy, x + dx, y + dy)
      const light = 0.5 + 0.4 * Math.cos(twist)
      shade.addColorStop(0, colors[2])
      shade.addColorStop(0.08, colors[0])
      shade.addColorStop(light, colors[1])
      shade.addColorStop(0.94, face > 0 ? colors[2] : colors[0])
      shade.addColorStop(1, '#ffe999')
      c.fillStyle = shade
      c.beginPath()
      c.moveTo(last.x - last.dx, last.y - last.dy)
      c.lineTo(last.x + last.dx, last.y + last.dy)
      c.lineTo(x + dx, y + dy)
      c.lineTo(x - dx, y - dy)
      c.closePath()
      c.fill()
      c.lineWidth = 0.65
      c.strokeStyle = shade
      c.stroke()
    }
    last = { x, y, dx, dy }
  }
}

function phoenix({ c, t }, span, bank) {
  const image = art.phoenix
  const height = span * image.height / image.width
  // Warp narrow strips using matched tangents so the spar flexes continuously.
  const strips = 46
  const flutter = (f) => {
    const dist = Math.abs(f)
    const wing = clamp((dist - 0.16) / 0.84)
    const wave = Math.sin(t * 4.6 - dist * 1.65)
    return span * wing ** 1.55 * (0.088 * wave + 0.032 * Math.sin(t * 8 + f * 6) - f * bank * 0.11)
  }
  c.save()
  c.scale(1 - 0.14 * Math.abs(bank), 1 + 0.034 * Math.sin(4.6 * t))
  for (let i = 0; i < strips; i++) {
    const y = flutter(i * 2 / strips - 1)
    const nextY = flutter((i + 1) * 2 / strips - 1)
    const width = span / strips
    c.save()
    c.transform(1, (nextY - y) / width, 0, 1, i * width - span * 0.5, y)
    const source = image.width / strips
    c.drawImage(image, i * source, 0, source + image.width / span, image.height,
      0, -0.425 * height, width + 1, height)
    c.restore()
  }
  c.restore()
}

export function kite() {
  const history = []
  let u = 0.52
  let v = 0.35
  let bank = 0
  let cameraX = u
  let cameraY = v
  return (view) => {
    const { w, h, c, x, y, t, dt, held, hint } = view
    const old = u
    const portrait = w < h
    const breezeX = 0.5 + (portrait ? 0.13 : Math.min(0.28, 0.44 - 0.31 * h / w)) * Math.sin(t * 0.92)
    const breezeY = 0.36 + 0.087 * Math.cos(t * 1.6) + 0.031 * Math.sin(t * 2.3)
    u = mix(u, held ? x / w : breezeX, 1 - Math.exp(-dt * 5))
    v = mix(v, held ? y / h : breezeY, 1 - Math.exp(-dt * 5))
    const speed = (u - old) / Math.max(0.001, dt)
    bank = mix(bank, clamp(speed * 1.42, -0.68, 0.68), 1 - Math.exp(-dt * 6))
    cameraX = mix(cameraX, u, 1 - Math.exp(-dt * 1.7))
    cameraY = mix(cameraY, v, 1 - Math.exp(-dt * 1.7))
    const zoom = 1.08 + 0.05 * Math.sin(t * 0.62) + 0.09 * cameraY
    const crop = fit(view, art.barrage, zoom, 0.5 + (cameraX - 0.5) * 0.27)
    crop[1] *= clamp(0.55 + cameraY, 0.15, 1.9)
    c.drawImage(art.barrage, ...crop)
    const span = Math.min(0.625 * w, 0.52 * h) * (1 + 0.12 * Math.sin(t * 1.43) + 0.18 * (cameraY - 0.33))
    const X = u * w
    const Y = v * h
    const angle = bank + 0.095 * Math.sin(t * 3)
    const rootX = X - span * 0.175 * Math.sin(angle)
    const rootY = Y + span * 0.175 * Math.cos(angle)
    if (history[0]?.t === t) history.shift()
    history.unshift({ t, x: rootX / w, y: rootY / h })
    const path = tailPath(history, t)
    c.save()
    c.lineWidth = 1
    c.strokeStyle = '#452b2485'
    c.beginPath()
    c.moveTo(w * 0.58, h)
    c.quadraticCurveTo(X + w * 0.04, Y + h * 0.43, X, Y)
    c.stroke()
    c.translate(1, 0)
    c.strokeStyle = '#fff8dcdf'
    c.stroke()
    c.restore()
    for (let i = 0; i < silks.length; i++) streamer(view, path, span, i)
    c.save()
    c.translate(X, Y)
    c.rotate(angle)
    phoenix(view, span, bank)
    c.restore()
    c.save()
    c.globalCompositeOperation = 'lighter'
    const sunX = crop[0] + crop[2] * 0.326
    const sunY = crop[1] + crop[3] * 0.566
    const glow = h * (0.22 + 0.018 * Math.sin(t * 1.6))
    bloom(c, sunX, sunY, glow, glow, '#ff983c63')
    flare(c, sunX, sunY, glow * 0.64)
    c.restore()
    hint('Drag to fly. Let go to catch the breeze.')
  }
}
