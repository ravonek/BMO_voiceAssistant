// Frame order follows tools/render_faces.py and the robot's bmo_face module.
const frames = {
  idle: 0, listening: 1, thinking: 2, speaking: 3,
  happy: 4, sad: 5, confused: 6, sleeping: 7,
  surprised: 8, angry: 9, love: 10, error: 11, offline: 12,
} as const
export type Expression = keyof typeof frames

export function mountFaces(url: string, motion: MediaQueryList, ...elements: HTMLElement[]) {
  const atlas = new Image()
  const surfaces = elements.map(element => {
    const canvas = element.querySelector<HTMLCanvasElement>('canvas')!
    return { element, canvas, context: canvas.getContext('2d')!, visible: false, previous: -1 }
  })
  let timer: number | undefined
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const surface = surfaces.find(item => item.element === entry.target)!
      surface.visible = entry.isIntersecting
    }
    draw()
  })

  function draw() {
    if (!atlas.naturalWidth) return
    const time = performance.now()
    let animate = false
    for (const surface of surfaces) {
      const { canvas, context, element } = surface
      const mood = (element.dataset.mood ?? element.dataset.face ?? 'idle') as Expression
      let frame: number = frames[mood] ?? 0
      const moving = surface.visible && !document.hidden && !motion.matches && element.dataset.motion !== 'off'
      if (moving && mood === 'idle') {
        if (time % 4900 > 4720) frame = 13
        animate = true
      }
      if (moving && mood === 'speaking') {
        frame = [3, 14, 15, 3, 15, 14, 3][Math.floor(time / 110) % 7]
        animate = true
      }
      if (frame !== surface.previous) {
        context.clearRect(0, 0, canvas.width, canvas.height)
        context.drawImage(atlas, frame % 4 * 800, Math.floor(frame / 4) * 480, 800, 480, 0, 0, 800, 480)
        element.dataset.faceReady = ''
        surface.previous = frame
      }
    }
    window.clearTimeout(timer)
    if (animate) timer = window.setTimeout(draw, 55)
  }

  const changes = new MutationObserver(draw)
  for (const { element } of surfaces) {
    changes.observe(element, { attributes: true, attributeFilter: ['data-mood', 'data-motion', 'data-face'] })
    observer.observe(element)
  }
  document.addEventListener('visibilitychange', draw)
  motion.addEventListener('change', draw)
  atlas.addEventListener('load', draw)
  atlas.src = url
}
