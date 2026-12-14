import { art, clamp, mix, oval, tau } from './canvas.js'

const menu = [
  {
    name: 'Kopi',
    image: 'coffeeCart',
    cost: 3,
    power: 2,
    cooldown: 0.46,
    color: '#ffd16a',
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
    color: '#ff8757',
    detail: 'Splash',
  },
]

const waves = [
  { count: 8, gap: 0.82, health: 8, speed: 0.159 },
  { count: 13, gap: 0.68, health: 14, speed: 0.184 },
  { count: 19, gap: 0.59, health: 25, speed: 0.205 },
]

function plinth(index) {
  const column = index % 3
  return { column, x: 0.29 + column * 0.21, y: index < 3 ? 0.4 : 0.66 }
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

function heading(d) {
  return Math.PI * (clamp((d - 0.76) / 0.38) - clamp((d - 1.66) / 0.38))
}

// Leave room for the next bird's crest as the path turns towards the viewer.
function rightBend(d) {
  return clamp(1 - Math.abs(d - 0.95) / 0.24)
}

// Spread out along the paving first. Targeting, speed and arrival times
// still use the unmodified distance, even when a bird pauses to let one by.
function spaceFlock(birds, dt, w, h) {
  const size = Math.min(w, h)
  // Keep a little of the previous ordering so a group slowed by ice
  // overtakes one bird at a time instead of all swapping places at once.
  const line = birds.map((bird) => ({ bird, goal: bird.d, order: mix(bird.d, bird.visualD, 0.52) }))
  line.sort((a, b) => a.order - b.order || a.bird.seed - b.bird.seed)
  // Relax neighbours together so making room for a scarf doesn't push
  // the next two birds into each other at the entrance.
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 1; i < line.length; i++) {
      const back = line[i - 1]
      const front = line[i]
      const mid = (back.bird.d + front.bird.d) / 2
      const angle = heading(mid)
      const stride = (back.bird.big || front.bird.big ? 0.122 : 0.11) + 0.04 * rightBend(mid)
      const spacing = (stride * size) / Math.hypot(w * Math.cos(angle), h * Math.sin(angle))
      const shift = Math.max(0, spacing - (front.goal - back.goal)) * 0.5
      back.goal = Math.max(back.goal - shift, back.bird.d - 0.085)
      front.goal = Math.min(front.goal + shift, front.bird.d + 0.085)
    }
  }
  for (const { bird, goal } of line) {
    bird.visualD = clamp(goal, bird.visualD, bird.visualD + dt * 0.4)
  }

  // Take opposite sides during the actual crossover. Measure in pixels so
  // the same arc works on both narrow portrait bends and wide straights.
  for (const bird of birds) {
    const p = route(bird.visualD)
    let pass = 0
    for (const other of birds) {
      if (bird === other || Math.abs(bird.visualD - other.visualD) > 0.14) continue
      const q = route(other.visualD)
      const distance = Math.hypot((p.x - q.x) * w, (p.y - q.y) * h)
      // Start banking before the follower's toes reach a scarfed bird's
      // meter. Otherwise the two silhouettes briefly close off its slot.
      const bend = bird.big !== other.big ? rightBend((bird.visualD + other.visualD) / 2) : 0
      const u = clamp((0.115 + 0.069 * bend - distance / size) / 0.07)
      const side = Math.sign(bird.lane - other.lane || bird.seed - other.seed)
      pass += side * u * u * (3 - 2 * u)
    }
    bird.pass = clamp(pass, -1, 1)
  }
}

