import './style.css'
import { arcadeGames, controlScreens, learningScreens, lesson, parts, photos, pipeline, views } from './content'
import { mountFaces, type Expression } from './faces'
import type { createViewer } from './viewer'
import { mountLearningCenter } from './learning'

function byId<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id) as T
}

const media = (name: string) => `${import.meta.env.BASE_URL}media/${name}`
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const menu = document.querySelector<HTMLButtonElement>('.nav-toggle')!
const nav = byId('site-nav')
const header = menu.closest('header')!
function setMenu(open: boolean) {
  menu.setAttribute('aria-expanded', String(open))
  nav.classList.toggle('open', open)
}
menu.onclick = () => setMenu(menu.getAttribute('aria-expanded') !== 'true')
nav.addEventListener('click', (event) => { if ((event.target as Element).closest('a')) setMenu(false) })
header.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false)
    menu.focus()
  }
})
document.addEventListener('pointerdown', (event) => {
  if (menu.getAttribute('aria-expanded') === 'true' && !header.contains(event.target as Node)) setMenu(false)
})

const main = byId('main')
const sections = Array.from(main.querySelectorAll<HTMLElement>(':scope > section'))
const sectionLinks = new Map(Array.from(nav.querySelectorAll<HTMLAnchorElement>('a'), link => [link.hash.slice(1), link]))
let currentLink: HTMLAnchorElement | undefined
let scrollFrame = 0

function updateNavigation() {
  scrollFrame = 0
  const page = document.documentElement
  const scrollable = page.scrollHeight - page.clientHeight
  const progress = scrollable > 0 ? Math.min(1, Math.max(0, page.scrollTop / scrollable)) : 0
  header.style.setProperty('--reading-progress', String(progress))

  const readingLine = header.offsetHeight + Math.min(100, window.innerHeight * .15)
  const section = sections.find(section => section.getBoundingClientRect().bottom > readingLine)
  const next = section && sectionLinks.get(section.id)
  if (next === currentLink) return
  currentLink?.removeAttribute('aria-current')
  next?.setAttribute('aria-current', 'location')
  currentLink = next
}

function scheduleNavigationUpdate() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(updateNavigation)
}

window.addEventListener('scroll', scheduleNavigationUpdate, { passive: true })
window.addEventListener('resize', scheduleNavigationUpdate)
window.addEventListener('hashchange', scheduleNavigationUpdate)
new ResizeObserver(scheduleNavigationUpdate).observe(main)
updateNavigation()

const activeAnimations = new Map<Element, Animation>()
function playMotion(element: Element, frames: Keyframe[], duration = 380) {
  if (reducedMotion.matches) return
  activeAnimations.get(element)?.cancel()
  const animation = element.animate(frames, { duration, easing: 'cubic-bezier(.2,.75,.22,1)' })
  activeAnimations.set(element, animation)
  animation.onfinish = () => activeAnimations.delete(element)
}
function revealUpdate(element: Element) {
  playMotion(element, [{ opacity: .42, translate: '0 10px' }, { opacity: 1, translate: '0 0' }])
}
reducedMotion.addEventListener('change', () => {
  if (!reducedMotion.matches) return
  for (const animation of activeAnimations.values()) animation.cancel()
  activeAnimations.clear()
})

const heroFace = byId<HTMLButtonElement>('hero-face')
const hero = byId('home')
const heroPulse = heroFace.querySelector<HTMLElement>('.hero-tap-pulse')!
if (!location.hash || location.hash === '#home') hero.classList.add('hero-enter')
const motionButton = byId<HTMLButtonElement>('hero-motion')
const moods = ['idle', 'happy', 'confused', 'surprised', 'love', 'sleeping'] as const
type Mood = typeof moods[number]
let heroMood: Mood = 'idle'
let moodTimer: number | undefined
let pointerPresent = false
let nearScreen = false
let motionEnabled = !reducedMotion.matches

function resetGaze() {
  heroFace.style.removeProperty('--look-x')
  heroFace.style.removeProperty('--look-y')
  for (const property of ['--tilt-x', '--tilt-y', '--shine-x', '--shine-y']) {
    heroFace.style.removeProperty(property)
  }
}

