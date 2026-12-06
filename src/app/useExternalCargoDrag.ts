import { useEffect, useRef, useState } from "react";
import type { Dispatch, PointerEvent, RefObject, SetStateAction } from "react";
import type { SceneApi } from "../scene/TruckScene";
interface Drag {
  id: string;
  pointerId: number;
  x: number;
  y: number;
}
export function useExternalCargoDrag(
  api: RefObject<SceneApi | null>,
  scene: RefObject<HTMLElement | null>,
  select: Dispatch<SetStateAction<string | null>>,
  showYard: Dispatch<SetStateAction<boolean>>,
) {
  const [externalDrag, setExternalDrag] = useState<Drag | null>(null);
  const drag = useRef<Drag | null>(null);
  const startCardDrag = (e: PointerEvent, id: string) => {
    if (e.button !== 0 || drag.current) return;
    e.preventDefault();
    select(id);
    showYard(true);
    drag.current = { id, pointerId: e.pointerId, x: e.clientX, y: e.clientY };
    setExternalDrag(drag.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (window.innerWidth < 900)
      scene.current?.scrollIntoView({ block: "start", behavior: "instant" });
  };
  useEffect(() => {
    const move = (e: globalThis.PointerEvent) => {
      if (!drag.current || drag.current.pointerId !== e.pointerId) return;
      e.preventDefault();
      setExternalDrag({ ...drag.current, x: e.clientX, y: e.clientY });
    };
    const finish = (e: globalThis.PointerEvent) => {
      const d = drag.current;
      if (!d || d.pointerId !== e.pointerId) return;
      drag.current = null;
      setExternalDrag(null);
      api.current?.dropAtClient(d.id, e.clientX, e.clientY);
    };
    const cancel = (e: globalThis.PointerEvent) => {
      if (drag.current && drag.current.pointerId !== e.pointerId) return;
      drag.current = null;
      setExternalDrag(null);
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", cancel);
    };
  }, [api]);
  return { externalDrag, startCardDrag };
}
