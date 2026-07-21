import { createServer } from "node:http";
import "dotenv/config";
import cors from "cors";
import express from "express";
import { Server } from "socket.io";
import { verifyToken } from "./auth/jwt.js";
import { pool } from "./db/pool.js";
import { authRouter } from "./routes/auth.js";
import { leaderboardRouter } from "./routes/leaderboard.js";
import { matchesRouter } from "./routes/matches.js";
import { registerGameRoom } from "./sockets/gameRoom.js";
import { registerMatchmaking } from "./sockets/matchmaking.js";

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;
const corsOrigins = (process.env.CORS_ORIGIN ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({ origin: corsOrigins }));
app.use(express.json());

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", db: "connected" });
  } catch (err) {
    console.error("Health check DB error:", err);
    res.status(500).json({ status: "error", db: "disconnected" });
  }
});

app.use("/api/auth", authRouter);
app.use("/api/matches", matchesRouter);
app.use("/api/leaderboard", leaderboardRouter);

// Express 5 forwards rejected promises from async route handlers here automatically.
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _next: express.NextFunction,
  ) => {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  },
);

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: corsOrigins },
});

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (typeof token !== "string") {
    next(new Error("Missing auth token"));
    return;
  }
  try {
    const payload = verifyToken(token);
    socket.data.user = { id: payload.sub, username: payload.username };
    next();
  } catch {
    next(new Error("Invalid or expired token"));
  }
});

io.on("connection", (socket) => {
  registerMatchmaking(io, socket);
  registerGameRoom(io, socket);
});

httpServer.listen(PORT, () => {
  console.log(`Backend listening on http://localhost:${PORT}`);
});
