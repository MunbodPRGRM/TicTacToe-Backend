import bcrypt from "bcryptjs";
import { Router } from "express";
import { signToken } from "../auth/jwt.js";
import {
  createUser,
  findUserById,
  findUserByUsername,
} from "../db/queries/users.js";
import { verifyJwt } from "../middleware/verifyJwt.js";

export const authRouter = Router();

const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,20}$/;

function isValidUsername(value: unknown): value is string {
  return typeof value === "string" && USERNAME_PATTERN.test(value);
}

function isValidPassword(value: unknown): value is string {
  return typeof value === "string" && value.length >= 6;
}

authRouter.post("/register", async (req, res) => {
  const { username, password } = req.body ?? {};

  if (!isValidUsername(username)) {
    res.status(400).json({
      error:
        "Username must be 3-20 characters: letters, numbers, underscore only",
    });
    return;
  }
  if (!isValidPassword(password)) {
    res.status(400).json({ error: "Password must be at least 6 characters" });
    return;
  }

  const existing = await findUserByUsername(username);
  if (existing) {
    res.status(409).json({ error: "Username already taken" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await createUser(username, passwordHash);
  const token = signToken({ sub: user.id, username: user.username });

  res
    .status(201)
    .json({ token, user: { id: user.id, username: user.username } });
});

authRouter.post("/login", async (req, res) => {
  const { username, password } = req.body ?? {};

  if (typeof username !== "string" || typeof password !== "string") {
    res.status(400).json({ error: "Username and password are required" });
    return;
  }

  const user = await findUserByUsername(username);
  if (!user) {
    res.status(401).json({ error: "Invalid username or password" });
    return;
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    res.status(401).json({ error: "Invalid username or password" });
    return;
  }

  const token = signToken({ sub: user.id, username: user.username });
  res.json({ token, user: { id: user.id, username: user.username } });
});

authRouter.get("/me", verifyJwt, async (req, res) => {
  const user = await findUserById(req.user!.id);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({
    user: {
      id: user.id,
      username: user.username,
      created_at: user.created_at,
    },
  });
});
