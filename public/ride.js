import { art, birds, clamp, mix, oval, sparks, sprite } from './canvas.js'

// The illustrated mode uses one pedal cycle baked from the live 3D rig.
function pedal(c, x, y, height, tilt, phase) {
  const index = Math.floor((phase * 16) / Math.PI) % 32
  const width = height * 0.75
  c.save()
  c.translate(x, y)
  c.rotate(tilt)
  c.drawImage(
    art.rider,
    (index % 8) * 288,
    Math.floor(index / 8) * 384,
    288,
    384,
    -width * 0.62,
    -height * 0.98,
    width,
    height,
  )
  c.restore()
}

function thumbnail(image) {
  const small = document.createElement('canvas')
  small.height = 128
  small.width = Math.round((128 * image.width) / image.height)
  small.getContext('2d').drawImage(image, 0, 0, small.width, small.height)
  return small
}

// Project the path, flower clumps and trees from the same moving camera.
export function ride() {
  let distance = 0,
    lane = 0,
    speed = 6,
    lean = 0
  const plants = [art.flowers, art.cosmos, art.pink, art.ferns, art.coral]
  const distant = plants.map(thumbnail)
  const meadowTexture = thumbnail(art.meadow)
  const gravelTexture = thumbnail(art.sand)
  const curve = (z) => 4 * Math.sin(z * 0.049) + 2 * Math.sin(z * 0.105)
  const grit = Array.from({ length: 300 }, (_, i) => ({
    x: Math.sin(i * 357.46) * 2.1,
    z: i * 0.22,
    light: i % 3 === 0,
  }))
  return ({ c, w, h, t, dt, x, held, keys, hint }) => {
    const braking = keys.has('ArrowDown') || keys.has('s')
    const pedalSpeed = held || keys.has('ArrowUp') || keys.has('w') ? 12 : 6
    speed = mix(speed, braking ? 0 : pedalSpeed, 1 - Math.exp(-dt * 2))
    distance += speed * dt
    const steer =
      Number(keys.has('ArrowRight') || keys.has('d')) -
      Number(keys.has('ArrowLeft') || keys.has('a'))
    const target = steer || (held ? clamp((x / w - 0.5) * 2, -1, 1) : 0)
    lean = mix(lean, target - lane, 1 - Math.exp(-dt * 6))
    lane = mix(lane, target, 1 - Math.exp(-dt * 3))
    const camera = curve(distance) + lane * 0.8
    const heading = (curve(distance + 20) - camera) / 22
    const lens = Math.min(w * 1.18, h * 0.86)
    const horizon = h * 0.47
    const screen = (offset, z) =>
      w * 0.5 + lens * ((curve(distance + z) + offset - camera) / z - heading)
    const ground = (z) => horizon + (h * 1.95) / z

    const skyH = Math.max(h * 0.72, w * 0.64)
    const skyW = (skyH * art.bay.width) / art.bay.height
    const skyX = (w - skyW) * (0.43 + 0.35 * heading)
    c.drawImage(art.bay, skyX, horizon - skyH * 0.74, skyW, skyH)
    birds({ c, w, h, t }, 0.24)
    sparks({ c, w, h, t }, 0.64, 0.53)
    const meadow = c.createLinearGradient(0, horizon, 0, h)
    meadow.addColorStop(0, '#94b96a')
    meadow.addColorStop(0.32, '#bfd150')
    meadow.addColorStop(1, '#78a233')
    c.fillStyle = meadow
    c.fillRect(0, ground(83), w, h)
    c.save()
    c.translate(0, (distance * 33) % 128)
    c.fillStyle = c.createPattern(meadowTexture, 'repeat')
    c.globalAlpha = 0.46
    c.fillRect(0, ground(83) - ((distance * 33) % 128), w, h)
    c.restore()
    const path = c.createLinearGradient(0, horizon, 0, h)
    path.addColorStop(0, '#fff4b9')
    path.addColorStop(1, '#dfa05f')
    c.beginPath()
    for (const side of [-1, 1]) {
      for (let i = 0; i <= 90; i++) {
        const z = 3.1 + Math.pow(side < 0 ? i / 90 : 1 - i / 90, 2) * 80
        c.lineTo(screen(side * 2.18, z), ground(z))
      }
    }
    c.closePath()
    c.fillStyle = path
    c.fill()
    c.save()
    c.clip()
    c.translate(0, (distance * 42) % 128)
    c.globalAlpha = 0.4
    c.fillStyle = c.createPattern(gravelTexture, 'repeat')
    c.fillRect(0, ground(83) - ((distance * 42) % 128), w, h)
    c.restore()
    for (const stone of grit) {
      const z = 3.4 + ((((stone.z - distance) % 66) + 66) % 66)
      oval(
        c,
        screen(stone.x, z),
        ground(z),
        (lens * 0.052) / z,
        (h * 0.13) / (z * z),
        stone.light ? '#fff2b999' : '#b573423d',
      )
    }

    for (let i = Math.floor(distance + 78); i > distance + 2; i--) {
      const z = i - distance
      const y = ground(z)
      const scale = lens / z
      for (const side of [-1, 1]) {
        if ((i + (side < 0 ? 11 : 0)) % 23 === 0) {
          const treeX = screen(side * 5.7, z)
          oval(c, treeX, y, scale * 6, (h * 7) / z / z, '#365b5231', -0.04)
          sprite(c, i % 2 ? art.tree : art.palm, treeX, y, scale * (7.6 + Math.sin(i)), side * 0.09)
        }
        for (let row = z > 18 ? 0 : 1; row >= 0; row--) {
          if ((i + row * 3) % 7 === 0) continue
          const x = screen(side * (2.6 + row * 1.32 + 0.2 * Math.sin(i * 23)), z)
          const size = scale * (1.22 + row * 0.34 + 0.28 * Math.sin(i * 26 + side))
          const species = Math.floor(i / 4 + row * 2 + side + 3) % plants.length
          const image = size < 150 ? distant[species] : plants[species]
          if (x > -size && x < w + size) {
            c.drawImage(image, x - size * 0.55, y - size * 0.88, size * 1.1, size)
          }
        }
      }
    }

    const cyclistX = screen(lane * 1.35, 5.2)
    const cyclistY = h * 0.86
    oval(c, cyclistX + h * 0.022, cyclistY, h * 0.019, h * 0.006, '#542e2766')
    oval(c, cyclistX + h * 0.071, cyclistY + h * 0.05, h * 0.084, h * 0.022, '#34242952', 0.72)
    pedal(
      c,
      cyclistX,
      cyclistY,
      h * (0.39 + 0.002 * Math.sin(distance * 3)),
      lean * 0.14 + 0.022 * Math.sin(distance * 2),
      distance * 1.02,
    )
    for (let i = 0; i < 21; i++) {
      const u = (i * 0.347 + distance * 0.018) % 1
      oval(
        c,
        w * (0.5 + 0.59 * Math.sin(i * 24 + u * 2)),
        h * (0.1 + 0.88 * u),
        h * 0.006,
        h * 0.0024,
        '#ffdb62de',
        i + t * 3,
      )
    }
    hint(Math.floor(distance) + ' m  ·  Hold to pedal, drag to steer')
  }
}
