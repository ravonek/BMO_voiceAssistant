import { Chess, type Square, type Move } from 'chess.js'
import { setupGame } from './game'

export type GameContext = {
  screen: HTMLElement
  status: HTMLElement
  signal: AbortSignal
}

export function gameButton(parent: HTMLElement, label: string, action: () => void) {
  const button = document.createElement('button')
  button.className = 'button small'
  button.type = 'button'
  button.textContent = label
  button.onclick = action
  parent.append(button)
  return button
}

export function controls(screen: HTMLElement) {
  const container = document.createElement('div')
  container.className = 'arcade-buttons'
  screen.append(container)
  return container
}

export type Direction = 'ArrowLeft' | 'ArrowUp' | 'ArrowDown' | 'ArrowRight'
export const directions: Direction[] = ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight']

export function bindArrows(screen: HTMLElement, move: (direction: Direction) => void, signal: AbortSignal) {
  screen.addEventListener('keydown', event => {
    if (!directions.includes(event.key as Direction) || event.target instanceof HTMLSelectElement) return
    event.preventDefault()
    move(event.key as Direction)
  }, { signal })
}

export function swipes(element: HTMLElement, move: (direction: Direction) => void) {
  let start: { x: number, y: number, id: number } | undefined
  element.onpointerdown = event => {
    if (!event.isPrimary) return
    start = { x: event.clientX, y: event.clientY, id: event.pointerId }
    element.setPointerCapture(event.pointerId)
  }
  element.onpointercancel = () => { start = undefined }
  element.onpointerup = event => {
    if (start?.id !== event.pointerId) return
    const x = event.clientX - start.x
    const y = event.clientY - start.y
    start = undefined
    if (Math.max(Math.abs(x), Math.abs(y)) < 17) return
    move(Math.abs(x) >= Math.abs(y) ? x < 0 ? 'ArrowLeft' : 'ArrowRight' : y < 0 ? 'ArrowUp' : 'ArrowDown')
  }
}

export function directionButtons(parent: HTMLElement, move: (direction: Direction) => void, available = directions) {
  const arrows = ['←', '↑', '↓', '→']
  for (const direction of available) {
    const button = gameButton(parent, arrows[directions.indexOf(direction)], () => move(direction))
    button.setAttribute('aria-label', direction.replace('Arrow', 'Move '))
  }
}

function grid(screen: HTMLElement, label: string, columns: number, className: string, select: (index: number) => void) {
  const board = document.createElement('div')
  board.className = `arcade-grid ${className}`
  board.style.setProperty('--cols', String(columns))
  board.setAttribute('role', 'group')
  board.setAttribute('aria-label', label)
  screen.append(board)
  const cells = Array.from({ length: columns ** 2 }, (_, index) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.onclick = () => select(index)
    board.append(button)
    return button
  })
  return { board, cells }
}

function schedule(signal: AbortSignal, callback: () => void, delay: number) {
  const cancel = () => window.clearTimeout(timer)
  const timer = window.setTimeout(() => {
    signal.removeEventListener('abort', cancel)
    callback()
  }, delay)
  signal.addEventListener('abort', cancel, { once: true })
}

export function ticTacToe({ screen, status }: GameContext) {
  const board = document.createElement('div')
  board.className = 'board'
  board.id = 'board'
  board.setAttribute('aria-label', 'Tic-tac-toe board')
  screen.append(board)
  // A new board is mounted on restart, including a fresh minimax state.
  setupGame(board, status)
}

export function memory({ screen, status, signal }: GameContext) {
  const symbols = ['●', '▲', '■', '◆', '★', '✚', '☾', '⬢']
  const order = [...symbols, ...symbols]
  for (let index = order.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1))
    ;[order[index], order[other]] = [order[other], order[index]]
  }
  const matched = new Set<number>()
  let flipped: number[] = []
  let moves = 0
  let locked = false
  const { cells } = grid(screen, 'Memory cards', 4, 'memory', flip)
  function draw() {
    status.textContent = matched.size === 16 ? `All eight pairs in ${moves} moves!` : `Pairs ${matched.size / 2} of 8 · Moves ${moves}`
    cells.forEach((cell, index) => {
      const shown = matched.has(index) || flipped.includes(index)
      cell.textContent = shown ? order[index] : '·'
      cell.disabled = matched.has(index)
      cell.setAttribute('aria-pressed', String(shown))
      cell.setAttribute('aria-label', shown ? `Card ${index + 1}: ${order[index]}` : `Reveal card ${index + 1}`)
    })
  }
  function flip(index: number) {
    if (locked || flipped.includes(index) || matched.has(index)) return
    flipped.push(index)
    if (flipped.length === 2) {
      moves++
      const [first, second] = flipped
      if (order[first] === order[second]) {
        matched.add(first)
        matched.add(second)
        flipped = []
      } else {
        locked = true
        schedule(signal, () => { flipped = []; locked = false; draw() }, 750)
      }
    }
    draw()
  }
  draw()
}

