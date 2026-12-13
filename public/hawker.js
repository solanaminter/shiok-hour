import { art, clamp, cover, fit, oval, tau } from './canvas.js'

export function kopi() {
  let zoom = 0
  return (view) => {
    const { c, w, h, held, dt, hint, t } = view
    const images = [art.kopi, art.hawker, art.city]
    zoom += dt * (held ? 1.04 : 0.31)
    const level = Math.floor(zoom)
    const phase = zoom - level
    const ratio = 7
    cover(view, images[level % 3], ratio ** phase)
    // A feathered portal expands into the next view at the same logarithmic speed.
    const fade = clamp((phase - 0.55) / 0.45)
    const next = images[(level + 1) % 3]
    c.save()
    c.beginPath()
    c.arc(w / 2, h / 2, Math.hypot(w, h) * 0.51 * ratio ** (phase - 1), 0, tau)
    c.clip()
    c.globalAlpha = fade * fade * (3 - 2 * fade)
    cover(view, next, 1)
    c.restore()
    for (let i = 0; i < 36; i++) {
      const d = Math.min(w, h) * (0.15 + 0.52 * ((zoom + i * 0.27) % 1) ** 2)
      const angle = 3.61 * i + t * 0.12
      oval(c, w / 2 + d * Math.sin(angle), h / 2 + d * Math.cos(angle), 2, 2, '#ffe27793')
    }
    hint('Hold to dive deeper  ·  ' + ['Kopi O', 'Hawker centre', 'Marina Bay'][level % 3])
  }
}

export function ice() {
  const shards = []
  const holes = []
  let cleared = false
  return (view) => {
    const { w, h, c, x, y, dt, pressed, held, hint } = view
    const [left, top, width, height] = fit(view, art.ice)
    const u = (x - left) / width
    const v = (y - top) / height
    const offset = Math.hypot((u - 0.5) * 1.8, v - 0.46)
    if (cleared && pressed) {
      holes.length = 0
      cleared = false
    } else if (
      !cleared &&
      (pressed || held) &&
      offset < 0.38 &&
      holes.every((point) => Math.hypot((u - point.u) * 1.8, v - point.v) > 0.077)
    ) {
      holes.push({ u, v })
      for (let i = 0; i < 45; i++) {
        const angle = Math.random() * tau
        const radius = 0.083 * Math.random()
        const sx = u + (Math.cos(angle) * radius) / 1.8
        const sy = v + Math.sin(angle) * radius
        shards.push({
          sx,
          sy,
          x: sx,
          y: sy,
          dx: 0.34 * Math.cos(angle) * Math.random(),
          dy: -0.25 - 0.63 * Math.random(),
          size: 0.009 + Math.random() * 0.034,
          spin: angle,
        })
      }
      if (holes.length >= 8) cleared = true
    }
    cover(view, art.empty)
    if (!cleared) {
      c.save()
      // Clip each scoop separately so overlapping scoops stay transparent.
      for (const point of holes) {
        c.beginPath()
        c.rect(0, 0, w, h)
        c.arc(left + width * point.u, top + height * point.v, height * 0.114, 0, tau, true)
        c.clip('evenodd')
      }
      cover(view, art.ice)
      c.restore()
    }
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i]
      s.x += s.dx * dt
      s.y += s.dy * dt
      s.dy += dt * 1.95
      s.spin += dt * 6
      if (s.y > 1.2) {
        shards.splice(i, 1)
        continue
      }
      const r = height * s.size
      c.save()
      c.translate(left + s.x * width, top + s.y * height)
      c.rotate(s.spin)
      c.beginPath()
      c.moveTo(-r, -r * 0.3)
      c.lineTo(0, -r)
      c.lineTo(r, r * 0.46)
      c.lineTo(-r * 0.46, r)
      c.closePath()
      c.clip()
      const pixels = s.size * art.ice.height
      c.drawImage(
        art.ice,
        s.sx * art.ice.width - pixels,
        s.sy * art.ice.height - pixels,
        2 * pixels,
        2 * pixels,
        -r,
        -r,
        2 * r,
        2 * r,
      )
      c.strokeStyle = '#fff7'
      c.stroke()
      c.restore()
    }
    hint(
      cleared
        ? 'Brain freeze! Tap for another bowl.'
        : 'Tap or swipe the ice  ·  ' + holes.length + ' / 8',
    )
  }
}
