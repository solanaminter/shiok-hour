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

function flare(c, x, y, radius, streak = 2.6) {
  bloom(c, x, y, radius, radius, '#ff922447')
  bloom(c, x, y, radius * 0.36, radius * 0.36, '#ffdb7cb0')
  bloom(c, x, y, radius * streak, radius * 0.028, '#ffb355ad')
  bloom(c, x, y, radius * 0.075, radius * 0.075, '#fffaddff')
}

function headlamps(c, nose, top, car, t) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  const y = top + car * 0.162
  for (const inset of [0.072, 0.014]) {
    const x = nose - inset * car
    const length = car * 0.32
    const beam = c.createLinearGradient(x, y, x + length, y)
    beam.addColorStop(0, '#ffdd9099')
    beam.addColorStop(0.27, '#ffdb8940')
    beam.addColorStop(1, '#ffe69f00')
    c.fillStyle = beam
    for (let i = 0; i < 6; i++) {
      c.globalAlpha = 0.074
      c.beginPath()
      c.moveTo(x, y - car * 0.008)
      c.lineTo(x + length, y - car * (0.02 + 0.006 * i))
      c.lineTo(x + length, y + car * (0.09 + 0.014 * i))
      c.lineTo(x, y + car * 0.008)
      c.fill()
    }
    c.globalAlpha = 0.67
    flare(c, x, y, car * (0.071 + 0.002 * Math.sin(11 * t)), 1.1)
  }
  bloom(c, nose + car * 0.08, top + car * 0.275, car * 0.21, car * 0.012, '#ffd38364')
  c.restore()
}

// Left edge and width of each pane, then the original glass position
// where the bays have been exchanged.
const cabWindows = [[210, 62], [281, 65], [537, 77], [624, 82]]
const swappedWindows = [[194, 77, 537], [281, 82, 624], [553, 62, 210], [623, 62, 545]]

// Work in the illustration's 1200-unit profile. Rebuild the saloon once,
// using the rounded rear shell in place of the driver's cab.
function saloon(swapBays) {
  const car = document.createElement('canvas')
  car.width = Math.round(art.mrt.width * 0.8)
  car.height = art.mrt.height
  const c = car.getContext('2d')
  const scale = car.width / 960
  c.scale(scale, scale)
  const height = car.height / scale
  c.drawImage(art.mrt, 0, 0, 1200, height)
  const patch = (source, dest, y, width, h) => {
    c.drawImage(art.mrt, source * scale, y * scale, width * scale, h * scale, dest, y, width, h)
  }
  c.save()
  c.translate(960, 0)
  c.scale(-1, 1)
  // Keep the roof vents and the wheel assembly whole at the joins.
  for (const [y, width, h] of [[0, 480, 60], [60, 72, 204], [264, 275, height - 264]]) {
    c.clearRect(0, y, width, h)
    patch(0, 0, y, width, h)
  }
  c.restore()

  // Replace the reflected roof vent at the coupling with a set-back
  // compressor and a louvred intake, leaving the curved end cap intact.
  c.save()
  c.clearRect(710, 0, 195, 31)
  c.clip(new Path2D('M710 0 H845 Q895 8 905 15 V31 H710 Z'))
  patch(278, 710, 0, 195, 31)
  c.restore()
  const unit = swapBays ? 582 : 657
  c.save()
  c.translate(unit, 0)
  c.clip(new Path2D('M0 26 L29 0 H250 V5 Q224 9 216 26 Z'))
  patch(777, 0, 0, 250, 26)
  c.transform(1, 0, -1.1, 1, 42, 0)
  for (let i = 0; i < 17; i++) {
    c.fillStyle = '#202334b8'
    c.fillRect(i * 6, 3, 4, 7)
    c.fillStyle = '#ffd5ac9a'
    c.fillRect(i * 6, 3, 0.9, 7)
  }
  c.restore()

  // Exchange the passenger bays and the weathered steel beneath them.
  // Keep the display lettering upright and the door jambs in register.
  if (swapBays) {
    patch(530, 187, 60, 184, 102)
    patch(187, 530, 60, 184, 102)
    patch(552, 212, 214, 125, 37)
    patch(511, 546, 215, 144, 28)

    // Open up the bay beside the gangway. Borrow the far-side doors,
    // grab handles and poles instead of repeating the cab's display.
    c.save()
    c.clip(new Path2D('M627 79 Q627 71 633 71 H686 L681 145 Q680 152 674 152 H623 Z'))
    patch(545, 623, 71, 64, 82)
    c.restore()
    // Backlit East West Line diagram in the quieter bay.
    c.fillStyle = '#132427'
    c.fillRect(199, 75, 68, 22)
    c.fillStyle = '#68f4ba'
    c.fillRect(205, 85, 55, 2)
    for (let i = 0; i < 5; i++) {
      oval(c, 206 + i * 13, 86, 2.7, 2.7, '#eaffdb')
    }
    bloom(c, 258, 86, 13, 11, '#ffba37ca')
    oval(c, 258, 86, 4.2, 4.2, '#ffdb76')
  } else {
    patch(288, 600, 215, 94, 28)
    patch(604, 217, 215, 94, 28)
    destination(c, '#95ffcd')
  }
  // The painted seats already have occupants. Extend the unoccupied
  // glass just above their heads down to a new upholstered seat back.
  // Keep the original passengers only in the lead car.
  const windows = swapBays ? swappedWindows : cabWindows
  for (const [x, width, source = x] of windows) {
    c.save()
    c.beginPath()
    c.roundRect(x, 112, width, 41, 6)
    c.clip()
    c.drawImage(art.mrt, source * scale, 115 * scale, width * scale, 10 * scale,
      x, 115, width, 38)
    c.fillStyle = '#9e512ca8'
    c.fillRect(x, 144, width, 9)
    c.fillStyle = '#ffdf92aa'
    c.fillRect(x, 144, width, 1.5)
    c.restore()
  }
  // The front door has a seated head at the very edge of its pane too.
  c.save()
  c.clip(new Path2D('M832 127 H847 V152 H838 Q830 152 832 145 Z'))
  patch(844, 832, 127, 15, 25)
  c.restore()
  const passengers = swapBays ?
    [[220, 135, 5, 'cap'], [308, 100, 3, 'strap'], [345, 137, -5, 'seated'],
      [568, 107, 6, 'ponytail'], [594, 126, -2, 'child'], [848, 114, -5, 'headphones']] :
    [[230, 100, 5, 'headphones'], [327, 135, -4, 'seated'], [411, 111, 3, 'cap'],
      [562, 140, 5, 'bun'], [654, 96, 2, 'bag'], [689, 133, -6, 'seated']]
  commuters(c, windows, passengers)
  return car
}

function destination(c, led) {
  c.save()
  // Cover both original LED rows, retaining the recessed surround.
  c.fillStyle = '#161919'
  c.fillRect(285, 76, 62, 20)
  c.textAlign = 'center'
  c.font = 'bold 16px sans-serif'
  c.fillStyle = c.shadowColor = led
  c.shadowBlur = 3
  c.fillText('Pasir Ris', 316, 92, 58)
  c.restore()
}

function commuters(c, windows, passengers) {
  const fabric = {
    phone: '#325358', strap: '#8b412b', cap: '#c38630', child: '#b84925',
    ponytail: '#224c54', headphones: '#354263', bun: '#704043',
  }
  c.save()
  c.beginPath()
  for (const [x, width] of windows) c.roundRect(x, 71, width, 82, 6)
  c.roundRect(405, 69, 24, 83, 5)
  c.roundRect(833, 69, 31, 83, 6)
  c.clip()
  c.globalAlpha = 0.97
  for (const [x, y, lean, pose] of passengers) {
    c.save()
    c.translate(x, y)
    const build = pose === 'child' ? 0.68 : pose === 'strap' ? 1.22 : 0.92
    c.scale(build, 1)
    c.translate(-x, -y)
    const jacket = c.createLinearGradient(x - 19, y, x + 18, y)
    jacket.addColorStop(0, '#ebaa5d')
    jacket.addColorStop(0.24, fabric[pose] || '#543526')
    jacket.addColorStop(1, '#161924')
    c.fillStyle = jacket
    c.beginPath()
    const hem = Math.max(153, y + 25)
    c.moveTo(x - 17, hem)
    c.quadraticCurveTo(x - 22, y + 17, x - 6, y + 14)
    c.lineTo(x - 6, y + 7)
    c.lineTo(x + 6, y + 7)
    c.lineTo(x + 6, y + 14)
    c.quadraticCurveTo(x + 21, y + 16, x + 16, hem)
    c.fill()
    const shade = '#261d1d'
    c.save()
    c.translate(x + lean, y)
    c.scale(Math.sign(lean), pose === 'child' ? 0.8 : 1)
    c.rotate((Math.abs(lean) - 3) * 0.08)
    c.fillStyle = pose === 'child' ? '#844129' : '#523127'
    c.fill(new Path2D('M-6 -6 Q7 -14 9 -1 L12 3 L9 4 Q9 13 4 12 L-4 10 Z'))
    c.fillStyle = pose === 'seated' ? '#483431' : shade
    if (pose === 'ponytail' || pose === 'bun') {
      c.fill(new Path2D('M-7 10 Q-18 -7 -6 -13 Q4 -18 10 -7 Q2 -7 0 2 L-3 10 Z'))
    } else if (pose === 'strap' || pose === 'child') {
      c.fill(new Path2D('M-6 8 Q-19 -13 -1 -14 Q12 -14 10 -3 L3 -4 L0 4 Z'))
      oval(c, -6, -10, 6, 6, shade)
      oval(c, 3, -12, 6, 5, shade)
    } else {
      c.fill(new Path2D('M-6 9 Q-18 -10 -3 -13 Q8 -16 11 -5 L5 -6 L2 1 L-1 0 L-1 6 Z'))
    }
    oval(c, 0, 2, 1.9, 2.6, '#6d4231')
    if (pose === 'phone') {
      c.fillStyle = '#8fcdda'
      c.fill(new Path2D('M3 -1 L11 -2 L10 1 L7 2 L6 0 Z'))
    }
    if (pose === 'bun') oval(c, -7, -11, 6, 6, shade)
    if (pose === 'ponytail') {
      c.fillStyle = shade
      c.fill(new Path2D('M-6 -7 Q-18 -14 -16 5 Q-16 18 -21 22 Q-10 21 -10 10 Z'))
      oval(c, -11, -6, 2, 3, '#e79042')
    }
    c.restore()
    if (pose === 'cap') {
      oval(c, x + 3, y - 9, 11, 7, '#263449')
      oval(c, x + 15, y - 8, 8, 2, '#263449', -0.18)
    }
    if (pose === 'headphones') {
      c.strokeStyle = '#dfb280'
      c.lineWidth = 2
      c.beginPath()
      c.arc(x + lean, y - 3, 10, Math.PI, tau)
      c.stroke()
      oval(c, x + lean, y + 1, 4.5, 6, '#ae8663')
      oval(c, x + lean, y + 1, 3, 4, '#634840')
    }
    if (pose === 'child') {
      // A small hand against the glass.
      c.translate(x, y)
      c.strokeStyle = '#693326'
      c.lineWidth = 5
      c.lineCap = 'round'
      c.stroke(new Path2D('M10 15 L16 4 L12 -10'))
      oval(c, 12, -12, 5, 5, '#4b2c22')
      c.lineWidth = 2
      c.stroke(new Path2D('M9 -13 L6 -18 M12 -13 V-20 M15 -13 L18 -18'))
    }
    if (pose === 'phone') {
      c.strokeStyle = '#2a383d'
      c.lineWidth = 7
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(x - 10, y + 34)
      c.lineTo(x - 26, y + 21)
      c.stroke()
      c.translate(x - 26, y + 21)
      c.rotate(-0.32)
      c.fillStyle = '#221f25'
      c.fillRect(-2, -13, 5, 14)
      c.fillStyle = '#b5edff'
      c.fillRect(1, -12, 2.5, 10)
      bloom(c, 11, -10, 21, 19, '#95dcffad')
    }
    if (pose === 'bag') {
      c.translate(x, y)
      c.scale(Math.sign(lean), 1)
      c.fillStyle = '#282328'
      c.fill(new Path2D('M-13 19 Q-23 17 -25 26 L-26 45 Q-25 51 -12 48 Z'))
      c.strokeStyle = '#292129'
      c.lineWidth = 3
      c.stroke(new Path2D('M-16 23 Q5 0 4 32 L2 43'))
      c.strokeStyle = '#cf844a'
      c.lineWidth = 1.5
      c.stroke(new Path2D('M-24 26 Q-23 18 -15 20 M-23 36 H-17'))
    }
    if (pose === 'strap') {
      c.strokeStyle = '#572f27'
      c.lineWidth = 6
      c.lineCap = c.lineJoin = 'round'
      c.beginPath()
      c.moveTo(x + 10, y + 21)
      c.lineTo(x + 25, y + 8)
      c.lineTo(x + 23, 94)
      c.stroke()
      oval(c, x + 23, 94, 4, 3.5, '#492a20')
    }
    c.restore()
  }
  c.restore()
}

function sunlitCab(c, nose, top, car, sun) {
  // Track the break in the clouds as the curved cab emerges into it.
  const offset = (sun - nose) / car
  const light = clamp(1 - Math.abs(offset + 0.06) / 0.4)
  if (!light) return
  c.save()
  c.translate(nose - car, top)
  c.scale(car / 1200, car / 1200)
  c.globalCompositeOperation = 'screen'
  c.globalAlpha = light
  bloom(c, 1090, 6, 233, 95, '#ff944567')
  bloom(c, 1106, 5, 76, 17, '#ffd694ba')
  c.lineWidth = 2
  c.strokeStyle = '#ffebb9c9'
  c.stroke(new Path2D('M1014 6 Q1029 2 1096 1 Q1143 2 1169 40'))
  // A narrow reflection travels across the tilted glass and its rubber seal.
  c.clip(new Path2D('M1091 40 Q1103 6 1165 42 L1189 174 L1097 170 Z'))
  c.transform(1, 0, 0.136, 1, 0, 0)
  const glint = 1155 + offset * 160
  bloom(c, glint, 55, 32, 102, '#ffaf605e')
  bloom(c, glint, 49, 5, 70, '#fff5be50')
  c.restore()
}

