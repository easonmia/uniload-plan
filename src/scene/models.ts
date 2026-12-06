import { bearerLayout } from "../domain/bearerLayout";
import { compositionFacts } from "../domain/packageComposition";
import * as T from "three";
import { buildTimberProfile } from "./timberModel";
import type { Cargo, Vehicle } from "../domain/types";
import { dimensions } from "../domain/geometry";
import { colorForLot } from "../domain/delivery";
const mat = (color: string, metalness = 0, roughness = 0.72) =>
  new T.MeshStandardMaterial({ color, metalness, roughness });
function box(
  g: T.Group,
  size: number[],
  pos: number[],
  color: string,
  metal = 0,
) {
  const m = new T.Mesh(
    new T.BoxGeometry(...(size as [number, number, number])),
    mat(color, metal),
  );
  m.position.set(...(pos as [number, number, number]));
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
function cylinder(
  g: T.Group,
  r: number,
  depth: number,
  pos: number[],
  color: string,
  rotation = "x",
) {
  const m = new T.Mesh(
    new T.CylinderGeometry(r, r, depth, 24),
    mat(color, 0.2),
  );
  m.position.set(...(pos as [number, number, number]));
  if (rotation === "x") m.rotation.z = Math.PI / 2;
  m.castShadow = true;
  g.add(m);
  return m;
}
function bar(
  g: T.Group,
  a: number[],
  b: number[],
  width: number,
  color: string,
) {
  const start = new T.Vector3(...(a as [number, number, number])),
    end = new T.Vector3(...(b as [number, number, number]));
  const m = box(
    g,
    [width, start.distanceTo(end), width],
    [0, 0, 0],
    color,
    0.2,
  );
  m.position.copy(start.add(end).multiplyScalar(0.5));
  m.quaternion.setFromUnitVectors(
    new T.Vector3(0, 1, 0),
    end.sub(new T.Vector3(...(a as [number, number, number]))).normalize(),
  );
  return m;
}
export function label(
  text: string | string[],
  bg: string,
  color = "#fff",
  width = 1.0,
): T.Sprite {
  const lines = Array.isArray(text) ? text : [text];
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = lines.length === 1 ? 180 : lines.length * 70 + 32;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(4, 4, 632, canvas.height - 8, 18);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.font = `600 ${lines.length === 1 ? 64 : 43}px system-ui`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((line, index) =>
    ctx.fillText(
      line.slice(0, 80),
      320,
      lines.length === 1 ? 90 : 52 + index * 70,
      590,
    ),
  );
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const sprite = new T.Sprite(
    new T.SpriteMaterial({ map: texture, depthTest: true }),
  );
  sprite.scale.set(width, (width * canvas.height) / canvas.width, 1);
  sprite.renderOrder = 10;
  return sprite;
}
function decal(
  g: T.Group,
  text: string,
  pos: number[],
  rotation: number,
  width: number,
  bg: string,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = "white";
  ctx.font = "bold 54px system-ui";
  ctx.textAlign = "center";
  ctx.fillText(text.slice(0, 18), 256, 100, 470);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(
    new T.PlaneGeometry(width, width * 0.3125),
    new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide }),
  );
  m.position.set(...(pos as [number, number, number]));
  m.rotation.y = rotation;
  g.add(m);
}
export function buildTruck(v: Vehicle): T.Group {
  const g = new T.Group(),
    w = v.width,
    l = v.length,
    dh = v.deckHeight;
  box(g, [w, 0.16, l], [0, dh - 0.08, l / 2], v.color, 0.3);
  box(g, [w - 0.12, 0.035, l - 0.06], [0, dh + 0.008, l / 2], "#b6aaa0");
  for (let x = -w / 2 + 0.15; x < w / 2; x += 0.22)
    box(g, [0.012, 0.008, l - 0.1], [x, dh + 0.029, l / 2], "#9a9085");
  for (const x of [-w / 2, w / 2]) {
    box(g, [0.055, 0.15, l], [x, dh - 0.05, l / 2], v.color, 0.5);
    for (let z = 0.3; z < l; z += 0.7) {
      box(g, [0.065, 0.06, 0.13], [x, dh - 0.04, z], "#e9c994");
    }
  }
  box(g, [1.2, 0.2, l + 1.3], [0, dh - 0.46, (l - 1.3) / 2], "#303a39", 0.5);
  for (const z of [-1.12, l - 0.95, l - 2]) {
    cylinder(g, 0.075, w, [0, 0.57, z], "#333c3d");
    for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) {
      cylinder(g, 0.51, 0.29, [x, 0.53, z], "#262e30");
      cylinder(g, 0.3, 0.31, [x, 0.53, z], "#a3acaa");
      cylinder(g, 0.16, 0.325, [x, 0.53, z], "#596665");
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        cylinder(
          g,
          0.027,
          0.34,
          [x, 0.53 + Math.cos(a) * 0.21, z + Math.sin(a) * 0.21],
          "#d6dcda",
        );
      }
    }
  }
  box(g, [w + 0.05, 0.15, 0.12], [0, 0.46, l + 0.08], "#374b4a", 0.5);
  for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) {
    box(g, [0.27, 0.12, 0.05], [x, 0.8, l + 0.045], "#bd4d3d");
    box(g, [0.11, 0.12, 0.055], [x + 0.12, 0.8, l + 0.05], "#d7a945");
  }
  decal(g, v.plate, [0, 0.77, l + 0.045], 0, 0.65, "#e4e2d6");
  const cabY = v.cabHeight - 0.985;
  box(g, [2.15, 1.75, 1.85], [0, cabY, -1.25], "#e9eeea");
  box(g, [2.22, 0.13, 1.9], [0, cabY + 0.92, -1.25], "#f8faf7");
  box(g, [1.92, 0.65, 0.028], [0, cabY + 0.43, -2.19], "#344e54", 0.3);
  box(g, [0.045, 0.66, 0.035], [0, cabY + 0.43, -2.21], "#d7dfda");
  box(g, [1.92, 0.29, 0.04], [0, cabY - 0.42, -2.2], "#263f42");
  for (let i = 0; i < 4; i++)
    box(
      g,
      [1.8, 0.024, 0.05],
      [0, cabY - 0.32 - i * 0.07, -2.23],
      "#7d9090",
      0.5,
    );
  box(g, [2.24, 0.23, 0.2], [0, cabY - 0.8, -2.18], "#cad4d0", 0.4);
  for (const x of [-0.84, 0.84])
    box(g, [0.29, 0.16, 0.055], [x, cabY - 0.66, -2.3], "#fff6cc");
  for (const s of [-1, 1]) {
    box(g, [0.03, 0.59, 0.95], [s * 1.084, cabY + 0.42, -1.46], "#3d5960", 0.3);
    box(g, [0.025, 0.07, 0.22], [s * 1.092, cabY - 0.03, -1.25], "#536864");
    bar(
      g,
      [s * 1.07, cabY + 0.42, -2.05],
      [s * 1.29, cabY + 0.42, -2.05],
      0.04,
      "#34433f",
    );
    box(g, [0.13, 0.32, 0.19], [s * 1.3, cabY + 0.43, -2.06], "#34433f");
    box(g, [0.3, 0.1, 0.7], [s * 1.1, dh - 0.05, -1.1], "#85958d", 0.5);
    decal(
      g,
      v.brand,
      [s * 1.095, cabY - 0.32, -1.3],
      (s * Math.PI) / 2,
      1.0,
      v.color,
    );
    if (v.logo)
      new T.TextureLoader().load(v.logo, (t) => {
        t.colorSpace = T.SRGBColorSpace;
        const m = new T.Mesh(
          new T.PlaneGeometry(0.9, 0.35),
          new T.MeshBasicMaterial({
            map: t,
            transparent: true,
            side: T.DoubleSide,
          }),
        );
        m.position.set(s * 1.1, cabY - 0.32, -1.3);
        m.rotation.y = (s * Math.PI) / 2;
        g.add(m);
      });
  }
  box(g, [w, 0.85, 0.07], [0, dh + 0.45, -0.02], v.color, 0.3);
  for (const x of [-w / 2, w / 2])
    box(g, [0.07, 1.15, 0.07], [x, dh + 0.56, -0.04], v.color, 0.4);
  if (v.crane) {
    box(g, [1.6, 0.18, 0.55], [0, dh + 0.08, -0.43], "#b14637", 0.4);
    cylinder(g, 0.24, 0.5, [-0.53, dh + 0.4, -0.43], "#b64e3b", "y");
    bar(
      g,
      [-0.53, dh + 0.5, -0.43],
      [-0.53, dh + 1.65, -0.43],
      0.26,
      "#c65b43",
    );
    bar(
      g,
      [-0.53, dh + 1.65, -0.43],
      [0.87, dh + 0.95, -0.43],
      0.23,
      "#c65b43",
    );
    bar(
      g,
      [0.87, dh + 0.95, -0.43],
      [-0.22, dh + 0.75, -0.43],
      0.17,
      "#c65b43",
    );
    bar(g, [-0.55, dh + 0.69, -0.64], [0.2, dh + 1.25, -0.64], 0.07, "#c5c9c4");
    for (const x of [-0.53, 0.87])
      cylinder(
        g,
        0.15,
        0.31,
        [x, dh + (x < 0 ? 1.65 : 0.95), -0.43],
        "#394947",
      );
    for (const s of [-1, 1]) {
      box(
        g,
        [0.22, 0.58, 0.25],
        [s * (w / 2 - 0.08), dh - 0.3, -0.38],
        "#334b47",
      );
      box(
        g,
        [0.34, 0.07, 0.35],
        [s * (w / 2 - 0.08), dh - 0.62, -0.38],
        "#253c37",
      );
    }
  }
  const plate = label(v.plate, "#fff", "#354c43", 0.92);
  plate.position.set(0, dh + 0.6, l + 0.25);
  g.add(plate);
  return g;
}
export function buildCargo(
  c: Cargo,
  v: Vehicle,
  selected: boolean,
  explode: boolean,
  labelLines?: string[],
  orderHighlight = false,
): T.Group {
  const g = new T.Group(),
    d = dimensions(c),
    color = colorForLot(c.lot);
  const lift = explode && c.y > 0.01 ? 1.1 : 0;
  g.position.set(
    c.x - v.width / 2 + d.width / 2,
    v.deckHeight + c.y + lift,
    c.z + d.length / 2,
  );
  g.userData.cargoId = c.id;
  // Rotate local geometry and its bearers together around the vertical axis.
  const body = new T.Group();
  g.add(body);
  if (c.rotated) body.rotation.y = Math.PI / 2;
  const wood =
    c.kind === "plywood" ? "#cbb68b" : c.lot === "lot1" ? "#d7a86d" : "#bca377";
  if (c.composition) {
    const palette = [wood, "#9da99b", "#d1b188", "#bca5a2"];
    compositionFacts(c.composition).boxes.forEach((piece, index) => {
      box(
        body,
        [piece.width, piece.height, piece.length],
        [piece.x, c.bearerHeight + piece.bottom + piece.height / 2, 0],
        palette[index % palette.length],
      );
    });
  } else if (c.layerCounts) body.add(buildTimberProfile(c, wood, color));
  else {
    box(
      body,
      [c.width, c.height, c.length],
      [0, c.bearerHeight + c.height / 2, 0],
      wood,
    );
    const layers =
      c.kind === "plywood"
        ? Math.min(c.quantity, 12)
        : Math.min(Math.ceil(c.quantity / c.perLayer), 16);
    for (let i = 1; i < layers; i++) {
      const y = c.bearerHeight + (c.height * i) / layers;
      for (const x of [-c.width / 2 - 0.002, c.width / 2 + 0.002])
        box(body, [0.004, 0.005, c.length], [x, y, 0], "#9d7e50");
      for (const z of [-c.length / 2 - 0.002, c.length / 2 + 0.002])
        box(body, [c.width, 0.005, 0.004], [0, y, z], "#92744c");
    }
    const cols = c.kind === "plywood" ? 1 : Math.min(c.perLayer, 12);
    for (let i = 1; i < cols; i++) {
      const x = -c.width / 2 + (c.width * i) / cols;
      box(
        body,
        [0.004, 0.003, c.length],
        [x, c.bearerHeight + c.height + 0.003, 0],
        "#a07b4b",
      );
      for (const z of [-c.length / 2 - 0.003, c.length / 2 + 0.003])
        box(
          body,
          [0.004, c.height, 0.004],
          [x, c.bearerHeight + c.height / 2, z],
          "#92744c",
        );
    }
  }
  if (c.bearerHeight > 0 && c.bearerCount > 0) {
    const { along, face, offsets } = bearerLayout(c);
    for (const offset of offsets) {
      box(
        body,
        along ? [face, c.bearerHeight, c.length] : [c.width, c.bearerHeight, face],
        along ? [offset, c.bearerHeight / 2, 0] : [0, c.bearerHeight / 2, offset],
        "#9f8058",
      );
    }
  }
  if (!c.layerCounts && !c.composition)
    for (const z of [-c.length * 0.32, c.length * 0.32]) {
      box(
        body,
        [c.width + 0.008, 0.014, 0.035],
        [0, c.bearerHeight + c.height + 0.008, z],
        color,
      );
      for (const x of [-c.width / 2 - 0.007, c.width / 2 + 0.007])
        box(
          body,
          [0.014, c.height, 0.035],
          [x, c.bearerHeight + c.height / 2, z],
          color,
        );
    }
  const outline = new T.LineSegments(
    new T.EdgesGeometry(
      new T.BoxGeometry(d.width + 0.018, d.height + 0.018, d.length + 0.018),
    ),
    new T.LineBasicMaterial({
      color: selected ? "#143f35" : orderHighlight ? "#a6611c" : color,
      transparent: true,
      opacity: selected || orderHighlight ? 1 : 0.3,
    }),
  );
  outline.position.y = d.height / 2;
  g.add(outline);
  const multiline = (labelLines?.length ?? 1) > 1;
  const tag = label(labelLines ?? c.id, orderHighlight ? "#a6611c" : color, "white", multiline ? 2.3 : 0.77);
  tag.position.set(0, d.height + (multiline ? 0.58 : 0.22), 0);
  g.add(tag);
  if (lift) {
    const geo = new T.BufferGeometry().setFromPoints([
      new T.Vector3(0, -lift, 0),
      new T.Vector3(0, 0, 0),
    ]);
    g.add(
      new T.Line(
        geo,
        new T.LineDashedMaterial({
          color: "#b39b7d",
          dashSize: 0.08,
          gapSize: 0.06,
        }),
      ).computeLineDistances(),
    );
  }
  return g;
}
export function disposeGroup(g: T.Object3D) {
  g.traverse((o) => {
    const m = o as T.Mesh;
    m.geometry?.dispose();
    if (m.material) {
      for (const a of Array.isArray(m.material) ? m.material : [m.material]) {
        const mat = a as T.MeshStandardMaterial;
        mat.map?.dispose();
        mat.dispose();
      }
    }
  });
}
