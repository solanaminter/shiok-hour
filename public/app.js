import { scenes } from './scenes.js'
import { load } from './canvas.js'
import { ride } from './ride.js'
import { gallery } from './gallery.js'

const $ = (selector) => document.querySelector(selector)
const canvas = $('canvas')
const context = canvas.getContext('2d')
const strip = $('#strip')
const covers = gallery($('#poster'))
if (covers?.software) $('main').classList.add('software')
const music = new Audio()
music.loop = true
music.volume = 0.55
const icons = {
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  prev: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  shuffle: 'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2q3 0 5-4m4-4q2-4 4-4h3m-3-3 3 3-3 3',
  play: 'M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  reset: 'M3 10a9 9 0 1 1 1 7M3 4v6h6',
  back: 'M21 12H3m7 7-7-7 7-7',
  expand: 'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4',
}
for (const el of document.querySelectorAll('[data-icon]')) {
  const name = el.dataset.icon
  el.innerHTML =
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="' +
    (name === 'play' ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="' +
    icons[name] +
    '"/></svg>'
}

let illustrated = false
let index = 0,
  frame,
  ticket = 0,
  previous = performance.now(),
  timer
const input = {
  c: context,
  keys: new Set(),
  pressed: false,
  held: false,
  tone(start, end, duration) {
    if (!enabled || !effects) return
    const now = effects.currentTime
    const note = effects.createOscillator()
    const volume = effects.createGain()
    note.frequency.setValueAtTime(start, now)
    note.frequency.exponentialRampToValueAtTime(end, now + duration)
    volume.gain.setValueAtTime(0.045, now)
    volume.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    note.connect(volume).connect(effects.destination)
    note.start(now)
    note.stop(now + duration)
  },
  t: 0,
  hint(text) {
    if ($('#hint').textContent !== text) $('#hint').textContent = text
  },
}
function resize() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  const pixelLimit = illustrated ? Math.sqrt(600000 / (w * h)) : 2
  const scale = Math.min(pixelLimit, devicePixelRatio, 2160 / Math.max(w, h))
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  context.setTransform(scale, 0, 0, scale, 0, 0)
  Object.assign(input, { w, h, x: w / 2, y: h / 2 })
}
resize()
window.addEventListener('resize', resize)

function toast(message) {
  $('#toast').textContent = message
  $('#toast').hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => ($('#toast').hidden = true), 2000)
}
let enabled = false
let effects
function audio() {
  const file = (scenes[index].music || 'breeze') + '.mp3'
  if (enabled) {
    if (music.getAttribute('src') !== file) music.src = file
    music.play().catch((error) => {
      if (error.name === 'AbortError') return
      enabled = false
      audio()
      toast('Music unavailable')
    })
  } else music.pause()
  $('#audioText').textContent = enabled ? 'Sound on' : 'Sound off'
  $('#sound').setAttribute('aria-pressed', String(enabled))
}
$('#sound').onclick = () => {
  enabled = !enabled
  if (enabled && window.AudioContext) {
    effects ??= new AudioContext()
    effects.resume()
  }
  audio()
}
$('#expand').hidden = !document.fullscreenEnabled
$('#expand').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
}

function release() {
  input.held = false
  input.keys.clear()
}
function show(number) {
  ticket++
  frame?.close?.()
  frame = null
  release()
  $('main').classList.remove('active')
  index = (number + scenes.length) % scenes.length
  const scene = scenes[index]
  $('main').dataset.scene = scene.art[0]
  document.title = scene.title.replace('|', ' ') + ' • Shiok Hour'
  $('#poster').style.backgroundImage = 'url(art/' + scene.art[0] + '.webp)'
  $('#poster').style.backgroundPosition = (scene.focus || 50) + '% center'
  covers?.show?.(scene)
  illustrated = Boolean(covers?.software && scene.art[0] === 'ride')
  $('#orbit').hidden = !illustrated
  $('#location').textContent = scene.place
  $('h1').innerHTML = scene.title.replace('|', '<br>')
  $('#tag').textContent = scene.tag
  $('#verb').textContent = scene.verb
  for (const [i, button] of [...strip.children].entries())
    button.setAttribute('aria-current', String(i === index))
  strip.children[index].scrollIntoView({ inline: 'center', block: 'nearest' })
  history.replaceState(null, '', '#' + scene.art[0])
  audio()
}
async function play() {
  const scene = scenes[index]
  const current = ++ticket
  $('#verb').textContent = 'Loading…'
  try {
    await load(scene.art)
  } catch {
    if (current === ticket) {
      toast('Couldn’t load scene. Try again.')
      $('#verb').textContent = scene.verb
    }
    return
  }
  if (current !== ticket) return
  release()
  input.pressed = false
  input.t = 0
  previous = performance.now()
  $('main').classList.add('active')
  covers?.stop?.()
  resize()
  canvas.focus({ preventScroll: true })
  frame?.close?.()
  frame = illustrated ? ride() : scene.create()
  draw(previous)
}
function draw(now) {
  input.dt = Math.max(0, Math.min(0.05, (now - previous) / 1000))
  input.t += input.dt
  previous = now
  context.save()
  frame(input)
  context.restore()
  input.pressed = false
}
function loop(now) {
  if (frame) draw(now)
  requestAnimationFrame(loop)
}

scenes.forEach((scene, i) => {
  const button = document.createElement('button')
  button.title = scene.title.replace('|', ' ')
  button.setAttribute('aria-label', button.title)
  button.style.backgroundImage = 'url(art/' + scene.art[0] + 'Thumb.webp)'
  button.onclick = () => show(i)
  strip.append(button)
})
function route() {
  show(
    Math.max(
      0,
      scenes.findIndex((s) => s.art[0] === location.hash.slice(1)),
    ),
  )
}
window.addEventListener('hashchange', route)
route()
requestAnimationFrame(loop)
$('#play').onclick = play
$('#orbit').onclick = () => {
  illustrated = false
  play()
}
$('#back').onclick = () => show(index)
$('.wordmark').onclick = () => show(0)
$('#random').onclick = () => show(index + 1 + Math.floor(Math.random() * (scenes.length - 1)))
$('.prev').onclick = () => show(index - 1)
for (const next of document.querySelectorAll('.next'))
  next.onclick = () => {
    const playing = !!frame
    show(index + 1)
    if (playing) play()
  }
$('#reset').onclick = play
$('#photo').onclick = () => {
  const anchor = document.createElement('a')
  anchor.download = 'shiok-hour-' + scenes[index].art[0] + '.png'
  anchor.href = frame?.capture?.() ?? canvas.toDataURL()
  anchor.click()
  toast('Postcard captured')
}
function point(event) {
  input.x = event.clientX
  input.y = event.clientY
}
canvas.onpointerdown = (event) => {
  canvas.setPointerCapture(event.pointerId)
  point(event)
  input.pressed = input.held = true
}
canvas.onpointermove = (event) => {
  if (input.held) point(event)
}
canvas.onpointerup = canvas.onpointercancel = release
window.addEventListener('blur', release)
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') show(index)
  if (!frame) {
    if (event.key === 'ArrowRight') show(index + 1)
    if (event.key === 'ArrowLeft') show(index - 1)
    return
  }
  input.keys.add(event.key)
  if (event.code === 'Space' && !event.repeat && document.activeElement === canvas) {
    event.preventDefault()
    input.pressed = input.held = true
  }
})
window.addEventListener('keyup', (event) => {
  input.keys.delete(event.key)
  if (event.code === 'Space') input.held = false
})