function rollingStock({ c, t }, nose, rail, car, speed, cars, { sun, left, width }) {
  const height = car * art.mrt.height / art.mrt.width
  const top = rail - height + speed * height * 0.012 * Math.sin(t * 37)
  let end = nose
  for (let i = 0; i < 6 && end > 0; i++) {
    const portion = i ? 0.8 : 1
    const start = end - car * portion
    if (i < 5 && start > 0) {
      // Recessed rubber gangway with fluted seals between the curved ends.
      c.fillStyle = '#10131c'
      c.fillRect(start - car * 0.028, top + height * 0.13, car * 0.047, height * 0.65)
      for (let rib = -3; rib <= 1; rib++) {
        c.fillStyle = '#333846'
        c.fillRect(start + rib * car * 0.0045, top + height * 0.14, car * 0.002, height * 0.59)
      }
    }
    c.drawImage(i ? cars.saloons[i % 2] : cars.cab, start, top, car * portion, height)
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
    // The buildings slide across the smoked glass as each car passes.
    // Use the camera's crop so the bright gap stays below the setting sun.
    c.globalCompositeOperation = 'screen'
    c.globalAlpha = 0.15
    c.beginPath()
    c.rect(start, top + height * 0.165, car * (i ? 0.8 : 0.82), height * 0.316)
    c.clip()
    c.drawImage(art.viaduct, 0, art.viaduct.height * 0.23, art.viaduct.width,
      art.viaduct.height * 0.13, left, top + height * 0.16, width, height * 0.33)
    c.restore()
  }
  sunlitCab(c, nose, top, car, sun)
  headlamps(c, nose, top, car, t)
}

function brakeSparks({ c, t }, nose, rail, car, speed) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  // Measure back from the front of each car. The saloons are shorter
  // than the cab and their leading bogie sits closer to the coupling.
  for (let i = 0; i < 6 && nose > 0; i++) {
    const strength = clamp(speed * 10) * (0.8 + 0.2 * Math.sin(t * 39 + i * 2))
    const axle = nose - car * (i ? 0.106 : 0.236)
    const spacing = car * (i ? 0.102 : 0.134)
    nose -= car * (i ? 0.809 : 1.009)
    c.globalAlpha = strength
    bloom(c, axle - car * 0.055, rail, car * 0.19, car * 0.041, '#ff631755')
    bloom(c, axle, rail + car * 0.003, car * 0.105, car * 0.006, '#ff9623ba')
    for (let j = 0; j < 19; j++) {
      const seed = j + i * 31
      const phase = (t * (4 + Math.sin(seed * 7.1)) + seed * 0.382) % 1
      const rear = j % (i ? 4 : 3) === 0
      const reach = 0.14 + 0.085 * Math.cos(seed * 15.4)
      const arc = 0.21 + 0.19 * Math.sin(seed * 5.2)
      const x = axle - car * phase * reach - (rear ? spacing : 0)
      const lift = car * (0.003 + 0.287 * phase * (1 - phase) * arc)
      c.globalAlpha = (1 - phase) * strength
      oval(c, x, rail - lift, car * reach * 0.05, car * 0.0014, j % 4 ? '#ffac42' : '#ffedaa', 0.5 - phase)
      // Broken glints on the two wet ledges directly under each ember.
      bloom(c, x, rail + car * 0.004, car * reach * 0.17, car * 0.0025, '#ffb245c6')
      bloom(c, x, rail + car * 0.01 + lift * 0.32, car * 0.009, car * 0.007, '#ff741545')
    }
  }
  c.restore()
}

function signalReflection(c, nose, rail, car) {
  c.save()
  c.translate(nose - car, rail - car * art.mrt.height / art.mrt.width)
  c.scale(car / 1200, car / 1200)
  c.globalCompositeOperation = 'screen'
  // Follow the curve of the glass and catch the lip below the lamps.
  bloom(c, 1174, 151, 103, 154, '#38ffbe38')
  const glass = new Path2D('M1101 31 Q1164 2 1176 77 L1192 174 L1096 170 Z')
  c.save()
  c.clip(glass)
  c.transform(1, 0, 0.136, 1, 0, 0)
  bloom(c, 1149, 108, 19, 113, '#85ffe7a6')
  bloom(c, 1151, 118, 4, 85, '#cdfff4ac')
  c.restore()
  bloom(c, 1170, 216, 47, 10, '#65ffc894')
  bloom(c, 1170, 241, 78, 66, '#38efba57')
  c.restore()
}

function stopLine({ c, t, w }, rail, car, target, nose, stopped, miss) {
  let color = stopped ? '#8affd5' : '#ffdd65'
  if (miss) color = miss < 0 ? '#79deff' : '#ff846e'
  const x = w * target
  const top = rail - car * 0.335
  const size = clamp(car * 0.026, 9, 20)
  // Let the stem recede behind the train as the nose crosses it, even
  // while still braking. Keep the upper cue and pool on the rail bright.
  const overlap = clamp((nose - x + car * 0.005) / (car * 0.03))
  c.save()
  c.globalAlpha = 1 - overlap * 0.96
  bloom(c, x, mix(top, rail, 0.55), size * 1.2, car * 0.19, color + '26')
  c.restore()
  bloom(c, x, rail, 0.056 * w, car * 0.105, color + '58')
  c.save()
  c.shadowColor = '#0009'
  c.shadowBlur = 6
  c.strokeStyle = '#30201cec'
  const alpha = Math.round(mix(255, 12, overlap)).toString(16).padStart(2, '0')
  for (const [width, tint] of [[5, '#30201c'], [2.4, color]]) {
    const guide = c.createLinearGradient(0, top, 0, rail)
    guide.addColorStop(0, tint)
    guide.addColorStop(0.1, tint)
    guide.addColorStop(0.16, tint + alpha)
    guide.addColorStop(0.79, tint + alpha)
    guide.addColorStop(0.94, tint)
    c.fillStyle = guide
    c.fillRect(x - width / 2, top, width, rail - top)
  }
  c.fillStyle = c.strokeStyle
  c.fillRect(x - 0.04 * w - 1, rail - 1, w * 0.08 + 2, size * 0.3 + 2)
  c.fillStyle = color
  c.fillRect(x - 0.04 * w, rail, w * 0.08, size * 0.3)
  // Span the actual stopping error just above the roof. The free end
  // points to the nose and runs off screen if the cab has left the view.
  if (miss) {
    c.save()
    c.lineJoin = c.lineCap = 'round'
    c.beginPath()
    c.moveTo(x, top + size * 0.32)
    c.lineTo(nose, top + size * 0.32)
    c.lineTo(nose, top + size)
    c.lineWidth = 4
    c.stroke()
    c.lineWidth = 2
    c.strokeStyle = color
    c.stroke()
    c.restore()
  }
  // Center each result on the guide. Only the approaching cue bobs.
  const pulse = 0.15 * Math.cos(5 * t)
  c.translate(x, top - size * (stopped ? 1 : 0.21 + pulse))
  c.scale(size, size)
  c.lineCap = c.lineJoin = 'round'
  c.beginPath()
  if (stopped && !miss) {
    c.moveTo(-0.85, -0.1)
    c.lineTo(-0.24, 0.53)
    c.lineTo(0.9, -0.75)
    c.lineWidth = 0.64
    c.stroke()
    c.strokeStyle = color
    c.lineWidth = 0.4
    c.stroke()
  } else if (miss) {
    c.translate(0, -0.2)
    c.scale(-Math.sign(miss), 1)
    const arrow = new Path2D('M-1.15 -.23 H.06 L-.22 -.98 L1.15 0 L-.22 .98 L.06 .23 H-1.15 Z')
    c.lineWidth = 0.2
    c.stroke(arrow)
    c.fill(arrow)
  } else {
    c.moveTo(-1, -1.25)
    c.lineTo(0, 0)
    c.lineTo(1, -1.25)
    c.lineTo(0, -0.94)
    c.closePath()
    c.lineWidth = 0.2
    c.stroke()
    c.fill()
  }
  c.restore()
  bloom(c, x, rail, size * 4, size * 1.3, color + 'aa')
}

// Lift the motion-blurred SUV and sedan from the road, retaining their
// soft contact shadows. All traffic coordinates use the 1200 x 670 plate.
function roadCar(x, y, outline, paint) {
  const sprite = document.createElement('canvas')
  sprite.width = 200
  sprite.height = 84
  const c = sprite.getContext('2d')
  c.save()
  c.scale(2, 2)
  c.translate(-x, -y)
  c.filter = 'blur(3px)'
  c.fill(new Path2D(outline))
  c.filter = 'none'
  c.globalCompositeOperation = 'source-in'
  c.drawImage(art.viaduct, 0, 0, 1200, 670)
  if (paint) {
    // Tint the bodywork, retaining the original windows, wheels and lamps.
    c.globalCompositeOperation = 'source-atop'
    const enamel = c.createLinearGradient(0, y + 16, 0, y + 31)
    enamel.addColorStop(0, paint + '00')
    enamel.addColorStop(0.36, paint + 'a8')
    enamel.addColorStop(1, paint + '00')
    c.fillStyle = enamel
    c.filter = 'blur(4px)'
    c.fillRect(x + 14, y + 16, 70, 15)
  }
  c.restore()
  return sprite
}

// Bake the motion trail and a broken, compressed mirror image into the
// sprite once. The sharp leading exposure keeps small profiles legible.
function roadSprite(draw) {
  const sprite = document.createElement('canvas')
  sprite.width = 200
  sprite.height = 84
  const c = sprite.getContext('2d')
  c.translate(100, 42)
  c.scale(2, 2)
  draw(c)
  // Mottled speculars from the wet junction and fine grain on the
  // enamel. Bake both before the motion exposure so they travel together.
  c.globalCompositeOperation = 'source-atop'
  c.globalAlpha = 0.12
  c.drawImage(art.viaduct, 1110, 1030, 380, 72, -50, -21, 100, 36)
  c.globalAlpha = 1
  for (let i = 0; i < 2800; i++) {
    const x = Math.sin(i * 73.4) * 40
    const y = Math.sin(i * 21.7) * 18 - 3
    c.fillStyle = i % 2 ? '#14102445' : '#ffd59046'
    c.fillRect(x, y, 0.7, 0.55)
  }

  const plate = sprite.cloneNode()
  plate.height = 112
  const exposure = plate.getContext('2d')
  exposure.globalCompositeOperation = 'lighter'
  for (const [offset, weight] of [[-8, 0.04], [-5, 0.08], [-3, 0.14], [-1, 0.24], [0, 0.5]]) {
    exposure.globalAlpha = weight
    exposure.drawImage(sprite, offset, 0)
  }
  // The contact line is 15 plate units below the lamp centres.
  exposure.globalCompositeOperation = 'source-over'
  const contact = 2 * (21 + 15)
  exposure.translate(0, contact)
  exposure.scale(1, -0.55)
  for (let i = 0; i < contact / 4; i++) {
    const ripple = Math.sin(i * 4.7)
    const y = -(i + 1) * 4
    const x = -1 + ripple * (1 + i * 0.32)
    exposure.globalAlpha = 0.76 * (1 + y / contact) * (0.74 + ripple * 0.26)
    exposure.drawImage(sprite, 0, contact + y, 200, 4, x, y, 200, 4)
  }
  // A separate masked exposure lets the sun catch the roof, rocker
  // panels and their reflection only while crossing the lit tarmac.
  const sunlight = plate.cloneNode()
  const glow = sunlight.getContext('2d')
  glow.drawImage(plate, 0, 0)
  glow.globalCompositeOperation = 'source-in'
  const bounce = glow.createLinearGradient(0, 0, 0, 112)
  bounce.addColorStop(0, '#ffbd6960')
  bounce.addColorStop(0.22, '#ff862406')
  bounce.addColorStop(0.41, '#ff69194a')
  bounce.addColorStop(0.52, '#e4450904')
  bounce.addColorStop(0.65, '#e4450904')
  bounce.addColorStop(0.88, '#ff841c91')
  glow.fillStyle = bounce
  glow.fillRect(0, 0, 200, 112)
  return { car: plate, sunlight }
}

function roadWheel(c, x, radius) {
  const y = 15 - radius
  oval(c, x, y, radius, radius, '#0b0e18')
  oval(c, x, y, radius * 0.6, radius * 0.6, '#9a8580')
  oval(c, x, y + 0.55, radius * 0.51, radius * 0.5, '#292634')
  oval(c, x, y, radius * 0.24, radius * 0.24, '#bc9373')
  // Water pushed back from the contact patch catches the sunset.
  bloom(c, x - radius, 14.7, radius * 1.6, 0.88, '#ffc281bf')
  bloom(c, x + radius, 15, radius * 0.9, 0.65, '#ffdc9cbe')
}

function deliveryVan(c) {
  oval(c, -26, 6, 6, 5.5, '#0a0e19')
  c.fillStyle = '#101420'
  c.fill(new Path2D('M-30 6 H27 V12 H-23 Z'))
  const enamel = c.createLinearGradient(0, -14, 0, 10)
  enamel.addColorStop(0, '#f0ceab')
  enamel.addColorStop(0.09, '#829095')
  enamel.addColorStop(0.33, '#394454')
  enamel.addColorStop(0.52, '#95614d')
  enamel.addColorStop(0.59, '#e6843e')
  enamel.addColorStop(0.79, '#643533')
  enamel.addColorStop(1, '#1b1d2b')
  c.fillStyle = enamel
  c.fill(new Path2D('M-37 4 L-36 -16 L8 -19 Q14 -18 20 -13 L30 -5 Q39 -4 39 4 V10 H-29 Z'))
  // View down across the ribbed cargo roof to the windscreen.
  const roof = c.createLinearGradient(-14, -20, -13, -12)
  roof.addColorStop(0, '#ffedb9')
  roof.addColorStop(0.4, '#ffb057')
  roof.addColorStop(0.85, '#a67763')
  roof.addColorStop(1, '#f5d5af')
  c.fillStyle = roof
  c.fill(new Path2D('M-36 -16 Q-36 -20 -31 -20 H8 Q14 -20 20 -13 H-26 Q-32 -13 -36 -16 Z'))
  c.lineWidth = 0.65
  for (let rib = 0; rib < 3; rib++) {
    c.fillStyle = '#664231aa'
    c.fillRect(-30 + 2 * rib, -18.5 + 1.8 * rib, 34, 0.8)
    c.fillStyle = '#ffedbe'
    c.fillRect(-30 + 2 * rib, -17.8 + 1.8 * rib, 36, 0.55)
  }
  // Rear door and quarter panel in shade.
  c.fillStyle = '#162032'
  c.fill(new Path2D('M-37 5 L-36 -16 L-27 -13 V9 Z M-28 7 H39 Q39 10 36 10 H-29 Z'))
  c.fillStyle = '#4a6270'
  c.fill(new Path2D('M-35 -14 L-29 -12 V-4 L-35 -6 Z'))
  c.fillStyle = '#ffda8d'
  c.fillRect(-35, 0, 5, 2.5)
  c.strokeStyle = '#221b26d0'
  c.stroke(new Path2D('M-24 5 V-11 H4 V6 M6 6 V-11 H17 L26 -3 V1 M-25 -2 H4'))
  // Fragmented reflections of the flats on the sliding door.
  c.save()
  c.clip(new Path2D('M-24 -11 H4 V5 H-24 Z'))
  c.globalAlpha = 0.46
  c.drawImage(art.viaduct, 225, 200, 400, 300, -24, -11, 28, 14)
  c.restore()
  c.fillStyle = '#0d3d49'
  c.fill(new Path2D('M-26 -3 Q-10 2 3 -9 Q-5 5 -26 4 Z'))
  c.fillStyle = '#53ae9f'
  c.fill(new Path2D('M-26 -3 Q-10 2 3 -9 Q-8 2 -26 -1 Z'))
  c.fillStyle = '#211e2b'
  c.fillRect(7, -1, 5, 1.4)
  c.fillRect(-2, -2, 4, 1.6)
  const glass = c.createLinearGradient(12, -13, 17, -3)
  glass.addColorStop(0, '#92a2a0')
  glass.addColorStop(0.45, '#304153')
  glass.addColorStop(1, '#101c29')
  c.fillStyle = glass
  c.fill(new Path2D('M8 -11 H16 L24 -3 H8 Z M18 -13 L17 -16 L22 -13 L30 -5 H27 Z'))
  oval(c, 13, -7, 2.3, 3, '#111621')
  oval(c, 13, -4, 4, 1.5, '#111621')
  c.fillStyle = '#ffbc78'
  c.fill(new Path2D('M26 -3 L30 -5 Q38 -4 39 0 H36 Z'))
  oval(c, 24, -3.4, 2.5, 1.8, '#22202b')
  bloom(c, -17, -19, 16, 1.4, '#fff6d2ed')
  bloom(c, 13, -17, 9, 3, '#ffe7b4b8')
  bloom(c, 31, -4, 8, 2, '#ffcf98e3')
  for (const x of [-18, 25]) {
    oval(c, x, 7, 8.1, 6.6, '#151622')
    roadWheel(c, x, 6.5)
  }
  c.fillStyle = '#fc3114'
  c.fillRect(-29, -4, 2.6, 9)
  c.fillRect(-37, -6, 1.8, 8)
  c.fillStyle = '#ffe19c'
  c.fillRect(-29, -2, 2.6, 2)
  c.fill(new Path2D('M32 -1 H38 L39 3 H35 Z'))
}

