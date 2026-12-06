# From order sheet to driver manifest

Use the fictional [three-order workbook](../public/examples/warehouse-pilot-three-orders.xlsx). The [November 15 browser rehearsal](verification/2026-11-15-web-release.md) records the observed results.

1. Import the four workbook rows. Three are ready and WP-103 needs pallet details. Enter 1.2 × 0.8 × 0.42 m and 176 kg as a simulated measurement. Review the four proposed packs. [Import and validation](../src/domain/orderImport.ts) · [Packing](../src/domain/orderPacking.ts)
2. Load the four packs and inspect dimensions, collision, support and weight distribution. The rehearsal total was 413 kg, including estimated mass. The departure split was 216.5 / 196.5 kg. [Geometry](../src/domain/geometry.ts) · [Loading](../src/domain/autoLoading.ts)
3. Preview the first stop. WP-101 and WP-102 share the visit while retaining independent order references. Two packs remain and the recorded planning imbalance rises to 24.1%. [Stops](../src/domain/deliveryStops.ts) · [Browser screenshot](screenshots/16-grouped-stops.jpg)
4. Preview or publish the driver manifest. The team driver sees an explicitly published snapshot with two stops, three orders and four packs. [Manifest model](../src/domain/driverManifest.ts) · [Driver screenshot](screenshots/21-team-driver-mobile.jpg)

## Engineering cases

| Trigger | Implementation decision | Evidence and limit |
| --- | --- | --- |
| Two orders share an address | Group explicit delivery visits by stop ID while retaining order and package IDs | [Stop regression tests](../src/domain/deliveryStops.test.ts). This does not optimise road routes. |
| A second planner saves over a newer revision | Use a parameterised SQLite UPDATE gated on company and revision. The service returns a conflict and the planner can keep the unsaved draft. | [Store](../server/teamStore.ts), [API tests](../server/teamServer.test.ts). Writes operate on a workspace revision rather than individual fields. |
| A driver requests a draft or another company’s data | Derive role and company from the server roster. Scope SQLite queries by company and expose explicitly published snapshots to drivers. | [API](../server/teamServer.ts), [local TLS and recovery rehearsal](verification/2026-11-15-web-release.md). Live deployment and physical phone acceptance are pending. |

## Implementation map

- [Domain model, units and loading checks](../src/domain/README.md)
- [Import, packing review and export](../src/features/importExport/README.md)
- [3D scene and input](../src/scene/README.md)
- [Delivery and unload](../src/features/delivery/README.md)
- [Workspace, history and persistence](architecture.md)
- [Team API, SQLite and driver access](../server/README.md)
- [Deployment, off-host backup and verification](../deploy/README.md)

Screenshots linked above are browser captures from the fictional rehearsal. The [workspace visual concept](design/workspace-projects-orders.png) is a design reference. The repository began as a local prototype with no Git commits. Its first commit represents the captured baseline, while dated verification notes record earlier work. No production deployment is established by the rehearsal.
