# Editable packages and timber layer profiles

User instruction: edit existing cargo information and specify the count of timber pieces in each layer. Extend the current React/Three.js project in place; preserve saved packages, units, undo and JSON.

Approach: optional bottom-to-top `Cargo.layerCounts:number[]`, centered equal-size timber pieces per layer. Derive quantity, maximum width, height and material estimate. Keep old packages without this field and independently editable outer dimensions unchanged. An arbitrary mesh/voxel editor would add unsupported complexity; a visual-only tapered block would give false quantities/support, so use explicit layer data.

The stated60-piece example is interpreted as six8-piece layers plus two6-piece layers (8 layers) unless user corrects it. Six total layers with upper two at6 sum44. UI always derives the total; no silent padding to60. Allow positive layer counts; wider upper layers get a review warning.

Editor: visible product name/type/quantity, SKU, delivery, mass; shared layer editor in create and existing edit. Existing cargo uses Edit action; Apply validates once, undo restores the entire cargo. Physical edits clear stale measured mass; reentered mass is explicitly reconfirmed. Profile dimensions are derived, not separately editable while enabled.

Render one centered solid per layer and seams. Geometry stays metric; max-envelope collision remains conservative (no nesting into empty shoulders). Top support uses actual top width, bottom uses bearer width when present. Rotated support is transformed too. Shape edits under loaded upper cargo are blocked even if max envelope is unchanged.

Optional schema1 field validates nonempty finite positive integer counts, max100 layers/1000 per layer, quantity and dimensions consistency. Old JSON remains readable. Full irregular shapes, offsets and angled pieces are out of scope.
