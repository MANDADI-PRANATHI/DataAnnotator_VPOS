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


  const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
      try {
        // For legacy combined endpoint we keep using imagesDir/masksDir.
        // New folder-based endpoints do not use this storage.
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

  // Legacy combined endpoint used by existing UI; kept for backwards compatibility.
  // Legacy combined endpoint updated to save next to image
  router.post(
    "/",
    upload.fields([
      { name: "image", maxCount: 1 },
      { name: "mask", maxCount: 1 },
    ]),
    async (req, res) => {
      try {
        const annotation = req.body.annotation
          ? JSON.parse(req.body.annotation)
          : null;

        if (
          !annotation ||
          !Array.isArray(annotation.spots)
        ) {
          return res.status(400).json({
            error: "Invalid annotation: need spots array",
          });
        }

        const normalizedSpots = annotation.spots
          .filter(
            ({ x, y }) =>
              Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0
          )
          .map((s) => ({
            x: s.x,
            y: s.y,
            label: s.label ? String(s.label) : undefined
          }));

        // 2️⃣ Validate uploaded files
        const imageFile = req.files?.image?.[0];
        const maskFile = req.files?.mask?.[0];

        if (!imageFile || !maskFile) {
          return res.status(400).json({
            error: "Both image and mask files are required for new upload",
          });
        }

        // We use a default upload folder "uploads" if none specified, 
        // OR just put it in the root or a 'local_uploads' folder.
        // The requirement says "JSON must be saved in the same folder as the image".
        // When uploading new, we decide the folder. Let's use "local_uploads".

        const uploadDir = path.join(dataDir, "local_uploads");
        await ensureDir(uploadDir);

        const imageExt = path.extname(imageFile.originalname) || ".png";
        const baseName = path.basename(imageFile.originalname, imageExt).replace(/\s+/g, "_");
        const timestamp = Date.now();
        const finalBaseName = `${baseName}_${timestamp}`;

        const imageRelPath = `local_uploads/${finalBaseName}${imageExt}`;
        const imageAbsPath = path.join(dataDir, imageRelPath);

        // Move image
        await fs.move(imageFile.path, imageAbsPath, { overwrite: true });

        // Save mask temp
        const maskAbsPath = path.join(dataDir, "local_uploads", `${finalBaseName}_mask.png`);
        const maskTmp = `${maskAbsPath}.tmp`;
        await fs.move(maskFile.path, maskTmp, { overwrite: true });

        try {
          const result = await saveAnnotationNextToImage({
            imgPathRel: imageRelPath,
            spots: normalizedSpots,
            jsonPathRel: null,
            maskPathRel: null,
            overwrite: false
          });
          // We need to move mask from maskTmp to final ourselves? 
          // Ah, saveAnnotationNextToImage EXPECTS maskTmp to exist and renames it.
          // Wait, let's check saveAnnotationNextToImage implementation.
          // It calculates maskTmp from maskAbs.
          // We need to ensure maskTmp is at `maskAbs + .tmp`

          // Re-verify saveAnnotationNextToImage logic:
          // const maskAbs = ...
          // const maskTmp = `${maskAbs}.tmp`;
          // if (!(await fs.pathExists(maskTmp))) throw ...
          // await fs.rename(maskTmp, maskAbs);

          // So we are good if we moved maskFile to maskTmp.

          res.json({
            success: true,
            annotation: result
          });

        } catch (err) {
          // Cleanup
          await fs.remove(imageAbsPath).catch(() => { });
          await fs.remove(maskTmp).catch(() => { });
          throw err;
        }

      } catch (err) {
        console.error("Save annotation error:", err);
        res.status(500).json({
          error: err.message || "Failed to save annotation",
        });
      }
    }
  );

  /**
   * Helper: write JSON and mask atomically next to a given image path.
   * Paths are relative to dataDir.
   */
  async function saveAnnotationNextToImage({
    imgPathRel,
    spots,
    jsonPathRel,
    maskPathRel,
    overwrite,
  }) {
    const imgAbs = resolveDataPath(dataDir, imgPathRel);
    const imgDir = path.dirname(imgAbs);

    const baseName =
      jsonPathRel && maskPathRel
        ? path.basename(jsonPathRel, ".json")
        : path.basename(imgPathRel, path.extname(imgPathRel));

    const jsonAbs =
      jsonPathRel != null
        ? resolveDataPath(dataDir, jsonPathRel)
        : path.join(imgDir, `${baseName}.json`);
    const maskAbs =
      maskPathRel != null
        ? resolveDataPath(dataDir, maskPathRel)
        : path.join(imgDir, `${baseName}_mask.png`);

    const jsonTmp = `${jsonAbs}.tmp`;
    const maskTmp = `${maskAbs}.tmp`;

    if (!overwrite) {
      if (await fs.pathExists(jsonAbs) || (await fs.pathExists(maskAbs))) {
        const err = new Error("Annotation already exists for this image");
        err.code = "EEXIST";
        throw err;
      }
    } else {
      const existsJson = await fs.pathExists(jsonAbs);
      const existsMask = await fs.pathExists(maskAbs);
      if (!existsJson || !existsMask) {
        const err = new Error("Existing annotation files not found");
        err.code = "ENOENT";
        throw err;
      }
    }

    await ensureDir(path.dirname(jsonAbs));
    await ensureDir(path.dirname(maskAbs));

    // spots already validated/normalized at route level
    const annotationPayload = {
      img_path: getRelativePath(dataDir, imgAbs),
      mask_path: getRelativePath(dataDir, maskAbs),
      spots,
    };

    try {
      await fs.writeJson(jsonTmp, annotationPayload, { spaces: 2 });
      // Mask binary must be provided by caller as a Buffer or stream and
      // already written to maskTmp before calling this helper in our design.
      // This helper only finalizes atomic renames. For simplicity, we assume
      // the caller has written maskTmp.
      if (!(await fs.pathExists(maskTmp))) {
        throw new Error("Temporary mask file missing");
      }

      await fs.rename(jsonTmp, jsonAbs);
      await fs.rename(maskTmp, maskAbs);

      return {
        img_path: annotationPayload.img_path,
        mask_path: annotationPayload.mask_path,
        json_path: getRelativePath(dataDir, jsonAbs),
        spots,
      };
    } catch (err) {
      await fs.remove(jsonTmp).catch(() => { });
      await fs.remove(maskTmp).catch(() => { });
      throw err;
    }
  }

  /**
   * POST /api/annotations/server
   * Create new annotation for an existing server image.
   * Body: { img_path: string, spots: [{x,y,label?}] }
   * Mask binary must be uploaded separately as multipart/form-data on this route.
   */
  router.post(
    "/server",
    multer({ storage: multer.memoryStorage() }).single("mask"),
    async (req, res) => {
      try {
        const { img_path } = req.body || {};
        let spots = [];
        try {
          const parsed = req.body.spots ? JSON.parse(req.body.spots) : [];
          if (Array.isArray(parsed)) spots = parsed;
        } catch {
          spots = [];
        }

        if (!img_path || typeof img_path !== "string") {
          return res.status(400).json({ error: "img_path is required" });
        }
        if (!Array.isArray(spots) || spots.length === 0) {
          return res
            .status(400)
            .json({ error: "At least one spot is required" });
        }

        const normalizedSpots = spots
          .filter(
            ({ x, y }) =>
              Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0
          )
          .map((s) =>
            s.label == null
              ? { x: s.x, y: s.y }
              : { x: s.x, y: s.y, label: String(s.label) }
          );

        if (normalizedSpots.length === 0) {
          return res
            .status(400)
            .json({ error: "All annotation points were invalid" });
        }

        if (!req.file || !req.file.buffer) {
          return res.status(400).json({ error: "Mask file is required" });
        }

        const imgAbs = resolveDataPath(dataDir, img_path);
        const imgDir = path.dirname(imgAbs);
        const baseName = path.basename(imgAbs, path.extname(imgAbs));
        const maskAbs = path.join(imgDir, `${baseName}_mask.png`);
        const maskTmp = `${maskAbs}.tmp`;

        await ensureDir(path.dirname(maskAbs));
        await fs.writeFile(maskTmp, req.file.buffer);

        try {
          const result = await saveAnnotationNextToImage({
            imgPathRel: img_path,
            spots: normalizedSpots,
            jsonPathRel: null,
            maskPathRel: null,
            overwrite: false,
          });
          res.json({ success: true, annotation: result });
        } catch (err) {
          await fs.remove(maskTmp).catch(() => { });
          if (err.code === "EEXIST") {
            return res.status(409).json({ error: err.message });
          }
          throw err;
        }
      } catch (err) {
        console.error("Save server annotation error:", err);
        res
          .status(500)
          .json({ error: err.message || "Failed to save annotation" });
      }
    }
  );

  /**
   * PUT /api/annotations/server
   * Edit existing annotation in place.
   * Body fields (multipart/form-data):
   *   img_path: string
   *   json_path: string
   *   mask_path: string
   *   spots: JSON string
   *   mask: file (required)
   */
  router.put(
    "/server",
    multer({ storage: multer.memoryStorage() }).single("mask"),
    async (req, res) => {
      try {
        const { img_path, json_path, mask_path } = req.body || {};
        let spots = [];
        try {
          const parsed = req.body.spots ? JSON.parse(req.body.spots) : [];
          if (Array.isArray(parsed)) spots = parsed;
        } catch {
          spots = [];
        }

        if (
          !img_path ||
          typeof img_path !== "string" ||
          !json_path ||
          typeof json_path !== "string" ||
          !mask_path ||
          typeof mask_path !== "string"
        ) {
          return res
            .status(400)
            .json({ error: "img_path, json_path and mask_path are required" });
        }

        if (!Array.isArray(spots) || spots.length === 0) {
          return res
            .status(400)
            .json({ error: "At least one spot is required" });
        }

        const normalizedSpots = spots
          .filter(
            ({ x, y }) =>
              Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0
          )
          .map((s) =>
            s.label == null
              ? { x: s.x, y: s.y }
              : { x: s.x, y: s.y, label: String(s.label) }
          );

        if (normalizedSpots.length === 0) {
          return res
            .status(400)
            .json({ error: "All annotation points were invalid" });
        }

        if (!req.file || !req.file.buffer) {
          return res.status(400).json({ error: "Mask file is required" });
        }

        const maskAbs = resolveDataPath(dataDir, mask_path);
        const maskTmp = `${maskAbs}.tmp`;
        await ensureDir(path.dirname(maskAbs));
        await fs.writeFile(maskTmp, req.file.buffer);

        try {
          const result = await saveAnnotationNextToImage({
            imgPathRel: img_path,
            spots: normalizedSpots,
            jsonPathRel: json_path,
            maskPathRel: mask_path,
            overwrite: true,
          });
          res.json({ success: true, annotation: result });
        } catch (err) {
          await fs.remove(maskTmp).catch(() => { });
          if (err.code === "ENOENT") {
            return res.status(404).json({ error: err.message });
          }
          throw err;
        }
      } catch (err) {
        console.error("Edit server annotation error:", err);
        res
          .status(500)
          .json({ error: err.message || "Failed to edit annotation" });
      }
    }
  );

  router.get("/", async (req, res) => {
    // Legacy endpoint disabled / returns empty as we don't use global annotations folder anymore
    res.json({ annotations: [] });
  });

  router.get("/:name", async (req, res) => {
    res.status(404).json({ error: "Legacy annotation loading disabled" });
  });

  /**
   * GET /api/annotations/server/one?path=folder/image_001.json
   * Load a folder-based annotation JSON and augment with json_path.
   */
  router.get("/server/one", async (req, res) => {
    try {
      const relJson = req.query.path;
      if (!relJson || typeof relJson !== "string") {
        return res.status(400).json({ error: "Query parameter path required" });
      }
      const jsonAbs = resolveDataPath(dataDir, relJson);
      if (!(await fs.pathExists(jsonAbs))) {
        return res.status(404).json({ error: "Annotation not found" });
      }
      const data = await fs.readJson(jsonAbs);
      // Ensure backward-compatible shape and labels.
      const spots = Array.isArray(data.spots)
        ? data.spots.map((s) =>
          s.label == null
            ? { x: s.x, y: s.y }
            : { x: s.x, y: s.y, label: String(s.label) }
        )
        : [];
      const img_path = data.img_path || null;
      const mask_path = data.mask_path || null;
      res.json({
        ...data,
        img_path,
        mask_path,
        json_path: getRelativePath(dataDir, jsonAbs),
        spots,
      });
    } catch (err) {
      if (err.message?.includes("escape")) {
        return res.status(400).json({ error: "Invalid path" });
      }
      console.error("Load folder-based annotation error:", err);
      res
        .status(500)
        .json({ error: err.message || "Failed to load annotation" });
    }
  });

  return router;
}