function scooter(c) {
  for (const x of [-12, 12]) roadWheel(c, x, 5.6)
  c.fillStyle = '#181826'
  c.fill(new Path2D('M-20 -4 L-5 -2 L1 6 H6 L10 -4 H13 L9 9 H-11 Z'))
  const fairing = c.createLinearGradient(0, -3, 0, 6)
  fairing.addColorStop(0, '#ff701f')
  fairing.addColorStop(0.4, '#94342a')
  fairing.addColorStop(0.74, '#e35520')
  fairing.addColorStop(1, '#531825')
  c.fillStyle = fairing
  c.fill(new Path2D('M-18 5 Q-17 -1 -6 0 L0 5 Z M8 4 L10 -4 Q16 -3 14 2 Z'))
  c.fillStyle = '#ffc387'
  c.fill(new Path2D('M-18 3 Q-14 0 -6 1 L-15 3 Z M10 3 L13 10 H12 L9 4 Z'))
  // Insulated delivery box with a turned side and a reflective lid.
  c.fillStyle = '#491529'
  c.fill(new Path2D('M-22 -13 L-9 -11 L-10 -1 L-22 -4 Z'))
  c.fillStyle = '#be3721'
  c.fillRect(-18, -10, 9, 8)
  c.fillStyle = '#fc7830'
  c.fill(new Path2D('M-22 -13 H-12 L-8 -10 H-18 Z'))
  c.fillStyle = '#ffda98'
  c.fillRect(-22, -13, 10, 1)
  c.fillRect(-18, -10, 9, 0.8)
  c.fillRect(-15, -7, 4, 1.5)
  // Bent knee, boot and slicker. Leave daylight between the arms and lap.
  c.fillStyle = '#162035'
  c.fill(new Path2D('M-7 -3 Q5 -5 5 0 L4 4 L7 6 H1 L1 1 H-6 Z'))
  const jacket = c.createLinearGradient(-7, -9, 1, -4)
  jacket.addColorStop(0, '#ffb748')
  jacket.addColorStop(0.38, '#cc4e17')
  jacket.addColorStop(1, '#501d28')
  c.fillStyle = jacket
  c.fill(new Path2D('M-8 -1 Q-9 -14 1 -13 L2 -10 L0 -2 Z'))
  c.fillStyle = '#ffb43e'
  c.fill(new Path2D('M-3 -10 Q-1 -13 2 -10 L5 -7 L11 -6 L10 -4 H4 Z'))
  c.fillStyle = '#8e3521'
  c.fill(new Path2D('M-7 -3 L-2 -5 L-6 -1 H-10 Z M-3 -9 L5 -5 L4 -4 Z'))
  c.fillStyle = '#ff9144'
  c.fill(new Path2D('M-5 -3 Q4 -4 5 0 L1 -2 Z M-17 5 H-6 L-9 6 Z'))
  c.fillStyle = '#fff1ad'
  c.fillRect(-7, -6, 5, 1.3)
  c.fillStyle = '#171726'
  c.fill(new Path2D('M9 -4 L7 -9 H8 L11 -4 Z'))
  oval(c, 7, -9, 1.5, 1, '#23313d')
  oval(c, 1, -14.6, 4.8, 4.7, '#142234')
  const helmet = c.createRadialGradient(-1, -18, 0.4, 1, -15, 5.2)
  helmet.addColorStop(0, '#ffe4a0')
  helmet.addColorStop(0.32, '#72939a')
  helmet.addColorStop(0.7, '#1b556c')
  helmet.addColorStop(1, '#152037')
  oval(c, 1, -15.6, 4.4, 3.8, helmet)
  oval(c, 0, -18.3, 2.7, 0.85, '#ffda98', -0.18)
  oval(c, 4, -14.4, 3, 2.2, '#0c1221')
  oval(c, 5, -15.6, 1.6, 0.6, '#ffdc96')
  bloom(c, -6, -10, 3, 6, '#ffb22768')
  c.fillStyle = '#ff4120'
  c.fillRect(-19, -1, 4, 2)
  oval(c, 13, -1, 2.2, 2.4, '#ffefb0')
}

function blueTaxi(taxi) {
  const c = taxi.getContext('2d')
  c.scale(2, 2)
  c.filter = 'blur(1.6px)'
  c.fillStyle = '#133644'
  c.fillRect(35, 4, 15, 5)
  c.fillStyle = '#8fffd4'
  c.fillRect(36, 4, 12, 3)
  bloom(c, 42, 5, 18, 5, '#50ffd39c')
  c.fillStyle = '#f8ce63bc'
  c.fillRect(38, 20, 12, 3)
  return taxi
}

// Follow the leaf clusters on either side of the piers and the bougainvillea
// below the junction. Only the concrete edges should slice straight down.
const roadOutline = `
  M156 554 H269 V620 L211 618 Q204 604 189 612 Q182 596 165 611
  L169 605 Q173 601 167 596 L170 595 Q165 594 148 595 L150 590
  Q148 587 157 587 L156 585 Q165 586 162 582 L164 581 L158 577
  Q160 572 166 572 L165 566 L167 563 Q158 563 156 554 Z
  M320 554 H366 Q356 561 358 567 L354 570 L356 572 Q352 573 350 581
  Q336 580 332 584 L332 582 Q329 586 320 589 Z
  M566 554 H923 V605 Q911 598 904 608 L902 616 L870 614
  Q780 622 699 620 L571 618 L565 613 Q572 611 568 599 L572 602
  L573 594 L575 598 L578 590 L581 592 L580 587 L585 590 L581 584
  L587 587 Q583 579 577 578 Q579 574 569 571 L566 565 Z
  M975 554 H1200 V619 L1060 617 Q991 608 975 611 Z
`

function crossTraffic(c, traffic, openings, t) {
  // Restore the empty curb and tarmac from adjacent slivers of wet road.
  const scale = art.viaduct.width / 1200
  const patch = (source, x, y, sw, w, h) =>
    c.drawImage(art.viaduct, source * scale, y * scale, sw * scale, h * scale, x, y, w, h)
  patch(1100, 988, 557, 58, 58, 11)
  patch(1083, 975, 568, 23, 225, 47)
  const shadow = c.createLinearGradient(975, 0, 1200, 0)
  shadow.addColorStop(0, '#061821ad')
  shadow.addColorStop(0.48, '#2f140c15')
  shadow.addColorStop(1, '#15181f47')
  c.fillStyle = shadow
  c.fillRect(975, 568, 225, 47)
  c.save()
  c.beginPath()
  c.ellipse(96, 588, 10, 6, -0.22, 0, tau)
  c.clip()
  patch(120, 85, 579, 23, 23, 18)
  c.restore()
  c.fillStyle = '#e9c5ab66'
  for (let i = 0; i < 4; i++) c.fillRect(990 + 65 * i, 592, 30, 1.5)
  c.clip(openings)
  patch(172, 147, 580, 6, 31, 15)
  for (let lane = 0; lane < 2; lane++) {
    const y = 576 + lane * 15
    for (let i = 0; i < 3; i++) {
      const x = (t * (169 + 42 * lane) + i * 431 + lane * 175 + i * i * 19) % 1320 - 60
      const { car, sunlight, length, height, rear = -33, front = 36 } = traffic[lane * 3 + i]
      c.save()
      c.translate(x, y + 15 * (1 - height))
      c.scale(length, height)
      const span = front - rear
      bloom(c, -3, 14, span * 0.8, 8, '#090c19cc')
      bloom(c, -1, 15, span * 0.64, 4, '#080810c2')
      // Broken reflections drag behind the lamps in the rain.
      for (const [lamp, tint] of [[rear, '#ff420f'], [front, '#ffda88']]) {
        bloom(c, lamp, 20, 11, 20, tint + '85')
        for (let j = 0; j < 5; j++) {
          const ripple = Math.sin(x * 0.16 + j * 4 + lamp)
          bloom(c, lamp - 3 + ripple * 4, 16 + j * 3, 17 - j + ripple * 4, 1.4, tint + '87')
        }
      }
      c.drawImage(car, -50, -21, 100, car.height / 2)
      if (sunlight) {
        c.save()
        c.globalCompositeOperation = 'lighter'
        c.globalAlpha = clamp(1 - Math.abs(x - 732) / 140)
        c.drawImage(sunlight, -50, -21, 100, sunlight.height / 2)
        c.restore()
      }
      bloom(c, rear, 0, span * 0.41, 2.2, '#ff340aaa')
      bloom(c, front, 0, span * 0.34, 2, '#ffdb85aa')
      bloom(c, rear, 0, 8, 2.4, '#ff6324e6')
      bloom(c, front, 0, 7, 2.2, '#fff2bff5')
      c.restore()
    }
  }
}