// The two paintings have slightly different paving. Follow the centre of
// the bricks, alternating sides of the line as it curves around each bend.
function footfall({ w, h, tall, size, ceiling, gap }, bird) {
  const d = Math.min(bird.visualD, 2.66)
  const p = route(d)
  const angle = heading(d)
  const normal = Math.atan2(h * Math.sin(angle), w * Math.cos(angle))
  // The head-on poses are narrower. Keep both passing tracks on the
  // brickwork, including the inside lane beside the portrait flower bed.
  const bend = Math.sin(angle)
  const track = mix(0.009, 0.013, bend) * bird.lane
  // The passing birds face the viewer at the hairpin. Give their heads
  // separate lanes even in the instant when both have the same progress.
  const passingLane = 0.019 + 0.012 * rightBend(d)
  const lane = size * mix(track, passingLane * Math.sign(bird.pass), Math.abs(bird.pass))
  const entry = clamp((0.95 - d) / 0.19)
  const middle = clamp(Math.min(d - 0.95, 1.85 - d) / 0.19)
  const rear = tall ? -0.008 : 0.011
  const middleOffset = tall ? 0.006 : 0.019
  const front = tall ? 0 : 0.008 * clamp((d - 1.85) / 0.19)
  const ground = h * (p.y + entry * rear + middle * middleOffset + front) + lane * Math.cos(normal)
  // Reserve a strip for the meter under the cards and below each row
  // of stalls. Ease out of the restriction in the open bends.
  const scale = tall ? Math.min(size * 1.08, h * 0.72) : size
  const bossScale = 0.12 - middle * 0.008
  const natural = scale * (bird.boss ? bossScale : bird.big ? 0.102 : 0.086)
  const barHeight = clamp(natural * 0.083, 4, 7) + 4
  const lastRow = clamp((d - 1.85) / 0.19)
  const counter = h * (middle * 0.4 + lastRow * 0.66) + size * 0.04
  const headroom = Math.max(ceiling, counter) + barHeight + 2 * gap
  // Use the front half of the wide lanes before shrinking a walker to
  // fit below a counter. The portrait painting has deeper paving.
  const nearEdge = entry ? (tall ? 0.273 : 0.295) : lastRow ? 0.817 : 0.566
  const y = Math.max(ground, Math.min(nearEdge * h, headroom + natural * 0.86))
  // Keep the boss broad even where the last row leaves little vertical
  // space. Its walking pose ducks slightly under the meter instead.
  const height = clamp(y - headroom, natural * (bird.boss && lastRow ? 0.84 : 0.56), natural)
  return {
    x: w * (p.x - (tall && d > 1.66 ? 0.017 : 0) * bend) - lane * Math.sin(normal),
    y,
    height,
    barHeight,
    headroom,
    d,
  }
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
  let waveStart = -Infinity,
    bossEntry = -Infinity,
    selected = -Infinity,
    startled = -Infinity,
    firstPeck = Infinity,
    ended = -Infinity,
    stolen = -Infinity
  let birds = [],
    effects = []
  const pads = Array.from({ length: 6 }, (_, i) => ({ ...plinth(i), level: 0, cooldown: 0 }))

  function place(pad, t, tone) {
    const price = pad.level ? 4 : menu[choice].cost
    if (pad.level === 2 || money < price) {
      pad.denied = t
      message = pad.level === 2 ? 'Already upgraded' : 'Need $' + (price - money) + ' more'
      until = t + 1.1
      tone(160, 96, 0.16)
      return
    }
    if (!pad.level) pad.item = menu[choice]
    pad.level++
    pad.painting = null
    pad.built = t
    money -= price
    if (!running) {
      waveStart = t
      firstPeck = Math.min(firstPeck, t)
    }
    running = true
    tone(490, 980, 0.18)
    until = 0
  }

  function spawn(t, tone) {
    const spec = waves[wave]
    const boss = wave === waves.length - 1 && remaining === 1
    const big = boss || remaining % 5 === 0
    const hp = spec.health * (boss ? 6 : big ? 2 : 1)
    if (boss) {
      bossEntry = t
      tone(96, 52, 0.82)
      tone(146, 79, 0.95)
    }
    birds.push({
      seed: remaining * 1.37,
      lane: boss ? 0 : remaining % 2 ? 1 : -1,
      pass: 0,
      visualD: 0,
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
      if (t >= bird.flash) bird.previousHp = bird.hp
      bird.hp -= power
      bird.flash = t + 0.11
      if (item === menu[1]) bird.frost = t + 1.6
      if (bird.hp <= 0) {
        money += bird.big ? 2 : 1
        effects.push({ ...bird, t, bonus: bird.big ? 2 : 1 })
      }
    }
    effects.push({ target, pad, t, side: Math.sign(target.x - pad.x) })
    if (item === menu[1]) tone(1250, 1760, 0.085)
    else if (item === menu[2]) tone(330, 110, 0.15)
    else tone(630, 380, 0.068)
  }

  function advance(dt, t, tone, w, h) {
    wait -= dt
    if (remaining && wait <= 0) spawn(t, tone)
    for (const bird of birds) {
      bird.d += dt * bird.speed * (bird.frost > t ? 0.45 : 1)
      Object.assign(bird, route(bird.d))
      if (bird.d >= 2.66) {
        bird.hp = 0
        stolen = t
        effects.push({ ...bird, t, loss: Math.min(lives, bird.boss ? 5 : 1) })
        lives = Math.max(0, lives - (bird.boss ? 5 : 1))
        tone(310, 89, 0.29)
      }
    }
    spaceFlock(birds, dt, w, h)
    for (const pad of pads) {
      if (!pad.level) continue
      pad.cooldown -= dt
      if (pad.cooldown <= 0) feed(pad, t, tone)
    }
    birds = birds.filter((b) => b.hp > 0)
    if (!lives || (!remaining && !birds.length && wave === waves.length - 1)) {
      finished = true
      ended = t
      tone(lives ? 520 : 240, lives ? 1040 : 82, 0.55)
    } else if (!remaining && !birds.length) {
      wave++
      waveStart = t
      tone(392, 784, 0.44)
      tone(587, 1174, 0.55)
      wait = 2.5
      remaining = waves[wave].count
      money += 2
      message = 'Wave ' + (wave + 1) + ' incoming · $2 bonus'
      until = t + 2
    }
  }

  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  let captureFrame

  function draw(view) {
    const { w, h, c, t, dt, x, y, pressed, hint, tone = () => {} } = view
    const size = Math.min(w, h)
    const tall = w <= h
    const cardW = Math.min(w * (tall ? 0.306 : 0.174), 196)
    const cardH = clamp(Math.min(cardW * 0.48, h * (tall ? 0.063 : 0.086)), 36, 72)
    const headerBottom = h <= 580 ? 0.03 * h + 44 : 0.045 * h + 49
    const cardY = tall
      ? Math.max(headerBottom + cardH / 2, h * 0.14)
      : Math.max(cardH / 2 + 9, h * 0.081)
    const center = (i) => w / 2 + (i - 1) * (cardW + clamp(w * 0.016, 5, 12))

    // The camera moves the whole tabletop. Translate the press back onto it
    // before testing a stall, including the roof and the upgrade plaque.
    const camera = dolly(w, h, t, waveStart, bossEntry, reduced)
    if (pressed && !finished) {
      const item = menu.findIndex(
        (_, i) => Math.abs(center(i) - x) < cardW / 2 && Math.abs(y - cardY) < Math.max(21, cardH / 2),
      )
      if (item >= 0) {
        choice = item
        selected = t
        message = menu[item].name + ' · ' + ['Serves fast', 'Slows mynahs', 'Feeds a group'][choice]
        until = t + 1.6
        tone(570, 760, 0.1)
      } else {
        const py = (y - camera.y) / camera.zoom
        const px = (x - camera.x - py * camera.lean) / camera.zoom
        const pad = pads.find((p) => {
          const reach = p.level ? cartHeight(p, size, tall) : size * 0.072
          return (
            Math.abs(px - p.x * w) < Math.min(w * 0.101, Math.max(23, size * 0.084)) &&
            py > p.y * h - Math.max(22, reach * 0.84) &&
            py < p.y * h + Math.max(23, size * 0.072)
          )
        })
        if (pad) place(pad, t, tone)
        else if (!running && Math.abs(px / w - 0.88) < 0.1 && Math.abs(py / h - 0.73) < 0.12) {
          firstPeck = Math.min(firstPeck, t)
          startled = t
          message = 'Oi! That satay is mine!'
          until = t + 1.45
          tone(870, 1560, 0.16)
          tone(1310, 1760, 0.085)
        }
      }
    }
    if (running && !finished) advance(dt, t, tone, w, h)
    effects = effects.filter((e) => t - e.t < (e.pad ? 0.46 : 0.96))

    // Include the card's raised edge and full press travel. Reserve the
    // same clear strip for the meter rim on either side of the track.
    const ceiling = (cardY + cardH / 2 + 7 - camera.y) / camera.zoom
    const gap = clamp(size * 0.008, 5.5, 8)
    const stage = { c, w, h, size, tall, t, reduced, ceiling, gap }
    function render(stage, clean) {
      const { c } = stage
      const hud = clean ? null : { occupied: [], markers: [] }
      c.save()
      c.transform(camera.zoom, 0, camera.lean, camera.zoom, camera.x, camera.y)
      const market = tall ? art.marketTall : art.market
      c.drawImage(market, 0, 0, w, h)
      // Retouched strips in the original paintings' pixel coordinates.
      // Move the dinner party and vendor queue back from the entrance.
      c.save()
      c.scale(w / market.width, h / market.height)
      if (tall) c.drawImage(art.patrolPaving, 0, 290, 740, 405, 0, 630, 740, 405)
      else c.drawImage(art.patrolPaving, 0, 0, 1290, 290, 680, 230, 1290, 290)
      c.restore()
      const departure = running ? t - waveStart : 0
      const theft = t - firstPeck
      supper(stage, lives, hud, theft >= 0.12 || (reduced && theft >= 0))
      nightMarket(stage, wave, waveStart, bossEntry)
      // The flock scatters into the back of the market, behind both the
      // working stalls and the birds still marching towards supper.
      if (!reduced) {
        for (const effect of effects) {
          if (!effect.pad) takeoff(stage, effect, hud)
        }
      }
      for (const [i, pad] of pads.entries()) {
        const denied = clean || reduced ? 0 : clamp(1 - (t - (pad.denied ?? -1)) / 0.33)
        c.save()
        const shake = 5 * denied * Math.sin(denied * tau * 2.5)
        if (pad.level) stall(stage, pad, money, hud, shake)
        else if (!clean) {
          c.translate(shake, 0)
          socket(stage, pad, i, menu[choice], money)
        }
        c.restore()
      }
      const flock = birds.map((bird) => ({ bird, ...footfall(stage, bird) }))
      for (const pose of flock.sort((a, b) => a.y - b.y)) mynah(stage, pose, hud)
      for (const effect of effects) serve(stage, effect, hud)
      if (!running || (wave === 0 && departure < 1)) lookout(stage, departure, theft, t - startled)
      if (hud) drawMarkers(stage, hud, camera)
      c.restore()

      weather(stage, wave, waveStart)
      foreground(stage)
      if (!clean) {
        if (t - stolen < 0.55) {
          const u = (t - stolen) / 0.55
          c.save()
          c.globalAlpha = (1 - u) * 0.7
          glow(c, w * 0.91, h * 0.79, size * 0.48, size * 0.45, '#ff3d15')
          c.restore()
        }
        for (const [i, item] of menu.entries()) {
          card(stage, item, center(i), cardY, cardW, cardH, i === choice, selected, money)
        }
        if (finished) result(stage, lives, wave, t - ended)
        else if (wave && t - waveStart < 2.25) announcement(stage, wave, t - waveStart)
        else if (t - bossEntry < 2) announcement(stage, wave, t - bossEntry, true)
      }
    }
    render(stage, false)
    captureFrame = () => {
      const photo = document.createElement('canvas')
      photo.width = c.canvas.width
      photo.height = c.canvas.height
      const context = photo.getContext('2d')
      context.setTransform(c.getTransform())
      render({ ...stage, c: context }, true)
      return photo.toDataURL()
    }

    if (finished) hint('Tap restart to play again')
    else if (t < until) hint(message)
    else if (!running) hint('$6 · Tap + to open a stall')
    else
      hint('$' + money + '  ·  Wave ' + (wave + 1) + '/3  ·  ' + lives + (lives === 1 ? ' plate' : ' plates'))
  }
  draw.capture = () => captureFrame?.()
  return draw
}

function dolly(w, h, t, waveStart, bossEntry, reduced) {
  if (reduced) return { x: 0, y: 0, lean: 0, zoom: 1 }
  const arrival = Math.sin(Math.PI * clamp((t - waveStart) / 2.45))
  const focus = Math.sin(Math.PI * clamp((t - bossEntry) / 3.5))
  const intro = 0.075 * clamp(1 - t / 2.4) ** 2
  const zoom = 1.036 + intro + 0.042 * arrival + 0.07 * focus + 0.006 * Math.sin(0.72 * t)
  const lean = (w / h) * (0.008 * Math.sin(t * 0.44) + 0.018 * arrival - 0.016 * focus)
  return {
    zoom,
    lean,
    x: (w * (1 - zoom) - h * lean) / 2 + w * (0.006 * Math.sin(0.29 * t) + focus * 0.032),
    y: h * ((1 - zoom) / 2 + 0.005 * Math.cos(t * 0.6) + 0.014 * focus),
  }
}

function box(c, x, y, w, h, fill, stroke, line = 1, radius = h / 2) {
  c.beginPath()
  c.roundRect(x - w / 2, y - h / 2, w, h, radius)
  c.fillStyle = fill
  c.fill()
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = line
    c.stroke()
  }
}

function label(c, text, x, y, size, color, display = false) {
  c.font = (display ? 'normal ' : 'bold ') + size + (display ? 'px Display, serif' : 'px Sans, sans-serif')
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(text, x, y)
}

function glow(c, x, y, width, height, color) {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, color)
  g.addColorStop(0.32, color + '8a')
  g.addColorStop(1, color + '00')
  c.save()
  c.translate(x, y)
  c.scale(width, height)
  c.fillStyle = g
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}

function feast(c, frame, x, y, size) {
  c.drawImage(art.patrolFeast, frame * 384, 0, 384, 384, x - size / 2, y - size / 2, size, size)
}

function card({ c, t, reduced, tall }, item, x, y, w, h, active, selected, money) {
  const press = reduced || !active ? 0 : Math.sin(Math.PI * clamp((t - selected) / 0.24))
  const accent = item.color
  c.save()
  c.translate(x, y + press * 3)
  const enamel = c.createLinearGradient(0, -h / 2, 0, h / 2)
  enamel.addColorStop(0, active ? '#55341e' : '#283435')
  enamel.addColorStop(0.6, active ? '#321c10' : '#101b20')
  enamel.addColorStop(1, '#100f12')
  const radius = h * 0.24
  box(c, 0, 3, w, h, '#09090bcd', '#140e07', 1, radius)
  box(c, 0, 0, w, h, enamel, active ? accent : '#ccae8499', active ? 2 : 1, radius)
  box(c, 0, 0, w - 6, h - 6, '#00000000', active ? accent + '61' : '#fff6cf19', 1, radius - 2)
  if (active) {
    box(c, 0, h / 2, w * 0.33, 3, '#fff8d5')
    glow(c, 0, h / 2, w * 0.28, 6, accent)
  }
  const icon = Math.min(w * 0.37, h * 0.94)
  c.globalAlpha = 0.45
  glow(c, -w * 0.293, 0, icon * 0.74, icon * 0.64, accent)
  c.globalAlpha = money < item.cost ? 0.63 : 1
  feast(c, menu.indexOf(item), -w * 0.293, -press * 6, icon * (1 + 0.09 * press))
  c.globalAlpha = money < item.cost ? 0.86 : 1
  const font = clamp(Math.min(w * 0.12, h * (tall ? 0.32 : 0.41)), 10.5, 22)
  label(c, item.name + '  $' + item.cost, w * 0.16, -h * 0.15, font, accent)
  label(c, item.detail, w * 0.16, h * 0.205, Math.max(9.5, font * 0.77), '#fff5dd')
  c.restore()
}

