import { useEffect, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
const clamp = (value: number, viewport: number) =>
  Math.max(320, Math.min(value, 600, viewport * 0.48));
export function useManifestWidth() {
  const [preferred, setPreferred] = useState(() => {
    try {
      const raw = localStorage.getItem("loadplan.manifestWidth");
      return raw && Number.isFinite(Number(raw))
        ? Math.max(320, Math.min(600, Number(raw)))
        : 480;
    } catch {
      return 480;
    }
  });
  const [viewport, setViewport] = useState(window.innerWidth);
  const width = clamp(preferred, viewport);
  useEffect(() => {
    const resize = () => setViewport(window.innerWidth);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("loadplan.manifestWidth", String(preferred));
    } catch {}
  }, [preferred]);
  return {
    width,
    separatorProps: {
      onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          setPreferred(
            clamp(
              e.clientX -
                (e.currentTarget.closest("main")?.getBoundingClientRect()
                  .left ?? 0),
              viewport,
            ),
          );
      },
      onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          e.currentTarget.releasePointerCapture(e.pointerId);
      },
      onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          setPreferred(
            clamp(width + (e.key === "ArrowRight" ? 20 : -20), viewport),
          );
        }
      },
    },
  };
}
