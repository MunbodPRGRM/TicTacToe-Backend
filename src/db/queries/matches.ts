import { pool } from "../pool.js";
import type { Match, MatchMode, MatchWinner } from "../types.js";

/** Used by the AI-mode route, where the whole game already happened
 * client-side and we log the finished result in one shot. */
export async function createMatch(params: {
  mode: MatchMode;
  playerXId: string;
  playerOId: string | null;
  winner: MatchWinner;
}): Promise<Match> {
  const { mode, playerXId, playerOId, winner } = params;
  const result = await pool.query<Match>(
    `INSERT INTO matches (mode, player_x_id, player_o_id, winner, finished_at)
     VALUES ($1, $2, $3, $4, now())
     RETURNING *`,
    [mode, playerXId, playerOId, winner],
  );
  return result.rows[0];
}

/** Used by Socket.io matchmaking: the match starts before anyone has won —
 * winner/finished_at stay NULL until finishMatch() is called. The returned
 * row's `id` doubles as the Socket.io room id. */
export async function createPvpMatch(
  playerXId: string,
  playerOId: string,
): Promise<Match> {
  const result = await pool.query<Match>(
    `INSERT INTO matches (mode, player_x_id, player_o_id)
     VALUES ('pvp', $1, $2)
     RETURNING *`,
    [playerXId, playerOId],
  );
  return result.rows[0];
}

export async function finishMatch(
  matchId: string,
  winner: MatchWinner,
): Promise<Match> {
  const result = await pool.query<Match>(
    `UPDATE matches SET winner = $2, finished_at = now()
     WHERE id = $1
     RETURNING *`,
    [matchId, winner],
  );
  return result.rows[0];
}

export async function insertMove(params: {
  matchId: string;
  player: "x" | "o";
  cellIndex: number;
  moveNumber: number;
}): Promise<void> {
  await pool.query(
    `INSERT INTO moves (match_id, player, cell_index, move_number)
     VALUES ($1, $2, $3, $4)`,
    [params.matchId, params.player, params.cellIndex, params.moveNumber],
  );
}

export interface MatchHistoryRow {
  id: string;
  mode: MatchMode;
  winner: MatchWinner;
  finished_at: Date;
  my_symbol: "x" | "o";
  opponent_username: string;
}

export async function getMatchHistory(
  userId: string,
): Promise<MatchHistoryRow[]> {
  const result = await pool.query<MatchHistoryRow>(
    `SELECT
       m.id,
       m.mode,
       m.winner,
       m.finished_at,
       CASE WHEN m.player_x_id = $1 THEN 'x' ELSE 'o' END AS my_symbol,
       CASE
         WHEN m.mode = 'ai' THEN 'AI'
         WHEN m.player_x_id = $1 THEN ou.username
         ELSE xu.username
       END AS opponent_username
     FROM matches m
     LEFT JOIN users xu ON xu.id = m.player_x_id
     LEFT JOIN users ou ON ou.id = m.player_o_id
     WHERE (m.player_x_id = $1 OR m.player_o_id = $1)
       AND m.finished_at IS NOT NULL
     ORDER BY m.finished_at DESC
     LIMIT 50`,
    [userId],
  );
  return result.rows;
}

export interface LeaderboardRow {
  username: string;
  wins: number;
  losses: number;
  draws: number;
  total_games: number;
}

/** Ranks by PvP results only — AI-mode wins aren't a fair cross-user
 * comparison (difficulty isn't tracked), so they're excluded here. */
export async function getLeaderboard(): Promise<LeaderboardRow[]> {
  const result = await pool.query<LeaderboardRow>(`
    WITH player_results AS (
      SELECT
        m.player_x_id AS user_id,
        CASE WHEN m.winner = 'x' THEN 1 ELSE 0 END AS win,
        CASE WHEN m.winner = 'o' THEN 1 ELSE 0 END AS loss,
        CASE WHEN m.winner = 'draw' THEN 1 ELSE 0 END AS draw
      FROM matches m
      WHERE m.mode = 'pvp' AND m.finished_at IS NOT NULL

      UNION ALL

      SELECT
        m.player_o_id AS user_id,
        CASE WHEN m.winner = 'o' THEN 1 ELSE 0 END AS win,
        CASE WHEN m.winner = 'x' THEN 1 ELSE 0 END AS loss,
        CASE WHEN m.winner = 'draw' THEN 1 ELSE 0 END AS draw
      FROM matches m
      WHERE m.mode = 'pvp' AND m.finished_at IS NOT NULL
    )
    SELECT
      u.username,
      COALESCE(SUM(pr.win), 0)::int AS wins,
      COALESCE(SUM(pr.loss), 0)::int AS losses,
      COALESCE(SUM(pr.draw), 0)::int AS draws,
      COALESCE(SUM(pr.win + pr.loss + pr.draw), 0)::int AS total_games
    FROM users u
    JOIN player_results pr ON pr.user_id = u.id
    GROUP BY u.id, u.username
    ORDER BY wins DESC, total_games DESC
    LIMIT 50
  `);
  return result.rows;
}
