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
  ERASER_HIT_RADIUS,
  ERASER_HOVER_STROKE,
  POINT_HIT_RADIUS,
  COLOR_UNLABELED,
  COLOR_LABELED,
  COLOR_STROKE,
  COLOR_HIGHLIGHT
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
      // Always track hovered spot for tooltip, regardless of tool
      const pt = toImageCoords(e.clientX, e.clientY);
      setHoveredIndex(findSpotAtPoint(pt));
    },
    [toImageCoords, findSpotAtPoint]
  );

  /* ------------------ Drawing ------------------ */
  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img) return;

    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Draw image normally
    ctx.drawImage(img, 0, 0);

    // Font setup for labels
    // Dynamic font size: Ensure it's large enough on screen
    // screenFontSize = canvasFontSize * viewScale
    // We want screenFontSize ~= 16px to 20px
    // So canvasFontSize = 20 / viewScale
    const baseSize = 20;
    const dynamicSize = Math.max(16, baseSize / viewScale);
    ctx.font = `bold ${dynamicSize}px sans-serif`;
    ctx.textBaseline = "middle";

    spots.forEach(({ x, y, label }, i) => {
      if (typeof x !== 'number' || typeof y !== 'number') return;

      const isHovered = i === hoveredIndex;
      const isSelected = i === selectedIndex;
      const isLabelled = label && label.trim().length > 0;

      ctx.beginPath();
      ctx.arc(x, y, POINT_RADIUS, 0, Math.PI * 2);

      // 1. Draw Halo for Labeled points (Outer Ring)
      if (isLabelled) {
        ctx.beginPath();
        // Radius + 3 ensures it is an outer ring
        ctx.arc(x, y, POINT_RADIUS + 3, 0, Math.PI * 2);
        ctx.strokeStyle = COLOR_HIGHLIGHT; // Yellow
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // 2. Main Point Circle
      ctx.beginPath();
      ctx.arc(x, y, POINT_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = isLabelled ? COLOR_LABELED : COLOR_UNLABELED;
      ctx.fill();

      // 3. Inner Stroke (Contrast)
      ctx.lineWidth = 1;
      ctx.strokeStyle = COLOR_STROKE;
      ctx.stroke();

      // 4. Interaction Overlays (Selection / Hover)
      if (isSelected) {
        // Stronger highlight for selection
        ctx.beginPath();
        ctx.arc(x, y, POINT_RADIUS, 0, Math.PI * 2);
        ctx.lineWidth = 6;
        ctx.strokeStyle = COLOR_HIGHLIGHT;
        ctx.stroke();
      } else if (isHovered) {
        ctx.beginPath();
        ctx.arc(x, y, POINT_RADIUS, 0, Math.PI * 2);
        ctx.lineWidth = 4;
        ctx.strokeStyle = tool === "eraser" ? ERASER_HOVER_STROKE : COLOR_HIGHLIGHT;
        ctx.stroke();
      }


      // Label Tooltip on Hover
      if (isHovered && isLabelled) {
        if (!label) return; // Guard
        const padding = dynamicSize / 2.5;
        const textMetrics = ctx.measureText(label);
        const textWidth = textMetrics.width;

        const boxWidth = textWidth + padding * 2;
        const boxHeight = dynamicSize * 1.4; // approximate height

        // Initial Position: Right and slightly Above
        let boxX = x + 12;
        let boxY = y - (boxHeight / 2) - dynamicSize;

        // 🛡️ Boundary Checks (Clamp to Canvas)

        // 1. Horizontal Check (Right Edge)
        if (boxX + boxWidth > canvas.width) {
          // Flip to Left side if it overflows Right
          boxX = x - 12 - boxWidth;
        }
        // 2. Horizontal Check (Left Edge) - Safety if flipping pushed it too far
        if (boxX < 0) {
          boxX = 4; // Minimal padding from left
        }

        // 3. Vertical Check (Top Edge)
        if (boxY < 0) {
          // Flip to Below if it overflows Top
          boxY = y + POINT_RADIUS + 4;
        }
        // 4. Vertical Check (Bottom Edge)
        if (boxY + boxHeight > canvas.height) {
          // If it was meant to be below but overflows bottom, push it up
          boxY = canvas.height - boxHeight - 4;
        }

        // Draw Background
        ctx.fillStyle = "rgba(0, 0, 0, 0.8)";
        // Round corners? Optional, but fillRect is faster
        ctx.fillRect(boxX, boxY, boxWidth, boxHeight);

        // Draw Text
        ctx.fillStyle = "#ffffff";
        // textBaseline is "middle", so y should be center of box
        ctx.fillText(label, boxX + padding, boxY + (boxHeight / 2));
      }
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
