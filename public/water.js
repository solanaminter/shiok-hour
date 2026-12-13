import { art, birds, clamp, cover, mix, oval, sparks, sprite, tau } from './canvas.js'

export function fishing() {
  let state = 'ready',
    start = 0,
    spot = 0.5,
    catches = 0
  return (view) => {
    const { c, w, h, t, x, pressed, hint } = view
    cover(view, art.jetty)
    sparks(view, 1, 0.57)
    birds(view, 0.31)
    let elapsed = t - start
    const bite = elapsed > 1.85 && elapsed < 3.35
    if (pressed) {
      if (state === 'waiting') {
        state = bite ? 'caught' : 'missed'
        if (bite) catches++
      } else {
        spot = clamp(x / w, 0.15, 0.85)
        state = 'waiting'
      }
      start = t
      elapsed = 0
    }
    const X = w * spot
    const Y = h * 0.69
    const size = Math.min(w, h)
    if (state === 'caught') {
      const chair = catches % 2 === 1
      const rise = 1 - Math.pow(1 - clamp(elapsed * 1.55), 3)
      const y = Y + h * (0.32 - 0.51 * rise) + Math.sin(elapsed * 3) * 9
      c.strokeStyle = '#fffcdbcc'
      c.lineWidth = 2
      c.beginPath()
      c.moveTo(w * 0.5, -10)
      c.lineTo(w * 0.5, y)
      c.stroke()
      sprite(
        c,
        chair ? art.chair : art.fish,
        w * 0.5,
        y + size * 0.2,
        size * (0.22 + 0.23 * rise),
        Math.sin(elapsed * 4) * 0.11,
      )
      for (let i = 1; i < 37; i++) {
        oval(
          c,
          w * 0.5 + Math.sin(i * 77) * size * elapsed * 0.7,
          Y + size * (elapsed * elapsed - elapsed * (0.5 + (i % 7) * 0.15)),
          3,
          6,
          '#fffbdeab',
        )
      }
      hint(chair ? 'Wah, a whole chair. Tap to cast again.' : 'A barramundi! Tap to cast again.')
      return
    }
    if (state !== 'waiting') {
      hint(state === 'ready' ? 'Tap the water to cast' : 'It got away! Tap to recast.')
      return
    }
    const cast = clamp(elapsed * 2)
    const bobX = mix(w * 0.88, X, cast)
    const bobY =
      mix(h, Y, cast) -
      Math.sin(cast * Math.PI) * h * 0.44 +
      Math.sin(t * (bite ? 28 : 4)) * (bite ? 14 : 4)
    c.beginPath()
    c.moveTo(w * 0.86, h)
    c.quadraticCurveTo(w * 0.78, h * 0.78, bobX, bobY)
    c.strokeStyle = '#fff7d4c9'
    c.lineWidth = 1.7
    c.stroke()
    if (cast === 1) {
      oval(c, X + Math.sin(t * 2) * 53, Y + 20, 57, 13, '#193a4744', Math.cos(t) * 0.25)
      for (let i = 0; i < 3; i++) {
        const pulse = (elapsed * (bite ? 1.8 : 0.5) + i / 3) % 1
        c.beginPath()
        c.ellipse(X, Y, 90 * pulse, 19 * pulse, 0, 0, tau)
        c.strokeStyle = 'rgba(255,255,230,' + (1 - pulse) + ')'
        c.stroke()
      }
    }
    oval(c, bobX, bobY, 11, 13, '#fff3df')
    oval(c, bobX, bobY - 6, 10, 8, '#ed411f')
    hint(bite ? 'Quick, tap to reel in!' : 'Wait for the float to jump…')
    if (elapsed >= 3.35) state = 'missed'
  }
}

