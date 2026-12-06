import * as T from "three";
import type { Cargo } from "../domain/types";
import { timberLayerBoxes } from "../domain/timberLayers";
/** Centered rows, limited seam detail and straps following the stepped outline. */
export function buildTimberProfile(
  c: Cargo,
  wood: string,
  strapColor: string,
): T.Group {
  const group = new T.Group(),
    rows = timberLayerBoxes(c),
    seams: T.Vector3[] = [];
  for (const row of rows) {
    const mesh = new T.Mesh(
      new T.BoxGeometry(row.width, row.height, row.length),
      new T.MeshStandardMaterial({ color: wood, roughness: 0.72 }),
    );
    mesh.position.set(0, row.y, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    for (const z of [-c.length / 2 - 0.002, c.length / 2 + 0.002])
      for (const y of [row.y - row.height / 2, row.y + row.height / 2])
        seams.push(
          new T.Vector3(-row.width / 2, y, z),
          new T.Vector3(row.width / 2, y, z),
        );
    for (const z of [-c.length / 2 - 0.002, c.length / 2 + 0.002])
      for (let i = 1; i < Math.min(row.count, 24); i++) {
        const x = -row.width / 2 + (row.width * i) / Math.min(row.count, 24);
        seams.push(
          new T.Vector3(x, row.y - row.height / 2, z),
          new T.Vector3(x, row.y + row.height / 2, z),
        );
      }
  }
  const lines = new T.LineSegments(
    new T.BufferGeometry().setFromPoints(seams),
    new T.LineBasicMaterial({ color: "#92744c" }),
  );
  group.add(lines);
  for (const z of [-c.length * 0.32, c.length * 0.32]) {
    const points: T.Vector3[] = [];
    rows.forEach((row) => {
      points.push(
        new T.Vector3(-row.width / 2 - 0.002, row.y - row.height / 2, z),
        new T.Vector3(-row.width / 2 - 0.002, row.y + row.height / 2, z),
      );
    });
    [...rows].reverse().forEach((row) => {
      points.push(
        new T.Vector3(row.width / 2 + 0.002, row.y + row.height / 2, z),
        new T.Vector3(row.width / 2 + 0.002, row.y - row.height / 2, z),
      );
    });
    if (points.length) points.push(points[0].clone());
    group.add(
      new T.Line(
        new T.BufferGeometry().setFromPoints(points),
        new T.LineBasicMaterial({ color: strapColor }),
      ),
    );
  }
  return group;
}
