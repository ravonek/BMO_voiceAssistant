// Browser adaptations of the supplied BMO Arcade games.
import { controls, directions, gameButton, swipes, type Direction, type GameContext } from './arcade-puzzles'

const width = 800
const height = 480
const mint = '#8bedc5'
const gold = '#ffdb84'
const coral = '#ff9298'
const blue = '#91baff'
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

function field({ screen, status, signal }: GameContext, update: (dt: number) => void, render: () => void, label: string) {
  const canvas = document.createElement('canvas')
  canvas.className = 'arcade-canvas'
  canvas.width = width
  canvas.height = height
  canvas.tabIndex = 0
  canvas.setAttribute('aria-label', label)
  const ctx = canvas.getContext('2d')!
  screen.append(canvas)
  const buttons = controls(screen)
  const keys = new Set<string>()
  let frame = 0
  let last = 0
  let playing = false
  const toggle = gameButton(buttons, 'Start', () => {
    if (playing) pause()
    else {
      playing = true
      toggle.textContent = 'Pause'
      last = 0
      frame = requestAnimationFrame(tick)
      canvas.focus({ preventScroll: true })
    }
  })

  function pause() {
    cancelAnimationFrame(frame)
    playing = false
    keys.clear()
    toggle.textContent = 'Resume'
  }

  function stop(message: string) {
    pause()
    toggle.hidden = true
    status.textContent = message
  }

  function paint() {
    ctx.fillStyle = '#0c2227'
    ctx.fillRect(0, 0, width, height)
    render()
  }

  function tick(time: number) {
    const dt = last ? Math.min(.032, (time - last) / 1000) : 0
    last = time
    update(dt)
    paint()
    if (playing) frame = requestAnimationFrame(tick)
  }

  const trackedKeys = [...directions, ' ']
  screen.addEventListener('keydown', event => {
    if (!trackedKeys.includes(event.key) || event.key === ' ' && event.target instanceof HTMLButtonElement) return
    event.preventDefault()
    keys.add(event.key)
  }, { signal })
  window.addEventListener('keyup', event => { keys.delete(event.key) }, { signal })
  window.addEventListener('blur', () => { keys.clear() }, { signal })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) pause()
  }, { signal })
  signal.addEventListener('abort', () => cancelAnimationFrame(frame), { once: true })

  function position(event: PointerEvent) {
    const bounds = canvas.getBoundingClientRect()
    return { x: (event.clientX - bounds.x) * width / bounds.width, y: (event.clientY - bounds.y) * height / bounds.height }
  }

  function drag(move: (point: { x: number, y: number }) => void) {
    canvas.onpointerdown = event => {
      if (!event.isPrimary) return
      canvas.setPointerCapture(event.pointerId)
      move(position(event))
    }
    canvas.onpointermove = event => {
      if (canvas.hasPointerCapture(event.pointerId)) move(position(event))
    }
  }

  function hold(label: string, key: string) {
    const button = gameButton(buttons, label, () => {})
    button.onpointerdown = event => {
      button.setPointerCapture(event.pointerId)
      keys.add(key)
    }
    button.onlostpointercapture = () => { keys.delete(key) }
    button.onkeydown = event => {
      if (event.key === ' ' || event.key === 'Enter') keys.add(key)
    }
    button.onkeyup = () => { keys.delete(key) }
    button.onblur = () => { keys.delete(key) }
  }

  function box(x: number, y: number, w: number, h: number, color: string, radius = 4) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, radius)
    ctx.fill()
  }

  function dot(x: number, y: number, radius: number, color: string) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()
  }

  return { canvas, buttons, keys, paint, stop, box, dot, drag, hold, get playing() { return playing } }
}