function socket({ c, w, h, size, tall, t, reduced }, p, index, item, money) {
  const x = p.x * w
  const y = p.y * h
  const rx = tall ? w * 0.063 : w * 0.036
  const ry = tall ? h * 0.023 : h * 0.042
  const pulse = reduced ? 0 : 0.5 + 0.5 * Math.sin(t * 3 - index * 0.58)
  const lit = money >= item.cost
  const color = lit ? item.color : '#e9c899'
  c.save()
  c.globalAlpha = lit ? 0.5 + pulse * 0.32 : 0.27
  glow(c, x, y, rx * 1.52, ry * 1.65, color)
  c.globalAlpha = lit ? 1 : 0.73
  // Glazed tile inset with a scalloped brass inlay. Keep the centre
  // clear for the raised, colour-coded build symbol.
  c.translate(x, y)
  const glaze = c.createLinearGradient(-rx * 0.3, -ry, rx * 0.3, ry)
  glaze.addColorStop(0, '#10191c')
  glaze.addColorStop(0.24, '#215455')
  glaze.addColorStop(0.56, '#123238')
  glaze.addColorStop(1, '#09161c')
  oval(c, 0, 0, rx, ry, glaze)
  const metal = c.createLinearGradient(-rx, 0, rx, 0)
  metal.addColorStop(0, color)
  metal.addColorStop(0.22, '#fff7d6')
  metal.addColorStop(0.47, color)
  metal.addColorStop(0.72, '#916036')
  metal.addColorStop(1, color)
  c.lineWidth = clamp(size * 0.003, 1.25, 3)
  c.strokeStyle = metal
  c.stroke()
  c.save()
  c.scale(rx, ry)
  c.lineWidth = 0.024
  c.strokeStyle = '#ffda8a95'
  c.beginPath()
  for (let i = 0; i < 12; i++) {
    c.moveTo(0.69, 0)
    c.bezierCurveTo(0.93, 0.12, 0.93, 0.34, 0.69 * Math.cos(tau / 12), 0.69 * Math.sin(tau / 12))
    c.rotate(tau / 12)
  }
  c.stroke()
  for (let i = 0; i < 12; i++) {
    oval(c, 0.83, 0, 0.032, 0.046, '#ffe5a5c4')
    c.rotate(tau / 12)
  }
  c.restore()
  const r = Math.max(6, Math.min(rx, ry) * 0.45)
  c.translate(0, -pulse * 1.3)
  box(c, 0, 1.5, r * 2, r * 0.42, '#060d13')
  box(c, 0, 1.5, r * 0.42, r * 2, '#060d13')
  box(c, 0, 0, r * 2, r * 0.36, color)
  box(c, 0, 0, r * 0.36, r * 2, color)
  box(c, 0, -r * 0.11, r * 1.84, r * 0.07, '#fffdeb99')
  c.restore()
}

function cartHeight(pad, size, tall) {
  const depth = 1 + 0.08 * (pad.y - 0.4)
  return size * (tall ? 0.19 : 0.158) * depth * (pad.level === 2 ? 1.07 : 1)
}

// Pivot the cook at the skewers so both hands stay on the grill. One
// checks the browning meat, one fans the coals, one works upright.
function satayCook(c, image, column) {
  c.clearRect(188, 224, 122, 146)
  c.save()
  c.translate(250, 372)
  if (column === 1) c.scale(-1, 1)
  const lean = [0.34, 0.21, -0.09][column]
  c.transform(1, 0, -lean, [0.89, 0.81, 1.05][column], 0, 0)
  c.drawImage(image, 188, 196, 122, 146, -62, -146, 122, 146)
  c.restore()
  if (column !== 1) return

  // Split bamboo fan, lit from underneath by the charcoal brazier.
  c.save()
  c.translate(236, 372)
  c.rotate(-0.84)
  c.fillStyle = '#a65c22'
  c.fillRect(-3, -71, 6, 70)
  const straw = c.createLinearGradient(0, -106, 0, -37)
  straw.addColorStop(0, '#b16526')
  straw.addColorStop(0.68, '#ffe389')
  straw.addColorStop(1, '#ff9c32')
  oval(c, 0, -75, 29, 36, straw)
  c.strokeStyle = '#923418'
  c.lineWidth = 4
  c.stroke()
  c.lineWidth = 1.5
  c.strokeStyle = '#9f4f21aa'
  for (let i = -3; i <= 3; i++) {
    c.beginPath()
    c.moveTo(0, -41)
    c.lineTo(i * 8, -108 + i * i * 1.5)
    c.stroke()
  }
  c.restore()
}

// Keep the folds and counter light from the original painting. Trace
// around the pouring arm so the sleeves and torso take the dye together.
function kopiShirt(c, column) {
  c.save()
  c.translate(0, 216)
  c.scale(1, 154 / 145)
  c.translate(160, 0)
  c.beginPath()
  c.moveTo(60, 53)
  c.lineTo(77, 91)
  c.lineTo(91, 68)
  c.lineTo(107, 78)
  c.lineTo(120, 120)
  c.lineTo(99, 129)
  c.lineTo(85, 119)
  c.lineTo(23, 109)
  c.lineTo(14, 111)
  c.lineTo(27, 70)
  c.closePath()
  c.rect(28, 129, 40, 16)
  c.clip()
  c.globalCompositeOperation = 'multiply'
  c.fillStyle = column === 1 ? '#28a9a4' : '#cf5345'
  c.fillRect(12, 51, 110, 94)
  c.restore()
}

// Follow the angle of the tabletops. Narrow the far edge of the canvas
// and let the stripes fan out towards the scalloped edge of the awning.
function awning(c, image, upgraded) {
  const w = image.width
  const ridge = upgraded ? 84 : 36
  const depth = 176 - ridge
  for (let y = 0; y < depth; y += 2) {
    const u = y / depth
    const inset = w * 0.085 * (1 - u)
    c.drawImage(image, 0, 105 + 46 * u, w, 92 / depth, inset, ridge + y, w - 2 * inset, 2)
  }
  c.drawImage(image, 0, 151, w, 46, 0, 176, w, 44)
  const light = c.createLinearGradient(0, ridge, 0, 176)
  light.addColorStop(0, '#3b1529aa')
  light.addColorStop(0.38, '#ffce7838')
  light.addColorStop(1, '#ef812200')
  c.globalCompositeOperation = 'source-atop'
  c.fillStyle = light
  c.fillRect(0, ridge, w, depth)
  c.globalCompositeOperation = 'source-over'
  box(c, w / 2, ridge, w * 0.87, 10, '#ffdf99', '#653715', 4)
  // Bulbs strung just inside the valance light the counter below.
  for (let i = 0; i < 10; i++) {
    const x = w * (i + 0.5) / 10
    glow(c, x, 214, 34, 36, '#ff9f27')
    oval(c, x, 214, 5, 6, '#fff7bd')
  }
}

// The upgraded stall gets a second tier of its own striped canvas, with a
// brass ridge and a pair of the market's silk lanterns under the eaves.
function festivalCanopy(c, image) {
  const w = image.width
  const brass = c.createLinearGradient(0, 0, w, 0)
  brass.addColorStop(0, '#a25a1f')
  brass.addColorStop(0.32, '#fff4ba')
  brass.addColorStop(0.66, '#e39330')
  brass.addColorStop(1, '#ffdd79')
  c.drawImage(image, 0, 106, w, 86, w * 0.09, 24, w * 0.82, 80)
  box(c, w / 2, 20, w * 0.75, 21, brass, '#5f2f13', 5)
  box(c, w / 2, 91, w * 0.97, 14, brass, '#56240d', 4)
  for (const x of [54, w - 54]) {
    glow(c, x, 244, 86, 96, '#ff832e')
    feast(c, 3, x, 256, 134)
  }
}

// Bake the higher viewing angle once per stall level. The paintings share a
// 640px layout: expose more striped roof and worktop, compress the wheels
// and front panel. The lightbox is fitted to the viewport at draw time.
function cartPainting({ item, column, level }, mirrored) {
  const image = art[item.image]
  const w = image.width
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = image.height
  const c = canvas.getContext('2d')
  c.save()
  if (mirrored) {
    c.translate(w, 0)
    c.scale(-1, 1)
  }
  c.drawImage(image, 0, 197, w, 145, 0, 216, w, 154)
  c.drawImage(image, 0, 342, w, 88, 0, 370, w, 153)
  c.drawImage(image, 0, 430, w, 210, 0, 523, w, 117)
  if (item === menu[0] && column) kopiShirt(c, column)
  if (item === menu[2]) satayCook(c, image, column)
  awning(c, image, level === 2)
  if (level === 2) festivalCanopy(c, image)
  c.restore()
  return canvas
}

