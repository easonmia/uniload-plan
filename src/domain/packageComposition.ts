import type {
  Cargo,
  PackageComposition,
  PackagePieceGroup,
  PackageSize,
} from "./types";
import { uniformTimberLayers } from "./timberLayers";

const round = (n: number) => Number(n.toFixed(9));
const axes = ["length", "width", "height"] as const;
const validSize = (size: PackageSize) =>
  axes.every(
    (key) =>
      Number.isFinite(size[key]) && size[key] >= 0.001 && size[key] <= 30,
  );

export function layerFootprint(layer: PackagePieceGroup[]) {
  return {
    width: layer.reduce((total, piece) => total + piece.width * piece.quantity, 0),
    length: Math.max(...layer.map(piece => piece.length)),
    height: Math.max(...layer.map(piece => piece.height)),
  };
}

/** Each group is centered along the length and occupies a strip across its layer. */
export function layersFitBelow(layers: PackagePieceGroup[][]) {
  const stripLayers = layers.map(layer => {
    const { width, height } = layerFootprint(layer);
    let x = -width / 2;
    const strips = layer.map(piece => {
      const left = x;
      x += piece.width * piece.quantity;
      return { left, right: x, length: piece.length, height: piece.height };
    });
    return { width, height, strips };
  });
  const tolerance = 1e-9;
  return stripLayers.every((upper, index) => {
    if (!index) return true;
    const lower = stripLayers[index - 1];
    return upper.width <= lower.width + tolerance &&
      upper.strips.every(strip => lower.strips.every(support => {
        const overlap = Math.min(strip.right, support.right) - Math.max(strip.left, support.left);
        return overlap <= tolerance ||
          (support.length + tolerance >= strip.length && support.height + tolerance >= lower.height);
      }));
  });
}

export function compositionFacts(composition: PackageComposition) {
  if (
    !composition ||
    !Array.isArray(composition.layers) ||
    composition.layers.length < 1 ||
    composition.layers.length > 100
  )
    throw new Error(
      "Use 1–100 layers with at least one product group per layer.",
    );
  let quantity = 0,
    materialVolume = 0,
    groupCount = 0,
    perLayer = 0;
  const minimum = { length: 0, width: 0, height: 0 };
  const boxes = [];
  for (const layer of composition.layers) {
    if (!Array.isArray(layer) || !layer.length)
      throw new Error(
        "Use 1–100 layers with at least one product group per layer.",
      );
    let width = 0,
      height = 0,
      layerQuantity = 0;
    for (const piece of layer) {
      if (
        !piece ||
        typeof piece.name !== "string" ||
        !piece.name.trim() ||
        piece.name.length > 100 ||
        !validSize(piece) ||
        !Number.isInteger(piece.quantity) ||
        piece.quantity < 1 ||
        piece.quantity > 1000
      )
        throw new Error(
          "Enter a product name, valid piece dimensions and 1–1000 pieces per group.",
        );
      if (++groupCount > 200)
        throw new Error("A package can contain up to 200 product groups.");
      width += piece.width * piece.quantity;
      height = Math.max(height, piece.height);
      minimum.length = Math.max(minimum.length, piece.length);
      materialVolume +=
        piece.length * piece.width * piece.height * piece.quantity;
      layerQuantity += piece.quantity;
    }
    quantity += layerQuantity;
    perLayer = Math.max(perLayer, layerQuantity);
    minimum.width = Math.max(minimum.width, round(width));
    let left = -width / 2;
    for (const piece of layer) {
      const span = piece.width * piece.quantity;
      boxes.push({
        ...piece,
        width: span,
        x: left + span / 2,
        bottom: minimum.height,
      });
      left += span;
    }
    minimum.height = round(minimum.height + height);
  }
  if (quantity > 100000 || !validSize(minimum))
    throw new Error("The contents exceed the package size or quantity limit.");
  const size =
    composition.measured === undefined ? minimum : composition.measured;
  if (
    !size ||
    !validSize(size) ||
    axes.some((key) => size[key] + 1e-9 < minimum[key])
  )
    throw new Error("Measured package dimensions must contain all pieces.");
  return {
    minimum,
    size,
    quantity,
    perLayer,
    materialVolume: Number(materialVolume.toFixed(12)),
    boxes,
  };
}

export function validatePackageComposition(cargo: Cargo) {
  if (cargo.composition === undefined) return;
  if (cargo.bearerHeight > 0 && cargo.bearerCount === 0)
    throw new Error("Set bearer height to zero or add at least one bearer.");
  if (cargo.layerCounts !== undefined)
    throw new Error("Choose one package layout mode.");
  const { quantity, perLayer, size } = compositionFacts(cargo.composition);
  if (
    quantity !== cargo.quantity ||
    perLayer !== cargo.perLayer ||
    axes.some((key) => Math.abs(cargo[key] - size[key]) > 1e-9)
  )
    throw new Error("Package dimensions and quantity must match its contents.");
}

export function compositionFromPieces(
  piece: PackagePieceGroup,
  perLayer: number,
  counts?: number[],
  existingSize?: PackageSize,
): PackageComposition {
  const composition: PackageComposition = {
    layers: (counts ?? uniformTimberLayers(piece.quantity, perLayer)).map(
      (quantity) => [{ ...piece, quantity }],
    ),
  };
  const { minimum } = compositionFacts(composition);
  if (existingSize && axes.some((key) => existingSize[key] > minimum[key])) {
    composition.measured = {
      length: Math.max(existingSize.length, minimum.length),
      width: Math.max(existingSize.width, minimum.width),
      height: Math.max(existingSize.height, minimum.height),
    };
  }
  return composition;
}

export function compositionFaces(
  cargo: Cargo & { composition: PackageComposition },
  face: "top" | "bottom",
) {
  const { boxes } = compositionFacts(cargo.composition);
  return boxes
    .filter((box) =>
      face === "bottom"
        ? box.bottom === 0
        : Math.abs(box.bottom + box.height - cargo.height) < 1e-8,
    )
    .map((box) =>
      cargo.rotated
        ? {
            x: cargo.x + (cargo.length - box.length) / 2,
            z: cargo.z + (cargo.width - box.width) / 2 - box.x,
            width: box.length,
            length: box.width,
          }
        : {
            x: cargo.x + (cargo.width - box.width) / 2 + box.x,
            z: cargo.z + (cargo.length - box.length) / 2,
            width: box.width,
            length: box.length,
          },
    );
}