export function sailing() {
  let boatX = 0.38,
    boatY = 0.8,
    course = 0,
    heading = 0
  const markers = [
    [0.74, 0.67],
    [0.25, 0.7],
    [0.6, 0.83],
    [0.13, 0.78],
    [0.82, 0.66],
  ]
  const wake = []
  return (view) => {
    const { c, w, h, t, x, y, held, dt, hint } = view
    cover(view, art.sea, 1.04, 0.5 + 0.045 * Math.sin(t * 0.33))
    sparks(view, 1, 0.68, 120)
    birds(view)
    const size = Math.min(w, h)
    if (held) {
      const turn = clamp(x / w, 0.05, 0.95) - boatX
      if (Math.abs(turn) > 0.015) heading = turn < 0 ? 1 : 0
      boatX += clamp(turn, -dt * 0.29, dt * 0.29)
      const coast = 0.65 + Math.max(0, 0.45 - boatX) * 0.28
      boatY += clamp(clamp(y / h, coast, 0.88) - boatY, -dt * 0.22, dt * 0.22)
    }
    if (course < markers.length) {
      const [u, v] = markers[course]
      const light = 0.5 + 0.5 * Math.sin(t * 5)
      const glow = c.createLinearGradient(0, (v - 0.3) * h, 0, v * h)
      glow.addColorStop(0, '#ffe55500')
      glow.addColorStop(1, '#ffe555db')
      c.fillStyle = glow
      c.fillRect(u * w - size * 0.02, (v - 0.3) * h, size * 0.04, h * 0.3)
      oval(c, u * w, v * h, size * 0.055, size * 0.015, '#fffacaaf')
      oval(c, u * w, v * h - 9, 9, 15, '#ed5428')
      oval(c, u * w, v * h - 20, 5 + light * 4, 5 + light * 4, '#fffa98')
      if (Math.hypot((u - boatX) * w, (v - boatY) * h) < size * 0.075) course++
    }
    if (held) wake.push({ u: boatX, v: boatY, born: t })
    while (wake.length && t - wake[0].born > 1.4) wake.shift()
    for (const dot of wake) {
      const age = t - dot.born
      oval(
        c,
        w * dot.u,
        h * dot.v,
        size * (0.055 + 0.025 * age),
        2,
        'rgba(255,255,255,' + (0.38 - age * 0.25) + ')',
      )
    }
    c.save()
    c.translate(boatX * w, boatY * h + Math.sin(t * 2) * 4)
    c.scale(heading ? -1 : 1, 1)
    sprite(c, art.boat, 0, 0, size * (boatY - 0.32) * 0.53, 0.05 * Math.sin(t * 2))
    c.restore()
    hint(
      course === markers.length
        ? 'Made it to Ubin. Stay for a swim?'
        : course + ' / 5  ·  Hold to sail to each light',
    )
  }
}

export function monsoon() {
  let fog, ctx, previous
  return (view) => {
    const { c, w, h, dt, t, x, y, held, hint } = view
    cover(view, art.rain, 1, 0.62)
    if (!fog || fog.width !== w || fog.height !== h) {
      fog = document.createElement('canvas')
      fog.width = w
      fog.height = h
      ctx = fog.getContext('2d')
      ctx.filter = 'blur(12px)'
      cover({ ...view, c: ctx }, art.rain, 1.09, 0.62)
      ctx.filter = 'none'
      ctx.fillStyle = '#c9e3ef66'
      ctx.fillRect(0, 0, w, h)
      previous = null
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = dt * 0.13
    ctx.fillStyle = '#b6d3e3'
    ctx.fillRect(0, 0, w, h)
    ctx.globalAlpha = 1
    if (held) {
      ctx.globalCompositeOperation = 'destination-out'
      ctx.lineWidth = Math.min(w, h) * 0.158
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(previous?.x ?? x, previous?.y ?? y)
      ctx.lineTo(x + 0.01, y)
      ctx.stroke()
    }
    previous = held ? { x, y } : null
    c.drawImage(fog, 0, 0)
    for (let i = 1; i < 265; i++) {
      const speed = (i % 9) ** 3 * 0.00024
      const u = w * (0.5 + 0.5 * Math.sin(i * 97.21)) + 3 * Math.sin(i + t * speed * 23)
      const v = h * ((i * 0.618 + t * speed) % 1)
      const r = 1 + (i % 5)
      oval(c, u, v, r, r * 1.44, '#00335642')
      oval(c, u, v + r * 0.66, r * 0.7, r * 0.63, '#daf3ff75')
      oval(c, u - r * 0.32, v - r * 0.62, r * 0.32, r * 0.26, '#fffc')
    }
    hint('Draw on the steamed-up window')
  }
}