export function snake(context: GameContext) {
  const cols = 24
  const rows = 16
  const size = 27
  const offsetX = (width - cols * size) / 2
  const offsetY = (height - rows * size) / 2
  const snake = [cols * 8 + 7, cols * 8 + 6, cols * 8 + 5]
  const deltas = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
  let heading: Direction = 'ArrowRight'
  const queue: Direction[] = []
  let elapsed = 0
  let score = 0
  let food = spawn()
  const scene = field(context, update, render, 'Snake playfield. Swipe to steer or use arrow keys.')
  function spawn() {
    const free = Array.from({ length: cols * rows }, (_, i) => i).filter(i => !snake.includes(i))
    return free[Math.floor(Math.random() * free.length)]
  }
  function steer(next: Direction) {
    const [x, y] = deltas[next]
    const [oldX, oldY] = deltas[queue.at(-1) ?? heading]
    if (queue.length < 2 && x * oldX + y * oldY === 0) queue.push(next)
  }
  for (const direction of directions) gameButton(scene.buttons, direction.replace('Arrow', ''), () => steer(direction))
  context.screen.addEventListener('keydown', event => {
    if (directions.includes(event.key as Direction)) steer(event.key as Direction)
  }, { signal: context.signal })
  swipes(scene.canvas, steer)
  function update(dt: number) {
    elapsed += dt
    const period = Math.max(.07, .16 - Math.min(.06, score * .0025))
    if (elapsed < period) return
    elapsed -= period
    heading = queue.shift() ?? heading
    const [dx, dy] = deltas[heading]
    const x = snake[0] % cols + dx
    const y = Math.floor(snake[0] / cols) + dy
    const head = y * cols + x
    const eating = head === food
    if (x < 0 || x >= cols || y < 0 || y >= rows || (eating ? snake : snake.slice(0, -1)).includes(head)) {
      scene.stop(`Game over · Score ${score}`)
      return
    }
    snake.unshift(head)
    if (!eating) snake.pop()
    else {
      score++
      food = spawn()
      context.status.textContent = `Score ${score}`
      if (food === undefined) scene.stop(`Board cleared · Score ${score}`)
    }
  }
  function render() {
    scene.box(offsetX, offsetY, cols * size, rows * size, '#18383a')
    const square = (cell: number, color: string) => scene.box(offsetX + cell % cols * size + 2, offsetY + Math.floor(cell / cols) * size + 2, size - 4, size - 4, color)
    snake.forEach((cell, index) => square(cell, index ? '#55b58b' : mint))
    if (food !== undefined) square(food, coral)
  }
  context.status.textContent = 'Score 0 · Swipe or use the direction buttons'
  scene.paint()
}