function showMood(mood: Mood) {
  heroMood = mood
  heroFace.dataset.mood = mood
  if (mood === 'sleeping') resetGaze()
}

function scheduleMood() {
  clearTimeout(moodTimer)
  if (!motionEnabled || document.hidden) return
  moodTimer = window.setTimeout(() => {
    if (!pointerPresent) showMood(heroMood === 'idle' || heroMood === 'sleeping' ? 'sleeping' : 'idle')
    else showMood(nearScreen ? 'happy' : 'idle')
    if (!pointerPresent && heroMood === 'idle') scheduleMood()
  }, pointerPresent || heroMood !== 'idle' ? 1700 : 14000)
}

function updateMotion() {
  heroFace.dataset.motion = motionEnabled ? 'on' : 'off'
  motionButton.textContent = motionEnabled ? 'Pause animation' : 'Play animation'
  if (!motionEnabled) {
    resetGaze()
    activeAnimations.get(heroPulse)?.cancel()
    activeAnimations.delete(heroPulse)
  }
  scheduleMood()
}

heroFace.addEventListener('click', event => {
  const awake = moods.slice(0, -1)
  const next = pointerPresent && motionEnabled
    ? awake[(awake.indexOf(heroMood) + 1) % awake.length]
    : moods[(moods.indexOf(heroMood) + 1) % moods.length]
  showMood(next)
  byId('hero-face-feedback').textContent = next === 'idle' ? 'BMO is awake.' : `Expression: ${next === 'love' ? 'excited' : next}.`
  if (motionEnabled) {
    const bounds = heroFace.getBoundingClientRect()
    const x = event.detail ? (event.clientX - bounds.left) / bounds.width : .5
    const y = event.detail ? (event.clientY - bounds.top) / bounds.height : .5
    heroPulse.style.left = `${x * 100}%`
    heroPulse.style.top = `${y * 100}%`
    playMotion(heroPulse, [{ opacity: .88, scale: .24 }, { opacity: 0, scale: 4.8 }], 640)
  }
  scheduleMood()
})
function followPointer(event: PointerEvent) {
  if (event.pointerType === 'touch' || !motionEnabled || reducedMotion.matches) return
  const rect = heroFace.getBoundingClientRect()
  const x = (event.clientX - rect.left - rect.width / 2) / (rect.width / 2)
  const y = (event.clientY - rect.top - rect.height / 2) / (rect.height / 2)
  const length = Math.max(1, Math.hypot(x, y))
  heroFace.style.setProperty('--look-x', `${x / length * rect.width * .071}px`)
  heroFace.style.setProperty('--look-y', `${y / length * rect.height * .087}px`)
  const insideScreen = Math.abs(x) <= 1 && Math.abs(y) <= 1
  heroFace.style.setProperty('--tilt-x', `${insideScreen ? -y * 4 : 0}deg`)
  heroFace.style.setProperty('--tilt-y', `${insideScreen ? x * 5 : 0}deg`)
  heroFace.style.setProperty('--shine-x', `${insideScreen ? 50 + x * 43 : 50}%`)
  heroFace.style.setProperty('--shine-y', `${insideScreen ? 50 + y * 43 : 50}%`)
  if (!pointerPresent || nearScreen !== insideScreen) {
    const arriving = !pointerPresent
    pointerPresent = true
    nearScreen = insideScreen
    showMood(heroMood === 'sleeping' || insideScreen ? 'happy' : arriving ? 'confused' : 'idle')
    scheduleMood()
  }
}
hero.addEventListener('pointerenter', followPointer)
hero.addEventListener('pointermove', followPointer)
hero.addEventListener('pointerleave', (event) => {
  if (event.pointerType === 'touch') return
  pointerPresent = false
  nearScreen = false
  resetGaze()
  if (!motionEnabled) return
  showMood('idle')
  scheduleMood()
})
motionButton.addEventListener('click', () => {
  motionEnabled = !motionEnabled
  updateMotion()
})
reducedMotion.addEventListener('change', () => {
  motionEnabled = !reducedMotion.matches
  updateMotion()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pointerPresent = false
    nearScreen = false
    resetGaze()
  }
  scheduleMood()
})
updateMotion()