function cart(c, pad, x, y, width, height, tall) {
  const { painting } = pad
  c.save()
  c.imageSmoothingQuality = 'medium'
  c.transform(1, (pad.x - 0.5) * 0.36, (pad.x - 0.5) * 0.22, 1, x, y)
  c.drawImage(painting, -width / 2, -height, width, height)
  // Sample the original lettering directly, so even a short landscape
  // canvas gets sharp lettering when the device rotates.
  const image = art[pad.item.image]
  const signW = width * (tall ? 0.67 : 0.8)
  const signH = height * (tall ? 0.18 : 0.21)
  const top = -height * 0.647 - signH
  box(c, 0, top + signH * 0.54, signW, signH, '#301707', '#f6c977', 0.75, signH * 0.1)
  c.drawImage(image, image.width * 0.25, 0, image.width * 0.5, 86, -signW / 2, top, signW, signH)
  c.restore()
}

function reflection(stage, pad, x, y, width, height, kick) {
  const { c, tall, reduced, t } = stage
  const { color } = pad.item
  c.save()
  c.translate(x, y)
  c.globalAlpha = 0.11
  c.scale(1, -0.36)
  cart(c, pad, 0, 0, width, height, tall)
  c.restore()
  // Break up the reflection of the sign in the rain on the floor.
  c.save()
  c.globalCompositeOperation = 'screen'
  const base = y + height * 0.27
  c.globalAlpha = 0.29 + kick * 0.3
  glow(c, x, base, width * 0.57, height * 0.17, color)
  for (let i = 0; i < 7; i++) {
    const phase = pad.x * 89 + i * 7.8 + (reduced ? 0 : t * 3)
    const ripple = 0.5 + 0.5 * Math.sin(phase)
    c.globalAlpha = 0.18 * ripple
    const dx = 0.21 * Math.sin(i * 2.7 + pad.x)
    oval(c, x + dx * height, base + (i - 3) * height * 0.028, height * (0.03 + ripple * 0.09), 0.58, color)
  }
  c.restore()
}

function stall(stage, pad, money, hud, shake) {
  const { c, w, h, size, tall, t, reduced } = stage
  const x = pad.x * w + shake
  const y = pad.y * h + size * (tall || pad.y > 0.5 ? 0.039 : 0.031)
  const { color } = pad.item
  let mirrored = pad.column !== 0
  if (pad.item === menu[2]) mirrored = pad.y < 0.5 ? pad.column < 2 : pad.column === 2
  pad.painting ??= cartPainting(pad, mirrored)
  const built = clamp((t - pad.built) / 0.4)
  const kick = clamp(1 - (t - (pad.fired ?? -1)) / 0.24)
  const height = Math.min(cartHeight(pad, size, tall), h * (pad.level === 2 ? 0.135 : 0.128))
  const width = height * (tall ? 0.84 : 0.94)
  const bounce = reduced ? 0 : 0.06 * Math.sin(tau * built) * (1 - built) - kick * 0.054
  const cartH = height * (tall ? 0.92 : 0.95) * (1 + bounce)
  reflection(stage, pad, x, y, width, cartH, kick)
  // The axle and the two little casters sit on the brass plinth.
  glow(c, x, y - cartH * 0.04, width * 0.6, cartH * 0.14, '#0d0907')
  for (const side of [-1, 1]) {
    const dx = side * width * 0.31
    const base = y + dx * (pad.x - 0.5) * 0.36
    glow(c, x + dx, base - cartH * 0.02, width * 0.13, cartH * 0.04, '#150b06')
  }
  if (built < 1) {
    oval(c, x, y, height * built, height * 0.42 * built, '#00000000')
    c.lineWidth = 3 * (1 - built)
    c.strokeStyle = color
    c.stroke()
  }
  c.save()
  c.globalAlpha = 0.35 + kick * 0.65
  glow(c, x, y - height * 0.52, height * 0.77, height * 0.78, color)
  c.restore()
  cart(c, pad, x, y, width, cartH, tall)
  if (hud) {
    const roof = cartH * (pad.level === 2 ? 1.02 : 0.98)
    hud.occupied.push({ x, y: y - roof / 2, w: width, h: roof })
  }
  c.save()
  c.globalCompositeOperation = 'lighter'
  const time = (reduced ? 0 : t) + pad.x * 53
  c.globalAlpha = 0.23 + 0.08 * Math.cos(6 * time) + kick * 0.29
  for (const side of [-1, 1]) {
    glow(c, x + side * width * 0.36, y - cartH * 0.69, height * 0.23, height * 0.18, color)
  }
  glow(c, x, y - cartH * 0.34, height * 0.42, height * 0.24, color)
  const counterX = x + width * (pad.item === menu[0] ? 0.22 : -0.24) * (mirrored ? -1 : 1)
  if (pad.item === menu[2]) {
    // A breath of sparks rises from the charcoal as the cook fans the grill.
    const coalY = y - cartH * 0.36
    c.globalAlpha = 0.52 + kick * 0.28 + 0.16 * Math.sin(time * 17)
    glow(c, counterX, coalY, height * 0.16, height * 0.11, '#ff6b0d')
    for (let i = 0; i < 6; i++) {
      const u = (time * (1.2 + 0.11 * i) + i * 0.41) % 1
      const drift = height * (0.05 + 0.07 * u) * Math.sin(i * 2.4 + u)
      c.globalAlpha = (1 - u) * (0.64 + kick * 0.35)
      oval(c, counterX + drift, coalY - u * height * 0.28, width * 0.009, height * 0.012, '#ffcb4f')
    }
  }
  c.restore()
  const ice = pad.item === menu[1]
  steam(c, time, counterX, y - cartH * 0.43, height * (ice ? 0.38 : 0.62), ice)
  if (hud && (pad.level === 2 || money >= 4)) {
    const font = clamp(size * 0.02, 10, 16)
    const badgeY = y - height * 0.085
    const badgeW = font * 3.65
    const badgeH = font * 1.55
    hud.occupied.push({ x, y: badgeY, w: badgeW, h: badgeH + stage.gap })
    box(c, x, badgeY, badgeW, badgeH, '#111619', color)
    label(c, pad.level === 2 ? 'Lv 2' : '↑ $4', x, badgeY, font, color)
  }
}

// The white tail bands catch much less light than the raised wings.
// Glaze the feather tips once at atlas resolution, before the smaller
// birds are resampled. Keep the lantern light inside the original alpha.
let litMynah
function marketPlumage() {
  if (litMynah) return litMynah
  const sheet = document.createElement('canvas')
  sheet.width = art.mynah.width
  sheet.height = art.mynah.height
  const c = sheet.getContext('2d')
  c.drawImage(art.mynah, 0, 0)
  c.globalCompositeOperation = 'source-atop'
  for (const row of [0, 384]) {
    for (const [x, y] of [[50, 338], [397, 317], [820, 333], [1183, 255]]) {
      const shade = c.createRadialGradient(x, y + row, 20, x, y + row, 85)
      shade.addColorStop(0, '#191d2a85')
      shade.addColorStop(1, '#191d2a00')
      c.fillStyle = shade
      c.fillRect(x - 85, y + row - 85, 170, 170)
    }
  }
  litMynah = sheet
  return sheet
}

// Atlas columns are perched, striding, upstroke, downstroke. Anchor walking
// poses at the toes, but register flight frames on the breast under the wings.
function plumage(c, frame, big, x, y, side, direction, tilt = 0, stretch = 1, sheet = marketPlumage()) {
  c.save()
  c.imageSmoothingQuality = 'medium'
  c.translate(x, y)
  c.scale(direction, 1)
  c.rotate(tilt)
  c.scale(1, stretch)
  const anchor = [0.98, 0.98, 0.64, 0.51][frame]
  c.drawImage(sheet, frame * 384, big ? 384 : 0, 384, 384, -side * 0.5, -side * anchor, side, side)
  c.restore()
}

function fly(c, t, big, x, y, size, direction, tilt) {
  const beat = Math.sin(t * tau * (big ? 4 : 5.5))
  plumage(
    c,
    beat > 0 ? 2 : 3,
    big,
    x,
    y - beat * size * 0.05,
    size,
    direction,
    tilt,
    0.64 + 0.36 * Math.abs(beat),
  )
}

// Trace the front skewer on the satay platter, leaving the crockery behind.
// The pivot is on the bare bamboo, a little way in from the end.
function skewer(c, x, y, length, swing, time) {
  steam(c, time, x - length * 0.7 * Math.cos(swing), y + length * 0.7 * Math.sin(swing), length * 0.88)
  c.save()
  c.translate(x, y)
  c.rotate(-swing)
  c.globalAlpha = 0.58
  glow(c, -length * 0.66, 0, length * 0.79, length * 0.41, '#ffab35')
  c.globalAlpha = 1
  c.scale(length / 260, length / 208)
  c.rotate(-0.57)
  c.translate(-1026, -312)
  const meat = new Path2D()
  meat.moveTo(810, 190)
  meat.quadraticCurveTo(829, 158, 854, 180)
  meat.lineTo(862, 191)
  meat.quadraticCurveTo(882, 187, 892, 199)
  meat.lineTo(919, 215)
  meat.lineTo(937, 237)
  meat.quadraticCurveTo(965, 240, 962, 265)
  meat.quadraticCurveTo(954, 286, 930, 269)
  meat.lineTo(911, 258)
  meat.lineTo(894, 250)
  meat.quadraticCurveTo(863, 236, 858, 227)
  meat.lineTo(850, 209)
  meat.lineTo(838, 204)
  meat.quadraticCurveTo(816, 202, 810, 190)
  meat.closePath()
  c.fillStyle = '#763113'
  c.shadowColor = '#200a06'
  c.shadowBlur = 3
  c.shadowOffsetY = 2
  c.fill(meat)
  c.shadowColor = 'transparent'
  c.beginPath()
  c.moveTo(952, 261)
  c.lineTo(1052, 329)
  c.lineCap = 'round'
  c.lineWidth = 12
  c.strokeStyle = '#5c260e'
  c.stroke()
  c.lineWidth = 7
  c.strokeStyle = '#ffe291'
  c.stroke()
  c.save()
  c.clip(meat)
  c.drawImage(art.patrolFeast, 0, 0)
  // A travelling glint along the glaze as the bamboo swings.
  const glint = (time * 1.6) % 1
  c.globalCompositeOperation = 'screen'
  glow(c, 809 + glint * 160, 177 + glint * 87, 20, 43, '#ffbf63')
  c.restore()
  c.lineWidth = 2.5
  c.strokeStyle = '#ffdd8fbb'
  c.stroke(meat)
  c.restore()
}

