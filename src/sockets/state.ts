import type { Socket } from "socket.io";
import type { BoardState, Player } from "../game/logic.js";

export interface QueuedPlayer {
  socket: Socket;
  userId: string;
  username: string;
}

export interface RoomPlayer {
  socketId: string;
  userId: string;
  username: string;
}

export interface GameRoom {
  id: string; // same UUID as the `matches` row for this game — see matchmaking.ts
  board: BoardState;
  currentTurn: Player;
  moveNumber: number;
  players: Record<Player, RoomPlayer>;
}

// Room/queue state lives in memory; matches.id and moves rows are the
// durable record (Phase 6). If the process restarts mid-game, in-progress
// PvP games are lost — acceptable for this project's scope.
export const queue: QueuedPlayer[] = [];
export const rooms = new Map<string, GameRoom>();
