import { art, clamp, mix, oval, sprite } from './canvas.js'

const menu = [
  {
    name: 'Kopi',
    image: 'coffeeCart',
    cost: 3,
    power: 2,
    cooldown: 0.46,
    color: '#ffc35b',
    detail: 'Fast',
  },
  {
    name: 'Ice',
    image: 'snowCart',
    cost: 3,
    power: 1,
    cooldown: 0.75,
    color: '#8dedff',
    detail: 'Slow',
  },
  {
    name: 'Satay',
    image: 'sateCart',
    cost: 5,
    power: 4,
    cooldown: 1.06,
    color: '#ff9863',
    detail: 'Splash',
  },
]

const waves = [
  { count: 8, gap: 0.82, health: 8, speed: 0.159 },
  { count: 13, gap: 0.68, health: 14, speed: 0.184 },
  { count: 19, gap: 0.59, health: 25, speed: 0.205 },
]

function plinth(index) {
  return { x: 0.29 + (index % 3) * 0.21, y: index < 3 ? 0.4 : 0.66 }
}

// Progress is measured in horizontal screen widths. Keep the game simulation
// independent of the painted map's aspect ratio, even during a rotation.
function route(d) {
  if (d < 0.76) return { x: d, y: 0.27 }
  if (d < 1.14) {
    const angle = ((d - 0.76) * Math.PI) / 0.38
    return { x: 0.76 + 0.115 * Math.sin(angle), y: 0.4 - 0.13 * Math.cos(angle) }
  }
  if (d < 1.66) return { x: 0.76 - (d - 1.14), y: 0.53 }
  if (d < 2.04) {
    const angle = ((d - 1.66) * Math.PI) / 0.38
    return { x: 0.24 - 0.115 * Math.sin(angle), y: 0.66 - 0.13 * Math.cos(angle) }
  }
  return { x: 0.24 + (d - 2.04), y: 0.79 }
}

function near(a, b, radius) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < radius ** 2
}

