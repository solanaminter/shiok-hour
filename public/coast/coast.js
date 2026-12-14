import * as T from './vendor/three.module.min.js'
import { at } from './course.js'
import { terrain, trail } from './terrain.js'
import { atmosphere } from './sky.js'
import { lens } from './lens.js'
import { breeze, petals } from './breeze.js'
import { shoal } from './rays.js'
import { structures } from './structures.js'
import { buildCyclist } from './cyclist.js'
import { art } from '../canvas.js'
import { ride } from '../ride.js'

const { damp, clamp, smoothstep } = T.MathUtils
const up = new T.Vector3(0, 1, 0)

export function createWorld() {
  const renderer = new T.WebGLRenderer({ powerPreference: 'high-performance' })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(55, 1, 0.075, 850)
  const time = { value: 0 }
  const route = trail()
  const rotate = structures(scene, route)
  scene.traverse((object) => object.layers.enable(2))
  const water = atmosphere(scene, art, time)
  const glide = shoal(scene, art['coast/ray.bin'], time)
  const canopyDepth = new T.DepthTexture(1536, 1536)
  canopyDepth.minFilter = canopyDepth.magFilter = T.LinearFilter
  canopyDepth.compareFunction = T.LessEqualCompare
  const shadow = {
    target: new T.WebGLRenderTarget(1024, 1024, { samples: 4 }),
    matrix: new T.Matrix4(),
    surroundings: new T.WebGLRenderTarget(1536, 1536, {
      depthTexture: canopyDepth,
    }),
    surroundingsMatrix: new T.Matrix4(),
  }
  const updateTerrain = terrain(scene, art, time, shadow, route)
  const rider = buildCyclist()
  scene.add(rider.root)
  breeze(scene, time, rider.root)
  petals(scene, time, rider.root)
  const expose = lens(renderer, scene, camera, rider.root, water, shadow)
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')

  function render({ t, distance, speed, phase, lane, yaw, lean, orbit, lift, w, h, pixelBudget }) {
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false)
    time.value = t
    rotate(t)
    glide(t)
    const road = at(distance)
    const position = road.center.clone().addScaledVector(road.right, lane)
    rider.root.position.copy(position)
    rider.root.quaternion.setFromRotationMatrix(
      new T.Matrix4().lookAt(position, position.clone().add(road.tangent), up),
    )
    rider.root.rotateY(-yaw)
    rider.root.rotateZ(-lean)
    rider.update(t, distance, phase, speed)

    // Average the heading across both sides of the bike, including the lap seam.
    const heading = at(distance + 6)
      .center.sub(at(distance - 8).center)
      .normalize()
    // Begin over the rider's shoulder with the Flyer beside her, then glide
    // into the centre of the trail as she rounds the bend.
    const opening = (1 - smoothstep(t, 0, 4)) * 0.13 * smoothstep(w / h, 0.75, 1.6)
    const around = heading.clone().setY(0).normalize().applyAxisAngle(up, orbit + opening)
    const broadside = Math.sin(orbit) ** 2
    const climb = smoothstep(road.center.y, 3, 10)
    const facing = smoothstep(-Math.cos(orbit), 0.5, 1)
    const radius = 5.75 + 1.12 * climb + 0.55 * Math.sin(t * 0.45) - 1.7 * broadside - 1.16 * facing
    // When looking straight down the sunlight, rise a little so the rider
    // doesn't hide the wheel shadows from the chase camera.
    const followSun = smoothstep(-around.dot(water.sun), 0.73, 0.94)
    camera.position.copy(position).addScaledVector(around, -radius)
    camera.position.y +=
      1.82 +
      1.23 * followSun +
      climb * 1.3 +
      0.28 * Math.sin(t * 0.67) +
      lift +
      1.38 * broadside -
      heading.y * radius * Math.cos(orbit)
    camera.aspect = w / h
    camera.fov = 52 + clamp(speed - 6, 0, 7) + clamp(1.2 - camera.aspect, 0, 0.95) * 24
    camera.updateProjectionMatrix()
    const target = position.clone()
    target.y += 1.79 + 0.15 * climb - 0.4 * broadside - 0.33 * facing
    camera.lookAt(target)
    camera.rotateZ(-lean * 0.15)
    updateTerrain(camera, position, road.right)
    expose(pixelBudget)
  }
  return {
    canvas,
    render,
    capture() {
      expose()
      return canvas.toDataURL()
    },
  }
}

