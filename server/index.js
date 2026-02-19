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
import { createFoldersRouter } from "./routes/folders.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.set("etag", false);
const basePath = config.basePath ? `/${config.basePath}` : "";

app.use(cors());
app.use(express.json({ limit: "1mb" }));
// 🚫 Disable caching for API routes
app.use((req, res, next) => {
  if (req.path.includes("/api/")) {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.setHeader("Surrogate-Control", "no-store");
  }
  next();
});


// ---------------------------------------------------------
// 1️⃣ PUBLIC ROUTES & STATIC FILES
// ---------------------------------------------------------

const staticDir = path.resolve(__dirname, "..", "dist");

// Serve static files (JS, CSS, Images, etc.) - PUBLIC
app.use(basePath, express.static(staticDir, { index: false }));

// Serve Index HTML for root - PUBLIC
app.get(`${basePath}/`, (req, res) => {
  res.sendFile(path.join(staticDir, "index.html"));
});

// Login Endpoint - PUBLIC
app.post(`${basePath}/api/login`, (req, res) => {
  const { username, password } = req.body;

  // Ensure string comparison with trim
  if (
    String(username).trim() === String(process.env.AUTH_USERNAME).trim() &&
    String(password).trim() === String(process.env.AUTH_PASSWORD).trim()
  ) {
    return res.json({ ok: true });
  }

  return res.status(401).json({ error: "Invalid credentials" });
});


// ---------------------------------------------------------
// 2️⃣ AUTHENTICATION & PROTECTED API
// ---------------------------------------------------------

const auth = createAuthMiddleware(config);

// 🔐 Protect only /api routes
// This MUST come after /api/login so login isn't blocked
app.use(`${basePath}/api`, auth);

// Protected API Routes
app.use(`${basePath}/api/upload`, createUploadRouter(config));
app.use(`${basePath}/api/annotations`, createAnnotationsRouter(config));
app.use(`${basePath}/api/files`, createFilesRouter(config));
app.use(`${basePath}/api/folders`, createFoldersRouter(config));

// 🛡️ API 404 Handler: Catch invalid API routes
app.use(`${basePath}/api`, (req, res) => {
  res.status(404).json({ error: "API route not found" });
});


// ---------------------------------------------------------
// 3️⃣ SPA FALLBACK
// ---------------------------------------------------------

// Handle client-side routing (catch-all) - PUBLIC
app.get(`${basePath}/*`, (req, res) => {
  res.sendFile(path.join(staticDir, "index.html"));
});

async function start() {
  app.listen(config.port, () => {
    console.log(
      `VIPOS Annotation server running at http://localhost:${config.port}${basePath}`
    );
    console.log(`Data directory: ${config.dataDir}`);
  });
}

// 🛡️ Global Error Handlers to prevent silent crashes
process.on('unhandledRejection', (reason, p) => {
  console.error('❌ Unhandled Rejection at:', p, 'reason:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('❌ Uncaught Exception:', err);
  // Optional: process.exit(1) if state is corrupt, but we want resilience.
});

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