export function patrol() {
  let money = 6,
    lives = 5,
    wave = 0,
    remaining = waves[0].count,
    wait = 0.6
  let running = false,
    finished = false,
    choice = 0,
    message = '',
    until = 0
  let birds = [],
    effects = []
  const pads = Array.from({ length: 6 }, (_, i) => ({ ...plinth(i), level: 0, cooldown: 0 }))

  function place(pad, t, tone) {
    const price = pad.level ? 4 : menu[choice].cost
    if (pad.level === 2 || money < price) {
      message = pad.level === 2 ? 'Already upgraded' : 'Need $' + (price - money) + ' more'
      until = t + 1.1
      tone(160, 96, 0.16)
      return
    }
    if (!pad.level) pad.item = menu[choice]
    pad.level++
    pad.built = t
    money -= price
    running = true
    tone(490, 980, 0.18)
    until = 0
  }

  function spawn() {
    const spec = waves[wave]
    const boss = wave === waves.length - 1 && remaining === 1
    const big = boss || remaining % 5 === 0
    const hp = spec.health * (boss ? 6 : big ? 2 : 1)
    birds.push({
      ...route(0),
      d: 0,
      hp,
      max: hp,
      big,
      boss,
      speed: spec.speed * (big ? 0.81 : 1),
      frost: 0,
      flash: 0,
    })
    remaining--
    wait = spec.gap
  }

  function feed(pad, t, tone) {
    const target = birds.filter((b) => b.hp > 0 && near(pad, b, 0.236)).sort((a, b) => b.d - a.d)[0]
    if (!target) return
    const item = pad.item
    const power = item.power * (pad.level === 2 ? 1.75 : 1)
    pad.cooldown = item.cooldown
    pad.fired = t
    for (const bird of birds) {
      if (bird.hp <= 0) continue
      if (bird !== target && (item !== menu[2] || !near(target, bird, 0.154))) continue
      bird.hp -= power
      bird.flash = t + 0.11
      if (item === menu[1]) bird.frost = t + 1.6
      if (bird.hp <= 0) {
        money += bird.big ? 2 : 1
        effects.push({ ...bird, t, bonus: bird.big ? 2 : 1 })
      }
    }
    effects.push({ x: target.x, y: target.y, pad, t, color: item.color })
    if (item === menu[1]) tone(1250, 1760, 0.085)
    else if (item === menu[2]) tone(330, 110, 0.15)
    else tone(630, 380, 0.068)
  }

  function advance(dt, t, tone) {
    wait -= dt
    if (remaining && wait <= 0) spawn()
    for (const bird of birds) {
      bird.d += dt * bird.speed * (bird.frost > t ? 0.45 : 1)
      Object.assign(bird, route(bird.d))
      if (bird.d >= 2.66) {
        bird.hp = 0
        lives = Math.max(0, lives - (bird.boss ? 5 : 1))
        tone(310, 89, 0.29)
      }
    }
    for (const pad of pads) {
      if (!pad.level) continue
      pad.cooldown -= dt
      if (pad.cooldown <= 0) feed(pad, t, tone)
    }
    birds = birds.filter((b) => b.hp > 0)
    if (!lives || (!remaining && !birds.length && wave === waves.length - 1)) {
      finished = true
      tone(lives ? 520 : 240, lives ? 1040 : 82, 0.55)
    } else if (!remaining && !birds.length) {
      wave++
      wait = 2.5
      remaining = waves[wave].count
      money += 2
      message = 'Wave ' + (wave + 1) + ' incoming · $2 bonus'
      until = t + 2
    }
  }

  return function draw({ w, h, c, t, dt, x, y, pressed, hint, tone = () => {} }) {
    const tall = w < h
    const size = Math.min(w, h)
    const cardW = Math.min(w * (tall ? 0.31 : 0.173), 193)
    const cardH = Math.min(63, Math.max(37, h * 0.072))
    const cardY = tall ? Math.max(102, h * 0.155) : h * 0.113
    const center = (i) => w / 2 + (i - 1) * (cardW + 6)
    const scaleX = (p) => p.x * w
    const scaleY = (p) => (p.y + (tall ? 0.006 : 0)) * h
    c.drawImage(tall ? art.marketTall : art.market, 0, 0, w, h)

    function box(cx, cy, width, height, fill, border) {
      c.beginPath()
      c.roundRect(cx - width / 2, cy - height / 2, width, height, Math.min(16, height * 0.3))
      c.fillStyle = fill
      c.fill()
      if (border) {
        c.lineWidth = 2
        c.strokeStyle = border
        c.stroke()
      }
    }
    function label(text, x, y, size, color = '#fff6db') {
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = 'bold ' + size + 'px Sans, sans-serif'
      c.fillStyle = color
      c.fillText(text, x, y)
    }

    if (pressed && !finished) {
      const item = menu.findIndex(
        (_, i) => Math.abs(center(i) - x) < cardW / 2 && Math.abs(y - cardY) < cardH / 2,
      )
      if (item >= 0) {
        choice = item
        message = menu[item].name + ' · ' + ['Serves fast', 'Slows mynahs', 'Feeds a group'][choice]
        until = t + 1.6
        tone(570, 760, 0.1)
      } else {
        const pad = pads.find(
          (p) =>
            Math.abs(x - scaleX(p)) < Math.max(22, size * 0.084) &&
            Math.abs(y - scaleY(p) + (p.level ? 0.032 * size : 0)) < Math.max(20, 0.072 * size),
        )
        if (pad) place(pad, t, tone)
      }
    }
    if (running && !finished) advance(dt, t, tone)
    for (const [i, item] of menu.entries()) {
      const cx = center(i)
      const active = choice === i
      box(cx, cardY, cardW, cardH, active ? '#342315f5' : '#101f28f2', active ? item.color : '#fff2cf55')
      const iconSize = Math.min(cardH * 0.95, cardW * 0.33)
      sprite(c, art[item.image], cx - cardW * 0.3, cardY + iconSize * 0.46, iconSize)
      const font = clamp(cardW * 0.105, 10, 17)
      label(item.name + '  $' + item.cost, cx + cardW * 0.116, cardY - cardH * 0.145, font, item.color)
      label(item.detail, cx + cardW * 0.116, cardY + cardH * 0.167, font * 0.84, '#f6e7d1')
    }

    for (const pad of pads) {
      const px = scaleX(pad),
        py = scaleY(pad)
      if (!pad.level) {
        const pulse = (0.5 + 0.5 * Math.sin(t * 3)) * 0.014
        oval(c, px, py, size * (0.057 + pulse), size * (0.039 + pulse), '#fff5a575')
        oval(c, px, py, size * 0.039, size * 0.029, '#233332df')
        label('+', px, py, Math.max(18, size * 0.045), '#ffeb9d')
        continue
      }
      const age = clamp((t - pad.built) * 5)
      const bounce = 1 + 0.21 * Math.sin(age * Math.PI) - 0.08 * clamp(1 - (t - (pad.fired ?? -2)) * 6)
      oval(c, px, py, size * 0.072, size * 0.03, '#1625229c')
      sprite(c, art[pad.item.image], px, py + size * 0.023, size * 0.154 * bounce)
      if (pad.level === 2 || money >= 4) {
        const text = pad.level === 2 ? 'Lv 2' : '↑ $4'
        const font = clamp(size * 0.022, 10, 15)
        box(px, py + size * 0.032, font * 3.4, font * 1.55, '#10252b', pad.item.color)
        label(text, px, py + size * 0.032, font, pad.item.color)
      }
    }

    for (const bird of birds) {
      const px = scaleX(bird),
        py = scaleY(bird)
      const height = size * (bird.boss ? 0.148 : bird.big ? 0.113 : 0.088)
      const hop = bird.d * 13
      const lift = height * 0.14 * Math.abs(Math.sin(hop * Math.PI))
      const frame = bird.big ? 5 + 2 * (Math.floor(hop * 2) % 2) : Math.floor(hop * 4) % 4
      oval(c, px, py, height * 0.36, height * 0.096, '#2c19289e')
      c.save()
      c.translate(px, py - lift)
      if (bird.d > 0.95 && bird.d < 1.85) c.scale(-1, 1)
      if (bird.flash > t) c.filter = 'brightness(1.8)'
      c.drawImage(
        art.mynah,
        (frame % 4) * 256,
        Math.floor(frame / 4) * 256,
        256,
        256,
        -height / 2,
        -height,
        height,
        height,
      )
      c.restore()
      const length = height * 0.73
      const hpY = py - height - lift
      box(px, hpY, length, 5, '#132426')
      const ratio = bird.hp / bird.max
      box(
        px - ((1 - ratio) * length) / 2,
        hpY,
        length * ratio,
        4,
        bird.frost > t ? '#74ebff' : '#dbef80',
      )
    }

    effects = effects.filter((e) => t - e.t < (e.bonus ? 0.72 : 0.21))
    for (const e of effects) {
      const age = t - e.t
      const endX = scaleX(e),
        endY = scaleY(e) - size * 0.045
      if (e.bonus) {
        c.save()
        c.globalAlpha = clamp((0.72 - age) * 3)
        c.shadowBlur = 4
        c.shadowColor = '#1e1710'
        label('+$' + e.bonus, endX, endY - age * size * 0.14, clamp(size * 0.035, 14, 25), '#ffeb74')
        c.restore()
      } else {
        const u = clamp(age / 0.17)
        const startX = scaleX(e.pad),
          startY = scaleY(e.pad) - size * 0.1
        c.save()
        c.shadowBlur = 10
        c.shadowColor = e.color
        for (let j = 0; j < 6; j++) {
          const f = clamp(u - j * 0.035),
            r = (0.013 - j * 0.0018) * size
          oval(
            c,
            mix(startX, endX, f),
            mix(startY, endY, f) - size * 0.07 * Math.sin(f * Math.PI),
            r,
            r,
            j ? e.color : '#fffbdc',
          )
        }
        c.restore()
      }
    }

    if (finished) {
      c.fillStyle = '#081e28aa'
      c.fillRect(0, 0, w, h)
      box(w / 2, h / 2, Math.min(w * 0.9, 490), Math.min(h * 0.33, 160), '#10282bf5', '#ffce77')
      label(
        lives ? 'Supper saved!' : 'The mynahs ate it all',
        w / 2,
        h * 0.5 - 17,
        clamp(size * 0.061, 19, 32),
        '#ffdf86',
      )
      label(
        lives ? lives + ' of 5 plates left' : 'Made it to wave ' + (wave + 1),
        w / 2,
        h * 0.5 + 21,
        17,
      )
      hint('Tap restart to play again')
    } else if (t < until) hint(message)
    else if (!running) hint('$6 · Tap + to open a stall')
    else
      hint(
        '$' +
          money +
          '  ·  Wave ' +
          (wave + 1) +
          '/3  ·  ' +
          lives +
          (lives === 1 ? ' plate' : ' plates'),
      )
  }
}
