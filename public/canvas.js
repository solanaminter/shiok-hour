export const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value))
export const mix = (start, end, amount) => start + (end - start) * amount
export const tau = Math.PI * 2

// Cache decoded images across scene changes.
const pending = new Map()
export const art = {}
export function load(names) {
  return Promise.all(
    names.map((name) => {
      if (!pending.has(name)) {
        if (name.endsWith('.bin')) {
          const data = fetch(name)
            .then((response) => {
              if (!response.ok) throw new Error(name)
              return response.arrayBuffer()
            })
            .then((buffer) => {
              art[name] = buffer
            })
            .catch((error) => {
              pending.delete(name)
              throw error
            })
          pending.set(name, data)
          return data
        }
        const image = new Image()
        image.src = 'art/' + name + '.webp'
        pending.set(
          name,
          image
            .decode()
            .then(() => {
              art[name] = image
            })
            .catch((error) => {
              pending.delete(name)
              throw error
            }),
        )
      }
      return pending.get(name)
    }),
  )
}

export function fit({ w, h }, image, zoom = 1, center = 0.5) {
  const scale = Math.max(w / image.width, h / image.height) * zoom
  const width = image.width * scale
  const height = image.height * scale
  return [(w - width) * center, (h - height) / 2, width, height]
}

export function cover(view, image, zoom, center) {
  view.c.drawImage(image, ...fit(view, image, zoom, center))
}

export function sprite(c, image, x, y, height, rotation = 0) {
  const width = (height * image.width) / image.height
  c.save()
  c.translate(x, y)
  c.rotate(rotation)
  c.drawImage(image, -width / 2, -height, width, height)
  c.restore()
}

export function oval(c, x, y, rx, ry, color, rotation = 0) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, rx, ry, rotation, 0, tau)
  c.fill()
}

export function sparks({ c, w, h, t }, bottom, top, count = 55) {
  for (let i = 1; i <= count; i++) {
    const pulse = Math.max(0, Math.sin(i * 453 + t * (1 + (i % 4)))) ** 5
    const x = (0.5 + 0.49 * Math.sin(i * 713.2 + t * 0.026)) * w
    const y = mix(top, bottom, 0.5 + 0.5 * Math.sin(i * 3.71)) * h
    oval(c, x, y, ((2 + 7 * pulse) * h) / 800, (pulse * h) / 600, '#fffde5ce')
  }
}

export function birds({ c, w, h, t }, level = 0.25) {
  c.lineWidth = Math.max(1, h / 680)
  c.lineCap = 'round'
  c.strokeStyle = '#243c47bd'
  for (let i = 0; i < 8; i++) {
    const x = w * (((t * 0.025 + i * 0.038) % 1.45) - 0.35)
    const y = h * (level + 0.035 * Math.sin(i * 231) + 0.017 * Math.sin(t + i))
    const size = h * (0.004 + i * 0.0009)
    const flap = size * Math.sin(t * 4 + i)
    c.beginPath()
    c.moveTo(x - size, y - flap)
    c.quadraticCurveTo(x - size * 0.45, y - size * 0.6, x, y)
    c.quadraticCurveTo(x + size * 0.45, y - size * 0.6, x + size, y - flap)
    c.stroke()
  }
}
