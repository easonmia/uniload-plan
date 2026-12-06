import type { Cargo } from "./types";

export function bearerLayout(cargo: Cargo) {
  const along = cargo.bearerDirection === "along";
  const run = along ? cargo.width : cargo.length;
  const face = Math.min(cargo.bearerWidth, run);
  const spread = Math.min(run * 0.4, (run - face) / 2);
  const spacing = cargo.bearerCount > 1 ? 2 * spread / (cargo.bearerCount - 1) : 0;
  const offsets = Array.from({ length: cargo.bearerCount }, (_, index) =>
    cargo.bearerCount === 1 ? 0 : -spread + index * spacing,
  );
  return { along, run, face, spread, spacing, offsets };
}

export function bearerContactFaces(cargo: Cargo) {
  const { along, run, face, spread, spacing, offsets } = bearerLayout(cargo);
  const strips = spacing > face
    ? offsets.map(offset => ({ offset, size: face }))
    : [{ offset: 0, size: 2 * (offsets.length > 1 ? spread : 0) + face }];
  return strips.map(({ offset, size }) => {
    const start = (run - size) / 2 + offset;
    const x = along ? start : 0;
    const z = along ? 0 : start;
    const width = along ? size : cargo.width;
    const length = along ? cargo.length : size;
    return cargo.rotated
      ? { x: cargo.x + z, z: cargo.z + cargo.width - x - width, width: length, length: width }
      : { x: cargo.x + x, z: cargo.z + z, width, length };
  });
}
