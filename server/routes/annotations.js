/**
 * Annotation routes: save/load JSON, save mask, list annotations.
 */

import path from "path";
import fs from "fs-extra";
import { Router } from "express";
import multer from "multer";
import { ensureDir, resolveDataPath, getRelativePath } from "../utils/paths.js";

export function createAnnotationsRouter(config) {
  const { dataDir } = config;
  const router = Router();
  const masksDir = path.join(dataDir, "masks");
  const imagesDir = path.join(dataDir, "images");
  const annotationsDir = path.join(dataDir, "annotations");

  const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
      try {
        if (file.fieldname === "image") {
          await ensureDir(imagesDir);
          cb(null, imagesDir);
        } else if (file.fieldname === "mask") {
          await ensureDir(masksDir);
          cb(null, masksDir);
        } else {
          cb(new Error("Unknown upload field"));
        }
      } catch (err) {
        cb(err);
      }
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname) || ".png";
      const base = path.basename(file.originalname, ext).replace(/\s+/g, "_");
      cb(null, `${base}_${Date.now()}${ext}`);
    },
  });

  const upload = multer({
    storage,
    limits: { fileSize: 50 * 1024 * 1024 },
  });

  /* const maskStorage = multer.diskStorage({
    destination: async (req, file, cb) => {
      try {
        await ensureDir(masksDir);
        cb(null, masksDir);
      } catch (err) {
        cb(err);
      }
    },
    filename: (req, file, cb) => {
      let name = req.body.mask_filename;
      if (!name) {
        try {
          const ann = req.body.annotation
            ? JSON.parse(req.body.annotation)
            : {};
          const base = path.basename(
            ann.img_path || "",
            path.extname(ann.img_path || "")
          );
          name = base ? `${base}.png` : `mask_${Date.now()}.png`;
        } catch {
          name = `mask_${Date.now()}.png`;
        }
      }
      cb(null, path.basename(name));
    },
  }); */

  /* router.post("/", upload.fields([
    { name: "image", maxCount: 1 },
    { name: "mask", maxCount: 1 },
  ]), async (req, res) => {
    try {
      const annotation = req.body.annotation
        ? JSON.parse(req.body.annotation)
        : null;
      if (
        !annotation ||
        !annotation.img_path ||
        !Array.isArray(annotation.spots) ||
        annotation.spots.length === 0
      ) {
        return res.status(400).json({
          error: "Invalid annotation: need img_path and at least one spot",
        });
      }
      let maskPath = annotation.mask_path;
      if (req.file) {
        maskPath = getRelativePath(dataDir, req.file.path);
        annotation.mask_path = maskPath;
      } else if (!maskPath) {
        return res
          .status(400)
          .json({ error: "Mask file or mask_path required" });
      }
      const base = path.basename(
        annotation.img_path,
        path.extname(annotation.img_path)
      );
      const jsonPath = resolveDataPath(
        dataDir,
        path.join("annotations", `${base}.json`)
      );
      await ensureDir(path.dirname(jsonPath));
      await fs.writeJson(jsonPath, annotation, { spaces: 2 });
      res.json({ success: true, annotation: { ...annotation } });
    } catch (err) {
      console.error("Save annotation error:", err);
      res
        .status(500)
        .json({ error: err.message || "Failed to save annotation" });
    }
  }); */

  router.post(
    "/",
    upload.fields([
      { name: "image", maxCount: 1 },
      { name: "mask", maxCount: 1 },
    ]),
    async (req, res) => {
      try {
        // 1️⃣ Parse annotation JSON
        const annotation = req.body.annotation
          ? JSON.parse(req.body.annotation)
          : null;

        if (
          !annotation ||
          !Array.isArray(annotation.spots) ||
          annotation.spots.length === 0
        ) {
          return res.status(400).json({
            error: "Invalid annotation: need at least one spot",
          });
        }

        annotation.spots = annotation.spots.filter(
          ({ x, y }) =>
            Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0
        );

        if (annotation.spots.length === 0) {
          return res.status(400).json({
            error: "All annotation points were invalid",
          });
        }

        // 🔑 stable id: reuse if editing, generate if new
        const id = annotation.id || `sample_${Date.now()}`;
        annotation.id = id;

        // 2️⃣ Validate uploaded files
        const imageFile = req.files?.image?.[0];
        const maskFile = req.files?.mask?.[0];

        if (!imageFile || !maskFile) {
          return res.status(400).json({
            error: "Both image and mask files are required",
          });
        }

        // 📁 Final deterministic filenames
        const imageExt = path.extname(imageFile.originalname) || ".png";
        const imageFinalPath = path.join(imagesDir, `${id}${imageExt}`);
        const maskFinalPath = path.join(masksDir, `${id}.png`);
        const jsonFinalPath = path.join(annotationsDir, `${id}.json`);

        try {
          await fs.move(imageFile.path, imageFinalPath, { overwrite: true });
          await fs.move(maskFile.path, maskFinalPath, { overwrite: true });

          annotation.img_path = getRelativePath(dataDir, imageFinalPath);
          annotation.mask_path = getRelativePath(dataDir, maskFinalPath);

          await ensureDir(annotationsDir);
          await fs.writeJson(jsonFinalPath, annotation, { spaces: 2 });
        } catch (err) {
          // 🔥 rollback to prevent corruption
          await fs.remove(imageFinalPath).catch(() => {});
          await fs.remove(maskFinalPath).catch(() => {});
          await fs.remove(jsonFinalPath).catch(() => {});
          throw err;
        }

        // 5️⃣ Done
        res.json({
          success: true,
          annotation,
        });
      } catch (err) {
        console.error("Save annotation error:", err);
        res.status(500).json({
          error: err.message || "Failed to save annotation",
        });
      }
    }
  );

  router.get("/", async (req, res) => {
    try {
      await ensureDir(annotationsDir);
      const files = await fs.readdir(annotationsDir);
      const jsonFiles = files.filter((f) => f.endsWith(".json"));
      const list = await Promise.all(
        jsonFiles.map(async (f) => {
          let img_path = null;
          try {
            const data = await fs.readJson(path.join(annotationsDir, f));
            img_path = data.img_path || null;
          } catch {}
          return {
            name: f,
            path: getRelativePath(dataDir, path.join(annotationsDir, f)),
            img_path,
          };
        })
      );
      res.json({ annotations: list });
    } catch (err) {
      console.error("List annotations error:", err);
      res
        .status(500)
        .json({ error: err.message || "Failed to list annotations" });
    }
  });

  router.get("/:name", async (req, res) => {
    try {
      const name = path.basename(req.params.name);
      if (!name.endsWith(".json"))
        return res.status(400).json({ error: "Invalid annotation name" });
      const jsonPath = resolveDataPath(dataDir, path.join("annotations", name));
      if (!(await fs.pathExists(jsonPath)))
        return res.status(404).json({ error: "Annotation not found" });
      const data = await fs.readJson(jsonPath);
      res.json(data);
    } catch (err) {
      if (err.message?.includes("escape"))
        return res.status(400).json({ error: "Invalid path" });
      res
        .status(500)
        .json({ error: err.message || "Failed to load annotation" });
    }
  });

  return router;
}
