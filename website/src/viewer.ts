import {
  AmbientLight, Box3, Color, DirectionalLight, Group, MathUtils, Mesh,
  NeutralToneMapping, Object3D, OrthographicCamera, PMREMGenerator, Scene, Spherical, Vector3, WebGLRenderer,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

type Mode = 'model' | 'exploded'

const separated = {
  front: new Vector3(-.102, .010, .325),
  display: new Vector3(-.039, .062, .197),
  pi: new Vector3(.027, .144, .095),
  cooler: new Vector3(.124, .157, .031),
  sd: new Vector3(.322, .154, .005),
  camera: new Vector3(-.051, -.102, .222),
  audio: new Vector3(-.164, -.101, .073),
  mic: new Vector3(.098, -.215, .095),
  speaker: new Vector3(.165, -.004, -.064),
  rear: new Vector3(.142, .029, -.172),
  body: new Vector3(0, 0, 0),
  'arm-left': new Vector3(-.167, -.130, .157),
  'arm-right': new Vector3(.109, -.082, .047),
  'leg-left': new Vector3(-.025, -.127, .100),
  'leg-right': new Vector3(.061, -.127, .042),
  'text-left': new Vector3(-.337, .055, .174),
  'text-right': new Vector3(.111, .044, .046),
  power: new Vector3(.092, -.033, -.064),
  'magnet-front': new Vector3(-.102, .010, .325),
  'magnet-body': new Vector3(0, 0, 0),
  'magnet-hatch': new Vector3(.142, .029, -.172),
  'magnet-frame': new Vector3(0, 0, 0),
}
type GroupName = keyof typeof separated
const cameraSpace = new Vector3()
const rearFacing = new Set(['pi', 'cooler', 'speaker', 'rear'])
const previewTurn: Partial<Record<GroupName, number>> = {
  pi: Math.PI * .90, cooler: Math.PI * .90, speaker: Math.PI * .90, sd: Math.PI * .90,
  'text-left': 2.30, 'text-right': -.58,
}
const yAxis = new Vector3(0, 1, 0)

function belongsTo(group: GroupName, selection: string) {
  return group === selection || (selection === 'magnets' && group.startsWith('magnet-'))
}

export async function createViewer(url: string, reducedMotion: MediaQueryList) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.setClearColor(new Color(0x101d19), 0)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  renderer.toneMapping = NeutralToneMapping
  renderer.toneMappingExposure = .78
  renderer.domElement.setAttribute('aria-hidden', 'true')
  let gltf
  try {
    gltf = await new GLTFLoader().loadAsync(url)
  } catch (error) {
    renderer.dispose()
    throw error
  }

  const scene = new Scene()
  const studio = new RoomEnvironment()
  const environment = new PMREMGenerator(renderer)
  scene.environment = environment.fromScene(studio, .08).texture
  scene.environmentIntensity = .58
  studio.dispose()
  environment.dispose()
  const camera = new OrthographicCamera(-1, 1, 1, -1, .01, 10)
  const controls = new OrbitControls(camera, renderer.domElement)
  // Leave vertical page scrolling available when dragging on a phone.
  renderer.domElement.style.touchAction = 'pan-y'
  controls.enableDamping = false
  controls.enablePan = false
  controls.minZoom = .7
  controls.maxZoom = 2.4
  const groups = Object.fromEntries(Object.keys(separated).map((key) => [key, new Group()])) as Record<GroupName, Group>
  gltf.scene.updateMatrixWorld(true)
  const meshes: Mesh[] = []
  gltf.scene.traverse((object) => { if (object instanceof Mesh) meshes.push(object) })
  for (const mesh of meshes) {
    const group = mesh.name.split('--')[0] as GroupName
    if (!(group in groups)) throw new Error(`Unexpected CAD group ${group}`)
    if (!mesh.geometry.hasAttribute('normal')) mesh.geometry.computeVertexNormals()
    groups[group].attach(mesh)
  }
  scene.add(...Object.values(groups))
  scene.add(new AmbientLight(0xd9f0ff, .35))
  const key = new DirectionalLight(0xfff3dd, 1.35)
  key.position.set(-.5, .7, .8)
  const fill = new DirectionalLight(0xa6ccef, .9)
  fill.position.set(.65, .3, -.4)
  scene.add(key, fill)
  const observer = new ResizeObserver(resize)
  let slot: HTMLElement | undefined
  let mode: Mode = 'model'
  let animation = 0
  let focused = 'all'
  let amount = 1
  let renderedAmount = 0
  let transparentShell = false
  const materials = new Map<Object3D, { opacity: number; transparent: boolean }>()
  const bounds = Object.fromEntries(Object.entries(groups).map(([name, group]) => [name, new Box3().setFromObject(group)])) as Record<GroupName, Box3>
  const names = Object.keys(groups) as GroupName[]
  const centers = Object.fromEntries(names.map((name) => [name, bounds[name].getCenter(new Vector3())])) as Record<GroupName, Vector3>
  const rotatedCenter = new Vector3()

  function turnFor(name: GroupName, spread: number) {
    return (previewTurn[name] ?? 0) * spread
  }

  function place(name: GroupName, spread: number) {
    const group = groups[name]
    const center = centers[name]
    group.rotation.y = turnFor(name, spread)
    rotatedCenter.copy(center).applyAxisAngle(yAxis, group.rotation.y)
    group.position.copy(separated[name]).multiplyScalar(spread).add(center).sub(rotatedCenter)
  }

  function render() {
    renderer.render(scene, camera)
    if (mode !== 'exploded' || !slot) return
    const layer = slot.parentElement!.querySelector<HTMLElement>('.cad-labels')!
    layer.hidden = amount < .52 || focused !== 'all'
    if (layer.hidden) return
    for (const label of layer.querySelectorAll<HTMLElement>('[data-anchor]')) {
      const part = label.dataset.anchor as GroupName
      cameraSpace.copy(centers[part]).addScaledVector(separated[part], renderedAmount).project(camera)
      const x = 50 * (cameraSpace.x + 1)
      const y = 50 * (1 - cameraSpace.y)
      label.hidden = x < 5 || x > 95 || y < 6 || y > 94
      label.style.setProperty('--x', `${x}%`)
      label.style.setProperty('--y', `${y}%`)
    }
  }

  function viewExtent(detail: boolean) {
    const fit = new Box3()
    camera.updateMatrixWorld(true)
    for (const name of names) {
      if (!groups[name].visible) continue
      if (!detail && mode === 'exploded' && name.startsWith('magnet-')) continue
      const { min, max } = bounds[name]
      for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
        cameraSpace.set(x, y, z)
        if (mode === 'exploded') {
          const spread = detail ? amount : 1
          const center = centers[name]
          cameraSpace.sub(center).applyAxisAngle(yAxis, turnFor(name, spread))
            .add(center).addScaledVector(separated[name], spread)
        }
        fit.expandByPoint(cameraSpace.applyMatrix4(camera.matrixWorldInverse))
      }
    }
    return fit
  }

  let frameWidth = .39
  let frameHeight = .36

  function resize() {
    if (!slot || !slot.clientWidth || !slot.clientHeight) return
    const aspect = slot.clientWidth / slot.clientHeight
    const span = Math.max(frameHeight, frameWidth / aspect)
    camera.left = -span * aspect / 2
    camera.right = span * aspect / 2
    camera.top = span / 2
    camera.bottom = -span / 2
    camera.updateProjectionMatrix()
    renderer.setSize(slot.clientWidth, slot.clientHeight, false)
    render()
  }

  function reset() {
    const detail = mode === 'exploded' && focused !== 'all'
    const target = new Vector3(0, 0, -.04)
    const overview = mode === 'exploded' && !detail
    const offset = overview ? new Vector3(.58, .18, .71)
      : focused === 'power' ? new Vector3(.31, .28, -.78)
      : focused === 'pi' ? new Vector3(-.54, .42, .75)
      : rearFacing.has(focused) && detail && !previewTurn[focused as GroupName] ? new Vector3(.36, .36, -.71)
      : detail ? new Vector3(.43, .32, .78) : new Vector3(.30, .095, .65)
    controls.minAzimuthAngle = overview ? .24 : -Infinity
    controls.maxAzimuthAngle = overview ? 1.02 : Infinity
    controls.minPolarAngle = overview ? 1.04 : .12
    controls.maxPolarAngle = overview ? 1.51 : Math.PI - .12
    camera.position.copy(target).add(offset)
    camera.zoom = 1
    controls.target.copy(target)
    controls.update()
    const fit = viewExtent(detail)
    const size = fit.getSize(new Vector3())
    const center = fit.getCenter(new Vector3())
    const shift = new Vector3(center.x, center.y, 0).applyQuaternion(camera.quaternion)
    camera.position.add(shift)
    controls.target.add(shift)
    controls.update()
    frameWidth = size.x * (overview ? 1.18 : detail ? 1.38 : 1.10)
    frameHeight = size.y * (overview ? 1.22 : detail ? 1.40 : 1.10)
    resize()
  }

  function applySelection() {
    const detail = mode === 'exploded' && focused !== 'all'
    for (const group of names) {
      const objects = groups[group]
      const selected = belongsTo(group, focused)
      const showContext = focused === 'magnets' && (group === 'front' || group === 'body' || group === 'rear')
      objects.visible = detail ? selected || showContext : mode === 'exploded' || group !== 'power'
      for (const object of objects.children) {
        if (!(object instanceof Mesh)) continue
        if (!materials.has(object)) {
          object.material = object.material.clone()
          materials.set(object, { opacity: object.material.opacity, transparent: object.material.transparent })
        }
        const original = materials.get(object)!
        const ghostShell = transparentShell && mode === 'exploded' && !detail && object.name.startsWith('body--01_BODY_')
        const faded = (detail && showContext) || ghostShell
        object.material.opacity = ghostShell ? .18 : faded ? .13 : original.opacity
        object.material.transparent = faded || original.transparent
        object.material.depthWrite = !faded
      }
    }
  }

  function focus(part: string) {
    focused = part
    applySelection()
    reset()
  }

  controls.addEventListener('change', render)
  renderer.domElement.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    cancelAnimationFrame(animation)
    slot?.parentElement?.classList.remove('ready')
    if (slot) slot.dispatchEvent(new CustomEvent('bmo-webgl-lost'))
  })
  return {
    mount(target: HTMLElement, view: Mode, explosion: number, selection: string) {
      if (slot) observer.unobserve(slot)
      const previous = mode
      const startSpread = mode === 'exploded' ? amount : 0
      mode = view
      amount = explosion
      focused = selection
      slot = target
      target.append(renderer.domElement)
      observer.observe(target)
      applySelection()
      reset()
      cancelAnimationFrame(animation)
      const endSpread = mode === 'exploded' ? amount : 0
      const begin = performance.now()
      const tween = previous !== view && focused === 'all' && !reducedMotion.matches
      function frame(time: number) {
        const t = tween ? Math.min((time - begin) / 460, 1) : 1
        const spread = MathUtils.lerp(startSpread, endSpread, 1 - (1 - t) ** 3)
        renderedAmount = spread
        for (const name of names) place(name, spread)
        render()
        if (t < 1) animation = requestAnimationFrame(frame)
      }
      frame(begin)
    },
    spread(value: number) {
      amount = value
      renderedAmount = value
      cancelAnimationFrame(animation)
      for (const name of names) place(name, amount)
      if (focused === 'all') render()
      else reset()
    },
    camera(action: string) {
      if (action === 'reset') { reset(); return }
      if (action === 'left' || action === 'right') {
        const offset = new Spherical().setFromVector3(camera.position.clone().sub(controls.target))
        offset.theta += action === 'left' ? -.29 : .29
        camera.position.setFromSpherical(offset).add(controls.target)
        controls.update()
      } else {
        camera.zoom = MathUtils.clamp(camera.zoom * (action === 'in' ? 1.18 : 1 / 1.18), controls.minZoom, controls.maxZoom)
        camera.updateProjectionMatrix()
      }
      render()
    },
    focus,
    transparentShell(value: boolean) {
      transparentShell = value
      applySelection()
      render()
    },
  }
}
