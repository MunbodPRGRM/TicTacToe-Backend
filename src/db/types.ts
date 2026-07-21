export interface User {
  id: string;
  username: string;
  password_hash: string;
  created_at: Date;
}

export interface PublicUser {
  id: string;
  username: string;
}

export type MatchMode = "pvp" | "ai";
export type MatchWinner = "x" | "o" | "draw";

export interface Match {
  id: string;
  mode: MatchMode;
  player_x_id: string;
  player_o_id: string | null;
  winner: MatchWinner | null;
  started_at: Date;
  finished_at: Date | null;
}