// Pin each tile to its beak instead of its breast. A change of wing
// frame or foreshortening then never breaks contact with the bamboo.
function lookout({ c, w, h, t, size, tall, reduced }, departure, theft, startled) {
  if (reduced && departure) return
  const height = size * (tall ? 0.164 : 0.126)
  const x = w * (tall ? 0.886 : 0.877)
  const y = h * 0.77
  if (theft < 0) {
    const peck = Math.max(0, Math.sin(t * 1.94)) ** 12
    const frame = peck > 0.33 ? 1 : 0
    const tilt = 0.036 * Math.sin(4 * t) + peck * 0.46
    contactShadow(c, x, y, height, 0, frame, -1, tilt)
    plumage(c, frame, true, x, y, height, -1, tilt, 1 - 0.14 * peck)
    return
  }

  const age = reduced ? 1 : theft
  const dip = 1 - clamp(Math.abs(age - 0.12) / 0.12)
  const u = Math.min(departure, Math.max(0, age - 0.12))
  const turn = clamp(u / 0.32)
  const glide = clamp((u - 0.32) / 0.54)
  const rise = Math.sin(turn * Math.PI / 2)
  // Continue from the exact point in the hop where a stall was placed.
  const hop = clamp((startled - departure - 0.12) / 0.82)
  const jump = reduced ? 0 : Math.sin(Math.PI * hop) * (1 - turn ** 2)
  const beat = reduced ? 0 : Math.sin(t * tau * 4)
  const flying = jump > 0.16 || u > 0.045
  const side = height * (1 + jump * 0.2 + u * 0.56)
  const [px, py] = (tall ? tallDishes : wideDishes)[0]
  const market = tall ? art.marketTall : art.market
  const startX = x - height * (0.34 + jump * (tall ? 0.56 : 1.28))
  const startY = y - height * (0.84 + jump * (tall ? 0.29 : 0.72))
  const billX = mix(startX - w * (0.21 * turn ** 2 + 0.89 * glide), w * px / market.width, dip)
  const flightY = mix(startY, h * 0.51, rise) - h * 0.045 * glide ** 2
  const billY = mix(flightY, h * py / market.height, dip) - (flying ? beat * side * 0.038 : 0)
  const frame = flying ? (beat > 0 ? 2 : 3) : dip > 0.1 ? 1 : 0
  const tilt = flying ? -0.38 * (1 - turn) + 0.1 * jump - 0.13 * glide : dip * 0.84
  const stretch = flying ? 0.72 + 0.28 * Math.abs(beat) : 1 - dip * 0.19
  const [bx, by] = [[322, 55], [371, 158], [337, 186], [359, 153]][frame]
  glow(c, billX + side * 0.36, mix(y, billY + side * 0.8, rise), side * 0.58, side * 0.13, '#21130e')
  if (age >= 0.12) {
    const swing = 0.56 + 0.22 * jump + 0.26 * rise + (reduced ? 0 : 0.14 * Math.sin(12 * age))
    skewer(c, billX, billY, side * (0.57 - dip * 0.38), swing, reduced ? 0 : t)
  }
  c.save()
  if (flying) {
    c.shadowColor = '#ffbd69b8'
    c.shadowBlur = side * c.getTransform().a * 0.045
  }
  c.translate(billX, billY)
  c.imageSmoothingQuality = 'medium'
  c.scale(-1, 1)
  c.rotate(tilt)
  c.scale(side / 384, stretch * side / 384)
  c.drawImage(marketPlumage(), frame * 384, 384, 384, 384, -bx, -by, 384, 384)
  c.restore()
}

// The wet bricks catch a broad cast shadow even mid-hop. Only the dark
// contacts at the two sets of claws disappear as the toes leave the lane.
function contactShadow(c, x, y, height, clearance, frame, direction, tilt, turning = false) {
  const lift = clamp(clearance / (height * 0.36))
  c.save()
  c.translate(x, y)
  c.scale(direction * height * (turning ? 0.7 : 1), height)
  c.globalAlpha = 0.96 - 0.68 * lift
  glow(c, -0.03, 0.004, 0.46 + 0.18 * lift, 0.088 + 0.09 * lift, '#1b0d16')
  c.globalAlpha = 1 - lift
  glow(c, 0.045, 0, 0.34, 0.054, '#100708')
  // Atlas toe centres measured from the middle of each walking tile.
  c.rotate(tilt)
  c.globalAlpha = clamp(1 - clearance / (height * 0.12))
  oval(c, frame ? -0.045 : 0.05, -0.006, 0.135, 0.021, '#080405df')
  if (!frame && !turning) oval(c, 0.16, -0.016, 0.119, 0.02, '#090507cd')
  c.restore()
}

// Project the high points of each atlas pose around its drawing pivot.
// A forward lean can put the scarf or raised wing above the crown.
function silhouetteHeight(turning, frame, big, tilt, stretch) {
  const up = Math.cos(tilt) * stretch
  const lean = Math.sin(tilt)
  if (turning) return 0.97 * up + 0.16 * Math.max(0, -lean) + 0.06 * Math.max(0, lean)
  if (frame === 2) return 0.32 + Math.max(0.63 * up + 0.32 * lean, 0.56 * up - 0.06 * lean)
  if (frame === 3) return 0.42 + Math.max(0.34 * up + 0.26 * lean, 0.32 * up - 0.39 * lean)
  if (!frame) return 0.97 * up - (lean < 0 ? 0.34 : 0.15) * lean
  if (big) return Math.max(0.8 * up - 0.39 * lean, 0.71 * up + 0.23 * lean)
  return 0.69 * up - (lean < 0 ? 0.4 : 0.19) * lean
}

function mynah({ c, t, reduced }, { bird, x, y, d, height, barHeight, headroom }, hud) {
  const gait = Math.sin(bird.seed * 1.7)
  // Vary the pause on planted feet and the occasional wing-assisted bound.
  // Drive both with distance so an iced bird slows its gait with its travel.
  const stride = d * (14 + 2.6 * gait) + bird.seed
  const step = stride % 1
  const pause = 0.17 + 0.12 * gait
  const hop = reduced ? 0 : Math.sin(Math.PI * clamp((step - pause) / (0.93 - pause)))
  // Follow the tangent through both hairpins. Hold the head-on drawing
  // across the change of direction so the scarf doesn't flip mid-step.
  const angle = heading(d)
  const turn = Math.sin(angle)
  const turning = turn > 0.49
  const frontal = turn > 0.95
  const sheet = turning ? art.mynahTurn : marketPlumage()
  const bound = !turning && !bird.boss && Math.floor(stride) % (gait > 0 ? 3 : 5) === 0
  const wingbeat = bound && hop > 0.48
  const direction = frontal ? (d < 1.4 ? 1 : -1) : Math.sign(Math.cos(angle))
  const icy = bird.frost > t
  const hit = clamp((bird.flash - t) / 0.11)
  const frame = turning ? Number(frontal) : Number(step >= pause && step <= 0.93)
  const wing = step < (pause + 0.93) / 2 ? 2 : 3
  const bob = Math.sin(stride * Math.PI + bird.seed)
  const tilt = turning
    ? 0.064 * bob - 0.065 * hit
    : 0.08 * gait + 0.13 * Math.sin(step * tau) + 0.1 * bob - 0.16 * hit
  // Walkers stretch through the stride with the rear toes planted.
  // Reserve the visible air gap for wing-assisted hops and impacts.
  const stretch = turning
    ? 0.84 + 0.08 * hop
    : (frame ? 1 + 0.075 * hop : 0.91 - 0.08 * bob) - Math.max(0, 0.12 - step) + hit * 0.05
  const crest = turning || !frame ? 0.96 : bird.big ? 0.79 : 0.69
  const available = (y - headroom) / height
  const landing = Math.min(stretch, Math.max(0.67, (available + tilt * 0.21) / (crest * Math.cos(tilt))))
  const reach = wingbeat
    ? silhouetteHeight(false, wing, bird.big, tilt, 0.83)
    : silhouetteHeight(turning, frame, bird.big, tilt, landing)
  const hopHeight = hop * (turning ? 0.09 : bound ? 0.25 : 0)
  const lift = clamp(y - headroom - height * reach, 0, height * (hopHeight + hit * 0.085))
  const feet = y - lift
  const entry = clamp(1 - d / 0.136)
  c.save()
  c.globalAlpha = 0.13
  plumage(c, wingbeat ? wing : frame, bird.big, x, y + 0.32 * lift, height, direction, tilt, -0.19, sheet)
  c.restore()
  if (icy || bird.boss) {
    glow(c, x, y - height * 0.23, height * 0.7, height * 0.72, icy ? '#6befff' : '#ff471e')
  }

  contactShadow(c, x, y, height, lift + height * entry * 0.7, frame, direction, tilt, turning)
  let top = feet - height * reach
  let bottom = feet
  c.save()
  // Warm rim from the stall lights separates dark crests from the crowd.
  if (d < 0.9 || turning) {
    c.shadowColor = turning ? '#ffdd96' : '#ffc078b0'
    c.shadowBlur = height * c.getTransform().a * (turning ? 0.048 : 0.02 * clamp((0.9 - d) / 0.12))
  }
  if (entry) {
    // Hold the bar just above the highest wingtip through both strokes.
    const wingspan = clamp((y - headroom) / 1.2, height * 0.7, height * 1.12)
    const chest = Math.max(headroom + wingspan * 0.71, feet - height * (0.45 + entry * 0.7))
    fly(c, t, bird.big, x, chest, wingspan, 1, 0.12)
    top = chest - wingspan * 0.71
    bottom = chest + wingspan * 0.4
  } else if (wingbeat) {
    const chest = feet - height * (wing === 2 ? 0.32 : 0.42)
    plumage(c, wing, bird.big, x, chest, height, direction, tilt, 0.83)
  } else {
    plumage(c, frame, bird.big, x, feet, height, direction, tilt, landing, sheet)
  }
  c.restore()
  if (icy || hit) {
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha = 0.38 + 0.36 * hit
    glow(c, x, feet - height * 0.38, height * 0.46, height * 0.56, icy ? '#45bcef' : '#ffd37b')
    c.restore()
  }
  if (!hud) return
  // Head-on tiles are much narrower than the side profile. Include the
  // scarf and both feet, leaving the space alongside the crest for meters.
  const span = turning ? (bird.big ? 0.76 : 0.63) : 0.92
  if (turning) bottom += height * 0.036
  hud.occupied.push({ x, y: (bottom + top) / 2, w: height * span, h: bottom - top })
  if (!bird.boss && bird.hp === bird.max) return
  // The slower scarfed birds are overtaken on the hairpin. Ease their
  // meter over the free shoulder before the pass.
  const bend = bird.big ? clamp(Math.min(d - 0.81, 1.14 - d) / 0.08) : 0
  const width = height * (bird.boss ? 0.84 : 0.63) + 4
  // Register to the crest in each of the head-on tiles, including the
  // sideways motion of the head as the bird leans into the turn.
  const crestX = frontal ? 0 : bird.big ? 0.05 : 0.1
  const recentDamage = ((bird.previousHp ?? bird.hp) - bird.hp) / bird.max
  hud.markers.push({
    x: x + direction * height * (turning ? crestX + reach * Math.sin(tilt) : 0.07),
    y: top,
    bottom,
    bend,
    shoulder: bird.lane,
    w: mix(width, Math.max(14, width * 0.58), bend),
    h: barHeight,
    health: bird.hp / bird.max,
    damage: reduced ? 0 : recentDamage * clamp((bird.flash + 0.22 - t) / 0.2),
    color: icy ? '#91f7ff' : bird.boss ? '#ff775b' : '#dbff86',
  })
}

