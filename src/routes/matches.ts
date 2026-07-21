import { Router } from "express";
import { createMatch, getMatchHistory } from "../db/queries/matches.js";
import { verifyJwt } from "../middleware/verifyJwt.js";
import type { MatchWinner } from "../db/types.js";

export const matchesRouter = Router();

const VALID_WINNERS = new Set<MatchWinner>(["x", "o", "draw"]);

// NOTE: only mode "ai" is accepted here. The client reports its own AI-mode
// result, which is fine since there's nothing to cheat (the AI runs the same
// logic either way). PvP results must NEVER be trusted from a client POST —
// those get inserted server-side from the Socket.io game-room handlers in
// Phase 5, where the server itself validated every move.
matchesRouter.post("/", verifyJwt, async (req, res) => {
  const { mode, winner } = req.body ?? {};

  if (mode !== "ai") {
    res.status(400).json({ error: "Only mode 'ai' is supported here" });
    return;
  }
  if (typeof winner !== "string" || !VALID_WINNERS.has(winner as MatchWinner)) {
    res.status(400).json({ error: "winner must be one of 'x', 'o', 'draw'" });
    return;
  }

  const match = await createMatch({
    mode: "ai",
    playerXId: req.user!.id,
    playerOId: null,
    winner: winner as MatchWinner,
  });

  res.status(201).json({ id: match.id });
});

matchesRouter.get("/history", verifyJwt, async (req, res) => {
  const matches = await getMatchHistory(req.user!.id);
  res.json({ matches });
});
