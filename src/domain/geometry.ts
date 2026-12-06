import { bearerContactFaces } from "./bearerLayout";
import type { Cargo, Plan, Vehicle, Warning } from "./types";
import { inspectYard } from "./yard";
import { compositionFaces } from "./packageComposition";
import { timberSupportRect } from "./timberLayers";
import { deliveryIndices } from "./deliveryStops";
const EPS = 0.0001;
export const round = (n: number) => Math.round(n * 1000) / 1000;
const precise = (n: number) => Number(n.toFixed(9));
export function exceedsRatedPayload(measuredKg: number, vehicle: Vehicle) {
  return vehicle.payloadKg !== null && measuredKg > vehicle.payloadKg + 1e-8;
}
export function dimensions(c: Cargo) {
  return {
    length: c.rotated ? c.width : c.length,
    width: c.rotated ? c.length : c.width,
    height: precise(c.height + c.bearerHeight),
  };
}
export function overlapFootprint(a: Cargo, b: Cargo) {
  const ad = dimensions(a),
    bd = dimensions(b);
  return (
    Math.max(0, Math.min(a.x + ad.width, b.x + bd.width) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(a.z + ad.length, b.z + bd.length) - Math.max(a.z, b.z))
  );
}
export function validatePlacement(
  c: Cargo,
  others: Cargo[],
  v: Vehicle,
): string | null {
  if (
    ![c.width, c.length, c.height].every(
      (n) => Number.isFinite(n) && n > 0 && n <= 30,
    ) ||
    ![c.x, c.z, c.y, c.bearerHeight].every(
      (n) => Number.isFinite(n) && n >= -EPS,
    ) ||
    !Number.isFinite(c.bearerCount) ||
    c.bearerCount < 0
  )
    return "请输入有效的正数尺寸与非负位置";
  const d = dimensions(c);
  if (c.x + d.width > v.width + EPS || c.z + d.length > v.length + EPS)
    return "超出车板边界，请调整位置、尺寸或方向";
  if (c.y + d.height + v.deckHeight > v.maxHeight + EPS)
    return "超过离地总高限制";
  const collision = others.find(
    (o) =>
      o.id !== c.id &&
      o.status === "loaded" &&
      overlapFootprint(c, o) > EPS &&
      Math.min(c.y + d.height, o.y + dimensions(o).height) -
        Math.max(c.y, o.y) >
        EPS,
  );
  if (collision) return `与 ${collision.id} 重叠，请调整位置或层高`;
  if (c.y > EPS && supportRatio(c, others) < EPS)
    return "底部没有支撑，请使用“落到支撑面”或调整位置";
  return null;
}
export function snapPosition(c: Cargo, others: Cargo[], v: Vehicle): Cargo {
  const d = dimensions(c),
    xFaces = [0, v.width - d.width],
    zFaces = [0, v.length - d.length];
  for (const o of others.filter(
    (o) => o.id !== c.id && o.status === "loaded",
  )) {
    const od = dimensions(o);
    xFaces.push(o.x + od.width, o.x - d.width, o.x);
    zFaces.push(o.z + od.length, o.z - d.length, o.z);
  }
  const nearest = (value: number, faces: number[]) => {
    const close = faces
      .filter((f) => f >= -EPS && Math.abs(f - value) < 0.08)
      .sort((a, b) => Math.abs(a - value) - Math.abs(b - value));
    return round(close[0] ?? value);
  };
  return { ...c, x: nearest(c.x, xFaces), z: nearest(c.z, zFaces) };
}
export function unloadBlockers(c: Cargo, others: Cargo[]): Cargo[] {
  return others.filter(
    (o) =>
      o.id !== c.id &&
      o.status === "loaded" &&
      o.y >= c.y + dimensions(c).height - EPS &&
      overlapFootprint(c, o) > EPS,
  );
}
function supportFaces(cargo: Cargo, face: "top" | "bottom") {
  if (face === "bottom" && cargo.bearerDirection && cargo.bearerHeight > 0 && cargo.bearerCount > 0)
    return bearerContactFaces(cargo);
  if (cargo.composition && (face === "top" || cargo.bearerHeight === 0))
    return compositionFaces({ ...cargo, composition: cargo.composition }, face);
  return [timberSupportRect(cargo, face)];
}

function supportBounds(cargo: Cargo, face: "top" | "bottom") {
  const faces = supportFaces(cargo, face);
  if (!faces.length) return timberSupportRect(cargo, face);
  const x = Math.min(...faces.map((rect) => rect.x));
  const z = Math.min(...faces.map((rect) => rect.z));
  return {
    x,
    z,
    width: Math.max(...faces.map((rect) => rect.x + rect.width)) - x,
    length: Math.max(...faces.map((rect) => rect.z + rect.length)) - z,
  };
}

