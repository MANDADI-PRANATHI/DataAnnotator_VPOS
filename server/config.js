/**
 * Server configuration for VIPOS annotation tool.
 * Load from environment; safe defaults for local and deployed use.
 */
import dotenv from "dotenv";
dotenv.config(); // ✅ LOAD ENV FIRST

import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

export default {
  port: parseInt(process.env.PORT || '3000', 10),
  /** Base URL path. Use "/" or leave empty for local (root). Use "shri/vipos" for college server. */
  basePath: (() => {
    const p = process.env.BASE_PATH ?? 'shri/vipos';
    const trimmed = String(p).replace(/^\/+|\/+$/g, '');
    return trimmed === '' || p === '/' ? '' : trimmed;
  })(),
  /** Absolute path to data directory */
  dataDir: path.isAbsolute(process.env.DATA_DIR || "")
  ? process.env.DATA_DIR
  : path.resolve(rootDir, process.env.DATA_DIR || "data"),

  /** Enable Basic Auth when both username and password are set */
  auth: {
    username: process.env.AUTH_USERNAME || '',
    password: process.env.AUTH_PASSWORD || '',
  },
  rootDir,
};