export function train() {
  const cab = document.createElement('canvas')
  cab.width = art.mrt.width
  cab.height = art.mrt.height
  const glass = cab.getContext('2d')
  glass.drawImage(art.mrt, 0, 0)
  glass.scale(cab.width / 1200, cab.width / 1200)
  destination(glass, '#ffda75')
  commuters(glass, cabWindows, [[253, 102, -4, 'bag'], [589, 114, -6, 'phone'], [657, 101, 2, 'bun']])
  const cars = { cab, saloons: [saloon(false), saloon(true)] }
  const openings = new Path2D(roadOutline)
  const suv = paint => roadCar(983, 554,
    'M992 567 Q996 560 1003 561 L1034 561 L1052 571 L1071 574 L1072 589 L994 589Z', paint)
  const sedan = paint => roadCar(1102, 570,
    'M1109 582 L1124 582 Q1144 569 1168 583 L1194 590 L1192 607 L1113 607Z', paint)
  const traffic = [
    { car: suv(), length: 0.96, height: 0.98 },
    { ...roadSprite(deliveryVan), length: 1.1, height: 1, rear: -28 },
    { car: sedan(), length: 1, height: 0.88 },
    { ...roadSprite(scooter), length: 1, height: 1, rear: -17, front: 13 },
    { car: suv('#b32e23'), length: 0.85, height: 1.06 },
    { car: blueTaxi(sedan('#1376c5')), length: 1.06, height: 0.98 },
  ]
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
    c.globalCompositeOperation = 'source-over'
    c.translate(left, top)
    c.scale(width / 1200, height / 670)
    crossTraffic(c, traffic, openings, t)
    c.restore()
    rollingStock(view, front * w, rail, car, stopped ? 0 : speed, cars, { sun, left, width })
    if (stopped && hit) signalReflection(c, front * w, rail, car)
    // Bring the wet railing in front of the wheels.
    const edge = 0.636
    c.drawImage(art.viaduct, 0, edge * art.viaduct.height,
      art.viaduct.width, (0.69 - edge) * art.viaduct.height,
      left, top + height * edge, width, height * (0.69 - edge))
    if (braking && !stopped) brakeSparks(view, front * w, rail, car, speed)
    for (let i = 1; i < 110; i++) {
      const x = w * ((i * 0.618 + t * 0.04) % 1)
      const y = h * ((i * 0.379 + t * (0.42 + i % 4 * 0.08)) % 1)
      oval(c, x, y, 0.42, 2 + i % 5, '#fff6da24', -0.14)
    }
    stopLine(view, rail, car, target, front * w, stopped, stopped && !hit ? delta : 0)
    if (stopped) {
      // Score in screen fractions as before. Use a 23 m cab at the final
      // tracking zoom for distances, independent of the camera's idle sway.
      const cabLength = car / zoom * (1.08 + clamp(front + 0.1) * 0.14)
      const metres = (Math.abs(front - target) * w * 23 / cabLength).toFixed(1)
      hint(
        (hit
          ? 'Spot on. Made the last train!'
          : metres + ' m ' + (delta < 0 ? 'short' : 'past the stop')) +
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
    return p;
  }

  vec3 exposure(vec2 p, float night) {
    vec2 coord = p / vec2(1200., 670.);
    coord.y = 1. - coord.y;
    return mix(texture2D(dayPlate, coord).rgb, texture2D(nightPlate, coord).rgb, night);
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
    vec2 plateScale = vec2(1200., 670.) / crop.zw;
    vec2 p = (point - crop.xy) * plateScale;
    // The ring falls behind the face. Keep the blink and gaze continuous
    // through the colour transition, even when the tap lands on an eye.
    float face = mask(p - vec2(766., 340.), vec2(96., 82.));
    float wave = exp(-abs(edge) * 38.);
    // Keep the distant flats and playground optically stable. Let the
    // foreground stone take the full displacement of the passing lens.
    float nearField = smoothstep(416., 536., p.y);
    float refraction = mix(.004, .022, nearField) * (1. + .27 * ripple);
    p += normal * unit * wave * refraction * plateScale * (1. - face);
    // Let the stars slide against the roof line as the camera tracks in.
    float sky = mask(p - vec2(605., 56.), vec2(265., 124.));
    p.x += sky * 9. * sin(time * 0.21);
    p = pose(p);
    float feather = .003 + .073 * face;
    float night = mix(toNight, 1. - toNight, smoothstep(-feather, feather, edge));
    float side = sign(p.x - 766.);
    vec2 eye = p - vec2(765.75 + side * 23.5, 337.);
    float gaze = sin(time * 1.44) * 0.7 + reaction * (touch.x - 0.5) * 3.;
    vec3 rgb = exposure(p - vec2(mask(eye, vec2(9., 8.)) * gaze, 0.), night);
    // The reflected wave travels over the glossy cornea, under the lids.
    if (abs(eye.x) < 11. && abs(eye.y) < 9.) {
      vec2 iris = eye - vec2(gaze * .75, 0.);
      float light = toNight * reaction * exp(-abs(edge) * 3.2);
      vec2 glint = iris - vec2(-1.5 + 2. * (touch.x - .5), -2.4);
      float spot = exp(-dot(glint, glint) * .55);
      float arc = length(iris - vec2(0., -.8)) - 6.;
      float reflection = exp(-arc * arc * 1.7) * smoothstep(1., 5., iris.y);
      rgb += vec3(.54, .88, 1.) * (spot * (.32 * night + light * 1.7)
           + reflection * (.09 * night + .72 * light));
    }
    if (blink > 0. && abs(eye.x) < 16. && abs(eye.y) < 17.) {
      // The upper lid travels farther than the lower one. Reveal fur
      // from above/below the socket, leaving the iris at its full size.
      float seam = 2.3 - side * eye.x * .14 - .019 * eye.x * eye.x;
      float curve = min(1., eye.x * eye.x / 169.);
      float upper = mix(-10.8 + 9. * curve - side * eye.x * .14, seam, blink);
      float lower = mix(10. - 10. * curve - side * eye.x * .14, seam, blink);
      float cover = max(upper - eye.y, eye.y - lower);
      float lid = (1. - smoothstep(10., 14.5, length(eye))) * smoothstep(0., .17, blink);
      // Sample both strips continuously so texture derivatives never
      // span the iris when the upper and lower lids meet.
      vec3 brow = exposure(vec2(p.x, 324. + eye.y - upper), night);
      vec3 cheek = exposure(vec2(p.x, 349. + eye.y - lower), night);
      vec3 fur = mix(brow, cheek, smoothstep(-.5, .5, eye.y - seam));
      float aa = clamp(fwidth(eye.y) * .55, .28, .75);
      rgb = mix(rgb, fur, lid * smoothstep(-aa, aa, cover));
      float weight = mix(.47, .79, smoothstep(-1., 1., seam - eye.y));
      float crease = .74 * exp(-1.25 * cover * cover) + .26 * exp(-.095 * cover * cover);
      rgb *= 1. - vec3(.92, 1., 1.04) * lid * weight * crease;
    }
    vec3 flame = mix(vec3(1., .51, .21), vec3(.25, .73, 1.), toNight);
    vec3 glow = flame * wave * (0.4 + 0.23 * ripple);
    glow += vec3(1., .94, .78) * exp(-abs(edge) * 615.) * 1.38;
    glow += flame * exp(-abs(edge + 0.021 + .005 * ripple) * 340.) * 0.19;
    rgb += glow * (1. - .976 * face);
    gl_FragColor = vec4(rgb, 1.);
  }
`

// Bake the window lights into the flats so they follow the wave.
function litFlats(c, scale) {
  c.save()
  c.globalCompositeOperation = 'screen'
  c.filter = 'blur(' + 1.35 * scale + 'px)'
  const windows = [
    [416, 234], [438, 245], [450, 256], [478, 234], [490, 254], [513, 238],
    [634, 215], [646, 243], [634, 257], [654, 272], [634, 285],
    [718, 232], [732, 216], [746, 255], [760, 239], [776, 250], [793, 222],
    [794, 263], [825, 235], [842, 219], [844, 247], [859, 232],
    [903, 193], [903, 243], [945, 204], [945, 274], [961, 220],
  ]
  windows.forEach(([x, y], i) => {
    c.globalAlpha = 0.45 + 0.38 * Math.cos(i * 7.9) ** 2
    c.fillStyle = ['#ffac47', '#ffdf95', '#ffd170', '#c4e3ff', '#ff9339'][i % 5]
    c.fillRect(x - 2.5, y - 1.8, 4 + i % 4, 3.8)
    bloom(c, x, y, 10, 8, '#ff932b45')
  })
  c.restore()
}

// Rebuild the Toa Payoh play structure in the same garden on both plates.
// Work in a crop of the 2460 x 1373 artwork, then place it in the visible garden.
function playground(plate, night, portrait) {
  const layer = document.createElement('canvas')
  layer.width = 700
  layer.height = 370
  const c = layer.getContext('2d')
  const shape = (outline, fill) => {
    c.fillStyle = fill
    c.fill(new Path2D(outline))
  }
  // Carry the hedge and rubber mat through the gaps in the open tunnel.
  c.save()
  c.clip(new Path2D(`M102 162 Q188 174 234 190 Q321 139 402 162 L476 190
    L480 93 L543 124 L607 138 L658 149 V194 Q645 212 602 259
    L569 295 Q541 310 539 349 H179 L125 252 Z`))
  c.drawImage(plate, 374, 798, 283, 33, 80, 93, 585, 116)
  c.drawImage(plate, 386, 816, 81, 61, 80, 200, 585, 79)
  c.drawImage(plate, 510, 941, 88, 70, 80, 263, 585, 98)
  bloom(c, 172, 235, 95, 79, '#14220694')
  bloom(c, 502, 203, 86, 68, '#0f1906bc')
  c.restore()
  bloom(c, 336, 340, 244, 25, '#060926bc')
  // Contact at the actual foot of each pier and slide. The broad
  // shadows run across the mat, away from the break in the trees.
  for (const [x, y, halfWidth] of [[207, 339, 43], [325, 339, 11], [415, 344, 42], [523, 345, 17]]) {
    oval(c, x - 28, y + 5, halfWidth + 27, 6, '#050d21ba', -0.09)
    bloom(c, x, y, halfWidth * 1.7, 14, '#020716')
    oval(c, x, y + 1, halfWidth + 3, 4, '#020412')
  }
  for (const x of [214, 319, 437]) {
    const pier = c.createLinearGradient(x, 204, x, 339)
    pier.addColorStop(0.33, '#21232e')
    pier.addColorStop(0.69, '#858070')
    pier.addColorStop(1, '#242435')
    c.fillStyle = pier
    c.fillRect(x, 204, 12, 135)
    c.fillStyle = '#cec5ad82'
    c.fillRect(x, 245, 4, 87)
    c.fillStyle = '#22202a'
    c.fillRect(x - 3, 333, 18, 7)
  }
  shape('M378 344 L518 171 L545 178 L406 345 Z', '#666668')
  shape('M381 345 L536 178 L575 220 L452 343 Z', '#c1b69e')
  shape('M391 345 L533 195 L550 232 L450 338 Z', '#8f371e')
  shape('M510 208 H589 L537 320 L537 346 H510 Z', '#524744')
  const base = c.createLinearGradient(520, 292, 520, 345)
  base.addColorStop(0, '#423133')
  base.addColorStop(0.52, '#95816c')
  base.addColorStop(1, '#342a30')
  shape('M510 208 H537 V345 H510 Z', base)
  shape('M117 175 L175 200 L204 287 L249 339 L183 340 L150 291 Z', '#b6a88c')
  shape('M128 188 L167 206 L196 293 L231 335 L186 335 L157 289 Z', '#cb541f')
  shape('M117 175 L108 187 L148 307 L169 336 L183 340 L150 291 Z', '#743c25')
  // Sunlit steel hoops follow the dip and rise of the spine.
  const colors = ['#e56737', '#ffbd33', '#47a584', '#329bce', '#f3e8bf', '#e55032', '#38aeda']
  for (let i = 0; i < 28; i++) {
    const t = i / 27
    const x = 186 + 343 * t
    const y = 259 - 56 * Math.sin(t * Math.PI) - t * 56 + 29 * Math.sin(t * 2 * Math.PI) ** 2
    const color = colors[Math.floor(i / 4)]
    const metal = c.createLinearGradient(x, y - 34, x, y + 34)
    metal.addColorStop(0, '#ecd1a0')
    metal.addColorStop(0.24, color)
    metal.addColorStop(0.65, color)
    metal.addColorStop(1, '#151a29')
    c.fillStyle = '#392a28'
    c.fillRect(x - 9, y + 24, 20, 11)
    c.beginPath()
    c.ellipse(x, y, 10, 34, -0.16, 0, tau)
    c.lineWidth = 5
    c.strokeStyle = '#081528a6'
    c.stroke()
    c.beginPath()
    c.ellipse(x, y, 10, 34, -0.16, Math.PI * 0.44, Math.PI * 1.64)
    c.strokeStyle = metal
    c.lineWidth = 7.5
    c.stroke()
  }
  // Angular orange mosaic, cream concrete border and octagonal eye.
  const head = new Path2D(`M470 81 L486 75 L541 123 H558 V107 L596 149 H625 L641 139
    L659 154 V184 L635 231 H611 L603 214 H574 V242 H547 V288 H511 V231 L487 207
    L499 193 L479 179 L499 160 L515 160 L470 112 Z`)
  c.lineJoin = 'round'
  c.lineWidth = 12
  c.save()
  // Extrude the stepped profile back into shade, including the jaw and
  // horn returns that would otherwise disappear at this viewing angle.
  const side = c.createLinearGradient(480, 75, 520, 267)
  side.addColorStop(0, '#af7150')
  side.addColorStop(0.44, '#713523')
  side.addColorStop(0.63, '#341823')
  side.addColorStop(1, '#592516')
  c.strokeStyle = c.fillStyle = side
  c.translate(-28, 10)
  for (let i = 0; i < 7; i++) {
    c.fill(head)
    c.stroke(head)
    c.translate(4, -10 / 7)
  }
  c.restore()
  // The horn catches light from above while the recesses face the grass.
  shape('M435 90 L465 79 L465 112 L435 124 Z', night ? '#61595c' : '#e3a366')
  shape('M437 124 L469 111 L505 156 L476 166 Z', '#3c1f24ad')
  shape('M477 235 L511 228 V288 L478 302 Z', '#341621ae')
  const concrete = c.createLinearGradient(533, 78, 514, 291)
  concrete.addColorStop(0, '#e0bc84')
  concrete.addColorStop(0.56, '#bd9573')
  concrete.addColorStop(1, '#684b40')
  c.strokeStyle = concrete
  c.stroke(head)
  const tile = c.createLinearGradient(530, 104, 565, 260)
  tile.addColorStop(0, '#fc8235')
  tile.addColorStop(0.54, '#d55523')
  tile.addColorStop(1, '#8b351d')
  c.fillStyle = tile
  c.fill(head)
  c.save()
  c.clip(head)
  for (let x = 461; x < 665; x += 7) {
    for (let y = 69; y < 295; y += 7) {
      c.fillStyle = Math.sin(x * y) > 0.38 ? '#ffda7c48' : '#45121040'
      c.fillRect(x, y, 6, 6)
    }
  }
  bloom(c, 569, 123, 49, 45, '#ffb85c8f')
  bloom(c, 551, 206, 47, 51, '#4715068c')
  c.lineWidth = 13
  c.strokeStyle = '#64241991'
  c.stroke(head)
  c.restore()
  shape('M590 180 H604 L620 194 H654 L647 205 H618 L590 190 Z', '#ede4cc')
  shape('M532 158 L543 147 H557 L568 158 V172 L557 183 H543 L532 172 Z', '#642817')
  oval(c, 550, 165, 14, 14, '#f7ead3')
  oval(c, 552, 164, 8, 8, '#182537')
  oval(c, 548, 160, 3, 3, '#fff5ce')
  c.globalCompositeOperation = 'source-atop'
  bloom(c, 240, 351, 160, 110, '#070c1f8e')
  bloom(c, 473, 340, 130, 96, '#0a0d2387')
  // Broken canopy shade runs across the tunnel and the cheek tiles.
  bloom(c, 199, 267, 95, 76, '#301d285c')
  bloom(c, 462, 184, 61, 92, '#27142863')
  bloom(c, 596, 148, 42, 51, '#371a2146')
  c.globalCompositeOperation = 'screen'
  bloom(c, 340, 166, 74, 66, night ? '#83bbef39' : '#ffcb6c5b')
  bloom(c, 491, 96, 64, 42, night ? '#8ec3ff31' : '#ffcb6c46')
  bloom(c, 636, 146, 35, 15, night ? '#88d4ff35' : '#ffd47942')
  const target = plate.getContext('2d')
  target.save()
  target.filter = night ? 'brightness(69%) blur(2.4px)' : 'blur(2.2px)'
  if (portrait) {
    // The narrow view looks down the path beyond the cat's whiskers.
    // Fit the playground between the tree line and the far edge of the rail.
    target.translate(2140, 714)
    target.scale(-0.60, 0.60)
    target.drawImage(layer, 0, 0)
  } else target.drawImage(layer, 190, 655)
  target.restore()
}

// Mute the bulbs already painted into the common daylight buildings.
function daylightPlate(plate, portrait) {
  plate.width = art.day.width
  plate.height = art.day.height
  const c = plate.getContext('2d')
  c.drawImage(art.day, 0, 0)
  playground(plate, false, portrait)
  const scale = plate.width / 1200
  c.scale(scale, plate.height / 670)
  c.filter = 'blur(' + 1.65 * scale + 'px)'
  c.fillStyle = '#303640e9'
  for (const [x, y] of [[666, 208], [666, 221], [666, 234], [666, 247], [666, 260],
    [666, 273], [666, 286], [711, 220], [701, 230], [700, 253], [700, 267], [701, 290],
    [812, 206], [812, 233], [814, 248], [864, 202], [864, 215], [864, 244], [864, 258],
    [862, 274], [905, 176], [904, 224], [946, 171], [945, 257], [980, 255]]) {
    c.fillRect(x - 4, y - 3.6, 8, 7.2)
  }
  for (const [x, y] of [[56, 363], [83, 363], [105, 362], [154, 365], [304, 360],
    [349, 357], [366, 357], [413, 361], [470, 361], [491, 360], [894, 371],
    [924, 363], [958, 360], [976, 358], [987, 364], [1018, 363]]) {
    oval(c, x, y, 7.4, 5.6, '#494d4cd6')
  }
}

// Regrade the night exposure once, before either renderer samples it.
function moonlitPlate(plate, portrait) {
  plate.width = art.night.width
  plate.height = art.night.height
  const c = plate.getContext('2d')
  c.drawImage(art.night, 0, 0)
  playground(plate, true, portrait)
  const scale = plate.width / 1200
  c.scale(scale, plate.height / 670)
  // Soften the dense pinpoints as they approach the out-of-focus roofs.
  c.save()
  c.beginPath()
  c.rect(280, 0, 710, 250)
  c.arc(356, 192, 14, 0, tau)
  c.clip('evenodd')
  c.globalAlpha = 0.8
  c.filter = 'blur(' + 1.22 * scale + 'px)'
  c.drawImage(art.night, 0, 0, 1200, 670)
  c.restore()
  litFlats(c, scale)
  // Expand the central iris horizontally, keeping the original catchlights
  // and outer eyelids. Both the gaze and the blink act on this exposure.
  for (const x of [742.6, 788.5]) {
    c.save()
    c.beginPath()
    c.ellipse(x, 336.7, 7.3, 6.1, 0, 0, tau)
    c.clip()
    c.translate(x, 0)
    c.scale(1.62, 1)
    c.drawImage(art.night, -x, 0, 1200, 670)
    c.restore()
  }
  // Grade the illuminated fur and whiskers in the source plate so the
  // silver follows the ear flick and head rotation in the shader.
  c.save()
  // Let the rim fall off inside the fur before it reaches the garden.
  const back = new Path2D('M407 438 Q476 376 537 366 Q615 344 692 363')
  const rim = c.createLinearGradient(407, 0, 692, 0)
  rim.addColorStop(0, '#a2c8ee00')
  rim.addColorStop(0.24, '#a2c8ee64')
  rim.addColorStop(0.76, '#a2c8ee96')
  rim.addColorStop(1, '#a2c8ee00')
  c.filter = 'blur(' + scale * 9 + 'px)'
  c.globalCompositeOperation = 'color'
  c.lineWidth = 22
  c.strokeStyle = rim
  c.stroke(back)
  c.globalCompositeOperation = 'screen'
  c.lineWidth = 13
  c.globalAlpha = 0.43
  c.stroke(back)
  c.globalAlpha = 1
  c.filter = 'none'
  c.globalCompositeOperation = 'color'
  // The moon picks out the white bib underneath the warm tabby stripes.
  bloom(c, 789, 417, 51, 53, '#aecfffe8')
  bloom(c, 777, 438, 38, 46, '#c4d9f7de')
  bloom(c, 771, 393, 44, 28, '#d4e1f6d3')
  for (const side of [-1, 1]) {
    bloom(c, 766 + 65 * side, 274, 37, 48, '#9bceffc2')
    bloom(c, 766 + 64 * side, 378, 62, 35, '#b4d7ff79')
  }
  c.globalCompositeOperation = 'screen'
  for (const side of [-1, 1]) {
    bloom(c, 766 + 65 * side, 272, 22, 22, '#8dcfff33')
    bloom(c, 766 + 48 * side, 371, 41, 16, '#9ecfff1d')
  }
  c.restore()
  // Wrap silver light around the wet outer lip, leaving the warm
  // occlusion under the paw and the relief of the stone intact.
  c.save()
  c.clip(new Path2D('M823 465 Q1000 454 1200 460 V548 L854 568 Z'))
  c.globalCompositeOperation = 'color'
  bloom(c, 1046, 474, 232, 117, '#a6c6f1eb')
  c.globalCompositeOperation = 'screen'
  bloom(c, 1040, 476, 230, 28, '#6091de40')
  c.restore()
  c.beginPath()
  c.moveTo(0, 536)
  c.lineTo(355, 489)
  c.lineTo(369, 507)
  c.lineTo(548, 506)
  c.lineTo(548, 670)
  c.lineTo(0, 670)
  c.clip()
  c.globalCompositeOperation = 'color'
  c.translate(285, 544)
  c.rotate(-0.155)
  c.scale(310, 85)
  const silver = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  silver.addColorStop(0, '#b5cdf1')
  silver.addColorStop(0.53, '#b7c8e4f0')
  silver.addColorStop(1, '#b0c9f300')
  c.fillStyle = silver
  c.fillRect(-1, -1, 2, 2)
}

function portal(renderer, daylight, moonlit) {
  const scene = new THREE.Scene()
  const camera = new THREE.Camera()
  const dayPlate = new THREE.CanvasTexture(daylight)
  const nightPlate = new THREE.CanvasTexture(moonlit)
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
  draw.refresh = () => { dayPlate.needsUpdate = nightPlate.needsUpdate = true }
  draw.close = () => disposeRenderer(renderer, geometry, material, dayPlate, nightPlate)
  return draw
}

function paintCat(c, plate, crop, blink, lids, reflection) {
  c.drawImage(plate, ...crop)
  if (!blink && !reflection) return
  // Clip the fur to the two curving lids, keeping the pupil stationary.
  c.save()
  c.translate(crop[0], crop[1])
  c.scale(crop[2] / 1200, crop[3] / 670)
  if (reflection) {
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha = reflection
    for (const x of [742.25, 789.25]) {
      bloom(c, x - 1.5, 334.6, 2.6, 2.6, '#8eeaff')
      bloom(c, x, 342.4, 5, 1.4, '#81daff87')
    }
    c.restore()
  }
  if (!blink) {
    c.restore()
    return
  }
  const sx = plate.width / 1200
  const sy = plate.height / 670
  const patch = lids.getContext('2d')
  c.globalAlpha = clamp(blink * 6)
  for (const side of [-1, 1]) {
    const center = 765.75 + side * 23.5
    patch.clearRect(0, 0, lids.width, lids.height)
    patch.save()
    patch.scale(3, 3)
    patch.translate(16 - center, 16 - 337)
    for (const upper of [true, false]) {
      patch.save()
      const rim = new Path2D()
      for (let x = -13; x <= 13; x++) {
        const curve = x * x / 169
        const open = upper ? -10.8 + 9 * curve : 10 - 10 * curve
        const closed = 2.3 - 0.019 * x * x
        rim.lineTo(center + x, 337 - side * x * 0.14 + mix(open, closed, blink))
      }
      const lid = new Path2D(rim)
      lid.lineTo(center + 13, upper ? 321 : 353)
      lid.lineTo(center - 13, upper ? 321 : 353)
      patch.clip(lid)
      patch.drawImage(plate, (center - 13) * sx, (upper ? 314 : 347) * sy, 26 * sx, 13 * sy,
        center - 13, upper ? 321 : 332, 26, 21)
      patch.lineWidth = 2.1
      patch.strokeStyle = upper ? '#301a0fe0' : '#5c2e169c'
      patch.shadowBlur = 5
      patch.shadowColor = '#3e1d0a9a'
      patch.stroke(rim)
      patch.restore()
    }
    const fade = patch.createRadialGradient(center, 337, 9, center, 337, 13)
    fade.addColorStop(0, '#000')
    fade.addColorStop(1, '#0000')
    patch.globalCompositeOperation = 'destination-in'
    patch.fillStyle = fade
    patch.fillRect(center - 16, 321, 32, 32)
    patch.restore()
    c.drawImage(lids, center - 16, 321, 32, 32)
  }
  c.restore()
}

function paintPortal({ c, w, h }, crop, u, v, night, radius, blink, daylight, moonlit, lids, pulse) {
  paintCat(c, night ? daylight : moonlit, crop, blink, lids, night ? 0 : 0.24)
  c.save()
  c.beginPath()
  c.arc(u * w, v * h, radius, 0, tau)
  const color = night ? '#83ecff' : '#ffd183'
  const faceX = crop[0] + crop[2] * 766 / 1200
  const faceY = crop[1] + crop[3] * 340 / 670
  const rim = c.createRadialGradient(faceX, faceY, 0, faceX, faceY, crop[2] * 0.08)
  rim.addColorStop(0.52, color + '00')
  rim.addColorStop(1, color)
  c.strokeStyle = rim
  c.shadowColor = color
  c.shadowBlur = 18
  c.lineWidth = 5
  c.stroke()
  c.shadowBlur = 0
  c.clip()
  paintCat(c, night ? moonlit : daylight, crop, blink, lids, night ? 0.24 + pulse * 0.75 : 0)
  c.restore()
}

// Pre-filter the crescent in plate space so its penumbra scales with the
// sky and the meteor. A cool halo spills beyond the warmer illuminated rim.
function crescent() {
  const moon = document.createElement('canvas')
  moon.width = moon.height = 288
  const c = moon.getContext('2d')
  c.translate(144, 144)
  c.scale(4, 4)
  bloom(c, 0, 0, 33, 33, '#81acff27')
  c.beginPath()
  c.arc(0, 0, 11, 1.26, 4.58)
  c.bezierCurveTo(-8, -5, -6, 7, 3.36, 10.47)
  c.filter = 'blur(12px)'
  c.fillStyle = '#afe1ff68'
  c.fill()
  c.filter = 'blur(1.4px)'
  const silver = c.createRadialGradient(3, -1, 6, 3, -1, 14)
  silver.addColorStop(0, '#b7d4ed')
  silver.addColorStop(0.73, '#fff8df')
  silver.addColorStop(1, '#fffff9')
  c.fillStyle = silver
  c.fill()
  return moon
}

function skyLights({ c, t, w, h }, crop, night, u, v, radius, moon) {
  const [left, top, width, height] = crop
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.beginPath()
  if (!night) c.rect(0, 0, w, h)
  c.arc(w * u, h * v, radius, 0, tau)
  c.clip('evenodd')
  // Follow the roofline in plate space, including the stepped block on
  // the right. Keep a little clearance for the refracting wave.
  c.beginPath()
  c.moveTo(left, top)
  for (const [x, y] of [[940, 0], [940, 116], [866, 128], [866, 168],
    [762, 178], [700, 198], [695, 172], [580, 186], [372, 188], [405, 0]]) {
    c.lineTo(left + width * x / 1200, top + height * y / 670)
  }
  c.clip()
  // Restore the crescent above the eastern flats when the portrait crop
  // leaves the original moon (356, 192) entirely outside the frame.
  if (left + width * 370 / 1200 < 0) {
    c.save()
    c.globalCompositeOperation = 'source-over'
    const x = left + width * 808 / 1200
    const y = top + height * 109 / 670
    // Fade the disc under the wave so neither horn cuts into the rim.
    const distance = Math.hypot(x - w * u, y - h * v)
    c.globalAlpha = clamp((night ? radius - distance : distance - radius) * 19 / height)
    c.translate(x, y)
    c.scale(height / 670, height / 670)
    c.drawImage(moon, -36, -36, 72, 72)
    c.restore()
  }
  for (let i = 0; i < 97; i++) {
    const x = left + width * (0.54 + 0.212 * Math.sin(i * 649 + t * 0.002))
    const y = top + height * (0.13 + 0.12 * Math.cos(i * 367))
    const light = Math.max(0, Math.sin(t * (1 + i % 3) + i * 17)) ** 9
    c.globalAlpha = light * 0.44 * clamp((0.285 - (y - top) / height) * 5)
    const size = (i % 5 + 2) * height * 0.001
    bloom(c, x, y, size * 1.8, size * 1.8, '#75baff66')
    bloom(c, x, y, size * 0.68, size * 0.68, '#e3f5ffcb')
  }
  const streak = ((t + 4) % 5.2) / 0.95
  if (streak < 1) {
    const x = left + width * (0.72 - 0.3 * streak)
    const y = top + height * (0.02 + 0.23 * streak)
    c.filter = 'blur(' + height * c.getTransform().a * 0.00145 + 'px)'
    c.translate(x, y)
    c.rotate(Math.atan2(-0.077 * height, 0.1 * width))
    c.scale(height, height)
    const trail = c.createLinearGradient(0, 0, 0.19, 0)
    trail.addColorStop(0, '#dcfaff')
    trail.addColorStop(0.27, '#7bd2ff91')
    trail.addColorStop(1, '#519eff00')
    c.fillStyle = trail
    for (const spread of [0.0045, 0.0025, 0.0011]) {
      c.globalAlpha = Math.sin(Math.PI * streak) * 0.0011 / spread
      c.beginPath()
      c.moveTo(0, -spread)
      c.quadraticCurveTo(0.06, -0.003 - spread * 0.3, 0.19, 0.003)
      c.quadraticCurveTo(0.06, -0.003 + spread * 0.3, 0, spread)
      c.arc(0, 0, spread, Math.PI / 2, Math.PI * 1.5)
      c.fill()
    }
    bloom(c, 0, 0, 0.016, 0.016, '#78dfffb5')
    bloom(c, 0, 0, 0.004, 0.003, '#ecfaff')
  }
  c.restore()
}

export function nightfall() {
  const renderer = makeRenderer()
  const daylight = document.createElement('canvas')
  const moonlit = document.createElement('canvas')
  let portrait
  const moon = crescent()
  const lids = document.createElement('canvas')
  lids.width = lids.height = 96
  const effect = renderer && portal(renderer, daylight, moonlit)
  let night = false
  let transition = 1
  let u = 0.5
  let v = 0.5
  const frame = (view) => {
    const { c, w, h, t, x, y, dt, pressed, hint } = view
    if (portrait !== (w < h)) {
      portrait = w < h
      daylightPlate(daylight, portrait)
      moonlitPlate(moonlit, portrait)
      effect?.refresh()
    }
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
    const wide = clamp((w / h - 1.6) / 0.5)
    const zoom = 1 + (0.07 + 0.045 * Math.sin(t * 0.5) + pulse * 0.045) * (1 - 0.8 * wide)
    const crop = fit(view, art.day, zoom, 0.665 + 0.021 * Math.sin(t * 0.39))
    if (portrait) crop[0] = w / 2 - crop[2] * (796 + 7 * Math.sin(t * 0.39)) / 1200
    crop[1] += (h - crop[3]) * (0.04 * Math.sin(t * 0.53) - 0.085)
    // Keep the dangling paw (y = 603 on the plate) clear of the bottom.
    crop[1] = Math.min(crop[1], h * 0.946 - crop[3] * 0.9)
    const blink = Math.max(
      clamp((0.155 - Math.abs((t % 4.9) - 2.25)) * 9),
      clamp((0.10 - Math.abs(transition - 0.11)) * 10),
    )
    if (effect && !renderer.getContext().isContextLost()) {
      effect(view, crop, u, v, night, radius, blink, pulse)
    } else paintPortal(view, crop, u, v, night, radius, blink, daylight, moonlit, lids, pulse)
    skyLights(view, crop, night, u, v, radius, moon)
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
      const faceX = (X - crop[0]) * 1200 / crop[2] - 766
      const faceY = (Y - crop[1]) * 670 / crop[3] - 340
      const visibility = clamp((Math.hypot(faceX, faceY) - 44) / 35)
      const dark = night === (Math.hypot(X - u * w, Y - v * h) < radius)
      c.globalAlpha = visibility * (0.5 + 0.5 * Math.sin(t * 2.9 + i * 42)) * (ring ? pulse : dark ? 0.95 : 0.33)
      const size = 0.7 + (i % 6) * 0.28
      bloom(c, X, Y, size * 8, size * 8, '#ffac414e')
      if (!ring && faceY < -64) bloom(c, X, Y, size * 2.3, size * 2.3, '#ffdb76ad')
      else oval(c, X, Y, size, size, '#ffdb76')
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

// Striped canvas shades and hanging flower baskets in the five-foot way.
// Paint once onto the side street before applying the depth-of-field blur.
function shopfront(c, left, width, stripe, flowers) {
  c.save()
  c.translate(left, 96 + 282)
  const band = width / 15
  c.fillStyle = '#16112095'
  c.fillRect(0, 9, width, 39)
  for (let i = 0; i < 15; i++) {
    c.fillStyle = i % 2 ? '#ffedbd' : stripe
    const x = i * band
    c.beginPath()
    c.moveTo(x + 3, 0)
    c.lineTo(x + band + 3, 0)
    c.lineTo(x + band, 20)
    c.quadraticCurveTo(x + band / 2, 32, x, 20)
    c.fill()
  }
  const shade = c.createLinearGradient(0, 0, 0, 28)
  shade.addColorStop(0, '#12091f86')
  shade.addColorStop(0.53, '#ffe49e33')
  shade.addColorStop(0.6, '#30172080')
  shade.addColorStop(1, '#10062044')
  c.fillStyle = shade
  c.fillRect(0, 0, width, 27)
  const petals = ['#1d472a', '#698430', '#2f5c21', '#bf1f56', '#ff7891']
  for (const position of flowers) {
    const x = width * position
    c.fillStyle = '#2b180f'
    c.fillRect(x, 24, 1.5, 32)
    oval(c, x, 58, 13, 11, '#a45631')
    for (let i = 0; i < 84; i++) {
      const offset = Math.sin(i * 4.2 + x)
      const y = 42 + 14 * Math.sin(i * 0.6) + 32 * offset ** 6
      oval(c, x + offset * 21, y, 3.5, 5, petals[i % petals.length], i)
    }
  }
  c.restore()
}

// Continue the row beyond the brass frame. Join facade sections at
// downpipes and vary their paint, keeping the scooter unique to the tile.
function sideStreet() {
  const row = document.createElement('canvas')
  row.width = 1536
  row.height = 704
  const c = row.getContext('2d')
  const photo = art.katong
  c.drawImage(photo, 365, 0, 315, 125, 0, 0, row.width, 158)
  c.drawImage(photo, 512, 96, 512, 512)
  const houses = [
    [0, 0.30, 0.73, 0.29, -42],
    [0.29, 0, 0.30, 0.29, 34, true],
    [0.58, 0.30, 0.73, 0.45, 28, true],
    [1.97, 0.30, 0.73, 0.40, -57],
    [2.37, 0, 0.30, 0.29, -42],
    [2.66, 0.30, 0.73, 0.34, 48],
  ]
  for (const [x, start, end, span, hue, mirror] of houses) {
    // Follow the stepped roofline so the sky stays one colour.
    c.save()
    c.translate(x * 512, 96)
    const width = span * 512 + 1
    if (mirror) {
      c.translate(width, 0)
      c.scale(-1, 1)
    }
    c.beginPath()
    c.rect(0, 54, width, 458)
    if (start && (x === 0 || x > 2.5)) c.rect(width * 0.28, 21, width * 0.48, 34)
    c.clip()
    c.filter = 'hue-rotate(' + hue + 'deg)'
    c.drawImage(photo, photo.width * start, 0, photo.width * (end - start), photo.height, 0, 0, width, 512)
    c.restore()
  }
  // A low tiled roof to the west, a stepped parapet with twin louvres
  // to the east. Keep the downpipes on the original cornice line.
  c.drawImage(photo, 160, 186, 382, 29, 297, 147, 218, 9)
  for (const [x, y, width] of [[1016, 128, 192], [1043, 112, 138], [1070, 102, 84]]) {
    c.fillStyle = '#9a6872'
    c.fillRect(x, y, width, 151 - y)
    c.fillStyle = '#f7c4a7'
    c.fillRect(x, y, width, 4)
    c.drawImage(photo, 757, 74, 371, 50, x - 3, y - 3, width + 6, 8)
  }
  c.drawImage(photo, 808, 113, 266, 72, 1062, 121, 100, 26)
  // Double bay above the striped arcade. One window opens behind a
  // projecting iron balcony, the other catches light through the slats.
  c.filter = 'hue-rotate(-45deg)'
  c.drawImage(photo, 1300, 194, 500, 820, 298, 151, 222, 234)
  c.drawImage(photo, 300, 566, 192, 230, 336, 258, 71, 65)
  c.fillStyle = '#29182578'
  c.fillRect(321, 351, 171, 16)
  c.fillStyle = '#252025'
  c.fillRect(321, 348, 171, 7)
  c.fillRect(323, 316, 167, 4)
  for (let x = 324; x < 490; x += 9) {
    c.fillRect(x, 318, 3, 32)
    oval(c, x + 1, 335, 3, 6, '#362326')
  }
  c.filter = 'hue-rotate(99deg)'
  c.drawImage(photo, 106, 564, 180, 365, 1143, 257, 52, 103)
  c.filter = 'hue-rotate(26deg)'
  c.drawImage(photo, 1365, 565, 176, 233, 1297, 257, 51, 66)
  // Replace the lone palm with a pair of pots in a recessed doorway.
  c.filter = 'hue-rotate(-12deg)'
  c.drawImage(photo, 178, 1066, 330, 560, 305, 399, 92, 159)
  c.filter = 'none'
  shopfront(c, 309, 190, '#12615a', [0.23, 0.78])
  shopfront(c, 1224, 124, '#a43032', [0.46])
  // Carry the photograph's actual paving and kerb across the joins,
  // preserving the vertical scale right down to the waterline.
  for (const x of [0, 372, 744, 1116, 1488]) {
    c.drawImage(photo, 0, 1608, 1308, 100, x, 96 + 512 * 1608 / 1800, 373, 512 * 100 / 1800)
  }
  // Warm lantern spill along the shaded five-foot way.
  c.globalCompositeOperation = 'screen'
  for (const x of [1063, 1159]) {
    bloom(c, x, 420, 42, 38, '#ff94329e')
    bloom(c, x, 420, 12, 10, '#ffcb72')
    bloom(c, x, 561, 23, 6, '#f7924663')
  }
  c.globalCompositeOperation = 'source-over'
  // Stretch each facade's own reflection into the foreground. Keep
  // the rippled surface visible under the lantern and window light.
  const soft = row.cloneNode()
  const ctx = soft.getContext('2d')
  ctx.drawImage(row, 0, 0)
  c.drawImage(soft, 0, 580, row.width, 28, 0, 580, row.width, 124)
  c.globalCompositeOperation = 'screen'
  for (let y = 581; y < 704; y += 2) {
    c.globalAlpha = 0.11 + 0.05 * Math.sin(y * 8.1)
    c.drawImage(soft, 0, 553 - (y - 580) * 1.35, row.width, 3,
      6 * Math.sin(y * 1.6), y, row.width, 2)
  }
  ctx.clearRect(0, 0, row.width, row.height)
  ctx.filter = 'blur(2.6px)'
  ctx.drawImage(row, 0, 0)
  return soft
}

function courtyard(view, backdrop, street, settle, edge, rise) {
  const { w, h, c, t } = view
  cover(view, backdrop, 1.04 + 0.03 * Math.cos(t * 0.52), 0.5 + 0.02 * Math.sin(t * 0.6))
  c.save()
  if (street && w > h) {
    // Match the windows and arcade across the frame and let the edges
    // recede into shade, drawing the eye back to the restored tiles.
    const height = edge * street.height / 512
    const width = Math.max(w * 1.02, edge * 3)
    c.globalAlpha = settle
    c.drawImage(street, (w - width) / 2, (h - height) / 2 - rise, width, height)
    const shade = c.createLinearGradient(0, 0, w, 0)
    shade.addColorStop(0, '#041423a1')
    shade.addColorStop(0.3, '#14203115')
    shade.addColorStop(0.7, '#14203115')
    shade.addColorStop(1, '#041423a1')
    c.fillStyle = shade
    c.fillRect(0, 0, w, h)
    c.globalAlpha = 1
  }
  c.globalCompositeOperation = 'lighter'
  const radius = Math.max(w, h) * 0.6
  bloom(c, w * 0.08, h * 0.07, radius, radius, '#ff9e4c3a')
  // Dust and out-of-focus points of light in the sunlit arcade.
  for (let i = 1; i <= 74; i++) {
    const x = w * (0.5 + 0.54 * Math.cos(i * 73 + t * 0.06))
    const y = h * (0.5 + 0.52 * Math.sin(i * 64 + t * 0.08))
    const light = 0.55 + 0.45 * Math.cos(i * 12 + t * 2)
    if (i % 9) {
      const r = radius * 0.0028
      c.globalAlpha = light * 0.8
      oval(c, x, y, r, r, '#ffcc7e')
      bloom(c, x, y, r * 4, r * 4, '#ffbe672a')
    } else {
      const r = radius * (0.04 + 0.013 * Math.cos(i * 7))
      const lens = c.createRadialGradient(x, y, 0, x, y, r)
      lens.addColorStop(0, '#ffe6b426')
      lens.addColorStop(0.48, i % 2 ? '#ffc9952c' : '#ffda9624')
      lens.addColorStop(0.78, '#ffbc6f0a')
      lens.addColorStop(1, '#ffbc6f00')
      c.globalAlpha = light
      c.fillStyle = lens
      c.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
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
  // Inset wells in the wood, with the upper lip shading the empty seat.
  c.translate(0, 0.006)
  c.scale(1 / 3, 1 / 3)
  const recess = c.createLinearGradient(0, -0.49, 0, 0.49)
  recess.addColorStop(0, '#0b0807')
  recess.addColorStop(0.18, '#291912')
  recess.addColorStop(0.85, '#362117')
  recess.addColorStop(1, '#4b3021')
  const inset = c.createLinearGradient(-0.49, 0, 0.49, 0)
  inset.addColorStop(0, '#080605ce')
  inset.addColorStop(0.16, '#08060500')
  inset.addColorStop(0.91, '#08060500')
  inset.addColorStop(1, '#08060557')
  for (let i = 0; i < 9; i++) {
    c.save()
    c.translate(i % 3 - 1, Math.floor(i / 3) - 1)
    c.beginPath()
    c.roundRect(-0.49, -0.49, 0.98, 0.98, 0.05)
    c.fillStyle = recess
    c.fill()
    c.fillStyle = inset
    c.fill()
    c.restore()
  }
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
      seated: { value: 0 },
      shine: { value: 0 },
      alignment: { value: 0 },
      caster: { value: new THREE.Vector4() },
    },
    vertexShader: `
      varying vec3 local, facing, eye, trayPoint;
      void main() {
        local = position;
        trayPoint = (modelMatrix * vec4(position, 1.)).xyz;
        // Interpolate one continuous quarter-round normal across the
        // extruded lip instead of lighting each flat bevel facet.
        vec2 rim = position.xy - clamp(position.xy, -.427, .427);
        float rise = clamp((position.z + .025) / .025, 0., 1.);
        vec2 outward = normalize(rim) * sqrt(max(0., 1. - rise * rise));
        facing = normalMatrix * vec3(outward, rise);
        vec4 view = modelViewMatrix * vec4(position, 1.);
        eye = -view.xyz;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform sampler2D photo;
      uniform vec2 offset;
      uniform float focus, shine, time, seated, alignment;
      uniform vec4 caster;
      varying vec3 local, facing, eye, trayPoint;
      void main() {
        // At reveal, each tile samples its true extent in the photograph.
        vec2 uv = local.xy / mix(.972, 1., alignment) + .5;
        vec3 rgb = texture2D(photo, (offset + uv) / 3.).rgb;
        vec3 N = normalize(facing);
        float rim = length(max(abs(local.xy) - .419, vec2(0.)));
        float edge = smoothstep(.016 + .021 * focus, .051 + .009 * focus, rim);
        float diffuse = dot(N, normalize(vec3(-.56, .64, .69)));
        float metal = .4 + .6 * diffuse;
        vec3 gold = mix(vec3(.65,.37,.16), vec3(1.,.9,.57), metal);
        gold *= mix(.48, .78 + .2 * focus, smoothstep(-.165, -.018, local.z));
        gold += vec3(.4, .35, .2) * pow(max(0., diffuse), 14.) * (.16 + .84 * focus);
        gold += focus * vec3(.42, .28, .06) * smoothstep(-.14, 0., local.z);
        rgb *= .82 + .26 * diffuse;
        rgb = mix(rgb, gold, max(edge * (.29 + .71 * focus), smoothstep(.0, .012, -local.z)));
        // Broad reflection of a window, broken up by the bevels.
        vec3 ray = reflect(-normalize(eye), N);
        float window = ray.x + .42 * ray.y + .045 * sin(time * .7);
        float gloss = pow(max(0., 1. - abs(window + .1)), 22.);
        rgb += vec3(.13, .15, .16) * gloss * (.26 + edge * (.24 + focus));
        float sweep = shine - uv.x - .32 * uv.y;
        rgb += vec3(1., .84, .58) * exp(-abs(sweep) * 9.) * (.02 + .72 * edge * focus);
        // A narrow celadon inlay with a recessed inner shadow.
        float groove = smoothstep(.018, .026, rim);
        float aa = max(.002, fwidth(rim) * .55);
        float lip = 1. - smoothstep(.006 - aa, .006 + aa, abs(rim - .041));
        rgb = mix(rgb, vec3(.006,.059,.055), seated * groove * .93);
        rgb = mix(rgb, vec3(.51,.98,.81), seated * lip * .91);
        // A dark enamel keyline keeps the polished brass distinct on
        // the sunlit roof tiles. Catch a moving glint along its inner lip.
        float keyline = 1. - smoothstep(.006 - aa, .006 + aa, abs(rim - .019));
        rgb = mix(rgb, vec3(.19, .072, .024), focus * keyline * .95);
        float trim = smoothstep(.024 - aa, .024 + aa, rim) * (1. - smoothstep(.041, .05, rim));
        vec3 brass = vec3(1., .67, .16) + vec3(.0, .27, .52) * exp(-abs(sweep) * 5.);
        rgb = mix(rgb, brass, focus * trim);
        // The lower moving tile is above the tray's shadow plane. Project
        // the upper piece onto its tilted face as the two pass each other.
        if (caster.z > 0.) {
          float gap = max(0., caster.z - trayPoint.z);
          vec2 d = trayPoint.xy - caster.xy - gap * vec2(.26, -.36);
          float turn = caster.w;
          d = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * d;
          vec2 box = abs(d) - .414;
          float edgeDist = length(max(box, vec2(0.))) + min(max(box.x, box.y), 0.) - .07;
          float blur = .035 + gap * .24;
          float shadow = 1. - smoothstep(-blur, blur, edgeDist);
          rgb *= 1. - vec3(.42, .46, .44) * shadow * smoothstep(.0, .15, gap);
        }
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
  const draw = (view, positions, edge, alignment) => {
    const { t, w, h } = view
    const distance = 12
    const tilt = 1 - alignment
    camera.position.set(0.29 * Math.sin(t * 0.65) * tilt, (-0.62 + 0.2 * Math.cos(t * 0.8)) * tilt, distance)
    camera.lookAt(0, 0, 0)
    camera.aspect = w / h
    camera.fov = 2 * Math.atan(1.5 * h / (edge * distance)) * 180 / Math.PI
    camera.updateProjectionMatrix()
    const caster = positions.reduce((high, pose) => pose.lift > high.lift ? pose : high)
    for (const pose of positions) {
      const { id, x, y, lift, focus, arc } = pose
      const mesh = tiles[id]
      mesh.position.set(x, -y, lift)
      mesh.rotation.set(0.09 * focus + 0.30 * arc, -0.12 * focus + 0.29 * arc, 0.14 * arc)
      const { uniforms } = mesh.material
      uniforms.focus.value = focus
      uniforms.alignment.value = alignment
      uniforms.seated.value = pose.seated
      uniforms.shine.value = pose.shine
      uniforms.time.value = t
      const underneath = lift > 0 && lift < caster.lift && arc < 0
      uniforms.caster.value.set(caster.x, -caster.y, underneath ? caster.lift : 0, caster.arc * 0.14)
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

function tileOutline({ c, w, h }, { x, y, arc, lift, focus }, cell) {
  c.translate(w / 2 + x * cell, h / 2 + y * cell)
  c.rotate(arc * 0.15 - focus * 0.05)
  c.scale(cell * (1 + lift * 0.14), cell * (1 + lift * 0.14))
  c.beginPath()
  c.roundRect(-0.49, -0.49, 0.98, 0.98, 0.05)
}

function paintTiles(view, positions, edge, alignment) {
  const { c } = view
  const cell = edge / 3
  const unit = art.katong.width / 3
  const inset = unit * 0.039 * alignment
  for (const pose of [...positions].sort((a, b) => a.lift - b.lift)) {
    const { id, lift, focus, seated } = pose
    c.save()
    tileOutline(view, pose, cell)
    c.shadowColor = lift > 0.4 ? '#14090889' : '#000a'
    const transform = c.getTransform()
    const pixels = Math.hypot(transform.a, transform.b)
    c.shadowBlur = pixels * (0.035 + lift * 0.06)
    c.shadowOffsetX = lift * pixels * 0.18
    c.shadowOffsetY = lift * pixels * 0.26
    c.fillStyle = '#af7e46'
    c.fill()
    c.shadowBlur = c.shadowOffsetX = c.shadowOffsetY = 0
    c.drawImage(art.katong, (id % 3) * unit + inset, Math.floor(id / 3) * unit + inset,
      unit - 2 * inset, unit - 2 * inset, -0.461, -0.461, 0.922, 0.922)
    if (focus) {
      c.save()
      c.globalAlpha = focus
      c.beginPath()
      c.roundRect(-0.471, -0.471, 0.942, 0.942, 0.04)
      c.strokeStyle = '#361a0a'
      c.lineWidth = 0.048
      c.stroke()
      c.strokeStyle = '#ffcf53'
      c.lineWidth = 0.026
      c.stroke()
      c.restore()
    }
    if (seated) {
      c.globalAlpha = seated
      c.beginPath()
      c.roundRect(-0.46, -0.46, 0.92, 0.92, 0.041)
      c.strokeStyle = '#021713ed'
      c.lineWidth = 0.036
      c.stroke()
      c.strokeStyle = '#82facfe8'
      c.lineWidth = 0.012
      c.stroke()
    }
    c.restore()
  }
}

// Once the camera is square, use a single photograph throughout the
// enlargement. Only the recessed joints and celadon inlays dissolve.
function revealPhoto(c, left, top, edge, reveal) {
  c.drawImage(art.katong, left, top, edge, edge)
  if (reveal === 1) return
  c.save()
  c.translate(left, top)
  c.scale(edge / 3, edge / 3)
  c.globalAlpha = 1 - reveal
  const joints = new Path2D()
  const inlays = new Path2D()
  joints.rect(0, 0, 3, 3)
  for (let i = 0; i < 9; i++) {
    const x = i % 3
    const y = Math.floor(i / 3)
    joints.roundRect(x + 0.051, y + 0.051, 0.898, 0.898, 0.03)
    inlays.roundRect(x + 0.04, y + 0.04, 0.92, 0.92, 0.041)
  }
  c.fillStyle = '#021713ed'
  c.fill(joints, 'evenodd')
  c.lineWidth = 0.012
  c.strokeStyle = '#82facfe8'
  c.stroke(inlays)
  c.restore()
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
  let street
  const poses = tiles.map((id, slot) => ({
    id, x: slot % 3 - 1, y: Math.floor(slot / 3) - 1,
    lift: 0, focus: 0, arc: 0, shine: -1, start: -1,
  }))
  let active = -1
  let moves = 0
  let solvedAt = Infinity
  const frame = (view) => {
    const { c, w, h, x, y, t, dt, pressed, hint } = view
    const reveal = clamp((t - solvedAt - 0.48) * 2)
    const settle = reveal * reveal * (3 - 2 * reveal)
    const wide = clamp((w / h - 1.5) / 0.55)
    const size = 0.71 + 0.05 * wide
    const edge = Math.min(w * 0.91, h * mix(size, 0.83, settle))
    const rise = Math.max(0, Math.min(w * 0.91, h * 0.83) - h * 0.71) * 0.16 * settle
    const cell = edge / 3
    const left = (w - edge) / 2
    const top = (h - edge) / 2
    if (reveal > 0 && w > h) street ??= sideStreet()
    courtyard(view, backdrop, street, settle, edge, rise)
    c.save()
    if (reveal > 0) {
      c.fillStyle = 'rgba(5, 17, 24, ' + settle * (w > h ? 0.19 : 0.58) + ')'
      c.fillRect(0, 0, w, h)
      c.translate(0, -rise)
    }
    tray(view, edge)
    const draw = world && !renderer.getContext().isContextLost() ? world : paintTiles
    let tappedSelection = false
    if (pressed && active !== -1 && draw === paintTiles) {
      // The lifted tile can cover a neighbouring cell. Test the painted
      // outline first, in the same CSS coordinates as the pointer.
      c.save()
      c.resetTransform()
      tileOutline(view, poses[active], cell)
      tappedSelection = c.isPointInPath(x, y)
      c.restore()
    }
    if (tappedSelection) active = -1
    else if (solvedAt === Infinity && pressed && x >= left && x < left + edge && y >= top && y < top + edge) {
      const pick = Math.floor((x - left) / cell) + 3 * Math.floor((y - top) / cell)
      if (active === -1) active = pick
      else {
        if (active !== pick) {
          // Bend the paths perpendicular to the line of travel, including
          // diagonal swaps. Keep more of the curve inside the outer rows.
          const dx = pick % 3 - active % 3
          const dy = Math.floor(pick / 3) - Math.floor(active / 3)
          const distance = Math.hypot(dx, dy)
          const turn = dx ? Math.sign(dx) : Math.sign(dy) * (pick % 3 === 2 ? -1 : 1)
          // Start from the visible poses even on rapid, overlapping taps.
          for (const slot of [active, pick]) {
            const pose = poses[slot]
            pose.fromX = pose.x
            pose.fromY = pose.y
            pose.start = t
            pose.over = slot === active
            const side = pose.over ? turn : -turn
            const bendX = side * dy / distance
            const bendY = -side * dx / distance
            pose.bendX = bendX * (!dx && bendX * pose.x > 0 && w < h ? 0 : 0.42)
            const outward = !dy && bendY * pose.y > 0
            const clearance = pose.over && outward ? clamp((edge / h - 0.55) / 0.16) : 0
            pose.bendY = bendY * (outward ? 0.23 - 0.16 * clearance : 0.4)
          }
          ;[poses[active], poses[pick]] = [poses[pick], poses[active]]
          moves++
          if (poses.every((p, i) => p.id === i)) solvedAt = t
        }
        active = -1
      }
    }
    // Square the camera and register the artwork during the last swap,
    // before any part of the full photograph becomes visible.
    const align = clamp((t - solvedAt) / 0.46)
    const alignment = align * align * (3 - 2 * align)
    poses.forEach((pose, i) => {
      const elapsed = t - pose.start
      const progress = clamp(elapsed / 0.46)
      const ease = progress * progress * (3 - 2 * progress)
      const arc = Math.sin(Math.PI * progress)
      const selected = i === active ? 1 : 0
      pose.focus = alignment === 1 ? 0 : mix(pose.focus, selected, 1 - Math.exp(-dt * 18))
      pose.arc = pose.over ? arc : -arc
      pose.x = mix(pose.fromX ?? pose.x, i % 3 - 1, ease) + arc * (pose.bendX ?? 0)
      const row = Math.floor(i / 3) - 1
      const topRow = row === -1
      pose.y = mix(pose.fromY ?? pose.y, row, ease) + arc * (pose.bendY ?? 0) - pose.focus * (topRow ? 0 : 0.012)
      pose.lift = arc * (pose.over ? 0.92 : 0.36) + pose.focus * (topRow ? 0.2 : 0.39)
      pose.seated = pose.id === i ? clamp((progress - 0.85) / 0.15) * (1 - pose.focus) : 0
      pose.shine = elapsed < 0.95 ? elapsed * 3.1 - 0.9 : (t % 5) * 2.2 - i % 3 - Math.floor(i / 3) * 0.3 - 0.3
    })
    if (reveal > 0) revealPhoto(c, left, top, edge, reveal)
    else draw(view, poses, edge, alignment)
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

// Fine slubs and crossed gilt threads break up the long highlights. The
// repeat is fixed in the cloth as its attachment point moves.
function silkWeave() {
  const swatch = document.createElement('canvas')
  swatch.width = swatch.height = 48
  const c = swatch.getContext('2d')
  c.globalAlpha = 0.5
  for (let i = 0; i < 48; i += 2) {
    c.fillStyle = '#6817172b'
    c.fillRect(i, 0, 0.8, 48)
    c.fillStyle = '#ffe5a42b'
    c.fillRect(0, i, 48, 0.8)
  }
  for (let i = 0; i < 460; i++) {
    c.fillStyle = i % 2 ? '#5d15184f' : '#ffe4a667'
    c.fillRect(24 + 24 * Math.sin(i * 17), 24 + 24 * Math.cos(i * 113), 1, 1.5)
  }
  return c.createPattern(swatch, 'repeat')
}

// A continuous band of light follows the curved silk. Shade along its
// descent so the sheen can roll from one hem to the other on each fold.
function silkBand(c, points, tint, offset, width, opacity) {
  // A quick dive can lift the tip back above the last fold. Cover the
  // entire drop so that fold still falls inside the gradient.
  const top = points[0].y
  const bottom = points.reduce((lowest, point) => Math.max(lowest, point.y), top)
  const shade = c.createLinearGradient(0, top, 0, bottom)
  const path = new Path2D()
  for (const side of [-1, 1]) {
    let last
    for (let i = 0; i < points.length; i++) {
      const p = points[side < 0 ? i : points.length - 1 - i]
      const across = offset * p.roll + side * width
      const x = p.x + across * p.dx
      const y = p.y + across * p.dy
      if (side < 0 && i % 2 === 0) {
        const fraction = (p.y - top) / (bottom - top)
        const alpha = Math.round(255 * opacity(p)).toString(16).padStart(2, '0')
        shade.addColorStop(fraction, tint + alpha)
      }
      if (last) path.quadraticCurveTo(last.x, last.y, (last.x + x) / 2, (last.y + y) / 2)
      else path.lineTo(x, y)
      last = { x, y }
    }
    path.lineTo(last.x, last.y)
  }
  c.fillStyle = shade
  c.fill(path)
  return path
}

function streamer({ c, w, h, t }, path, span, angle, index, weave) {
  const colors = silks[index]
  const side = index - 2
  const root = path[0]
  const lag = [42, 57, 64, 50, 39][index]
  const length = 0.84 + (lag - 44) * 0.014
  // Each silk leaves its own tail feather. Use delayed positions as control
  // points, not waypoints: a hard reversal pulls a broad fold into the silk.
  const drift = fraction => {
    const past = path[Math.round(lag * fraction)]
    return 1.5 * Math.tanh((past.x - root.x) * w / (1.5 * span))
  }
  const shoulder = drift(0.36)
  const bend = drift(0.71)
  const tip = drift(1)
  const pull = Math.min(1, Math.hypot(shoulder, bend, tip) * 0.6)
  // In a low pass let the breeze pick up the hems together, retaining
  // their stagger as they stream sideways. Keep some hang even in a dive.
  const landscape = clamp((w / h - 1) * 2)
  const crosswind = landscape * (0.09 + 0.13 * clamp((lag - 39) / 25))
  const stretch = (length + 0.28 * Math.tanh((path[lag].y - root.y) * h / span)) * (1 - crosswind)
  const hang = mix(1, clamp((0.965 - root.y) * h / (span * 0.89), 0.64, 1), landscape)
  const wind = 0.34 * Math.sin(t * 0.89) - 0.23
  const attach = side * 0.028
  const points = []
  const segments = 64
  for (let i = 0; i <= segments; i++) {
    const s = i / segments
    const a = 1 - s
    const sweep = -Math.sin(angle) * s * a ** 3 +
      s * s * (6 * a * a * shoulder + 4 * s * a * bend + s * s * tip)
    const wave = t * (3.5 + 0.14 * side) - s * (9.5 + side * 0.55) + side * 1.28
    // Stagger the travelling folds even when a fast turn pulls all five
    // ribbons sideways. Lift alternate hems across the wind.
    const gust = Math.sin(5.4 * s - t * 2.8 + index * 2.4)
    const flutter = 0.079 * Math.sin(wave) + 0.016 * Math.sin(wave * 1.38)
    const spread = side * 0.12 + s * (flutter + wind - crosswind * 0.52 - (1 - hang) * 0.4) + 0.083 * gust * pull
    const billow = 0.02 * Math.cos(wave) + 0.078 * gust * pull
    points.push({
      x: root.x * w + span * (attach * Math.cos(angle) + sweep + s * spread),
      y: root.y * h + span * (attach * Math.sin(angle) + s * (stretch + billow) * hang),
    })
  }

  // Round the edge-on folds and taper the free ends.
  for (let i = 0; i <= segments; i++) {
    const before = points[Math.max(0, i - 1)]
    const after = points[Math.min(segments, i + 1)]
    const rot = Math.atan2(after.y - before.y, after.x - before.x)
    const s = i / segments
    const twist = s * (12.4 + side * 0.5 + 5 * pull) - t * 4.2 + side * 0.93 + 0.38 * Math.sin(rot)
    const face = Math.sin(twist)
    const taper = (1 - (0.5 + 0.16 * pull) * s) * (1 - s ** 7)
    const width = (index % 2 ? 0.013 : 0.021) * span * Math.hypot(0.17, face) * taper
    points[i].dx = Math.sin(rot) * width
    points[i].dy = -Math.cos(rot) * width
    points[i].roll = Math.cos(twist)
    points[i].light = 0.5 + 0.5 * Math.sin(twist + rot - 0.68)
  }
  const outline = silkBand(c, points, colors[0], 0, 1, p => 0.9 - 0.38 * p.light)
  silkBand(c, points, colors[1], 0.1, 0.89, p => 0.4 + 0.58 * p.light)
  silkBand(c, points, colors[2], 0.4, 0.56, p => 0.12 + 0.37 * p.light ** 2)
  silkBand(c, points, '#fff1b2', 0.68, 0.14, p => 0.05 + 0.53 * p.light ** 5)
  const direction = Math.atan2(points[0].x - points.at(-1).x, points.at(-1).y - points[0].y)
  weave.setTransform(new DOMMatrix().translate(points[0].x, points[0].y)
    .rotate(direction * 180 / Math.PI).scale(span / 390))
  c.fillStyle = weave
  c.fill(outline)
}

// Open the alpha mask once to shed fine loose threads around the feathers.
// Reapply the original colours so thin gold ribs inside the wings survive.
function cleanSilk() {
  const image = art.phoenix
  const core = document.createElement('canvas')
  core.width = image.width
  core.height = image.height
  const silk = core.cloneNode()
  const mask = core.getContext('2d')
  const c = silk.getContext('2d')
  mask.drawImage(image, 0, 0)
  mask.globalCompositeOperation = 'destination-in'
  const offsets = [[2, 0], [-2, 0], [0, 2], [0, -2]]
  for (const [x, y] of offsets) mask.drawImage(image, x, y)
  for (const [x, y] of offsets) c.drawImage(core, x, y)
  c.globalCompositeOperation = 'source-in'
  c.drawImage(image, 0, 0)
  // Prefilter the high-contrast edges once, before sampling oblique strips.
  const fabric = document.createElement('canvas')
  fabric.width = image.width / 2
  fabric.height = image.height / 2
  const cloth = fabric.getContext('2d')
  cloth.imageSmoothingQuality = 'high'
  cloth.filter = 'blur(0.55px)'
  cloth.drawImage(silk, 0, 0, fabric.width, fabric.height)
  return fabric
}

// Bank into the sun: transmit honey light through the raised silk and
// shade the opposite wing. Composite inside the filtered alpha mask.
function lightWings(fabric, surface, bank, t) {
  const { width, height } = fabric
  const c = surface.getContext('2d')
  c.globalCompositeOperation = 'copy'
  c.drawImage(fabric, 0, 0)
  c.globalCompositeOperation = 'source-atop'
  const turn = bank + Math.sin(t * 4.6) * 0.1
  const glow = c.createLinearGradient(0, height * 0.23, width, height * 0.47)
  glow.addColorStop(0, 'rgba(255,206,113,' + (0.11 + Math.max(0, turn) * 0.35) + ')')
  glow.addColorStop(0.42, '#ffb24100')
  glow.addColorStop(0.56, '#ffb24100')
  glow.addColorStop(1, 'rgba(255,206,113,' + (0.1 + Math.max(0, -turn) * 0.35) + ')')
  c.fillStyle = glow
  c.fillRect(0, 0, width, height)
  // Keep the paper-thin tips translucent. The folded fan of feathers
  // behind the breast picks up the cool violet of the clouds.
  const side = Math.sign(turn)
  const shade = c.createLinearGradient(width * 0.5, height * 0.5,
    width * (0.5 + side * 0.5), height * 0.26)
  shade.addColorStop(0, '#43153200')
  shade.addColorStop(0.26, '#50112b65')
  shade.addColorStop(0.46, '#34123786')
  shade.addColorStop(0.82, '#63183069')
  shade.addColorStop(1, '#86251630')
  c.globalAlpha = clamp(Math.abs(turn) * 1.75)
  c.fillStyle = shade
  c.fillRect(0, 0, width, height)
  c.globalAlpha = 1

  // The breast bows out from the spars. Roll a narrow reflection over
  // the gilt keel while the lee shoulder falls into burgundy shadow.
  c.save()
  c.scale(width, height)
  c.translate(0.5, 0.52)
  c.rotate(0.13 * turn)
  bloom(c, 0.087 * turn, 0.025, 0.122, 0.237, '#480c235f')
  bloom(c, -0.078 * turn, -0.022, 0.084, 0.212, '#ff962a66')
  bloom(c, -0.068 * turn, -0.031, 0.021, 0.157, '#ffdf887a')
  c.restore()
}

function wingProfile(t, span, bank, angle) {
  const image = art.phoenix
  const height = span * image.height / image.width
  // Warp narrow strips using matched tangents so the spar flexes continuously.
  const strips = 46
  const scaleX = 1 - 0.22 * Math.abs(bank)
  const scaleY = 1 + 0.034 * Math.sin(4.6 * t)
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  let left = 0, right = 0, top = 0, bottom = 0
  const offsets = []
  for (let i = 0; i <= strips; i++) {
    const f = i * 2 / strips - 1
    const dist = Math.abs(f)
    const wing = clamp((dist - 0.16) / 0.84)
    // Bend at the shoulder and hold the last primaries together. A
    // changing shear across their tips turns the feather fan into needles.
    const flex = wing * wing * (3 - 2 * wing)
    const wave = Math.sin(t * 4.6 - flex * 1.65)
    const y = span * flex * (0.076 * wave + 0.022 * Math.sin(t * 8 + f * 4) - Math.sign(f) * bank * 0.09)
    // Project the flexed edges before clamping the flight centre. The
    // outer feathers finish well above the central tail in the artwork.
    const far = Math.max(0, bank * Math.sign(f))
    const x = f * span * 0.5 * (scaleX - bank * f * 0.10 - 0.18 * far * far)
    offsets.push({ x, y: y * scaleY })
    const feather = dist > 0.32 ? 0.29 : 0.575
    for (const edge of [-0.425, feather]) {
      const dy = (y + edge * height) * scaleY
      const px = x * cos - dy * sin
      const py = x * sin + dy * cos
      left = Math.max(left, -px)
      right = Math.max(right, px)
      top = Math.max(top, -py)
      bottom = Math.max(bottom, py)
    }
  }
  return { offsets, height: height * scaleY, left, right, top, bottom }
}

function phoenix(c, image, { offsets, height }) {
  const strips = offsets.length - 1
  c.imageSmoothingQuality = 'medium'
  for (let i = 0; i < strips; i++) {
    const { x, y } = offsets[i]
    const width = offsets[i + 1].x - x
    c.save()
    c.transform(1, (offsets[i + 1].y - y) / width, 0, 1, x, y)
    const source = image.width / strips
    c.drawImage(image, i * source, 0, source + source / width, image.height,
      0, -0.425 * height, width + 1, height)
    c.restore()
  }
}

// Supersample the dark cord and its sunlit thread together. Align the
// buffer with the chord so even a long diagonal only needs a thin strip.
function tether(c, strip, anchor, h, knotX, knotY, wind, sag, thread) {
  const dx = anchor - knotX
  const dy = h - knotY
  const length = Math.hypot(dx, dy)
  const bowX = dy * wind
  const bowY = Math.abs(dx) * sag
  const across = (bowX * dy - bowY * dx) / length
  const along = (bowX * dx + bowY * dy) / length
  const scale = Math.min(4, 2 * c.getTransform().a)
  const width = Math.ceil((Math.abs(across) / 2 + 10) * scale)
  const height = Math.ceil((length + 10) * scale)
  if (strip.width < width) strip.width = width + 64
  if (strip.height < height) strip.height = height + 256
  const line = strip.getContext('2d')
  const left = Math.min(0, across / 2) - 5
  line.setTransform(scale, 0, 0, scale, -left * scale, 5 * scale)
  line.clearRect(left, -5, width / scale, height / scale)
  line.beginPath()
  line.moveTo(0, 0)
  line.quadraticCurveTo(across, length / 2 + along, 0, length)
  // The twisted cord catches the sunset more strongly near the viewer.
  // Keep a dark selvedge visible when it crosses the bright silk.
  line.lineWidth = thread + 1
  line.strokeStyle = '#331d1b72'
  line.stroke()
  line.lineWidth = thread
  line.strokeStyle = '#352121eb'
  line.stroke()
  line.lineWidth = thread * 0.51
  const fibre = line.createLinearGradient(0, 0, 0, length)
  fibre.addColorStop(0, '#ffc886')
  fibre.addColorStop(0.55, '#fff3cb')
  fibre.addColorStop(1, '#ffde94')
  line.strokeStyle = fibre
  line.stroke()
  c.save()
  c.translate(knotX, knotY)
  c.rotate(-Math.atan2(dx, dy))
  c.imageSmoothingQuality = 'medium'
  c.drawImage(strip, 0, 0, width, height, left, -5, width / scale, height / scale)
  c.restore()
}

function bridle({ c, w, h, t }, X, Y, span, angle, profile, tension, strip) {
  // Lash to the flexed spars. The knot hangs toward the ground while the
  // two attachment points bank with the silk.
  const knotX = X + span * (0.035 - 0.064 * Math.sin(angle))
  const knotY = Y + span * 0.234
  const thread = clamp(span * 0.0062, 1.8, 3.4)
  c.save()
  c.beginPath()
  const anchor = w * 0.58
  const slack = 1 - tension
  const wind = 0.065 + 0.027 * Math.sin(t * 2.1) + 0.105 * slack
  const sag = 0.068 + slack * 0.085
  tether(c, strip, anchor, h, knotX, knotY, wind, sag, thread)
  for (const side of [-1, 1]) {
    const spar = profile.offsets[(profile.offsets.length - 1) / 2 + side * 7]
    const x = X + spar.x * Math.cos(angle) - spar.y * Math.sin(angle)
    const y = Y + spar.x * Math.sin(angle) + spar.y * Math.cos(angle)
    c.moveTo(knotX, knotY)
    c.lineTo(x, y)
    c.moveTo(x + thread, y)
    c.arc(x, y, thread, 0, tau)
  }
  c.lineWidth = thread
  c.strokeStyle = '#3b2825b8'
  c.stroke()
  c.lineWidth *= 0.5
  c.strokeStyle = '#fff0c4e6'
  c.stroke()
  oval(c, knotX, knotY, thread * 1.4, thread * 1.7, '#702e17')
  oval(c, knotX, knotY - thread * 0.35, thread, thread * 0.7, '#ffca79')
  c.restore()
}

// Register the axle and cables to the painted capsules on the 2160px plate.
function flyer({ c, w }, [left, top, width, height]) {
  const x = left + width * 1696 / 2160
  const y = top + height * 808 / 1206
  const scale = width / 2160
  if (x - 70 * scale > w || x + 70 * scale < 0) return
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  const steel = c.createLinearGradient(0, -56, 0, 54)
  steel.addColorStop(0, '#352c31aa')
  steel.addColorStop(0.48, '#453a3fb8')
  steel.addColorStop(0.52, '#b7c3d4bc')
  steel.addColorStop(1, '#c8daeca8')
  c.beginPath()
  for (let i = 0; i < 28; i++) {
    const angle = tau * i / 28
    c.moveTo(0, 0)
    c.lineTo(66.5 * Math.cos(angle), 65 * Math.sin(angle))
  }
  c.lineWidth = 0.98
  c.strokeStyle = steel
  c.stroke()
  c.beginPath()
  c.moveTo(-26, 61)
  c.lineTo(0, 0)
  c.lineTo(23, 61)
  c.strokeStyle = '#1e283bbf'
  c.lineWidth = 5
  c.stroke()
  c.translate(-1, 0)
  c.strokeStyle = '#c5cfdecc'
  c.lineWidth = 2.1
  c.stroke()
  oval(c, 1, 0, 6, 5, '#253043')
  oval(c, 0, -0.5, 3.8, 3.8, '#acb1ba')
  oval(c, 0, 0, 2, 2, '#414558')
  bloom(c, -3, -3, 8, 7, '#ffbc5d99')
  oval(c, -3, -3, 1.7, 1.3, '#fff2c4')
  c.restore()
}

function barrage(view, zoom, cameraX, cameraY) {
  const { c, w, h, t } = view
  const photo = art.barrage
  const crop = fit(view, photo, zoom, 0.5 + (cameraX - 0.5) * 0.27)
  crop[1] *= clamp(0.55 + cameraY, 0.15, 1.9)
  if (w < h) {
    // Keep the picnic blanket and sunset left of the hotel. Extend only
    // the high clouds so the people and skyline retain their proportions.
    const scale = clamp(w / h * 1.62, 0.78, 1) * (1 + 0.14 * (zoom - 1))
    crop[3] = h * scale
    crop[2] = crop[3] * photo.width / photo.height
    crop[0] = w * 0.22 - crop[2] * (391 + 50 * (cameraX - 0.5)) / 1200
    crop[1] = h - crop[3]
  }
  const [left, top, width, height] = crop
  if (top > 0) {
    const sky = 0.24
    const seam = top + height * sky
    c.drawImage(photo, 0, 0, photo.width, photo.height * sky, left, 0, width, seam + 1)
    c.drawImage(photo, 0, photo.height * sky, photo.width, photo.height * (1 - sky),
      left, seam, width, height * (1 - sky))
  } else c.drawImage(photo, ...crop)
  flyer(view, crop)

  // Broken sunlight in the two gaps either side of the picnic party.
  c.save()
  c.translate(left, top)
  c.scale(width / 1200, height / 670)
  c.globalCompositeOperation = 'lighter'
  for (let i = 1; i <= 40; i++) {
    const flash = Math.max(0, Math.cos(i * 41 + t * (2 + i % 3))) ** 4
    if (flash < 0.04) continue
    const x = (i % 2 ? 313 : 521) + 32 * Math.sin(i * 71.3) + 3 * Math.sin(t * 1.4 + i)
    const y = 522 + 5 * Math.cos(i * 153.7)
    c.globalAlpha = flash * 0.64
    bloom(c, x, y, 7, 1.8, '#ffad53bb')
    oval(c, x, y, 2.5, 0.48, '#ffe3ab')
  }
  c.restore()
  return crop
}

export function kite() {
  const history = []
  const fabric = cleanSilk()
  const silk = fabric.cloneNode()
  const strip = document.createElement('canvas')
  const weave = silkWeave()
  let u = 0.52
  let v = 0.35
  let bank = 0
  let cameraX = u
  let cameraY = v
  let pullback = 0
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
    // Dampen the camera independently of the spar so quick reversals
    // keep the long silk tips in frame without an abrupt change in zoom.
    pullback = mix(pullback, Math.abs(bank) / 0.68, 1 - Math.exp(-dt * 9))
    const wideTurn = pullback * clamp((w / h - 1.3) / 0.7)
    const zoom = Math.max(1, 1.08 + 0.05 * Math.sin(t * 0.62) + 0.09 * cameraY - 0.06 * wideTurn)
    const crop = barrage(view, zoom, cameraX, cameraY)
    const span = Math.min(0.625 * w, 0.52 * h) *
      (1 + 0.12 * Math.sin(t * 1.43) + 0.18 * (cameraY - 0.33) - 0.115 * wideTurn)
    const angle = bank + 0.095 * Math.sin(t * 3)
    const profile = wingProfile(t, span, bank, angle)
    const margin = Math.min(w, h) * 0.026
    const X = clamp(u * w, profile.left + margin, w - profile.right - margin)
    const lift = (portrait ? 0.078 : 0.042 * wideTurn) * Math.sin(Math.PI * clamp(v)) ** 4
    const Y = clamp((v - lift) * h, profile.top + margin + span * 0.077, h - profile.bottom - margin)
    const rootX = X - span * 0.255 * Math.sin(angle)
    const rootY = Y + span * 0.255 * Math.cos(angle)
    if (history[0]?.t === t) history.shift()
    history.unshift({ t, x: rootX / w, y: rootY / h })
    const path = tailPath(history, t)
    for (let i = 0; i < silks.length; i++) streamer(view, path, span, angle, i, weave)
    lightWings(fabric, silk, bank, t)
    c.save()
    c.translate(X, Y)
    c.rotate(angle)
    phoenix(c, silk, profile)
    c.restore()
    const tension = clamp(Math.abs(path[0].x - path[40].x) * w / span + Math.abs(bank) * 0.62)
    bridle(view, X, Y, span, angle, profile, tension, strip)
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
