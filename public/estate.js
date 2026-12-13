import { art, birds, clamp, cover, fit, mix, oval, tau } from './canvas.js'

export function train() {
  let front = -0.09,
    speed = 0.27,
    braking = false,
    stopped = false
  return (view) => {
    const { c, w, h, pressed, dt, hint } = view
    cover(view, art.train)
    birds(view)
    const [, top, , height] = fit(view, art.train)
    const rail = top + height * 0.633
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
    c.fillStyle = '#fff3b754'
    c.fillRect(w * (target - 0.04), rail - height * 0.165, 0.08 * w, height * 0.165)
    c.strokeStyle = '#fff7a4'
    c.lineWidth = 3
    c.beginPath()
    c.moveTo(w * target, rail - height * 0.204)
    c.lineTo(w * target, rail)
    c.stroke()
    c.beginPath()
    c.moveTo(w * target - 12, rail - height * 0.21)
    c.lineTo(w * target + 12, rail - height * 0.21)
    c.lineTo(w * target, rail - height * 0.185)
    c.fillStyle = '#fff7a4'
    c.fill()
    const car = Math.min(height * 0.56, w * 0.77)
    for (let i = 0; i < 6; i++) {
      const end = front * w - i * car
      if (end < 0) break
      const sourceWidth = i === 0 ? art.mrt.width : art.mrt.width * 0.81
      c.fillStyle = '#22303a'
      c.fillRect(end - car - 3, rail - car * 0.17, 8, car * 0.14)
      c.drawImage(
        art.mrt,
        0,
        0,
        sourceWidth,
        art.mrt.height,
        end - car,
        rail - car * 0.211,
        car - 2,
        car * 0.235,
      )
    }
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

export function nightfall() {
  let night = false,
    transition = 1,
    u = 0.5,
    v = 0.5
  return (view) => {
    const { c, w, h, t, x, y, dt, pressed, hint } = view
    if (pressed && transition >= 1) {
      night = !night
      u = x / w
      v = y / h
      transition = 0
    }
    transition = clamp(transition + dt * 0.83)
    if (transition < 1) cover(view, night ? art.day : art.night, 1, 0.62)
    c.save()
    if (transition < 1) {
      c.beginPath()
      c.arc(w * u, h * v, Math.hypot(w, h) * (1 - (1 - transition) ** 2), 0, tau)
      c.clip()
    }
    cover(view, night ? art.night : art.day, 1, 0.62)
    c.globalCompositeOperation = 'lighter'
    for (let i = 1; i < 72; i++) {
      const glow = 0.5 + 0.5 * Math.cos(t * 2 + i * 73)
      const X = w * (0.5 + 0.52 * Math.sin(i * 72 + t * 0.084))
      const Y = h * (0.53 + 0.42 * Math.sin(i * 53 + t * 0.12))
      c.globalAlpha = glow * (night ? 0.89 : 0.32)
      oval(c, X, Y, 2, 2, '#ffd169')
      oval(c, X, Y, 7, 7, '#d69d2624')
      oval(c, X, Y, 15, 15, '#dfb0320e')
    }
    c.restore()
    hint(night ? 'Tap for the morning shift' : 'Tap anywhere to bring on the night')
  }
}

export function puzzle() {
  const tiles = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  for (let i = 8; i > 0; i--) {
    const j = Math.floor(Math.random() * i)
    ;[tiles[i], tiles[j]] = [tiles[j], tiles[i]]
  }
  let active = -1,
    moves = 0
  return (view) => {
    const { c, w, h, x, y, pressed, hint } = view
    const edge = Math.min(w * 0.93, h * 0.71)
    const cell = edge / 3
    const left = (w - edge) / 2
    const top = (h - edge) / 2
    cover(view, art.katong)
    c.fillStyle = '#182728be'
    c.fillRect(0, 0, w, h)
    const solved = () => tiles.every((tile, i) => tile === i)
    if (!solved() && pressed && x >= left && x < left + edge && y >= top && y < top + edge) {
      const pick = Math.floor((x - left) / cell) + 3 * Math.floor((y - top) / cell)
      if (active === -1) active = pick
      else {
        if (active !== pick) {
          ;[tiles[active], tiles[pick]] = [tiles[pick], tiles[active]]
          moves++
        }
        active = -1
      }
    }
    const done = solved()
    const unit = art.katong.width / 3
    tiles.forEach((tile, i) => {
      const X = left + (i % 3) * cell
      const Y = top + Math.floor(i / 3) * cell
      const inset = done ? 0 : i === active ? 8 : 2
      c.drawImage(
        art.katong,
        (tile % 3) * unit,
        Math.floor(tile / 3) * unit,
        unit,
        unit,
        X + inset,
        Y + inset,
        cell - inset * 2,
        cell - inset * 2,
      )
      if (active === i) {
        c.strokeStyle = '#ffda64'
        c.lineWidth = 4
        c.strokeRect(X + 3, Y + 3, cell - 6, cell - 6)
      }
    })
    hint(
      done
        ? 'Katong in ' + moves + ' swaps!'
        : tiles.filter((tile, i) => tile === i).length + ' / 9 in place  ·  Tap two tiles to swap',
    )
  }
}

export function kite() {
  const trail = []
  let u = 0.52,
    v = 0.35,
    angle = 0
  return (view) => {
    const { w, h, c, x, y, t, dt, held, hint } = view
    cover(view, art.kite)
    const size = Math.min(w, h)
    const old = u
    u = mix(u, held ? x / w : 0.5 + 0.31 * Math.sin(t * 0.92), 1 - Math.exp(-dt * 5))
    v = mix(v, held ? y / h : 0.36 + 0.15 * Math.cos(t * 1.6), 1 - Math.exp(-dt * 5))
    angle = mix(angle, clamp((u - old) / Math.max(0.001, dt), -0.65, 0.65), 1 - Math.exp(-dt * 6))
    const radius = size * 0.098
    const X = u * w,
      Y = v * h
    c.lineWidth = 1.2
    c.strokeStyle = '#fff9d9d9'
    c.beginPath()
    c.moveTo(w * 0.58, h * 0.92)
    c.quadraticCurveTo(w * 0.57, Y + h * 0.18, X, Y)
    c.stroke()
    trail.unshift({ x: u, y: v })
    if (trail.length > 65) trail.pop()
    ;['#e34736', '#ffb746', '#fff1a6'].forEach((color, j) => {
      c.strokeStyle = color
      c.lineCap = 'round'
      let px = X,
        py = Y
      trail.forEach((p, i) => {
        const a = i / 65
        const nx = p.x * w + size * a * (0.074 * Math.sin(t * 5 - i * 0.13 + j) + 0.062 * (j - 1))
        const ny = p.y * h + size * a * 0.32
        c.lineWidth = (1 - a) * size * 0.009
        c.beginPath()
        c.moveTo(px, py)
        c.lineTo(nx, ny)
        c.stroke()
        px = nx
        py = ny
      })
    })
    c.save()
    c.translate(X, Y)
    c.rotate(angle + 0.15 * Math.sin(3 * t))
    c.scale(radius, radius)
    const points = [
      [0, -1],
      [0.85, -0.2],
      [0, 1.17],
      [-0.85, -0.2],
    ]
    points.forEach((point, i) => {
      c.beginPath()
      c.moveTo(0, -0.2)
      c.lineTo(...point)
      c.lineTo(...points[(i + 1) % 4])
      c.closePath()
      c.fillStyle = ['#ffdf73', '#f05531', '#bc2925', '#ff9546'][i]
      c.fill()
      c.strokeStyle = '#fff5bd'
      c.lineWidth = 0.015
      c.stroke()
    })
    c.restore()
    hint('Drag to fly. Let go to catch the breeze.')
  }
}
