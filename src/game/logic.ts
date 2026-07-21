// Server-authoritative copy of the frontend's game/logic.ts. Deliberately
// duplicated rather than shared via a monorepo package — it's ~20 lines and
// the two projects are intentionally separate services (see CLAUDE.md).
export type Player = "X" | "O";
export type CellValue = Player | null;
export type BoardState = CellValue[];

const WINNING_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
] as const;

export function createEmptyBoard(): BoardState {
  return Array<CellValue>(9).fill(null);
}

export function checkWinner(board: BoardState): Player | null {
  for (const [a, b, c] of WINNING_LINES) {
    const value = board[a];
    if (value && value === board[b] && value === board[c]) {
      return value;
    }
  }
  return null;
}

export function isDraw(board: BoardState): boolean {
  return board.every((cell) => cell !== null) && checkWinner(board) === null;
}
