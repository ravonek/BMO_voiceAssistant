const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
type Cell = '' | 'X' | 'O'

function winner(board: Cell[]): Cell | 'draw' {
  for (const [a, b, c] of lines) {
    if (board[a] && board[a] === board[b] && board[b] === board[c]) return board[a]
  }
  return board.every(Boolean) ? 'draw' : ''
}

function minimax(board: Cell[], mark: 'X' | 'O', depth: number): number {
  const result = winner(board)
  if (result) return result === 'O' ? 10 - depth : result === 'X' ? depth - 10 : 0
  let best = mark === 'O' ? -Infinity : Infinity
  for (let i = 0; i < 9; i++) {
    if (board[i]) continue
    board[i] = mark
    const score = minimax(board, mark === 'O' ? 'X' : 'O', depth + 1)
    board[i] = ''
    best = mark === 'O' ? Math.max(score, best) : Math.min(score, best)
  }
  return best
}

export function setupGame(element: HTMLElement, status: HTMLElement) {
  const board: Cell[] = Array(9).fill('')
  const cells = board.map((_, index) => {
    const cell = document.createElement('button')
    cell.type = 'button'
    cell.addEventListener('click', () => move(index))
    element.append(cell)
    return cell
  })

  function redraw() {
    const result = winner(board)
    status.textContent = result === 'O' ? 'BMO wins.' : result === 'X' ? 'You win.' : result === 'draw' ? 'Draw.' : 'Your turn.'
    cells.forEach((cell, index) => {
      cell.textContent = board[index]
      cell.setAttribute('aria-label', `Row ${Math.floor(index / 3) + 1}, column ${index % 3 + 1}, ${board[index] || 'empty'}`)
      cell.setAttribute('aria-disabled', String(Boolean(result || board[index])))
    })
  }

  function move(index: number) {
    if (board[index] || winner(board)) return
    board[index] = 'X'
    if (!winner(board)) {
      let bestMove = -1
      let bestScore = -Infinity
      board.forEach((cell, i) => {
        if (cell) return
        board[i] = 'O'
        const score = minimax(board, 'X', 1)
        board[i] = ''
        if (score > bestScore) { bestMove = i; bestScore = score }
      })
      board[bestMove] = 'O'
    }
    redraw()
  }

  redraw()
}