function takeoff(stage, e, hud) {
  const { c, w, h, t, size } = stage
  const { x, y, d } = footfall(stage, e)
  const u = clamp((t - e.t - 0.14) / 0.82)
  const direction = e.x < 0.5 ? -1 : 1
  const height = size * (e.big ? 0.125 : 0.102)
  let cx = x + direction * w * u * 0.32
  let cy = y - size * 0.07 - h * u ** 1.45
  let side = height * (1 + u)
  if (d >= 0.95 && d < 1.4) {
    // Bank through the gaps on either side of the right cart before
    // climbing. Fold the wings into perspective as the bird recedes.
    const gap = e.x < 0.64 ? 0.605 : Math.max(0.71 + 0.12 * size / w, e.x)
    const bank = 1 - (1 - clamp(u / 0.32)) ** 3
    cx = mix(x, gap * w, bank) + w * 0.15 * u ** 4
    cy = y - size * 0.047 - h * u ** 1.85
    side = height * (0.92 - 0.28 * u)
  }
  c.save()
  c.globalAlpha = 1 - u ** 2
  fly(c, t + e.seed, e.big, cx, cy, side, direction, -0.44)
  c.restore()
  if (hud) hud.occupied.push({ x: cx, y: cy, w: side, h: side, floating: true })
}

function serve(stage, e, hud) {
  const { c, w, h, t, size, tall } = stage
  const age = t - e.t
  // Track the recipient through the toss, including during overtakes.
  // Departing birds stop advancing and leave the burst at the takeoff point.
  const { x, y: ground } = footfall(stage, e.target ?? e)
  const y = ground - size * 0.04
  c.save()
  if (e.pad) {
    const pad = e.pad
    const { color } = pad.item
    // Serve over the end of the counter. A toss towards the foreground
    // stays low, leaving the lettering on the canopy visible.
    const forward = y > pad.y * h
    const height = cartHeight(pad, size, tall)
    const startX = pad.x * w + e.side * height * 0.36
    const startY = pad.y * h - height * (forward ? 0.13 : 0.33)
    const u = clamp(age / 0.16)
    const rise = size * (forward ? 0.038 : 0.079)
    c.globalCompositeOperation = 'lighter'
    if (u < 1) {
      // Hot core and a tapering wake of sparks following the serving arc.
      c.lineCap = 'round'
      for (let i = 8; i > 0; i--) {
        const f = Math.max(0, u - i * 0.046)
        const end = Math.max(0, u - (i - 1) * 0.046)
        const px = mix(startX, x, f)
        const py = mix(startY, y, f) - rise * Math.sin(f * Math.PI)
        const r = size * (0.018 - i * 0.002)
        c.globalAlpha = 1 - i * 0.11
        c.strokeStyle = color
        c.lineWidth = r * 0.44
        c.beginPath()
        c.moveTo(px, py)
        c.lineTo(mix(startX, x, end), mix(startY, y, end) - rise * Math.sin(end * Math.PI))
        c.stroke()
        glow(c, px, py, r, r, color)
        oval(c, px, py + size * 0.002 * i * Math.sin(i * 4), size * 0.002, size * 0.002, '#fff6be')
      }
      c.globalAlpha = 1
      c.globalCompositeOperation = 'source-over'
      const cx = mix(startX, x, u)
      const cy = mix(startY, y, u) - rise * Math.sin(u * Math.PI)
      const side = size * 0.045
      // Keep cash clear of the actual serving arc without moving a
      // bird's meter for every cup that flies behind it.
      if (hud) hud.occupied.push({ x: cx, y: cy, w: side, h: side, floating: true })
      c.shadowColor = color
      c.shadowBlur = side * 0.27 * c.getTransform().a
      feast(c, menu.indexOf(pad.item), cx, cy, side)
    } else {
      const burst = (age - 0.16) / 0.3
      c.globalAlpha = clamp(1 - burst)
      // Leave the face readable through the burst and throw a warm or
      // icy reflection down onto the wet paving under the recipient.
      glow(c, x, ground, size * 0.077, size * 0.014, color)
      c.globalAlpha *= 0.55
      glow(c, x, y, size * 0.056, size * 0.056, color)
      c.globalAlpha = clamp(1 - burst)
      for (let i = 0; i < 12; i++) {
        const angle = i * 2.4 + e.target.seed
        const distance = size * (0.035 + 0.023 * (i % 3)) * Math.sqrt(burst)
        oval(
          c,
          x + distance * Math.cos(angle),
          y + distance * Math.sin(angle) + burst * burst * size * 0.034,
          size * 0.005,
          size * 0.002,
          color,
          angle,
        )
      }
    }
  } else {
    const u = clamp((age - 0.14) / 0.82)
    if (hud) {
      const font = clamp(size * 0.032, 13, 22)
      hud.markers.push({
        x: x + (e.x < 0.5 ? 1 : -1) * size * 0.095,
        y: y - size * (0.035 + 0.075 * u),
        w: font * 2.6,
        h: font * 1.38,
        font,
        alpha: clamp((1 - u) * 2),
        text: e.loss ? '−' + e.loss : '+$' + e.bonus,
        loss: e.loss,
      })
    }
  }
  c.restore()
}

// Price both horizontal and vertical displacement from the chosen anchor.
// On the bend slide along the same row before looking for another tier.
function markerSpot(marker, occupied, camera, w, ceiling, floor, gap, crowded = false) {
  const { bend = 0, shoulder = 0 } = marker
  const rows = marker.text ? 5 : crowded ? 6 : 2
  const clearance = gap * (1 - 0.71 * bend)
  const inset = marker.w / 2 + clearance
  const offset = marker.h / 2 + clearance
  const above = marker.text ? marker.y : marker.y - marker.h / 2 - gap * (1 - 0.33 * bend)
  const anchor = marker.x - marker.w * bend * shoulder * 0.5
  const step = marker.h + gap
  let best
  let score = Infinity
  for (let i = 0; i <= rows; i++) {
    for (const side of (marker.text || crowded) && i ? [-1, 1] : [-1]) {
      const row = above + side * i * step
      const penalty = step * i
      if (penalty >= score) continue
      const y = clamp(row, ceiling + offset, floor - offset)
      const pan = camera.x + y * camera.lean
      const left = inset - pan / camera.zoom
      const right = (w - pan) / camera.zoom - inset
      const neighbors = occupied.filter(
        (p) => (!p.floating || marker.text) && Math.abs(y - p.y) < offset + p.h / 2 - 0.01,
      )
      const center = clamp(anchor, left, right)
      const candidates = [center]
      for (const p of neighbors) {
        const reach = inset + p.w / 2
        candidates.push(p.x - reach, p.x + reach)
      }
      for (const x of candidates) {
        const dx = Math.abs(x - center)
        if (!marker.text && !crowded && dx > marker.w * (0.22 + bend * 1.25)) continue
        const cost = dx / (1 + bend * 1.6) + penalty
        if (x < left || x > right || cost >= score) continue
        if (neighbors.some((p) => Math.abs(x - p.x) < inset + p.w / 2 - 0.01)) continue
        best = { x, y }
        score = cost
      }
    }
    if (score <= (i + 1) * step) break
  }
  return best
}

