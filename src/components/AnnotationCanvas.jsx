/**
 * Canvas: image + point annotations.
 * - Image space = true pixel size (saved)
 * - View space = scaled for usability
 */

import React, {
  useRef,
  useEffect,
  useCallback,
  useState,
} from "react";

import {
  POINT_RADIUS,
  POINT_COLOR,
  POINT_STROKE,
  ERASER_HIT_RADIUS,
  ERASER_HOVER_STROKE,
  POINT_HIT_RADIUS
} from "../constants";


export function AnnotationCanvas({
  imageSrc,
  imageSize,
  spots,
  tool,
  onSpotsChange,
  disabled,
  selectedIndex,
  onSelectSpot,
  onSpotClick,

}) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const imageRef = useRef(null);

  const [viewScale, setViewScale] = useState(1);
  const [hoveredIndex, setHoveredIndex] = useState(-1);

  /* ------------------ Fit image to screen on load ------------------ */
  useEffect(() => {
    if (!containerRef.current || !imageSize) return;

    const { clientWidth, clientHeight } = containerRef.current;
    const scale = Math.min(
      clientWidth / imageSize.width,
      clientHeight / imageSize.height,
      1
    );
    console.log("FIT SCALE:", scale);

    setViewScale(scale);
  }, [imageSize, imageSrc]);

  /* ------------------ Coordinate mapping ------------------ */
  const toImageCoords = useCallback(
    (clientX, clientY) => {
      const canvas = canvasRef.current;
      if (!canvas) return null;

      const rect = canvas.getBoundingClientRect();
      const x = Math.round((clientX - rect.left) / viewScale);
      const y = Math.round((clientY - rect.top) / viewScale);

      return {
        x: Math.max(0, Math.min(imageSize.width, x)),
        y: Math.max(0, Math.min(imageSize.height, y)),
      };
    },
    [imageSize, viewScale]
  );

  /* ------------------ Eraser helper ------------------ */
  const findNearestSpotIndex = useCallback(
    (pt) => {
      if (!pt || !spots.length) return -1;
      let best = -1;
      let bestD = ERASER_HIT_RADIUS;

      spots.forEach((s, i) => {
        const d = Math.hypot(s.x - pt.x, s.y - pt.y);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      return best;
    },
    [spots]
  );

  const findSpotAtPoint = useCallback(
    (pt) => {
      if (!pt) return -1;
      for (let i = 0; i < spots.length; i++) {
        const d = Math.hypot(spots[i].x - pt.x, spots[i].y - pt.y);
        if (d <= POINT_HIT_RADIUS) return i;
      }
      return -1;
    },
    [spots]
  );


  /* ------------------ Pointer handlers ------------------ */
  const handlePointerDown = useCallback(
    (e) => {
      e.preventDefault();
      if (disabled) return;

      const pt = toImageCoords(e.clientX, e.clientY);
      if (!pt) return;

      // 1. Eraser Mode: priority check for deletion
      if (tool === "eraser") {
        const idx = findNearestSpotIndex(pt);
        if (idx >= 0) {
          onSpotsChange(spots.filter((_, i) => i !== idx));
          onSelectSpot(-1);
        }
        return;
      }

      // 2. Selection / Label Mode: check if hitting an existing point
      const hitIndex = findSpotAtPoint(pt);
      if (hitIndex !== -1) {
        onSelectSpot(hitIndex);
        if (tool === "label" && onSpotClick) {
          const canvas = canvasRef.current;
          const rect = canvas.getBoundingClientRect();
          const spot = spots[hitIndex];
          const screenX = rect.left + spot.x * viewScale;
          const screenY = rect.top + spot.y * viewScale;
          onSpotClick(hitIndex, screenX, screenY);
        }
        return;
      }

      // 3. Pen Mode: Add new point
      if (tool === "pen") {
        const newSpots = [...spots, pt];
        onSpotsChange(newSpots);
        const newIndex = newSpots.length - 1;
        onSelectSpot(newIndex);
        // Requirement 1: Do NOT show popup immediately.
      }
    },
    [
      disabled,
      tool,
      spots,
      onSpotsChange,
      toImageCoords,
      findNearestSpotIndex,
      findSpotAtPoint,
      onSelectSpot,
      onSpotClick,
      viewScale
    ]
  );

  const handlePointerMove = useCallback(
    (e) => {
      if (tool !== "eraser") {
        setHoveredIndex(-1);
        return;
      }
      const pt = toImageCoords(e.clientX, e.clientY);
      setHoveredIndex(findNearestSpotIndex(pt));
    },
    [tool, toImageCoords, findNearestSpotIndex]
  );

  /* ------------------ Drawing ------------------ */
  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img) return;

    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);

    // Font setup for labels
    ctx.font = "bold 16px sans-serif";
    ctx.textBaseline = "middle";


    spots.forEach(({ x, y, label }, i) => {
      // 🛡️ Safety: Skip if this spot is corrupt or index out of sync
      if (typeof x !== 'number' || typeof y !== 'number') return;

      const isHovered = tool === "eraser" && i === hoveredIndex;
      const isSelected = i === selectedIndex;

      ctx.beginPath();
      ctx.arc(x, y, POINT_RADIUS, 0, Math.PI * 2);

      // Requirement 5: Keep all points RED only.
      // No visual distinction for labeled/selected.
      ctx.fillStyle = POINT_COLOR;
      ctx.fill();

      // Improved Visibility: White stroke, thicker width
      ctx.lineWidth = isSelected ? 4 : isHovered ? 4 : 2;
      ctx.strokeStyle = isSelected
        ? "#2e7d32" // Keep green selection stroke? Or simple? 
        // User asked for "highlight them more". Green stroke for selection is good.
        // For standard points: White stroke.
        : isHovered
          ? ERASER_HOVER_STROKE
          : POINT_STROKE;

      ctx.stroke();

      // Per Requirement 3: Avoid displaying large text directly on canvas.
      // We rely on color to indicate labeled status.
    });
  }, [spots, tool, hoveredIndex, selectedIndex]);

  /* ------------------ Load image ------------------ */
  useEffect(() => {
    if (!imageSrc || !imageSize) return;

    const canvas = canvasRef.current;
    canvas.width = imageSize.width;
    canvas.height = imageSize.height;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imageRef.current = img;
      redraw();
    };
    img.src = imageSrc;
  }, [imageSrc, imageSize, redraw]);

  /* ------------------ Redraw on changes ------------------ */
  useEffect(() => {
    redraw();
  }, [spots, tool, hoveredIndex, redraw]);

  if (!imageSrc || !imageSize) return null;

  return (
    <div
      ref={containerRef}
      className="canvas-container"
      style={{
        width: "100%",
        height: "70vh",          // ✅ THIS IS THE KEY
        overflow: "auto",
        border: "1px solid #ddd",
        cursor:
          disabled
            ? "default"
            : tool === "pen"
              ? "crosshair"
              : tool === "eraser"
                ? "alias"
                : "pointer",
      }}
    >

      {/* Zoom controls (minimal, safe) */}
      <div style={{ padding: "0.25rem" }}>
        <button onClick={() => setViewScale(1)}>100%</button>
        <button onClick={() => setViewScale((s) => Math.max(0.2, s - 0.1))}>
          −
        </button>
        <button onClick={() => setViewScale((s) => Math.min(3, s + 0.1))}>
          +
        </button>
      </div>

      <canvas
        ref={canvasRef}
        style={{
          transform: `scale(${viewScale})`,
          transformOrigin: "top left",
          display: "block",
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHoveredIndex(-1)}
      />
    </div>
  );
}
