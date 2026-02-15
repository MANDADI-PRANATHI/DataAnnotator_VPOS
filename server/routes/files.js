/**
 * Serve stored files (images, masks) by relative path.
 * Paths must be under data directory; no path traversal.
 */

import path from 'path';
import fs from 'fs-extra';
import { Router } from 'express';
import { resolveDataPath } from '../utils/paths.js';

export function createFilesRouter(config) {
  const { dataDir } = config;
  const router = Router();

  /**
   * GET /api/files?path=images/foo.png
   * Serves the file at dataDir/path with appropriate headers.
   */
  router.get('/', (req, res) => {
    const relativePath = req.query.path;
    if (!relativePath || typeof relativePath !== 'string') {
      return res.status(400).json({ error: 'Query parameter "path" required' });
    }
    try {
      const absolutePath = resolveDataPath(dataDir, relativePath);
      if (!fs.pathExistsSync(absolutePath)) {
        return res.status(404).json({ error: 'File not found' });
      }
      const ext = path.extname(absolutePath).toLowerCase();
      const contentType =
        { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.json': 'application/json' }[ext] ||
        'application/octet-stream';
      res.setHeader('Content-Type', contentType);
      res.sendFile(absolutePath);
    } catch (err) {
      if (err.message && err.message.includes('escape')) {
        return res.status(400).json({ error: 'Invalid path' });
      }
      res.status(500).json({ error: err.message || 'Failed to serve file' });
    }
  });

  return router;
}