export function tilePuzzle({ screen, status, signal }: GameContext) {
  let values = Array<number>(16).fill(0)
  let score = 0
  let previous: { values: number[], score: number } | undefined
  let finished = false
  const { board, cells } = grid(screen, '2048 board', 4, 'tiles', () => {})
  cells.forEach(cell => { cell.tabIndex = -1 })
  const arrows = controls(screen)
  directionButtons(arrows, move)
  const undo = gameButton(arrows, 'Undo', () => {
    if (!previous) return
    values = previous.values
    score = previous.score
    previous = undefined
    finished = false
    draw()
  })
  swipes(board, move)
  bindArrows(screen, move, signal)
  function spawn() {
    const empty = values.map((value, index) => value ? -1 : index).filter(index => index >= 0)
    if (empty.length) values[empty[Math.floor(Math.random() * empty.length)]] = Math.random() < .1 ? 4 : 2
  }
  function draw() {
    for (const [index, value] of values.entries()) {
      const cell = cells[index]
      cell.textContent = value ? String(value) : ' '
      cell.dataset.value = String(value)
      cell.toggleAttribute('data-gold', value >= 32)
      cell.setAttribute('aria-label', `Tile ${index + 1}: ${value || 'empty'}`)
    }
    undo.disabled = !previous
    status.textContent = `${finished ? Math.max(...values) >= 2048 ? 'You reached 2048! · ' : 'No moves left · ' : ''}Score ${score} · Best tile ${Math.max(...values)}`
  }
  function move(direction: Direction) {
    if (finished) return
    const old = [...values]
    const oldScore = score
    const vertical = direction === 'ArrowUp' || direction === 'ArrowDown'
    const reverse = direction === 'ArrowRight' || direction === 'ArrowDown'
    for (let line = 0; line < 4; line++) {
      const indices = [0, 1, 2, 3].map(cell => vertical ? 4 * cell + line : 4 * line + cell)
      if (reverse) indices.reverse()
      const occupied = indices.map(index => old[index]).filter(Boolean)
      const merged: number[] = []
      for (let index = 0; index < occupied.length; index++) {
        if (occupied[index] === occupied[index + 1]) {
          const tile = occupied[index] * 2
          merged.push(tile)
          score += tile
          index++
        } else merged.push(occupied[index])
      }
      indices.forEach((index, offset) => { values[index] = merged[offset] ?? 0 })
    }
    if (values.every((value, index) => old[index] === value)) return
    previous = { values: old, score: oldScore }
    spawn()
    finished = values.includes(2048) || !values.some((value, index) => !value ||
      (index % 4 < 3 && values[index + 1] === value) || (index < 12 && values[index + 4] === value))
    draw()
  }
  spawn()
  spawn()
  draw()
}

export function bmoSays({ screen, status, signal }: GameContext) {
  const { cells } = grid(screen, 'BMO Says pads', 2, 'says', press)
  const pads = [
    ['Triangle', '▲', '#a33b4c', '#ff9c9c'],
    ['Circle', '●', '#3a619c', '#92c9ff'],
    ['Square', '■', '#327447', '#8fe5ad'],
    ['Star', '★', '#886719', '#ffe083'],
  ]
  cells.forEach((cell, index) => {
    const [label, symbol, color, active] = pads[index]
    cell.setAttribute('aria-label', label)
    cell.textContent = symbol
    cell.style.setProperty('--pad', color)
    cell.style.setProperty('--lit', active)
  })
  const sequence: number[] = []
  let phase: 'ready' | 'show' | 'repeat' | 'finished' = 'ready'
  let input = 0
  const start = gameButton(controls(screen), 'Start sequence', nextRound)
  status.textContent = 'Start and watch the pads light up.'
  function flash(index: number, duration: number) {
    cells[index].setAttribute('data-lit', '')
    schedule(signal, () => cells[index].removeAttribute('data-lit'), duration)
  }
  function nextRound() {
    start.hidden = true
    phase = 'show'
    sequence.push(Math.floor(Math.random() * 4))
    input = 0
    status.textContent = `Round ${sequence.length} · Watch the pattern`
    const period = Math.max(280, 520 - (sequence.length - 1) * 15)
    sequence.forEach((index, order) => schedule(signal, () => flash(index, period * .62), 450 + period * order))
    schedule(signal, () => {
      phase = 'repeat'
      status.textContent = `Round ${sequence.length} · Repeat the pattern`
    }, 450 + period * sequence.length)
  }
  function press(index: number) {
    if (phase !== 'repeat') return
    flash(index, 220)
    if (index !== sequence[input]) {
      phase = 'finished'
      status.textContent = `Missed on round ${sequence.length} · Cleared ${sequence.length - 1}`
      return
    }
    input++
    if (input === sequence.length) {
      phase = 'show'
      status.textContent = 'Correct! Next round…'
      schedule(signal, nextRound, 550)
    }
  }
}

