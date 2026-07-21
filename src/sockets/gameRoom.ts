import type { Server, Socket } from "socket.io";
import { finishMatch, insertMove } from "../db/queries/matches.js";
import { checkWinner, isDraw } from "../game/logic.js";
import { rooms } from "./state.js";

interface MakeMovePayload {
  roomId: string;
  cellIndex: number;
}

export function registerGameRoom(io: Server, socket: Socket) {
  socket.on("make_move", (payload: MakeMovePayload) => {
    const roomId = payload?.roomId;
    const cellIndex = payload?.cellIndex;
    if (typeof roomId !== "string" || !Number.isInteger(cellIndex)) return;
    if (cellIndex < 0 || cellIndex > 8) return;

    const room = rooms.get(roomId);
    if (!room) return;

    const symbol =
      room.players.X.socketId === socket.id
        ? "X"
        : room.players.O.socketId === socket.id
          ? "O"
          : null;
    if (!symbol) return; // this socket isn't a player in this room
    if (room.currentTurn !== symbol) return; // not their turn
    if (room.board[cellIndex] !== null) return; // cell already taken

    room.board[cellIndex] = symbol;
    room.moveNumber += 1;
    const winner = checkWinner(room.board);
    const draw = !winner && isDraw(room.board);
    room.currentTurn = symbol === "X" ? "O" : "X";

    // Broadcast immediately — don't make the real-time update wait on a DB
    // round trip. Persistence happens in the background.
    io.to(roomId).emit("move_made", {
      cellIndex,
      player: symbol,
      board: room.board,
      nextPlayer: room.currentTurn,
    });

    insertMove({
      matchId: roomId,
      player: symbol.toLowerCase() as "x" | "o",
      cellIndex,
      moveNumber: room.moveNumber,
    }).catch((err) => console.error("insertMove failed:", err));

    if (winner || draw) {
      const result = winner ? (winner.toLowerCase() as "x" | "o") : "draw";
      io.to(roomId).emit("game_over", { winner: result });
      rooms.delete(roomId);

      finishMatch(roomId, result).catch((err) =>
        console.error("finishMatch failed:", err),
      );
    }
  });

  socket.on("disconnect", () => {
    for (const [roomId, room] of rooms.entries()) {
      const isPlayerX = room.players.X.socketId === socket.id;
      const isPlayerO = room.players.O.socketId === socket.id;
      if (!isPlayerX && !isPlayerO) continue;

      const winnerByForfeit = isPlayerX ? "o" : "x";
      io.to(roomId).emit("game_over", {
        winner: winnerByForfeit,
        reason: "opponent_disconnected",
      });
      rooms.delete(roomId);

      finishMatch(roomId, winnerByForfeit).catch((err) =>
        console.error("finishMatch (forfeit) failed:", err),
      );
    }
  });
}
