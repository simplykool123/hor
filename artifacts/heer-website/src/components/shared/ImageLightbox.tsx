import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, ChevronLeft, ChevronRight } from "lucide-react";

export interface LightboxImage {
  id: string;
  url: string;
  alt_text: string | null;
}

interface ImageLightboxProps {
  open: boolean;
  images: LightboxImage[];
  index: number;
  onClose: () => void;
  onIndexChange: (i: number) => void;
  productName: string;
}

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const SWIPE_THRESHOLD = 60;

interface PointerState {
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  startTime: number;
}

export function ImageLightbox({
  open,
  images,
  index,
  onClose,
  onIndexChange,
  productName,
}: ImageLightboxProps) {
  const [scale, setScale] = useState(1);
  const [tx, setTx] = useState(0);
  const [ty, setTy] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [transitioning, setTransitioning] = useState(false);

  // Refs for active gesture state — kept out of React state to avoid
  // re-renders on every touchmove tick.
  const pointersRef = useRef<Map<number, PointerState>>(new Map());
  const pinchStartRef = useRef<{ dist: number; scale: number; cx: number; cy: number; tx: number; ty: number } | null>(null);
  const lastTapRef = useRef<number>(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const total = images.length;
  const current = images[index];

  const resetZoom = useCallback(() => {
    setScale(1);
    setTx(0);
    setTy(0);
  }, []);

  const goTo = useCallback(
    (next: number) => {
      if (next < 0 || next >= total) return;
      resetZoom();
      onIndexChange(next);
    },
    [total, onIndexChange, resetZoom],
  );

  const goPrev = useCallback(() => goTo(index - 1), [goTo, index]);
  const goNext = useCallback(() => goTo(index + 1), [goTo, index]);

  // Reset zoom whenever the active image changes externally.
  useEffect(() => {
    resetZoom();
    setDragOffset(0);
  }, [index, resetZoom]);

  // Lock body scroll + handle keyboard while open.
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") goPrev();
      else if (e.key === "ArrowRight") goNext();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, goPrev, goNext]);

  // Clamp pan so the image can't be dragged completely off-screen.
  const clampPan = useCallback(
    (x: number, y: number, s: number) => {
      const el = containerRef.current;
      if (!el) return { x, y };
      const w = el.clientWidth;
      const h = el.clientHeight;
      const maxX = ((s - 1) * w) / 2;
      const maxY = ((s - 1) * h) / 2;
      return {
        x: Math.max(-maxX, Math.min(maxX, x)),
        y: Math.max(-maxY, Math.min(maxY, y)),
      };
    },
    [],
  );

  function distance(a: PointerState, b: PointerState) {
    const dx = a.lastX - b.lastX;
    const dy = a.lastY - b.lastY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointersRef.current.set(e.pointerId, {
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      startTime: performance.now(),
    });

    if (pointersRef.current.size === 2) {
      const [a, b] = Array.from(pointersRef.current.values());
      pinchStartRef.current = {
        dist: distance(a, b),
        scale,
        cx: (a.lastX + b.lastX) / 2,
        cy: (a.lastY + b.lastY) / 2,
        tx,
        ty,
      };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = pointersRef.current.get(e.pointerId);
    if (!p) return;
    p.lastX = e.clientX;
    p.lastY = e.clientY;

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const [a, b] = Array.from(pointersRef.current.values());
      const dist = distance(a, b);
      const start = pinchStartRef.current;
      const nextScale = Math.max(
        MIN_SCALE,
        Math.min(MAX_SCALE, (dist / start.dist) * start.scale),
      );
      setScale(nextScale);
      // Keep pinch midpoint stable: adjust pan so the centre between fingers
      // stays anchored to the same image point as the gesture began.
      const midX = (a.lastX + b.lastX) / 2;
      const midY = (a.lastY + b.lastY) / 2;
      const ratio = nextScale / start.scale;
      const nx = start.tx + (midX - start.cx) - (start.cx - start.tx) * (ratio - 1);
      const ny = start.ty + (midY - start.cy) - (start.cy - start.ty) * (ratio - 1);
      const c = clampPan(nx, ny, nextScale);
      setTx(c.x);
      setTy(c.y);
      return;
    }

    if (pointersRef.current.size === 1) {
      const dx = p.lastX - p.startX;
      const dy = p.lastY - p.startY;
      if (scale > 1) {
        // Pan when zoomed in — use incremental movement.
        const cl = clampPan(tx + (e.movementX || 0), ty + (e.movementY || 0), scale);
        setTx(cl.x);
        setTy(cl.y);
      } else if (Math.abs(dx) > Math.abs(dy)) {
        // Horizontal swipe between images.
        setDragOffset(dx);
      }
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const p = pointersRef.current.get(e.pointerId);
    pointersRef.current.delete(e.pointerId);

    if (pointersRef.current.size < 2) pinchStartRef.current = null;

    if (!p) return;

    const dx = p.lastX - p.startX;
    const dy = p.lastY - p.startY;
    const elapsed = performance.now() - p.startTime;
    const moved = Math.abs(dx) > 5 || Math.abs(dy) > 5;

    // Tap / double-tap (only when no remaining pointers and image isn't being panned).
    if (!moved && elapsed < 300 && pointersRef.current.size === 0) {
      const now = performance.now();
      if (now - lastTapRef.current < 280) {
        // Double-tap → toggle zoom.
        if (scale > 1) {
          resetZoom();
        } else {
          setScale(2.5);
        }
        lastTapRef.current = 0;
      } else {
        lastTapRef.current = now;
      }
      return;
    }

    if (scale === 1 && pointersRef.current.size === 0) {
      // Commit swipe if past threshold.
      if (dx > SWIPE_THRESHOLD && index > 0) {
        setTransitioning(true);
        setDragOffset(0);
        goPrev();
      } else if (dx < -SWIPE_THRESHOLD && index < total - 1) {
        setTransitioning(true);
        setDragOffset(0);
        goNext();
      } else {
        setTransitioning(true);
        setDragOffset(0);
      }
      window.setTimeout(() => setTransitioning(false), 220);
    }
  };

  if (!open || !current) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${productName} image viewer`}
      className="fixed inset-0 z-[100] bg-black/95 flex flex-col touch-none select-none"
      data-testid="lightbox"
    >
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-3 text-white/90">
        <span className="font-accent text-xs tracking-wider uppercase" data-testid="lightbox-counter">
          {index + 1} / {total}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close image viewer"
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
          data-testid="lightbox-close"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Stage */}
      <div
        ref={containerRef}
        className="flex-1 relative overflow-hidden"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={(e) => {
          // Mouse double-click zoom toggle (touch double-tap handled in pointerUp).
          e.preventDefault();
          if (scale > 1) resetZoom();
          else setScale(2.5);
        }}
      >
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            transform: `translate3d(${dragOffset}px, 0, 0)`,
            transition: transitioning ? "transform 200ms ease-out" : "none",
          }}
        >
          <img
            src={current.url}
            alt={current.alt_text ?? `${productName} image ${index + 1}`}
            draggable={false}
            className="max-w-full max-h-full object-contain"
            style={{
              transform: `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`,
              transformOrigin: "center center",
              transition: pointersRef.current.size === 0 ? "transform 180ms ease-out" : "none",
              willChange: "transform",
            }}
            data-testid="lightbox-image"
          />
        </div>

        {/* Prev / Next (desktop). Hidden when zoomed-in to avoid hijacking pan. */}
        {scale === 1 && index > 0 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous image"
            className="hidden md:flex absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center transition-colors"
            data-testid="lightbox-prev"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}
        {scale === 1 && index < total - 1 && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Next image"
            className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center transition-colors"
            data-testid="lightbox-next"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      {/* Bottom thumbnails */}
      {total > 1 && (
        <div className="px-3 pb-4 pt-2 overflow-x-auto" data-testid="lightbox-thumbs">
          <div className="flex gap-2 justify-center min-w-min mx-auto">
            {images.map((img, i) => (
              <button
                key={img.id}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Go to image ${i + 1}`}
                className={`shrink-0 w-14 h-14 rounded-lg overflow-hidden border-2 transition-all ${
                  i === index ? "border-white" : "border-white/20 opacity-60 hover:opacity-100"
                }`}
                data-testid={`lightbox-thumb-${i}`}
              >
                <img src={img.url} alt="" className="w-full h-full object-cover" draggable={false} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