let world
export function coast() {
  try {
    world ??= createWorld()
  } catch (error) {
    console.warn('Using illustrated ride', error)
    return ride()
  }
  const start = 718
  let distance = start,
    speed = 6,
    phase = 0,
    lane = 0,
    lateral = 0,
    lean = 0
  let orbit = 0.18,
    lift = 0,
    drag,
    angle = 0,
    height = 0,
    yaw = 0
  let lastInput = -10
  let pixelBudget = 1650000,
    elapsed = 0,
    samples = 0
  function frame({ t, dt, w, h, keys, x, y, held, pressed, hint, c }) {
    if (!world.canvas.isConnected) {
      c.clearRect(0, 0, w, h)
      c.canvas.before(world.canvas)
    }
    const pedalling = held || keys.has('ArrowUp') || keys.has('w')
    const brake = keys.has('ArrowDown') || keys.has('s')
    if (pressed) drag = { x, y, angle: orbit, height: lift, moved: false }
    if (!held) drag = null
    if (drag && Math.hypot(x - drag.x, y - drag.y) > 4) drag.moved = true
    const touch = drag && !drag.moved && !keys.has(' ') ? x / w : 0.5
    const steer =
      Number(touch > 0.76 || keys.has('ArrowRight') || keys.has('d')) -
      Number(touch < 0.24 || keys.has('ArrowLeft') || keys.has('a'))
    const grade = at(distance).tangent.y
    speed = damp(speed, brake ? 0 : (pedalling ? 12.5 : 6.8) - grade * 12, 1.6, dt)
    distance += speed * dt
    phase += speed * 0.81 * dt
    const lastLane = lane
    lateral = damp(lateral, steer * 2.7, 6, dt)
    lane = clamp(lane + lateral * dt * clamp(speed / 4, 0, 1), -1.36, 1.36)
    yaw = damp(yaw, Math.atan2(lane - lastLane, Math.max(0.001, speed * dt)), 8, dt)
    const turn = at(distance + 3).tangent.dot(at(distance - 3).right) / 6
    lean = damp(lean, clamp(turn * speed * speed * 0.066 + yaw * 0.34, -0.36, 0.36), 4, dt)

    if (drag?.moved) {
      angle = drag.angle + ((x - drag.x) * Math.PI * 2) / w
      height = clamp(drag.height + ((y - drag.y) * 5) / h, -0.45, 3.6)
      lastInput = t
    }
    if (t - lastInput > 2.3) {
      const reveal = lastInput < 0 ? smoothstep(distance - start, 65, 152) : 0
      const drift = 0.18 * Math.cos(t * 0.43) - Math.PI * 2 * reveal
      angle = drift + Math.round((orbit - drift) / (2 * Math.PI)) * 2 * Math.PI
      height = 0
    }
    const follow = t - lastInput > 2.3 ? 1.65 : 11
    orbit = damp(orbit, angle, follow, dt)
    lift = damp(lift, height, follow, dt)
    // Adjust resolution in steps to avoid allocating a new framebuffer per frame.
    elapsed += dt
    if (++samples === 30) {
      if (elapsed > 0.78) pixelBudget = Math.max(300000, pixelBudget * 0.66)
      if (elapsed < 0.54) pixelBudget = Math.min(2000000, pixelBudget * 1.15)
      samples = 0
      elapsed = 0
    }
    const scale = Math.min(devicePixelRatio, Math.sqrt(pixelBudget / (w * h)))
    world.render({
      t,
      distance,
      speed,
      phase,
      lane,
      yaw,
      lean,
      orbit,
      lift,
      pixelBudget,
      w: Math.round(w * scale),
      h: Math.round(h * scale),
    })
    hint(
      t < 6
        ? 'Drag to look around · Hold to pedal'
        : Math.round(speed * 3.6) + ' km/h  ·  ' + Math.floor(distance - start) + ' m',
    )
  }
  frame.capture = world.capture
  frame.close = () => world.canvas.remove()
  return frame
}