type View = keyof typeof views
type Part = keyof typeof parts
type Viewer = Awaited<ReturnType<typeof createViewer>>
const viewNames = Object.keys(views) as View[]
const tabs = viewNames.map((key) => byId<HTMLButtonElement>(`tab-${key}`))
const video = byId<HTMLVideoElement>('prototype-video')
const videoButton = byId<HTMLButtonElement>('load-video')
const partControls = byId('part-controls')
const partPicker = byId<HTMLSelectElement>('part-picker')
const spreadControls = byId('spread-controls')
const spread = byId<HTMLInputElement>('spread')
const shellToggle = byId<HTMLInputElement>('clear-shell')
let activeView: View = 'prototype'
let part: Part = 'all'
let viewer: Viewer | undefined
let loading: Promise<Viewer> | undefined
let graphicsFailed = false
const touchInput = matchMedia('(pointer: coarse)')

function setGraphicsState(view: 'model' | 'exploded', ready: boolean, label: string) {
  const slot = byId(view === 'model' ? 'model-canvas' : 'exploded-canvas')
  slot.parentElement!.classList.toggle('ready', ready)
  if (view === 'exploded') {
    spreadControls.hidden = !ready
    if (!ready) slot.parentElement!.querySelector<HTMLElement>('.cad-labels')!.hidden = true
  }
  byId(`${view}-state`).textContent = label
  byId(`panel-${view}`).querySelectorAll<HTMLButtonElement>('[data-camera]').forEach((button) => { button.disabled = !ready })
}

async function activateGraphics(view: 'model' | 'exploded') {
  if (graphicsFailed) {
    setGraphicsState(view, false, 'Static CAD view')
    return
  }
  const slot = byId(view === 'model' ? 'model-canvas' : 'exploded-canvas')
  if (!viewer) setGraphicsState(view, false, 'Loading CAD…')
  try {
    loading ??= import('./viewer').then((module) => module.createViewer(media('bmo-assembly.glb'), reducedMotion))
    viewer = await loading
    if (activeView !== view) return
    viewer.mount(slot, view, Number(spread.value) / 100, view === 'exploded' ? part : 'all')
    viewer.transparentShell(shellToggle.checked)
    const controlsHint = touchInput.matches ? 'Swipe sideways to rotate' : 'Drag to rotate · scroll to zoom'
    setGraphicsState(view, true, controlsHint)
  } catch {
    graphicsFailed = true
    if (activeView === 'model' || activeView === 'exploded') setGraphicsState(activeView, false, 'Static CAD view')
  }
}

function showPart(key: Part, animate = false) {
  part = key
  partPicker.value = key
  shellToggle.disabled = key !== 'all'
  partControls.querySelectorAll('button').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.part === key)))
  if (activeView !== 'exploded') return
  byId('view-title').textContent = key === 'all' ? views.exploded.title : parts[key][0]
  byId('view-description').textContent = key === 'all' ? views.exploded.description : parts[key][1]
  if (animate) {
    revealUpdate(byId('view-title'))
    revealUpdate(byId('view-description'))
  }
  if (key !== 'all' && Number(spread.value) < 55) {
    spread.value = '85'
    updateSpread()
  }
  if (viewer && !graphicsFailed) viewer.focus(key)
}

function updateSpread() {
  const text = `${spread.value}%`
  byId('spread-output').textContent = text
  spread.setAttribute('aria-valuetext', spread.value === '0' ? 'Assembled' : `${text} spread`)
  if (activeView === 'exploded') viewer?.spread(Number(spread.value) / 100)
}
spread.addEventListener('input', () => {
  updateSpread()
  if (Number(spread.value) < 52 && part !== 'all') showPart('all')
})
shellToggle.addEventListener('change', () => viewer?.transparentShell(shellToggle.checked))

