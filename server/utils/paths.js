/**
 * Safe path resolution for data directory.
 * Ensures all file operations stay within DATA_DIR to prevent path traversal.
 */

import path from 'path';
import fs from 'fs-extra';

/**
 * Resolve a relative path under dataDir. Throws if path escapes.
 * @param {string} dataDir - Absolute data directory
 * @param {string} relativePath - Path relative to dataDir (e.g. "images/foo.png")
 * @returns {string} Absolute path
 */
export function resolveDataPath(dataDir, relativePath) {
  const normalized = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, '');
  const absolute = path.resolve(dataDir, normalized);
  if (!absolute.startsWith(path.resolve(dataDir))) {
    throw new Error('Invalid path: cannot escape data directory');
  }
  return absolute;
}

/**
 * Ensure directory exists; create if needed.
 * @param {string} dirPath - Absolute directory path
 */
export async function ensureDir(dirPath) {
  await fs.ensureDir(dirPath);
}

/**
 * Get relative path from dataDir to fullPath (for JSON storage).
 * @param {string} dataDir - Absolute data directory
 * @param {string} fullPath - Absolute path to file
 * @returns {string} Path relative to dataDir
 */
export function getRelativePath(dataDir, fullPath) {
  return path.relative(dataDir, fullPath).replace(/\\/g, '/');
}
