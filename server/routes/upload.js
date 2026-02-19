import path from "path";
import fs from "fs-extra";
import multer from "multer";
import { Router } from "express";
import { resolveDataPath, getRelativePath } from "../utils/paths.js";

export function createUploadRouter(config) {
  const { dataDir } = config;

  // ✅ TEMP upload location
  const tempDir = path.join(dataDir, "__tmp__");
  fs.ensureDirSync(tempDir);

  const upload = multer({
    dest: tempDir, // ⬅️ always temp
    limits: { fileSize: 50 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      if (/\.(jpg|jpeg|png)$/i.test(file.originalname)) cb(null, true);
      else cb(new Error("Only JPG/PNG allowed"));
    },
  });

  const router = Router();

  router.post("/", upload.single("image"), async (req, res) => {
    try {
      const targetFolder = req.body.targetFolder;
      if (!targetFolder) {
        return res.status(400).json({ error: "targetFolder missing" });
      }

      const targetAbs = resolveDataPath(dataDir, targetFolder);
      // console.log("📂 [UPLOAD] Ensuring directory:", targetAbs);
      await fs.ensureDir(targetAbs);

      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const finalPath = path.join(targetAbs, req.file.originalname);
      // console.log("🚚 [UPLOAD] Moving file to:", finalPath);

      await fs.move(req.file.path, finalPath, { overwrite: true });

      const rel = getRelativePath(dataDir, finalPath);
      res.json({ img_path: rel });

    } catch (err) {
      console.error("Upload error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}
