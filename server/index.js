/**
 * VIPOS Annotation Tool - Server entry.
 * Serves API and static frontend; supports base path for deployment.
 */

import dotenv from "dotenv";
dotenv.config();

import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import cors from "cors";

import config from "./config.js";
import { createAuthMiddleware } from "./middleware/auth.js";
import { createUploadRouter } from "./routes/upload.js";
import { createAnnotationsRouter } from "./routes/annotations.js";
import { createFilesRouter } from "./routes/files.js";
import { ensureDir } from "./utils/paths.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const basePath = config.basePath ? `/${config.basePath}` : "";

app.use(cors());
app.use(express.json({ limit: "1mb" }));

const auth = createAuthMiddleware(config);
app.post(`${basePath}/api/login`, (req, res) => {
  console.log("✅ LOGIN ROUTE HIT");
  console.log("REQ BODY:", req.body);
  console.log("ENV USER:", JSON.stringify(process.env.AUTH_USERNAME));
  console.log("ENV PASS:", JSON.stringify(process.env.AUTH_PASSWORD));

  const { username, password } = req.body;

  if (
    username === process.env.AUTH_USERNAME &&
    password === process.env.AUTH_PASSWORD
  ) {
    return res.json({ ok: true });
  }

  return res.status(401).json({ error: "Invalid credentials" });
});

// 🔐 Protect everything ELSE
app.use(basePath, auth);

app.use(`${basePath}/api/upload`, createUploadRouter(config));
app.use(`${basePath}/api/annotations`, createAnnotationsRouter(config));
app.use(`${basePath}/api/files`, createFilesRouter(config));

const staticDir = path.resolve(__dirname, "..", "dist");
app.use(basePath, express.static(staticDir, { index: false }));

app.get(`${basePath}/`, (req, res) => {
  res.sendFile(path.join(staticDir, "index.html"));
});

app.get(`${basePath}/*`, (req, res) => {
  res.sendFile(path.join(staticDir, "index.html"));
});

async function start() {
  await ensureDir(path.join(config.dataDir, "images"));
  await ensureDir(path.join(config.dataDir, "masks"));
  await ensureDir(path.join(config.dataDir, "annotations"));

  app.listen(config.port, () => {
    console.log(
      `VIPOS Annotation server running at http://localhost:${config.port}${basePath}`
    );
    console.log(`Data directory: ${config.dataDir}`);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
