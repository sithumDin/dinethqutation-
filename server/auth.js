const crypto = require("node:crypto");

const COOKIE = "session";
const LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;

const { APP_PASSWORD, SESSION_SECRET } = process.env;
// DISABLE_LOGIN=true lets anyone who can reach the site read and change everything.
const disabled = process.env.DISABLE_LOGIN === "true";
if (disabled) console.warn("Login is DISABLED: anyone who can reach this site has full access.");
if (!disabled && (!APP_PASSWORD || APP_PASSWORD.length < 8)) throw new Error("Set APP_PASSWORD (at least 8 characters) in .env");
if (!disabled && (!SESSION_SECRET || SESSION_SECRET.length < 32)) throw new Error("Set SESSION_SECRET (at least 32 characters) in .env");

const failures = new Map();

// The password is part of the key, so changing it signs everyone out.
function sign(value) {
  return crypto.createHmac("sha256", `${SESSION_SECRET}:${APP_PASSWORD}`).update(value).digest("base64url");
}

function safeEqual(a, b) {
  const digest = (value) => crypto.createHash("sha256").update(value).digest();
  return crypto.timingSafeEqual(digest(a), digest(b));
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
  };
}

function isSignedIn(req) {
  const cookie = (req.headers.cookie || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE}=`));
  if (!cookie) return false;
  const [expires, signature] = cookie.slice(COOKIE.length + 1).split(".");
  return Boolean(signature) && safeEqual(signature, sign(expires)) && Number(expires) > Date.now();
}

function login(req, res) {
  if (disabled) return res.redirect(303, "/");
  const now = Date.now();
  let record = failures.get(req.ip);
  if (!record || record.resetAt < now) record = { count: 0, resetAt: now + WINDOW_MS };
  if (record.count >= MAX_FAILURES) return res.redirect(303, "/login.html?error=locked");

  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!safeEqual(password, APP_PASSWORD)) {
    record.count += 1;
    failures.set(req.ip, record);
    return res.redirect(303, "/login.html?error=wrong");
  }

  failures.delete(req.ip);
  const expires = String(now + LIFETIME_MS);
  res.cookie(COOKIE, `${expires}.${sign(expires)}`, { ...cookieOptions(), maxAge: LIFETIME_MS });
  return res.redirect(303, "/");
}

function logout(req, res) {
  res.clearCookie(COOKIE, cookieOptions());
  res.redirect(303, disabled ? "/" : "/login.html");
}

function requireLogin(req, res, next) {
  if (disabled || isSignedIn(req)) return next();
  if (req.path.startsWith("/api/")) return res.status(401).json({ error: "Please sign in again." });
  return res.redirect("/login.html");
}

module.exports = { login, logout, requireLogin };
