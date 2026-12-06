import { expect, it } from "vitest";
import { Group } from "three";
import { reconcileCargo } from "./reconcileCargo";
it("retains unchanged meshes and disposes only changed or removed cargo", () => {
  const parent = new Group(),
    disposed: Group[] = [];
  const create = (id: string) => {
    const group = new Group();
    group.userData.cargoId = id;
    return group;
  };
  const dispose = (group: Group) => {
    disposed.push(group);
  };
  reconcileCargo(
    parent,
    [
      { id: "a", key: "size1" },
      { id: "b", key: "size1" },
    ],
    create,
    dispose,
  );
  const a = parent.children[0],
    b = parent.children[1];
  reconcileCargo(
    parent,
    [
      { id: "a", key: "size1" },
      { id: "b", key: "size2" },
      { id: "c", key: "size1" },
    ],
    create,
    dispose,
  );
  expect(parent.children.find((g) => g.userData.cargoId === "a")).toBe(a);
  expect(parent.children.find((g) => g.userData.cargoId === "b")).not.toBe(b);
  expect(disposed).toEqual([b]);
  reconcileCargo(parent, [{ id: "a", key: "size1" }], create, dispose);
  expect(parent.children).toEqual([a]);
  expect(disposed).toHaveLength(3);
});