function showView(view: View) {
  const changed = activeView !== view
  activeView = view
  viewNames.forEach((key, index) => {
    const current = key === view
    tabs[index].setAttribute('aria-selected', String(current))
    tabs[index].tabIndex = current ? 0 : -1
    byId(`panel-${key}`).hidden = !current
  })
  byId('view-kicker').textContent = views[view].label
  byId('view-title').textContent = views[view].title
  byId('view-description').textContent = views[view].description
  partControls.hidden = view !== 'exploded'
  if (view === 'exploded') showPart(part, changed)
  else if (changed) {
    revealUpdate(byId('view-title'))
    revealUpdate(byId('view-description'))
  }
  if (view !== 'prototype') {
    video.pause()
    void activateGraphics(view)
  }
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => showView(viewNames[index]))
  tab.addEventListener('keydown', (event) => {
    const dest = event.key === 'ArrowRight' ? (index + 1) % 3 : event.key === 'ArrowLeft' ? (index + 2) % 3 :
      event.key === 'Home' ? 0 : event.key === 'End' ? 2 : -1
    if (dest < 0) return
    event.preventDefault()
    showView(viewNames[dest])
    tabs[dest].focus()
  })
})

for (const [key, [label]] of Object.entries(parts)) {
  partPicker.add(new Option(label, key))
  const button = document.createElement('button')
  button.textContent = label
  button.dataset.part = key
  button.type = 'button'
  button.addEventListener('click', () => showPart(key as Part, key !== part))
  partControls.append(button)
}
partPicker.addEventListener('change', () => showPart(partPicker.value as Part, true))
document.querySelectorAll<HTMLButtonElement>('[data-camera]').forEach((button) => {
  button.disabled = true
  button.onclick = () => viewer?.camera(button.dataset.camera!)
})
for (const id of ['model-canvas', 'exploded-canvas']) {
  byId(id).addEventListener('bmo-webgl-lost', () => {
    graphicsFailed = true
    if (activeView !== 'prototype') setGraphicsState(activeView, false, 'Static CAD view')
  })
}

function playVideo(focusControls = true) {
  if (!video.getAttribute('src')) video.src = media('prototype.mp4')
  video.hidden = false
  videoButton.hidden = true
  if (focusControls) video.focus({ preventScroll: true })
  void video.play().catch(() => {
    // The native play control stays available when autoplay is blocked.
  })
}
videoButton.addEventListener('click', () => playVideo())
video.addEventListener('error', () => {
  video.hidden = true
  videoButton.hidden = false
  videoButton.querySelector('.video-play')!.textContent = 'Retry footage'
})
for (const link of document.querySelectorAll('[data-open-prototype]')) {
  link.addEventListener('click', () => { showView('prototype'); playVideo(false) })
}
document.querySelector('[data-open-model]')!.addEventListener('click', () => showView('model'))
for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-inspect]')) {
  link.addEventListener('click', () => {
    part = link.dataset.inspect as Part
    showView('exploded')
  })
}
const query = new URLSearchParams(location.search)
const requestedPart = query.get('part')
if (requestedPart && Object.hasOwn(parts, requestedPart)) part = requestedPart as Part
showView(query.get('view') === 'exploded' ? 'exploded' : 'prototype')

