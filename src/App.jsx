/**
 * VIPOS Annotation Tool.
 * On load: check auth; if 401 show login. Red spots on canvas.
 */

import React, { useState, useCallback, useEffect } from "react";
import { AnnotationCanvas } from "./components/AnnotationCanvas";
import { AuthImage } from "./components/AuthImage";
import { LoginScreen } from "./components/LoginScreen";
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
  const [status, setStatus] = useState("");
  const [loadList, setLoadList] = useState([]);
  const [loadOpen, setLoadOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [localImageFile, setLocalImageFile] = useState(null);
  const [annotationId, setAnnotationId] = useState(null);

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
    tool === "eraser" && imageSrc ? "Click on a point to remove it" : "";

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

  const handleUpload = useCallback(
    async (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;

      setLoading(true);
      setStatus("Loading image…");

      try {
        const localUrl = URL.createObjectURL(file);
        const size = await loadImageSize(localUrl);

        setLocalImageFile(file); // 🔴 store locally
        setImageSrc(localUrl); // 🔴 preview only
        setImageSize(size);
        setImagePath(file.name); // temporary
        setSpots([]);

        setStatusMsg("Image loaded. Add points and save.");
      } catch (err) {
        setStatusMsg(`Error: ${err.message}`, 8000);
      } finally {
        setLoading(false);
        e.target.value = "";
      }
    },
    [loadImageSize, setStatusMsg]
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
    // 🔒 GUARDS (must be first)
    if (!localImageFile) {
      setStatusMsg("No image to save.");
      return;
    }

    if (!spots || spots.length === 0) {
      setStatusMsg("Add at least one point before saving.");
      return;
    }

    if (!imageSize) {
      setStatusMsg("Image not ready yet.");
      return;
    }

    setLoading(true);
    setStatus("Saving…");

    try {
      // 1️⃣ Generate mask from points
      const maskBlob = await generateMaskBlob(
        imageSize.width,
        imageSize.height,
        spots
      );

      // 2️⃣ Build ONE combined form payload
      const form = new FormData();
      form.append("image", localImageFile); // 🔴 image uploaded NOW
      form.append("mask", maskBlob); // 🔴 mask
      form.append(
        "annotation",
        JSON.stringify({
          id: annotationId, // 🔑 THIS decides overwrite vs new
          spots: spots,
        })
      );

      // 3️⃣ Send everything together
      await api.saveAnnotationCombined(form);

      // 4️⃣ Reset UI after successful save
      setStatusMsg("Saved annotation successfully.");
      setLocalImageFile(null);
      setImageSrc(null);
      setImagePath(null);
      setImageSize(null);
      setSpots([]);
      setAnnotationId(null);
    } catch (err) {
      setStatusMsg(`Error: ${err.message}`, 8000);
    } finally {
      setLoading(false);
    }
  }, [localImageFile, imageSize, spots, setStatusMsg]);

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

        // 1️⃣ Load image URL for display
        const imgUrl = api.fileUrl(data.img_path);
        const size = await loadImageSize(imgUrl);

        // 2️⃣ Fetch image blob and rebuild File (CRITICAL)
        const imageFile = await fetchImageAsFile(data.img_path);

        // 3️⃣ Set all states
        setLocalImageFile(imageFile); // 🔑 THIS FIXES YOUR ISSUE
        setImageSrc(imgUrl);
        setImagePath(data.img_path);
        setImageSize(size);
        setSpots(Array.isArray(data.spots) ? data.spots : []);

        setLoadOpen(false);
        setStatusMsg(`Loaded: ${name}`);
      } catch (err) {
        setStatusMsg(`Error: ${err.message}`, 8000);
      } finally {
        setLoading(false);
      }
    },
    [loadImageSize, setStatusMsg]
  );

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
            <p className="tagline">Point annotation for research datasets</p>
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
          Upload image
        </label>
        <div className="tool-group">
          <button
            type="button"
            className={`btn ${tool === "pen" ? "active" : ""}`}
            onClick={() => setTool("pen")}
            disabled={!imageSrc}
            title="Add points"
          >
            Pen
          </button>
          <button
            type="button"
            className={`btn ${tool === "eraser" ? "active" : ""}`}
            onClick={() => setTool("eraser")}
            disabled={!imageSrc}
            title="Remove points"
          >
            Eraser
          </button>
        </div>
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
          onClick={handleOpenLoad}
          disabled={loading}
        >
          Load annotation
        </button>
      </div>

      <div className="status" role="status">
        {status || statusHint || "\u00A0"}
      </div>

      <main className="main">
        {imageSrc && imageSize ? (
          <AnnotationCanvas
            imageSrc={imageSrc}
            imageSize={imageSize}
            spots={spots}
            tool={tool}
            onSpotsChange={setSpots}
            disabled={loading}
          />
        ) : (
          <div className="empty-state">
            <p>Upload an image to start annotating.</p>
            <p className="hint">
              JPG or PNG • Click to add points (Pen) • Eraser to remove • Save
              after adding Points
            </p>
          </div>
        )}
      </main>

      {loadOpen && (
        <div
          className="modal-overlay"
          onClick={() => {
            setLoadOpen(false);
            setLoadError(null);
          }}
        >
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Load annotation</h2>
            {loadError ? (
              <p className="load-error">{loadError}</p>
            ) : loadList.length === 0 ? (
              <p className="muted">No annotations found.</p>
            ) : (
              <ul className="load-list">
                {loadList.map(({ name, path, img_path }) => (
                  <li key={path} className="load-list-item">
                    {img_path && (
                      <AuthImage
                        relativePath={img_path}
                        alt=""
                        className="load-list-thumb"
                      />
                    )}
                    <button
                      type="button"
                      className="btn-link load-list-btn"
                      onClick={() => handleLoad(name)}
                    >
                      {name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className="btn"
              onClick={() => {
                setLoadOpen(false);
                setLoadError(null);
              }}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
