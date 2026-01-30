/**
 * Image upload route.
 * Saves uploaded image to data/images/ and returns the relative path.
 */

import path from 'path';
import { Router } from 'express';
import multer from 'multer';
import { ensureDir, getRelativePath } from '../utils/paths.js';

export function createUploadRouter(config) {
  const { dataDir } = config;
  const imagesDir = path.join(dataDir, 'images');

  const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
      try {
        await ensureDir(imagesDir);
        cb(null, imagesDir);
      } catch (err) {
        cb(err);
      }
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname) || '.png';
      const base = path.basename(file.originalname, ext).replace(/\s+/g, '_') || 'image';
      const unique = `${base}_${Date.now()}${ext}`;
      cb(null, unique);
    },
  });

  const upload = multer({
    storage,
    limits: { fileSize: 50 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      const allowed = /\.(jpg|jpeg|png)$/i.test(file.originalname);
      if (allowed) cb(null, true);
      else cb(new Error('Only JPG and PNG images are allowed'));
    },
  });

  const router = Router();

  router.post('/', upload.single('image'), (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded' });
    }
    const relativePath = getRelativePath(dataDir, req.file.path);
    res.json({ img_path: relativePath });
  });

  return router;
}