const face = byId('interaction-face')
mountFaces(media('robot-faces.webp'), reducedMotion, heroFace, face, byId('learning-companion'))
const expressionButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-expression]')]
const flowSteps = byId('flow-steps')
const flowProgress = byId<HTMLProgressElement>('flow-progress')
const flowCopy = byId('flow-title').parentElement!
const flowFace = face.querySelector('canvas')!
const flowPlay = byId<HTMLButtonElement>('flow-play')
flowProgress.max = pipeline.length
let flowIndex = 0
let flowTimer: number | undefined
const flowButtons = pipeline.map(([label], index) => {
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = label
  button.addEventListener('click', () => { stopFlow(); selectStep(index, true) })
  flowSteps.append(button)
  return button
})
function selectStep(index: number, animate = false) {
  flowIndex = index
  const [, title, description, expression, state] = pipeline[index]
  byId('flow-title').textContent = title
  byId('flow-description').textContent = description
  byId('face-state').textContent = state
  face.dataset.face = expression
  flowProgress.value = index + 1
  flowButtons.forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === index))
    button.classList.toggle('step-passed', i < index)
  })
  expressionButtons.forEach((button) => button.setAttribute('aria-pressed', 'false'))
  if (animate) {
    revealUpdate(flowCopy)
    playMotion(flowFace, [{ scale: .94 }, { scale: 1.025, offset: .58 }, { scale: 1 }], 430)
  }
}
function stopFlow() {
  window.clearInterval(flowTimer)
  flowTimer = undefined
  flowPlay.textContent = 'Play sequence'
}
flowPlay.onclick = () => {
  if (flowTimer !== undefined) { stopFlow(); return }
  selectStep(0, true)
  flowPlay.textContent = 'Pause'
  flowTimer = window.setInterval(() => {
    if (flowIndex === pipeline.length - 1) stopFlow()
    else selectStep(flowIndex + 1, true)
  }, 1700)
}
byId('flow-reset').onclick = () => { stopFlow(); selectStep(0, true) }
for (const button of expressionButtons) {
  button.addEventListener('click', () => {
    stopFlow()
    if (button.getAttribute('aria-pressed') === 'true') {
      selectStep(0, true)
      return
    }
    const expression = button.dataset.expression as Expression
    face.dataset.face = expression
    byId('face-state').textContent = expression === 'sleeping' ? 'Sleeping' : button.textContent
    flowProgress.value = 0
    flowButtons.forEach((step) => {
      step.setAttribute('aria-pressed', 'false')
      step.classList.remove('step-passed')
    })
    expressionButtons.forEach((item) => item.setAttribute('aria-pressed', String(item === button)))
    byId('flow-title').textContent = 'Facial expression preview'
    byId('flow-description').textContent = button.dataset.expression === 'sleeping'
      ? 'The display dims and the eyes close. Select Sleep again to return to idle.'
      : 'This expression is rendered from the face module that runs on the robot.'
    revealUpdate(flowCopy)
    playMotion(flowFace, [{ scale: .9 }, { scale: 1.04, offset: .55 }, { scale: 1 }], 460)
  })
}
selectStep(0)

const chat = byId('chat')
const next = byId<HTMLButtonElement>('lesson-next')
const lessonProgress = byId<HTMLProgressElement>('lesson-progress')
const lessonAnnouncement = byId('lesson-announcement')
lessonProgress.max = lesson.length
let messageIndex = 0
let typingFrame = 0
let finishMessage: (() => void) | undefined

function resetChat() {
  cancelAnimationFrame(typingFrame)
  finishMessage = undefined
  messageIndex = 0
  lessonProgress.value = 0
  const placeholder = document.createElement('p')
  placeholder.className = 'chat-empty'
  placeholder.textContent = 'Lesson goal: ask for something politely using “Could I have…?”'
  chat.replaceChildren(placeholder)
  lessonAnnouncement.textContent = ''
  next.textContent = 'Start the lesson'
}
next.onclick = () => {
  if (finishMessage) {
    finishMessage()
    return
  }
  if (messageIndex >= lesson.length) { resetChat(); return }
  if (messageIndex === 0) chat.replaceChildren()
  const { speaker, line, button } = lesson[messageIndex++]
  const message = document.createElement('div')
  message.className = speaker === 'You' ? 'message user' : 'message'
  const label = document.createElement('span')
  label.className = 'message-speaker'
  label.textContent = speaker
  const body = document.createElement('p')
  body.className = 'message-body'
  // Keep the final line's size during typing and expose the complete sentence to assistive technology.
  const full = document.createElement('span')
  full.className = 'message-full'
  full.textContent = line
  const typed = document.createElement('span')
  typed.className = 'message-typed'
  typed.setAttribute('aria-hidden', 'true')
  body.append(full, typed)
  message.append(label, body)
  chat.append(message)

  finishMessage = () => {
    cancelAnimationFrame(typingFrame)
    message.removeAttribute('data-typing')
    typed.remove()
    lessonProgress.value = messageIndex
    lessonAnnouncement.textContent = `${speaker}: ${line}`
    next.textContent = button
    finishMessage = undefined
  }
  if (reducedMotion.matches) {
    finishMessage()
    return
  }
  next.textContent = 'Show full message'
  const characters = Array.from(line)
  const wait = speaker === 'BMO' ? 190 : 35
  const duration = Math.min(1650, characters.length * 23)
  const started = performance.now()
  let visibleCount = 0
  message.dataset.typing = 'waiting'
  function typeFrame(time: number) {
    const elapsed = time - started - wait
    if (elapsed >= duration) {
      finishMessage?.()
      return
    }
    if (elapsed >= 0) {
      const count = Math.max(1, Math.floor(elapsed / duration * characters.length))
      if (count !== visibleCount) {
        message.dataset.typing = 'writing'
        typed.textContent = characters.slice(0, count).join('')
        visibleCount = count
      }
    }
    typingFrame = requestAnimationFrame(typeFrame)
  }
  typingFrame = requestAnimationFrame(typeFrame)
}
byId('lesson-reset').onclick = resetChat
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) finishMessage?.()
})
resetChat()

