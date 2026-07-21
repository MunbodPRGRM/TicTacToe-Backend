import type { Server, Socket } from "socket.io";
import { createPvpMatch } from "../db/queries/matches.js";
import { createEmptyBoard } from "../game/logic.js";
import { queue, rooms, type GameRoom, type RoomPlayer } from "./state.js";

export function registerMatchmaking(io: Server, socket: Socket) {
  const user = socket.data.user as { id: string; username: string };

  socket.on("find_match", () => {
    if (queue.some((entry) => entry.socket.id === socket.id)) return;

    queue.push({ socket, userId: user.id, username: user.username });
    tryMatch(io).catch((err) => console.error("tryMatch failed:", err));
  });

  socket.on("leave_queue", () => {
    removeFromQueue(socket.id);
  });

  socket.on("disconnect", () => {
    removeFromQueue(socket.id);
  });
}

function removeFromQueue(socketId: string) {
  const index = queue.findIndex((entry) => entry.socket.id === socketId);
  if (index !== -1) queue.splice(index, 1);
}

async function tryMatch(io: Server) {
  if (queue.length < 2) return;

  const first = queue.shift()!;
  const second = queue.shift()!;

  const [xEntry, oEntry] =
    Math.random() < 0.5 ? [first, second] : [second, first];

  const playerX: RoomPlayer = {
    socketId: xEntry.socket.id,
    userId: xEntry.userId,
    username: xEntry.username,
  };
  const playerO: RoomPlayer = {
    socketId: oEntry.socket.id,
    userId: oEntry.userId,
    username: oEntry.username,
  };

  // The match row's UUID doubles as the Socket.io room id — one less thing
  // to keep in sync between the DB and in-memory state.
  const match = await createPvpMatch(playerX.userId, playerO.userId);

  const room: GameRoom = {
    id: match.id,
    board: createEmptyBoard(),
    currentTurn: "X",
    moveNumber: 0,
    players: { X: playerX, O: playerO },
  };
  rooms.set(room.id, room);

  xEntry.socket.join(room.id);
  oEntry.socket.join(room.id);

  xEntry.socket.emit("match_found", {
    roomId: room.id,
    symbol: "X",
    opponentUsername: playerO.username,
  });
  oEntry.socket.emit("match_found", {
    roomId: room.id,
    symbol: "O",
    opponentUsername: playerX.username,
  });

  // In case more than 2 players were already waiting.
  await tryMatch(io);
}
