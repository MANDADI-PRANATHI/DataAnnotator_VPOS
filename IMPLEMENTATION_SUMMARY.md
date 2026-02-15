# Implementation Summary

## Overview

This document explains how the VIPOS Annotation Tool implements the required behaviors without redesigning the UI or adding unnecessary features.

## Backend Filesystem APIs

### 1. Folder Management (`/api/folders`)

**Endpoints:**
- `GET /api/folders?parent=...` - List folders under `dataDir`
- `POST /api/folders` - Create new folder
- `GET /api/folders/:folderPath/images` - List image files in folder (filters: `.jpg`, `.jpeg`, `.png`, `.tif`, `.tiff`)
- `GET /api/folders/:folderPath/annotations` - List JSON files in folder (filters: `*.json`)

**File Filtering:**
- Images endpoint: Only returns files with image extensions (strict filtering)
- Annotations endpoint: Only returns `.json` files (strict filtering)
- Folders endpoint: Only returns directories (strict filtering)

**Path Safety:**
- All paths use `resolveDataPath()` to prevent directory traversal
- All paths are relative to `config.dataDir`

### 2. Image Upload (`/api/upload`)

**Endpoint:**
- `POST /api/upload` - Upload image file

**Behavior:**
- Accepts `targetFolder` form field (optional)
- If `targetFolder` provided: saves to that folder with original filename
- If not provided: saves to legacy `data/images/` with timestamped filename
- Returns `{ img_path: "relative/path/to/image.jpg" }`

### 3. Annotation Save (`/api/annotations/server`)

**Endpoints:**
- `POST /api/annotations/server` - Create new annotation (next to existing server image)
- `PUT /api/annotations/server` - Edit existing annotation (overwrite in place)

**File Naming Rules:**
- Image: `abc.jpg` (unchanged)
- Mask: `abc_mask.png` (created/overwritten)
- JSON: `abc.json` (created/overwritten)

**Atomic Write Process:**
1. Write mask to `abc_mask.png.tmp`
2. Write JSON to `abc.json.tmp`
3. Rename `abc_mask.png.tmp` → `abc_mask.png`
4. Rename `abc.json.tmp` → `abc.json`
5. On any failure: delete `.tmp` files, leave originals untouched

**Create Mode (POST):**
- Requires `img_path` (must exist)
- Generates `baseName` from image filename
- Creates `baseName_mask.png` and `baseName.json` in same folder
- Returns 409 Conflict if mask or JSON already exist

**Edit Mode (PUT):**
- Requires `img_path`, `json_path`, `mask_path` (all must exist)
- Overwrites existing `json_path` and `mask_path` atomically
- Never touches original image file
- Returns 404 if existing files not found

### 4. Annotation Load (`/api/annotations/server/one`)

**Endpoint:**
- `GET /api/annotations/server/one?path=folder/abc.json`

**Behavior:**
- Reads JSON file from `dataDir/path`
- Returns full annotation with `img_path`, `mask_path`, `json_path`, `spots`
- Normalizes optional `label` fields in spots

## File Dialog Mapping

### "Upload from Server" Button

**Flow:**
1. Click button → Opens folder modal (`folderMode = "loadImage"`)
2. User selects folder → Calls `GET /api/folders/:folderPath/images`
3. Backend filters: Only returns `.jpg`, `.jpeg`, `.png`, `.tif`, `.tiff` files
4. UI displays filtered image list
5. User selects image → Loads image via `GET /api/files?path=...`
6. Sets `sessionType = "server-image"`

**File Filtering:**
- Backend API strictly filters by file extension
- UI only shows image files (no JSON, no folders)

### "Upload from Local" Button

**Flow:**
1. Click button → Opens local file picker (`accept=".jpg,.jpeg,.png"`)
2. User selects local file → Stores file, opens folder modal (`folderMode = "upload"`)
3. User selects folder → Calls `GET /api/folders` (shows only directories)
4. User confirms → Calls `POST /api/upload` with `targetFolder`
5. Backend saves image to selected folder with original filename
6. Sets `sessionType = "local-upload"`