const player = byId('arcade-player')
const gameScreen = byId('game-screen')
const gameName = byId('arcade-game-name')
const gameStatus = byId('game-status')
const gameLaunch = byId<HTMLButtonElement>('game-launch')
let gameSession: AbortController | undefined
let selectedGame = 0
const gameButtons = arcadeGames.map(([title, genre], index) => {
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = title
  const category = document.createElement('small')
  category.textContent = genre
  button.append(category)
  button.addEventListener('click', () => selectGame(index))
  byId('game-select').append(button)
  return button
})
function closeGame() {
  gameSession?.abort()
  gameScreen.replaceChildren()
  player.hidden = true
}
function selectGame(index: number) {
  const changed = index !== selectedGame
  if (changed) closeGame()
  selectedGame = index
  const [title, , description] = arcadeGames[index]
  byId('game-title').textContent = title
  byId('game-description').textContent = description
  gameLaunch.textContent = `Play ${title}`
  gameButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(index === i)))
  if (changed) {
    revealUpdate(byId('game-title'))
    revealUpdate(byId('game-description'))
  }
}
async function launchGame(moveFocus: boolean) {
  gameSession?.abort()
  const session = new AbortController()
  gameSession = session
  const [title, , , id] = arcadeGames[selectedGame]
  gameName.textContent = title
  gameStatus.textContent = 'Loading game…'
  gameScreen.replaceChildren()
  player.hidden = false
  if (moveFocus) {
    player.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'start' })
    gameName.focus({ preventScroll: true })
  }
  try {
    const { arcade } = await import('./arcade')
    if (!session.signal.aborted) arcade[id]({ screen: gameScreen, status: gameStatus, signal: session.signal })
  } catch (error) {
    if (session.signal.aborted) return
    console.error(error)
    gameStatus.textContent = 'The game could not load. Use New game to retry.'
  }
}
gameLaunch.addEventListener('click', () => void launchGame(true))
byId('game-reset').addEventListener('click', () => void launchGame(false))
byId('game-close').addEventListener('click', () => {
  closeGame()
  gameLaunch.focus()
})
selectGame(0)

const gallery = byId('gallery')
const dialog = byId<HTMLDialogElement>('lightbox')
const photo = byId<HTMLImageElement>('lightbox-photo')
const closePhoto = byId<HTMLButtonElement>('close-photo')
let lightboxItems: readonly { src: string; alt: string }[] = photos
let photoIndex = 0
let opener: HTMLButtonElement | undefined
let photoDirection = 0
function showPhoto(index: number) {
  photoDirection = dialog.open ? Math.sign(index - photoIndex) : 0
  photoIndex = (index + lightboxItems.length) % lightboxItems.length
  const item = lightboxItems[photoIndex]
  photo.src = media(item.src)
  photo.alt = item.alt
  byId('photo-caption').textContent = item.alt
}
photo.addEventListener('load', () => {
  if (!dialog.open) return
  playMotion(photo, [{ opacity: .3, translate: `${photoDirection * 20}px 0` }, { opacity: 1, translate: '0 0' }])
})
function openLightbox(trigger: HTMLButtonElement, items: typeof lightboxItems, index: number, closeLabel: string) {
  opener = trigger
  lightboxItems = items
  closePhoto.setAttribute('aria-label', closeLabel)
  showPhoto(index)
  dialog.showModal()
}
photos.forEach((entry, i) => {
  const button = document.createElement('button')
  button.type = 'button'
  const img = document.createElement('img')
  img.src = media(entry.src)
  img.alt = ''
  img.loading = 'lazy'
  const label = document.createElement('span')
  label.textContent = entry.alt
  button.setAttribute('aria-label', entry.alt)
  button.append(img, label)
  button.addEventListener('click', () => openLightbox(button, photos, i, 'Close photograph'))
  gallery.append(button)
})
const assemblyPhoto = byId<HTMLButtonElement>('open-enclosure-photo')
assemblyPhoto.onclick = () => {
  openLightbox(assemblyPhoto, photos, photos.findIndex(entry => entry.src === 'enclosure-open.webp'), 'Close photograph')
}
closePhoto.onclick = () => dialog.close()
byId('prev-photo').onclick = () => showPhoto(photoIndex - 1)
byId('next-photo').onclick = () => showPhoto(photoIndex + 1)
dialog.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') { event.preventDefault(); showPhoto(photoIndex - 1) }
  if (event.key === 'ArrowRight') { event.preventDefault(); showPhoto(photoIndex + 1) }
})
dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close() })
dialog.addEventListener('close', () => opener?.focus())