function healthBar(c, marker, { x, y }) {
  const track = marker.w - 4
  const thickness = marker.h - 4
  // One HP on the boss would otherwise be half a pixel even at desktop
  // size. Keep the last bead of colour pinned to the left of the track.
  const fill = Math.max(thickness + 1.5, track * marker.health)
  const start = x - track / 2
  const critical = marker.health <= 0.1
  const rim = critical ? '#ffbb77' : '#fff4ccdc'
  c.save()
  c.shadowColor = '#0a0410'
  c.shadowBlur = 1.5 * c.getTransform().a
  // Point the displaced end back at the crest. Keep the tip short enough
  // to leave a sliver of light between it and the black feathers.
  if (marker.bend || Math.abs(x - marker.x) > 1 || y > marker.bottom || marker.y - y > marker.h * 1.8) {
    const reach = (marker.w - marker.h) / 2
    const base = x + clamp(marker.x - x, -reach, reach)
    const dx = clamp(marker.x - base, -marker.h, marker.h)
    const sign = y > marker.bottom ? -1 : 1
    const half = marker.h * 0.47
    c.beginPath()
    c.moveTo(base - half, y)
    c.lineTo(base + dx, y + sign * (half + 3.3))
    c.lineTo(base + half, y)
    c.lineJoin = 'round'
    c.strokeStyle = '#160d15'
    c.lineWidth = 2
    c.stroke()
    c.fillStyle = '#ffcf6b'
    c.fill()
  }
  box(c, x, y, marker.w, marker.h, '#08091a', rim, 1)
  c.restore()
  if (marker.damage) {
    const trailing = track * (marker.health + marker.damage)
    box(c, start + trailing / 2, y, trailing, thickness, '#ffac5b')
  }
  box(c, start + fill / 2, y, fill, thickness, marker.color)
  box(c, start + fill / 2, y - thickness * 0.23, fill - thickness * 0.6, thickness * 0.23, '#ffffff77')
  if (critical) {
    glow(c, start + fill / 2, y, thickness * 2, thickness * 1.4, marker.color)
    oval(c, start + fill / 2, y, thickness * 0.31, thickness * 0.31, '#fff5cc')
  }
}

function drawMarkers({ c, w, h, gap, ceiling }, { occupied, markers }, camera) {
  const floor = (h - camera.y) / camera.zoom
  for (const marker of markers) {
    let spot = markerSpot(marker, occupied, camera, w, ceiling, floor, gap)
    if (!spot && !marker.text) {
      // Widen the search without discarding the other birds' silhouettes.
      spot = markerSpot(marker, occupied, camera, w, ceiling, floor, gap, true)
    }
    if (!spot) continue
    const { x, y } = spot
    occupied.push({ x, y, w: marker.w, h: marker.h })
    if (marker.text) {
      c.save()
      c.globalAlpha = marker.alpha
      const lacquer = c.createLinearGradient(x, y - marker.h / 2, x, y + marker.h / 2)
      lacquer.addColorStop(0, marker.loss ? '#bd4720' : '#7c401b')
      lacquer.addColorStop(0.46, marker.loss ? '#781e0f' : '#391d13')
      lacquer.addColorStop(1, '#1c1013')
      box(c, x, y, marker.w, marker.h, lacquer, marker.loss ? '#ff9c68' : '#ffc865')
      box(c, x, y - marker.h * 0.44, marker.w * 0.43, 1, '#fff6c1')
      label(c, marker.text, x, y, marker.font, marker.loss ? '#fff3ed' : '#ffe490')
      c.restore()
    } else healthBar(c, marker, spot)
  }
}

function steam(c, t, x, y, height, cold = false) {
  c.save()
  c.globalCompositeOperation = 'screen'
  for (let i = 0; i < 8; i++) {
    const u = (t * 0.55 + i * 0.125) % 1
    const drift = u * (0.06 + 0.13 * Math.sin(t * 3 - u * 5))
    const width = height * (0.043 + u * 0.27)
    c.globalAlpha = 0.22 * Math.sin(Math.PI * u)
    const rise = height * u * (cold ? -1 : 1)
    glow(c, x + drift * height, y - rise, width, height * 0.26, cold ? '#8ae8ff' : '#fff1db')
  }
  c.restore()
}

const tallLights = [
  [0.09, 0.12],
  [0.193, 0.12],
  [0.36, 0.08],
  [0.5, 0.09],
  [0.645, 0.084],
  [0.81, 0.12],
  [0.92, 0.12],
]
const wideLights = [
  [0.122, 0.265],
  [0.182, 0.194],
  [0.248, 0.097],
  [0.352, 0.097],
  [0.653, 0.094],
  [0.75, 0.098],
  [0.805, 0.16],
  [0.853, 0.199],
  [0.875, 0.22],
]

// Centres and inner rims in the two market paintings, in stealing order.
// First comes the lookout's starter. The five dinner plates track lives.
const wideDishes = [
  [2384, 1142, 29, 23],
  [2351, 1203, 35, 26],
  [2440, 1260, 42, 26],
  [2520, 1200, 34, 28],
  [2468, 1134, 34, 25],
  [2436, 1192, 37, 30],
]
const tallDishes = [
  [1296, 2109, 25, 23],
  [1280, 2172, 34, 30, 2.59],
  [1291, 2231, 20, 18],
  [1347, 2219, 32, 29, 1.55],
  [1413, 2170, 33, 30, 0.33],
  [1371, 2106, 33, 30, -1.12],
]
const dippingBowls = { wide: [2384, 1239, 10, 8], tall: [1344, 2157, 25, 21] }

function supper({ c, w, h, size, tall, t, reduced }, lives, hud, starterTaken) {
  const market = tall ? art.marketTall : art.market
  const dishes = tall ? tallDishes : wideDishes
  // Reserve the whole tabletop, including the empty plates that track losses.
  if (hud) {
    hud.occupied.push({
      x: w * (tall ? 0.875 : 0.885),
      y: h * 0.785,
      w: w * (tall ? 0.164 : 0.108),
      h: h * (tall ? 0.094 : 0.144),
    })
  }
  c.save()
  c.scale(w / market.width, h / market.height)
  if (tall) {
    // Move the small side dish to the open place at the front of the
    // cloth, freeing its original saucer for the lookout's satay.
    const [x, y] = tallDishes[2]
    glow(c, x, y + 6, 34, 28, '#280916')
    oval(c, x, y + 3, 23, 21, '#65372a')
    oval(c, x, y, 23, 21, '#ffefce')
    c.save()
    oval(c, x, y, 20, 18, '#c09154')
    c.clip()
    c.drawImage(market, 1272, 2087, 48, 44, x - 20, y - 18, 40, 36)
    c.restore()
  }
  const empty = dishes.slice(0, dishes.length - lives)
  if (!lives) empty.push(tall ? dippingBowls.tall : dippingBowls.wide)
  for (const [i, [x, y, rx, ry, angle]] of empty.entries()) {
    c.save()
    c.translate(x, y)
    c.scale(rx, ry)
    const glaze = c.createRadialGradient(-0.22, 0.24, 0.35, 0, 0, 1)
    glaze.addColorStop(0, '#f3e6cd')
    glaze.addColorStop(0.74, tall ? '#b3c1c3' : '#d6baa2')
    glaze.addColorStop(0.94, tall ? '#79919e' : '#b08b76')
    glaze.addColorStop(1, '#fce9cd')
    oval(c, 0, 0, 1, 1, glaze)
    // Continue the bare bamboo handles that extend past the portrait rims.
    if (angle != null) {
      c.rotate(angle)
      for (const offset of [-0.38, -0.13, 0.1, 0.35]) {
        c.beginPath()
        c.moveTo(Math.sqrt(1 - offset ** 2), offset)
        c.lineTo(-0.7, offset * 0.83)
        c.lineWidth = 0.043
        c.strokeStyle = '#956036'
        c.stroke()
        c.lineWidth = 0.018
        c.strokeStyle = '#ffe7ab'
        c.stroke()
      }
    }
    c.rotate(i * 2.4)
    c.beginPath()
    c.arc(0, 0, 0.57, 0, 0.7 + 0.2 * i)
    c.lineWidth = 0.14
    c.strokeStyle = '#ab491044'
    c.stroke()
    oval(c, 0.41, 0.18, 0.09, 0.06, '#8d421c')
    oval(c, 0.59, -0.05, 0.045, 0.045, '#b36e2e')
    oval(c, 0.24, 0.32, 0.07, 0.05, '#c88440')
    if (i === 2) oval(c, 0, 0, 1, 1, '#351d1a40')
    c.restore()
  }
  if (!starterTaken) {
    const [x, y, rx] = dishes[0]
    glow(c, x, y + 5, rx * 1.4, rx, '#602710')
    feast(c, 2, x, y, rx * 2.55)
  }
  c.restore()
  if (lives) {
    const [x, y] = dishes.at(-1)
    steam(c, reduced ? 0 : t, (w * x) / market.width, (h * y) / market.height, size * 0.136)
  }
}