export function pong(context: GameContext) {
  const radius = 10
  const paddle = 92
  let player = height / 2
  let opponent = player
  let playerScore = 0
  let rivalScore = 0
  let aiTarget = player
  let reaction = 0
  let rest = .45
  const ball = { x: width / 2, y: height / 2, vx: 340, vy: 120 }
  const scene = field(context, update, render, 'Pong court. Drag the left paddle or use up and down.')
  scene.drag(({ y }) => {
    player = clamp(y, paddle / 2, height - paddle / 2)
    if (!scene.playing) scene.paint()
  })
  scene.hold('Up', 'ArrowUp')
  scene.hold('Down', 'ArrowDown')
  function update(dt: number) {
    player = clamp(player + (Number(scene.keys.has('ArrowDown')) - Number(scene.keys.has('ArrowUp'))) * 520 * dt, paddle / 2, height - paddle / 2)
    if (rest > 0) { rest -= dt; return }
    reaction -= dt
    if (reaction <= 0) {
      aiTarget = ball.vx > 0 ? ball.y + (Math.random() - .5) * 44 : height / 2
      reaction = .16
    }
    opponent = clamp(opponent + clamp(aiTarget - opponent, -265 * dt, 265 * dt), paddle / 2, height - paddle / 2)
    ball.x += ball.vx * dt
    ball.y += ball.vy * dt
    if (ball.y < radius || ball.y > height - radius) {
      ball.y = clamp(ball.y, radius, height - radius)
      ball.vy *= -1
    }
    if (ball.vx < 0 && ball.x <= 50 + radius && ball.x >= 33 && Math.abs(ball.y - player) <= paddle / 2 + radius) {
      ball.x = 50 + radius
      ball.vx = Math.min(610, -ball.vx * 1.06)
      ball.vy = (ball.y - player) * 5.5
    }
    if (ball.vx > 0 && ball.x >= 750 - radius && ball.x <= 767 && Math.abs(ball.y - opponent) <= paddle / 2 + radius) {
      ball.x = 750 - radius
      ball.vx = -Math.min(610, ball.vx * 1.06)
      ball.vy = (ball.y - opponent) * 5.5
    }
    if (ball.x < -radius || ball.x > width + radius) {
      const point = ball.x > width
      if (point) playerScore++
      else rivalScore++
      const score = `You ${playerScore} · BMO ${rivalScore}`
      if (playerScore === 5 || rivalScore === 5) scene.stop(`${point ? 'You win!' : 'BMO wins.'} · ${score}`)
      else {
        context.status.textContent = score
        Object.assign(ball, { x: width / 2, y: height / 2, vx: point ? 340 : -340, vy: Math.random() < .5 ? 120 : -120 })
        rest = .55
      }
    }
  }
  function render() {
    for (let y = 9; y < height; y += 30) scene.box(width / 2 - 2, y, 4, 15, '#386465')
    scene.box(34, player - paddle / 2, 16, paddle, mint)
    scene.box(750, opponent - paddle / 2, 16, paddle, blue)
    scene.dot(ball.x, ball.y, radius, gold)
  }
  context.status.textContent = 'You 0 · BMO 0 · First to 5'
  scene.paint()
}

export function breakout(context: GameContext) {
  const paddleWidth = 126
  const ball = { x: 400, y: 411, vx: 194, vy: -250 }
  let paddle = 400
  let score = 0
  let level = 1
  let lives = 3
  const colors = [coral, gold, mint, blue, '#d2b1ed']
  let bricks = makeLevel()
  const scene = field(context, update, render, 'Breakout court. Drag the paddle or use left and right.')
  scene.drag(({ x }) => {
    paddle = clamp(x, paddleWidth / 2, width - paddleWidth / 2)
    if (!scene.playing) scene.paint()
  })
  scene.hold('Left', 'ArrowLeft')
  scene.hold('Right', 'ArrowRight')
  function makeLevel() {
    return Array.from({ length: (level === 1 ? 4 : 5) * 10 }, (_, index) => {
      const row = Math.floor(index / 10)
      const col = index % 10
      return { x: 34 + col * 73, y: 44 + row * 30, row, active: level === 1 || (row + col) % 5 !== 0 }
    })
  }
  function resetBall() {
    Object.assign(ball, { x: paddle, y: 408, vx: (Math.random() < .5 ? 1 : -1) * (190 + level * 10), vy: -245 - level * 14 })
  }
  function caption() { context.status.textContent = `Score ${score} · Lives ${lives} · Level ${level}` }
  function update(dt: number) {
    paddle = clamp(paddle + (Number(scene.keys.has('ArrowRight')) - Number(scene.keys.has('ArrowLeft'))) * 580 * dt, paddleWidth / 2, width - paddleWidth / 2)
    const oldY = ball.y
    ball.x += ball.vx * dt
    ball.y += ball.vy * dt
    if (ball.x < 9 || ball.x > width - 9) {
      ball.x = clamp(ball.x, 9, width - 9)
      ball.vx *= -1
    }
    if (ball.y < 9) { ball.y = 9; ball.vy = Math.abs(ball.vy) }
    if (ball.vy > 0 && oldY <= 423 && ball.y >= 423 && Math.abs(ball.x - paddle) <= paddleWidth / 2 + 9) {
      ball.y = 423
      ball.vy = -Math.abs(ball.vy)
      ball.vx = (ball.x - paddle) * 4.7
    }
    const brick = bricks.find(item => item.active && ball.x + 9 > item.x && ball.x - 9 < item.x + 67 && ball.y + 9 > item.y && ball.y - 9 < item.y + 24)
    if (brick) {
      brick.active = false
      if (oldY <= brick.y || oldY >= brick.y + 24) ball.vy *= -1
      else ball.vx *= -1
      score += 10
      if (bricks.every(item => !item.active)) {
        if (level === 3) { scene.stop(`All levels cleared · Score ${score}`); return }
        level++
        bricks = makeLevel()
        resetBall()
      }
      caption()
    }
    if (ball.y > height + 9) {
      lives--
      if (!lives) scene.stop(`Game over · Score ${score}`)
      else { resetBall(); caption() }
    }
  }
  function render() {
    for (const brick of bricks) if (brick.active) scene.box(brick.x, brick.y, 67, 24, colors[brick.row])
    scene.box(paddle - paddleWidth / 2, 432, paddleWidth, 16, mint)
    scene.dot(ball.x, ball.y, 9, gold)
  }
  caption()
  scene.paint()
}