const controlButtons = document.querySelectorAll<HTMLButtonElement>('[data-control-view]')
const controlPreview = byId<HTMLButtonElement>('control-screenshot')
const controlImage = byId<HTMLImageElement>('control-image')
let controlScreenIndex = 0
controlImage.addEventListener('load', () => {
  playMotion(controlImage, [{ opacity: .33, scale: .984 }, { opacity: 1, scale: 1 }], 420)
})
controlButtons.forEach((button, index) => {
  button.addEventListener('click', () => {
    if (index === controlScreenIndex) return
    controlScreenIndex = index
    const screen = controlScreens[index]
    controlButtons.forEach(item => item.setAttribute('aria-pressed', String(item === button)))
    controlImage.src = media(screen.src)
    controlImage.alt = screen.alt
    controlPreview.setAttribute('aria-label', `Enlarge ${screen.title} screenshot`)
    byId('control-description').textContent = screen.description
    revealUpdate(byId('control-description'))
  })
})
controlPreview.onclick = () => openLightbox(controlPreview, controlScreens, controlScreenIndex, 'Close screenshot')

mountLearningCenter({
  openScreenshots: (trigger, index) => openLightbox(trigger, learningScreens, index, 'Close screenshot'),
  animate: playMotion,
  reducedMotion,
})

if (location.hash === '#learning-center') {
  window.addEventListener('load', () => {
    // On a cold mobile load, earlier sections can reflow after the fragment scroll.
    requestAnimationFrame(() => {
      if (location.hash !== '#learning-center') return
      const center = byId('learning-center')
      const top = center.getBoundingClientRect().top
      if (top < header.offsetHeight && top > -header.offsetHeight * 2) {
        center.scrollIntoView({ behavior: 'instant' })
      }
    })
  }, { once: true })
}

const revealItems = main.querySelectorAll<HTMLElement>([
  '.section-intro',
  '.defence-grid > article', '.team-members > li', '.architecture-diagram > *',
  '.turn-flow > li', '.code-excerpts > figure', '.hardware-note',
  '.build-grid > *', '.assembly-photo', '.bom', '.interaction-grid > *',
  '.control-preview > *', '.lesson', '.practice-topics > article', '.learning-preview > *', '.vision-notes',
  '.applications-note > div', '.game-select > button', '.game-detail',
  '.validation-list > div', '.gallery > button',
].join(','))
const revealObserver = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue
    target.classList.add('section-enter')
    revealObserver.unobserve(target)
  }
}, { rootMargin: '0px 0px -40px 0px' })

function observeUpcomingSections() {
  if (reducedMotion.matches) {
    revealObserver.disconnect()
    return
  }
  for (const item of revealItems) {
    if (!item.classList.contains('section-enter') && item.getBoundingClientRect().top >= window.innerHeight) {
      revealObserver.observe(item)
    }
  }
}
observeUpcomingSections()
reducedMotion.addEventListener('change', observeUpcomingSections)
