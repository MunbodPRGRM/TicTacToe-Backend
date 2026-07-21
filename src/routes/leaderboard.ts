import { Router } from "express";
import { getLeaderboard } from "../db/queries/matches.js";
import { verifyJwt } from "../middleware/verifyJwt.js";

export const leaderboardRouter = Router();

leaderboardRouter.get("/", verifyJwt, async (_req, res) => {
  const leaderboard = await getLeaderboard();
  res.json({ leaderboard });
});
