import { reconcileCargo } from "./reconcileCargo";
import { buildPackageSummary } from "../domain/packageSummary";
import { buildPackageLabel } from "./packageLabel";
import type { LabelDensity } from "./packageLabel";
import { useI18n } from "../i18n/I18n";
import { useEffect, useRef, useState } from "react";
import type { DragEvent } from "react";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Cargo, Plan, View } from "../domain/types";
import {
  dimensions,
  snapPosition,
  unloadBlockers,
  validatePlacement,
} from "../domain/geometry";
import { colorForLot } from "../domain/delivery";
import { yardBounds, yardLayout } from "../domain/yard";
import { resolveDropTarget } from "./dropTarget";
import { DoubleTapSession } from "./doubleTapSession";
import { PointerSession } from "./pointerSession";
import { buildCargo, buildTruck, disposeGroup, label } from "./models";
export type Layer = "all" | "lower" | "upper";
export interface SceneApi {
  dropAtClient: (id: string, x: number, y: number) => void;
}
interface Props {
  labelDensity?: LabelDensity;
  plan: Plan;
  selected: string | null;
  focus: { id: string } | null;
  selectedLot: string | null;
  view: View;
  mode: "orbit" | "move";
  layer: Layer;
  explode: boolean;
  snap: boolean;
  yardVisible: boolean;
  onReady: (api: SceneApi | null) => void;
  onSelect: (id: string) => void;
  onSmartAction: (id: string) => void;
  onMove: (c: Cargo) => void;
  onDropCargo: (
    id: string,
    x: number,
    z: number,
    target: "truck" | "yard",
  ) => void;
  onError: (message: string) => void;
}
interface Runtime {
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  renderer: T.WebGLRenderer;
  controls: OrbitControls;
  truck: T.Group;
  cargo: T.Group;
  bounds: T.Group;
  yard: T.Group;
  cancelDrag?: () => void;
  resetTap?: () => void;
  fit?: () => void;
}
export default function TruckScene(props: Props) {
  const { t, language } = useI18n();

  const mount = useRef<HTMLDivElement>(null),
    runtime = useRef<Runtime | null>(null),
    latest = useRef(props),
    api = useRef<SceneApi | null>(null);
  const [fallback, setFallback] = useState(false);
  latest.current = props;
  const yardShape = yardBounds(props.plan);
  useEffect(() => {
    const host = mount.current!;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "low-power",
      });
    } catch {
      setFallback(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.setClearColor("#eef0e9", 0);
    renderer.domElement.setAttribute(
      "aria-label",
      t("三维货车与待装区；拖动货物，或通过参数和按钮装卸"),
    );
    host.appendChild(renderer.domElement);
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(36, 1, 0.05, 10000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.1;
    controls.minDistance = 4;
    controls.maxDistance = 6000;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.touches.ONE = T.TOUCH.ROTATE;
    controls.touches.TWO = T.TOUCH.DOLLY_PAN;
    scene.add(new T.HemisphereLight("#ffffff", "#b9c4b3", 3));
    const sun = new T.DirectionalLight("#fff4df", 4);
    sun.position.set(-6, 12, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -18,
      right: 18,
      top: 18,
      bottom: -18,
    });
    sun.shadow.bias = -0.0004;
    scene.add(sun);
    const floor = new T.Mesh(
      new T.PlaneGeometry(3000, 3000),
      new T.ShadowMaterial({ opacity: 0.13 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.position.y = -0.01;
    scene.add(floor);
    const grid = new T.GridHelper(100, 100, "#cdd4ca", "#dde2d8");
    grid.position.y = -0.02;
    scene.add(grid);
    const truck = new T.Group(),
      cargo = new T.Group(),
      bounds = new T.Group(),
      yard = new T.Group();
    scene.add(truck, cargo, bounds, yard);
    runtime.current = {
      scene,
      camera,
      renderer,
      controls,
      truck,
      cargo,
      bounds,
      yard,
    };
    const resize = () => {
      const w = host.clientWidth,
        h = host.clientHeight;
      if (w && h) {
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        runtime.current?.fit?.();
      }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    const raycaster = new T.Raycaster(),
      pointer = new T.Vector2();
    let drag: {
      c: Cargo;
      start: T.Vector3;
      group: T.Object3D;
      origin: T.Vector3;
      next: Cargo;
      plane: T.Plane;
      pointerId: number;
    } | null = null;
    let down: { x: number; y: number; id: string; pointerId: number } | null =
      null;
    const pointerSession = new PointerSession(),
      doubleTap = new DoubleTapSession();
    runtime.current!.resetTap = () => doubleTap.reset();
    const cast = (x: number, y: number) => {
      const r = renderer.domElement.getBoundingClientRect();
      pointer.set(
        ((x - r.left) / r.width) * 2 - 1,
        (-(y - r.top) / r.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);
    };
    const dropAtClient = (id: string, x: number, y: number) => {
      const p = latest.current,
        rect = renderer.domElement.getBoundingClientRect();
      if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
        p.onError(t("请拖到场景里的货车或待装区再松开"));
        return;
      }
      if (p.explode) {
        p.onError(t("请先关闭分层展开，再放置货物"));
        return;
      }
      cast(x, y);
      const surface = resolveDropTarget(
        raycaster,
        { truck, cargo, yard },
        p.plan,
        id,
      );
      if (surface) {
        p.onDropCargo(id, surface.x, surface.z, surface.target);
        return;
      }
      const ground = new T.Vector3(),
        deck = new T.Vector3(),
        b = yardBounds(p.plan);
      if (
        p.yardVisible &&
        raycaster.ray.intersectPlane(
          new T.Plane(new T.Vector3(0, 1, 0), 0),
          ground,
        ) &&
        ground.x >= b.minX &&
        ground.x <= b.maxX &&
        ground.z >= 0 &&
        ground.z <= b.maxZ
      ) {
        p.onDropCargo(id, ground.x, ground.z, "yard");
        return;
      }
      if (
        raycaster.ray.intersectPlane(
          new T.Plane(new T.Vector3(0, 1, 0), -p.plan.vehicle.deckHeight),
          deck,
        )
      )
        p.onDropCargo(id, deck.x, deck.z, "truck");
    };
    api.current = { dropAtClient };
    latest.current.onReady(api.current);
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || drag) return;
      cast(e.clientX, e.clientY);
      const hit = raycaster.intersectObjects(cargo.children, true).find((h) => {
        let o: T.Object3D | null = h.object;
        while (o && o.parent !== cargo) o = o.parent;
        return !!o?.userData.cargoId;
      });
      if (!hit) {
        doubleTap.reset();
        return;
      }
      let g: T.Object3D = hit.object;
      while (g.parent !== cargo && g.parent) g = g.parent;
      const p = latest.current,
        c = p.plan.cargo.find((c) => c.id === g.userData.cargoId);
      if (!c) return;
      down = { x: e.clientX, y: e.clientY, id: c.id, pointerId: e.pointerId };
      if (p.mode !== "move" || p.explode) return;
      if (c.status === "loaded" && unloadBlockers(c, p.plan.cargo).length) {
        p.onError(t("请先移开上层货物；隐藏不能取消承托关系"));
        return;
      }
      const plane = new T.Plane(
        new T.Vector3(0, 1, 0),
        -(g.position.y + dimensions(c).height / 2),
      );
      const start = new T.Vector3();
      if (!raycaster.ray.intersectPlane(plane, start)) return;
      if (!pointerSession.begin(e.pointerId)) return;
      controls.enabled = false;
      drag = {
        c: { ...c },
        start,
        group: g,
        origin: g.position.clone(),
        next: { ...c },
        plane,
        pointerId: e.pointerId,
      };
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!drag || !pointerSession.owns(e.pointerId)) return;
      cast(e.clientX, e.clientY);
      const point = new T.Vector3();
      if (!raycaster.ray.intersectPlane(drag.plane, point)) return;
      const delta = point.sub(drag.start),
        p = latest.current;
      let next = {
        ...drag.c,
        x: Math.round((drag.c.x + delta.x) * 1000) / 1000,
        z: Math.round((drag.c.z + delta.z) * 1000) / 1000,
      };
      if (p.snap && drag.c.status === "loaded")
        next = snapPosition(next, p.plan.cargo, p.plan.vehicle);
      drag.next = next;
      drag.group.position.x =
        drag.origin.x +
        (drag.c.status === "loaded" ? next.x - drag.c.x : delta.x);
      drag.group.position.z =
        drag.origin.z +
        (drag.c.status === "loaded" ? next.z - drag.c.z : delta.z);
      renderer.domElement.style.cursor = "grabbing";
    };
    const onUp = (e: PointerEvent) => {
      if (drag && !pointerSession.owns(e.pointerId)) return;
      pointerSession.end(e.pointerId);
      const moved = down
        ? Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 6
        : false;
      if (drag) {
        const p = latest.current,
          c = drag.c,
          position = drag.group.position.clone();
        drag.group.position.copy(drag.origin);
        if (moved) {
          if (p.yardVisible && position.x < -p.plan.vehicle.width / 2 - 0.4)
            p.onDropCargo(c.id, position.x, position.z, "yard");
          else if (c.status === "loaded") {
            const error = validatePlacement(
              drag.next,
              p.plan.cargo,
              p.plan.vehicle,
            );
            if (error) p.onError(error);
            else p.onMove(drag.next);
          } else dropAtClient(c.id, e.clientX, e.clientY);
        }
        drag = null;
        controls.enabled = true;
        if (renderer.domElement.hasPointerCapture(e.pointerId))
          renderer.domElement.releasePointerCapture(e.pointerId);
      }
      if (moved) doubleTap.reset();
      if (down && down.pointerId === e.pointerId && !moved) {
        if (doubleTap.tap(down.id, e.clientX, e.clientY, e.timeStamp))
          latest.current.onSmartAction(down.id);
        else latest.current.onSelect(down.id);
      }
      down = null;
      renderer.domElement.style.cursor = "";
    };
    const cancel = (event?: PointerEvent) => {
      if (event && drag && !pointerSession.owns(event.pointerId)) return;
      pointerSession.reset();
      if (drag) {
        drag.group.position.copy(drag.origin);
        if (renderer.domElement.hasPointerCapture(drag.pointerId))
          renderer.domElement.releasePointerCapture(drag.pointerId);
      }
      drag = null;
      down = null;
      controls.enabled = true;
    };
    runtime.current!.cancelDrag = () => cancel();
    const contextLost = (e: Event) => {
      e.preventDefault();
      setFallback(true);
    };
    const el = renderer.domElement;
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", cancel);
    el.addEventListener("webglcontextlost", contextLost);
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      controls.update();
      renderer.render(scene, camera);
    };
    tick();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", cancel);
      el.removeEventListener("webglcontextlost", contextLost);
      controls.dispose();
      disposeGroup(scene);
      renderer.dispose();
      el.remove();
      runtime.current = null;
      latest.current.onReady(null);
      api.current = null;
    };
  }, []);
  useEffect(() => {
    runtime.current?.resetTap?.();
  }, [props.plan, props.view, props.mode, props.explode]);
  useEffect(() => {
    runtime.current?.renderer.domElement.setAttribute(
      "aria-label",
      t("三维货车与待装区；拖动货物，或通过参数和按钮装卸"),
    );
  }, [language, t]);
  useEffect(() => {
    runtime.current?.cancelDrag?.();
  }, [
    props.plan,
    props.selected,
    props.selectedLot,
    props.layer,
    props.explode,
    props.yardVisible,
    props.view,
    props.mode,
  ]);
  useEffect(() => {
    const r = runtime.current;
    if (!r) return;
    disposeGroup(r.truck);
    r.truck.clear();
    r.truck.add(buildTruck(props.plan.vehicle));
    disposeGroup(r.bounds);
    r.bounds.clear();
    const v = props.plan.vehicle;
    const edges = new T.LineSegments(
      new T.EdgesGeometry(
        new T.BoxGeometry(
          v.width,
          Math.max(0.01, v.maxHeight - v.deckHeight),
          v.length,
        ),
      ),
      new T.LineBasicMaterial({
        color: "#75968b",
        transparent: true,
        opacity: 0.19,
      }),
    );
    edges.position.set(0, (v.maxHeight + v.deckHeight) / 2, v.length / 2);
    r.bounds.add(edges);
  }, [props.plan.vehicle]);
  useEffect(() => {
    const r = runtime.current;
    if (!r) return;
    const layout = yardLayout(props.plan);
    const records: { id: string; key: string }[] = [];
    const factories = new Map<string, () => T.Group>();
    for (const c of props.plan.cargo) {
      if (c.hidden) continue;
      const loaded = c.status === "loaded";
      if (
        loaded &&
        !(
          props.layer === "all" ||
          (props.layer === "lower" ? c.y < 0.01 : c.y >= 0.01)
        )
      )
        continue;
      const pack = loaded ? null : layout.find((p) => p.id === c.id);
      if (!loaded && (!props.yardVisible || !pack)) continue;
      const selected = c.id === props.selected;
      const orderHighlight = c.lot === props.selectedLot;
      const density = props.labelDensity ?? "compact";
      const lines = buildPackageLabel(
        buildPackageSummary(props.plan, c.id)!,
        density === "id" || (density === "compact" && !selected)
          ? "id"
          : "compact",
      ).map((line) =>
        line
          .replace("Order not entered", t("Order not entered"))
          .replace("Not recorded", t("Not recorded"))
          .replace("Measured", t("Measured"))
          .replace("Estimated", t("Estimated")),
      );
      const key = JSON.stringify({
        shape: [
          c.kind,
          c.lot,
          c.width,
          c.height,
          c.length,
          c.quantity,
          c.perLayer,
          c.bearerHeight,
          c.bearerCount,
          c.bearerWidth,
          c.bearerDirection,
          c.rotated,
          c.layerCounts,
          c.composition,
          c.unitWidth,
          c.unitHeight,
        ],
        loaded,
        selected,
        orderHighlight,
        explode: loaded && props.explode,
        vehicle: [
          props.plan.vehicle.width,
          loaded ? props.plan.vehicle.deckHeight : 0,
        ],
        position: loaded ? [c.x, c.y, c.z] : [pack!.x, pack!.z],
        lines,
      });
      records.push({ id: c.id, key });
      factories.set(c.id, () => {
        if (loaded)
          return buildCargo(
            c,
            props.plan.vehicle,
            selected,
            props.explode,
            lines,
            orderHighlight,
          );
        const d = dimensions(c),
          group = buildCargo(
            { ...c, x: 0, z: 0, y: 0 },
            { ...props.plan.vehicle, deckHeight: 0 },
            selected,
            false,
            lines,
            orderHighlight,
          );
        group.position.set(
          pack!.x + d.width / 2,
          0.025,
          pack!.z + d.length / 2,
        );
        return group;
      });
    }
    reconcileCargo(
      r.cargo,
      records,
      (id) => factories.get(id)!(),
      disposeGroup,
    );
  }, [
    props.plan.cargo,
    props.plan.lots,
    props.plan.vehicle,
    props.selected,
    props.selectedLot,
    props.layer,
    props.explode,
    props.yardVisible,
    props.labelDensity,
    language,
  ]);
  useEffect(() => {
    const r = runtime.current;
    if (!r) return;
    disposeGroup(r.yard);
    r.yard.clear();
    r.yard.visible = props.yardVisible;
    const b = yardBounds(props.plan),
      w = b.maxX - b.minX,
      l = b.maxZ - b.minZ;
    const surface = new T.Mesh(
      new T.PlaneGeometry(w, l),
      new T.MeshStandardMaterial({
        color: "#dce3ca",
        transparent: true,
        opacity: 0.45,
        roughness: 1,
      }),
    );
    surface.rotation.x = -Math.PI / 2;
    surface.position.set((b.minX + b.maxX) / 2, 0.008, (b.minZ + b.maxZ) / 2);
    surface.receiveShadow = true;
    r.yard.add(surface);
    const points = [
      new T.Vector3(b.minX, 0.02, b.minZ),
      new T.Vector3(b.maxX, 0.02, b.minZ),
      new T.Vector3(b.maxX, 0.02, b.maxZ),
      new T.Vector3(b.minX, 0.02, b.maxZ),
      new T.Vector3(b.minX, 0.02, b.minZ),
    ];
    const boundary = new T.Line(
      new T.BufferGeometry().setFromPoints(points),
      new T.LineDashedMaterial({
        color: "#a8ad77",
        dashSize: 0.2,
        gapSize: 0.13,
      }),
    );
    boundary.computeLineDistances();
    r.yard.add(boundary);
    const tag = label(t("待装 / 卸货区"), "#e5e9d6", "#687950", 2.15);
    tag.position.set((b.minX + b.maxX) / 2, 0.18, b.maxZ + 0.35);
    r.yard.add(tag);
  }, [
    props.yardVisible,
    yardShape.minX,
    yardShape.maxX,
    yardShape.maxZ,
    language,
  ]);
  useEffect(() => {
    const r = runtime.current;
    if (!r) return;
    const fit = () => {
      const v = props.plan.vehicle,
        b = yardBounds(props.plan);
      const bbox = new T.Box3(
        new T.Vector3(props.yardVisible ? b.minX : -v.width / 2, 0, -2.5),
        new T.Vector3(
          v.width / 2,
          Math.max(3.5, v.cabHeight),
          props.yardVisible ? Math.max(v.length, b.maxZ + 0.7) : v.length,
        ),
      );
      const focused = props.plan.cargo.find(pack => pack.id === props.focus?.id && !pack.hidden);
      if (focused) {
        const size = dimensions(focused);
        const loaded = focused.status === "loaded";
        const yard = loaded ? null : yardLayout(props.plan).find(pack => pack.id === focused.id);
        const visible = loaded
          ? props.layer === "all" || (props.layer === "lower" ? focused.y < 0.01 : focused.y >= 0.01)
          : props.yardVisible && yard;
        if (visible) {
          const x = yard?.x ?? focused.x - v.width / 2;
          const y = loaded ? focused.y + v.deckHeight : 0;
          const z = yard?.z ?? focused.z;
          bbox.set(
            new T.Vector3(x, y, z),
            new T.Vector3(x + size.width, y + size.height, z + size.length),
          );
        }
      }
      const center = bbox.getCenter(new T.Vector3()),
        direction =
          props.view === "top"
            ? new T.Vector3(0, 1, 0.001)
            : props.view === "rear"
              ? new T.Vector3(0, 0.18, 1)
              : props.view === "side"
                ? new T.Vector3(-1, 0.2, 0)
                : new T.Vector3(-1, 0.85, 1.1);
      direction.normalize();
      const right = new T.Vector3()
          .crossVectors(new T.Vector3(0, 1, 0), direction)
          .normalize(),
        up = new T.Vector3().crossVectors(direction, right).normalize();
      const tan = Math.tan(T.MathUtils.degToRad(r.camera.fov / 2));
      let distance = 5;
      for (const x of [bbox.min.x, bbox.max.x])
        for (const y of [bbox.min.y, bbox.max.y])
          for (const z of [bbox.min.z, bbox.max.z]) {
            const delta = new T.Vector3(x, y, z).sub(center),
              depth = delta.dot(direction);
            distance = Math.max(
              distance,
              Math.abs(delta.dot(right)) / (tan * r.camera.aspect) + depth,
              Math.abs(delta.dot(up)) / tan + depth,
            );
          }
      r.controls.target.copy(center);
      r.camera.position.copy(
        center.clone().addScaledVector(direction, distance * 1.14),
      );
      r.camera.lookAt(center);
      r.controls.update();
    };
    r.fit = fit;
    fit();
  }, [
    props.focus,
    props.focus ? props.plan.cargo : undefined,
    props.layer,
    props.view,
    props.plan.vehicle.deckHeight,
    props.plan.vehicle.cabHeight,
    props.plan.vehicle.length,
    props.plan.vehicle.width,
    props.yardVisible,
    yardShape.minX,
    yardShape.maxZ,
  ]);
  const drop = (e: DragEvent) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("application/x-loadplan-cargo");
    if (id) api.current?.dropAtClient(id, e.clientX, e.clientY);
  };
  return (
    <div
      className="scene-mount"
      ref={mount}
      data-testid="truck-scene"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("application/x-loadplan-cargo")) {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
        }
      }}
      onDrop={drop}
    >
      {fallback && (
        <div className="fallback">
          <strong>{t("俯视操作模式")}</strong>
          <p>
            {t("当前设备无法使用 3D。可用货物详情按钮在待装区和货车之间转移。")}
          </p>
          <div
            className="fallback-deck"
            style={{
              aspectRatio: `${props.plan.vehicle.width}/${props.plan.vehicle.length}`,
            }}
          >
            {props.plan.cargo
              .filter(
                (c) =>
                  !c.hidden &&
                  c.status === "loaded" &&
                  (props.layer === "all" ||
                    (props.layer === "lower" ? c.y < 0.01 : c.y >= 0.01)),
              )
              .sort((a, b) => a.y - b.y)
              .map((c) => {
                const d = dimensions(c);
                return (
                  <button
                    key={c.id}
                    onClick={() => props.onSelect(c.id)}
                    onDoubleClick={() => props.onSmartAction(c.id)}
                    style={{
                      left: `${(c.x / props.plan.vehicle.width) * 100}%`,
                      top: `${(c.z / props.plan.vehicle.length) * 100}%`,
                      width: `${(d.width / props.plan.vehicle.width) * 100}%`,
                      height: `${(d.length / props.plan.vehicle.length) * 100}%`,
                      background: colorForLot(c.lot),
                      outline:
                        (props.selected === c.id || props.selectedLot === c.lot)
                          ? "3px solid #182f28"
                          : undefined,
                    }}
                  >
                    {c.id}
                  </button>
                );
              })}
          </div>
          <strong>{t("待装 / 已卸货物")}</strong>
          {props.plan.cargo
            .filter((c) => !c.hidden && c.status !== "loaded")
            .map((c) => (
              <button
                className="secondary"
                key={c.id}
                onClick={() => props.onSelect(c.id)}
                onDoubleClick={() => props.onSmartAction(c.id)}
              >
                {c.id} · {c.name}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