export function supportRatio(c: Cargo, others: Cargo[]): number {
  if (c.y < EPS) return 1;
  const bottoms = supportFaces(c, "bottom");
  const baseArea = bottoms.reduce(
    (area, rect) => area + rect.width * rect.length,
    0,
  );
  const tops = others
    .filter(
      (o) =>
        o.id !== c.id &&
        o.status === "loaded" &&
        Math.abs(o.y + dimensions(o).height - c.y) < 0.005,
    )
    .flatMap((o) => supportFaces(o, "top"));
  let area = 0;
  for (const bottom of bottoms)
    for (const top of tops)
      area +=
        Math.max(
          0,
          Math.min(bottom.x + bottom.width, top.x + top.width) -
            Math.max(bottom.x, top.x),
        ) *
        Math.max(
          0,
          Math.min(bottom.z + bottom.length, top.z + top.length) -
            Math.max(bottom.z, top.z),
        );
  return Math.min(1, area / baseArea);
}
export function settleHeight(c: Cargo, others: Cargo[]): number {
  return precise(
    Math.max(
      0,
      ...others
        .filter(
          (o) =>
            o.id !== c.id &&
            o.status === "loaded" &&
            overlapFootprint(c, o) > EPS,
        )
        .map((o) => o.y + dimensions(o).height),
    ),
  );
}
export function assessPlan(p: Plan): Warning[] {
  const out: Warning[] = [],
    loaded = p.cargo.filter((c) => c.status === "loaded");
  const stops = deliveryIndices(p);
  for (const c of loaded) {
    if (c.composition && c.composition.layers.length > 1)
      out.push({
        code: "composition-support",
        level: "warning",
        title: `${c.id} · 层间承托需复核`,
        detail: "请核验组合包装的内部承托和绑扎。",
        cargoId: c.id,
      });
    if (c.layerCounts?.some((n, i, rows) => i > 0 && n > rows[i - 1]))
      out.push({
        code: "layer-overhang",
        level: "warning",
        title: `${c.id} · 层间承托需复核`,
        detail: "上层宽于下层，请核验包内承托和绑扎。",
        cargoId: c.id,
      });
    const error = validatePlacement(c, loaded, p.vehicle);
    if (error)
      out.push({
        code: "geometry",
        level: "error",
        title: `${c.id} · 位置无效`,
        detail: error,
        cargoId: c.id,
      });
    const ratio = supportRatio(c, loaded);
    if (ratio < 0.98)
      out.push({
        code: "support",
        level: "warning",
        title: `${c.id} · 支撑需复核`,
        detail: `底面投影覆盖约 ${Math.round(ratio * 100)}%；跨距、垫木及下层承压尚未核验。`,
        cargoId: c.id,
      });
    if (c.y + dimensions(c).height + p.vehicle.deckHeight > p.vehicle.cabHeight)
      out.push({
        code: "cabheight",
        level: "warning",
        title: `${c.id} · 高于车头参考线`,
        detail: "公司高度提醒，不能单独据此判断法规或稳定性。",
        cargoId: c.id,
      });
    const order = stops.get(c.lot) ?? -1;
    const upper = unloadBlockers(c, loaded).filter(
      (o) => (stops.get(o.lot) ?? -1) > order,
    );
    if (upper.length)
      out.push({
        code: "sequence",
        level: "warning",
        title: `${c.id} · 取货顺序受阻`,
        detail: `需先移开 ${upper.map((o) => o.id).join("、")}，请调整布局或写明操作方案。`,
        cargoId: c.id,
      });
  }
  const known = loaded.reduce((n, c) => n + (c.weightKg ?? 0), 0);
  if (exceedsRatedPayload(known, p.vehicle))
    out.push({
      code: "overweight",
      level: "error",
      title: "已知货重超过额定载货量",
      detail: `已录入 ${Math.round(known)} kg，额定 ${p.vehicle.payloadKg} kg。`,
    });
  if (loaded.some((c) => c.weightKg === null) || p.vehicle.payloadKg === null)
    out.push({
      code: "mass",
      level: "info",
      title: "重量数据待确认",
      detail: "估算不作额定载重判断；请录入含包装的实测包重与车辆载货量。",
    });
  out.push({
    code: "axle",
    level: "info",
    title: "轴荷与吊装待核验",
    detail:
      "缺少轴距、各轴空载重及吊机载荷表；左右占位或估算重心不等于稳定性通过。",
  });
  if (loaded.length)
    out.push({
      code: "restraint",
      level: "info",
      title: "固定与承压待核验",
      detail:
        "贴靠不替代绑扎。图中垫木为示例；需确认位置、强度、吊带与叉齿间隙。",
    });
  return [...out, ...inspectYard(p)];
}
export function suggestPlacement(
  c: Cargo,
  others: Cargo[],
  v: Vehicle,
  accept: (candidate: Cargo) => boolean = () => true,
  ranking?: {
    preferredX: (width: number) => number;
    scoreX: (x: number, width: number) => number;
    targetScore: number;
  },
): Cargo | null {
  const loaded = others.filter((o) => o.status === "loaded" && o.id !== c.id);
  const heights = [
    ...new Set([0, ...loaded.map((o) => precise(o.y + dimensions(o).height))]),
  ];
  let best: Cargo | null = null;
  let bestScore = Infinity;
  if (ranking) heights.sort((a, b) => a - b);
  const outranks = (y: number, score: number) => {
    if (!best || !ranking) return true;
    if (score > ranking.targetScore || bestScore > ranking.targetScore)
      return score < bestScore || (score === bestScore && y < best.y);
    return y < best.y || (y === best.y && score < bestScore);
  };
  for (const rotated of [c.rotated, !c.rotated]) {
    const trial = { ...c, rotated, status: "loaded" as const },
      d = dimensions(trial);
    if (d.width > v.width + EPS || d.length > v.length + EPS) continue;
    const base = supportBounds({ ...trial, x: 0, z: 0 }, "bottom");
    const xs = [
      0,
      ...loaded.flatMap((o) => {
        const top = supportBounds(o, "top");
        return [
          o.x,
          o.x + dimensions(o).width,
          o.x - d.width,
          top.x - base.x,
          top.x + top.width - base.width - base.x,
        ];
      }),
      v.width - d.width,
    ];
    const zs = [
      0,
      ...loaded.flatMap((o) => {
        const top = supportBounds(o, "top");
        return [
          o.z,
          o.z + dimensions(o).length,
          o.z - d.length,
          top.z - base.z,
          top.z + top.length - base.length - base.z,
        ];
      }),
      v.length - d.length,
    ];
    if (ranking) {
      xs.push(ranking.preferredX(d.width));
    }
    const xValues = [...new Set(xs.map(precise))].filter(
      (x) => x >= 0 && x + d.width <= v.width + EPS,
    );
    const zValues = [...new Set(zs.map(precise))].filter(
      (z) => z >= 0 && z + d.length <= v.length + EPS,
    );
    if (ranking) {
      xValues.sort(
        (a, b) => ranking.scoreX(a, d.width) - ranking.scoreX(b, d.width),
      );
    }
    height: for (const y of heights) {
      if (y + d.height + v.deckHeight > v.maxHeight + EPS) continue;
      if (ranking && best && y > best.y && bestScore <= ranking.targetScore)
        break;
      for (const first of ranking ? xValues : zValues)
        for (const second of ranking ? zValues : xValues) {
          const next = {
            ...trial,
            x: ranking ? first : second,
            z: ranking ? second : first,
            y,
          };
          const score = ranking?.scoreX(next.x, d.width) ?? 0;
          if (ranking && !outranks(y, score)) continue height;
          if (
            validatePlacement(next, loaded, v) ||
            supportRatio(next, loaded) <= 0.98 ||
            !accept(next)
          )
            continue;
          if (!ranking) return next;
          best = next;
          bestScore = score;
          if (y === 0 && score < 0.0001) return next;
          continue height;
        }
    }
  }
  return best;
}

export function weightSummary(cargo: Cargo[]) {
  const loaded = cargo.filter((c) => c.status === "loaded");
  const estimated = loaded.reduce(
    (n, c) => n + (c.weightKg ?? c.estimatedKg ?? 0),
    0,
  );
  const complete = loaded.every((c) => c.weightKg !== null);
  const denominator = loaded.reduce(
    (n, c) => n + (c.weightKg ?? c.estimatedKg ?? 0),
    0,
  );
  return {
    kg: Math.round(estimated),
    complete,
    centerX: denominator
      ? loaded.reduce(
          (n, c) =>
            n +
            (c.x + dimensions(c).width / 2) *
              (c.weightKg ?? c.estimatedKg ?? 0),
          0,
        ) / denominator
      : null,
  };
}
