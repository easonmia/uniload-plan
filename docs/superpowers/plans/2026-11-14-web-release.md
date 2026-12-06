# LOADPLAN web release plan

## Warehouse workflow

- [x] Keep order IDs and package assignments intact when several orders share a delivery stop.
- [x] Use visit order for loading, unload simulation, labels and driver output.
- [x] Add pending Excel rows, package location and a return action for narrow screens.
- [x] Export and restore the browser workspace with a validated pre-restore copy.

## Hosted team workspace

- [x] Build the existing web app for an explicitly configured team host.
- [x] Give planners a shared workspace with revision checks. Give drivers only published, read-only manifests.
- [x] Derive identity and company access at the server. Test untrusted requests, cross-company reads, stale saves and rollback.
- [x] Provide an HTTPS proxy, a backup procedure and English and Chinese release guides.

## Acceptance

- [x] Rehearse a fictional three-order load in desktop and narrow browser views.
- [x] Run the test suite, both builds, dependency audit and a local HTTPS rehearsal. [Verification](../../verification/2026-11-15-web-release.md)
- [ ] Complete hosted DNS/TLS verification, physical phone use and depot testing after the deployment destination and testers are available.