const pieces = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
const glyphs = { w: '♙♘♗♖♕♔', b: '♟♞♝♜♛♚' }
const pieceValues = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 }

export function chess({ screen, status, signal }: GameContext) {
  let game = new Chess()
  let selected: Square | undefined
  let waiting = false
  let mode = 'computer'
  let generation = 0
  const moves = controls(screen)
  const opponent = document.createElement('select')
  opponent.setAttribute('aria-label', 'Chess opponent')
  opponent.add(new Option('Play against BMO', 'computer'))
  opponent.add(new Option('Two players', 'local'))
  moves.append(opponent)
  const promotion = document.createElement('select')
  promotion.setAttribute('aria-label', 'Promote pawn to')
  promotion.add(new Option('Promote to queen', 'q'))
  promotion.add(new Option('Promote to rook', 'r'))
  promotion.add(new Option('Promote to bishop', 'b'))
  promotion.add(new Option('Promote to knight', 'n'))
  moves.append(promotion)
  const { cells } = grid(screen, 'Chess board', 8, 'chess', play)
  opponent.onchange = () => {
    game = new Chess()
    selected = undefined
    waiting = false
    mode = opponent.value
    generation++
    draw()
  }
  function draw() {
    const legal = selected ? game.moves({ square: selected, verbose: true }) : []
    game.board().flat().forEach((piece, index) => {
      const cell = cells[index]
      const square = squareAt(index)
      cell.textContent = piece ? glyphs[piece.color][Object.keys(pieces).indexOf(piece.type)] : ''
      cell.setAttribute('aria-label', `${square}${piece ? `, ${piece.color === 'w' ? 'white' : 'black'} ${pieces[piece.type]}` : ''}`)
      cell.toggleAttribute('data-dark', (index + Math.floor(index / 8)) % 2 === 1)
      cell.toggleAttribute('data-legal', legal.some(move => move.to === square))
      cell.setAttribute('aria-pressed', String(square === selected))
    })
    const color = game.turn() === 'w' ? 'White' : 'Black'
    status.textContent = game.isCheckmate() ? `Checkmate · ${color === 'White' ? 'Black' : 'White'} wins`
      : game.isDraw() ? 'Draw' : waiting ? 'BMO is thinking…' : `${color} to move${game.isCheck() ? ' · Check' : ''}`
  }
  function squareAt(index: number) {
    return `${'abcdefgh'[index % 8]}${8 - Math.floor(index / 8)}` as Square
  }
  function play(index: number) {
    if (waiting || game.isGameOver()) return
    const square = squareAt(index)
    if (game.get(square)?.color === game.turn()) {
      selected = selected === square ? undefined : square
    } else if (selected) {
      const move = game.moves({ square: selected, verbose: true }).find(item =>
        item.to === square && (!item.promotion || item.promotion === promotion.value))
      if (move) {
        game.move(move)
        selected = undefined
        if (mode === 'computer' && !game.isGameOver()) {
          waiting = true
          const current = generation
          schedule(signal, () => {
            if (current !== generation) return
            const reply = computerMove(game)
            if (reply) game.move(reply)
            waiting = false
            draw()
          }, 180)
        }
      }
    }
    draw()
  }
  draw()
}

function computerMove(game: Chess) {
  let best: Move | undefined
  let bestScore = -Infinity
  for (const move of game.moves({ verbose: true })) {
    game.move(move)
    let score = game.isCheckmate() ? 100000 : game.isDraw() ? 0 : Infinity
    if (!game.isGameOver()) {
      for (const reply of game.moves({ verbose: true })) {
        game.move(reply)
        const material = game.board().flat().reduce((sum, piece) => sum + (piece ? pieceValues[piece.type] * (piece.color === 'b' ? 1 : -1) : 0), 0)
        score = Math.min(score, game.isCheckmate() ? -100000 : game.isDraw() ? 0 : material)
        game.undo()
      }
    }
    game.undo()
    score += Math.random() * 3
    if (score > bestScore) { best = move; bestScore = score }
  }
  return best
}