export function flappy(context: GameContext) {
  const bodyX = 180
  const size = 36
  let y = 235
  let velocity = 0
  let elapsed = .8
  let score = 0
  let airborne = false
  const gates: Array<{ x: number, center: number, passed: boolean }> = []
  const scene = field(context, update, render, 'Flappy BMO playfield. Tap or press Space to flap.')
  const flap = () => {
    if (!scene.playing) return
    airborne = true
    velocity = -315
  }
  scene.canvas.onclick = flap
  gameButton(scene.buttons, 'Flap', flap)
  scene.canvas.addEventListener('keydown', event => { if (event.key === ' ' && !event.repeat) flap() })
  function update(dt: number) {
    if (!airborne) return
    elapsed += dt
    velocity += 920 * dt
    y += velocity * dt
    if (elapsed > 1.52) {
      gates.push({ x: width + 8, center: 145 + Math.random() * 181, passed: false })
      elapsed -= 1.52
    }
    const speed = Math.min(340, 210 + score * 3.5)
    for (const gate of gates) {
      gate.x -= dt * speed
      if (bodyX + size > gate.x && bodyX < gate.x + 60 && (y < gate.center - 65 || y + size > gate.center + 65)) {
        scene.stop(`Game over · Gates ${score}`)
        return
      }
      if (gate.x + 60 < bodyX && !gate.passed) {
        gate.passed = true
        context.status.textContent = `Gates ${++score}`
      }
    }
    if (gates[0]?.x < -66) gates.shift()
    if (y < 0 || y + size > height) scene.stop(`Game over · Gates ${score}`)
  }
  function render() {
    for (const gate of gates) {
      scene.box(gate.x, 0, 60, gate.center - 65, '#4e9a79')
      scene.box(gate.x, gate.center + 65, 60, height - gate.center - 65, '#4e9a79')
    }
    scene.box(bodyX, y, size, size, mint, 7)
    scene.box(bodyX + 4, y + 5, 28, 18, '#214c49')
    scene.dot(bodyX + 12, y + 14, 2.5, '#c8f9e8')
    scene.dot(bodyX + 24, y + 14, 2.5, '#c8f9e8')
    scene.box(bodyX + 11, y + 27, 14, 3, gold)
  }
  context.status.textContent = 'Gates 0 · Start, then tap the field or press Space'
  scene.paint()
}

