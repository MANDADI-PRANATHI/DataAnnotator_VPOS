/**
 * Canvas: image + point annotations. Caches image to avoid flicker.
 * Spots drawn in red (#e53935).
 */

import React, {
  useRef,
  useEffect,
  useCallback,
  useMemo,
  useState,
} from "react";

const POINT_RADIUS = 5;
const POINT_COLOR = "#e53935";
const POINT_STROKE = "#1a1a1a";
const ERASER_HIT_RADIUS = 35;
const ERASER_HOVER_STROKE = "#ffeb3b";

export function AnnotationCanvas({
  imageSrc,
  imageSize,
  spots,
  tool,
  onSpotsChange,
  disabled,
}) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const imageCacheRef = useRef(null);
  const [containerSize, setContainerSize] = useState({ w: 0, h: 0 });
  const [hoveredIndex, setHoveredIndex] = useState(-1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setContainerSize({
        w: el.getBoundingClientRect().width,
        h: el.getBoundingClientRect().height,
      });
    });
    ro.observe(el);
    setContainerSize({
      w: el.getBoundingClientRect().width,
      h: el.getBoundingClientRect().height,
    });
    return () => ro.disconnect();
  }, [imageSrc]);

  /* const scale = useMemo(() => {
      if (
        !imageSize?.width ||
        !imageSize?.height ||
        containerSize.w <= 0 ||
        containerSize.h <= 0
      )
        return null;
      const sx = containerSize.w / imageSize.width;
      const sy = containerSize.h / imageSize.height;
      return Math.min(sx, sy, 2);
    }, [imageSize, containerSize]);
  
    const displaySize = useMemo(() => {
      if (!imageSize || scale == null) return null;
      return {
        width: Math.round(imageSize.width * scale),
        height: Math.round(imageSize.height * scale),
      };
    }, [imageSize, scale]); */

  const toImageCoords = useCallback(
    (clientX, clientY) => {
      if (!imageSize || !canvasRef.current) return null;
      const rect = canvasRef.current.getBoundingClientRect();
      const x = Math.round(
        ((clientX - rect.left) / rect.width) * imageSize.width
      );
      const y = Math.round(
        ((clientY - rect.top) / rect.height) * imageSize.height
      );
      return {
        x: Math.max(0, Math.min(imageSize.width, x)),
        y: Math.max(0, Math.min(imageSize.height, y)),
      };
    },
    [imageSize]
  );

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

  const handlePointerDown = useCallback(
    (e) => {
      e.preventDefault();
      if (disabled || !imageSize || !onSpotsChange) return;
      const pt = toImageCoords(e.clientX, e.clientY);
      if (!pt) return;
      if (tool === "pen") {
        onSpotsChange([...spots, pt]);
      } else if (tool === "eraser") {
        const idx = findNearestSpotIndex(pt);
        if (idx >= 0) onSpotsChange(spots.filter((_, i) => i !== idx));
      }
    },
    [
      disabled,
      imageSize,
      tool,
      spots,
      onSpotsChange,
      toImageCoords,
      findNearestSpotIndex,
    ]
  );

  const handlePointerMove = useCallback(
    (e) => {
      if (tool !== "eraser" || disabled) {
        setHoveredIndex(-1);
        return;
      }
      const pt = toImageCoords(e.clientX, e.clientY);
      setHoveredIndex(findNearestSpotIndex(pt));
    },
    [tool, disabled, toImageCoords, findNearestSpotIndex]
  );

  const handlePointerLeave = useCallback(() => setHoveredIndex(-1), []);

  /* const redraw = useCallback(
      (ctx, img, w, h) => {
        if (!ctx || !img || !imageSize) return;
        ctx.drawImage(img, 0, 0, w, h);
        spots.forEach(({ x, y }, i) => {
          const sx = (x / imageSize.width) * w;
          const sy = (y / imageSize.height) * h;
          const isHovered = tool === "eraser" && i === hoveredIndex;
          ctx.fillStyle = POINT_COLOR;
          ctx.strokeStyle = isHovered ? ERASER_HOVER_STROKE : POINT_STROKE;
          ctx.lineWidth = isHovered ? 3 : 1;
          ctx.beginPath();
          ctx.arc(sx, sy, POINT_RADIUS, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      },
      [imageSize, spots, tool, hoveredIndex]
    );
   */

  const redraw = useCallback(
    (ctx, img, w, h) => {
      if (!ctx || !img || !imageSize) return;

      // ✅ CLEAR FIRST
      ctx.clearRect(0, 0, w, h);

      // draw image
      ctx.drawImage(img, 0, 0, w, h);

      // draw spots
      spots.forEach(({ x, y }, i) => {
        const sx = (x / imageSize.width) * w;
        const sy = (y / imageSize.height) * h;
        const isHovered = tool === "eraser" && i === hoveredIndex;

        ctx.beginPath();
        ctx.arc(sx, sy, POINT_RADIUS, 0, Math.PI * 2);
        ctx.fillStyle = POINT_COLOR;
        ctx.fill();
        ctx.lineWidth = isHovered ? 3 : 1;
        ctx.strokeStyle = isHovered ? ERASER_HOVER_STROKE : POINT_STROKE;
        ctx.stroke();
      });
    },
    [imageSize, spots, tool, hoveredIndex]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imageSize) return;

    // ✅ 1:1 canvas size (original image resolution)
    canvas.width = imageSize.width;
    canvas.height = imageSize.height;

    const img = imageCacheRef.current;
    if (img && img.complete) {
      redraw(canvas.getContext("2d"), img, imageSize.width, imageSize.height);
    }
  }, [imageSize, redraw]);

  useEffect(() => {
    if (!imageSrc || !displaySize || !imageSize) return;
    const cached = imageCacheRef.current;
    if (cached && cached.src === imageSrc && cached.complete) {
      redraw(
        canvasRef.current?.getContext("2d"),
        cached,
        imageSize.width,
        imageSize.height
      );
      return;
    }
    imageCacheRef.current = null;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imageCacheRef.current = img;
      redraw(
        canvasRef.current?.getContext("2d"),
        img,
        imageSize.width,
        imageSize.height
      );
    };
    img.src = imageSrc;
  }, [imageSrc, imageSize, displaySize, spots]);

  useEffect(() => {
    if (!displaySize || !imageSrc) return;
    const img = imageCacheRef.current;
    if (!img || img.src !== imageSrc || !img.complete) return;
    redraw(
      canvasRef.current?.getContext("2d"),
      img,
      imageSize.width,
      imageSize.height
    );
  }, [displaySize, imageSrc, spots, tool, hoveredIndex, redraw]);

  if (!imageSrc || !imageSize) return null;

  return (
    <div
      ref={containerRef}
      className="canvas-container"
      style={{
        cursor: disabled
          ? "default"
          : tool === "pen"
          ? "crosshair"
          : tool === "eraser"
          ? "pointer"
          : "default",
      }}
    >
      <canvas
        ref={canvasRef}
        className="annotation-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      />
    </div>
  );
}