// Screen light from the hanging bulbs, grill smoke and sparks stay registered
// to the photographed market as the lens pushes in for a new wave.
function nightMarket({ c, w, h, size, tall, t, reduced }, wave, waveStart, bossEntry) {
  const grillX = w * (tall ? 0.5 : 0.365)
  const grillY = h * (tall ? 0.195 : 0.207)
  const time = reduced ? 0 : t
  const light = size * 0.09
  c.save()
  c.globalCompositeOperation = 'screen'
  const storm = wave === 2 && !reduced
  if (storm) {
    const flash = Math.min((t - waveStart) % 7, t - bossEntry)
    c.globalAlpha = 0.28 * (clamp(1 - flash * 4) + clamp(1 - Math.abs(flash - 0.31) * 12))
    c.fillStyle = '#cadeff'
    c.fillRect(0, 0, w, h)
  }
  for (const [i, [x, y]] of (tall ? tallLights : wideLights).entries()) {
    c.globalAlpha = 0.26 + 0.16 * Math.sin(time * 2.5 + i * 1.78)
    glow(c, x * w, y * h, light, light, '#ff690e')
  }
  c.globalAlpha = 0.19 + 0.07 * Math.cos(time * 13.7) + 0.06 * Math.sin(time * 8.1)
  glow(c, grillX, grillY, size * 0.29, size * 0.08, '#ff8a22')
  c.restore()
  for (let i = -1; i <= 1; i++) {
    steam(c, time + i * 1.8 + 2, grillX + i * size * 0.08, grillY, size * 0.23)
  }
  for (let i = 1; i <= 26; i++) {
    const u = (time * (0.28 + 0.052 * (i % 8)) + i * 0.193) % 1
    const x = grillX + size * (0.149 * Math.sin(58.4 * i) + 0.053 * u * Math.sin(i * 54 + 3 * u))
    const r = size * 0.002 * (1 - u)
    oval(c, x, grillY - size * 0.165 * u, r, r * 1.5, '#ffda70')
  }
  // Cool the busy shopfronts, then let the lanterns bounce back up from
  // the paving. The warm mist silhouettes even the black scarfed birds.
  const edge = h * (tall ? 0.255 : 0.293)
  const shade = c.createLinearGradient(0, edge - h * 0.18, 0, edge)
  shade.addColorStop(0, '#10132600')
  shade.addColorStop(0.42, '#201b329c')
  shade.addColorStop(0.65, '#5236429e')
  shade.addColorStop(0.78, '#c88b5b47')
  shade.addColorStop(1, '#ffba6b00')
  c.fillStyle = shade
  c.fillRect(0, edge - h * 0.18, w, h * 0.18)
  // Match the brass footlights already inset in the portrait painting.
  // The raised lip separates the stalls from the wet upper lane.
  if (!tall) {
    const rim = h * 0.258
    const brass = c.createLinearGradient(0, rim - size * 0.009, 0, rim + size * 0.006)
    brass.addColorStop(0, '#26131800')
    brass.addColorStop(0.35, '#271616bc')
    brass.addColorStop(0.48, '#dd9e57')
    brass.addColorStop(0.57, '#66351c')
    brass.addColorStop(1, '#3c1c1000')
    c.fillStyle = brass
    c.fillRect(w * 0.123, rim - size * 0.009, w * 0.686, size * 0.015)
    c.save()
    c.globalCompositeOperation = 'screen'
    for (let i = 0; i < 16; i++) {
      const x = w * (0.135 + i * 0.044)
      c.globalAlpha = 0.66 + 0.09 * Math.cos(time * 2 + i)
      glow(c, x, rim, size * 0.021, size * 0.013, '#ff921d')
      glow(c, x, rim + size * 0.01, size * 0.004, size * 0.018, '#ffaf49')
      oval(c, x, rim, size * 0.003, size * 0.002, '#fff7be')
    }
    c.restore()
  }
  c.save()
  c.globalCompositeOperation = 'screen'
  for (const [i, [x]] of (tall ? tallLights : wideLights).entries()) {
    const pulse = Math.sin(time * 2.5 + i * 1.78)
    c.globalAlpha = 0.26 + 0.05 * pulse
    glow(c, x * w, edge - h * 0.049, w * 0.09, size * 0.094, '#ffae64')
    glow(c, x * w, edge, size * 0.015, size * 0.054, '#ffe8a8')
  }
  c.restore()
}

function weather({ c, w, h, t, size, reduced }, wave, waveStart) {
  if (reduced) return
  const storm = wave === 2
  const count = storm ? 185 : 49
  c.save()
  c.lineWidth = Math.max(0.75, size * 0.0012)
  c.strokeStyle = storm ? '#c5ecff5e' : '#ffe7ba43'
  c.beginPath()
  for (let i = 0; i < count; i++) {
    const speed = 0.8 + (i % 9) * 0.17
    const v = (i * 0.2673 + t * speed) % 1
    const x = w * ((1 + i * 0.3829 - v * 0.083) % 1)
    const y = h * v
    const length = size * 0.009 * speed
    c.moveTo(x, y)
    c.lineTo(x + length * 0.146, y - length)
  }
  c.stroke()
  for (let i = 0; i < (storm ? 26 : 10); i++) {
    const p = route((i * 0.719) % 2.62)
    const u = (i * 0.2583 + t * 1.44) % 1
    c.globalAlpha = 0.37 * (1 - u)
    c.strokeStyle = '#ffefcf'
    c.beginPath()
    c.ellipse(p.x * w, h * (p.y + 0.02 * Math.cos(i * 8)), size * 0.021 * u, size * 0.007 * u, 0, 0, tau)
    c.stroke()
  }
  c.restore()

  const elapsed = t - waveStart
  if (wave > 0 && elapsed < 2.2) {
    for (let i = 0; i < 5; i++) {
      const u = (elapsed - 0.11 * i) / 1.48
      if (u < 0 || u > 1) continue
      const x = w * (1.25 - u * 1.6)
      const y = h * (0.14 + 0.155 * i + 0.075 * Math.sin(u * tau))
      const height = size * (0.155 + 0.036 * i)
      glow(c, x + height * 0.55, y + height, height * 0.72, height * 0.24, '#130f0a')
      fly(c, t + i * 1.04, i === 4, x, y, height, -1, 0.22 * Math.cos(u * tau))
    }
  }
}

function foreground({ c, w, h, t, size, tall, reduced }) {
  const time = reduced ? 0 : t
  c.save()
  for (const side of [-1, 1]) {
    const length = size * (tall ? 0.26 : 0.239)
    c.save()
    c.translate(w * (side < 0 ? 0.013 : 0.99), -length * (side < 0 ? 0.23 : 0.07))
    c.rotate(0.06 * Math.sin(1.64 * time + side * 2) + side * 0.03)
    feast(c, 3, 0, length * 0.5, length)
    c.globalCompositeOperation = 'screen'
    c.globalAlpha = 0.38 + 0.16 * Math.sin(time * 3.02 + side)
    glow(c, 0, length * 0.4, length * 0.87, length * 0.69, '#ff5a0d')
    c.restore()
  }
  c.globalCompositeOperation = 'screen'
  for (let i = 1; i <= 17; i++) {
    const x = w * (0.5 + 0.504 * Math.cos(i * 4.61 + time * 0.016))
    const y = h * (0.99 + Math.cos(6.73 * i + time * 0.55) * 0.043)
    const radius = size * (0.007 + (i % 4) * 0.009)
    c.globalAlpha = 0.19 + 0.135 * Math.cos(i * 7.2 + time * 1.17)
    oval(c, x, y, radius, radius, '#ffc676')
    glow(c, x, y, radius * 2.5, radius * 2.5, '#ffa134')
  }
  c.restore()
}

function announcement({ c, w, h, size, reduced }, wave, elapsed, boss = false) {
  const u = clamp(elapsed * 4) * clamp((2 - elapsed) * 3)
  const title = boss ? 'Boss mynah' : wave === 1 ? 'Wave two' : 'Final wave'
  const subtitle = boss ? 'One bite takes it all' : '$2 bonus  ·  ' + waves[wave].count + ' mynahs'
  const font = clamp(size * 0.106, 35, 86)
  c.save()
  c.globalAlpha = 1 - (1 - u) ** 3
  c.translate(w / 2, h * 0.51 + (reduced ? 0 : (1 - u) * size * 0.067))
  glow(c, 0, 0, font * 4.45, font * 1.68, '#160e09')
  glow(c, 0, 0, font * 3.83, font * 1.32, '#11151a')
  const detail = Math.max(14, font * 0.32)
  box(c, 0, font * 0.59, detail * 12.7, detail * 1.65, '#101719f5', '#d6ab6899')
  c.shadowBlur = 9
  c.shadowColor = '#120906'
  label(c, title, 0, -font * 0.22, font, '#fff0c9', true)
  label(c, subtitle, 0, font * 0.59, detail, '#ffda8f')
  c.restore()
}

function result({ c, w, h, size, reduced }, lives, wave, elapsed) {
  const u = reduced ? 1 : clamp(elapsed * 2.8)
  const width = Math.min(w * 0.9, size * 1.13, 575)
  const font = width * 0.093
  const title = lives ? 'Supper saved!' : 'The mynahs ate it all'
  const subtitle = lives ? lives + ' of 5 plates left' : 'Made it to wave ' + (wave + 1)
  c.save()
  c.globalAlpha = u
  c.fillStyle = '#080f18a6'
  c.fillRect(0, 0, w, h)
  c.translate(w / 2, h * 0.54 + (1 - u) * font)
  box(c, 0, 0, width, font * 3.6, '#11191dfc', '#d6ab68', 1, 24)
  box(c, 0, 0, width - 10, font * 3.6 - 10, '#00000000', '#d6ab6855', 1, 20)
  glow(c, 0, -font * 1.48, font * 2.35, font * 1.49, '#d17f22')
  if (lives) feast(c, 2, 0, -font * 1.54, font * 2.74)
  else plumage(c, 0, true, 0, -font * 0.81, font * 2.31, -1)
  label(c, title, 0, font * 0.04, font, '#ffebbc', true)
  label(c, subtitle, 0, font * 0.91, Math.max(14, font * 0.41), '#ffda8f')
  c.restore()
}
