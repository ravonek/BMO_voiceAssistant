import { bmoSays, chess, memory, ticTacToe, tilePuzzle, type GameContext } from './arcade-puzzles'
import { breakout, flappy, invaders, pong, snake } from './arcade-action'

export const arcade = {
  'tic-tac-toe': ticTacToe,
  pong,
  snake,
  breakout,
  memory,
  '2048': tilePuzzle,
  'bmo-says': bmoSays,
  flappy,
  invaders,
  chess,
} satisfies Record<string, (context: GameContext) => void>
