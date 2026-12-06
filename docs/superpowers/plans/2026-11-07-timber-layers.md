# Editable timber layers implementation plan

> Use superpowers:executing-plans inline. User has authorized this feature in the ongoing implementation; do not add a new approval stop for routine design choices. No Git mutation.

Goal: edit existing packages and model true centered timber layer counts.
Architecture: pure profile/edit rules, shared controlled form fields, Three.js derived rows. No second physical state or new dependencies.
Tech: existing React/TS/Three/Vitest.

## Task 1: Domain profile and safe edits

- [x] RED: `timberLayers.test.ts` proves 8×6+6×2=60, 0.8m width/0.4m net height for100×50mm, exact material volume, invalid counts, oldJSON/newJSON roundtrip and reject inconsistent dimensions/count.
- [x] GREEN: `domain/timberLayers.ts` owns facts, validation and top support rectangles. Add optional layerCounts to types/storage; geometry uses support faces in supportRatio/suggestPlacement, conservative collision unchanged.
- [x] RED/GREEN: `cargoEdit.test.ts`, pure `prepareCargoEdit(plan,next,{weightReconfirmed?})` blocks physical/profile edits under upper cargo, clears stale mass, permits explicitly reentered mass and metadata-only changes; usePlanActions calls it and returns bool.

## Task 2: Create/edit UI and actual shape

- [x] Shared `features/cargo/TimberLayerEditor.tsx` + CSS module: uniform/custom modes, dimension fields with units, per-row controls, add/remove, live total/preview, 60-piece sample button.
- [x] Create draft supports optional layers; tests verify quantity/size/material mass. Existing inspector exposes core fields, type/quantity, layer editor and apply feedback. Edit card label clearer, same id and transaction.
- [x] Scene adds row solids/seams/contoured straps from profile; rendering key includes profile. Add pure shape specification tests independent ofWebGL.
- [x] EN/ZH messages, moduleREADMEs and verification note synchronized.

## Review focus

60 vs44 arithmetic; schema1 old data; narrow top cannot support full-width upper; rotation; edit under upper cargo with same bounding box; mass reentry after shape change; invalid drafts cannot commit; no hidden userplan reset.

## Verify

Run new RED then GREEN, full npmtest/build; browser create/edit60-profile, visible tapered shape, unit/ENZH, undo, mobile320/390; keep actual userplan and isolate new test data. Exact physical vehicle/crane approval remains outside scope.

执行证据见 [验证记录](../../verification/2026-11-07-timber-layers.md)。浏览器宽度与具体操作已验证，未声称真机或运输安全认证。
