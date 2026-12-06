import type { Group } from "three";
/** Keep GPU resources for unchanged packages; never mutate the business plan. */
export function reconcileCargo(
  parent: Group,
  next: { id: string; key: string }[],
  create: (id: string) => Group,
  dispose: (group: Group) => void,
): void {
  const previous = new Map(
    parent.children.map((child) => [
      child.userData.cargoId as string,
      child as Group,
    ]),
  );
  for (const item of next) {
    const existing = previous.get(item.id);
    previous.delete(item.id);
    if (existing?.userData.renderKey === item.key) continue;
    if (existing) {
      parent.remove(existing);
      dispose(existing);
    }
    const group = create(item.id);
    group.userData.renderKey = item.key;
    parent.add(group);
  }
  for (const group of previous.values()) {
    parent.remove(group);
    dispose(group);
  }
}
