# UniLoad Plan · by UNIME

UniLoad Plan helps dispatch planners turn building-material orders into a visual truck-loading plan and review what can be unloaded at each delivery stop. It is a working web prototype for warehouse and driver handoff.

**CI passed** · Node tests, both web builds, and the C# HTTP checks. [Verified run for `dabbea1`](https://github.com/easonmia/uniload-plan/actions/runs/47688242320)

![Local browser rehearsal showing grouped delivery stops with fictional orders](docs/screenshots/16-grouped-stops.jpg)

The project owner defined the warehouse workflow, supplied packing and delivery constraints, and iterated the desktop and mobile interaction. AI-assisted development supported implementation, documentation and testing. See the [engineering walkthrough](docs/engineering-walkthrough.md) for the evidence and verification limits.

To reproduce how two planners can save safely, start with the [workspace revision case study](docs/case-studies/workspace-revision.md). It links the runnable team demo, the C# API sample and the GitHub Actions checks.

**English** · [简体中文](README.zh-CN.md) · [Customer quick start](docs/tutorial/README.md) · [Screenshots](#screenshots) · [Warehouse pilot](docs/pilot/README.md) · [Node team deployment](deploy/README.md) · [Cloudflare team pilot](cloudflare/README.md) · [Documentation](docs/README.md)

A responsive 3D loading planner for building-material deliveries, built with React, TypeScript and Three.js. English is the default. Switch to 中文 in the header.

**November 2026 web release candidate.** Import orders, review packing proposals and check the load at each delivery stop. The invite-only team build adds a shared company workspace and published read-only driver manifests. [Team setup](deploy/README.md)

## Project workspace

Open **Projects → New project** to start with an empty load. Enter an optional folder name to group related projects. The existing browser plan appears as the first project. Use the project tree or the order table to show its packages and highlight them in the truck view. Orders with the same delivery address keep their own references. Excel orders appear as soon as the import is confirmed, including orders awaiting packing.

On narrow screens, use **Projects** in the title bar to open the drawer. **Export plan** downloads the active project. **Workspace backup and restore** downloads all projects and folders and restores a complete workspace after confirmation. The local build retains a pre-restore copy. The team build opens the backup as a draft.

[Desktop workspace](docs/screenshots/14-project-workspace.jpg) · [Mobile project drawer](docs/screenshots/15-project-drawer-mobile.jpg)

## Run locally

Use Node **24.22.2** (`.nvmrc`); the supported project engine is Node 24. Validation used npm 11.

```sh
nvm use
npm ci
npm run dev -- --host 127.0.0.1 --port 5188 --strictPort
```

Open [localhost:5188](http://localhost:5188/) while the terminal is running. For physical-phone testing on a trusted LAN, explicitly use `--host 0.0.0.0` and open the computer's LAN address.

```sh
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 5189 --strictPort
```

## Available now

- Adjustable desktop cargo panel (preferred width 480px), searchable package list, order/status filters and a larger add-package dialog. Mobile puts cargo first and provides a Show truck shortcut.
- Package ID, product/SKU, customer, order reference, stop, overall dimensions, quantity and measured / estimated / unknown weight. The list, inspector, 3D labels and print manifest derive from one summary.
- Optional inspector drawer; draft inputs survive panel and language changes. Package labels offer IDs, selected details or all details.
- Dimension-driven reference vehicles, crane/no-crane presets, editable plate, branding and logo.
- Truck and staging yard, drag placement, hiding, layers, four camera views, numeric position inputs and unit conversion. Use **Orbit** to view and **Move** to drag loaded cargo.
- Multiple orders, customer fields and driver notes. Use **Delivery stop → Join stop** to group orders at one address. Reordering moves the entire stop and the orders keep their own references and package IDs.
- Open **Review pending order lines** to handle incomplete Excel rows. **Locate** on a package opens the truck view. **Back to cargo** returns to that package.
- Smart double-click loading/unloading with blocker relocation or staging, an action summary and one-step undo. Mobile also has explicit inspector buttons.
- Geometry/support checks, reference weight summaries, local saving, JSON import/export, print manifest and 50-step undo/redo.

Directions are viewed from the rear towards the cab. Hiding affects display only; the package still occupies space and provides support. Internal dimensions stay in metres and mass in kilograms when input units change.

## Order-to-truck demo

1. **Cargo → Import orders → Try the sample order.** Check the worksheet, mapped columns, source rows and EA/LM totals. The workbook has 7 rows. Five can be packed and two need more information.
2. **Confirm order import → Preview automatic packing.** The reference settings use a 1,200 mm width limit, a 600 mm overall height limit and 150 mm bearers. Recognised sheet goods may reach the width limit. Review the suggested packs, then confirm their contents before adding them to the yard.
3. **Balance and load staged cargo.** Existing placements stay fixed. The rules compare a weight-first layout with edge or long-pack starting layouts as needed, keeping the candidate that loads more packs, then has a smaller left/right difference. At equal balance, the lower layout wins. Unplaced packs remain in the yard.
4. **Review** shows estimated left/right load, the difference and a configurable target of 10% by default. Measured mass takes priority, with estimates and missing weights shown separately. Mass crossing the centreline is split by footprint width. The difference percentage is the absolute side-to-side difference divided by total known mass.

The automatic functions run locally using deterministic rules. A manually composed package can include multiple product groups. Automatic packing starts with single-SKU drafts. Warehouse review can combine compatible drafts while retaining each source row. Use Delivery to reorder stops or add driver notes and Review to check the resulting layout.

## Screenshots

![Two 600 kg demo packs placed side by side with equal left and right totals](docs/screenshots/06-balanced-loading.jpg)

| Feature | Screenshot |
| --- | --- |
| Desktop cargo workspace and deck view | [Workspace](docs/screenshots/01-workspace.jpg) |
| Vehicle and editable deck settings | [Vehicle](docs/screenshots/02-vehicle.jpg) |
| Editable 60-piece timber pack | [Pack editor](docs/screenshots/03-package-editor.jpg) |
| XLSX source validation and automatic packing | [Import](docs/screenshots/04-excel-import.jpg) · [Packing](docs/screenshots/05-auto-pack.jpg) |
| Stops, driver notes and review warnings | [Delivery](docs/screenshots/07-delivery.jpg) · [Review](docs/screenshots/08-review.jpg) |
| 390 px Chinese layout | [Cargo](docs/screenshots/09-mobile.jpg) · [Scene](docs/screenshots/10-mobile-scene.jpg) |
| Four packs and one pallet pilot | [Packing preview](docs/screenshots/11-pilot-packing.jpg) · [Unload preview](docs/screenshots/12-pilot-stops.jpg) |
| Three orders across two stops | [Unload preview](docs/screenshots/16-grouped-stops.jpg) · [Driver manifest](docs/screenshots/17-driver-manifest.jpg) |
| Complete backup and mobile location | [Workspace recovery](docs/screenshots/18-workspace-backup.jpg) · [390 px locate view](docs/screenshots/19-mobile-locate.jpg) |
| Team roles | [Planner publication](docs/screenshots/20-team-planner.jpg) · [Read-only driver view](docs/screenshots/21-team-driver-mobile.jpg) |

## Data and recovery

The local build uses `loadplan.workspace.v1` (schema 1) and migrates the previous `loadplan.studio.v1` plan when present. **Help → Export recovery backup** downloads the available recovery copy. The workspace backup option keeps all projects and the active selection. Saved JSON that fails validation is preserved for recovery.

Language, input units and preferred panel width have separate keys. Storage is specific to the browser and origin: changing host or port does not transfer the plan. Source files do not include the user's browser data. The seed has five example packages; imports allow at most 100 packages, 50 delivery records and 2MB JSON.

Source workbooks are parsed in the browser. Saved plans and workspace JSON can contain raw order rows. Team saves send confirmed workspace data to that deployment's server. Published driver snapshots contain delivery fields and package statuses. The bundled workbooks and screenshots use demonstration data. [Team deployment and backups](deploy/README.md)

## Verification and limits

The two-pack browser example placed 600 kg on each side at deck level. In the mixed workbook example on the cleared deck, five packs loaded, one stayed staged and the estimated difference was 34.7%. The 10% planning target flagged the result for review. The candidate search samples a bounded set of layouts. Physical load assessment still needs vehicle and site data for axle loads, bearing, restraint and lifting.

The desktop and 390 px browser rehearsals used the same plan. Local HTTPS testing also covered separate companies, stale saves, publication and recovery. Physical-phone touch and production hosting require their own validation. The Three.js bundle still emits a size warning. [Verification](docs/verification/2026-11-15-web-release.md)

## Code and documentation

| Location | Responsibility |
| --- | --- |
| [src/README.md](src/README.md) | Source map and change entry points |
| [src/app](src/app/README.md) | History, persistence, actions, drag bridge and tabs |
| [src/features](src/features/README.md) | Cargo, inspector, delivery, vehicles, review and export |
| [src/components](src/components/README.md) | Shared input controls and unit conversion |
| [src/domain](src/domain/README.md) | Metric model, summary and pure loading rules |
| [src/scene](src/scene/README.md) | Rendering, labels and pointer interaction |
| [src/i18n](src/i18n/README.md) | English/Chinese system copy |
| [Architecture](docs/architecture.md) | Current boundaries and future organization |
| [Roadmap](docs/roadmap.md) | Completed scope and next stages |
| [Contributing](CONTRIBUTING.md) | Naming, rules and verification |
| [GitHub guide](docs/github-guide.md) | Review and upload instructions |

Follow the [GitHub upload guide](docs/github-guide.md) to review repository visibility, licensing and included files before distribution.

## Editable timber packages

Use **Edit** on any package card to change product name/type, quantity, SKU, delivery, dimensions, bearers, measured mass and notes, then Apply. Timber supports **Customize each timber layer**: bottom-to-top counts, a live cross-section and derived totals/size. The 60-piece sample uses six layers of eight and two layers of six. Each row is editable. Existing manual outer-dimension packages remain compatible.

Profiled layers are centered, with equal piece dimensions. Conservative outer-envelope collision remains; actual top width is used for stacking support. This is not arbitrary shape nesting. Physical changes clear stale measured mass; enter and reconfirm a new measurement. Unchanged focus/blur and display-unit changes keep mass. Arrangements exceeding 100 layers or 1,000 pieces per layer are rejected without truncating quantity. See [feature verification](docs/verification/2026-11-07-timber-layers.md).

## Four packs and one pallet pilot

1. Open **Cargo → Import orders → Try the four-pack pilot** and confirm the import. Open **Edit order details** for each saved line.
2. Enter 4.8 m × 5 and 6 m × 4 for DECK-90. Enter 4 m × 3 and 6 m × 4 for RAIL-100. The app checks each length group against the source linear metre total and keeps the original cells. For the sample pallet, enter 1.2 × 1.0 × 0.7 m and a measured gross weight of 620 kg.
3. Open **Preview automatic packing**, set the maximum overall height to at least 700 mm and add the four packs and one pallet to the staging yard.
4. Clear the deck of the built-in example cargo. Load the staged packs and open **Delivery → Preview each unload stop** to see which packs can unload, which are blocked and the remaining side weights. The preview leaves the current plan intact.

The browser pilot loaded all five items. The first pilot stop could unload two packs, leaving three and an estimated left/right difference of 8.3%. The second stop could unload the remaining three. This revision passed 78 tests and the production build. The mobile screenshot uses a 390 px browser viewport. Physical phone testing and a hosted HTTPS preview remain pending. [Pilot workbook](public/examples/order-to-stop-pilot.xlsx)

![Desktop packing preview for the four-pack and pallet pilot](docs/screenshots/11-pilot-packing.jpg)

![Chinese unload preview at a 390 px browser width](docs/screenshots/12-pilot-stops.jpg)

## Warehouse shortcuts

Automatic packing reuses the last width limit, height limit and bearer height that successfully added packs to the yard. These settings are saved in the current browser.

In **Cargo**, filter by order, search term or status, then choose **Preview package labels**. Check the package count and choose **Print package labels** to open the browser print dialog. Each label includes the package ID, order, stop, quantity, size and weight source. [Label preview](docs/screenshots/13-warehouse-labels.jpg)

## Vehicle changes and weight

With cargo on board, change the deck dimensions or rated payload in **Vehicles**, then select **Apply vehicle settings**. The preview lists packs that stay in place, move to new positions or return to the staging yard. Locking an original position blocks this preview if that pack must move. Applying the preview saves the vehicle and layout together in one undo step.

Package weights distinguish measured, estimated and missing values. Enter gross pack mass including bearers in the cargo details. The balance estimate prefers measured mass and reports gaps. The rated payload block uses recorded measured mass.

The vehicle change rules live in `src/domain/vehicleChange.ts`. Run `npm test -- src/domain/vehicleChange.test.ts` to check them in isolation, or run `npm run check` for all tests and the production build. A browser worker calculates the preview, and the 3D scene starts loading near the viewport. Search indexing and real-device performance are verified after a public product page is available.

## Warehouse packing review

Open **Review package contents** from the automatic packing preview. Combine compatible drafts for one order and delivery address. Drafts can contain different SKUs, lengths and widths if each upper layer fits within the layer below. Use **Other items confirmed compatible** for additional items the warehouse has reviewed. Plywood and plasterboard can be combined after checking the pallet or support. Timber and small items follow their own grouping rules. Record customer packing notes, enter measured gross mass, or hold a line for warehouse review. Release it from **Saved order lines**.

Bearers default to across the package and can run along its length. Choose 750, 800, 1,000 or 1,200 mm or enter a custom length that matches the package span in that direction. Combined packs use item estimates until the new package is weighed.