**File Filtering:**
- Local file picker: HTML5 `accept` attribute filters to images only
- Folder selection: Backend returns only directories

### "Load Annotation from Server" Button

**Flow:**
1. Click button → Opens folder modal (`folderMode = "loadAnnotation"`)
2. User selects folder → Calls `GET /api/folders/:folderPath/annotations`
3. Backend filters: Only returns `*.json` files
4. UI displays filtered JSON list
5. User selects JSON → Calls `GET /api/annotations/server/one?path=...`
6. Loads image from `img_path` in JSON
7. Sets `sessionType = "edit-annotation"` and stores `json_path`, `mask_path`

**File Filtering:**
- Backend API strictly filters to `.json` files only
- UI only shows annotation files (no images, no folders)

## Save Logic Distinction

### Session Types

The frontend tracks `sessionType`:
- `"server-image"` - Image loaded from server, no existing annotation
- `"local-upload"` - Image uploaded from local, saved to server folder
- `"edit-annotation"` - Existing annotation loaded for editing
- `"none"` - No active session

### Save Behavior

**`handleSave()` function:**

```javascript
if (sessionType === "server-image" || sessionType === "local-upload") {
  // CREATE MODE
  await api.saveServerAnnotationCreate({
    img_path: imagePath,
    spots,
    maskBlob
  });
  // Creates: abc_mask.png, abc.json (next to abc.jpg)
  // Fails with 409 if files already exist
}
else if (sessionType === "edit-annotation") {
  // EDIT MODE
  await api.saveServerAnnotationEdit({
    img_path: imagePath,
    json_path: serverJsonPath,  // Explicit paths from loaded annotation
    mask_path: serverMaskPath,
    spots,
    maskBlob
  });
  // Overwrites: abc_mask.png, abc.json (same files)
  // Never creates new files
  // Atomic: old files remain if save fails
}
```

### Key Differences

| Aspect | Create Mode | Edit Mode |
|--------|-------------|-----------|
| **Endpoint** | `POST /api/annotations/server` | `PUT /api/annotations/server` |
| **Paths** | Derived from `img_path` | Explicit `json_path`, `mask_path` required |
| **File Creation** | Creates new files | Overwrites existing files |
| **Conflict Handling** | 409 if files exist | 404 if files missing |
| **Atomicity** | Both files created atomically | Both files overwritten atomically |
| **Failure Behavior** | No files created | Old files remain untouched |

## Image Display Size

### Canvas Implementation

**File:** `src/components/AnnotationCanvas.jsx`

**Changes:**
- Removed `ResizeObserver` and scaling logic
- `displaySize` = `imageSize` (exact 1:1 mapping)
- Canvas `width` = `imageSize.width`
- Canvas `height` = `imageSize.height`

**CSS:**
- `.canvas-container`: `overflow: auto` (scrolls when image larger than viewport)
- `.annotation-canvas`: No `max-width`, no `width: 100%` (exact pixel size)

**Result:**
- Canvas matches image resolution exactly
- No JavaScript scaling
- No CSS scaling
- Large images scroll, never shrink

## Data Integrity Guarantees

1. **No Image Duplication:**
   - Server images are never copied or moved
   - Only mask and JSON files are created/modified

2. **Atomic Saves:**
   - Both mask and JSON written via temp files + rename
   - On failure: temp files deleted, originals untouched

3. **No Silent Overwrites:**
   - Create mode: 409 Conflict if files exist
   - Edit mode: Requires explicit paths, 404 if missing

4. **Strict File Filtering:**
   - Backend APIs filter by file extension
   - UI only displays filtered results

5. **Path Safety:**
   - All paths validated via `resolveDataPath()`
   - No directory traversal possible

## Server Credentials

See `SERVER_CREDENTIALS.md` for details.

**Key Points:**
- Credentials stored in `.env` or environment variables
- Used only for deployment/SSH access
- **NOT** exposed to frontend code
- Backend accesses filesystem locally
