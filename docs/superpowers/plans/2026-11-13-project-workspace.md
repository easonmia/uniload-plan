# Multi-project workspace

- Migrate the legacy browser plan into one project on first load. Keep its original backup and validate each saved plan using the existing JSON schema. Store projects and the active ID together, and protect the stored workspace against conflicting writes.
- Add a project explorer with optional folders, search, expandable order rows and a mobile drawer. Keep the loading editor and its history scoped to the active project.
- Add the order table to Cargo. Show imported orders before packing, retain separate references for shared addresses, and connect selection to the cargo list and 3D outlines.
- Verify legacy migration, switching, reload, order separation, package highlighting and the narrow layout. Update both language guides with the local persistence and export behavior.