export function invaders(context: GameContext) {
  type Point = { x: number, y: number }
  let ship = 400
  let direction = 1
  let cooldown = 0
  let enemyCooldown = .9
  let score = 0
  let lives = 3
  let wave = 1
  let autoFire = false
  const shots: Point[] = []
  const incoming: Point[] = []
  let enemies = spawnWave()
  const scene = field(context, update, render, 'Space Invaders playfield. Drag the ship and use Fire.')
  scene.drag(({ x }) => { ship = clamp(x, 26, width - 26); if (!scene.playing) scene.paint() })
  scene.hold('Left', 'ArrowLeft')
  scene.hold('Right', 'ArrowRight')
  gameButton(scene.buttons, 'Fire', fire)
  const automatic = gameButton(scene.buttons, 'Auto fire', () => {
    autoFire = !autoFire
    automatic.setAttribute('aria-pressed', String(autoFire))
  })
  automatic.setAttribute('aria-pressed', 'false')

  function spawnWave() {
    direction = 1
    return Array.from({ length: 32 }, (_, index) => ({ x: 115 + (index % 8) * 76, y: 48 + Math.floor(index / 8) * 42 }))
  }
  function fire() {
    if (!scene.playing || cooldown > 0) return
    cooldown = .24
    shots.push({ x: ship, y: 416 })
  }
  function caption() { context.status.textContent = `Score ${score} · Lives ${lives} · Wave ${wave}` }
  function update(dt: number) {
    ship = clamp(ship + (Number(scene.keys.has('ArrowRight')) - Number(scene.keys.has('ArrowLeft'))) * 480 * dt, 26, width - 26)
    cooldown -= dt
    enemyCooldown -= dt
    if (autoFire || scene.keys.has(' ')) fire()
    const speed = Math.min(150, 42 + wave * 8 + (32 - enemies.length))
    if (enemies.some(enemy => direction > 0 ? enemy.x + speed * dt > width - 43 : enemy.x - speed * dt < 14)) {
      direction *= -1
      enemies.forEach(enemy => { enemy.y += 18 })
    }
    enemies.forEach(enemy => { enemy.x += direction * speed * dt })
    if (enemyCooldown <= 0 && enemies.length) {
      const foe = enemies[Math.floor(Math.random() * enemies.length)]
      incoming.push({ x: foe.x + 15, y: foe.y + 21 })
      enemyCooldown = Math.max(.43, 1.35 - wave * .09)
    }
    for (let index = shots.length - 1; index >= 0; index--) {
      const shot = shots[index]
      shot.y -= dt * 510
      const hit = enemies.findIndex(enemy => shot.x >= enemy.x && shot.x <= enemy.x + 30 && shot.y >= enemy.y - 5 && shot.y <= enemy.y + 22)
      if (hit >= 0) {
        enemies.splice(hit, 1)
        score += 10
        caption()
      }
      if (hit >= 0 || shot.y < -10) shots.splice(index, 1)
    }
    for (let index = incoming.length - 1; index >= 0; index--) {
      const shot = incoming[index]
      shot.y += dt * 270
      if (shot.y >= 420 && shot.y < 451 && Math.abs(shot.x - ship) < 24) {
        lives--
        incoming.splice(index, 1)
        if (!lives) { scene.stop(`Game over · Score ${score}`); return }
        caption()
      } else if (shot.y > height) incoming.splice(index, 1)
    }
    if (enemies.some(enemy => enemy.y > 398)) scene.stop(`Game over · Score ${score}`)
    if (!enemies.length) {
      wave++
      enemies = spawnWave()
      incoming.length = 0
      caption()
    }
  }
  function render() {
    for (const enemy of enemies) {
      scene.box(enemy.x, enemy.y, 30, 22, '#74b4ae', 7)
      scene.dot(enemy.x + 9, enemy.y + 9, 2, '#173b3b')
      scene.dot(enemy.x + 21, enemy.y + 9, 2, '#173b3b')
    }
    for (const shot of shots) scene.box(shot.x - 2, shot.y, 4, 13, mint)
    for (const shot of incoming) scene.box(shot.x - 2, shot.y, 4, 11, coral)
    scene.box(ship - 24, 435, 48, 13, gold)
    scene.box(ship - 12, 424, 24, 14, gold)
  }
  caption()
  scene.paint()
}
