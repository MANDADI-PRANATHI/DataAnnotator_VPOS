/**
 * VIPOS Annotation Tool.
 * On load: check auth; if 401 show login. Red spots on canvas.
 */

import React, { useState, useCallback, useEffect } from "react";
import { AnnotationCanvas } from "./components/AnnotationCanvas";
import { AuthImage } from "./components/AuthImage";
import { LoginScreen } from "./components/LoginScreen";
import { LabelInput } from "./components/LabelInput";
import { InputModal } from "./components/InputModal";
import { generateMaskBlob } from "./utils/mask";
import * as api from "./api";
import "./App.css";

export default function App() {
  const [authRequired, setAuthRequired] = useState(true);
  const [authChecked, setAuthChecked] = useState(false);
  const [imageSrc, setImageSrc] = useState(null);
  const [imagePath, setImagePath] = useState(null);
  const [imageSize, setImageSize] = useState(null);
  const [spots, setSpots] = useState([]);
  const [tool, setTool] = useState("pen");
  const [labelMode, setLabelMode] = useState(false); // New mode for labeling
  const [labelingSpotIndex, setLabelingSpotIndex] = useState(-1); // Index of spot being labeled (modal open)
  const [labelInputPos, setLabelInputPos] = useState(null); // {x, y} screen coords for input

  const [status, setStatus] = useState("");
  const [loadList, setLoadList] = useState([]);
  const [loadOpen, setLoadOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [localImageFile, setLocalImageFile] = useState(null);
  const [annotationId, setAnnotationId] = useState(null);
  const [sessionType, setSessionType] = useState("none"); // none | local-upload | server-image | edit-annotation
  const [currentFolder, setCurrentFolder] = useState("");
  const [serverJsonPath, setServerJsonPath] = useState(null);
  const [serverMaskPath, setServerMaskPath] = useState(null);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [createFolderModalOpen, setCreateFolderModalOpen] = useState(false);
  const [folderMode, setFolderMode] = useState(null); // "upload" | "loadImage" | "loadAnnotation"
  const [folders, setFolders] = useState([]);
  const [folderError, setFolderError] = useState("");
  const [selectedFolder, setSelectedFolder] = useState("");
  const [folderImages, setFolderImages] = useState([]);
  const [folderAnnotations, setFolderAnnotations] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(-1);

  useEffect(() => {
    api.setOn401(() => {
      setAuthRequired(true);
      setLoadOpen(false);
    });
  }, []);

  useEffect(() => {
    setAuthChecked(true);
  }, []);

  /* useEffect(() => {
    api.checkAuth().then((res) => {
      setAuthChecked(true);
      if (res.status === 401) setAuthRequired(true);
    }).catch(() => setAuthChecked(true));
  }, []); */

  const statusHint =
    tool === "eraser" && imageSrc
      ? "Click on a point to remove it"
      : labelMode && imageSrc
        ? "Click a point to add/edit label"
        : "";

  const setStatusMsg = useCallback((msg, clearAfter = 4000) => {
    setStatus(msg);
    if (clearAfter > 0) setTimeout(() => setStatus(""), clearAfter);
  }, []);

  const loadImageSize = useCallback((src) => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () =>
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = reject;
      img.src = src;
    });
  }, []);

  /* const handleUpload = useCallback(
    async (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;
      setLoading(true);
      setStatus("Uploading…");
      try {
        const { img_path } = await api.uploadImage(file);
        const url = api.fileUrl(img_path);
        const size = await loadImageSize(url);
        setImageSrc(url);
        setImagePath(img_path);
        setImageSize(size);
        setSpots([]);
        setStatusMsg(`Image uploaded: ${img_path}`);
      } catch (err) {
        setStatusMsg(`Error: ${err.message}`, 8000);
      } finally {
        setLoading(false);
        e.target.value = "";
      }
    },
    [loadImageSize, setStatusMsg]
  ); */


  const handleClear = useCallback(() => {
    setImageSrc(null);
    setImagePath(null);
    setImageSize(null);
    setSpots([]);
    setLocalImageFile(null);
    setAnnotationId(null);
    setSessionType("none");
    setServerJsonPath(null);
    setServerMaskPath(null);
    setSelectedIndex(-1);
    setLabelingSpotIndex(-1);
    setLabelInputPos(null);
    setStatusMsg("Canvas cleared.");
  }, [setStatusMsg]);

  const handleUpload = useCallback(
    (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;

      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        setImageSize({ width: img.naturalWidth, height: img.naturalHeight });
        setImageSrc(url);
        setImagePath(file.name); // Use filename initially
        setLocalImageFile(file);
        setSpots([]);
        setSelectedIndex(-1); // 🛡️ Reset selection state
        setLabelingSpotIndex(-1);
        setLabelInputPos(null);
        setSessionType("local-unsaved");
        setStatusMsg("Image loaded. Add points, then click Save.");
      };
      img.src = url;
      e.target.value = "";
    },
    [setStatusMsg]
  );

  /* const handleSave = useCallback(async () => {
    
    if (!localImageFile) {
      setStatusMsg("No image to save.");
      return;
    }
    if (!spots || spots.length === 0) {
      setStatusMsg("Add at least one point before saving.");
      return;
    }
    setLoading(true);
    setStatus("Saving…");
    try {
      const maskBlob = await generateMaskBlob(
        imageSize.width,
        imageSize.height,
        spots
      );
      const base = imagePath.replace(/\.[^.]+$/, "");
      const maskPath = `masks/${base.split("/").pop()}.png`;
      const annotation = {
        img_path: imagePath,
        mask_path: maskPath,
        spots: [...spots],
      };
      
      setStatusMsg("Saved annotation and mask.");
      setImageSrc(null);
      setImagePath(null);
      setImageSize(null);
      setSpots([]);
    } catch (err) {
      setStatusMsg(`Error: ${err.message}`, 8000);
    } finally {
      setLoading(false);
    }
  }, [imagePath, imageSize, spots, setStatusMsg]); */

  const handleSave = useCallback(async () => {
    if (!imageSrc || !imageSize) {
      setStatusMsg("No image to save.");
      return;
    }
    if (!spots || spots.length === 0) {
      setStatusMsg("Add at least one point before saving.");
      return;
    }
    setLoading(true);
    setStatus("Saving…");
    try {
      const maskBlob = await generateMaskBlob(
        imageSize.width,
        imageSize.height,
        spots
      );

      if (sessionType === "server-image") {
        // Create new annotation next to existing server image
        const res = await api.saveServerAnnotationCreate({
          img_path: imagePath,
          spots,
          maskBlob,
        });

        // 1️⃣ IMMEDIATELY update state so next save is an 'edit'
        setSessionType("edit-annotation");
        // FIX: API returns { success: true, annotation: { json_path, mask_path, ... } }
        if (res.annotation) {
          setServerJsonPath(res.annotation.json_path);
          setServerMaskPath(res.annotation.mask_path);
        } else {
          // Fallback if structure is different (though backend shows it returns annotation object)
          setServerJsonPath(res.json_path);
          setServerMaskPath(res.mask_path);
        }

        setStatusMsg("Saved annotation successfully (created).");

      } else if (sessionType === "edit-annotation") {
        // Overwrite existing annotation in place
        await api.saveServerAnnotationEdit({
          img_path: imagePath,
          json_path: serverJsonPath,
          mask_path: serverMaskPath,
          spots,
          maskBlob,
        });
        setStatusMsg("Saved annotation successfully (updated).");

      } else if (sessionType === "local-unsaved") {
        // Prompt for folder to save
        setFolderMode("save-upload");
        setFolderModalOpen(true);
        setLoading(false);
        return;
      } else {
        setStatusMsg("Unknown session state; cannot save.", 8000);
        setLoading(false);
        return;
      }

      // NO need for further logic here as we handled it in the if/else blocks above

      // If already edit-annotation, nothing changes.
    } catch (err) {
      setStatusMsg(`Error: ${err.message}`, 8000);
    } finally {
      setLoading(false);
    }
  }, [
    imageSrc,
    imageSize,
    spots,
    sessionType,
    imagePath,
    serverJsonPath,
    serverMaskPath,
    setStatusMsg,
  ]);

  const refreshLoadList = useCallback(async () => {
    setLoadError(null);
    try {
      const { annotations } = await api.listAnnotations();
      setLoadList(annotations || []);
    } catch (err) {
      setLoadList([]);
      setLoadError(err.message || "Failed to load list.");
    }
  }, []);

  const fetchImageAsFile = async (imgPath) => {
    const res = await api.fetchFileBlob(imgPath);
    const blob = await res;
    const name = imgPath.split("/").pop();
    return new File([blob], name, { type: blob.type || "image/png" });
  };

  const handleOpenLoad = useCallback(() => {
    setLoadOpen(true);
    refreshLoadList();
  }, [refreshLoadList]);

  const handleLoad = useCallback(
    async (name) => {
      setLoading(true);
      setStatus("Loading…");
      try {
        const data = await api.getAnnotation(name);
        setAnnotationId(data.id || null);

        const imgUrl = api.fileUrl(data.img_path);
        const size = await loadImageSize(imgUrl);

        const imageFile = await fetchImageAsFile(data.img_path);

        setLocalImageFile(imageFile);
        setImageSrc(imgUrl);
        setImagePath(data.img_path);
        setImageSize(size);
        setSpots(
          Array.isArray(data.spots)
            ? data.spots.map((s) =>
              s.label == null
                ? { x: s.x, y: s.y }
                : { x: s.x, y: s.y, label: String(s.label) }
            )
            : []
        );

        setSelectedIndex(-1);
        setLabelingSpotIndex(-1);
        setLabelInputPos(null);
        setLoadOpen(false);
        setSessionType("local-upload");
        setStatusMsg(`Loaded: ${name}`);
      } catch (err) {
        setStatusMsg(`Error: ${err.message}`, 8000);
      } finally {
        setLoading(false);
      }
    },
    [loadImageSize, setStatusMsg]
  );

  const openFolderModalFor = (mode) => {
    setFolderMode(mode);
    setFolderModalOpen(true);
    setFolderError("");

    // 🛡️ Fix: Always reset to root/clean state when opening the modal
    setCurrentFolder("");
    setSelectedFolder(""); // Ensure no folder is pre-selected
    setFolderImages([]);
    setFolderAnnotations([]);

    // If we are opening, we trigger loadFolders via useEffect, which uses currentFolder=""
  };

  const loadFolders = useCallback(async () => {
    setFolderError("");
    try {
      // Per Requirement 2: Start from /data/vpos/Dataset/ (Configured in .env as root)
      const { folders: list } = await api.listFolders("");
      setFolders(list || []);
    } catch (err) {
      setFolderError(err.message || "Failed to load folders");
      setFolders([]);
    }
  }, []);

  useEffect(() => {
    if (folderModalOpen) {
      // Ensure we are logically at root when modal opens
      setCurrentFolder("");
      loadFolders();
    }
  }, [folderModalOpen, loadFolders]);

  /* ------------------ Folder Selection & Navigation ------------------ */

  // Helper to load content for a path (used by navigation)
  const loadFolderContent = async (folderPath) => {
    console.log("📂 Navigating into:", folderPath);
    setCurrentFolder(folderPath);
    setFolderError("");

    try {
      const { folders } = await api.listFolders(folderPath);
      setFolders(folders || []);

      // Clear previous items before loading new ones
      setFolderImages([]);
      setFolderAnnotations([]);
      setSelectedIndex(-1);
      setLabelingSpotIndex(-1);
      setLabelInputPos(null);

      // Root folder ("") should NOT try loading annotations/images
      if (!folderPath || folderPath === "/") {
        return;
      }

      // Always try to load images if in image mode
      if (folderMode === "loadImage") {
        const { images } = await api.listFolderImages(folderPath);
        setFolderImages(images || []);
      }

      // Always try to load annotations if in annotation mode
      if (folderMode === "loadAnnotation") {
        const { annotations } = await api.listFolderAnnotations(folderPath);
        setFolderAnnotations(annotations || []);
      }
    } catch (err) {
      console.error(err);
      setFolderError(err.message || "Failed to load folder contents");
    }
  };

  // 1. Separate Select vs Navigate
  const handleFolderInteraction = async (folder) => {
    // Mode-specific behavior:

    // A. Upload Mode:
    if (folderMode === "save-upload") {
      if (folder.hasChildren) {
        // Navigate deeper
        await loadFolderContent(folder.path);
      } else {
        // Leaf folder -> Select destination
        console.log("📍 Selecting folder for upload:", folder.path);
        setSelectedFolder(folder.path);
        setFolderError("");
      }
      return;
    }

    // B. Load Modes (Image/Annotation): "Click" = Navigate (Always)
    await loadFolderContent(folder.path);
  };

  // Backward compatible or specific handler for "Back" button
  const handleNavigateUp = async () => {
    if (!currentFolder) return;
    const parts = currentFolder.split("/").filter(Boolean);
    parts.pop();
    const parent = parts.join("/"); // Correctly becomes "" for root
    await loadFolderContent(parent);
  };

  const handleCreateFolder = () => {
    setCreateFolderModalOpen(true);
  };

  const confirmCreateFolder = async (name) => {
    if (!name) return;
    try {
      // Use currentFolder as parent
      const { path } = await api.createFolder(currentFolder || "", name.trim());
      setCreateFolderModalOpen(false);

      // Refresh current view
      if (currentFolder) {
        await loadFolderContent(currentFolder);
      } else {
        await loadFolders();
      }

    } catch (err) {
      setFolderError(err.message || "Failed to create folder");
      setCreateFolderModalOpen(false);
    }
  };

  const handleConfirmSaveToFolder = useCallback(async () => {
    // 🛡️ Fix: Use selectedFolder explicitly
    if (!selectedFolder) {
      setFolderError("Select a folder first.");
      return;
    }
    setLoading(true);
    setStatus("Saving image & annotation…");
    setFolderError(""); // Clear previous errors

    try {
      // 1. Upload image
      const { img_path } = await api.uploadImageToFolder(
        localImageFile,
        selectedFolder
      );

      // 2. Generate mask
      const maskBlob = await generateMaskBlob(
        imageSize.width,
        imageSize.height,
        spots
      );

      // 3. Save annotation
      const res = await api.saveServerAnnotationCreate({
        img_path,
        spots,
        maskBlob,
      });

      setStatusMsg("Saved successfully. Continue editing if needed.");

      // Switch to edit mode for subsequent saves
      setSessionType("edit-annotation");
      // Update image path to the server path
      setImagePath(img_path);

      if (res.annotation) {
        setServerJsonPath(res.annotation.json_path);
        setServerMaskPath(res.annotation.mask_path);
      } else {
        setServerJsonPath(res.json_path);
        setServerMaskPath(res.mask_path);
      }

      setFolderModalOpen(false);
      setFolderMode(null);

    } catch (err) {
      console.error(err);

      // 🛡️ Fix: Handle "Existing File" error gracefully in UI
      if (err.message && (err.message.includes("exists") || err.message.includes("Conflict"))) {
        setFolderError("This image already exists in this folder.");
        // Do NOT close modal
      } else {
        setStatusMsg(`Error: ${err.message}`, 8000);
        setFolderError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, [localImageFile, selectedFolder, spots, imageSize, setStatusMsg, handleClear]);

  const handleLoadServerImage = async (imgPath) => {
    try {
      // 1. Try to auto-load existing annotation
      const jsonPath = imgPath.replace(/\.[^/.]+$/, ".json");
      try {
        setLoading(true);
        const data = await api.getServerAnnotation(jsonPath);

        // If successful, load it using the logic from handleLoadServerAnnotation
        if (!data.img_path) throw new Error("Annotation missing img_path");

        // Fetch image as blob to include auth headers
        const blob = await api.fetchFileBlob(data.img_path);
        const url = URL.createObjectURL(blob);
        const size = await loadImageSize(url);
        setImageSrc(url);
        setImagePath(data.img_path);
        setImageSize(size);
        setSpots(
          Array.isArray(data.spots)
            ? data.spots.map((s) =>
              s.label == null
                ? { x: s.x, y: s.y }
                : { x: s.x, y: s.y, label: String(s.label) }
            )
            : []
        );
        setSelectedIndex(-1);
        setLabelingSpotIndex(-1);
        setLabelInputPos(null);
        setServerJsonPath(data.json_path);
        setServerMaskPath(data.mask_path || null);
        setSessionType("edit-annotation");
        setFolderModalOpen(false);
        setStatusMsg("Existing annotation found and loaded.");
        setLoading(false);
        return;
      } catch (err) {
        // Log but ignore 404s, proceed to load as new image
        console.log("No existing annotation or load failed:", err);
      }

      // 2. Load as new image
      // 2. Load as new image
      // Fetch image as blob to include auth headers
      const blob = await api.fetchFileBlob(imgPath);
      const url = URL.createObjectURL(blob);
      const size = await loadImageSize(url);
      setImageSrc(url);
      setImagePath(imgPath);
      setImageSize(size);
      setSpots([]);
      setSelectedIndex(-1);
      setLabelingSpotIndex(-1);
      setLabelInputPos(null);
      setSessionType("server-image");
      setFolderModalOpen(false);
      setStatusMsg("Server image loaded. Add points and save.");
      setLoading(false);
    } catch (err) {
      setLoading(false);
      setStatusMsg(`Error: ${err.message}`, 8000);
    }
  };

  const handleLoadServerAnnotation = async (jsonPath) => {
    setLoading(true);
    setStatus("Loading…");
    try {
      const data = await api.getServerAnnotation(jsonPath);
      if (!data.img_path) {
        throw new Error("Annotation missing img_path");
      }
      // Fetch image as blob to include auth headers
      const blob = await api.fetchFileBlob(data.img_path);
      const url = URL.createObjectURL(blob);
      const size = await loadImageSize(url);
      setImageSrc(url);
      setImagePath(data.img_path);
      setImageSize(size);
      setSpots(
        Array.isArray(data.spots)
          ? data.spots.map((s) =>
            s.label == null
              ? { x: s.x, y: s.y }
              : { x: s.x, y: s.y, label: String(s.label) }
          )
          : []
      );
      setSelectedIndex(-1);
      setLabelingSpotIndex(-1);
      setLabelInputPos(null);
      setServerJsonPath(data.json_path);
      setServerMaskPath(data.mask_path || null);
      setSessionType("edit-annotation");
      setFolderModalOpen(false);
      setStatusMsg("Annotation loaded for editing.");
    } catch (err) {
      setStatusMsg(`Error: ${err.message}`, 8000);
    } finally {
      setLoading(false);
    }
  };

  // Label handling
  const handleSpotClick = (index, clientX, clientY) => {
    if (labelMode) {
      setLabelingSpotIndex(index);
      setLabelInputPos({ x: clientX, y: clientY });
    } else {
      setSelectedIndex(index);
    }
  };

  const handleLabelConfirm = (text) => {
    const next = [...spots];
    const current = next[labelingSpotIndex];
    next[labelingSpotIndex] = { ...current, label: text || undefined };
    setSpots(next);
    setLabelingSpotIndex(-1);
    setLabelInputPos(null);
  };

  if (!authChecked) {
    return (
      <div className="app app-loading">
        <p>Loading…</p>
      </div>
    );
  }

  if (authRequired) {
    return <LoginScreen onLogin={() => setAuthRequired(false)} />;
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-row">
          <div>
            <h1>VIPOS</h1>
            <p className="tagline">Our Point annotation for research datasets</p>
          </div>
          {api.isLoggedIn() && (
            <button
              type="button"
              className="btn btn-logout"
              onClick={() => {
                api.setAuth(null);
                setAuthRequired(true);
              }}
            >
              Log out
            </button>
          )}
        </div>
      </header>

      <div className="toolbar">
        <label className="btn btn-primary">
          <input
            type="file"
            accept=".jpg,.jpeg,.png"
            onChange={handleUpload}
            disabled={loading}
          />
          Upload from Local
        </label>
        <button
          type="button"
          className="btn"
          onClick={() => openFolderModalFor("loadImage")}
          disabled={loading}
        >
          Upload from Server
        </button>

        <div className="tool-group">
          <button
            type="button"
            className={`btn ${tool === "pen" && !labelMode ? "active" : ""}`}
            onClick={() => {
              setTool("pen");
              setLabelMode(false);
            }}
            disabled={!imageSrc}
            title="Add points"
          >
            Pen
          </button>
          <button
            type="button"
            className={`btn ${tool === "eraser" ? "active" : ""}`}
            onClick={() => {
              setTool("eraser");
              setLabelMode(false);
            }}
            disabled={!imageSrc}
            title="Remove points"
          >
            Eraser
          </button>
        </div>

        <button
          type="button"
          className={`btn ${labelMode ? "active" : ""}`}
          onClick={() => {
            setLabelMode(true);
            setTool("pen");
          }}
          disabled={!imageSrc}
          title="Click points to add/edit labels"
        >
          Add Label
        </button>

        <button
          type="button"
          className="btn btn-success"
          onClick={handleSave}
          disabled={!imageSrc || spots.length === 0 || loading}
          title={
            spots.length === 0 ? "Add at least one point before saving" : ""
          }
        >
          Save
        </button>

        <button
          type="button"
          className="btn"
          onClick={() => openFolderModalFor("loadAnnotation")}
          disabled={loading}
        >
          Load Annotation from Server
        </button>
        <button
          type="button"
          className="btn btn-clear"
          onClick={handleClear}
          disabled={!imageSrc}
          title="Clear canvas (discard changes)"
        >
          ❌
        </button>
      </div>

      <div className="status" role="status">
        {status || statusHint || "\u00A0"}
      </div>

      <main className="main">
        {imageSrc && imageSize ? (
          <>
            <AnnotationCanvas
              imageSrc={imageSrc}
              imageSize={imageSize}
              spots={spots}
              tool={labelMode ? "label" : tool} // Pass "label" as tool if in label mode to prevent drawing
              onSpotsChange={setSpots}
              disabled={loading}
              selectedIndex={selectedIndex}
              onSelectSpot={setSelectedIndex}
              onSpotClick={handleSpotClick}
            />
            {labelingSpotIndex !== -1 && labelInputPos && (
              <LabelInput
                x={labelInputPos.x}
                y={labelInputPos.y}
                initialValue={spots[labelingSpotIndex]?.label || ""}
                onConfirm={handleLabelConfirm}
                onCancel={() => {
                  setLabelingSpotIndex(-1);
                  setLabelInputPos(null);
                }}
              />
            )}
          </>
        ) : (
          <div className="empty-state">
            <p>Upload or load an image to start annotating.</p>
            <p className="hint">
              JPG or PNG • Click to add points (Pen) • Eraser to remove • Save
              after adding Points
            </p>
          </div>
        )}
      </main>

      {folderModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => {
            setFolderModalOpen(false);
            setFolderError("");
          }}
        >
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>
              {folderMode === "save-upload" // renamed from 'upload'
                ? "Choose folder to save image & annotation"
                : folderMode === "loadImage"
                  ? "Load image from server"
                  : "Load annotation from server"}
            </h2>
            {folderError && <p className="load-error">{folderError}</p>}
            <div style={{ marginBottom: "0.75rem" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "0.5rem",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  {currentFolder && (
                    <button
                      type="button"
                      className="btn"
                      onClick={handleNavigateUp}
                      style={{ padding: "0.25rem 0.5rem", fontSize: "0.75rem" }}
                      title="Go to parent folder"
                    >
                      ← Back
                    </button>
                  )}
                  <span
                    style={{ fontSize: "0.85rem", color: "var(--text-muted)", fontFamily: "monospace" }}
                  >
                    /{currentFolder || ""}
                  </span>
                  {folderMode === "save-upload" && (
                    <button
                      type="button"
                      className={`btn-link ${selectedFolder === currentFolder ? "selected" : ""}`}
                      onClick={() => {
                        console.log("📍 Selecting CURRENT folder:", currentFolder);
                        setSelectedFolder(currentFolder);
                        setFolderError("");
                      }}
                      style={{
                        fontSize: "0.8rem",
                        marginLeft: '10px',
                        border: '1px solid var(--primary)',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        background: selectedFolder === currentFolder ? 'var(--primary-light)' : 'transparent'
                      }}
                      title={`Save in /${currentFolder || "root"}`}
                    >
                      <span>◉</span> Select This Folder
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleCreateFolder}
                  style={{ padding: "0.25rem 0.5rem", fontSize: "0.75rem" }}
                >
                  New folder
                </button>
              </div>
              <ul className="load-list">
                {folders.map((f) => (
                  <li key={f.path} className="load-list-item" style={{ display: 'flex', alignItems: 'center' }}>
                    <button
                      type="button"
                      className={`btn-link load-list-btn ${selectedFolder === f.path ? "selected" : ""}`}
                      onClick={() => handleFolderInteraction(f)}
                      style={{ flexGrow: 1, textAlign: 'left' }}
                    >
                      {f.name}
                    </button>
                    {(f.hasChildren || folderMode === "save-upload") && (
                      <button
                        type="button"
                        className="btn-icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          loadFolderContent(f.path);
                        }}
                        style={{ padding: '0 8px', cursor: 'pointer', opacity: 0.7, background: 'none', border: 'none', fontSize: '1.2rem', color: 'var(--text)' }}
                        title="Open folder"
                      >
                        ▶
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {folderMode === "loadImage" && folderImages.length > 0 && (
              <>
                <p className="muted">Images in {currentFolder || "root"}:</p>
                <ul className="load-list">
                  {folderImages.map((img) => (
                    <li key={img.path} className="load-list-item">
                      <button
                        type="button"
                        className="btn-link load-list-btn"
                        onClick={() => handleLoadServerImage(img.path)}
                      >
                        {img.name}
                        {img.hasJson ? " (has annotation)" : ""}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {folderMode === "loadAnnotation" && (
              <>
                {folderAnnotations.length > 0 ? (
                  <>
                    <p className="muted">Annotations in {currentFolder || "root"}:</p>
                    <ul className="load-list">
                      {folderAnnotations.map((ann) => (
                        <li key={ann.path} className="load-list-item">
                          <button
                            type="button"
                            className="btn-link load-list-btn"
                            onClick={() => handleLoadServerAnnotation(ann.path)}
                          >
                            {ann.name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  currentFolder && folderMode === "loadAnnotation" && (
                    <p className="muted">
                      No annotation files (.json) found in this folder.
                    </p>
                  )
                )}
              </>
            )}

            {folderMode === "save-upload" && (
              <button
                type="button"
                className="btn btn-success"
                onClick={handleConfirmSaveToFolder}
                disabled={loading}
              >
                Save here
              </button>
            )}

            <button
              type="button"
              className="btn"
              onClick={() => {
                setFolderModalOpen(false);
                setFolderError("");
              }}
            >
              Close
            </button>
          </div>
        </div>
      )}

      <InputModal
        isOpen={createFolderModalOpen}
        title="Create New Folder"
        label="Folder Name:"
        onConfirm={confirmCreateFolder}
        onCancel={() => setCreateFolderModalOpen(false)}
      />

      {/* removed loadOpen modal since legacy load is gone */}
    </div>
  );
}
