const path = require("node:path");
const express = require("express");
const { migrate } = require("./db");
const { login, logout, requireLogin } = require("./auth");
const { router } = require("./api");

const publicDir = path.join(__dirname, "..", "public");
const app = express();
app.disable("x-powered-by");
app.set("trust proxy", "loopback");

app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin",
    "Cache-Control": "no-cache",
  });
  next();
});

// Only what the login page needs is reachable without signing in.
app.get(["/login.html", "/styles.css", "/ui.css"], (req, res) => res.sendFile(path.join(publicDir, req.path)));
app.post("/login", express.urlencoded({ extended: false, limit: "10kb" }), login);
app.post("/logout", logout);
app.use(requireLogin);

app.use("/api", express.json({ limit: "2mb" }), router);
app.use(express.static(publicDir));

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  return res.status(status).json({ error: status >= 500 ? "Something went wrong on the server." : error.message });
});

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "127.0.0.1";

migrate()
  .then(() => app.listen(port, host, () => console.log(`Invoice Studio running at http://${host}:${port}`)))
  .catch((error) => {
    console.error("Could not start:", error.message);
    process.exit(1);
  });
