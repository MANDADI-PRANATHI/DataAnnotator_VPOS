/**
 * Folder and dataset listing/creation APIs.
 * Operate strictly under config.dataDir using resolveDataPath.
 */

import path from "path";
import fs from "fs-extra";
import { Router } from "express";
import { resolveDataPath, getRelativePath } from "../utils/paths.js";

const IMAGE_EXTS = [".jpg", ".jpeg", ".png", ".tif", ".tiff"];

export function createFoldersRouter(config) {
  const { dataDir } = config;
  const router = Router();

  /**
   * GET /api/folders
   * Optional query: parent (relative to dataDir). If omitted, list top-level dirs.
   */
  router.get("/", async (req, res) => {
    try {
      const parentRel =
        typeof req.query.parent === "string"
          ? req.query.parent
          : typeof req.query.path === "string"
            ? req.query.path
            : "";

      const parentAbs = resolveDataPath(dataDir, parentRel || ".");
      const entries = await fs.readdir(parentAbs, { withFileTypes: true });
      const folders = await Promise.all(
        entries
          .filter((e) => e.isDirectory())
          .map(async (e) => {
            const full = path.join(parentAbs, e.name);
            // Check if it has subdirectories
            const children = await fs.readdir(full, { withFileTypes: true });
            const hasChildren = children.some(c => c.isDirectory());
            return {
              name: e.name,
              path: getRelativePath(dataDir, full),
              hasChildren
            };
          })
      );
      res.json({ folders });
    } catch (err) {
      // ✅ If folder doesn't exist, treat as leaf folder
      if (err.code === "ENOENT") {
        return res.json({ folders: [] });
      }

      if (err.message && err.message.includes("escape")) {
        return res.status(400).json({ error: "Invalid parent path" });
      }

      console.error("List folders error:", err);
      res.status(500).json({ error: err.message || "Failed to list folders" });
    }
  });
  /**
   * POST /api/folders
   * Body: { parent?: string, name: string }
   */
  router.post("/", async (req, res) => {
    try {
      const { parent = "", name } = req.body || {};
      if (!name || typeof name !== "string") {
        return res.status(400).json({ error: "Folder name is required" });
      }
      if (name.includes("/") || name.includes("\\") || name.includes("..")) {
        return res.status(400).json({ error: "Invalid folder name" });
      }
      const parentAbs = resolveDataPath(dataDir, typeof parent === "string" ? parent : "");
      const targetAbs = path.join(parentAbs, name);
      const targetRel = getRelativePath(dataDir, targetAbs);
      await fs.ensureDir(targetAbs);
      res.json({ path: targetRel });
    } catch (err) {
      if (err.code === "EEXIST") {
        return res.status(409).json({ error: "Folder already exists" });
      }
      if (err.message && err.message.includes("escape")) {
        return res.status(400).json({ error: "Invalid path" });
      }
      console.error("Create folder error:", err);
      res.status(500).json({ error: err.message || "Failed to create folder" });
    }
  });
  /**
   * GET /api/folders/:folderPath
   * List subfolders inside a folder (path-based navigation)
   */

  /**
   * GET /api/folders/:folderPath/images
   * URL param: folderPath (URL-encoded relative path)
   */
  router.get("/:folderPath/images", async (req, res) => {
    try {
      const relFolder = req.params.folderPath || "";
      const absFolder = resolveDataPath(dataDir, relFolder);
      const entries = await fs.readdir(absFolder, { withFileTypes: true });

      // Creating a map of lowercase filenames to actual filenames for case-insensitive lookup
      const filesMap = new Map();
      for (const entry of entries) {
        if (entry.isFile()) {
          filesMap.set(entry.name.toLowerCase(), entry.name);
        }
      }

      const images = [];
      for (const entry of entries) {
        if (!entry.isFile()) continue;
        const ext = path.extname(entry.name).toLowerCase();
        if (!IMAGE_EXTS.includes(ext)) continue;

        const imgRel = getRelativePath(dataDir, path.join(absFolder, entry.name));
        const base = path.basename(entry.name, ext); // Original case base

        // Construct mask name candidates (e.g. image_mask.png, Image_mask.png)
        // We look for base + "_mask.png" in a case-insensitive way
        const maskNameTarget = `${base}_mask.png`.toLowerCase();

        // 🛡️ Filter: Skip if this file IS a mask (ends in _mask.png case-insensitive)
        if (entry.name.toLowerCase().endsWith("_mask.png")) continue;

        const jsonNameTarget = `${base}.json`.toLowerCase();

        images.push({
          name: entry.name,
          path: imgRel,
          hasMask: filesMap.has(maskNameTarget),
          hasJson: filesMap.has(jsonNameTarget),
        });
      }
      res.json({ folder: relFolder, images });
    } catch (err) {
      if (err.message && err.message.includes("escape")) {
        return res.status(400).json({ error: "Invalid folder path" });
      }
      console.error("List images error:", err);
      res.status(500).json({ error: err.message || "Failed to list images" });
    }
  });

  /**
   * GET /api/folders/:folderPath/annotations
   * List *.json annotations in a folder with inferred img/mask paths.
   */
  router.get("/:folderPath/annotations", async (req, res) => {
    try {
      const relFolder = req.params.folderPath || "";
      const absFolder = resolveDataPath(dataDir, relFolder);
      const entries = await fs.readdir(absFolder, { withFileTypes: true });
      const annotations = [];
      for (const entry of entries) {
        if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
        const jsonAbs = path.join(absFolder, entry.name);
        const jsonRel = getRelativePath(dataDir, jsonAbs);
        const base = path.basename(entry.name, ".json");
        const imgCandidates = IMAGE_EXTS.map((ext) =>
          path.join(absFolder, `${base}${ext}`)
        );
        let imgAbs = null;
        for (const candidate of imgCandidates) {
          if (await fs.pathExists(candidate)) {
            imgAbs = candidate;
            break;
          }
        }
        const maskAbs = path.join(absFolder, `${base}_mask.png`);
        annotations.push({
          name: entry.name,
          path: jsonRel,
          baseName: base,
          img_path: imgAbs ? getRelativePath(dataDir, imgAbs) : null,
          mask_path: (await fs.pathExists(maskAbs))
            ? getRelativePath(dataDir, maskAbs)
            : null,
        });
      }
      res.json({ folder: relFolder, annotations });
    } catch (err) {
      if (err.message && err.message.includes("escape")) {
        return res.status(400).json({ error: "Invalid folder path" });
      }
      console.error("List folder annotations error:", err);
      res
        .status(500)
        .json({ error: err.message || "Failed to list folder annotations" });
    }
  });
  /**
 * GET /api/folders/:folderPath
 * List subfolders inside a folder (path-based navigation)
 */
  return router;
}

