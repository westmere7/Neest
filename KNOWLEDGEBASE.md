# Neest — Knowledge Base for Agents and Contributors

> Single source of truth for how Neest is built, why it is built that way, and the traps already found.
> Read this before changing code. Keep it current: when you add a feature, fix a non-obvious bug, or change a
> convention, update the relevant section (and the "Status & roadmap" section) in the same change.

Last updated: 2026-12-19 (styles: looks per layout option over every material slot, edits scoped to the style shown, synced per person, guest Style picker; LG LDT14BLA4 dishwasher; floors no longer turn while library thumbnails render; Sony BRAVIA 8 wall-mounted version; wall-mounted folding drying rack; white metal washer-dryer stacking rack and its ready group; bird flight cage on a rolling stand; corner portal: half wall length setting and handle; context menus: submenus, Copy to option in one; Measure tool: measures saved per layout option and shown in Measure, vertical and slanted measuring in 3D, precise snap marks; corner portal with half wall and dining ledge: 10 cm internal wall thickness; white desk on drawer units: right-hand 6-drawer unit + left tubular legs; 3D view panel close X icon; curved-waterfall bar table with 3-tier shelf hutch: straight wall-end slab leg under hutch; Sage & cream L-kitchen full-splashback-height frosted chamfered end splatter shields in white base shoes on both ends; other people's selections in 3D and 2D; collections: add every item used in the project; shape settings no longer lock an item's model; newer-model notice; arched wall portal: glass block infill model; arched wall portal: short-wall model with its height as a shape setting; models can have their own shape settings; live guest links send only changed model pieces; exports wait for item models; new versions take over at once; shared projects on the start page with plan previews, cloud marks and who is in them; new versions offered for reload; guest publish shows its progress; automatic app deploys working; live rooms drop silent connections (heartbeat); who is on which layout option; shared project files are two-way working copies for assistants, 60LTN file out of git; guest live links on the team server; a shared project says "Saved to the team" and Save writes no file; npm run dev signs in to the team server; app deploys itself on every push to main; 60LTN on the team's shared list; DEVELOPING.md + GEMINI.md; `npm run cloud:share`; account settings: change password, sign out other devices; live editing deployed with team accounts Danh / Ngân / Linh and live drag previews; live editing phase 1: Cloudflare room, Live button, cursors and selections, tested locally and not deployed; multi-user phase 0: history of document ops with own-change undo, per-person option view, sync hooks; project file written only on Save (Ctrl+S / Save button), browser autosave as you go; 60LTN exterior walls 22 cm with inner faces kept; room outlines drop zero-width spikes; guest page: middle-drag pans as in the app; guest page: nest mark beside the title; notes: Off / Full / Icons, long notes cut with "…", picture badge, guests click a note to centre it; nest mark loader with Ripple, also on the guest page with the nest favicon; group isolation: double-click a group to edit inside it; undo audit: colour pickers and sliders one step, live edits on the store, held-arrow nudge merged, Ctrl+Z on focused controls; new nest logo in the theme accent, light and dark; note editor shows formatting live; Notes mode: click a note to edit it even with Show in workspace off; Export dialog columns scroll separately; notes show body text only, automatic target parameters retired; guest export: pick which layout options to show + default option, View drop-down in bottom bar with Overview/Top/2D plan and no custom views; guest HTML export is orbit-only, walkthrough mode removed; Sage shaker kitchen pack and ready-made L kitchen group from a reference photo; copy / cut / paste of items and groups across tabs and projects; Duplicate keeps shape edits of grouped items; interface drawn at 94 % (--ui-scale); 3D view: Top and saved views beside Snapping at the bottom right; guest Layout switcher is a drop-down; guest HTML export opens notes as icons by default, Note style setting; shape editor resizes components: sections with drag handles, settings with handles for radii, legs and soffits, corner portal settings; connected shape edits; opened notes above pins and clear of them; note display full / compact / icons; guest viewer panel buttons, phone and landscape layout, tap to hide; live link QR and Share; simpler guest export pane; live guest links on GitHub Pages; Logitech wheels on macOS: zoom only, Scrolling setting; shape editor for structure and built furniture; guest HTML export: layout options, Notes list with pictures, ceiling items hidden by default, Ghost walking; Mac mouse-wheel zoom; notes: body only, images, spot by default, notes mode auto-exit).

---

## 1. What Neest is

A **local-first, browser-based apartment floor planner**: precise 2D drafting (walls, curved walls, rooms, doors,
windows) plus an integrated, editable 3D view, a global material system, a parametric furniture library, a
first-person walkthrough, and exports (scaled PDF/SVG/PNG sheets, DXF, GLB, real-time and path-traced PNG renders,
a single-file guest walkthrough, `.neest` project files, JSON summaries).

- Scope: **one apartment level** per project. No storeys, roofs, terrain or structural engineering.
- No backend, accounts or network services. Everything runs in the browser and persists to IndexedDB. A storage
  seam (`src/storage/repository.ts`) exists for a future Cloudflare backend; do **not** add server code or fake
  endpoints — except optional **live editing** (`cloud/`, `src/sync/`, §9 "Live editing"), which the owner asked for. The only server code is the **dev/preview-server plugin** that reads and writes project files in the
  repo's `projects/` folder (§13), written only when the user saves; production static builds don't have it.
- The product brief lives in `_Prompt/prompt.md` (generated from `_Prompt/InitialPrompt.txt`). Its acceptance
  criteria (§24) are the bar for "done".

## 2. Quick start

```bash
npm install
npm run dev          # builds the guest-viewer runtime first (predev), then starts Vite on :5173
npm test             # Vitest unit/domain tests (jsdom)
npm run typecheck    # guest runtime build + tsc -b
npm run lint
npm run build        # guest runtime + typecheck + production build (PWA, offline precache)
npm run test:e2e     # Playwright (needs `npx playwright install chromium` once)
```

On Windows, double-click **`start-neest.bat`**. On macOS, double-click **`start-neest.command`** in Finder (or run
**`./start-neest.sh`** on macOS/Linux). Each script checks for Node ≥ 20, runs `npm install` when `node_modules` is
missing or outdated, then starts the dev server on port 5173 and opens the browser. Pass `--lan` (`./start-neest.sh --lan`
or `start-neest.bat --lan`) to expose it on the local network, or `--no-open` to skip opening the browser tab.

Changes to source files hot-reload in the open browser (Vite HMR). Changes to project files in `projects/` are
pushed to open editors and the launcher as well (§13).

The dev-only debug handles are `window.__NEEST__` (`{ project, editor }` zustand stores) and
`window.__NEEST_LIVE__.current` (live 3D renderer/scene/camera). Neither exists in production builds.

Environment notes (the original dev machine): Windows 11, Node 22, npm 10, **no Python**. Use Node scripts for
file transforms. In Bash, avoid mixing `'`/`"` inside `node -e "..."`: write a `.cjs` script to the scratchpad and
run it instead. Never start a Bash command with a bare `cat > file` (it waits for stdin and hangs).

## 3. Repository map

```
_Prompt/                 Product brief (prompt.md) and its origin (InitialPrompt.txt)
packs/                   Content packs: one <pack-id>.pack.ts file each (README.md = authoring guide)
projects/                Shared project folder mirrored by the dev server (README.md explains it)
public/                  favicon (PWA icon), textures/ (CC0 photo maps + manifest.json, from `npm run textures`),
                         thumbs/ (pre-rendered library thumbnails + manifest.json, from `npm run thumbs`),
                         swatches/ (pre-rendered material swatches + manifest.json, also from `npm run thumbs`)
start-neest.bat          Windows launcher (Node check, npm install, dev server, browser)
start-neest.command      macOS Finder double-click launcher (invokes start-neest.sh)
start-neest.sh           macOS/Linux shell launcher (Node check, npm install, dev server, browser)
tools/
  neest-workspace-plugin.ts  Vite plugin: /__neest/fs endpoints + projects/ watcher (dev & preview only)
  neest-packs-plugin.ts      Vite plugin: hot-reloads the pack loader when /packs files are added/deleted
  check-guest-links.ts       end-to-end check of guest links on a room server (Danh's PC: signs with the server key)
  fetch-textures.mjs     `npm run textures`: downloads/re-encodes the CC0 photo texture sets (needs sharp, dev dep)
  generate-thumbs.mjs    `npm run thumbs`: renders every library item in headless Chromium into public/thumbs
                         and every textured material swatch into public/swatches
src/
  main.tsx               React root (+ dev debug hooks)
  app/App.tsx            Hash router: #/ launcher, #/p/:id editor, #/guest/:id guest view
  components/            UI primitives (Button, IconButton+tooltip, LengthField, ColorField, Slider, Segmented,
                         Toggle, Section), Dialog/Confirm/Toasts/PanelLoading, ContextMenu, ThemeSwitch, hooks
                         (useIsMobile), layoutInsets (floating-panel insets used to frame views)
  domain/                Pure, framework-free logic (unit-tested)
    model/               schema.ts (Zod, single source of types), defaults.ts, units.ts, ids.ts
    geometry/            vec, polygon, wallPath (Bézier), walls (junctions, pieces, openings), rooms (face
                         detection), snapping, derive (memoised DerivedPlan)
    commands/            walls.ts + entities.ts: immer recipes for every model edit
    validation/          diagnostics (crossing walls, clamped/overlapping openings, degraded rooms…)
    walkthrough/         collision.ts (2D colliders for first-person walking; shared with guest runtime)
  state/                 projectStore (model + undo/redo/transactions/applyExternal), editorStore (UI state),
                         uiStores (prefs incl. repoSync/theme, toasts, dialogs/confirm)
  storage/               repository.ts (interfaces), indexeddb/db.ts (Dexie impl), migrations/,
                         workspace.ts (client for the repo projects/ folder)
  data/
    assets/              Parametric furniture catalogue (types.ts contract, parts.ts helpers, one file per
                         category, catalog.ts index, registry.ts lookup + plan footprints)
    materials/           catalog.ts (≈130 materials, defaults, photo mapping), patterns.ts (28 procedural seamless
                         textures), photoSets.json/.ts (CC0 photo texture sets)
  features/
    projects/            Launcher, projectService (lifecycle, autosave, repo mirroring, thumbnails),
                         thumbnails.ts (on-demand previews), demoProject (SAMPLES, apartment, studio),
                         loftProject (100 m² stress sample), grandApartmentProject (200 m²
                         stress sample), sampleHelpers (shared sample builders)
    editor/              EditorPage/Shell (top bar, tool rail, status bar, canvas controls), Inspector,
                         EditorDialogs (render/export/settings/shortcuts/…), actions, useShortcuts
    plan-2d/             PlanCanvas (interactive SVG), PlanDrawing (pure renderer shared with exports),
                         symbols (door/window primitives), dimensions, palette, hitTest, contextMenu,
                         tools/ (select, wall, curve, room, opening, place, measure, split)
    scene-3d/            builders (imperative three.js geometry), materialRegistry, SceneContent (R3F),
                         Scene3DView (editor 3D), edit3d (3D tool bridge + transform gizmo), cameraViews,
                         sceneRuntime (shared registry, live-scene handle, PNG capture), pathTrace (path-traced
                         renders), customModels (GLB), thumbnailRenderer, useCanvasMeasureFix (R3F workarounds)
    walkthrough/         WalkControls, TouchControls, GuestPage
    library/             LibraryPanel (Build / Furniture / Materials tabs), thumbnails (visible cards only; shipped
                         file → IndexedDB → render, keyed by thumbFingerprint), ImportModelDialog,
                         useDropAsset
    materials/           MaterialUI (slot rows, finish picker with apply scopes, library, editor, photo/procedural
                         switch), MaterialPanel (desktop finish panel beside the Inspector), textureCache
                         (swatches), photoTextures (manifest, image loading, colour maths)
    exports/             ExportDialog (ExportPanel body, lazy), sheet (scaled vector sheets), planExports
                         (PNG/PDF), dxf, sceneExport (GLB), guestExport (single-file HTML), neestFile (.neest zip),
                         report (JSON)
  guest-viewer/main.ts   Standalone runtime inlined into guest exports (built by vite.guest.config.ts into
                         src/generated/guest-viewer.js, git-ignored)
  styles/                tokens.css (theme tokens + teal/brass palette), base.css
  test/setup.ts          jest-dom + fake-indexeddb
e2e/                     Playwright smoke tests (playwright.config.ts at the root)
```

## 4. Architecture in one picture

```
            user input (2D canvas / 3D view / inspector / shortcuts)
                                   │
                      tools & actions call commands
                                   ▼
  domain/commands (immer recipes) ──► projectStore.execute | begin → preview* → commit | cancel
                                   │      • snapshot history (structural sharing), limit 200
                                   │      • reconcileRooms() after any wall/node change
                                   ▼
                            Project (Zod-typed, metres)
                                   │  derivePlan(project) — memoised on walls/nodes/openings identity
                                   ▼
        DerivedPlan { network (wall geometry, hubs), faces (rooms), faceRooms, diagnostics, bounds }
             │                         │                               │
     PlanDrawing (SVG)          builders + SceneContent (3D)     exports (sheet/DXF/GLB/guest)
     on screen & in sheets      live view, thumbnails, GLB        all from the same model
             │
  projectStore.revision ──► autosave (debounced 700 ms) ──► IndexedDB (Dexie)
                                                        └──► projects/<slug>__<id>.json (dev server only)
```

Principles that must hold:
1. **One model.** 2D, 3D and every export derive from `Project` + `derivePlan`. Never store a second geometry copy.
2. **Pure domain.** `src/domain/**` has no React/DOM. It may use three.js *math* only (`ShapeUtils` triangulation).
3. **Commands mutate, views read.** UI code never edits `Project` directly; it calls `execute`/`preview`.
4. **Derived data is disposable.** `Room.anchor`/`boundaryWallIds` are identity hints, regenerated on reconcile.

## 5. Conventions (do not break)

### Units & coordinates
- Canonical unit: **metres**, stored as numbers. Display conversion only at the UI/export boundary
  (`domain/model/units.ts`: `formatLength`, `parseLength` accepts `3.5`, `350cm`, `10'6"`, `12"`, `2,5`).
- **Plan space**: `(x, y)`, +x right/east, **+y down/south** (SVG convention).
- **Angles** in plan: radians from +x toward +y (clockwise on screen).
- **3D**: plan `(x, y)` ↦ three.js `(x, z)`, +Y up. A plan rotation θ is `object.rotation.y = -θ`.
- **Left/right of a wall**: walking from node `a` to node `b`, "left" is `leftNormal(d) = (d.y, -d.x)`.
  `materials.left/right` and opening `swingSide` use this.
- **Asset local space**: origin at footprint centre on the floor; x = width, z = depth with **+z = front**;
  y up. At rotation 0 an object's front faces +y in the plan (down the screen).

### Code
- TypeScript strict, no `any`. Types come from Zod (`z.infer`) in `schema.ts`.
- IDs: `newId(prefix)` → `w_…`, `n_…`, `door_…`, `win_…`, `obj_…`, `room_…`, `mat_…`, `cam_…`, `blob_…`.
- Immer `setAutoFreeze(false)` (performance). Treat snapshots as immutable anyway.
- Styling: plain CSS files per feature + tokens in `styles/tokens.css` (`[data-theme=light|dark]`). Use tokens,
  not hex colours, in UI CSS. Plan/3D colours live in `plan-2d/palette.ts`.
- **Palette**: the accent is the deep wall teal from the user's reference photo, with brass for snapping.
  Primitives `--teal-50 … --teal-950` and `--brass-400/600`. Light theme: `--accent` = teal-700, `--selection` =
  teal-600, `--snap` = brass-600. Dark theme: `--accent` = teal-300 (text on accent = teal-950), `--snap` =
  brass-400. In 3D overlays and the gizmo the same hues are hard-coded (`#2a8a78` accent, `#d0a650` snap).
  Matching materials: `paint-deep-teal`, `paint-sage-teal`, `fabric-olive`.
- Files exporting both components and constants break React Fast Refresh (Vite logs "Could not Fast
  Refresh"); a full reload is then needed. Acceptable, but don't rely on HMR state when debugging.

## 6. Domain model reference (`src/domain/model/schema.ts`)

| Entity | Key fields & semantics |
| --- | --- |
| `Project` | `format`, `schemaVersion` (1), `id`, `name`, timestamps, `settings`, records `nodes/walls/openings/rooms/objects/materials/customAssets`, `cameras[]`, `render`, `layers` (construction, furniture, annotations, callouts, `unassigned`), `itemLayers[]`, `guest` |
| `WallNode` | shared endpoint; moving it moves every attached wall end |
| `WallSegment` | `a`,`b` node ids; `thickness`, `height`, `baseElevation`; `role` exterior/interior/partition; `curve` = quadratic Bézier control point or null; `materials {left,right,top}`; `locked`, `hidden` |
| `Opening` | host `wallId`; `kind` (door-single/double/sliding, passage, window-single/double/fixed/sliding); **`offset` = arc length from node `a` to the opening centre**; `width`, `height`, `sillHeight`; `swingSide` left/right; `hinge` start/end; `openAngle` (3D only); `style`; optional `design` (§10); frame/panel material ids |
| `Room` | user data for a detected face: `name`, `type`, floor/ceiling materials, `showCeiling`, `ceilingHeight` (null = lowest bounding wall), label prefs; identity hints `anchor`, `boundaryWallIds` |
| `PlacedObject` | `assetId`, `x`,`y`,`elevation`,`rotation`, `width/depth/height`, `mirrored`, `materials` (slot → material id; missing slots use asset defaults), `locked`, `hidden`, optional `groupId`, `model`, `layerId` |
| `ItemLayer` | user item layer (`Project.itemLayers`, default `[]`): `id` (`lay_…`), `name`, `visible`, `locked`, optional `color` (#rrggbb, bad values load as none). Organising only, not a draw order; project-wide (every layout option shares the list, items point at it with `layerId`) |
| `MaterialDefinition` | `color`, `roughness`, `metalness`, `opacity`, `emissive*`, `texture {patternId, scale m/tile, rotation°, contrast}` (procedural, also the fallback), `photo {setId, scale, rotation, contrast, enabled}` (optional CC0 photo set, §12), `overrideOf` (unlinked per-surface copy), `catalogId`, `source` licence |
| `CustomAsset` | imported GLB: `blobId` (IndexedDB), native `size`, normalised top-down `footprint` hull, licence text |
| `CameraPreset` | projection, position, target, fov, zoom, optional `wallDisplay` |
| `RenderSettings` | quality draft/balanced/high, exposure, timeOfDay, sunAzimuth/Intensity, envIntensity, shadows, background, wallDisplay full/cutaway/fade/hidden, cutawayHeight, showCeilings, showRoomLabels, hiddenCategories |
| `guest` | `startCameraId` (Guest View and guest export only; the editor always opens on a fitted view), `spawn`, `spawnAngle` |
| `Callout` | `target` = `general` (no location: listed in the Notes panel only) / `point {x,y,z}` / `object {objectId}` / `room {roomId}` / `region {points}`; object, room and region targets take optional `dx/dy/dz` (the pinned spot relative to the item's top centre in its own frame, the room anchor or the area centroid); `offset` (plan metres, label from anchor), `lift` (3D float height), `title` (retired, folded into `note` on load), `note` (Markdown subset), `images` (data URLs, full view only), `showInfo` (retired, ignored), `color` (teal/brass/coral/blue/slate), `hidden`. Stored per layout option (`PLAN_KEYS`); `layers.callouts` toggles all |
| `ServicePoint` | Connections mode (§10 "Services"): `kind` (14 kinds in `domain/model/services.ts`), `x`,`y`, `host` wall/floor/ceiling, `wallId` (wall points follow that wall's face), `height` (wall points), `rotation` (facing), `label`, `note`. Per layout option (`servicePoints`) |
| `ServiceRun` | `system` power/water/drain, `level` wall/floor/ceiling (drain: floor only), `hot` (water), `points` (plan polyline), `height` (wall runs), `label`. Per layout option (`serviceRuns`) |
| `PlacedObject.serviceLinks` | per system `{ pin, skip[] }`: the point the user connected by hand, and points they disconnected; absent = automatic |

Materials referenced by id resolve **project → catalogue → visible fallback** (`resolveMaterial`). Catalogue
materials are copied into `project.materials` only when edited/assigned (`ensureMaterial`), so projects stay
self-contained and catalogue defaults stay shared.

Schema evolution: bump `SCHEMA_VERSION`, add a step to `MIGRATIONS` in `storage/migrations/index.ts`, give new
fields Zod defaults. `migrateProject` rejects newer versions with a clear message and `repairProject` drops
dangling references (with user-visible warnings) instead of crashing. Repo-folder files go through the same
`migrateProject`.

## 7. Geometry (src/domain/geometry)

- **Wall paths** (`wallPath.ts`): straight = 2 samples; curved = Bézier sampled every ~8 cm (12–64 samples) with
  cumulative arc length `s` and tangents. `pointAt`, `projectOnPath`, `splitBezier` (de Casteljau).
- **Junctions** (`walls.ts › computeWallNetwork`): wall ends at a node are sorted by angle; each consecutive pair's
  facing edges are intersected (mitre) with a limit of 6× half-thickness (bevel beyond). Collinear ends use
  perpendicular points. Nodes with ≥3 ends (or bevels) get a **hub polygon** to fill the centre.
- **Openings & pieces**: openings are clamped into the wall's clear range (`clearStart/clearEnd` exclude the
  mitred end extension + 2 cm). The wall is cut into intervals at opening edges: solid intervals become
  full-height **pieces**; opening intervals become **below-sill** and **above-head** pieces. 3D builds prisms from
  pieces, so doors/windows are **real gaps**. `planPieces` (solid only) draw the plan.
- **Rooms** (`rooms.ts`): planar graph of wall centrelines (curves sampled) → prune dangling stubs → half-edge face
  tracing (next = previous edge in angle order at the far vertex; bounded faces have positive signed area) →
  other components' outer loops become **holes** of the smallest containing face → each face edge is inset by its
  wall's half thickness to get the **clear floor polygon** (`inner`); invalid insets fall back and raise a
  diagnostic. Area/perimeter are measured on `inner` (minus holes). `cleanPolygon` drops collinear vertices,
  including the tips of zero-width spikes: an inset edge shorter than its neighbours' offsets folds back (a
  T-junction inside another wall's thickness) and used to add its length twice to the perimeter.
- **Room identity** (`matchFacesToRooms`): score = anchor-inside (1) + Jaccard(boundary wall ids); greedy ≥ 0.34.
- **Snapping** (`snapping.ts`) priority: node → wall midpoint → wall line/face → angle constraint from anchor
  (45° steps; Shift forces) with grid-rounded length and alignment guides → x/y alignment guides → grid.
  Tolerance is a constant screen distance converted to world units by the caller.
- **Collisions** (`walkthrough/collision.ts`): wall pieces overlapping body height 0.35–1.75 m (so doorways are
  open, sills block) + furniture ≥ 0.3 m tall; circle-vs-segment push-out with sub-stepping.
- Performance reference: the 100 m² loft sample (28 walls, 2 curved, 16 openings, ~110 items) derives in well under
  60 ms per full recompute (`loft.test.ts` enforces it).

## 8. Commands (src/domain/commands)

All are immer recipes `(draft, …args)`; call them via `projectStore.execute(label, d => cmd(d, …))`.

- `addWallChain(points, opts)`: endpoints reuse nodes within 2 mm or **split walls they land on**; new straight
  walls get `insertJunctions` (existing nodes on the wall, T-junctions, crossings, collinear overlaps), then
  duplicates are removed. `addRectangleWalls` builds on it (shared edges are not duplicated).
- `splitWallAt(wall, s)`: original id keeps the first part; openings are reassigned by centre offset; a split
  inside an opening moves to the nearest opening edge; curved walls split exactly (de Casteljau).
- `setNodePositions` keeps curved walls' shape relative to their chord. `setWallLength(…, anchor)` moves the
  non-anchored end along the wall (attached walls follow). `settleNode` merges a dropped node into a coincident
  node or wall and adds junctions. `deleteWalls` removes orphan nodes and **heals** collinear identical walls.
- Openings: `addOpening` (presets in `defaults.ts`), `updateOpening`, `clampOpening`.
- Objects: `placeObject`, `updateObjects`, `rotateObjects` (group rotation about centroid), `translateObjects`,
  `duplicateEntities`.
- `deleteEntities` handles any mix; deleting a **room** deletes only the walls bounding no other room.
- Materials: `assignMaterial(targets, id)`, `expandScope(target, scope)` with scopes
  `this | walls-of-role | asset-instances | rooms-of-type | same-material`, `createOverride` (unlink one
  surface), `duplicateMaterial`, `deleteMaterial(id, replacement)`, `updateMaterial`.
- `reconcileRooms` runs automatically after structural edits (projectStore `finalize`).
- Callouts (`callouts.ts`): `addCallout`, `updateCallout`, `deleteCallouts`, `translateCallouts`, `duplicateCallouts`.
  `deleteEntities` first runs `detachCallouts`: a callout on a deleted item or room becomes a spot callout at the old
  anchor, so the note survives. `repairProject` drops callouts whose item or room is missing.
- Item layers (`itemLayers.ts`): `addItemLayer` ("Layer N", next tag colour), `updateItemLayer`, `updateUnassignedLayer`
  (`layers.unassigned`), `setAllItemLayersVisible`, `moveItemLayer`, `setObjectsLayer(ids, layerId | null)`, and
  `deleteItemLayer` (its items go back to Unassigned in every option, via `inEveryOption`). Read helpers:
  `itemLayerOf`, `objectsInLayer` (null = Unassigned, incl. items on a missing layer), and **`isObjectHidden` /
  `isObjectLocked`** = the item's own flag OR its layer's state (Unassigned uses `layers.unassigned`). Every place that
  skips hidden items or refuses locked ones goes through them: plan drawing and dimensions, hit-testing and marquee,
  select tool, nudge/rotate/delete/select-all, group expansion, 3D objects, picking/drag/gizmo, lamp lights, path
  tracer lamps, DXF, GLB/guest export, thumbnails (PlanDrawing), surfaces under placed items and walk collisions. The
  project-wide Furniture layer (Project panel) stays a separate master switch checked beside them. `duplicateEntities`
  keeps `layerId` (copies stay on the layer); `repairProject` de-duplicates layer ids and unfiles items whose layer is
  missing (with a warning).

## 9. State, history, autosave

- `projectStore`: `execute(label, recipe)` = one undo step. Gestures: `begin(label)` → many `preview(recipe)` (not
  recorded, not autosaved) → `commit(finalRecipe?)` (one step) or `cancel()`. Redo is cleared on new edits;
  history capped at 200 entries. Undo or redo during an open gesture only cancels the gesture (the step before stays).
- **History is made of document changes, not snapshots** (multi-user groundwork, `domain/sync/`). A step stores the
  property-level ops it made (`Op { path, value, old }`, from `diffProjects(before, after)`) plus the option shown
  before / after. Undo applies the inverted ops to the **current** project in `'checked'` mode: a property changed
  since by someone else (another person, a reloaded file) keeps their value, a record deleted since is skipped. Undo /
  redo of a plan change shows the option it was made in again. Tests compare content after undo (`toEqual`), not
  identity. `createProjectStore()` makes extra stores (tests play several people); `useProjectStore` is the app's.
- **Document vs view** (`domain/sync/doc.ts`): the shared document is `plans.<optionId>.<walls|…>` ("default"
  without options), `optionMeta`, `optionOrder` and every other project field. Which option is shown
  (`activeOptionId`) is per person: switching options changes only the view — no undo step, no `updatedAt` (the
  file stays "saved"), just a local autosave. `toDoc` / `fromDoc(doc, show, prev)` convert (cheap: records stay shared;
  field order and unchanged `options` come from `prev`). Adding / deleting / renaming / reordering options are edits.
- **Sync hooks**: `onLocalOps(listener)` reports every change this person makes (edits, undo, redo, reloaded files)
  — the future outbox; `applyRemote(ops)` applies someone else's (server order wins, not an undo step; also applied to
  an open drag's base). A server must also send each client its own ops back in the global order (or clients must
  ignore remote values for properties with unacknowledged local changes) so last-writer-wins converges; the random
  three-person test in `domain/sync/sync.test.ts` relays that way.
- **Live editing** (optional; `cloud/README.md`) for the team's **accounts** Danh / Ngân / Linh (`danh`, `ngan`,
  `linh`): `cloud/src/auth.ts` (PBKDF2 10k rounds — fits the Workers Free CPU budget — and HMAC session tokens, 30
  days), accounts and the signing key are Worker secrets made by `npm run cloud:accounts` (plain passwords only in the
  git-ignored `cloud/accounts.local.json`), `Directory` Durable Object = the team's shared-project list + 10 wrong
  passwords → 15-minute lock + passwords changed in the app (`passwords`: hash and the secret hash it replaced, so an
  admin reset — a different secret hash — wins) + a session number per account (`sessions`; tokens carry `v`,
  `signedIn` refuses older ones: "sign out on other devices"). `AccountDialog` (launcher gear, Live panel link):
  change password (`POST /auth/password`, current required, min 4), sign out others (`/auth/signout-others`), sign
  out. `cloud:accounts` keeps unchanged people's hashes (re-hashing would reset their app passwords). The UI never
  names the accounts. App: `src/sync/auth.ts` (session in prefs `liveSession`, `loadSession` at start-up),
  `SignInGate` (production builds with a sync server ask to sign in first; dev opens straight away), `SharedProjects`
  on the launcher (open / remove-your-own), the Live button (people icon) shares the open project with the team. The
  room uses the account's name and colour (Worker header `X-Neest-User`; the hello cannot override it). Joining:
  shared list or link `#/live/<room>/<key>` (after signing in); the project is stored in the browser with its room
  (`liveRooms` pref); a shared project opened while signed out stays local ("sign in to edit with the team").
  `EditorPage` → `startLive`: loads the room's version (10 s timeout), then the WebSocket carries ops and presence
  (pointer, selection, shown option; 50 ms) and **previews**: during a gesture (`tx`) the sender sends
  `diffProjects(tx.base, project)` every 40 ms; receivers keep only the newest per person and show it once per frame
  (rAF, 50 ms timer fallback for covered windows) through `projectStore.previewRemote` (no undo step, no revision);
  `applyRemote(ops, from)` first takes that person's preview back (checked), so a drag ending where it started leaves
  nothing; a cancel sends an empty preview. Client rules (`src/sync/live.ts`): own batches wait for the echo (batch
  id); others' ops on properties covered by an unconfirmed own op are skipped; own echoes are re-applied unless a
  later own op covers them; reconnect resends (the room drops known batch ids); `reset` reloads. Deployed: rooms
  `https://neest-sync.nguyentuandanh-7.workers.dev` (`npm run cloud:deploy`, uploads `cloud/.secrets.json`), app
  `https://neest.nguyentuandanh-7.workers.dev` (static-files Worker `cloud/app.wrangler.jsonc`, Pages is folded into
  Workers now; built and deployed by Cloudflare Workers Builds on every push to `main`, or by hand with
  `npm run deploy:app`). Tests: `src/sync/live.test.ts`, `cloud/src/auth.test.ts`.
- **Live edits** (a colour picker or slider being dragged): `livePreview(label, recipe)` opens the gesture `label`
  unless it is the open one, then previews; `commit(recipe)` records one step (check `tx?.label` first and fall back
  to `execute`, as anything else that changes the project ends the gesture). Used by the material editor and the 3D
  background colour; never keep the "gesture open" state in a flag of your own.
- **Coalescing**: `execute(label, recipe, { coalesce: key })` merges into the previous step when it has the same key
  and was made less than `COALESCE_MS` (1 s) ago, so a run is one undo (a held arrow key nudging items:
  `nudge:<selected ids>`). After an undo a new run starts afresh.
- **Controls**: `ColorWell` (ui.tsx, also inside `ColorField`) previews on `input` and commits once on the native
  `change` event (React's `onChange` fires on every movement, which used to record a step per move); it is
  uncontrolled and re-syncs to the value after every render unless a pick is under way. `Slider` commits once when
  the pointer is released anywhere (window `pointerup` / `pointercancel`) and only stops the keys it moves with.
  Every drag that ends on `pointerup` also ends on `pointercancel` (the 2D plan via `onPointerCancel`).
- **Keys**: text fields, text areas and contentEditable keep the browser's own text undo (`isTextEntry`); with a
  slider, checkbox, colour well or select focused, Ctrl+Z / Ctrl+Y still undo / redo the project (useShortcuts).
- `applyExternal(project, label)` replaces the open project with one that changed on disk (repo folder) as a
  single undoable step **without** bumping `revision`, so autosave does not echo it straight back.
- `revision` increments on committed changes only → autosave (`projectService.startAutosave`) debounces 700 ms,
  flushes on tab hide/close, shows `Saving…/Saved locally HH:MM` (+ `· in repo` when mirrored) or
  `Save failed`, refreshes the launcher thumbnail lazily (presentation-style SVG, 4 s after the last save).
- `editorStore`: tool, selection/hover, workspace (`plan | 3d | split | walk`), planMode
  (`draft | furnished | presentation`), snap settings, plan camera, `requestFit()`, `measureHover` (Measure tool), library panel
  state, `viewPanelOpen` (desktop 3D view panel shown or stashed), `cameraRequest` for 3D views.
- After undo/redo `EditorPage` prunes selections pointing at deleted entities.
- **Layout options** (phương án, `domain/commands/options.ts`, `OptionSwitcher` next to the project name): several
  versions of the plan in one project. `project.options[]` + `activeOptionId`; the active option's plan is the
  project's own `nodes/walls/openings/rooms/objects/groups` (its `plan` is null), the others store theirs in
  `options[i].plan`. Settings, materials, imported models, cameras, render, layers and guest are shared. Switching
  is per person (only the view changes: no undo step, file stays saved, see "Document vs view"); duplicating (also
  "same walls, no furniture" and blank), renaming, reordering and deleting are ordinary undoable commands; the
  selection is cleared on a switch (ids belong to one option). No `options` = one implicit "Option A".
  Anything that must reach every option (e.g. `deleteMaterial` reassigning a material) uses `inEveryOption`.
  Exports, the in-app Guest view and stats show the active option; the guest HTML export carries every option (or only
  the active one, `guest.options`) and guests switch between them (§14). `projectWithOption(p, id)` gives the project
  with another option switched in, read-only. The popover is portalled to `<body>` (above panels).
  Pitfall: immer does not draft plain values assigned into a draft, so `putPlan` deep-copies any non-draft plan;
  otherwise editing a just-duplicated option in the same recipe wrote into the original option and undo history.
- **Styles** (`domain/commands/styles.ts`, `StyleSwitcher` joined to the option switcher as one "Option A › Style"
  control): several looks for one layout option. A style is only the look — every material choice: walls (left, right,
  top, `styleMaterialId` glass/railing infill as `style`, null = none; skirting/cornice/rail/band per face as
  `left.skirting`…), openings (`frame`, `panel`), rooms (`floor`, `ceiling`) and placed items (the whole
  `materials` slot map) — never geometry, lighting or render settings. Each option has its own:
  `options[i].styles[]` (`{id, name, createdAt, look}`) + `activeStyleId`; like options, the shown style's choices live
  in the plan's fields (look null) and the others park a `StyleLook` (`walls/openings/rooms/objects` → element id →
  slot → material id). So 3D, plan, inspector, exports and every material editor show the active style with no change.
  An element added after a style was parked has no entry there and keeps its current material when that style is
  switched in; entries of deleted elements are ignored and dropped when the style is next parked. No `styles` = one
  implicit "Style 1" (id `base`, never stored); the first style made writes the option out (`ensureOptions`).
  Switching is per person (no undo step, like options); new (a copy of the current look), rename, reorder, delete are
  undoable. Duplicating an option (or "same walls") copies its styles. Material definitions stay shared
  (`project.materials`): styles differ by pointing at different materials. Editing a material in the material editor
  changes the style shown only: when another style of the option uses it (`otherStylesUsing`), the first edit splits it
  off (`forkMaterialForStyle`, a copy named "<material> (<style>)", made in the same undo step as the edit with its id
  chosen up front, so a drag edits one copy and Cancel takes it back); "Also apply to other styles" picks styles that
  share the copy, or with all picked the shared material itself is edited. Parked styles count as use
  (`parkedStyleMaterialIds`, `materialInUse`, "In this project"), and `deleteMaterial` reaches them
  (`remapParkedStyles`). Sync document: an option's plan always holds its FIRST style; the others are
  `styleLooks.<opt>.<style>.<kind>.<id>.<slot>` with `styleOrder.<opt>` and `styleMeta.<opt>.<style>` (left out while no
  option has styles, so an older room gets them as one new top-level key). `toDoc` normalises each option to its first
  style (`readLookCached`/`withLookCached` keep object identity cheap), `fromDoc(doc, show, prev, styleView)` applies the
  style each person shows (from `prev`, else the first) and reuses `prev`'s records where equal. History entries keep
  `stylesBefore/After`: undo/redo of a plan or style change shows the style it was made in. Presence carries `style`;
  `peerWhere` labels people "on Option B · Warm". Guest export: every shown option in each of its styles is one look
  (`guestLooks`, `GuestOption.style/group/main`), one GLB group each (geometry repeats per style, materials and
  textures are shared); the viewer has a Style picker under Option. `projectWithStyle(p, id)` gives the project in
  another style, read-only. Tests: `styles.test.ts` (every slot type, inheritance, options, materials, schema),
  `domain/sync/styles.sync.test.ts` (people on different styles, concurrent edits, undo, old rooms, reorder/delete
  while viewed, live previews, random three-person convergence), `StyleSwitcher.test.tsx`, `MaterialStyles.test.tsx`.
- **Ready-made groups** (`src/data/groups/readyGroups.ts`): furnished setups shipped with Neest (bedrooms, living rooms,
  kitchens, L-shaped kitchens from the `lKitchen` generator, dining, bathrooms, kids, office, balcony, entry, and **Studio
  setups** built from the studio-beds and compact-living packs: wall bed with sofa, loft-bed office, Murphy bedroom,
  daybed lounge, compact lounge, fold-down dining wall, small entry, and **Curves & arches**: nine setups rebuilt from
  photos of rounded Vietnamese apartment interiors with the portal, built-in and soft-curve packs), written in
  plan metres with the back of the setup at y = 0. Built into `SavedGroup`s on demand (rebuilt when packs change) and
  shown in the Groups tab by shelf under "Your groups"; ids `ready-…`, asset ids `savedgroup:ready-…`. They place
  like saved groups; "Copy to my groups" makes an editable copy. Tests check items exist, names are unique and every
  group has a description.
- **Group descriptions**: `ObjectGroup.description` and `SavedGroup.description` (≤ 500 chars), edited in the
  "Group name & description" dialog (`GroupDetailsDialog`, dialog store 'group-details' with `{ kind, id }`), shown in
  the library info card and carried between placed and saved copies. New groups are named from their contents
  (`smartGroupName`, e.g. "3-seat sofa & coffee table + 2 more"); saved groups still called "Group 3" are renamed
  the same way when the Groups tab opens.
- **Invisible room dividers** (wall style `separator`, `isDividerWall`): split one space into two rooms (own floor,
  ceiling, name) without building anything. Room faces inset them by 0, so the two floors meet on the centre line;
  the wall network leaves them out of junctions (built walls mitre as if they were not there, no hubs); no body or
  extras in 3D, no 3D length labels, no walkthrough collision, no wall dimensions, not counted in wall totals; a
  dashed centre line in the plan (DXF layer A-AREA-SEPR). `addOpening` refuses them and `setWallStyle` removes
  their openings and keeps them ≤ 5 cm. Build panel preset "Invisible room divider"; Inspector shows no finishes.
- **Wall types** (`WallTypes.tsx`): walls grouped by role (exterior, interior, partition) with dividers apart. The
  Project panel lists each type with its common thickness and height and an "Edit all" button; a wall's Inspector
  has "Edit all N … walls". Both select the walls so the multi-wall editor changes thickness, height, base, type,
  style and, through the `walls-side` material target, each face's material for all of them.
- **See-through patterns** (`TexturePattern.cutout`, pack `PackPattern.cutout`): the tile draws only the solid parts and
  leaves the rest transparent (wire mesh, chair mesh, lattice). The material registry renders such materials
  transparent, double-sided, without depth writes and with a small alpha test; contrast blending keeps the holes.
  Use them for cage panels, crate mesh and mesh chair backs instead of hundreds of rods (MAX_PARTS is 160).
- **Pets** room category and type (`pets` pack: modular wire bird cage with see-through panels, dome cage, flight cage on a
  rolling stand, play stand, lovebirds, dog beds and crates, kennel, pen, gate, cat tree, litter cabinet, wall steps, fountain, carrier,
  sleeping cat…) and the `workspace` pack (desks incl. L, U, standing, wall-mounted; desk chairs incl. mesh, task,
  executive, drafting, kneeling; a desk set). Ready-made "Pet corners" and desk setups use them.
- Typecheck with `npm run typecheck` (`tsc -b`): the root tsconfig is solution-style, so `tsc --noEmit -p .`
  checks nothing.
- Wall construction style goes through `setWallStyle` (walls.ts): railings and half walls lower a room-height wall to
  1.05 m and remember `fullHeight`; switching back to solid or glass restores it (default wall height if unknown).
- Placing an item happens on pointer-down; `keepPlacedSelection` (placeTools) swallows the click that follows, so the
  3D view's click-to-pick does not select a wall or object under the cursor instead of the new item.

## 10. 2D editor (src/features/plan-2d)

- `PlanCanvas`: SVG with a world-unit `viewBox`; camera `{cx, cy, zoom px/m}`; wheel zooms about the cursor,
  Space/middle-drag pans, two-finger pinch on touch.
- **Fit**: `fit()` reads the live container rect, subtracts the floating panels with `floatingInsets` (top bar,
  tool rail, library, 3D view panel, inspector, status bar) and centres the plan bounds in the free area with an
  adaptive margin. When a project opens it fits immediately and again at 120/400/900 ms while panels mount,
  unless the user has already wheeled or pressed on the canvas (`userMoved`).
- `PlanDrawing` is **pure** (props: project, derived, options incl. `px` = world size of a screen pixel or print
  unit) and is reused by sheets and thumbnails. Layers: floors → furniture → walls (fills + face edges only, so
  junctions have no seams) → openings → labels → dimensions. Ceiling-mounted items and anything with elevation
  ≥ 1.2 m (`OVERHEAD_ELEVATION`) draw as **dashed overhead outlines**.
- Tools implement `Tool` (`tools/types.ts`) and receive a `ToolEnv` (project/derived getters, `px`, `tol`, `snap`,
  overlay setter, hint/cursor). Overlays are plain data (`ToolOverlay`) rendered by the canvas (SVG) **or** by the
  3D bridge. Keyboard: the active tool gets first refusal via `planKeyRouter`, then `useShortcuts`.
- Typed lengths while drawing walls (`3.5`, `350cm`, `11'6"` + Enter) and room sizes (`4x3`).
- **Shift-drag axis lock** (`domain/geometry/axisLock.ts`): every move (2D select-tool move of items, walls and
  multi-selections; 3D body drag; the gizmo's centre disc) keeps to one plan axis while Shift is held. `createAxisLock()`
  per gesture picks the axis the pointer moved furthest along and switches only when the other leads by
  `AXIS_SWITCH_RATIO` (1.25); grid snapping (`snapOnAxis`) rounds the free coordinate only and wall hugging counts
  only when it stays on the line (`onAxis`). Feedback: "Locked to X/Y axis" (Z in 3D) in the status-bar snap slot, a
  dashed guide in 2D and a thin line in the gizmo's axis colour in 3D (`axisLockFeedback3D`). Shift-press on an
  already selected item defers its toggle to the release, so Shift-click still deselects but Shift-drag moves.
  A single straight wall keeps sliding along its normal; endpoint handles keep Shift = 45° steps.

### Groups, right-click menus and browser keys

- **Groups**:
  - Model: `PlacedObject.groupId` plus `Project.groups` (`{ id, name }`, default `{}`, so older files load).
  - Commands in entities.ts: `groupObjects`, `ungroupObjects`, `renameGroup`, `pruneGroups` (groups of fewer
    than two members are dropped, e.g. after deleting), `withGroupMates` and `mirrorObjects` (flips a single
    item's `mirrored` flag in its own frame, or reflects a multi-selection/group across the centroid plane
    perpendicular to the largest item's width axis). `duplicateEntities` gives copies a new group.
  - Selection: `features/editor/groups.ts` installs `setSelectionExpander` into the editor store, so
    `setSelection` widens to whole groups and `toggleSelection` toggles a whole group. Marquee, 2D clicks, 3D
    picks and menus all get this for free.
  - Moving: the 2D drag moves the whole selection, and the 3D body-drag moves group mates too (no wall hug for a
    group).
  - Shortcuts: Ctrl+G groups, Ctrl+Shift+G ungroups.
  - **Isolation** (`features/editor/isolation.ts`, like Illustrator): double-click a grouped item (2D or 3D) or
    right-click "Edit inside group" sets `editor.isolatedGroupId`. The expander then keeps only that group's items
    (one by one), 2D hit-tests run on `isolatedView` (members only), the plan fades everything else
    (`.plan-canvas.isolating`), 3D X-rays the rest (`XRayGhost keep`) and the 3D drag moves the selection only.
    Items placed, dropped, pasted or added from a saved group join it (`isolationGroupFor`). Leave with Esc (after
    the selection is cleared), double-click outside, the banner's Done or "Leave group"; watchers leave by themselves
    when the group goes (ungroup, delete, undo), another project loads, or Notes / Connections mode starts.
- **Copy, cut and paste of items** (Ctrl+C / Ctrl+X / Ctrl+V; Ctrl+Shift+V in place; right-click Copy, Cut, and
  "Paste here" on empty space): `domain/commands/clipboard.ts` (`copyPayload`, `parseClipboard`, `pasteObjects`) and
  `features/editor/clipboard.ts` (`useItemClipboard` in EditorShell). The clipboard holds plain text: a self-contained
  snapshot (kind `neest-clipboard`, v1) of the selected items (every field: shape edits, model, finishes, size, name),
  their groups, the project materials and imported models they use, and their item layers, so it pastes into another
  tab, window, project or layout option. Keys use the browser's copy / cut / paste events (no permission prompt);
  menu commands use the Clipboard API and fall back to a same-browser copy in localStorage (`neest:clipboard`). Text
  fields, a text selection, the shape editor and Notes mode keep the native behaviour. Paste: new ids; groups become
  new groups ("… copy" back in the source project; fewer than two members = no group); missing materials and imported
  models are added; layers match by id, then name, else Unassigned; copies come unlocked and shown, without services
  pins; items whose pack is not installed are skipped (toast). Placement: back in the source project and option each
  paste of one copy steps 3 grid steps further; elsewhere the items keep their coordinates; "Paste here" centres them
  on the point. Pasted items are selected; from another project the view focuses them. Only items are copied (walls,
  doors, windows, notes are not).
- **Duplicate keeps the exact shape**: one item through `placeTemplate` (edits, model), several through a group
  snapshot whose items now carry `edits` too (`groupFromSelection`, `placeSavedGroup`, and the ghost in
  `savedGroupAsset`); saved library groups keep shape edits the same way.
- **Saved groups**:
  - Right-click → "Save to library as a group" stores relative positions, sizes, finishes and copies of
    project-only materials in prefs (`savedGroups`, every project).
  - Furniture → "Saved groups" (`features/library/SavedGroups.tsx`) shows footprint previews. Click places the
    group in view; drag uses the asset drag channel with id `savedgroup:<id>`, handled in `useDropAsset`.
    Placing creates a new group.
- **Right-click menus**:
  - Plan: `plan-2d/contextMenu.ts` builds the items, adding Group, Ungroup, Rename group, Save to library and
    `Flip (mirror)` right after `Rotate 90°` (`mirrorSelection`, also exposed as `Flip` in `MultiInspector`).
  - 3D: every `onPick` site in SceneContent also fires on `contextmenu`. Scene3DView opens the same menu, or the
    empty-space menu, and ignores the click after a right-drag orbit or pan.
  - Library: asset cards offer Place, Place in view and Favourite; saved-group cards offer Place, Rename and Delete.
  - App.tsx suppresses the browser's own menu except in text fields (`.allow-native-menu` opts out).
- **Alt**: App.tsx blocks the browser default for Alt (menu focus) and for Alt+←/→/Home (history navigation).
  `altKey` still reaches pointer handlers, so Alt keeps disabling snapping.
- **Ceiling filter**: the special `render.hiddenCategories` entry `ceiling` (`CEILING_CATEGORY`, the dashed
  "Ceiling" chip) hides ceiling-mounted items in every room. `isAssetHidden` applies it in 3D, the plan and the
  guest view. Their lights keep shining because `LampLights` reads every object.
- **Door and window finishes** (`domain/model/openingFinishes.ts`):
  - Finish sets: 18 for doors (frame + leaf, e.g. oak, walnut, teak, gỗ lim, gỗ hương, laminates, paints, plus metal
    sets for glass doors: white frame with brushed steel or brass, black metal, anthracite, Xingfa champagne, white
    aluminium) and 9 for windows (frame only: uPVC, aluminium incl. Xingfa champagne and wood-grain, steel, bronze,
    timber).
  - `applyOpeningFinish` keeps glass leaves.
  - UI: swatches in the Inspector (`OpeningFinishes`, applies to all selected openings of the family) and in the
    Build panel (for the next opening placed: `editor.doorFinish/windowFinish`).
  - Placing: the Build panel's Doors / Windows sections hold the type cards, then design and finish
    (`library/OpeningBuildOptions.tsx`): browse, pick a design, place. Change them later in the Inspector. The
    Inspector's "Door & window tool" panel only shows on mobile, where the Build panel is hidden.
- **3D view settings panel** starts closed (`editor.viewPanelOpen` defaults to false). The top-bar button or P opens it.
  - Users save their own under prefs `assetVariants['@door' | '@window']`.
- **Library card size**: three densities (Large / Medium / Small), from prefs `libraryDensity` and the header
  button, through `data-density` CSS.
- **Hover card variants**: picking a variant also arms the place tool with that item. The card stays open.

### Walls: styles, trims, slopes and drawing tools
- **Curved wall handles**:
  - Model: `WallSegment.curve` alone is a quadratic Bézier (one bend handle, drawn on the curve's midpoint). Adding
    `curveEnd` makes it a cubic: `curve` sets the start tangent and `curveEnd` the end tangent.
  - `buildWallPath(a, b, curve, curveEnd)` samples both kinds (`WallPath.control2`).
  - Commands that keep both handles: split (de Casteljau), node moves, length changes and reversal (`flipWall` swaps
    the handles). `updateWalls({ curve: null })` clears both.
  - Commands in walls.ts:
    - `joinTangent` gives the direction of the wall joined at an end.
    - `fitCurveToJoins` makes the curve tangent at both ends. One handle goes to the corner where the joined walls'
      lines meet; two handles get circle-sized lengths, so two perpendicular walls get a quarter round.
    - `setCurveHandles` converts exactly between one and two handles.
    - `makeCircularArc` gives a true round arc through the ends and the current peak.
    - `setCurveHandleFraction` / `curveHandleFraction` set and read both handle lengths as a fraction of the span.
    - `flipCurve` mirrors the bulge across the chord.
  - Inspector → Curve: Fit to joined walls, Two handles / One handle, Circular arc, Flip bulge, and a handle-length
    (top fullness) slider.
  - Dragging snaps: the bend handle to the tangent fit; an end handle to the joined wall's direction and 45° steps.
    Alt drags freely.
- **Glass walls and railings** have no left/right faces: their Finishes section shows only Glazing (or Bars) and
  Frame & mullions (or Posts & handrail), via `WallExtras.LightWallFinishes` / `isLightWall`. The two-sided slots,
  wall presets and per-face trims are hidden for them.
- **Schema** (all optional, so old projects are unchanged):
  - `WallSegment.style`: 'solid' | 'half' | 'glass' | 'railing-glass' | 'railing-bars'.
  - `heightEnd`: the height at node b; `height` applies at node a, which makes a sloped top.
  - `styleMaterialId`: the glazing or infill material; frames, posts and the half-wall cap use `materials.top`.
  - `finishes.{left,right}`: `{ skirting, cornice, rail, band }` (`WallTrim` / `WallRail` / `WallBand`).
- **Geometry** (`walls.ts`):
  - `WallGeometry.topAt(s)` gives the top height along the wall; `sloped` is true for sloped walls.
  - `edge(s0, s1, side)` returns a face polyline with mitred end corners.
  - Opening heads are kept below a sloped top.
  - `splitWallAt` keeps the slope line, and `flipWall` swaps the end heights and the finishes.
- **3D:**
  - `buildWallGeometry` follows sloped tops and returns null for glass walls and railings, which have no solid body.
  - `scene-3d/wallExtras.ts` builds everything else: face layers run between lo(s) and hi(s) and are interrupted where an opening's gap overlaps their height. It also builds the half-wall cap, the glass wall (rails, posts, mullions about every 1.2 m, glazing) and the railings (posts about every 1.4 m, handrail, glass panels or 11 cm bars). The output is one mesh per material, keyed by `wallExtrasKey`, and `SceneContent` › `WallExtrasNode` and the GLB export both use it.
- **2D:** glass walls and railings draw as a thin outline, a centre line and post/mullion ticks; half walls are drawn lighter.
- **Materials:** `MaterialTarget` gains `wall-trim` {wallId, side, part} and `wall-style` {wallId}, so trims and infill take part in linked edits and usage.
- **Presets:** `domain/model/wallPresets.ts` (`WALL_PRESETS`):
  - Build-tab "Wall types" cards set `editor.wallPreset`.
  - `drawingWallOptions()` in drawTools applies the preset.
  - The Inspector can apply a preset to selected walls (`WallPresetPicker`) or draw with one (`DrawPresetSelect`).
- **Inspector:**
  - `WallExtras.tsx`: `WallConstruction` (style, infill, sloped top) and `WallTrims` (per-face toggles and sizes).
  - `WallMultiEdit.tsx`: edits several walls at once.
  - `WallToolExtras.tsx` › `WallReferencePicker`: draw along the centreline or a face.
- **Drawing tools:**
  - **Draw by face:** `wallReference` 'left' | 'right' offsets the drawn polyline by half the thickness (`domain/geometry/drafting.ts` › `offsetPolyline`). Already-joined nodes never move.
  - **Curves:** the curve tool defaults to three-point arcs (control `2P − (A+B)/2`); `A` switches to free bend, and typed input sets the chord and the bulge.
  - **Extend/trim/join tool** (`E`, `tools/extendTool.ts`, commands in `domain/commands/wallTools.ts`): extend a free end to the next wall, trim an overhang, or join two collinear walls.
  - **Clear distance:** `F` in the measure tool measures from a wall face to the opposite parallel face (in 3D at the
    height under the pointer).
  - **Measure tool** (`features/measure/measures.ts`): measurements are saved in the active layout option's plan
    (`project.measurements`, a plan key like callouts: `Measurement { id, a, b }` with `Vec3` points, z = height),
    one undo step each ("Measure", "Delete measurement"), and show only while the Measure tool is on (2D
    `MeasuresSvg`, 3D `Measure3D`). A view-only project saves them too: `execute` lets through changes that touch only `plans.*.measurements`
    (measuring changes no design; projects open view-only by default). Esc
    cancels only the one being drawn; hover one (2D: near its line, 3D: its label) and press Delete, or click its ×.
    Labels: length; a vertical one starts with ↕, a slanted one adds ↔ and ↕ parts (`measureText`). The 2D snap
    mark has a dot on the exact point and the snap's name beside it.
  - **Measure in 3D** (`scene-3d/Measure3D.tsx`, its own pointer handling; `ToolBridge3D` skips the measure tool):
    points are picked on walls, items, openings, floors and ceilings. Snaps, nearest first: a corner or edge middle of
    the face under the pointer (within 11 px); from the first point, its vertical (green, never below the floor) and
    the level X / Y lines (red / blue); the plan snaps on the floor; else the surface. Shift with a first point forces
    the vertical and takes the height of what is under the pointer (a corner's height when one is near). The snap is a
    small ring with a centre dot and a chip ("Corner · h 2.70 m"). Points are stored to 0.1 mm.
  - **Colour:** measures are vivid magenta, the theme token `--measure` (#e0127a light, #ff4fa8 dark) in 2D (saved
    lines, their ×, and the tool preview through `ToolOverlay.tone`) and #ff2e88 in 3D (lines, end dots, snap ring,
    labels); the hovered measure turns teal. 3D measures stay hidden while the scene loads.
  - **Editing a measure:** saved lines are drawn heavier (2D: a 2.6 px line under the dimension; 3D: drei `Line`,
    3 px on screen) with a handle on each end. Drag a handle to move that end with the same snaps as drawing, the
    other end as the anchor (2D: the Measure tool grabs an end within hit tolerance, keeps its height; 3D: the end
    dot is the handle, then vertical / level locks from the other end). The drop is one undo step
    (`moveMeasureEnd`, "Move measurement point"); Esc drops the drag. `editor.measureDrag` draws the end where it is
    going meanwhile (`withDrag`). In 2D a click on an end without dragging starts a new measure there.

### Doors, windows & passages
- **Kinds:** door-single, door-double, door-french, door-sliding, door-pocket, door-bifold, door-barn and door-pivot; passage, passage-arched and passage-moon; window-single, window-double, window-fixed, window-sliding, window-tall, window-arched and window-round. `isPassageKind()` and `isDoorKind` cover the passages.
- **Options:** `transom`, `threshold`, `casing`, `grille` ('none' | 'bars' | 'grid') and `shutters`.
- **Designs** (`domain/model/openingDesigns.ts`): the kind says how an opening works, the optional `Opening.design` says
  what it looks like. 25 door designs (flush, shaker, two/five panels, V-groove, lined, reeded, plank, louvred,
  half/side/three/full lite, frosted lite, divided lites, ribbed glass, slim aluminium clear/frosted, patio aluminium,
  slim black frame, black fluted, steel grid, frameless glass clear/frosted/fluted) and 12 window
  designs (`win-*`: plain, slim, black steel, tilt & turn, top light, asymmetric, 2×2 / 3×2 grid, vertical/horizontal
  bars, frosted lower, reeded glass).
  - `designFitsKind`/`designsForKind` decide what is offered: door designs for door kinds, window designs for windows,
    nothing for passages; French doors take glazed designs only; arched/round windows skip layouts that need a
    rectangle (top light, asymmetric, bars…).
  - No design = `defaultDesign(kind, style)`, which reproduces the pre-design looks ('panel' → two panels, barn +
    'panel' → braced plank, 'glazed' → full lite, French → divided lites, sliding non-flush → full lite). So old
    projects load and look the same; `style` stays and is kept in step with the design (`designPatch`).
  - Unknown design values load as "no design" (`.catch(undefined)`), so a newer file never fails in an older build.
  - Door leaves: `doorLeafLayout` gives regions (recess, groove, lite, void) plus bars, flutes, louvres and ledges;
    `leafCells` tiles the leaf into same-type rectangles, which the builder turns into boxes at full/recessed/
    grooved depth or glass. Window designs: `windowSpec` (frame/sash profile, top light, mullion, handle) and
    `sashGlazing` (bars, frosted pane per sash). Reeds and louvres are cached merged geometries.
  - Choosing a design applies its suggested material (`metal-anthracite`, `metal-black-matte`, `plastic-upvc-white`)
    to the leaf (doors) or frame (windows) and restores the default when leaving it (`setOpeningDesign`). Door glass
    is `glass-clear` / `glass-frosted` / `glass-reeded`; windows glaze with their panel material.
  - UI: `editor/OpeningDesignPicker.tsx` draws each design as a small SVG elevation from the same layout data. It is
    used in the Inspector's "Design" section and the Door & window tool panel (`editor.doorDesign` / `windowDesign`
    are applied on insert).
  - **Glass doors.** Framed: `lite-frosted` (timber, frosted bathroom pane), `alu-patio` (chunky anthracite profiles,
    sliding/swing/pocket only), `steel-slim` and `steel-fluted` (thin black steel, clear or reeded), `steel-grid`
    (Crittall-style). These are ordinary leaf layouts.
  - **Frameless glass** (`glass-frameless`, `-frosted`, `-fluted`; `isFramelessDesign`, not on bi-folds): the layout is one
    lite over the whole leaf (`LeafLayout.frameless`) and the leaf is a 10 mm pane (`FRAMELESS_GLASS`; fluted = a
    thinner core with reeds on both faces). Hardware depends on the kind, in the **leaf material** (the design
    suggests `metal-brushed-steel`, so door finishes recolour the fittings): swing/double/French = hinge-side and lock
    patch fittings plus a ladder pull through the glass; sliding = both panes hang under a head track, the sliding
    pane gets a ladder pull outside and a flush pull facing the fixed pane, which stands in a floor channel; barn =
    clamp plates on both faces, a pull outside, a flush pull toward the wall; pocket = flush pulls; pivot = patches at
    the pivots. Hardware meshes are named `opening-hardware` (the inside-the-opening tests skip them, like metal
    handles). Plan symbols draw frameless leaves as a 12 mm pane in the `glass` role (A-GLAZ in DXF), and frameless
    sliding doors add a dashed overhead track.
- **Exterior convention:** sashes open outward, so the exterior is the **swing side**. Shutters and bars go there, and the interior sill board is on the other side.
- **3D** (`scene-3d/openingBuilder.ts`):
  - The wall gap stays rectangular. Arched and round shapes fill the corners with **infill** prisms in the wall's own materials, named `opening-infill`, but only in solid or half walls. Wall materials are part of `OpeningNode`'s key, so repainting a wall updates the infill.
  - Pocket doors slide into the wall, and barn doors hang on a face-mounted rail.
  - For sliding kinds, `openAngle` 0–90 means 0–100 % open; the Inspector shows a percentage.
- **2D:** `symbols.ts` draws every kind.
- **Inspector:** `OpeningExtras.tsx` adds a "Details" section with the options.
- **Build tab:** `features/library/BuildExtras.tsx` provides `DOOR_KINDS`, `WINDOW_KINDS`, the icons and `WallPresetCards`.

### Notes (src/features/callouts)

Called **Notes** everywhere in the interface; the code and saved data keep the name *callout* (`project.callouts`,
`layers.callouts`, tool id `callout`) so older projects load unchanged. A floating note pointing at an item, a room,
a drawn area or any spot. Tool **K** (rail "Notes"): a click pins a **spot** note, also on furniture (in the plan it
sits on the item's top, in 3D at the picked point: the user swaps furniture a lot and notes must not follow or vanish
with it); **Shift-click** attaches the note to the item, Alt-click to the room, drag marks a rectangular area
(`calloutTool.ts › calloutTargetAt`). Right-click "Add note" on an item and the item panel's note icon also make a spot
on the item (`spotOnItem`); "Add note to room" pins the room, "Add note here" a spot on empty space (3D uses the floor
point under the pointer). An item's or room's panel header has a note icon (lit when the selection has notes: notes
pinned to it, and for items spot notes standing on its footprint, `notesOn`): one note opens its editor, several give
a menu, none adds one (`ItemNotes.tsx › NoteButton`). The editor pop-up opens at once (Cancel on a new note removes it).

- **Notes show only their body text.** Both `Callout.title` and `Callout.showInfo` (automatic target metrics such as
  `Height …`, item dimensions/finish, room area/ceiling or area size) are retired: nothing edits or draws them, and
  `repairProject` folds an old title into the note as a bold first line (`foldNoteTitle`, every layout option). Short
  labels (menus, the status bar) use the note's first line (`content.ts › noteSummary`).
- Editor (`CalloutDialog`): Points to (a dropdown: general / spot / item / room under it / area), the note with a
  toolbar (bold, italic, lists, link form, Ctrl+B/I/K, Ctrl+Enter saves; it gets the focus), **Images**, colour.
- **Images** (`Callout.images`, ≤ 8 `NoteImage {id, src, w, h}`, bad entries load as none): embedded data URLs so the
  project file stays self-contained and syncs through `projects/`. `images.ts › readNoteImage` decodes, scales the long
  side to 1600 px and re-encodes as WebP (JPEG fallback), stepping down until it fits 3 M characters (a 2400 × 1600 PNG
  of 3.3 MB stored 18 KB). Add with the Add image button, paste into the note field, or drop on the image strip (editor,
  Notes panel composer and inline edit: `NoteImages.tsx › NoteImagesEditor`). **Shown only in the full view**: the
  Notes panel, the Inspector and the editor (`CalloutCard images`), with a click-to-enlarge viewer (arrows, Esc closes
  only the viewer). Floating labels in the plan and 3D, render captures, sheets and DXF never show or carry them. The
  guest HTML export carries them only in its Notes list (`guest.noteImages`, on by default), never on its labels.
- Style fields on `Callout` (all defaulted, so old notes keep the original look): `box` card/solid/outline/text,
  `size` s/m/l, `line` solid/dashed/dotted/none, `lineWeight` thin/regular/bold, `end` dot/ring/arrow/none,
  `endSize` s/m/l, `highlight` (shade the target). `style.ts` holds the shared numbers (`labelColors`,
  `leaderDash`, `endPx`, `arrowHead`); every renderer uses it: plan SVG, HTML card (CSS `box-*` classes and
  `--note-scale`), 3D (drei `Line` dashes in metres, end mark sprites — the arrow sprite turns each frame to point
  at the target), render captures, the guest viewer and DXF (DASHED linetype, CIRCLE/arrow POLYLINE, no box for text).
- Note syntax (`content.ts`): `**bold**`, `*italic*`/`_italic_`, `[text](url)`, bare URLs, "- "/"* " bullets,
  "1. " numbers, blank line = paragraph. `safeHref` keeps only http(s)/mailto/www links. `calloutLines` wraps to
  34 characters at spaces (a word spanning styles stays whole); plan SVG, DXF, captures and the guest viewer share
  it; the HTML card (`CalloutCard`, 3D + preview) uses the parsed blocks.
- Plan (`CalloutsSvg` in `PlanDrawing`, after dimensions): sizes are screen-constant via `px`; label widths are
  measured with the plan font in browsers (estimated in tests/DXF). Drawn in two passes — all highlights/leaders,
  then all labels. Hit-testing checks note labels first; select tool drags a label (changes `offset`), moves
  spot/area notes with a selection, double-click opens the editor. Fit-to-view includes labels.
- 3D: the scene only holds each note's dashed floor highlight (`Callouts3D` in `SceneContent`; the path tracer
  strips the `callouts` group). Labels, leaders and end marks are an HTML/SVG overlay outside the canvas
  (`NotesOverlay`, camera passed by `NotesViewBridge`), laid out on screen every frame by `layoutNotes3D` →
  `placement.ts › placeNoteLabels`: each label starts above its preferred point (`callout3DPoints`, per placement),
  "Clear of the walls" moves it off the building's screen box, then overlapping labels are pushed apart (sideways when
  moving vertically would hit the building) and kept inside the area the floating panels leave free
  (`floatingInsets`). Notes whose subject is off-screen are hidden. Setting: 3D view panel → Note placement
  (`render.notePlacement` close / further / clear). In Icons display an opened card is drawn above the pins
  (z-index) and placed clear of them (`placeNoteLabels` `avoid`: the pins' screen boxes, fixed), so every pin stays
  visible. Render captures and the guest viewer use the same layout.
  Click selects, double-click edits. Hidden while the scene loads and in walk mode.
- **Note display** (3D view panel, `NotesDisplayControl` in AnnotationToggles.tsx): one **Notes** control, **Off** (the
  Notes layer, `layers.callouts.visible`) / **Full** (`render.noteDisplay` 'full': cards) / **Icons** ('icon': a round
  pin with a tail on each spot, `.note-pin`; a click opens that note's card and selects it, a selected note shows its
  card), one undo step. There is no Compact any more: `.catch('full')` loads older files' 'compact' as full.
  Floating cards stop after `NOTE_MAX_LINES` (4) wrapped lines with "…" (`content.ts › clipNoteBlocks`, `CalloutCard
  clip`) unless opened or selected; notes with pictures carry a picture badge (`.callout-img-badge`, also on pins).
  The in-app Guest view starts with it; the exported guest walkthrough has its own setting (`guest.noteDisplay`, Export
  → Guest walkthrough → Note style, **Icons** by default), and guests can change either. Render captures keep full cards.
- Colours (`palette.ts`, import-free so the guest viewer can bundle it): five muted (teal, brass, coral, blue,
  slate) and eight vivid (red, orange, yellow, green, cyan, violet, pink, black); `onMain` is the text colour on a
  filled label. Deleting an item deletes its notes; a deleted room's notes stay as spots.
- Selected note's Inspector: preview, what it points to, Visible, Edit note…; Project panel → Layers has Notes
  (hide/lock); Annotations and the 3D view panel have a Notes toggle.
- **Comments & notes mode** (`editor.notesMode`, `features/callouts/actions.ts › setNotesMode/toggleNotesMode`; K, the
  rail's "Comments & notes" button or the top-bar icon, desktop only): arms the note tool and replaces the library, the
  Inspector, the finish panel and the Layers panel with `NotesPanel` (`.notes-panel`, registered in `layoutInsets`).
  Entering keeps only note selections, leaves Connections and switches Walk to 3D. The panel has a primary "+ Add comment"
  button and a "Show in workspace" toggle (`layers.callouts.visible`) at the top, lists every note with its target chip,
  adds **general** comments (no location) inline, edits, recolours, hides, focuses and deletes;
  hovering a row highlights the note and its item or room (`hoverNoteInPanel`, `editor.hoveredNoteId`). The note tool
  stays armed after each placement. **Picking another tool or mode leaves it**: any tool but note/select/pan, Connections,
  the Layers panel or Walk (a subscription in `editorStore.ts`), plus the rail's Library and Select buttons and V
  (explicit `setNotesMode(false)`); switching between 2D and 3D and Pan keep it. The rail's Notes button, the top-bar
  icon and K toggle it. In 3D the tool pins the exact picked point (`pickedObjectId`/`worldZ`), stored as
  `dx/dy/dz` on the target. In 2D the note tool also drags a label (moves `offset`) or the anchor dot
  (`hitCalloutAnchor` → `setCalloutAnchorPoint`, which keeps the label still and the target kind unchanged), and
  double-click edits.

### Shape editor (edit mode, src/features/shape-edit)

Makes **variants of an item by resizing its components**, never by taking it apart: a wardrobe with a wider niche, a
portal with a lower soffit or a smaller corner radius. Components are the item's named settings (`AssetDefinition.params`:
portal leg width, soffit drop, corner radii, arch rise, niches) and its sections (compartments between dividers, levels
between fixed shelves, found in its parts). Single parts are not picked, moved or hidden any more (2026-11-04: the
part-by-part editor split items too finely to be useful).

- **Who has it:** `canEditShape` (see §12 Asset rules 13): items edits apply to (`editsApply`: structure and
  non-branded built furniture) that have components, settings or sections found at the default size (cached per asset).
  About 250 of the 578 (2026-11-04); a plain bed, plain wardrobe, desk or column has nothing to resize and stays out.
  An item with edits stored earlier opens too, so they can be cleared. Opened from the Inspector's Item section ("Edit
  shape") or the item's right-click menu, **in the 3D view only**, desktop only, not on locked items.
- **Settings or sections:** items with settings are edited through them only (`sectionsOffered`: a portal's legs are its
  leg width, not a section); items without settings through their sections. Stored section edits still show.
- **While on** (`editor.shapeEdit`: `section` picked, `hover`, `param` highlighted): the item is drawn whole
  (`ShapeEdit3D.tsx`) with faint part outlines; everything else is X-ray (`XRayGhost objects`, not pickable). Under the
  pointer a section lights up (a compartment when the item has them, else a level); a click picks it (orange box).
  Every section edge has a green two-way handle (compartments above the top front edge, levels beside the right front
  edge) with a dashed guide down the edge: dragging moves the divider or shelf, the sections on both sides change, and
  a label shows both widths. Settings with a `handle` get an orange one-way handle on the geometry they shape (see
  below); dragging shows "Label: value" beside it. Drags preview live, 5 mm steps (Alt free), one undo step on release.
- **No other tool:** `editorStore` drops any other tool, mode, panel or view request (`withoutOtherModes`, `setTool`);
  the rail, library, layers and finish panels and the view switcher are gone; `ShapeEditPanel` takes the
  Inspector's place. Keys: Esc drops the picked section, then leaves; Ctrl+Z / Ctrl+Y.
- **Panel:** Shape (settings; those with a handle have an orange edge and light up with it), Compartments / Levels
  (widths left to right, heights bottom to top; setting one moves its next edge, the last one its previous edge; the
  neighbour absorbs it; hovering shows the section, focusing picks it), "Earlier part edits" (count + Clear part
  edits) when the item has any. Footer: summary and reset all.
- **Setting handles** (`AssetParam.handle(size, params) → { at, dir, per? }`, item space; `paramHandles` places them):
  value grows by `per` (default 1) per metre dragged along `dir`. Portals (`PORTAL_HANDLES` in portal-frames): leg width
  on the right leg's inner face (inwards), soffit drop under the soffit's middle (down), each corner radius where its
  curve meets the soffit (along the soffit, away from the corner), the basket arch's rise where it springs (down).
  Uneven legs (the arched partition wall) are two settings, jamb (left) and pier (right). The corner portal has its own:
  soffit drop, half-wall pier width and radius, slim leg width and radius, on the inside faces of the L, and the half
  wall's length with its ledge (`halfWallExtend`, metres added to the default reach of about half the opening,
  `halfWallReach`; its handle on the half wall's free end shows the real length).
- **Models:** settings reach a model's form and props (`withModel` passes `params` to `build` and `props`), so the
  corner portal's half wall and ledges follow its pier width.
- **Model:** `PlacedObject.edits` (optional; absent = the plain asset): `params`, `sections.{x,y}` = { n edges found,
  d offsets }, and `parts[index]` = { sig, move, grow, hidden } from the earlier part editor (still applied, with
  connected edits, `detached`; no longer made). `getObjectAsset` → `withEdits(withModel(asset, model), edits)`, a
  derived asset `<id>@shape:<hash>`, so the 3D view, plan, DXF, GLB, guest export, previews and surfaces all use the
  edited shape; walk collisions stay the item's box. Order: build with settings → sections (piecewise linear remap; thin
  parts near an edge move with it, others stretch with their section; prisms remapped point by point) → part edits
  (only while `sig` still matches) → connected edits (`propagate`). Edits are cleaned on every change (defaults and
  no-ops dropped; nothing left = field removed). Duplicates keep them. An item with edits keeps its model variant (the
  picker says so); reset the shape to change it.

### Item layers (Layers panel)

- Top bar → Layers icon (`toggle-layers-panel`, Shift+L, desktop) toggles `editor.layersPanelOpen` and the floating
  `LayersPanel` (`features/editor/LayersPanel.tsx`, `layers.css`). It docks left of the Inspector (left of the finish
  panel when that is open, at the right edge when no Inspector shows) and is registered in `layoutInsets`.
- Header: show/hide all (every layer and Unassigned), New layer (takes the selected items). One row per layer plus
  the implicit **Unassigned** row: chevron (lists the items; click selects, Shift/Ctrl adds), colour dot (click cycles
  `ITEM_LAYER_COLORS`), name (click to rename inline), count, eye, lock, select all (shown items only), move selection
  here, delete (confirms when not empty; items go to Unassigned). Hiding a layer drops its items from the selection.
  A notice offers to show furniture when the Project panel's Furniture layer is off.
- Inspector: a **Layer** select (Unassigned, each layer with (hidden)/(locked), "New layer…") in an item's Item
  section and in the multi-selection's Items section (`ItemLayerField`); the More section says when the item's layer
  hides or locks it. Right-click on an item (2D and 3D share `contextMenu.ts`): "Move to Unassigned / “Layer”"
  (current one checked) and "Move to new layer"; with more than 6 layers a single "Move to layer…" opens the panel.
  UI actions live in `features/editor/itemLayerActions.ts`.

### Services: power & plumbing (src/features/services)

One reference system for electric, water supply and drainage, so items that need them are placed with them in mind.
Not a technical layout: no fittings, valves or pipe sizes. Called **Connections** everywhere in the interface (rail
button, panel, Inspector section, menus); code and saved data keep the name *services* (`servicePoints`, `serviceRuns`,
`editor.servicesMode`), as Notes kept *callout*. Shown only in that mode (rail → Connections, `U`), in 2D and 3D; it never shows in normal views, exports or the guest viewer.

- **Model** (`domain/model/services.ts`, import-free): systems `power` (amber `#f5b400`), `water` (blue `#1e90ff`, hot
  lines and the hot half of mixer points red `#ff5a4a`), `drain` (green `#1fbf75`); unmet needs `#ff3b5c`. Point kinds
  (`SERVICE_POINTS`: name, VN name, allowed hosts, default height, `source`): socket, appliance outlet (own circuit),
  switch, light point, network/TV · cold, hot & cold, tap · floor drain, waste outlet, toilet outlet, and the three **mains**
  (`source`, `MAIN_POINT_KINDS`, their own palette row): **Power in** (main breaker / board), **Water in** (meter / riser feed),
  **Waste out** (soil & waste stack), drawn as bigger hexagons with a second ring. Drainage points and runs are floor only.
- **What items need**: `AssetDefinition.services` (`{ power?: plug|dedicated|wired, water?: cold|hot, drain?: waste|soil|floor }`).
  Library items take it from `src/data/assets/itemServices.json` (compact tokens `power power:dedicated power:wired water
  water:hot drain drain:soil drain:floor`, parsed by `parseServices`, which throws on typos) via `withItemData`; new
  items define `services` themselves. 344 items have needs (2026-10-23): electronics, AC (own circuit), lamps (ceiling
  and wall lights wired), appliances (ovens, hobs, washers, dryers, dishwashers, water heaters: own circuit), sinks and
  basins (hot & cold + waste), toilets (soil), showers (floor drain), lit/motorised furniture and built-ins. Shown in
  the library hover card only (`ServiceNeeds`, slim glyphs), the Inspector and Connections mode; search matches
  "power", "water", "drain".
- **Connections** (`domain/geometry/services.ts › resolveServices`, cached per project in `features/services/needs.ts`):
  each need of each visible item connects to the nearest compatible point (`pointsMeeting`) within reach of its
  outline (`needReach`: plug 1.8 m, own circuit 1.5, wired 0.6, water/drain 1.0), drawn as a dashed line whose short
  dashes flow the way the service does (power and water into the item, waste out to the drain; CSS `svc-flow` in 2D,
  `dashOffset` in 3D; off with reduced motion). An
  appliance outlet serves one item. A run of the system ending at the item also meets it. `serviceLinks.skip`
  (Disconnect: right-click the line or the point, or the Inspector) makes automatic connection pass that point (the next
  one in reach takes over); `pin` (Inspector "Connect to…") holds up to 4 m. Connections follow moves by themselves.
  Deleting a point prunes overrides naming it, and takes the runs ending at it along: the points those runs led to
  are linked again to the nearest point on their network (`deleteServices` → `routeToSources(…, only)`), so nothing
  hangs. The panel flags runs with a loose end (`looseRuns`: no point and no item of the system there) with Select / Remove.
- **Placement** (`placeServicePoint`) is locked to the building: wall kinds snap into the nearest wall face that looks
  into a room (1.2 cm inside it) and are refused away from walls or on a wall's outside face; floor and ceiling points
  must be inside a room (`inRoom`). A socket or water point goes on the floor only when its host is set to the floor
  (Inspector "Where it sits", which re-places the point and refuses where it can't go). Dragged floor and ceiling
  points stop at the room's edge. Wall points show at their wall's face even after the wall moves (`servicePointAt`); dragging slides them along
  walls. Tools: `service` (arms a kind from the panel, stays armed) and `run` (click bends; snaps to points and to the
  outline of items of its system, which end the run; wall runs snap to wall centre lines; double-click / Enter ends,
  Backspace undoes a bend). Both also run in 3D through `ToolBridge3D`.
- **Panel** (`ServicesPanel`, in the library's place): systems with show/hide (`editor.servicesShown`), the point palette,
  run buttons with level and height, "Not connected" list (click selects and focuses, plug adds a point), **Add all
  missing points** (`suggestPoint`: next to the item, sockets at counter height over worktops, drains in the floor, ceiling
  points under ceiling fixtures; added one at a time by `addMissingServicePoints`, so neighbouring items share a point), **Route runs to sources** (`routeToSources`: chained like circuits, each point joins the
  nearest point already on its system's network, starting at its main; ceiling points chain in the
  ceiling) and totals.
- **2D**: the plan draws as a faded dark outline (`planPalette('draft','dark')`, furniture off) under `ServicesSvg`: items
  that need services (outline + need badges, red ring = unmet), runs (solid in walls, dashes in the floor, dots in the
  ceiling), connections, point markers (disc in a wall with a facing tick, rounded square in the floor, ringed disc in the
  ceiling). Picking (`features/services/hit.ts`) sees only points, runs and service items; walls and rooms are not
  selectable there. Selection kinds `service` and `run`; runs get vertex handles, double-click adds a bend, right-click
  a bend removes it. Delete, duplicate, nudge and select all handle them.
- **3D** (`scene-3d/Services3D.tsx`): `XRayGhost` swaps the materials of walls, openings and floors for faint see-through
  ones with edge lines every frame (React re-applies a wall mesh's own material on re-render) and puts them back on
  exit; it waits until the scene's first load is done (swapping during `compileAsync` crashed three's
  `checkMaterialsReady`). Only items that need services are drawn; ceilings off, walls full, dark background. Runs are
  plain lines (`runPath3D`: at floor −4 cm, ceiling +4 cm or wall height, with a drop to the point at each end); points
  and badges are screen-size sprites (orthographic cameras rescale them each frame).
  A selected point gets a small gizmo (`ServicePointGizmo` in edit3d.tsx, like the opening gizmo): wall points an arrow each
  way along the wall plus a height arrow (5 cm steps); floor and ceiling points X and Z arrows; drags go through
  `moveServicePoints`, so the placement rules hold. Markers themselves only select (no hold-and-drag).
- Layout options: services belong to each option's plan (`PLAN_KEYS`); "same walls, no furniture" keeps them.

## 11. 3D (src/features/scene-3d, walkthrough)

- `builders.ts` is the only place that turns the model into three.js objects: wall geometry with 3 material
  groups (left, right, top/ends/reveals), hubs, floor/ceiling slabs (ceilings face down so they never block
  top views), door/window assemblies (frames, leaves with swing, sashes, glass, handles), objects from parts
  (cached geometries flagged `userData.cached`, metre-based UVs), imported GLBs normalised to object size.
- `MaterialRegistry` keeps **one three.js material per material id**, updated in place → editing a shared
  material updates every linked surface without rebuilding meshes. A call without a project (library thumbnails and
  previews) that resolves another definition than the scene's entry holds gets its own `@catalog/<id>` entry
  (§ 16, "Thumbnails rebuilding the scene's materials").
- `SceneContent` memoises per wall (geometry key string), per object (record identity), per opening. Wall display
  modes: full / cutaway (geometry cut at height) / fade (near walls swap to translucent clones) / hidden. In
  cutaway, door/window assemblies use cached **clipped material copies** (`clippingPlanes` at the cut height,
  `gl.localClippingEnabled = true` in `Lighting`) so frames and glass never poke above the cut walls.
  **External walls only** (`render.cutawayExternalOnly`, 3D view panel; `guest.cutawayExternalOnly` for the guest
  view and export) cuts only the walls from `derive.ts › externalWallIds` (walls typed `exterior` when the plan has
  any, otherwise non-partition room walls with outside on one face) and the hubs touching them (`isHubExternal`);
  interior walls stay full height. The GLB marks walls, hubs, wall details and openings with `userData.neestExt`, and
  the guest viewer clips them with two planes (`clip` for external, `clipInt` for interior).
- `Scene3DView`: R3F `Canvas`, perspective/orthographic camera switch, OrbitControls, lighting (`houseLighting.ts ›
  buildStudioEnvironment` + `resolveHouseLighting`: `RoomEnvironment` rendered via `CubeCamera` + `pmrem.fromCubemap`
  with a 1×1 `UnsignedByteType` pixel-probe fallback + hemisphere + time-of-day sun with shadows; lamp lights from
  `LampLights`), top-right **House Light / Dark** switch (`HouseLightToggle`, `editor.houseLighting`, mirrored in
  `GuestPage.tsx` and `.ng-light-switch` in `src/guest-viewer/main.ts` — switches only the 3D house between daytime
  `light` and lamp-lit `dark`, never the app UI theme or canvas background), view panel (saved views, walls, quality &
  light, categories). On desktop the panel can be stashed (header button or `P`) and brought back with the **View**
  button the tool rail shows in 3D; mobile only collapses it (there is no rail there).
  **Views in the canvas controls** (bottom right, desktop 3D view, not in the shape editor; `ViewButtons` in
  `scene-3d/ViewsRail.tsx`, rendered by `EditorShell › CanvasControls in3d`): **Top**, then every saved view in the
  panel's order, then Snapping (the plan's zoom, fit and grid buttons are left out in 3D). A click goes through
  `requestCamera` (a saved view brings its wall display and FOV); the view clicked last stays marked until a press or
  scroll on the 3D canvas. Many views scroll sideways (the mouse wheel too), at most 460 px.
  **Kept alive:** once opened, `EditorShell` keeps the 3D view mounted on desktop when you switch to 2D/Outline
  (`.pane-hidden`: full size, invisible, no pointer events; `active={false}`). Hidden, it stops drawing (`frameloop
  never`, but a first load still finishes), freezes the project it was built from so 2D edits do not rebuild it,
  drops `liveScene` (captures need the visible scene) and renders no overlays (the 2D fit measures `.view-panel`).
  Coming back keeps the WebGL context, so no scene rebuild, shader compile or texture re-upload; the camera stays
  where it was. Phones unmount it as before to free GPU memory.
- **Lamp lights** (`LampLights.tsx`, `data/assets/lights.ts`): `resolveObjectLights` turns an asset's `light`
  (point/spot, x/y/z offset, `heads`) into world-space lights that scale, mirror and turn with the object. The
  scene mounts a pool per quality, no bigger than the number of fixtures (`LAMP_BUDGET`: Balanced 4 point + 3
  spot, High 8 + 6 with 2 spot shadows, Ultra 16 + 12 with 4 spot + 2 point shadows and no range cut-off)
  and hands it to the fixtures nearest the camera's focus each frame. Never mount or unmount lights per lamp:
  a change in light count recompiles every shader. Idle pool lights sit at intensity 0. Spot shadow maps use
  `autoUpdate = false` and redraw only when the scene or the assignment changes.
- **Camera framing**:
  - `cameraViews.namedView` builds home/perspective (with `fitSphere`: plan bounding sphere + view direction),
    top/iso (with `fitOrtho`) and front views.
  - `CameraDirector` applies view requests from `useFrame` once the active camera and rebuilt controls match. It
    computes the fit distance from the **free area's** effective half-FOV. For a short settle window after a
    fitted view (1.2 s on open), it re-fits when the panel insets change, until the user grabs the camera.
  - `FreeAreaOffset` sets `camera.setViewOffset` so the projection centre sits in the middle of the area not
    covered by panels (like map padding). It eases when panels open or close. The orbit pivot therefore stays on
    the model while the model is framed beside the panels. Captures clear the offset on their camera clone.
  - The editor always opens on the fitted home view. `guest.startCameraId` is used only by Guest View and the
    guest export.
- **3D editing** (`edit3d.tsx`): `ToolBridge3D` runs the 2D tools in 3D by projecting the pointer onto the floor
  (or wall surfaces for openings/splits) — same snapping, typed input, commands, undo. Previews are 3D
  (translucent wall prisms, the real furniture model as a ghost, opening boxes, split planes, Html labels).
  Selecting: left-drag orbits, middle- or right-drag pans, the wheel zooms. While a drafting tool is active, left
  button belongs to the tool; orbit is right-drag, pan middle-drag.
  `TransformGizmo`: X/Z arrows (slide), Y arrow (elevation, 5 cm steps), centre disc (free floor move), ring
  (rotate, 15° steps; Alt = free). Grid-snapped, live readouts, one undo step per drag. Furniture body drag also
  works (with wall hugging). Library drag-and-drop works onto the 3D canvas.
- **Path tracing** (`pathTrace.ts › renderPathTraced`): clones the `neest-plan` group without helpers/sprites,
  adds a ground disc, a gradient sky (`GradientEquirectTexture`), the sun and up to 24 lamp lights (point and spot, nearest the camera), and
  renders with `WebGLPathTracer` (three-gpu-pathtracer 0.0.23, tiles 2×2) from a clone of the live camera.
  Progressive samples with progress/ETA, a live preview canvas, Stop & keep, and Cancel (`AbortSignal`).
  Frames are yielded with `MessageChannel`, not rAF, so rendering continues in background tabs. BVH is built
  synchronously (`setScene`); `setSceneAsync` needs a BVH worker. All GPU resources are disposed defensively.
- Walkthrough: pointer-lock mouse look + WASD/Shift, touch joystick + drag-look, eye height 1.6 m, collisions.
  The physical mouse wheel sets the speed (`domain/walkthrough/speed.ts`: √2 per notch, up = faster, ¼×–4× walking,
  ¼×–8× flying, kept separately for walk and fly while the page is open); the walk HUD shows it (`walk-speed`). Trackpad
  gestures are unchanged.
- Guest view (`#/guest/:id`, `GuestPage.tsx`) is view-only and keeps first-person walkthrough (Walk through / Exit,
  Fly, Ghost, click a spot on the 2D plan to walk there); the exported guest HTML embeds a GLB + the standalone
  **orbit-only** runtime (`src/guest-viewer/main.ts`, no walkthrough, Fly, Ghost or click-plan-to-walk). **Only the HTML
  export** has: an **Option** switcher under the title (labelled Option; a drop-down: a native `select` styled as a
  pill, so phones get their own picker and long names stay on one row; switching swaps the model group, lamps, labels,
  notes, overview, layer list and plan drawing, keeps the orbit camera), a **Notes** list (bar panel button; every note
  of the shown option in full — target kind, facts, paragraphs and lists, links, pictures with a picture viewer: arrows,
  Esc closes only it, click outside closes; **Show** glides the orbit view in from above the walls, about 5.5–9 m out,
  and flashes its label; general notes have no Show) and **ceiling items hidden by default** (pendants, ceiling lights,
  fans, hanging plants, projectors: `isCeilingItem` = ceiling-mounted and not structure, so beams, soffits, arches and
  portals stay; View panel → "Ceiling lights & fans"; their lamps keep shining). Both follow `project.guest` (see §14
  "Guest walkthrough") and offer a 2D plan (pan/zoom), an Overview panel (`domain/geometry/overview.ts › planOverview`,
  shared with the Inspector) and a View panel (walls full/cutaway, ceilings, notes, room names, item layers, quality,
  shadows), full screen (the mouse as in the app: left-drag orbits, middle- or right-drag pans, the wheel zooms), the app's loading screen (`FirstFrames.tsx` + `SceneLoading`), and a phone layout. In the HTML
  export, saved ("custom") camera views and Tour are omitted: bottom-bar controls start on the left with a **View**
  drop-down (native `select` pill in `.ng-bar` where Walk through used to sit: Overview, Top, and 2D plan when enabled)
  paired with a **Reset** button (`Reset view` with reset icon, re-centering/zooming the currently selected Overview, Top,
  or 2D plan view back to its default), followed by on/off switches (`aria-pressed`: Full screen) and **panel buttons**
  (icon + label, `aria-expanded`, lit while open: Info, Notes, View; never drawn as switches); `#/guest/:id` keeps saved views at top right plus the Walk through /
  Exit action button, Tour, and Fly / Ghost switches when walking. The HTML export's Notes list and
  View panel offer "Notes in the 3D view": **Off / Icons / Full** (Off at start when `guest.notes === 'hidden'`; Show in
  the list turns notes on and opens the note). Labels show 4 lines with "…" (`.ng-cut` / `.ng-more`); a click on a
  label, or opening a pin, glides its spot to the middle of the view (`centerOn`) and shows the note in full
  (`.ng-open`). Notes whose pictures are in the file carry `.ng-img-badge` (`GuestCallout.images`). The page's
  loading screen is the nest mark with the Ripple animation (`LOADING_ART`, as `SceneLoading`) and its favicon is the
  nest mark as a data URL (the file still loads nothing; the test allows only that `<link>`). Once loaded, the nest
  mark (`.ng-mark`, accent teal; dark green in the 2D plan) sits in front of the project title (`.ng-title-text`
  carries the ellipsis).
  **Phones** (`max-width:640px` portrait, `max-height:500px` landscape): a one-row bottom bar (View drop-down + icon-only
  toggles and panel buttons), a slim top (title and Layout options on one row in portrait; one top row in landscape),
  one panel at a time; a tap on the scene hides or shows every control (`ng-immersive`); the help hint fades after 4.5 s.

## 12. Library & materials

- **Assets** (`data/assets`): 270 procedural assets, one module per room. Each has:
  - a stable id
  - **category** (room: living, bedroom, kids, dining, kitchen, bathroom, laundry, office, hobbies, outdoor, storage, lighting, decor, plants, electronics, people, construction, generic)
  - **type** (what it is: seating, beds, surfaces, storage, appliances, plumbing, lighting, decor, plants, electronics, activities, kids, people, structure, misc)
  - optional `variants` (hand-made colour variants that replace the automatic themes), `model` (a shipped GLB, see
    "People and shipped models") and `variantOf` (a with/without-props version of another item, listed right after it)
  - **group** (shelf name; must be one of `ASSET_GROUPS[type]` in catalog.ts)
  - Placement rules (audited 2026-10-21 over all items): an item sits with its own kind even when it is built in
    (built-in wardrobe wall → Wardrobes, media wall → Media units, desk nook → Desks, banquettes → Stools & benches,
    entry bench → Hallway storage); Structure keeps only building parts. Shelves: AC indoor/outdoor units, window AC,
    brackets and stands → electronics › **Air conditioning** (fans, purifiers, heaters stay on Climate); beams,
    joists, soffits and decorative ceilings → structure › **Beams & ceilings**; bathroom and laundry cabinets and
    shelves (medicine/mirror cabinets, over-toilet units, ironing-board cabinets, broom cupboard) → storage ›
    **Bathroom & laundry storage**; bicycle and motor scooter → activities › **Bikes & scooters**; aquariums and
    fish bowls → pets › Pet birds & animals; altars and shrines → Sideboards & cabinets; tableware props (phin
    coffee, thermos tea set) → Candles & tabletop, not Small appliances; the parasol → Outdoor tables. Room
    (category) follows where the item lives: washing machines, robot vacuums and the laundry sink → laundry.
  - tags, default/min/max size, resizable flags, mount (floor/wall/ceiling) and default elevation
  - material slots with catalogue defaults
  - `build(size) → Part[]`, plus optional `planDetail`, `light` and `wallSnap`

  2D footprints are **derived** from the convex hulls of the parts with `plan !== false`, drawn by height.
  Each part draws its own convex hull, so a whole bookcase or bed must show at least one part that spans its footprint
  (top board, deck, base): marking only one side panel or rail `plan: true` draws a sliver (fixed library-wide on
  2026-10-21). Thin rods (`rodPath`, wire, arms) are hidden from plan by default. `AssetPlan.extent` is the hull of
  every part, hidden ones included; overhead items (ceiling, or elevation ≥ 1.2 m) draw it as their dashed outline,
  so chandelier arms, fan blades and trailing plants show their real spread.

  Add assets with the helpers in `parts.ts`:
  - primitives: `box`, `span`, `cyl`, `rod`, `lathe`, `prism`, `legs4`, `fronts`, `defineAsset`, …
  - detail helpers: `cushion`, `pillow`, `tufts`, `turnedLeg`, `slats`, `shakerFront`, `barPull`, `knob`, `frame4`, `bookRow`, `leaf`, `foliage`, `blobCluster`, `pot`, `rodPath`, `arcPoints`, `drapeFolds`, `rng`

  `assetChecks.ts › describeAssetChecks(list)` holds the per-asset validation. It checks bounds at default/min/max and every size corner, parts ≤ `MAX_PARTS` (160), slots, materials, light rules and type/group. `catalog.test.ts` runs it over the whole catalogue and adds catalogue-level checks plus parametric tests (bed pillows, sofa arms, table legs, wall-cabinet height).
- **Rendering detail cheaply**: `builders.ts › assetSlotGeometries(asset, size)` bakes every part into object space and merges them into **one geometry per material slot**. The result is cached per asset+size and shared by all instances (`userData.cached`: never dispose). A 120-part sofa therefore costs 2–4 draw calls. Thumbnails use the same path.
- **Library UI** (`features/library/LibraryPanel.tsx`, `data/assets/furnitureCategories.ts`):
  - Two-column Furniture panel (`libraryWidth` default 416 px, resizable 330–640 px): a scrollable left category rail
    (`.lib-cat-rail`) beside the shelf/card grid (`.furniture-results`).
  - Left category rail has quick views (`All items`, `Recent`, `Groups`, plus user `Collections` when present), then two
    main groups: **By room** on top (`ROOM_CATEGORIES`: Living room, Bedroom, Kitchen, Dining, Bathroom, Study & office,
    Kids & nursery, Laundry, Outdoor) and **By item** below (`ITEM_CATEGORIES`: Sofas & chairs, Beds, Tables & desks,
    Cabinets, Appliances, Bath & sinks, Lighting, Electronics, Rugs & drapes, Decor & art, Plants, Structure,
    Hobbies & kids, Pets, People, Shapes & imports).
  - Multi-category classification (`furnitureCategoriesOf`): an asset automatically belongs to every room and item
    category it fits (e.g. a sofa bed sits in Living room, Bedroom, Sofas & chairs and Beds; a kitchen sink counter sits
    in Kitchen, Tables & desks, Cabinets and Bath & sinks; indoor AC sits in Living room, Bedroom, Study & office,
    Appliances and Electronics). Live counts update as you search or filter by Favourites.
  - Listings are split into shelves: per type in "All", otherwise per group ordered by `categoryShelfRank` (each room's
    signature furniture types sort first). Search matches name, tags, room, type, group, pack name and English/Vietnamese
    category terms.

### Asset rules (for anyone adding content: people and agents)

`src/data/assets/assetRules.test.ts` enforces these rules. `plantInfo.test.ts`, `catalog.test.ts` (`describeAssetChecks`) and
`src/packs/packs.test.ts` cover the rest. Break one and `npm test` fails with a message that names the item.

1. **Where:** new content goes in a pack (`packs/<id>.pack.ts`, one file per collection). Edit the built-in modules
   only to fix or improve existing items. **Never rename or remove an item id**: saved projects and samples refer to it.
2. **Identity:** ids are lowercase kebab-case. Choose `category` (room), `type` (what it is) and `group` (a shelf
   from `ASSET_GROUPS[type]`). Make the name specific ("Oak slatted bench", not "Bench 2"). Names must be unique within
   a room.
3. **Text:** every new item needs a `description` (one or two sentences, 20+ characters, saying what it looks like and
   what it is made of) and 3+ distinct `tags` (synonyms, styles, and Vietnamese names when they are common).
   Every item has one: older items take theirs from `src/data/assets/itemDescriptions.json` (applied by
   `withItemData` in `catalog.ts` and the pack runtime, only where the item defines none). New items define it
   in their own definition.
4. **Size:** `defaultSize` is a typical real product in metres, with realistic `minSize`/`maxSize`. Parts stay
   inside the size box at every size, with 160 parts at most. Mark small details `plan: false`.
5. **Slots:** 1–4 slots, labelled by what they are ("Frame", "Seat cushions", "Leaves", "Pot"). Each default is a
   catalogue material of the right kind. Colour variants come from the label and the default material's family
   (`variants.ts`), so a slot called "Fabric" with a wood default gets wrong variants. Check the swatches in the hover card.
6. **Plants (all vegetation, cut or dried flowers, moss, terrariums, planted planters):**
   - Use `category: 'plants'`, `type: 'plants'` and a Plants shelf.
   - Set `plant: PLANT_SPECIES['<id>']`. If the species is missing, add a full guide to `plantSpecies.ts` first;
     `checkPlantInfo` validates it.
   - Cut, dried and preserved items need `form` and `vaseLife`.
   - Name the actual species or cultivar ("Peace lily 'Sensation'"), not "Potted plant".
   - Plant info is never allowed outside Plants, and plant-named items must be in Plants.
7. **Branded items:**
   - Only real models sold in Vietnam.
   - Set `brand: { name, model, line?, url, specs }` with the exact model number.
   - The item name includes the maker.
   - Put them in a `branded-*.pack.ts` file. Every item in such a file must carry `brand`.
   - Any item whose name mentions a known brand must carry `brand`.
   - Branded items get no automatic colour variants and users cannot save their own. When the maker sells several
     finishes (white/black fan, grey/silver vacuum), list them as hand-made `variants`; only those are offered.
8. **Materials:**
   - Procedural patterns tile seamlessly and stay near-white unless `colored`.
   - Part UVs are in metres. Cylinder caps are planar (x, z) since 2026-10-19 (`capUVs` in builders.ts); before, the
     side scaling squashed CylinderGeometry's unit-disc cap UVs into streaks on thin discs (pot soil, round tops).
   - Photo sets go in `photoSets.json` + `PHOTOS`, then `npm run textures`. Stay under 60 MB, and every set must be used.
   - New photo sets must be real scans: Poly Haven, or ambientCG assets whose `creationMethod` is PBRPhotogrammetry,
     PBRApproximated or PBRMultiAngle, never PBRProcedural (Substance-generated). Pick square sources: the script
     squashes every map to a square tile.
9. **Thumbnails:**
   - After adding or changing items or materials, run `npm run thumbs` and keep the files it writes:
     `public/thumbs/` for items, `public/swatches/` for textured materials. Then the library never renders while
     browsing.
   - The tests fail when an item or textured material has no shipped file.
   - Stale files are harmless: the fingerprint no longer matches, so the app renders that one at runtime. Re-run anyway.
10. **People:** figures go in `packs/people.pack.ts` (category/type `people`) with a pose from `HUMAN_POSES` (or a new
    one there) and outfit `variants`. After adding or changing a figure, run `npm run people` (bakes the realistic GLB)
    and then `npm run thumbs`. `people.test.ts` fails when a figure has no model or a stale hash.
11. **Versions of an item** (with or without props) are separate items with `variantOf`. See `packs/model-variants.pack.ts`.
   - The test checks presence only. Fingerprints computed in Node differ from the browser's, because the SSR
     transform rewrites pattern code.
12. **Price:** `price: { vnd, estimate, source? }` is what one item costs in Vietnam, in whole đồng, shown in the info
   card under the colour swatches ("≈ 12.500.000 ₫" for estimates, "12.990.000 ₫" + Source link for listed prices;
   `formatVnd` in `data/assets/price.ts`).
   - Older items take theirs from `src/data/assets/itemPrices.json` (applied by `withItemData`, only where the item
     defines none). New items define `price` themselves.
   - Branded items: the typical **listed** price of that exact model on a VN retailer or maker page (Điện Máy Xanh,
     Nguyễn Kim, CellphoneS, FPT Shop, the maker's VN site; the struck-through price, not a flash sale), with
     `estimate: false` and the page as `source`. Models with no VN listed price (the early EU/UK-only fridges,
     washers and dishwashers, quote-only VRF units, discontinued models) carry an estimate from VN sibling models
     and are listed in `BRANDED_ESTIMATES` in assetRules.test.ts. Keep that list short.
   - Generic items: a mid-market VN estimate (Nhà Xinh / Baya / JYSK / Điện Máy Xanh level; built-ins as
     made-to-order joinery at the default size), rounded to two significant digits, `estimate: true`. A set is
     priced as the set; a with/without-props version costs the same as its base item.
   - No price for filler and styling props (meals, table settings, book and magazine stacks, clutter, toiletries,
     shoes), people, live animals, placeholder shapes and building parts (columns, beams, ceilings, soffits,
     portals, walls, half walls, stairs, balustrades, platforms, pipe boxing). 87 items have none (2026-10-22).
   - Caveats: split-AC outdoor-unit rows and the soundbar's subwoofer carry the whole set's price, so placing both
     halves counts it twice. Large estimates (hot tub, ofuro, fine-wood antiques) are rough.
13. **Editable items (shape editor):** structure and built furniture (`editsApply` in
   `data/assets/itemEdits.ts`: structure but radiators, storage but baskets, tables but outdoor ones, beds, sofas,
   dining/living chairs, stools and benches, kids' furniture; never branded items or shipped meshes) open in the
   shape editor when they have **components to resize** (`canEditShape`): named settings, or dividers and fixed shelves
   that make sections. The editor makes variants (a wider opening, a lower soffit, a smaller radius); it never edits
   single parts. Build them so that works:
   - **Give a family its components as settings.** When a family is built from a spec (`portal(c)` in portal-frames),
     add `params` (`AssetParam`: length / count / toggle / choice, with `min` and `max`) for what makes a variant
     (opening width or height, leg or pier width, corner radius, drop, depth of a ledge) and read them from
     `build(size, params)` (and in model `build` / `props`, which get them too). A missing value is the spec's own, so
     unedited items build exactly as before. Two different legs are two settings, not one.
   - **Give geometric settings a handle.** A length setting that shapes something visible (a radius, a leg, a drop)
     gets `handle: (size, params) => ({ at, dir, per? })`: where it sits on that geometry (front face, item space) and
     which way dragging adds to it. `itemEdits.test.ts` checks every handle lies on the item and moves the way its
     value grows.
   - **Real dividers and shelves.** Sections are found from the parts: upright panels at most 5 cm thick that stand
     55 %+ of the height and 30 %+ of the depth, in the same slot as the item's own end panels, divide it across;
     flat panels at most 5 cm thick across 35 %+ of the width and 30 %+ of the depth, in the slot of its top or
     bottom, divide it up. The side edges of tall parts in the plan outline (`plan` not false) count too (a niche, a
     carcass block, a sofa arm). Model compartments with such panels and blocks, and give props (clothes, books,
     towels) their own slot and `plan: false` so they never count.
   - **Outlines along the axes.** Arches and curved panels as `prism` parts unturned or turned a quarter about x
     (`panelXY`-style) are remapped point by point, so their curves follow a moved section edge.
   - **Stable part order.** Keep the same parts in the same order at every size and at the settings' defaults; part
     edits stored by the earlier editor point at part indices.
   - `itemEdits.test.ts` checks every item with params: defaults rebuild the item unchanged, every setting at its
     limits builds inside the item's box.
   - Items that make no sense to edit stay out by type or shelf (`EDITABLE` in itemEdits.ts); a new kind of item
     that should be editable needs its type or shelf added there.


### People and shipped models

- **People pack** (`packs/people.pack.ts`, category/type `people`, 39 figures): Asian sizing first. Vietnamese
  adults are 1.56 m / 1.68 m and other East Asian adults 1.58–1.74 m; the pack also has taller and shorter adults,
  seniors, teenagers, and children of 2, 5, 7 and 10. Six skin tones. The poses cover standing, walking, phone,
  arms crossed, hands on hips, waving, chair, desk, eating with a rice bowl, sofa, cross-legged, seiza, hugging
  knees, squat, lying on the back, side and front, cooking, chopping, washing up, reaching up, mirror and
  stretching. Hand-made outfit `variants` change the top and bottoms. Sitting figures state the seat height
  they fit.
- **Pose system** (`data/assets/humanParts.ts`, in the kit):
  - `HumanPose` is joint angles: body pitch/roll/yaw, torso lean/tilt/twist, head, and per limb
    flex/abd/turn/bend/ankle, with shin/foot overrides for folded legs.
  - `humanPoseTargets(pose)` turns a pose into frames and unit segment directions.
  - `humanFigure(body, pose)` builds the procedural figure from anthropometric proportions (Drillis & Contini).
  - `HUMAN_POSES` holds the ready poses.
- **Realistic figures** (`npm run people` = `tools/bake-people.mjs` + `src/devtools/peopleBake.ts` in headless
  Chromium):
  - Sources: the CC0 Quaternius Ultimate Modular Men/Women GLBs (shared 62-bone rig; meshopt copies from
    github.com/nikitapage10/models), downloaded once into the OS temp folder.
  - The bake measures stature in a straightened standing pose, scales to the figure's stature (children: head
    bone scaled up, legs down), and aims each bone along `humanPoseTargets`.
  - Aiming uses rest-pose local segment directions. The feet are IK-style bones parented to the root, so they
    are placed at the end of the shins. Forearms are twisted so palms face down or inward.
  - Materials map to slots: skin, hair (also brows and eyes), top (main body material), accent (other body
    materials), bottoms, shoes.
  - Output: positions + indices only, standing on y = 0 and centred, written to
    `public/models/people/<id>.glb` (7 MB in all) and `src/data/assets/peopleModels.json` (file, sha1 hash,
    size, seat height, slots; exported by the kit as `PEOPLE_MODELS`).
  - `people.test.ts` checks that every figure has a model and that the hashes match the files.
- **Shipped models at runtime** (`features/scene-3d/assetModels.ts`):
  - `assetSlotGeometries` uses an asset's `model` once it has loaded. The model gets smooth normals and
    box-projected UVs in metres, and is fitted uniformly into the box. Until then, and whenever the file is
    missing (tests, offline before first use), the procedural `build` is shown.
  - `build` also always gives the 2D footprint.
  - `ObjectNode` re-renders on `useAssetModelsVersion`. The hover preview, thumbnails and exports call
    `loadAssetModel` / `preloadAssetModels` first.
  - The thumbnail fingerprint includes the model hash.
  - The asset checks allow 6 slots for people (shoes and outfit details).
- **Model variants** (`packs/model-variants.pack.ts`):
  - Empty versions of dressed furniture drop prop slots: a bookcase without books, cabinets without china.
  - Styled versions add props on bare furniture: tables set for dinner, a sideboard with a lamp and vases, a
    worktop with jars. They build the base lower than their box and keep props inside with `containParts`.
  - Both use `builtInAsset(id)` from the kit and set `variantOf`. `LibraryPanel.besideBase` lists them right
    after the original.
- **Sofas** (`packs/sofas.pack.ts`, 17): one parametric builder (arms, backs, bases, chaise, recliner, floor sofa)
  plus a curved sofa, each with hand-made finish variants.
- **Couches & sectionals** (`packs/couches.pack.ts`, 18): a module layout (`straight`, `modules`, `lCorner`, `chaise`,
  `uChaise`) feeds one builder; each module side is an arm, a back, a seam (joined) or open. Piping is `weltRect` rods on
  the rounded cushion edges (k = 0.293 × bevel); leaning back cushions use `leanCushion` (Ry · Rx turned into XYZ Euler
  angles) so a cushion can face any side of a corner. Right-hand sectionals mirror the parts (`mirrorX`).
- **L-shaped desks** (`packs/l-desks.pack.ts`, 14): main run along the back, return down the left (corner at the back
  left); `lPair` adds the mirrored return-right version as `variantOf`. Includes a pastel soft-curve two-person desk
  (`soft-curve-avocado-l-desk-left` / `-right`, default Sage green) with scalloped finger-pull drawers and full floor legs.
- **Studio & apartment beds** (`packs/studio-beds.pack.ts`, 22): wall beds on their own beds shelf **Wall beds**
  (vertical Murphy queen open + folded, side-tilt single open + folded, with a sofa, with a fold-over desk, between
  wardrobes under a bridge cabinet), loft beds (adult steel loft with models "Desk / Sofa / Open underneath"; stair loft
  with drawer steps and a wardrobe), raised platform with drawers and a step (bục ngủ), tatami with shoji headboard,
  steel spindle, oak-legged (no headboard), cane, arched bouclé, wrap-around nightstands, steel canopy with sheers,
  pallet, and guest beds (pull-out sofa bed opened — `variantOf` the couches pack's closed sleeper —, foam chair bed,
  rollaway, box daybed). Mattresses use Vietnamese sizes (1.0–1.8 × 2.0 m).
  - Pack-local `dressBed(Dress)`: bedding in bed space (`a` across, `l` along from the head); `axis: 'x'` for beds
    whose long side is on the wall (head at −x: loft and side-tilt beds). Pillows shrink to stay under `yMax`
    (`fitPillow` / `pillowY`, accounting for the lean); `flat` pillows for beds without a headboard, `euro` shams when
    there is headroom, `stacked` folded blanket for guest beds, `overFoot` keeps the duvet inside a foot rail.
  - Wall-bed kit: `wallCabinet` (no sides between wardrobes: back and crown stay between them, or the crown is
    coplanar with the doors), `wallBedFace` (the folded face is recessed 12 mm so bar pulls stay inside the item box),
    `wallBedBox` (the lowered box with fold-down leg boards), `openWallBed`. Folded and open versions are separate items
    (the depth changes) linked with `variantOf`.
  - The mattress sits 3 cm inside a bed box's rails: at 2.6 cm the duvet drop shared the rails' inner face plane and
    failed the coplanar rule.
- **Compact living** (`packs/compact-living.pack.ts`, 32 = 24 designs + 8 open/closed versions): space-saving pieces
  across living, dining, kitchen, storage and laundry, on the existing shelves. Living: lift-top coffee table (lowered /
  raised), round nesting coffee tables, C-shaped sofa table, storage ottoman cube (closed / lid open), slatted storage
  bench, loveseat with storage arms, armless two-seater, cube ottoman with four hidden stools, sofa-back console and
  tension-pole shelf (models Styled / Bare), folding floor table (bàn xếp), swivel TV stand, floating media unit with a
  fold-down desk (closed / open). Dining & kitchen: wall drop-leaf table (open / folded), tuck-away table with four
  stools, extending console table (closed / extended), wall breakfast ledge with stools, island cart with a drop leaf
  (down / up), slim gap cart (models Filled / Empty), stackable stools, folding chairs on a wall rail. Storage &
  laundry: wall entry organiser, ironing-board cabinet (closed / open), drop-down drying rack (open / folded).
  Wall-hung pieces use `mount: 'wall'` with a default elevation (a drop-leaf table top ends at 0.75 m). Items that
  already existed were skipped (tilt-out shoe cabinet, clothes rails, corner shelves).
- **Kitchen counters** (`packs/kitchen-counters.pack.ts`, 28): a counter is a row of bays (door, doors, drawers,
  open, pull-out, oven, dishwasher, hob, sinks). The worktop is cut into strips around the sink openings, and bowls
  hang in them (inset rim, undermount or apron).
  - Items: base units, runs from 1.8 to 3 m, a Vietnamese tiled masonry counter (bếp xây), islands, a peninsula,
    and eight sink units including a stainless sink with drainer.
  - Sink units include the tap in their height.
- **Structures** (`packs/structures.pack.ts`, 54, type `structure`): placeable building parts on the structure
  shelves (built-in furniture is listed with its own kind, see Placement rules). The front faces +z, wall items stand on -z, and staircases climb from +z towards -z.
  - Local helpers: `panelXY`/`panelZY` (prisms in the front or side plane), `bar` (a box between two points),
    `arcBand` (arch mouldings) and `band` (a sloped strip clipped to the floor and the top).
  - A `Flight` kit (`steps`, `stairString`, `balusters`, `handrail`, `newel`, `treadLines`) builds straight, L and U
    stairs. Rails and strings stop at the item height, as if they continue into the upper floor.
  - Stairs draw riser lines and an arrow in plan (`planDetail`).
- **Modern Vietnamese apartment** (`packs/modern-vietnamese.pack.ts`, 11): what photos of today's Vietnamese flats
  show and the library lacked (picked from Archdaily projects in Hanoi/Saigon and Vietnamese news features on
  renovated apartments, 2026-10-19). Ancestral altar cabinet (tủ thờ) with a gilded lotus backdrop, raised offering
  step, incense bowl, candlesticks, blue-and-white vases and jars; wall-hung altar shelf (bàn thờ treo, 81 × 48 cm
  at 1.4 m, LED strip under the canopy); Thần Tài shrine (red lacquer, gilt figures of Thần Tài with the winged hat
  and Ông Địa with belly and fan, red altar lamps that glow); zebra blind (rèm cầu vồng: two layers of opaque and
  sheer bands); iron window grille with a ring band (hoa sắt); balcony safety cables (lưới an toàn, 5 cm apart,
  ≤ 140 cables); CNC lattice partition; alternating glass block daylighting partition (vách gạch kính lấy sáng:
  3 × 12 grid of 19 cm hollow glass blocks on a stepped skirting plinth with recessed white mortar joints,
  alternating wavy water-ripple and checkered cross-reeded courses); layered lotus-leaf pendant; backlit wall disc;
  tear-off block calendar (lịch bloc, the date is `segmentText`).
  - Patterns: `lotus-gilt` (gilded lotus relief on lacquer, coloured), `thanh-hoa` (blue-and-white porcelain),
    `hoa-van` (a **cutout** interlocking-coin lattice, hoa văn đồng tiền: the CNC screen is one 12 mm box with that
    material, so the holes cost no parts), `glass-block-wave` (wavy water-cloud glass block with outer chamfer,
    internal reflection band and recessed step) and `glass-block-grid` (10 × 10 cross-reeded checkered glass block).
  - Pitfall met: two seven-segment digits are 1.38 × their height wide; size them by the page width too or a tall,
    narrow calendar breaks the box check.

### Model variants (filled / empty …) and collections

- **Portal frames** (`packs/portal-frames.pack.ts`, 16, structure shelf **Portals & arches**): rounded drywall
  portals that frame a zone (a soffit curving down into one or two legs). One builder, `buildPortal(size, spec)`:
  the opening is an outline (`frameLayer`: soffit + corner arcs as one `panelXY` prism, straight leg sections as
  boxes so legs show on the plan), rebuilt from the real size so corners stay circular and only clamp when the opening
  is small. Spec options: legs `both`/`right` (L-shaped, butts into a wall; mirror for the left), corner shape
  (round radii per side, `semicircle`, flattened `ellipse`), `step` (stepped double layer), `cove` (shadow-gap
  reveal at the ceiling line on both faces with the LED on the reveal's back face, so it shows), `lining` (an oak
  band hugging the opening through the depth: plaster grown by the band, band 1 mm inside the faces), `niche` (lit
  shelf niches in the legs), `downlights`, `desk` (cantilevered desk with a half-round end pier) and `halfWall`
  (leg landing on a capped half wall with a rounded end). Items: rounded, soft-square, round-top, basket-arch,
  L-shaped, asymmetric, stepped, oak-lined (two), LED-cove, deep kitchen portal with downlights, lit-niche legs, desk
  nook, half-wall portal, and two ceiling-hung rounded headers. Plan: only the soffit edges across the opening.
- **Curved built-ins** (`packs/curved-builtins.pack.ts`, 14): arched feature wall panel, banquettes with a stone
  ledge and with scalloped arch-top cushions, tiled pillar with wrap-around shelves, tongue-and-groove ceiling with an
  LED cove frame, slim double-arch screen, arched-panel headboard wall, painted half-moon with floating shelves, bead-
  column shelf tower over an arched cubby, curved-bay display wall over arch-groove doors, cubby bookcase with an
  arched niche, two-step LED platform (tatami variant), wavy ceiling soffit with an LED edge, arched oak-framed glass
  partition on a half wall.
- **Soft-curve kitchen & storage** (`packs/soft-curve-kitchen.pack.ts`, 9): rounded-end V-groove breakfast
  peninsula, open-end peninsula, rounded-corner tall cabinet with a walnut niche, drum ceiling hood, ceramic wall plate
  cluster (pack glazes on shared photo sets), bouclé bar stool, three-tier pendant, arch-groove sideboard, wardrobe
  with arched door panels.
- **Soft-curve furniture & lighting** (`packs/soft-curve-furniture.pack.ts`, 11): racetrack table on a stacked-
  sphere pedestal, oval-back chair (ellipse prisms, no sphere pole facing the viewer), floating leaf pendant, dome
  sconce, arched-leg tea table, palm-leaf ceiling fan, fluted oval coffee table, floating vanity shelf, shouldered
  mirror, stacked donut pouf, walnut bed with a rolled velvet headboard (pillows are bevelled `cushion`s: the kit's
  `pillow` is a scaled sphere and reads as a ball on a big bed).
  - These three packs were written by helper agents from the same brief (resizable builds, photo-scanned default
    materials, coplanar-safe detail) and reviewed in 3D; items the library already had (wavy island, arched wine wall,
    backlit niche, pill tables, cane chairs, cylinder hood, zabuton, raised platforms) were skipped.
- **Model variants** (`AssetDefinition.models`, `src/data/assets/models.ts`): the same item with different contents —
  a bookcase Filled or Empty, a table bare or set for dinner. Unlike colour variants they change parts, not materials;
  unlike `variantOf` versions they keep one item, one size and one outline. The first model is the default; a placed
  item stores a non-default one in `PlacedObject.model` (optional; absent = default, unknown ids fall back).
  - A model can `hide` slots of the item's own parts and/or add `props(size)` (with its own `slots`). Props are forced
    to `plan: false`, may rise above the item's box (up to `PROPS_ABOVE` = 1 m, e.g. a lamp on a sideboard) but must
    stay inside its footprint. Size, outline, collisions and dimensions never depend on the model.
  - `withModel(asset, id)` returns the asset as that model builds it (derived id `<id>@model:<model>`, memoised per
    asset object, dropped on pack reload). Every geometry user goes through `getObjectAsset(project, obj)`: 3D build,
    plan symbols, DXF, report, Inspector finishes, ghosts, saved-group thumbnails. Slot defaults of model-only slots
    resolve through `slotDefaultMaterial`.
  - Packs: items list `models`; a pack can also add models to other items with `PackSpec.models` ({ assetId:
    { original, models } }) — the unmodified item becomes the first model under the `original` name (`model-variants`
    pack does this for 27 built-ins). Pack items here use a `filled()` / `filledVanity()` helper: contents are marked
    with `F()` (or sit in fill slots) and become the default "Filled" model's props, with an "Empty" model beside it.
  - The old separate "…, empty" / "…, styled" items are retired: `RETIRED_MODEL_ITEMS` maps them to the original item
    and model (with `dh`, the height the old styled item added); `repairProject` upgrades placed items on load and
    saved/ready groups follow them via `currentItem`.
  - UI: a corner button on library cards (opens the model list), a small pill in the info card and the Inspector
    (`ModelPicker`, expands its list inline so the hover card stays open and the place tool stays armed). The library
    choice is `editorStore.modelChoice[assetId]`; thumbnails follow it (`npm run thumbs` renders every model).
  - Checks (`assetChecks.ts`): every model builds valid parts, its plan parts all come from the item's own build, props
    stay within the footprint and ≤ 1 m above it; built-ins extended by packs are checked in `packs.test.ts`.
- **Collections** (`Project.collections`, built in a parallel session): named lists of library items and groups
  (`savedgroup:<id>`), a top-level project field (not in `PLAN_KEYS`) so every option shares them and they sync with the
  project file. `groups` keeps copies of the user's own saved groups so they resolve on other machines. Commands in
  `domain/commands/collections.ts`, UI actions in `features/library/collections.ts`. The Furniture dropdown lists rooms
  or types, then "Groups" (`groups`), then each collection (`col:<id>`); the old Groups browse tab is gone. Card menus
  offer Add to / Remove from each collection.

### Content packs (`/packs`)
- **One file per pack**: `packs/<pack-id>.pack.ts` must `export default definePack({ name, version?, author?, description?, license?, items, materials?, patterns?, textures? })`. It imports everything it needs from `@/packs/kit`, which re-exports the asset helpers and types.
  - `packs/README.md` is the authoring guide.
  - `packs/_template.pack.ts` is a starting point. Files starting with `_` are ignored.
  - `packs/halloween.pack.ts` is a full example: 10 items, its own pattern, embedded bitmaps and glowing items.
- **Namespacing**: the pack id is the file name. Items become `<pack>:<id>`, and so do materials, patterns and photo sets. A pack's slot defaults and material patterns may name its own local ids, which `runtime.ts` rewrites. Built-ins never contain `:`, so `isPackId`/`dropPackKeys` (packs/events.ts) can find pack entries in any cache.
- **Textures**:
  - `materials[].pattern` uses a built-in pattern or the pack's own `patterns` (`draw(ctx, size, rand)`, seamless, near-white unless `colored`). These are registered via `setPackPatterns` in a map separate from the 28 built-ins; use `patternInfo` / `allPatternIds` rather than `TEXTURE_PATTERNS`.
  - `materials[].image` names entries of the pack's `textures` map (data URLs, so the pack stays one file). These register as photo sets via `setPackPhotoSets` with a neutral mean (gain 1: a white base colour shows the bitmap as painted).
  - `materials[].photo: { set, scale?, contrast?, rotation? }` points at a shared set from `photoSets.json` (not namespaced; unknown ids are reported). The plant packs use it for scanned leaves, bark, soil, moss and pebbles, with their `pattern` kept as the fallback. `photoTextures.test.ts` loads the packs, so a set used only by packs still counts as used.
- **Runtime** (`src/packs/runtime.ts › applyPacks`): removes everything a previous run added, then validates and merges packs into `ASSET_CATALOG`/`ASSETS_BY_ID` and `MATERIAL_CATALOG`/`_BY_ID`, **in place**. Problems are collected per pack (`installedPacks()[i].errors`) and logged; they are never fatal. A throwing `build()` renders as a plain box. Pack items carry `pack: { id, name, version, author }` and `source` "<Name> pack by <author>".
- **Live loading**:
  - `src/packs/loader.ts` (imported first in `main.tsx`) globs `/packs/*.pack.ts` eagerly and self-accepts HMR, so editing a pack re-runs it.
  - Vite does not re-run an eager glob when a matching file is *added or deleted*. `tools/neest-packs-plugin.ts` watches `/packs` and calls `server.reloadModule(loader)` for that case.
  - Each run calls `notifyPacksChanged()`. Caches drop pack entries: builders, plan footprints, thumbnails, `MaterialRegistry` textures, pattern canvases and photo images. `usePackVersion()` re-renders the library, `PlanCanvas` (drawOpts), `SceneContent` and each `ObjectNode`.
  - Verified in the browser: adding, editing and deleting pack files updates the open editor without a page reload.
- **Provenance**: library cards show a pack badge **only on hover** (plus the tooltip). The inspector of a placed item shows "From the <pack> pack v<version> by <author> · <licence>". A project item whose pack is missing renders as a placeholder, with a notice naming the pack.
- **Plant care guides** (`AssetDefinition.plant: PlantInfo`, types.ts): botanical name, family, light levels
  (`direct-sun | bright-indirect | medium | low`), spot (window distance), avoid (radiators, draughts), rooms, water
  (summer / winter / how to tell), humidity level, temperature (°C min/max/lowest), soil, repot, feed, mature height
  and spread (m), growth, pets (`safe` + note, ASPCA lists), difficulty, tip. `data/assets/plantInfo.ts` formats it
  (°F first for ft/in projects, friendly size ranges), builds library search words (botanical name, "low light",
  "pet safe", rooms) and validates it: `checkPlantInfo` runs in the pack loader, which drops a malformed guide and
  reports it. `features/library/PlantCare.tsx` renders it short (badges + five one-line rows: spot, water, temp,
  humidity, grows to) in the hover card; the Inspector adds a "More care details" toggle.
- **Plant geometry kit** (`data/assets/plantParts.ts`, re-exported by `@/packs/kit`): `bladeLeaf` (shaped outlines
  split into panels along the midrib: arch, twist, V-fold, slits, wavy/toothed margins, heart/arrow basal lobes),
  `pinnateFrond`, `palmateOutline`, `sprigOutline`, `planter` (terracotta, cylinder, taper, bowl, egg, footed,
  basket, cube, hanging), `plantStand`, `hangingCords`, `fitGroup`/`containParts` (keep every part in the box at
  any size). `leafPanel` does not re-centre outlines, so texture u = 0 stays on the midrib (leaf patterns draw it on
  the tile edge) and `along` continues the pattern across a blade's panels.
- **Colour variants** (`data/assets/variants.ts` generates, `data/assets/variantLooks.ts` holds the rules and data):
  curated, real-world looks per kind of object instead of global themes. (The old system gave every slot of a family
  the same theme material, e.g. "Dark" made a bed's headboard and duvet charcoal.)
  - **Roles**: each slot gets a role from its label (first segment before "&"), id, default material and archetype:
    frame, legs, top, fronts, hardware, tap, body, upholstery, seat, mesh, accent, trim, sheets, duvet, curtain, shade,
    towel, rug, pot, crockery, flower — or `null` (kept). Never recoloured: props and food (books, clothes, toiletries,
    fruit…), colour-coded parts (a label naming a colour: "Red team", "Black keys", "Light squares"), prints and art
    colours, mounts, glass, lights, castors, sanitary ceramic incl. toilet seats and bath panels, appliance parts in a
    kitchen unit (hob, sink, grates), natural weaves and fibres (rattan, cane, seagrass, sisal, sheepskin, tatami).
    `slotRoles` also turns contrasting cushions into accents and makes a table's wood body lead when it has no top.
  - **Archetypes** (`archetypeOf`, from type/shelf/room): bed, kids, soft, chair, office, outdoor, table, storage,
    kitchen, bath, appliance, lighting, tech-light, rug, curtain, cushion, frame-decor, object, fireplace, plant,
    activity, pet, structure, basic, none. Wood-cased electronics count as activity (vary by wood); a bed with no
    bedding (wall bed shown folded) counts as soft or storage. `ARCHETYPE_OVERRIDES` / `ROLE_OVERRIDES` fix the rest
    (cultural and folk pieces → none).
  - **Looks** (`LOOKS[archetype]`, 4–8 each): tones per role, e.g. bed "Walnut & navy" = walnut frame, white sheets,
    navy duvet, mustard throw. A tone list is a preference order; `TONES[tone][kind]` resolves per material kind
    (grain, planks, fluted, slats, painted, fabric, velvet, bouclé, leather, rug, metal, stone, pottery, plastic), so
    oak is oak grain, oak planks or oak laminate and leather stays leather. Painted tones are refused on natural-wood
    pieces (`toneAllowed`: live-edge, carved, inlaid, barrels, hongmu, keyaki…). Retro appliance colours only on items
    whose own body is a colour; "Classic red" needs a plastic body (`requires`).
  - **Selection**: a look must fit and change the item's lead role (`LEAD_ROLES`: a bed's duvet, a sofa's upholstery,
    a table's top; any main part for storage, lamps, objects, kitchens, rugs) and touch a main slot; near-identical
    materials count as unchanged; duplicates and same-named minor variations are dropped; at most 6 looks.
  - **Names** (`lookName`): a name word stays when its colour shows on the item, otherwise follows the slots it was
    written for ("Sage & oak" on metal legs → "Sage & brass"; leather "Oat" → "White"); missing parts drop out.
  - Hand-made `variants` (sofas, couches, desks, curtains, paintings, people, structures, branded finishes) and users'
    saved variants are unchanged. 13 palette materials were added for the looks (dove grey cotton, stone and forest
    weaves, grey/sage/charcoal/rust bouclé, grey/oat/sage velvet, cream and forest laminates, cream glaze).
  - `variants.test.ts` checks: tone/look tables, valid distinct well-named variants, sheets stay light (L > 0.72),
    appliance and tap finishes, no painted natural wood, fixed props and colour-coded parts, plants change only pots and
    flowers, sanitary/glass/lights fixed. Placed items store materials, not variant ids, so projects are unaffected.
  - Users save their own from an edited item (Inspector → "Save as variant"): `UserVariant`s live in prefs
    (`assetVariants`, IndexedDB) and carry copies of project-only/edited materials; `prepareVariantMaterials` adds them
    under a new id when the target project already has a different material with that id. Branded and imported items
    get no generated looks and no saved user variants (`hasFixedFinish`).
  - UI: `VariantSwatches` in the hover card (choice in `editor.variantChoice`, shown in the live preview and used by
    both placement paths via `features/library/variantChoice.ts`) and `editor/ObjectVariants.tsx` (apply to every
    selected item of the kind, save, delete saved ones).
- **Stools** (`packs/stools.pack.ts`, 35, shelf Stools & benches; the footstool on Ottomans & poufs): bar and
  counter stools, Vietnamese stools (ghế nhựa đỏ, đôn gỗ, đôn sứ, ghế tre, ghế băng), studio and low stools. Round
  stools size from min(w, d); local helpers `stick` (box between points), `sidePlate`, `radialDisc`/`radialRing`,
  `profileR` (lathe radius at a height) and `gasColumn`. Prices are in itemPrices.json like every pack (`AssetSpec`
  has no `price` field).
- **Counter stools** (`packs/counter-stools.pack.ts`, 42, kitchen › Stools & benches): upholstered counter and bar stools in
  the modern-organic style (shell, barrel, scoop, half-moon, wingback, channel-tufted, buttoned, oak-rimmed, cane and
  slatted backs; tapered splayed oak/walnut legs with seat rail and footrest ring, swivel plates, round pedestals; backless
  round, square and saddle seats). One config-driven builder; the back keeps its height above the seat when resized.
- **Bins** (`packs/bins.pack.ts`, 36): kitchen pedal, soft-close, sensor, recycling, gap and swing-lid bins, compost caddy,
  sorting stacks (storage › Baskets & boxes); bathroom pedal and ceramic bins (plumbing › Bathroom accessories); woven,
  wood, leather and mesh wastebaskets; 120/240 L wheelie bins and a twin recycling stand.
- **Tests**: `src/packs/packs.test.ts` loads the real `/packs`, runs `describeAssetChecks` on every pack item, and checks namespacing, textures, reload replacement and the build fallback. Run it with `npx vitest run src/packs`.
- **Materials** (`data/materials/catalog.ts`): ≈380 materials in 12 categories (wallpapers sit in "Paint & wallpaper";
  no new category, so older builds still load projects); defaults in `DEFAULT_MATERIALS`. 52 procedural patterns
  (wallpapers incl. coloured tropical/floral, trellis and fern, gạch bông cement tiles (coloured classic and flower,
  two-tone star and quatrefoil), chevron/basketweave parquet, herringbone glazed tile, terracotta, fish-scale, penny,
  limewash, Venetian plaster, fluted, wood slats, cane webbing, hammered metal) and 112 CC0 photo sets (≈55 MB of the
  60 MB budget). The 2026-10-22 batch added 113 materials (parquets, SPC vinyl, polished concrete, microcement, gạch
  bông, zellige, finger/kit-kat, glass mosaic, porcelain, stones, paints, wallpapers, satin, sheers, velvets, metals,
  glass) and 18 scanned sets (mosaic/stick parquet, wide planks, polished concrete, finger tiles, terracotta cabochon,
  zellige, glass mosaic, geometric encaustic, olive/bamboo/figured-walnut/smoked-eucalyptus veneers, satin, georgette
  sheer, ticking stripe, gingham, blackened steel). Sheers are fabric with `opacity` ≈ 0.5.
  Two texture sources per material, same **texture × colour (multiply) model**:
  - **Procedural** (`texture`, `patterns.ts`): 28 seamless tiles drawn with wrap-around maths, deterministic seeds,
    normal maps derived by Sobel. Tiles are near-white luminance; `art`, `books`, `rug-geometric` are coloured.
    Detail layers: wood pore channels, ray flecks and figure, plank micro-bevels/end grain/wear, tile edge chips,
    pinholes and grout grime, brick spalls and recessed mortar, plaster pits and crazing, marble hair veins and
    sparkle, fabric fibres and pills, leather pores and creases. Always kept as the **fallback**.
  - **Photo** (`photo`, optional): CC0 PBR sets from ambientCG / Poly Haven listed in `photoSets.json` (94 sets,
    ≈48 MB in `public/textures/<set>/`: `color.webp` sRGB, `normal.webp` OpenGL, `roughness.webp`, `swatch.webp`
    256 px). `PHOTOS` in catalog.ts maps ~135 catalogue materials to sets (several share one set; the base colour
    tints it). `photo = { setId, scale m/tile, rotation°, contrast, enabled }`; `enabled: false` = use procedural.
  - **Colour normalisation**: `tools/fetch-textures.mjs` stores colour maps as near-neutral *variation* maps
    (luminance + a little of the photo's own chroma, less for saturated photos, scaled toward linear 0.6). At
    render time `MaterialRegistry` multiplies the base colour by `0.6 / meanLinear` per channel (manifest) and
    divides roughness by `meanRoughness`, so base colour and roughness mean the same with either source.
    (Per-channel normalisation of a raw saturated photo amplified its dim channels into streaks — fixed this way.)
  - **Loading / fallback** (`features/materials/photoTextures.ts`): the manifest (`textures/manifest.json`) is
    fetched once; images load lazily per set (`subscribePhotos` notifies). Until a set's maps have loaded or
    failed, and whenever the manifest/files are missing (static host without the folder, tests: MODE=test, jsdom),
    materials show the procedural texture. `MaterialRegistry` swaps maps **in place** on the shared material, so
    linked edits keep working; cutaway-clipped and faded wall copies follow their source via `followSource`
    (SceneContent). Library thumbnails await the photo sets used by furniture defaults (top-level await in
    `thumbnailRenderer.ts`, max 6 s; needs `esbuild.supported['top-level-await']` in vite.config).
  - **Older projects**: `migrateProject` gives catalogue copies with `photo` missing/null the catalogue's photo
    when their procedural pattern is unchanged (no schema bump). Switching to procedural stores `enabled: false`.
  - PWA: textures are not precached; Workbox runtime-caches `*.webp` (CacheFirst) and the manifest (NetworkFirst).
  - Refresh/extend: edit `photoSets.json` (+ `PHOTOS`), run `npm run textures` (`--force` re-encodes from the
    download cache in the OS temp dir, `--only a,b`, `--prune`). Bump `PIPELINE` in the script when processing
    changes. Tests (`photoTextures.test.ts`) check the mapping, manifest consistency and the < 60 MB budget.
    The script resolves IPv4 first (`dns.setDefaultResultOrder`): on some networks Node's fetch timed out over IPv6.
    Optional per-set fields: `sourceResolution` (download size, e.g. 4096 for a crop), `normalStrength` (flattens the
    normal map) and `tile: { rotate, x, y, w, h, blendY, rollX }`, which cuts a repeating tile out of a photo that is not
    one. `leaf-blade` is cut from ambientCG Leaf001 (a photographed leaf): midrib turned vertical, cropped inside the blade,
    bottom rows blended into the top, rolled half a width so the midrib sits on the tile edge, where `leafPanel` UVs
    (u = 0 on the midrib, `leaf-veins` convention) expect it. Changing `tile`/`normalStrength` re-encodes the set.
  - Sources: everything added on 2026-10-19 is a scan (Poly Haven, or ambientCG photogrammetry/approximated/
    multi-angle). Of the first 55 sets, 38 were ambientCG Substance-procedural; 18 of those were swapped for scans the
    same day, keeping their set ids so saved projects pick them up: oak-planks (old_wooden_floor_01), oak-wide-boards
    (wood_floor), oak-herringbone (herringbone_parquet), dark-oak-planks (old_wooden_floor_02), ash-wood (ash_veneer),
    birch-wood (plywood), porcelain-large (anti_skid_tiles), plaster (painted_plaster_wall), brick-red (red_brick_03),
    woodchip-wallpaper (ceiling_interior, a textured paint), leather-smooth (leather_white), all Poly Haven; tile-mosaic
    (Tiles073), tile-hex (PavingStones130, hex pavers), marble-beige (Marble026), terrazzo (Terrazzo019M),
    brick-painted (Bricks038), linen (Fabric031), cotton (Fabric032), ambientCG.
    **Still procedural, on purpose** (no scan with the same layout or look): checker-marble (only a grey-on-grey marble
    checker scan; `contrast` cannot exceed 1), tile-glazed-subway (Poly Haven has only stacked finger tiles),
    tile-square (no clean light glazed square tile; dark tiles with light grout turn grey under a white tint),
    azulejo-border/floral, versailles-parquet, herringbone-dark (diagonal runs), marble-white/black, onyx-white,
    travertine, granite (scans have grout lines), terrazzo-colour (coloured chips), painted-wood (scans are grooved
    planks, wrong on furniture), bamboo-panel (bamboo veneer loses the nodes), carpet-plain, jute-weave, rattan,
    wicker-fine, brushed-metal (no scans of these in either library).
  - Swapping a set's source for one with a different real size: change `size` and add `[oldDefault, newDefault]`
    pairs to `PHOTO_SCALE_UPDATES` (catalog.ts; old set size and any old `PHOTOS` scale). `migrateProject` moves
    saved materials still at an old default to the new one; edited scales stay. A pair's `to` must not be another
    `from` of the same set (tested). Review candidates as tinted colour maps (base colour × gain), not raw photos:
    leftover chroma (blue paint on brick) and dark tiles with light grout only show up tinted.
- **Shipped swatches** (`features/materials/swatchFiles.ts`): `npm run thumbs` also writes one 96 px WebP per
  distinct swatch look to `public/swatches/`. Each file is keyed by a fingerprint of colour + pattern code + contrast,
  or photo set + crop + tint, not by material id, so project copies that look the same reuse it. The manifest maps
  fingerprint → file and catalogue id → fingerprint (the coverage index the tests read). `swatchBackground` uses a
  matching file first, then falls back to drawing at runtime. The manifest arriving triggers `notifyPhotos()`, so
  swatch components re-render.
- **Finish picker** (`MaterialSlotRow` → `FinishPicker`): on desktop a slot row opens `MaterialPanel`, a
  full-height floating panel docked left of the Inspector (`editor.materialPicker` = { key, label, target,
  fallbackId }; width shared via `--inspector-w`; listed in `floatingInsets`). A pick applies at once and the panel
  stays open; Esc, its close button, the same row, a selection change, collapsing the Inspector, walk mode or a
  hidden interface close it (the selection-change rule is a subscription in `editorStore.ts`). On mobile the same
  picker opens inline under the row and closes after a pick.
- Imported models: GLB or self-contained glTF ≤ 60 MB; stored as GLB blobs in IndexedDB; included in `.neest`,
  GLB and guest exports, and uploaded to `projects/assets/` when the project is mirrored to the repo.

## 13. Persistence & file formats

- Dexie DB `neest`: `projectMeta` (list view: name, timestamps, thumbnail SVG, counts, area), `projectDocs`
  (full project JSON), `blobs` (imported models), `prefs` (favourites/recents/onboarding). Theme also in
  `localStorage` (`neest.theme`) to avoid a flash before React mounts. `setThumbnail(id, svg)` updates only the
  stored preview.
- `.neest` = ZIP: `manifest.json` (`format: "neest"`, `formatVersion`, `schemaVersion`, asset list),
  `project.json`, `assets/<blobId>.glb`. Import validates magic bytes, sizes (250 MB file / 60 MB model), schema,
  references; id collisions get a new id and "(imported)" suffix. Plain project JSON also imports.
- Offline: production build registers a Workbox service worker (vite-plugin-pwa) precaching all chunks.

### Repo workspace (`projects/`)
- `tools/neest-workspace-plugin.ts` serves `/__neest/fs` on the dev **and** preview servers: `GET /health`,
  `GET /projects` (list), `GET|PUT|DELETE /projects/:id`, `GET|PUT /assets/:blobId`. Ids must match
  `^[A-Za-z0-9_-]{1,80}$`; limits 50 MB per project and 60 MB per model (GLB magic checked). Files are
  `projects/<name-slug>__<id>.json` (pretty JSON), written atomically (tmp + rename); a rename removes the old
  slug's file. `*.tmp` files are ignored by Vite's watcher.
- The plugin watches the folder and sends `neest:projects-changed {id, kind, file}` over Vite's HMR socket.
  Its own writes are remembered in `recentWrites` so they do not echo back.
- Client: `storage/workspace.ts` (`workspaceAvailable`, `listWorkspace`, `loadFromWorkspace`, `saveToWorkspace`
  (uploads model blobs first), `removeFromWorkspace`, `pullWorkspaceAssets`, `onWorkspaceChange` via
  `import.meta.hot.on`).
- **Saving**: work is kept in browser storage as you go (`startAutosave` → `projectRepository`, 700 ms debounce;
  `saveProject` never touches the repo). The project file is written **only on Save**: Ctrl+S (handled before the
  text-field guard, blurs a field first so it commits) or the top-bar Save button (`features/editor/save.ts` →
  `saveNow`). `useSaveStore.repo` is off / unsaved / saving / saved / error: saved while the open project's
  `updatedAt` equals the file's (read from the listing on open, set by Save or by loading a newer file from disk),
  so undo back to the saved version reads as saved. The Save button shows an accent dot while unsaved. New,
  duplicated, imported and sample projects stay in the browser until saved. (The old always-on mirror and its
  "Sync to repo" toggle / `repoSync` pref are gone.)
- `loadProject(id)` prefers the repo copy when it is newer than the browser's (pulls its models, saves it
  locally) and reports `source: 'repo'` and `firstOpen`. The editor toasts "Opened from the repo folder" or
  "Loaded the newer copy from the repo".
- Live updates: an open editor applies a newer on-disk version with `applyExternal` (undoable "External change
  (repo folder)") and toasts. The launcher refreshes on any change. Repo-only projects are listed under
  "From the repo folder".
- Thumbnails: every card gets a plan preview. Stored previews are used when present. Otherwise
  `features/projects/thumbnails.ts` renders one on demand from the repo file (repo-only or newer-in-repo) or the
  local document, cached per id+version and rendered one at a time in idle time. Local results are stored back
  with `setThumbnail`.

## 14. Exports (src/features/exports)

| Output | How |
| --- | --- |
| Plan sheet SVG/PDF/PNG | `sheet.tsx › buildSheet`: paper A4/A3/A2/Letter/Tabloid, orientation, scale 1:20…1:200 or fit, title block, scale bar, legend/room schedule; units are **paper mm**; the plan is `PlanDrawing` scaled by `1000/N`; one drawing px = 0.22 mm keeps line weights legible. PDF via jsPDF + svg2pdf (vector; textures and halos disabled). PNG rasterises the SVG at a DPI (max 8192 px). |
| Plan image PNG | plan only at px/m, optional transparency |
| DXF | `dxf.ts`: AutoCAD R12 ASCII, 1:1 in mm/cm/m/in, Y flipped, layers A-WALL, A-DOOR, A-GLAZ, A-AREA, A-ANNO-TEXT, A-ANNO-DIMS (exploded lines + text), A-FURN, A-ANNO-NOTE (note highlight, leader, end mark, box, left-aligned text lines) |
| Callouts | Every export has a Callouts toggle and follows the layer and per-callout visibility. Sheets/plan PNG draw them through `PlanDrawing` and grow the drawing (fit scale, image bounds) to include labels (`calloutExtent`); links become transparent `<a><rect>` hotspots over the link text, which svg2pdf turns into PDF link annotations (an `<a>` inside `<text>` would be lost). 3D renders hide the scene's callout group and paint labels over the finished image (`callouts/capture.ts › compositeCallouts`, real-time and path traced). The guest HTML gets plain callout data (`GuestData.callouts`) drawn by the viewer as DOM labels with a Hide/Show button. Thumbnails leave them out |
| 3D render PNG (real-time) | `sceneRuntime.captureView`: renders the live scene with a clone of the live camera at the requested size (same position/orientation/vertical FOV, view offset cleared) |
| 3D render PNG (path traced) | Render dialog → engine "Path traced": `renderPathTraced` with samples 32/128/512/1024, bounces 3/5/8, optional transparent background (§11) |
| GLB | `sceneExport.ts`: standalone scene from the same builders → GLTFExporter (binary). The export registry bakes photo colour maps into canvases (1K for 2K floor sets, 512 px otherwise, JPEG in the GLB, colour gain folded in so glTF factors stay ≤ 1), skips normal/roughness maps, and awaits loads (`whenPhotosReady`); unavailable photos fall back to procedural |
| Guest walkthrough | `guestExport.ts › buildGuestData/buildGuestHtml`, pane `GuestExportPane.tsx` (Share: live link + download; Basics: title, layout options checklist + default option, notes; everything else folded under More settings). One HTML file = inline orbit-only viewer runtime (three.js included, ~629 kB) + gzipped base64 GLB + `GuestData` (built-in `cameras` `[Overview, Top]`, `start` 0/1, settings, union bounds, and `options[]`: per layout option its name, bounds, lamps, item layers, note labels (`callouts`, wrapped lines), the Notes list (`notes`: full blocks, facts, pictures, anchor, label index), room labels, overview numbers, plan SVG; `option` = index of the chosen default option). Settings live on `project.guest` (Zod defaults; `domain/walkthrough/guest.ts` has `guestViews`, `guestAutoViews`, `guestSceneProject`, `guestLayers`, `guestOptions`; walk and saved-view fields stay on the schema for `#/guest/:id`): title/subtitle, layout options (`optionIds` subset + `defaultOptionId`, falling back to `options` all/active and active option), note pictures, welcome card, Overview panel open/button/off, 2D plan, opening view Overview/Top (`startCameraId: null | '__top__'`), tour (+ seconds), notes shown/hidden/left out, note style icons (default)/compact/full, room names, ceilings, walls full/cutaway (+ height), hidden item layers (included, start hidden), quality fast/balanced/high, shadows, time of day, background, texture size 512/1K/2K, surface detail (normal + packed metallic-roughness maps, JPEG). The GLB (`sceneExport.ts › exportOptionsGlb`) has one top-level group per included layout option (`userData.neestOption` = index), built with one shared `MaterialRegistry` so textures, materials and cached part geometry are stored once (two options of the sample flat ≈ the size of one; changing only `defaultOptionId` reuses the cached GLB); inside, role groups (`userData.neestRole`: walls, walls-cut, wall-details, openings, rooms, ceilings, furniture) one group per item layer (`userData.neestLayer`) and ceiling items flagged `userData.neestCeiling`; the viewer clips openings/details at the cut height. `exportGlb` indexes unindexed geometry (`mergeVertices`, same look, several times smaller); the GLB is gzipped (`CompressionStream`; the viewer unpacks with `DecompressionStream`). The model is cached by its inputs, so the pane's size estimate and the download build it once. Fonts are system-only; nothing is loaded: no URLs, no storage (the only `blob:` URLs are GLTFLoader's in-page image decodes). Sample flat ≈ 14 MB (Standard), 6.6 MB (Small), 44 MB (Sharp 2K) |
| Live guest link | Export → Guest walkthrough → **Live link** (`GuestLiveLink.tsx`, client `guestShare.ts`, server `cloud/src/guest.ts`). Needs a signed-in team account (the deployed site and `npm run dev` both use the team server). Publish builds the 3D model (`guestModel`), normalizes it (`normalizeGlb`: data blocks sorted by content, identical blocks stored once — exports write blocks in varying order) and cuts it into pieces of ≤ 1 MB named by SHA-256 (`guestPieces.ts`, cuts at block starts chosen by content, so an edit changes only nearby pieces); POST `/guest/<slug>/missing` says which pieces the link lacks, those go up gzipped (PUT `/guest/<slug>/p/<name>`, 4 at a time, 3 tries each, progress with speed), then the page (gzipped, the model listed as `data.model` {size, pieces}) with header X-Neest-Pieces; the server drops pieces no page uses (409 `missing` if one vanished meanwhile). The viewer fetches `p/<name>` beside the page (6 at a time, browser-cached for a year: names never change) and joins them. 60LTN: model 37.8 MB, first publish 20 MB gzipped, an Update after moving an item 0.6 MB. Single-file downloads still embed the model. Earlier form: the whole page gzipped in one PUT to `<server>/guest/<slug>` (still accepted); the `GuestPage` Durable Object (one per slug, SQLite rows of 1 MB) stores it and serves it to anyone at `<server>/g/<slug>/` as stored (`Content-Encoding: gzip`, `Cache-Control: no-cache, no-transform` — without no-transform Cloudflare re-compresses to brotli and drops the ETag; ETag = publish time, revisits get 304; `X-Robots-Tag: noindex`). Live at once, no waiting. Any team member can Update or Take down (DELETE `/guest/<slug>`); who published is recorded. Slug = guest title in plain letters + 5 characters of the project id, kept on the project (`guest.share` { slug, url, at }), so Update republishes to the same link; a link from before the move (GitHub Pages, `westmere7/neest-share`) moves to the server on the next Update. The pane shows the link's QR code (`qrcode` package, SVG; "QR image" saves a 1024 px PNG) and Share (the system share sheet where there is one, else copy). Links are public to anyone who has them. Check: `npx vite-node --config tools/vite.tools.config.ts tools/check-guest-links.ts -- <guest html> [server]` |
| `.neest`, JSON summary | `neestFile.ts`, `report.ts` |

The Export dialog opens instantly: `EditorDialogs` renders the dialog frame at once with a `<Suspense>` fallback
(`PanelLoading`) and lazy-loads `ExportPanel`. The chunk is preloaded on hover/focus of the Export button and
2.5 s after the editor opens. The sheet preview uses `useDeferredValue`; its download button is disabled while
the preview is stale.

Filenames: `<project-slug>_<yyyy-mm-dd>_<output>.<ext>`. All exports are labelled planning drawings, not
construction documents.

## 15. Testing

- `npm test` (Vitest, jsdom): geometry (intersections, polygons, triangulation, Bézier, units), commands (chains,
  T-junctions, crossings, corridors, stubs, islands, L-rooms, splits, clamps, merge/heal, room identity),
  history (undo/redo, gesture collapsing), schema, sample projects (four samples; studio is exactly
  9 × 4.5 m with no colliding furniture), the **loft stress sample** (`loft.test.ts`: schema, curved walls,
  unclamped openings, four rooms ≈ 100 m², no error diagnostics, derive < 60 ms, DXF/sheet/report, mass
  edits with undo/redo), the **grand apartment sample** (`grandApartment.test.ts`: ten rooms ≈ 205 m², 28
  unclamped openings, 200+ items with no colliding or wall-crossing furniture, derive < 120 ms, exports, mass edits), asset catalogue (1224 checks), texture patterns (191 checks), plant info and houseplants pack, colour variants (every
  generated variant, foliage stays green, fixed slots, user variants, applying with carried materials), photo textures (set list, catalogue mapping, manifest/files/size budget, load-time photo fill, registry fallback). Canvas 2D is unavailable
  in jsdom — texture functions return `null` there by design.
- `npm run test:e2e` (Playwright, Chromium): smoke flows in `e2e/` against the dev server.
- Browser checks: use the dev hooks. For synthetic pointer events, compute coordinates with
  `getBoundingClientRect()`; `setPointerCapture` throws for synthetic pointer ids (guarded with try/catch).

## 16. Pitfalls already found (read before debugging!)

1. **R3F canvas stays blank / no WebGL root** on first mount of the lazily loaded 3D view: react-use-measure
   drops the ResizeObserver callback that arrives before its effects run, so the canvas is measured 0×0 and R3F
   never creates its root. Fix: `useCanvasMeasureFix()` dispatches window `resize` after mount. Keep it on every
   `<Canvas>` (guest page uses `<CanvasMeasureKick/>`).
2. **R3F picks the wrong objects inside CSS-scaled containers**: R3F's default pointer mapping uses
   `offsetX / size.width`, inconsistent under CSS `zoom`/`transform` (e.g. preview panes). Fix: Canvas
   `onCreated={(s) => s.setEvents({ compute: clientCompute })}` (client coords + canvas rect).
3. **Invisible meshes are not raycast by R3F.** Gizmo hit-targets use a visible material with
   `colorWrite:false, opacity:0` instead of `visible={false}`.
4. **Gizmo vs scene picking**: R3F delivers events nearest-first, so walls/furniture in front of a gizmo get the
   event first. Scene handlers call `hitsGizmo(e)` and bail out so the gizmo always wins.
5. **OrbitControls are recreated when the camera projection changes**; effects applying a view can hit the old
   instance. The `CameraDirector` applies pending views in `useFrame` once `controls.object === camera`.
   Do not pass `target` as a prop to drei `<OrbitControls>` (it resets every render).
6. **Don't frame by moving the orbit target sideways.** Shifting the target to dodge panels puts the orbit pivot
   off the model. Use the camera view offset (`FreeAreaOffset`) instead. Any code that clones the live camera
   for an output must call `clearViewOffset()` on the clone.
7. **WebGL screenshots are black** in tooling without `preserveDrawingBuffer`; it is enabled in dev only.
- **A lost backslash dropped every part edit on reload**: the edits schema was written through a script and its
  part-key pattern became `/^d{1,4}$/` instead of `/^\d{1,4}$/`, so saved part edits failed validation and loaded as
  none (`.catch(undefined)`). Fixed 2026-11-04; `itemEdits.test.ts` now round-trips part edits through the schema.
  When scripting edits of regexes, check the result.
- **Shape editor gizmo got no pointer**: X-rayed walls in front of it took the hit. In the shape editor X-rayed
  meshes have no raycast (restored when the X-ray ends).
- **`structuredClone` of an immer draft throws** (DataCloneError): clone from the committed state, not from inside the
  `execute` recipe. The shape editor's second edit on an item failed that way.
- **A console `import('/src/…')` after a hot update** returns the module as first loaded, not the patched one: add
  `?t=${Date.now()}` when driving app actions from the console after editing them.
   Production captures use `captureView` (render + `toDataURL` in the same task).
8. **Hidden preview panes don't run rAF.** In tooling panes, `requestAnimationFrame` may not fire at all, so
   `useFrame` logic (camera director, view offset) does not run until a screenshot forces a frame. Tooling
   screenshots can also be cropped when `devicePixelRatio` ≠ 1. Trust in-page measurements
   (`camera.project`, `getBoundingClientRect`) over screenshots.
9. **Vite/HMR module duplication**: after HMR, modules load with `?t=` and deps with `?v=` hashes. Importing a
   module from the console with a different URL creates a second instance (e.g. a second `liveScene`).
   Do a full reload when debugging singletons; find dep URLs via `performance.getEntriesByType('resource')`.
10. **Lights/env maps and multiple renderers**: PMREM env textures belong to one renderer. Capture uses the live
    renderer; thumbnails/import previews create their own PMREM. Avoid calling `PMREMGenerator.fromScene(new
    RoomEnvironment(), …)` directly in browser WebGL: `fromScene` sets `renderer.autoClear = false` on a
    `depthBuffer: true` `cubeUVRenderTarget` without clearing depth, which on iOS Safari / Metal TBDR can discard all
    geometry and produce a black environment map; always go through `scene-3d/houseLighting.ts › buildStudioEnvironment`
    (`CubeCamera` with explicit per-face clears + `pmrem.fromCubemap` + 1×1 pixel readback fallback).
11. **three-gpu-pathtracer**: latest versions need three ≥ 0.185; this repo pins `0.0.23` (three 0.178). Its
    `setSceneAsync` throws "setBVHWorker must be called" without a worker. A failing init used to be hidden by a
    later "reading 'dispose'" error in cleanup, so cleanup is wrapped (`safely`) and the original error is logged.
12. **Fast Refresh** cannot hot-swap `.tsx` files that also export non-components (e.g. `edit3d.tsx` exports
    `TOOLS_3D`); Vite falls back to invalidation/full reload.
13. **Panel insets**: `floatingInsets` keeps a minimum free area by shrinking both sides **proportionally**. An
    earlier fixed 60 % cap trimmed only the right inset, which pushed fitted plans under the inspector.
14. **Repo sync echoes**: the plugin must record its own writes (`recentWrites`) or every save triggers a
    "changed on disk" round trip. `applyExternal` must not bump `revision`, or autosave writes the file back.
15. **Circular imports between samples**: sample builders share helpers via `sampleHelpers.ts`. Importing
    `demoProject.ts` from another sample file creates a cycle (`SAMPLES` references every builder).
16. **Cloned textures created before their image loads never upload** (three uploads only when
    `texture.version > 0`). Photo textures are therefore created only after the image has decoded, and
    materials switch over in `refreshPhotos`. Likewise any material *clone* (cutaway, fade) is a snapshot; keep
    it in step with `followSource` or it shows stale maps/colours.
17. **Global shader patches freeze the tab**: drei `SoftShadows` (PCSS) bakes its size into
    `ShaderChunk`, so every change recompiles every program. A "sun size" setting built on it (and a VSM
    variant) was reverted at the user's request; revisit soft sun shadows later with a uniform-driven approach.
18. **Shared repo files get rewritten by every open browser**: a browser running an older build saved
    `photo: null` into a repo project during development, which is why the load-time photo fill treats
    `null` like "not set".

- **3D first frame stalls for seconds**: it used to upload every texture at once (60LTN: ~115 textures, ~124 MP, mostly
  raw 2K photo sets × 3 maps). Live photo maps are now capped at 1K (`LIVE_PHOTO_MAX` in materialRegistry; exports bake
  their own sizes) and `FirstFrames` uploads textures in time-sliced batches after `compileAsync`. Dev builds log
  `[3d] ready: scene … · materials … · first frames …` and keep it in `window.__NEEST_LOAD__`.
- **Z-fighting (flickering coplanar faces)**: depth ties are settled per mesh with a constant polygon offset, switched on
  only during that mesh's own draw calls (`depthBias.ts`; materials are shared). Walls draw nearest (-6 units), so
  objects touching them lose; wall trim (glass frames, railings, mouldings) draws farther (+3, slope 1.5), so it loses
  to anything it runs into (a glass frame into a column); inside an item, smaller slots win over bigger ones (a grille
  over the body). Never a slope term on a mesh pulled nearer: it brings hidden end faces seen edge-on through the
  surface in front (the old hairline wall seams). Assets: `coplanar.ts` + the asset rule keep new items free of
  coplanar faces between slots (legacy offenders in `legacyCoplanar.json`, a list that may only shrink): lift the
  smaller part ~1 mm proud.
- **Something re-renders on every drag move**: the editor shell re-renders on each project change (pointer moves are
  store previews). Panels must subscribe to the slices they show and be memoised (`LibraryPanel` is `memo`; its cards
  must not read the whole project). Profile with a CDP CPU profile in headless Playwright with the UI showing.
- **Scripted edits to a project file**: the file is written only on Save now, but an open tab still holds its own
  copy; a later Save from a tab with an older copy overwrites the file. Apply changes through the running app
  (`window.__NEEST__.project.getState().execute`, then `saveNow()` from projectService) so they merge with the live
  state, or edit the file while no tab has unsaved changes (the tab loads the newer file).
- **Hidden Browser pane pauses rendering**: rAF stops, so 3D loading never finishes there; measure in a headless
  Playwright page instead (repo sync off first).
- **Guest viewer bundle size**: everything `src/guest-viewer/main.ts` imports ships in every exported file. Importing
  `collision.ts` (→ `schema.ts` → Zod) or `components/hooks.ts` (→ React) once added both; the viewer now imports
  `domain/walkthrough/move.ts` and `components/editableTarget.ts`. `guestExport.test.ts` fails if Zod or React come back.
- **Guest note cards never showed**: `.ng-callout` is `visibility:hidden` in the stylesheet, and the layout cleared the
  inline style with `''`, which falls back to hidden. Set `'visible'`.
- **Exports shipped procedural textures on slow tabs**: `whenPhotosReady` gave up after 15 s (a throttled or freshly
  loaded tab takes longer), so the GLB got procedural stand-ins. Exports now wait up to 60 s.
- **Guest view opened straight from the launcher had no chrome styles**: `.floating`/`.pane-loading` live in
  `editor.css`, which only the editor imported; `GuestPage` imports it too.
- **A broken guest viewer still passes `npm test`**: the tests use the last good `src/generated/guest-viewer.js`, so
  a syntax error in `src/guest-viewer/main.ts` (a half-applied edit on 2026-11-02 left two `clipCopy` declarations
  and old visibility lines behind) only shows in `npm run typecheck` / `lint`, but it stops `npm run dev` (its
  `predev` builds the viewer) and the launchers. Run typecheck before committing.
- **A Mac mouse wheel panned/orbited instead of zooming**: macOS Chrome, Safari and Edge report a physical wheel notch
  as a pixel-mode `deltaY` of 4.000244140625 (multiples when a fast spin is accelerated), which the trackpad heuristics
  (fractional, < 48 px, rapid stream) all read as a two-finger swipe; even read as a wheel it zoomed 0.6 % per notch.
  `trackpad.ts › macWheelSteps` recognises that single-axis signature (y, or x for Shift + wheel) before the trackpad
  rules, and `wheelDelta` turns each notch into 100 px (at most 3 per event), like a Windows notch. Free-spinning and
  touch-surface mice (Magic Mouse) still send trackpad-like streams and behave as a trackpad. Browser zoom other than
  100 % in Chrome scales the deltas and defeats the signature.
- **Logitech (and other smooth) mouse wheels on macOS zoomed and tilted by turns**: they mix exact notch steps
  (4.000244 px, read as a wheel) with smooth in-between steps (read as a trackpad swipe, which orbits in 3D).
  `createWheelClassifier` now keeps one reading per gesture (events < 250 ms apart; only a diagonal step turns a wheel
  gesture into a trackpad swipe) and remembers the device seen last for sure, page-wide (a notch or line event =
  mouse; a pinch, Safari gesture or diagonal step = trackpad); straight up/down scrolls go with it. Only the first
  smooth steps before the page has ever seen a notch can still tilt. Settings → Scrolling (`prefs.scrollDevice`:
  Automatic / Mouse wheel / Trackpad, `setScrollDevice`) forces it, for mice that never send a notch (Logi Options+
  smooth scrolling). The guest viewer stays automatic.
- **Typing in a dialog field jumped to another field**: `Dialog` (components/Overlays.tsx) re-ran its focus effect
  whenever `onClose` changed, and callers pass a new arrow each render, so every keystroke that re-rendered the dialog
  focused `[data-autofocus]` again (the note body lost focus to the old title field). The effect now runs once per
  opening and reads `onClose` through a ref; keep it that way.
- **`npm test` may end with "Timeout calling onTaskUpdate"** (an unhandled vitest worker RPC timeout) while every test
  passes: it happens on a busy machine with or without changes. Check the "Test Files … passed" line.
- **Interface scale (`--ui-scale`, 0.94)**: the chrome is drawn smaller with CSS `zoom` on its top-level containers
  (list in components.css; `components/uiScale.ts` holds `UI_SCALE` and sets the variable). `zoom` scales an element's
  `left`/`top` and sizes too, and nested zoom multiplies, so: put new top-level panels, bars, dialogs and popups in the
  list, never their children; a popup placed at a screen position (pointer, `getBoundingClientRect`) sets it with
  `toUi(px)` and turns its own `offsetWidth`-style sizes into screen pixels with `fromUi`; pointer deltas that size a
  scaled panel (the library's width drag) go through `toUi`. The 2D plan, the 3D view and what is placed over them in
  screen pixels (note cards, drei `Html`, the guest plan) are never scaled: their pointer maths mixes measured sizes
  and screen rectangles. Change the scale in `uiScale.ts` and the `--ui-scale` fallback in tokens.css together.
- **Thumbnails rebuilding the scene's materials**: `sharedRegistry` serves the scene, library thumbnails
  (`thumbnailRenderer`, no project) and previews. `get(null, id)` resolves the catalogue definition; with one entry per
  id it re-applied that to the scene's material whenever the project had its own copy (edited colour, texture turned),
  so floors changed colour or plank direction while browsing furniture until the next project change or a reload.
  `get` now gives a no-project call its own `@catalog/<id>` entry when the id's entry holds another definition, and
  `sync` skips those. The scene's entry stays keyed by the id and is still updated in place (also when a catalogue
  material gets its project copy on the first edit). Tests in scene-3d/materialRegistry.test.ts.

## 17. Recipes

- **New tool**: implement `Tool` in `plan-2d/tools/`, register it in `PlanCanvas` and `ToolBridge3D` (if it works
  in 3D), add to `TOOLS` in `EditorShell` and `TOOL_SHORTCUTS`. Emit previews via `ToolOverlay` only.
- **New asset**: follow §12 "Asset rules": usually a pack file (`packs/README.md`) with `defineItem`; slot defaults
  must exist in the material catalogue; run `npx vitest run src/data/assets src/packs`, then `npm run thumbs`.
- **New material/pattern**: add to `catalog.ts`; new pattern ids must be implemented in `patterns.ts` (tests check).
- **New project setting**: add to `ProjectSettingsSchema` **with a default**, set it in `createEmptyProject`.
- **New export**: build from `Project` + `derivePlan` (+ `buildSheet`/builders); add a pane in `ExportPanel`;
  use `exportFilename` + `downloadBlob`. Anything that clones the live camera must clear its view offset.
- **New sample**: write a builder in its own file using commands and the helpers in `sampleHelpers.ts`
  (`wallAt`, `opening`, `placeFurniture`, `paintWallFacing`); add it to `SAMPLES` in `demoProject.ts`, and extend
  `samples.test.ts` (asset slot names must exist on the asset).
- **New floating panel**: add its selector to `components/layoutInsets.ts` so 2D fit and 3D framing avoid it.

## 18. Status & roadmap

Done and verified in the browser:
- Launcher: create, rename, duplicate, delete, import and export; three samples; repo-folder section; plan
  thumbnails for every card.
- 2D drafting: walls, curved walls, rooms, openings, split, measure, snapping, typed lengths, dimensions, two
  editor plan modes (`draft`, `furnished`), no-interface mode, and a start-up fit to the free canvas area.
- Inspector editing with validation.
- Materials with linked/override semantics.
- Furniture library: 270 built-in assets in 16 rooms (Sims-style room/type shelves), ~920 more in content packs in /packs
  (incl. houseplants with care guides, bathroom collection and Vietnam branded packs), colour variants with saved user
  variants
  (Halloween example), favourites, recents, search, drag and drop.
- 3D view: lighting, quality presets, wall display modes with clipped cutaway openings, saved views,
  walkthrough, guest view, and fitted framing beside panels.
- **3D editing**: drafting tools in 3D, ghost placement, transform gizmo.
- Exports: sheets, DXF, PNG, GLB, guest HTML, .neest and JSON, plus **path-traced renders**. The Export dialog
  opens instantly.
- Autosave in the browser; **Save (Ctrl+S / top-bar button) writes `projects/`**, with live on-disk updates.
- `start-neest.bat` (Windows), `start-neest.command` (macOS Finder) and `start-neest.sh` (macOS/Linux).
- **CC0 photo textures** with procedural fallback, photo/procedural switch in the material editor, richer
  procedural patterns, self-contained GLB/guest exports with embedded photo maps.
- **Orbit around the selection** in 3D: selecting furniture eases the orbit pivot to its centre
  (`SelectionPivot` in Scene3DView; camera stays put and turns to face it).
- Teal/brass palette.
- Four samples: a two-bedroom apartment, a 9 × 4.5 m studio, a 100 m² loft stress test and a 200 m² grand
  apartment stress test (10 rooms, ~210 items).

Next: broaden Playwright coverage (drawing, 3D editing, exports), mobile polish, and a Cloudflare sync backend
behind the storage seam (later).

Known limitations (also in README):
- Openings on curved walls follow the arc, but their frames are aligned to the local tangent.
- DXF dimensions are exploded lines/text (not DIMENSION entities).
- PDF uses flat floor colours.
- Fade/cutaway are view aids only.
- Room labels in 3D are sprites (not exported to GLB).
- The path tracer runs on the main thread (BVH build blocks briefly on large scenes).
- Repo sync exists only when served by the dev/preview server.

## 19. User requests log (this build)

1. Build the app from `_Prompt/prompt.md` (all phases).
2. "Allow full edit mode in 3D view … see placements in real time, sorta like the Sims" → 3D tool bridge, ghosts,
   gizmo.
3. "The local save folder should be inside the repo so other team members can load to test it" → repo
   `projects/` sync (done).
4. "Build and populate a 9m × 4.5m room as another sample" → `buildStudioProject` (done, tested).
5. "Add object transform and movement arrows for 3D view" → `TransformGizmo` (done).
6. "Allow ray-tracing in export" → path tracer in the Render dialog (done).
7. "Write a comprehensive knowledgebase file for other agents" → this file.
8. "Add a server launch bat file; changes should reflect in real time in the browser" → `start-neest.bat`, HMR +
   live repo-folder updates (done).
9. "Use this green (wall) and the shades as the app's accent colour" → teal/brass palette (done).
10. "The export panel must show up instantly" → dialog frame first, lazy panel (done).
11. "Generate a very complex studio, 100 m², to test stability" → `loftProject.ts` + `loft.test.ts` (done).
12. "Each project, even the repo ones, should have thumbnails" → on-demand thumbnails (done).
13. "Fit view to canvas at start" → inset-aware 2D fit and 3D framing with view offset (done).
14. "Analyze this repo and create a file to start the server quickly" → `start-neest.sh` + `start-neest.command` (macOS/Linux).
15. "Remove Present view" → removed `Present` (`plan:presentation`) tab from `EditorShell.tsx` and shortcut `3` from `useShortcuts.ts`.
16. "Make light-mode panels and UI less yellowish" → updated light-mode surface/canvas tokens in `tokens.css`, 2D light palettes in `palette.ts`, thumbnail backgrounds in `launcher.css`, and 3D default background/lighting to crisp neutral white and cool-grey tones.
17. "Rename Draft to Outline, Furnished to 2D" → updated `VIEW_OPTIONS` labels in `EditorShell.tsx` and `SHORTCUT_LIST` in `useShortcuts.ts`.
18. "Make eye icons consistent with other modern outlined icons" → replaced emoji `'👁'`/`'—'`, `'▸'` and `'★'` with outlined `Eye`/`EyeOff`, `ChevronRight` and `Star` SVG icons in `Inspector.tsx`, `ui.tsx` and `LibraryPanel.tsx`.
19. "Make active and selected states pop with a more vibrant green" → updated `--teal-*`/`--accent*`/`--selection*` tokens in `tokens.css` to emerald green and styled `.segmented button.on`, `.icon-btn.active`, `.chip.on`, `.build-card.on`, `.asset-card.on`, `.mat-cell.on`, `.mat-row.on`, and `.export-format.on` with mint-green soft backgrounds and emerald text/icons.
20. "Textures look fake: real photo textures from a free library, plus richer procedural ones" → CC0 photo sets
    (`npm run textures`), photo/procedural switch, procedural detail pass (done).
21. "Some of the shading looks very off" (streaky tinted velvet) → neutral variation maps in the fetch script (done).
22. "When an object is selected it should be the anchor point for orbit" → `SelectionPivot` (done).
23. "Allow sun diameter / diffuse light" → tried PCSS then VSM; "buggy, revert, revisit later" → reverted.
24. "Improve the furniture library: a lot more, more detailed, like the Sims" → room/type taxonomy and shelves,
    detail helpers, merged per-slot meshes, new rooms (kids, laundry, hobbies, outdoor) and 270 assets (done).
25. "Load external furniture packs (own procedural/bitmap textures), additional files, e.g. Halloween; dynamically
    loaded without refresh; one file per pack; show the source only on hover and in the item's info" → /packs (done).
26. "Doors and windows should still have designs to choose from … built in, not a pack" → `Opening.design`, 18 door
    and 12 window designs with SVG previews in the Inspector and the Door & window tool (done).
27. "When selecting material, open a full panel" → desktop finish panel docked beside the Inspector
    (`MaterialPanel`); picks apply and keep it open (done).
28. "The 3D view panel gets in the way; stash it somewhere easy to reopen" → hide button in the panel header,
    **View** toggle at the bottom of the 3D tool rail, `P` shortcut (`editorStore.viewPanelOpen`) (done). Follow-up
    "remove the chevron, the stash is enough" → desktop panel is always expanded; mobile keeps its collapse.
29. "Project panel toggle in the top bar, for all views, with more info and the plan thumbnail" → the Inspector's
    empty-selection **Project** panel (`ProjectSummary`) now shows in every workspace incl. Walk while
    `editorStore.projectPanelOpen`; top-bar toggle (`projectPanelShown`) also clears a selection / drawing tool
    that holds its place; adds the card thumbnail (`renderThumbnail`, redrawn 400 ms after changes), doors,
    windows, wall length, overall wall size and items by category (done).
30. "Middle mouse should drag in 3D" → middle-drag pans in select mode (was dolly; the wheel zooms) (done).
31. "More branded assets: TVs, washing machines and fridges" → packs `branded-tvs` (Samsung S95D/The Frame, LG C4/G4,
    Sony BRAVIA 8/9; screens show pack-pattern pictures), `branded-washers` (Bosch, Miele, LG, Samsung, LG WashTower) and
    `branded-fridges` (Samsung/LG side-by-side and French door, Bosch, Liebherr), 6 items each at published sizes with
    `brand` specs; shared `segmentText` seven-segment helper in parts.ts (done).
32. "Build a much more complex 200 m² apartment with a lot of decor to test it" → `grandApartmentProject.ts` (sample
    `grand`: 10 rooms ≈ 205 m², curved piano bay, chamfer, 28 openings, 208 items) + `grandApartment.test.ts` (done).
33. "Add a lot of detailed houseplants with clear plant info (placement, water, humidity, temperature, soil, size, pets,
    difficulty)" → `houseplants` pack (27 species: floor trees, mid-size, tabletop, hanging, in terracotta, ceramic,
    concrete, baskets, a plant stand and macramé), `PlantInfo` schema + `checkPlantInfo`, plant geometry kit, care
    block in the hover card and Inspector, plant search words (done).
34. "Shorter info for those plants" → compact care block (badges + five one-line rows); full notes behind "More care
    details" in the Inspector only (done).
35. "A lot more bathroom items, including branded" + "make sure branded packs are what we can find in VN" →
    `bathroom-collection` (25: vanities, corner basin, oval/alcove/corner baths, quadrant and grid showers, vòi xịt,
    instant heater, exhaust fan, mirrors, storage, accessories) and `branded-bathroom-vn` (TOTO MS885DE2, INAX
    AC-902VN, Caesar CD1338, American Standard Active 0955 + WF-1772, TOTO LT710CSR, Caesar L5225, GROHE Euphoria 310,
    Ariston SL2 20 RS) at sizes from Vietnamese retailer listings (done). Viglacera left out: no reliable published sizes.
36. "Check all branded packs and add more Vietnam-common stuff, incl. speakers and laptops" → existing branded packs
    kept (Miele, Liebherr and the US Bosch 800 Series are rare in Vietnam); new `branded-laptops` (MacBook Air M3,
    MacBook Pro 14 M4, Dell Inspiron 15 3530, ASUS Vivobook 15, Acer Nitro V 15, Lenovo LOQ 15), `branded-audio` (JBL
    Flip 6, Charge 5, PartyBox 110, Acnos Acoustic 3 karaoke, Marshall Stanmore III/Acton III, Samsung HW-Q600C bar +
    sub), `branded-climate-vn` (Daikin FTKB25XVMV, Panasonic XU9 indoor/outdoor, Panasonic F-409KB and F-60WWK fans,
    Xiaomi Air Purifier 4) and `branded-appliances-vn` (Electrolux EWF9024P5WB, Toshiba AW-M905BV, Panasonic
    NR-BX410WKVN, Toshiba RC-18NMFVN rice cooker, Sharp R-205VN, Karofi KAQ-U95 Pro) (done).
37. "A lot more materials for flooring, wallpaper, furniture, woods, paints, finishes; procedural and bitmap" → 17 new
    patterns, 16 new CC0 photo sets (`npm run textures`), ~100 materials (done).
38. "Colour variants under the name in the hover info, like the Sims; save your own; sensible per object; not for
    branded" → `variants.ts` themes per material family, swatches in the hover card and Inspector, placement in the
    chosen variant, saved user variants (done).
39. "Revise the plant system: all in one vegetation section; specific items with full data" → category/type `plants`
    ("Plants & flowers", 9 shelves), `PLANT_SPECIES` database (≈90 guides incl. cut/dried forms), every vegetation
    item moved there with a species guide and a description; generic Spider plant / Corn plant rebuilt (done).
40. "Index/generate thumbs for all materials and items" → `npm run thumbs` also writes `public/swatches` (fingerprint
    keyed, shared by look) and `swatchBackground` uses them; tests fail when a file is missing (done).
41. "Make sure other agents follow the asset structure" → §12 "Asset rules", AGENTS.md and packs/README.md, enforced by
    `assetRules.test.ts` (descriptions with a frozen legacy list, tags, shelves, brands, plants, thumbnails) (done).
42. "A tad denser library, or 3 levels" → Large / Medium / Small card size in the library header (done).
43. "Correctly sized humans (Asian first) in many poses with clothing variants" → `people` pack with the pose system;
    then "less mannequin-like, low poly but realistic, from the internet" → CC0 Quaternius characters baked into
    our poses (`npm run people`), shown via the new shipped-model path; procedural figure kept as fallback (done).
44. "Colour variants for doors and windows" + "all variants can be saved back" → opening finish sets with
    Save as variant (furniture, people outfits, doors and windows all save their own) (done).
45. "More detailed couches and sofas with variants" → `sofas` pack, 17 sofas (done).
46. "Model variants as separate assets (shelves with/without books, tables with/without tableware)" → `model-variants`
    pack, 27 versions listed next to their originals (`variantOf`) (done).
47. "A lot of kitchen counters incl. sinks" → `kitchen-counters` pack, 28 items (done).
48. "Grouping of placed items, saved to a Groups section; disable Alt; right-click menus incl. group/ungroup" → groups,
    Saved groups shelf, 2D/3D/library context menus, Alt and native-menu suppression (done).
49. "Picking a variant should enter place mode (keep the hover card)" (done).
50. "A Ceiling category that hides ceiling-attached objects but keeps their lighting" (done).
51. "Don't open the view settings automatically in 3D; merge the door/window tool settings into browsing" → view panel
    closed by default; design and finish under the Doors / Windows Build cards (done).
52. "More controls for curved walls, e.g. a curve between two perpendicular walls; a bigger round peak" → two-handle
    curves, Fit to joined walls, Circular arc, handle-length slider, tangent snapping; curve-tool preview no longer
    filled black (done).
53. "Two-sided material slots make no sense for a glass wall" → glass walls and railings show only glazing and frame
    finishes (done).
54. "Build some of the furniture in these photos" → `soft-modern-home` pack, 22 items (done).
55. "A lot more paintings: abstracts, real landscapes, animals, fetched from the internet" → `paintings` pack: 44
    public-domain works (Art Institute of Chicago CC0, Wikimedia Commons) at real size in three frame styles with
    frame variants; `npm run paintings` (tools/fetch-paintings.mjs) downloads them into public/art/ (credits in
    public/art/CREDITS.md) as square tiles rolled by half, so a canvas w × h with texture scale max(w, h) shows the
    painting exactly once (box faces are UV-mapped in metres about their centre). Sizes are fixed (done).
    Later joined by four tennis paintings (entry 173), 48 items in all.
56. "A lot more curtains, for doors and windows and big ones for full glass walls, in many colours and patterns" →
    `curtain-collection` pack: 25 items (wave, sheer, double track, pinch pleat, eyelet, tab top, café, Roman,
    pelmet drapes, cellular, door curtains, string curtain, sash, glass-wall sheers and pairs up to 12 m, vertical and
    panel blinds, plus floor-to-ceiling balcony sliding glass window/door with built-in double curtains), open/drawn
    versions via `variantOf`, 40+ fabrics and 11 printed patterns (done).
57. "Show in library" button in the Inspector header (replaces rotate) → opens the library on the item's card (done).
58. "Groups as the 3rd library tab with real thumbnails and normal placement" → saved groups are `savedgroup:<id>`
    assets (extra `getAsset` resolver), placed with the ghost and rotation like any item (done).
59. "A versioning system: several versions of the same layout in one project" → Layout options (§9) (done).
60. "When a new object is placed, keep it selected even if the click lands on another object" (done).
61. "Switching a wall to a railing and back leaves it half height" → `setWallStyle` remembers the full height (done).
62. "Too staged: add normal living items, food on the table, paintings" → `lived-in` pack (12 items: meals, shared
    dishes, mugs, open book, magazines, remote, chopping board, condiments, dish soap, sneakers, slippers, toiletries)
    (done).
63. "A lot of pre-built groups (bedroom setups, kitchens), named properly, with descriptions" → 39 ready-made groups
    on 9 shelves, group descriptions and the details dialog, content-based group names (done).
64. "A lot of L-shaped kitchen sets, including cupboards" → 14 generated L kitchens with base and wall cupboards,
    corner units, tall units, hoods and everyday items, in different finishes and both hands (done).
65. "Invisible walls so one room can have two floor finishes" → invisible room dividers (done).
66. "Adjust all walls of the same type together: thickness, height, other settings, materials" → Wall types (done).
67. "Pets stuff (2 lovebirds) incl. a modular cage like the photo, and lots for dogs and cats" → Pets category and
    pack; cage wires as a see-through texture (cutout patterns) (done).
68. "A lot of desks incl. L shapes, and chairs for them" → workspace pack, desk-setup groups (done).
69. "5 more 60LTN studio options with kitchen near the balcony, bed and sofa, cozy with a palette; lovebird cage,
    washer-dryer stack with the AC unit on top on the balcony; a shared desk with laptops for two" → options C–G and
    updates to A–G (done).
70. "Fill the shelves, racks, tables and desks with a lot more stuff; more detailed cabinets, wardrobes and shelves"
    → `styled-storage` pack (17 items with varied contents) and decor added to 60LTN options A–G (done).
71. "Allow a FOV setting for the camera" → View panel field of view (orbit and walkthrough) (done).
72. "Girl stuff: makeup table, makeup, sets of lotions and more" → `beauty` pack (21 items) (done).
73. "Randomize the filled assets, some look too repetitive" → per-part texture offsets (`Part.uv`) and varied shelf
    styling (done).
74. "Turn the filled version into a model variant system beside the colour variants, picked when browsing or after
    placing; contents must not affect outline or size; more than two models possible, unobtrusive" → model variants
    (§12) (done).
75. "A collection system, groups in the Furniture dropdown, shared between options" → collections (§12) (done).
76. "Make the AC outdoor units much more detailed" → Panasonic CU-XU9ZKH-8 rebuilt (fan, grille, coil, valves) (done).
77. "Let the wall win texture fights" → wall polygon offset (done). "The sink looks wrong" → sink bays stop below the
    bowl (done).
78. "More dynamic 3D loading animation; what takes so long" → staged loading screen, texture cap and batched uploads
    (done). "Keep the info card open when changing the model" (done).
79. "Move the theme into settings" → Settings → Appearance (the editor top bar no longer has it) (done).
80. "White items blend into the library background" → deeper thumbnail backdrop and a soft outline shadow (done).
81. "A lot more electronic appliances: Xiaomi standing fans, stick and robot vacuums, other home electronics" →
    `branded-home-electronics` pack (34 items at published sizes): Xiaomi Smart Standing Fan 2 / 2 Lite / 2 Pro and Smart
    Tower Fan; Dyson V15 Detect and V12 Detect Slim and Xiaomi G11 on wall docks, Dreame H12 Pro wet-dry on its base,
    Hitachi CV-SF16A canister; robots with docks (Xiaomi S10, Xiaomi X10+, Roborock S8 Pro Ultra, Ecovacs T30 Omni);
    Xiaomi Air Purifier 4 Lite / 4 Pro, Sharp KC-G40EV-W, Daikin MCK55TVM6, Dyson TP07, Xiaomi Humidifier 2 and
    Dehumidifier 22L; Xiaomi Space Heater S, FujiE OFR4411 radiator; Google Nest Audio / Mini / Hub, Apple HomePod mini /
    HomePod; Xiaomi AX3000T, TP-Link Archer AX73 and Deco X50; Xiaomi Kettle 2, Philips HD9252 and Xiaomi 6.5 L air
    fryers, Philips HR2041 blender. Branded items may now list the maker's own finishes as hand-made `variants`
    (Nest fabrics, HomePod colours, Roborock black/white, Dyson gold, TP07 black/nickel); no themes or saved variants (done).
    Pitfall: a pack `build()` that throws falls back to a plain box and still passes `npx vitest run src/packs`; look at
    the renders (the stick vacuums did this until a variable-order bug was fixed).
82. "Many more structure items, detailed and realistic" → `structures` pack (54 items; §12):
    - Columns: reeded classical, Tuscan, panelled pilaster, oak slat-clad, steel H, board-formed mushroom,
      marble with brass inlays, mirror-tiled, timber post and beam, downstand beam, ceiling joists, steel I-beam.
    - Built-ins: coffered and LED-cove tray ceilings, kitchen soffit with downlights, pipe riser boxing, L duct chase,
      window seat with bookcases, storage window seat, banquette, wardrobe wall, media wall, alcove cupboard, desk
      nook, raised platform with drawers, entryway bench.
    - Heating: chimney breast with log burner, linear electric fire, cast-iron radiator, double-panel radiator,
      radiator cover, wood stove with flue.
    - Partitions: half walls (oak cap, columns, spindles), archway, reeded-glass arched door, barn doors, breeze
      blocks (gạch thông gió), curved glass block, serpentine slats, arched cane panels.
    - Stairs & steps: straight, floating with glass, steel spine, L, U, spiral, loft ladder, alternating tread,
      split-level steps, bullnose steps, glass and spindle balustrades. All items are resizable and have finish
      variants (done).
    Pitfall: a `containParts` guard silently shrinks parts that leave the box, so the size checks pass while the
    geometry is wrong. Check a pack with the guard turned off (compare the output parts by identity) before relying on it.
83. "Fix the texture fighting in general, also in objects (Xiaomi Air Purifier 4 Pro top)" → per-mesh depth bias for
    walls, wall trim and item slots (§16), glass frames and railings stop at the faces of walls they meet, purifier
    grilles stand proud, a coplanar-faces asset rule (done).
84. "Moving objects is sluggish (only with the library open)" → the library re-rendered every card per move and its
    footprint cache (800) kept clearing: subscriptions narrowed, `LibraryPanel` memoised, cache 5000 (300–870 ms →
    ~35 ms per move in 60LTN). Wall-snapping items no longer stick to every wall in narrow rooms while moved
    (`WALL_HUG_MOVE` 8 cm) (done).
85. "Centring the camera on the selected object: a setting, off by default" → Settings → 3D view (done).
86. "Floor reflections by roughness, ultra only" → `floorReflections.tsx`: a half-resolution mirror pass of the
    scene in the floor plane; floors use reflective material copies that blend it by Fresnel × gloss and blur it with
    the mip level from roughness (none above 0.75) (done).
87. "More annotation dimensions (basic and detailed), Annotations under the overview, Items by category last, no wall
    types" → door & window widths, wall thickness and item sizes (`settings.dimensions.openings/thickness/objects`),
    shared `AnnotationToggles` in the Project panel and Project settings (done).
88. "Quality quick switch on hovering the View button" (portal flyout, above the panels) (done). "Shown ceilings must
    stop the sun" → ceilings cast shadows (done).
89. "Measure: the snapped end point loses its straight angle" → wall and face snaps land where the angle-constrained
    ray crosses them (`snapPoint`) (done). "Show the number of options on project cards" (done).
90. "Join two walls with a rounded corner" → select the two walls → Corner → Round corner (`roundCorner`: both walls
    cut back, a tangent circular-arc wall joins them, openings stay put, radius capped by the shorter wall) (done).
91. "Duplicating doors and windows should switch into placement mode" → Duplicate on an opening starts the door/window
    tool with `openingTemplate` (every setting of the original); the ghost and the inserted copy use it (done).
92. "An icon on any selection to close in and orbit around it" → Focus button in the Inspector header (`requestFocus`,
    `selectionBounds`): the plan centres and zooms in, 3D eases the orbit pivot and camera to it (done).
93. "Glass walls: full glass, top and bottom frames etc." → `wall.glassFrame`: framed, rails, bottom channel, top
    track, posts only, frameless (butt-jointed panes); single and multi-wall inspectors (done).
94. "Adjust the radius of a rounded corner" → Curve → Corner radius on the arc wall (`cornerArc`, `setCornerRadius`);
    the curve section was tidied (actions as icons, handles as a segmented choice, short hint) (done).
95. "Door/window placement is invisible in some areas" → the ghost was flush with the wall faces and lost the walls'
    depth bias; it now stands 12 mm proud (done).
96. "Gizmo for windows and doors: only arrows along the wall" → `OpeningGizmo` (edit3d.tsx): an arrow at each side
    slides the opening along its wall (curved walls too), clamped to where it fits; windows also get an up arrow for
    the sill height. A redesigned furniture gizmo was tried and dropped at the user's request: keep the arrows (done).
97. "Swap the two faces of a wall" → `swapWallFaces` (⇆ beside Reverse direction): side finishes and trims trade
    places, the wall keeps its direction (done).
98. "Revert an auto-rounded corner" → Curve → Sharp corner (`unroundCorner`) (done).
99. "Double-click an item: centre and close in" → double-clicking furniture, a door or a window (plan and 3D) selects it
    and focuses the camera (`requestFocus`); double-clicking a room still edits its name (done).
100. "Add AQUA dryers (common models in VN)" → `branded-washers`: AQH-V700FW (7 kg vented, white), AQH-V800H SS
     (8 kg vented, grey), AQH-V901K PS (9 kg vented, black), AQH-H900G PS (9 kg heat pump, silver), AQH-H1000J PS
     (10 kg heat pump, dark silver), at published sizes; `dryer()` adds the back vent or the tank drawer and condenser
     grille (done).
101. "Flipping sides of a sliding door changes nothing" → sliding doors now use swingSide (the face the sliding panel
     runs on) and hinge (the end it closes from; Inspector → Swap panels), in the plan and 3D alike (done).
102. "R while placing opens wall drawing; it should rotate" → the door/window tool (also after Duplicate) now takes R
     (flip the hinge end) and Shift+R (flip the side), with the leaf drawn in the ghost. For any item: the plan and the
     3D view each register the active tool's key handler and used to clear it unconditionally on cleanup, so after a
     view switch R could reach the global room shortcut; each now clears only its own handler, and the shortcut layer
     never starts the room tool while placing (it turns the item instead) (done).
103. "No quality menu on hover; a small chevron on the View button instead" → the chevron under View opens the quick
     quality menu (portal, closes on a choice, Esc or a press elsewhere) (done).
104. "Detailed full-height wardrobes meeting a 2.7 m ceiling, in many types" → `wardrobes-fullheight` pack (18 items,
     bedroom › Wardrobes; 2.7 m default, 2.3–3.2 m): shaker with top boxes and cornice, handleless push-to-open with a
     lit shadow-gap plinth, sliding mirror / oak-and-mirror three-panel / smoked glass (LED) / shoji, panelled bi-fold,
     reeded oak with leather pulls, rattan cane (own cut-out cane pattern), lit glass-front walk-in, open system, L corner,
     over-bed bridge, walnut drawer bank, lit dressing-mirror niche, loft steel and glass, VN melamine MDF with aluminium
     profile handles and VN acrylic gloss with rounded open end shelves. 3 mm reveals, flush scribed end panels, recessed
     kickers, ceiling scribes, top boxes once the doors would pass ~2.3 m (sliding: above 2.85 m). Models: Filled/Empty
     where the interior shows, Closed/Open (one door slid across; the hidden door slots come back as props) for opaque
     sliding ones, Styled/Bare for the acrylic end shelves. Finish variants on every item (done).
105. "Many more detailed outdoor AC units in varied sizes, VN brands, a wall bracket and a rooftop stand" → the
     Panasonic CU-XU9ZKH-8 builder became `condenser()` in `packs/_ac-outdoor-kit.ts` (not a pack: `_` files are
     skipped; the packs import it and copy `AC_PATTERNS`/`AC_MATERIALS`). Layouts: `split` (front fan, coil on the left
     and back behind wire guards, valve cover with copper flare valves, caps and service port, insulated pipe run,
     rails with anchor slots on rubber pads, drain socket, black rating plates with printed lines) and `cabinet`
     (side-discharge mini-VRF: service column on the front right, valves out of the front, base frame with forklift
     openings); one or two stacked fans in real round holes in the front panel (strips plus corner prisms), each with a
     shallow charcoal bell-mouth (closed lathe loop), swept blades whose pitch twists root to tip (two prism panels each,
     `zxEuler`), hub, motor on a bracket, a dark partition, floor and ceiling, and the coil visible behind; guards `rings`/`spiral`/`radial`/`hbars`/`diamond`/`grid`/`louvre`;
     plain, louvred, blue-fin and gold-fin coils. New `branded-ac-outdoor-vn` (18 units at published W × H × D:
     Daikin RKB25/RKF50/RKY50, 4MKM80 and 5MKM100 multi, Panasonic XU12/N24, LG V10API1, Casper
     GC-09IS35, Mitsubishi Electric MUY-JY50 and twin-fan PUMY-P125VKM, Samsung AR13CY and twin-fan DVM S
     Eco, Toshiba H10C4, Gree GWC09PB, Nagakawa NIS-C09R2H10, Sharp AH-X9XEW, MHI SRC25ZSS-W5) and
     `ac-outdoor-units` (resizable 9k/12k/18k/24k, twin-fan multi, twin side-discharge VRF with casing and
     coil finish variants, a window AC via `windowUnit()`, `wallBracket()` and `rooftopStand()`). All in outdoor ›
     Air conditioning (was Climate until 2026-10-21); the XU9 left `legacyCoplanar.json`. Near-identical units were dropped before shipping (LG V13API1,
     Panasonic XU24, Mitsubishi JY25, Samsung AR10TY, Funiki HSC09TMU, the generic single-fan side-discharge unit) (done).
106. "Why does the 3D view reload the textures each time?" → leaving 3D unmounted the canvas and its WebGL context;
    the desktop 3D view is now kept mounted, hidden and paused (`EditorShell` `mount3d`, `Scene3DView active`) (done).
107. "Shift while moving keeps the move on a straight line (one axis), like Figma/SketchUp" → Shift-drag axis lock in
     the 2D select tool (items, walls, multi-selections), the 3D body drag and the gizmo's centre disc; snapping and
     Alt still apply along the line; status-bar "Locked to X axis" plus a guide line in 2D and 3D; Shift-click
     selection unchanged; listed in the shortcuts (`axisLock.ts` + tests) (done).
108. "More detailed couches and L-shaped desks" → `packs/couches.pack.ts` (18, living › Sofas & loveseats, the two
     sofa beds in Daybeds & sofa beds) and `packs/l-desks.pack.ts` (12, office › Desks). Couches are built from modules
     (straight run, corner seat, return, chaise) with arms/backs/seams per side: piped (welted) seat and back cushions,
     leaning back cushions with optional buttons, tight/tufted/channel/pillow/camel backs, track, rolled (pleated scroll
     fronts with welt rings), English, tuxedo, cloud and wood-capped arms, tapered/splayed/turned/bun/cabriole/block/cone
     legs, wood rail, oak base, plinth, skirt with kick pleats. Items: piped track-arm 3- and 2-seat, rolled-arm
     Chesterfield, mid-century on a walnut rail, 4-module cloud, L corner, chaise and U sectionals (right/left versions
     mirrored, `variantOf`), click-clack and pull-out sleeper sofa beds, camelback with show wood, tufted tuxedo, curved
     four-seat (wedge prism cushions), slipcovered linen, Japandi on an oak base. Desks, each with return left and return
     right (`variantOf`): steel-frame oak, gaming with riser and RGB (glows), executive with pedestal and leather inlay,
     dual-motor standing (three-stage columns, keypad shows the height), compact corner with a 45° inner corner, built-in
     with a bookcase tower and wall shelves. Finish variants on every item (done).
109. "Another model of the wardrobe with study desk without the desk section, as a separate model" → new item
     `wardrobe-study:wardrobe-shelf-tower-niche` (not a `variantOf` version, its own card): the same wall without the desk,
     63 cm deep (the desk changes the outline, so it cannot be a model of the original); `buildWall(size, desk)` is
     shared (done). While shipping thumbnails: `renderSwatchesForExport` preloaded only `swatch` maps, so pack bitmap
     sets (paintings, halloween: colour map only) lost their swatch files whenever `npm run thumbs` rendered few items
     (the colour maps had not been loaded by item renders); it now also preloads `color` for sets without a swatch map.
110. "Add a lot more bed options, those often used in studio, modern apartments" + "add a big set of compact living
     furnitures as well" → `packs/studio-beds.pack.ts` (22 beds, new beds shelf "Wall beds") and
     `packs/compact-living.pack.ts` (32 space-saving pieces), seven ready-made groups on a new "Studio setups" shelf,
     shipped thumbnails (done).
111. "Revise the entire color variant system for all assets … a full black palette for a bed set … tailor each variant
     set to the object so it makes sense in real life and is aesthetically pleasing; don't touch custom variants" →
     generated variants rebuilt as curated looks per kind of object (`variantLooks.ts`): slot roles, archetypes, tones
     resolved per material kind, lead-role and naming rules, natural-wood and fixed-prop protection, 13 new palette
     materials; hand-made `variants` and users' saved variants untouched; new tests in `variants.test.ts` (done).
112. "Find on the internet and add more PBR textures (not generative)" → 30 new CC0 scanned sets, all 1K (Poly Haven
     scans; ambientCG photogrammetry/photo-approximated only, checked by `creationMethod`): veneers (rosewood, sapele,
     teak, smoked/black walnut, white oak, maple, smoked oak), oak and laminate planks, Japanese cedar cladding, woven
     bamboo, cloudy and polished plaster, white stucco, terracotta/granite/stone floor tiles, rounded mosaic, speckled
     aggregate, rough linen, corduroy, jacquard, herringbone wool, terry, waffle cotton, teddy fleece, hessian, suede,
     woven sisal. They give photo textures to ~30 materials that only had procedural ones (limewash, Venetian,
     tadelakt, exotic woods, terracotta tile, quartz, linen/velvet/corduroy/damask colours, leathers, suede, sisal;
     teak moved off the cherry photo) and to 15 new materials (stucco, white oak, maple, smoked oak, cedar planks,
     woven bamboo, laminate floor, granite/stone/mosaic tiles, herringbone wool, teddy, terry, waffle, hessian).
     43 MB of 60 MB used (done).
113. "I want the plants in this app to look realistic, replace their textures with organic ones" → 7 scanned CC0
     sets: `leaf-blade` (a real leaf's veins cut into a midrib-on-edge tile by the new `tile` step in fetch-textures),
     potting soil, moss, furrowed/scaly/smooth bark, small pebbles. Pack materials got a `photo` field for shared
     sets; 46 materials in houseplants/indoor-plants/decorative-plants now use them (broad net-veined leaves, trunks,
     soil, moss, gravel). Ferns, strap/parallel-veined leaves, succulents, cacti, variegated leaves and petals keep
     their procedural patterns. Built-in `plant-leaf*` and `plant-soil` map to the leaf and soil sets. Fixed squashed
     cylinder-cap UVs (streaky soil). 48 MB of 60 MB used (done).
114. "Replace the older photo sets that are actually Substance-procedural with real scans, keeping look and set ids"
     → 18 of the 38 procedural ambientCG sets swapped for Poly Haven scans or ambientCG photogrammetry/approximated/
     multi-angle sets (oak planks, wide boards, herringbone, dark oak, ash, plywood, large porcelain, square mosaic, hex,
     beige marble, terrazzo, matte plaster, painted and red brick, textured wallpaper, linen, cotton, smooth leather),
     set ids kept. Older projects get the new real tile size via `PHOTO_SCALE_UPDATES` in `migrateProject`. The other
     20 stay procedural because no scan matches their layout or look (list in §12). Still 48 MB of 60 MB (done).
115. "Look at Vietnamese apartment photos, add more modern Vietnamese stuff" → looked at ~70 photos (Archdaily
     Hanoi/Saigon apartments, renovated condos and a tập thể flat in Vietnamese news); new `modern-vietnamese` pack with
     the 10 pieces that kept showing up and were missing: altar cabinet with gilded lotus backdrop, wall-hung altar
     shelf, Thần Tài shrine, zebra blind, iron window grille, balcony safety cables, CNC coin-lattice partition,
     lotus-leaf pendant, backlit wall disc, tear-off block calendar (done).
116. "Full Mac trackpad navigation support, including rotating the camera" → `src/components/trackpad.ts`
     (`createWheelClassifier`, `attachSafariGesture`) and `src/features/scene-3d/trackpadOrbit.ts`
     (`attachTrackpadOrbit`, `orbitCamera`, `panCamera`, `dollyCamera`):
     - **2D plan (`PlanCanvas`)**: two-finger swipe pans in X/Y (Shift locks to the dominant axis); two-finger pinch
       (`ctrlKey` wheel or Safari `gesturechange`) and `Cmd`/`Option` + scroll zoom around the pointer; physical mouse
       wheels still zoom.
     - **3D orbit (`Scene3DView`, `GuestPage`, `guest-viewer`)**: two-finger swipe orbits (rotates) the camera smoothly;
       `Shift`/`Cmd`/`Space` + two-finger swipe pans; two-finger pinch or `Option` + scroll (or physical mouse wheel)
       dollies/zooms smoothly; Safari two-finger twist orbits horizontally; `Space` + 1-finger drag pans and
       `Alt`/`Cmd` + 1-finger drag orbits even while a 3D drafting tool is active; the `Pan (H)` tool and unmodified
       arrow/`+`/`-` keys (when nothing is selected) also work in 3D.
     - **Walkthrough (`WalkControls`, `guest-viewer`)**: two-finger swipe or 1-finger drag (without pointer lock) looks
       around; pinch or `Shift` + two-finger swipe walks/strafes with collision detection.
     - **3D object preview (`objectPreview`)**: two-finger swipe rotates the model, pinch zooms (done).
117. "What type of object would we add to achieve these (rounded portals)" + "Build it, a lot of types, make sure it
     can be resized" → `packs/portal-frames.pack.ts` (16 portal frames, new structure shelf "Portals & arches").
     Then "add new items that you see here (11 photos), skip the ones we already had" + "make them detailed and use
     real textures" → `curved-builtins` (14), `soft-curve-kitchen` (9) and `soft-curve-furniture` (11) packs, real
     scans for tatami (Poly Haven) and beige terrazzo (ambientCG), vertical stacked tile materials, and nine
     ready-made groups on a new "Curves & arches" shelf recreating the photos (done).
118. "Go through all items and make sure they belong to the right groups" → audited all 1,249 items (room, type,
     shelf); moved 77: built-in furniture to its own kind's shelf, AC units to a new "Air conditioning" shelf, beams and
     ceilings to "Beams & ceilings", bathroom/laundry cabinets to "Bathroom & laundry storage", bikes and scooters to
     "Bikes & scooters", plus single fixes (parasol, aquarium, goldfish bowl, altars, tableware props, desk props, floor
     cushion, kitchen racks, laundry rooms). Checked the 60LTN project (8 options, 843 objects) loads and builds (done).
119. "Check the entire library for correct 2D outlines, without making them too complicated (the WalkingPad is wrong)" →
     reviewed all 1,249 plan symbols beside their 3D thumbnails; fixed ~40 that drew only a side panel, rail, post or
     one lobe (styled-storage shelves and wardrobes, WalkingPad, arcade, bunk/loft beds and cot, ladders, cages, trolley,
     mirror, radiator, fire, pumpkins, crates, caddy, kneeling chair, tripod lamp), and overhead items now outline their
     full extent (done).
120. "Review and remove items that look too much like each other" → scored every same-type pair by thumbnail silhouette,
     colour, size and name, reviewed ~340 pairs by eye, removed 31 true duplicates (chesterfields, tuxedo/camelback/
     mid-century/track-arm sofas, chaise sectionals, kitchen-counters base and sink units that matched kitchen ones,
     oven tower, vitrine, over-toilet shelf, built-in wardrobe wall, styled bookcase and ladder shelf, desk hutch,
     Hollywood vanity, Xiaomi fan Lite/Pro, Dyson V12, AQUA dryers V800H/V901K/H1000J, MacBook Air, generic 12k/18k
     AC units). Each redirects in `RETIRED_MODEL_ITEMS` (`keepModel` keeps the placed model); kept generic vs real
     branded pairs and size presets (Double/Queen/King) on purpose. 60LTN and Ngan's project migrate cleanly (done).
121. "Go through everything to see which library items can be converted into a branded one, common in VN" → 35 real
     products (researched on VN retailer and maker pages, published sizes and specs in `brand`): kitchen/laundry in
     `branded-appliances-vn` (Hafele hood, Philips pressure cooker and steamer, Panasonic oven, AQUA mini fridge, Sanaky
     chest freezer, Kangaroo dispenser, De'Longhi Dedica), fans in `branded-climate-vn` (Kangaroo air cooler, Senko box
     fan, Panasonic exhaust and ceiling fans, Midea stand fan), `branded-bathroom-vn` (American Standard squat pan, TOTO
     pedestal basin, Panasonic instant heater, Caesar bathtub, INAX wall-hung toilet), new `branded-tech-vn` (Canon
     LBP2900, Samsung S24C310, PS5 Slim, Epson EB-E01, Dell Vostro 3020, Sihoo M57, Hòa Phát TU4F), `branded-music`
     (Yamaha U1J, C3X, PSR-E383, F310, Roland TD-07KV), `branded-vehicles-vn` (Honda Vision 2025, Thống Nhất New 26)
     and `branded-lighting-vn` (Rạng Đông AT04, P06 panel, LN12N). 30 generics retired into them (`RETIRED_MODEL_ITEMS`
     with `size`: placed items take the real size); kept generics that are sets or vary in size (bathtub, flush ceiling
     light, downlight, squat toilet with cistern, instant heater with shower rail). Groups and samples point at the
     branded ids; grandApartment.test loads packs (done).
122. "Add a callout system: a floating callout pointing to an object, area, region or any coordinate, showing the
     object info, a drafted note with basic formatting and links (editing in a pop-up), correct in 2D and 3D,
     toggleable, in the exports" → callouts (§10 Callouts): tool K, pop-up editor, plan + 3D rendering, layer and
     per-callout visibility, sheets/PDF (live links)/PNG/DXF/3D renders/guest HTML. The sample apartment has four demo
     callouts (sofa, living room, kitchen refit area, extractor fan spot). 60LTN and Ngan's load unchanged (done).
123. "The mouse wheel zoom is very slow now" (Firefox) → the trackpad classifier reads `deltaMode` first, so Firefox
     reports a wheel notch as 3 lines; `wheelDelta` (trackpad.ts) converts line/page deltas to pixels in the plan,
     3D orbit, walk mode, item preview and guest viewer (done). A Windows-only "middle-drag orbits" change was tried
     and reverted at the user's request: middle-drag pans, as before.
124. "Rename callouts to Notes; add notes from the right-click menu; edit the note and line/dot style; selecting an item
     with a note offers to edit it" → Notes (§10): interface rename, menu entries, style fields and More options in a
     tidied editor, a note icon in the panel header in place of the collapse button (done).
125. "Make sure every item in this app has a description" → 454 descriptions written from each item's build, slots
     and brand data into `itemDescriptions.json`; the asset rule now requires a description on every item and
     `legacyNoDescription.json` is gone (done).
126. "In 3D, a setting for how notes are placed (close, further, avoid the structure); don't let notes overlap when
     space allows; more vibrant colours; hide notes whose subject is out of view; remove an item's notes with the
     item" → screen-space note layout (§10 Notes), Note placement in the 3D view panel, eight vivid colours (done).
127. "Add a price to library items: what it costs in Vietnam, in VND; research real prices for branded items,
     estimate generic ones, skip filler items like a mid-dinner dish; show it under the colour swatches" →
     `AssetDefinition.price` + `itemPrices.json` (§12 asset rule 12): 1097 of 1184 items priced, 120 of 137 branded
     items at their researched VN listed price with the source page, 17 branded estimates, 87 props and building parts
     without a price (people not counted); the info card shows it under the swatch caption (done).

128. "Replace generic items that should have been branded (like the TV) and remove the generic ones; not all items"
     → 28 generic appliances and electronics retired into the branded product of the same form, with the product's
     real size (`RETIRED_MODEL_ITEMS`): wall and stand TVs, soundbar, dishwasher, stick and robot vacuums, washing
     machine, washer-dryer stack, fridge, French-door and side-by-side fridges, microwave, kettle, air fryer, blender,
     rice cooker, wall AC and two outdoor units, air purifier, dehumidifier, tower fan, oil heater, laptop, router,
     smart speaker, toilet, ergonomic mesh chair. Kept generic: items with no branded match (treadmill, tumble dryer,
     ceramic heater, floor speaker), built-in kitchen units, and the ones kept on purpose before (flush ceiling
     light, downlight set, bathtub, squat toilet, instant heater with shower rail). Samples and ready groups use the
     branded ids; loft.test now loads the packs (done).
129. "Outline the object (even through walls) when its note is selected, different from it being selected" → a second
     OutlinePass in PostEffects (amber, pulsing, hidden edges shown) for the items selected notes point at (done).
130. "Build this arched structure to box a corner bedroom; resizing must not change the curve radius" + "add a kính lấy
     sáng" + "same thickness as an interior wall" → portal-frames 1.1: `arched-partition-wall` and
     `corner-bedroom-enclosure` (two arched faces in an L meeting at a corner pier, 12 cm walls, fixed 45 cm arch
     radius, stepped soffit; models Open / Glass side / Glass side-light / Curtain; the side-light is a fixed reeded
     pane beside the pier up into the arch). PortalSpec gained `legL`/`legR`; `quarterTurn` turns a face built
     along x onto the z side (done).
131. "Per-axis resizing on the gizmo, tied to the arrows" + "more vibrant colours" + "tooltips" + "scale icon too easy
     to confuse with the ring" + "move icon in the middle" + "rotation for groups" → TransformGizmo: a two-headed
     resize arrow on each move arrow's line just behind it (X/Z → width or depth, whichever lines up; up arrow →
     height; one face moves, Alt from the centre, 1 cm steps, item limits), vivid opaque colours, hover tooltips,
     the scale tile outside the ring, a four-way move icon, and the ring for multi-selections turning them about
     their centre (15° steps, Alt free) (done).
132. "Add wood lining to the arches' curves" + a sketch moving the side arch → PortalSpec `liningIn`: a 3 cm timber band
     inside the opening from foot to foot, 4 mm proud of each face (slot `lining`, light oak; walnut and painted
     variants); glass and curtain fit inside it. The enclosure's side arch now sits by the corner with the solid
     stretch at the back wall (done).
133. "Add a layer system: just for items management (show/hide/select all etc.), not a real depth layer; leave the
     icon here (top-right toolbar)" → `Project.itemLayers` + `PlacedObject.layerId` + `layers.unassigned`, commands and
     `isObjectHidden`/`isObjectLocked` helpers used everywhere hidden/locked items are skipped (2D, hit-testing, 3D,
     lights, exports, thumbnails, guest, walk), the Layers panel from a top-bar icon (Shift+L), an Inspector Layer field
     and right-click "Move to …" entries; tests in `itemLayers.test.ts` (done).
134. "Add more types of glass doors, including full-glass doors (single and sliding)" → seven door designs: frameless
     glass clear/frosted/fluted (patch fittings + ladder pull on swing kinds, head track with one fixed pane on
     sliding, clamp plates on barn, pocket and pivot variants), slim black frame, black fluted, patio aluminium and
     frosted lite; metal door finish sets; thin glass plan symbols; picker thumbnails with fittings; tests in
     `openings.test.ts`, `symbols.test.ts`, `openingDesigns.test.ts` (done).
135. "mousewheel = walking/flying speed" → in the walkthrough the physical mouse wheel no longer nudges forward; each
     notch makes walking (or flying, kept separately) √2 faster or slower, shown in the walk HUD and the guest viewer's
     hint (`domain/walkthrough/speed.ts`, tests in `speed.test.ts`) (done).
134. "Add a lot more stools" → packs/stools.pack.ts (35): bar/counter (gas-lift swivel, low-back walnut, hairpin,
     sheet-steel bar + low, cross-braced oak, channel-tufted velvet, rattan, tractor seat, bentwood cane, Shaker tape),
     Vietnamese (ghế nhựa đỏ, tall round plastic, đôn gỗ, đôn sứ, ghế tre, ghế băng), studio (round piano stool, lab
     stool on castors, wobble, box stool, folding step stool) and low stools (milking, spool, kids' step, mushroom, tree
     stump, Japanese, cork, butterfly, camp, tulip, skirted vanity, X-frame, tufted footstool); estimated VND prices (done).

136. "Add a lot more mats" (both mat items and materials) → `packs/mats.pack.ts`: 35 mats (door and entrance, bath,
     kitchen and laundry, play and kids, fitness, tatami, chiếu cói / chiếu trúc / chiếu mây, prayer rug, office chair mat,
     pet and outdoor mats) with their own patterns and materials and VND estimates in itemPrices.json; 113 new materials
     and 18 CC0 scanned sets (see §12) (done).

137. "Add more settings for the guest walkthrough; make sure the HTML contains everything needed" + "it must support 2D
     views, fly through, some quality setting, hiding some view items (like ceiling etc), layer system, and show the
     overview info" + "add loading, mobile support, full screen; indicate which are buttons and which are toggles" →
     `project.guest` settings and the grouped Export pane (Welcome, Views & tour, Walkthrough, What guests see, Light &
     quality, File, live size estimate); the viewer and the in-app Guest view gained the 2D plan, fly, tour, Overview and
     View panels (item layers, walls, ceilings, notes, room names, quality, shadows), full screen, the loading screen,
     a phone layout and switch-style toggles. The HTML now carries lamp lights, item layers, normal/roughness maps,
     cut walls, plan SVG and overview numbers; geometry is indexed and the model gzipped (sample flat 45 → 14 MB).
     Note cards in exported files were invisible before (fixed). Tests in `guestExport.test.ts` (done).
138. "items alignment" (right-click menu: "Move to …" rows indented past the others) → menus with choice rows give every
     row the same left gutter and draw the check mark in it (`ContextMenu.tsx` `has-checks`, `components.css`) (done).
139. "Add an extensive electronic and plumbing system … one single system … in the left menu … X-ray mode where only the
     wiring/pipes/items that require them are shown … icons for water input, electronic and drainage on the library …
     inside walls and floor, drainage floor only … very robust" + "some extra items, not too detailed (no valves, U-turn,
     T-turn)" + "end-point connections to compatible items as dashed lines … add, remove, automatically connected in
     proximity" + "no need to make the wiring/piping real 3D, just lines" + "don't show in thumbnails, just on the hover
     cards, smaller / sleeker icons" → Services mode (§10 "Services"): 14 point kinds, runs, automatic item connections
     with disconnect / connect-to, Add missing points, chained routing, X-ray 2D and 3D, needs for 344 library items
     (`itemServices.json`), Inspector sections, `services.test.ts` (done).
140. "Auto-add that to the 60LTN project, matching all my current placement" → every layout option got a panel by the
     entrance, a water riser and soil stack by the toilet, a point for every item need (nearby items share sockets; one
     appliance outlet per heavy appliance) and chained runs; all needs met (done).
141. "Animate the dashed lines with the correct direction depending on type, and smaller dashes" + "add master waste outlet,
     master power in (CB) and master water in … they should look a bit different" + "rename those 3 more correctly" →
     flowing connection dashes (supply into the item, drainage out); the three sources became the Mains row (Power in,
     Water in, Waste out; asked for shorter, more intuitive names) with hexagon markers (done).
142. "Lock placement of these items. They can't be placed in the middle of nowhere" → points only in a wall facing a room or
     on a room's floor or ceiling; no automatic floor fallback; drags and Inspector host/kind changes keep to it (done).
143. "Removing a connected socket orphans the wiring" → deleting a point deletes its runs and re-links the rest of the
     chain; a loose-runs notice in the panel (done).
144. "Allow repositioning those items in 3D view" + "it should have a small gizmo instead of just hold and drag" → the
     services point gizmo in 3D; Add missing points no longer stacks two sockets on one spot (done).
145. "Thêm tính năng mirrored (Flip) vào khi click chuột phải sau phần 90 độ của 1 vật thể" → `mirrorObjects`
     (`entities.ts`) + `mirrorSelection` (`actions.ts`), `Flip (mirror)` right after `Rotate 90°` in the shared 2D/3D
     right-click menu (`contextMenu.ts`), and a `Flip` button in `MultiInspector`; tests in `groups.test.ts` and
     `contextMenu.test.ts` (done).
146. "Phần furniture thêm category vào bên trái và tự phân loại thành category chính … Một item có thể thuộc 2 hoặc nhiều
     category … chia thành 2 nhóm bên trên là xếp theo loại phòng, nhóm dưới là theo đồ đạc" → two-column Furniture
     tab with a left category sidebar (`By room` above `By item`, plus `All items`, `Recent`, `Groups` and `Collections`),
     automatic multi-category classification (`src/data/assets/furnitureCategories.ts`), live filtered counts and VN
     tooltips/search terms; tests in `furnitureCategories.test.ts` and `LibraryPanel.test.tsx` (done).
147. "Sửa icon này thành icon X" + "Dựng cho tôi bàn chữ L này 3D … dùng chân bàn thay vì gắn vào tường, thêm vào thư viện"
     + "bỏ màu xanh bơ đi, giữ lại các màu còn lại" → swapped the library close icon to `X` (`LibraryPanel.tsx`); added
     `l-desks:soft-curve-avocado-l-desk-left` and `-right` + `lacquer-butter` in `packs/l-desks.pack.ts` (default Sage
     green plus Cream lacquer, Buttercream, Dusty pink and Oak & warm white; rounded outer corners, smooth concave inner
     corner, flush scalloped wave-pull drawers on both wings, and three freestanding rounded floor legs; `AssetSpec` now
     accepts `price` and `services`) (done).
148. "Tương tự tạo bàn ăn 3D này, 1 mặt sát tường, không cần ghế" → added `soft-curve-furniture:wall-peninsula-bead-table`
     in `packs/soft-curve-furniture.pack.ts` (`wallSnap: true`, flat wall back `-z` with rounded-bottom wall support panel,
     rounded front corners, and a white `lathe` turned pedestal leg with a central bead orb and flared upper cone; default
     Sage green & satin white plus 6 pastel/wood/marble finishes) (done).
145. "Connections it is" (rename Services) + "in the item details panel, leave Connections way below, above More but under
     Finishes" → every visible label says Connections; the item's Connections section sits between Finishes and More (done).
146. "How do we deal with this long text" (rail label) + "allow me to collapse the categories so only icons are shown" +
     "allow materials to have the same categories panel" + "allow grid view for materials and use it by default" + "context
     menu: long item names make it too wide, just truncate" + "allow locating an object in library in context menu" → rail
     label **Connect** (tooltip and panel keep Connections); `library/CategoryRail.tsx` (shared sidebar, toggle at its top folds
     it to icons, pref `libraryRailCollapsed`, desktop only); Materials tab uses it (This project, Favourites, All, then each
     type) beside a swatch grid (pref `materialView`, grid by default; the header button switches grid/list there); context
     menus cap at 340 px with ellipsis (full label on hover); right-click an item → **Show in library** (`showInLibrary` in
     `plan-2d/contextMenu.ts`, also the Inspector button; it leaves Connections) (done).
147. "Allow this object (portal on a half wall) to have another model variant with the table extruding further inwards,
     to make a compact dining table" → models **Dining ledge** / **Ledge, other side**: the cap becomes one oak top reaching
     40 cm past a face at bar height (1.0 m) with a slim black leg. New model field `reach: { front?, back? }`: such props may
     extend past the item's depth and draw in the plan (`withModel`, `describeAssetChecks` allow it) (done).
148. "Add a model variant so this portal can have a lining" → half-wall portal models **Half wall / Dining ledge / Ledge,
     other side, oak lining** (`halfWallLining`: lining round the opening down to the half wall's top; slot "Opening lining").
     "Hover tooltip should be instant" → the collapsed category rail shows its own tooltip at once (`CategoryRail`). Layer
     and Model back one above the other, the Model label and picker on one line (done).
149. "Combine these 2 objects and round the corner" + "same radius" → **Corner portal with half wall and dining ledge**
     (`corner-portal-half-wall`): the half-wall run (ledge inside the L by default; models: ledge outside, plain cap) and an
     oak-lined leg run joined by a curved soffit, centre-line radius 0.28 m like a rounded 10 cm wall corner, lining all
     round. Run B is built along x, mirrored (`mirrorX`) and turned (`quarterTurn`). 60LTN "Danh's option 3": the two
     portals replaced by it, lined up with them (done).
150. "Add a lot more stools to fit this style of seating" (reference photos) + "a lot more trash bins" → counter-stools
     pack (42) and bins pack (36) (done).
151. "Add a variant without the table as an open portal, the lining all the way down" → corner portal model **Open
     portal** (a model with its own `build`, new `AssetModelVariant.build`). Model list in the Inspector floats and keeps
     names on one line (done).
152. Shopee link + "alt link: uforuhome.com … 16L rolling trash can, add all variants" → `packs/branded-household.pack.ts`:
     **UFORU 16L slim rolling trash can** (model DB1513; 360 × 235 × 675 mm with wheels; colours Cream White DB1513-1,
     Green -2, Red -3, Brown/White -9 with the pack's own polypropylene finishes). Read through Claude in Chrome (the store
     rate-limits fetches). No VN listed price could be read: estimate from the Korean Coupang listing, listed in
     `BRANDED_ESTIMATES` (done).
153. "Add a variant so there's a wall on this side … a rack with some clothes hanging" + "the wall and opening should be
     swapped" → wardrobe-study items (with and without desk), model **Closed front, hanging rail**: the corner niche closed
     at the front by a wall following the rounded corner (white outside, oak inside), open only on the side, with a
     brass rail along that side, wooden hangers and five garments (`closedNiche`) (done).
154. "Reduce the niche (tower) to just 0.3 m so the wardrobe can be wider; use the top shelf as a niche as well and the
     bottom one as a cabinet" → "Wardrobe with oak shelf tower & corner niche": a 30 cm tower (`layout` tw), its top an
     open LED-lit niche, its base a cabinet with an oak door and brass knob; the desk version is unchanged (done).
155. "Tạo hình 3D cái bàn này để tôi có thể ghép vào những loại tủ khác nhau, cho phép chỉnh chiều rộng chiều cao" → added
     `wardrobe-study:modular-waterfall-cabinet-desk` in `packs/wardrobe-study.pack.ts` (`resizable: { w: true, d: true, h: true }`,
     `0.45–2.5 × 0.35–0.95 × 0.42–1.15 m`): flat butt-joint left end (`-x`) to pair flush against any cabinet/wardrobe (or
     `Flip` to pair on `+x`), `35 mm` top slab with lengthwise oak grain flowing through a 24-step `R = 80 mm` curved waterfall
     bend into a full-depth floor leg, models `Plain apron` / `With apron drawers` / `Slim top (no apron)`, and 7 wood/lacquer
     finish variants (done).
156. "Tạo gương treo tường, cho đổi viền màu trắng, gỗ và các màu hợp nội thất hiện tại" → added
     `soft-curve-furniture:rounded-rect-wall-mirror` in `packs/soft-curve-furniture.pack.ts` (`mount: 'wall'`,
     `defaultElevation: 0.35`, `resizable: { w: true, d: true, h: true }`): tall rounded-corner full-length wall mirror with
     concealed wall cleat, recessed `glass-mirror` pane inside a 3D wrap-around bezel (`Slim rim` / `Wider frame bezel` /
     `Minimal micro-rim` models), and 10 interior-matched frame finishes (Matte black default, Satin white, Cream lacquer,
     Light oak, Oak veneer, Walnut, Sage green, Buttercream, Dusty pink, Brushed brass) (done).
157. "Tạo hình tủ giày 3d này nhưng chỉ lấy 1/2 tủ bên dưới, bên trên tủ để ngăn chia ô để dựng khăn tắm" + "dưới gầm tủ để 2
     đôi dép đi trong nhà, dù scale tủ theo chiều ngang thì kích thước dép cũng không đổi, thêm 1 variant mở 1 cánh tủ bên trong
     là 3 tầng chứa giày dép" → added `soft-curve-furniture:curved-shoe-towel-cubby-cabinet` in
     `packs/soft-curve-furniture.pack.ts` (`wallSnap: true`, `resizable: { w: true, d: true, h: true }`, `defaultSize: 0.8 × 0.36
     × 1.36 m`): waist-height curved-waterfall oak shoe cabinet with 2 width-invariant pairs of open-toe indoor slippers in the
     open floor bay, inset shaker doors hugging the curved top-right waterfall corner, and brass knobs, topped by a stepped-back
     divided cubby organiser; models `With towels & slippers` (default), `Open door, 3 shoe tiers` (`reach: { front: 0.52 }`, left
     shaker door swung open ~78° revealing 3 interior oak shelves stocked with fixed-width sneakers, loafers & guest slippers),
     and `Empty cubbies`, plus 9 wood/lacquer finishes (done).
158. "SỬA CÁI TỦ NÀY: Wardrobe with oak shelf tower & corner niche — PHẦN BÊN PHẢI TRONG CÙNG phần kệ để chiều ngang 40cm.
     Phần bên trái để móc dạng pin treo quần áo bẩn, có 2 bộ trong đó, chiều sâu 35cm. Bên dưới là chia kệ để dép 2 tầng có sẵn
     2 đôi dép ở đó" → updated `wardrobe-study:wardrobe-shelf-tower-niche` in `packs/wardrobe-study.pack.ts`: widened the oak
     shelf tower to `40 cm` (`tw = 0.4`, flush with a `40 cm`-deep vanity desk when mirrored), set the rounded end column inward
     depth to `35 cm` (`rw = 0.35`), and updated `hanging-niche` (now the default model, with `side-rack-empty` and `open-niche`
     alongside it) so both the upper alcove and the lower 2-tier slipper bay stay closed on the bed-facing front by the curved
     white wall and open to the side with 3 brass-and-oak cylindrical pin hooks holding 2 draped casual outfits (shirt +
     two-legged trousers) above 2 fixed-size pairs of indoor slippers on the 2-tier oak rack (done).
159. "Góc bàn ở bếp, chỗ cái bàn Corner portal with half wall and dining ledge Tạo phần cạnh nhô lên như hình để tránh rớt đồ ăn"
     → updated `portal-frames:corner-portal-half-wall` (`diningLedge` / `ledgeRimBand` in `packs/portal-frames.pack.ts`) so both
     `Dining ledge inside` and `Dining ledge outside` feature a `9.5 cm`-tall, `2.4 cm`-thick curved timber gallery rim (`shelf`
     slot) running continuously from the portal leg lining along the non-seating back edge and curving smoothly around the
     rounded free end (`r = 14 cm`) with a semicircular nose cap, leaving the seating side flush for bar stools (done).
160. "Modular curved-waterfall add-on desk — Bàn này có thêm ngăn kéo dưới bàn, cửa màu trắng" + "thêm 2 núm tay cầm , thêm 1
     ghế đôn có chân dưới gầm bàn" → updated `wardrobe-study:modular-waterfall-cabinet-desk` in
     `packs/wardrobe-study.pack.ts` (`4` slots: `oak`, `front` `laminate-white-matte`, `knob` `metal-brass`, `stool`
     `fabric-boucle`): two inset white under-desk drawers with 2 centered round brass knobs and a width-invariant round
     upholstered vanity stool on 4 splayed solid-oak legs with cross-stretchers tucked under the knee space (`6` models:
     `White drawers, knobs & legged stool`, `With 3-tier pouf stool on bun legs`, `Oak drawers, knobs & legged stool`,
     `Drawers & knobs (no stool)`, `Plain apron (no drawers or stool)`, `Slim top (no apron or stool)`; `9` wood & bouclé/velvet
     colourways including Mustard velvet) (done).
161. "Tạo 3D cửa sổ ban công có sẵn rèm như này" + "Bỏ ban công giữ cửa sổ và rèm thôi" → added & refined
     `curtain-collection:balcony-window-double-curtains` in `packs/curtain-collection.pack.ts` (`mount: 'wall'`,
     `defaultElevation: 0`, `resizable: { w: true, d: true, h: true }`, `defaultSize: 3.4 × 0.32 × 2.7 m`, bridging `Curtains &
     blinds` / `item:textiles` and `item:structure`): floor-to-ceiling dark anthracite sliding glass window/door sitting flush to
     the back wall (no exterior balcony railing) with upper transom glazing, bi-parting sliding sashes, concealed-cove parted white
     sheer voile panels and warm sand-beige S-wave blackout drapes (`4` models: `Parted curtains, sliding sash open`, `Parted
     curtains, glass closed`, `Sheer drawn full width`, `Blackout curtains drawn closed`; `9` fabric & frame colourways) (done).
162. "Tạo hình tranh treo tường chữ nhật ngang" → added `soft-curve-furniture:sage-watercolor-hills-painting` in
     `packs/soft-curve-furniture.pack.ts` (`mount: 'wall'`, `defaultElevation: 1.35`, `resizable: { w: true, d: true, h: true }`,
     `defaultSize: 1.2 × 0.04 × 0.75 m`, `Landscape paintings`): procedural cold-pressed watercolor & hand-torn white deckle-paper
     layered sage/celadon/oat-olive/moss/forest rolling hills artwork (`sage-hills-watercolor` coloured pattern rolled by half-tile
     with a 4% clamped edge margin so an unscaled `0.92 × 0.92` art box scaled to `cw × ch` maps edge-to-edge without mipmap seams
     at any resized proportion), with `3` framing models (`Slim gallery float frame`, `Framed with white museum mat`, `Frameless
     gallery canvas`) and `9` wood, lacquer & metal frame finishes (done).
163. Comments & notes mode (commit "notes", 2026-11-02) → a dedicated mode with the Notes panel in place of the
     Inspector, general comments, notes pinned to the exact picked point in 3D (`dx/dy/dz`), draggable note anchors, and
     "External walls only" cutaway in the 3D view, the guest view and the guest export (§10 Notes, §11) (done).
164. "Dig the update first then fix it" → the guest viewer runtime no longer built after that commit (duplicate
     `clipCopy`, leftover traverse loop and visibility lines, a doubled `view.append(`), which stopped `npm run dev`;
     cleaned up and checked in an exported guest HTML: external-only and full cutaway both correct (done).
165. "Editing the note contents rejects the edit and jumps to the title; remove the title so notes are body only; even
     on furniture place notes as a Spot by default; allow images in a note, shown only in the full view, not on the
     floating labels; leave notes mode when another tool or mode is picked" → `Dialog` focus effect runs once (pitfall in
     §16); `title` retired and folded into the body on load (60LTN has 8 such notes); spot by default with Shift to
     attach to the item; `Callout.images` with downscaled WebP data URLs, a full-size viewer, add/paste/drop; notes mode
     ends on other tools, Connections, Layers, Library, Select and Walk (§10 Notes) (done).
166. "Check Mac's mouse wheel behaviour for zooming, is something wrong?" → yes: on macOS Chrome/Safari/Edge a physical
     wheel notch (deltaY 4.000244140625) was classified as a trackpad swipe, so the wheel panned the plan, orbited the
     3D view, looked around in walk mode and turned item previews instead of zooming / changing speed, and the guest
     plan zoomed 0.6 % per notch. Mac notches are now read as wheel notches of 100 px (§16 pitfall); tests in
     `trackpad.test.ts`, checked with synthetic events in the plan and 3D view, not yet on a real Mac (done).
167. "Revamp the export system for the multi options and note system: guests see notes and browse options; the 3D
     non-walk view hides ceiling objects (lights, fans; keep arches and portals); add a non-collision walk mode that
     ignores collision except the floor" + "I was referring to the HTML export option, focus on that" → guest HTML
     export: every layout option in one file with a Layout switcher, a Notes list with pictures and Show, ceiling items
     hidden while orbiting, Ghost walking; pane settings Layout options and Note pictures (§11, §14). The in-app Guest
     view is unchanged. Tests in `guestExport.test.ts`; checked in an exported file (two options, Notes, picture
     viewer, Show, Option B, Ghost through the sofa, phone layout) (done).
168. "Allow structural items (and certain non-branded furniture) a special edit mode, like Blender: enter from the context
     menu or the info panel, isolate the item, edit its basic geometry (a wardrobe's niche, main compartment width…),
     highlight editable parts, no other tool while on; not branded items; test carefully" + "don't break existing items;
     don't push automatically" + "a sub-item editing system, go through all items, exclude branded and nonsense" + "other
     objects in X-ray, subtle highlights, only the picked part highlighted with a gizmo; radius for arches and portals,
     scaling" + "lock model variants on edited items" + "3D mode only" + "other agents must follow a guideline" + "show
     me variants of a wardrobe with an attached table" → the shape editor (§10, §12 rule 13): parts, sections and
     settings; 578 items after a pass over all 1355; tests in itemEdits.test.ts and shape-edit/shapeEdit.test.ts;
     checked in the browser on the niche wardrobe, the study-desk wardrobe (seven variants) and a portal. Committed
     locally, not pushed (done).
169. "Scrolling my Logitech mouse on Mac is buggy, it zooms in and out but also tilts the camera" → one reading per
     scroll gesture, a page-wide memory of the device seen last, and Settings → Scrolling (Automatic / Mouse wheel /
     Trackpad) (§16 pitfall). Tests in `trackpad.test.ts`; replayed Logitech-style streams in the 3D view: pure zoom
     once a notch has been seen, trackpad swipes still orbit. Not tried on a real Mac (done).
170. "I want the HTML export to support a deploy feature so guests can have a live link" → GitHub Pages ("without me"):
     Export → Guest walkthrough → Live link publishes through the dev server with this machine's git sign-in into the
     public westmere7/neest-share repo (created with Pages on at the first publish), one folder per project, same link on
     every Update, Take down (§14). The guest export now follows the guest Notes setting even when the editor's Notes
     layer is off (60LTN had it off and exported no notes). Published 60LTN with its three options and seven notes:
     https://westmere7.github.io/neest-share/60ltn-tum5n/ (done).
171. "Guests toggle floating notes too; a more immersive phone interface (landscape as well); switches that open menus
     are strange" + "notes fully, compact or just an icon that opens on click (editor and guest view)" + "share the link
     with a QR" + "simplify the HTML export panel" → note display Full / Compact / Icons (editor 3D view, in-app Guest
     view, HTML export); panel buttons instead of switches for Info / Notes / View; phone portrait and landscape layout
     with tap-to-hide; QR code and Share on the live link; the guest pane reduced to Share, Basics and folded More
     settings. 60LTN's live link republished (done).
172. "The edit feature should be interconnected: editing a niche wall should also extend the niche shelves; go through
     all compatible items again" + "make sure the note is always on top but other icons still visible" → connected edits
     (§10 Shape editor): parts held by an edited part follow it (stretch, move or keep their place in proportion), with an
     "Attached parts follow" switch, blue outlines for what a picked part holds and "follows" tags; every editable item
     re-run with moves and resizes of its parts. Opened note cards are above pins and placed clear of them (editor and
     guest view). Also fixed: saved part edits were lost on reload (schema pattern) (done).
173. "Use these exact images (just crop from this chat) and add some tennis themed paintings" → four tennis
     paintings in the `paintings` pack on a new **Sport paintings** shelf (kind `sport`, slim gallery frame, estimate
     prices by area). They are cropped from the supplied photos (rights unknown, not public domain), listed in
     src/data/assets/tennisPaintings.json (the fetch script leaves them alone and keeps their CREDITS.md section), with
     tiles in public/art/tennis-*.webp. Their art panel sits 1 mm inside the liner so no faces are coplanar (done).
174. "Look at the edit mode again, a lot of items don't make sense … the mode isn't about editing the item components
     individually, it's about resizing the components so we have more variants of the parent item, like wardrobe with
     wider opening, portal with lower opening, smaller corner radius; add gizmo for the ones that support radius
     adjustment" → the shape editor resizes components only (§10 Shape editor, §12 rule 13): sections picked in the
     view with green edge handles, settings with orange handles (portal leg / jamb / pier width, soffit drop, corner
     radii, arch rise) and a live value label; no part picking, list or gizmo. Only items with settings or sections
     open it (about 250); earlier part edits keep applying and can be cleared. The corner portal gained settings
     (soffit drop, pier and leg widths, both radii), and model variants now pass settings to their form and props.
     Checked in the browser: a real drag on a portal's radius handle, a niche wardrobe widened 30 cm, the corner
     portal's handles (done).
175. "For html export, use icon for note by default" → the guest export has its own note style (`guest.noteDisplay`,
     default Icons; Export → Guest walkthrough → Note style: Icons / Compact / Full) instead of following the editor's 3D
     view display; projects without it get Icons. Test in guestExport.test.ts; checked in the export pane (done).
     Republished 60LTN's live link with icons.
176. "Drop-down for these please" (the Layout buttons in the live guest page) → the HTML guest viewer's Layout switcher
     is one drop-down (native select, teal pill with a caret) instead of a button per option; one row on desktop and phones. Labelled "Option".
177. "Add a small tool rail for views at the bottom of the 3d working space: a top view and all the custom views of the
     view panel" + "maybe at bottom right, same group as the snap options" + "combine both" → in the 3D view the canvas
     controls group (bottom right) shows Top, the saved views and Snapping in one group (§10 Scene3DView). Checked in
     the browser on 60LTN: Top goes orthographic top, View 1 to its saved camera, the mark clears on a press or scroll,
     the 2D plan keeps zoom, fit, grid and snapping (done).
178. "Scale the entire UI of this app down by about 6%" → the chrome (bars, rails, panels, dialogs, menus, tooltips,
     toasts, home page) is drawn at 94 % with CSS zoom (`--ui-scale`, `components/uiScale.ts`; §16 pitfall); the 2D
     plan and 3D view stay at full scale so their pointer maths is unchanged. Popups placed at screen positions
     (tooltips, context menus, option menu, item info card, quality menu, category tips) convert with `toUi`. Checked
     in the browser: panel sizes, a menu under its button, the plan's drawing size, a dialog, the home page (done).
179. "Allow copy and pasting items, including groups, and including cross tabs" + "duplicate should duplicate items in
     their current exact shape edit and variant" → Ctrl+C / X / V of items through the system clipboard (§10 Groups:
     copy, cut and paste), and Duplicate of several items keeps shape edits (single items already did). Tests in
     domain/commands/clipboard.test.ts and features/editor/clipboard.test.ts; checked in the browser: 28 items with a
     group and a shape-edited portal copied from 60LTN and pasted into another tab's project, and Paste here (done).
180. "Build an item group following this ref, using the exact color. No need for the fridge. For the table, use existing
     table. Add new items if you need to" → `packs/sage-shaker-kitchen.pack.ts` (13 items: sage shaker base cupboard,
     blind corner, double sink with spring tap, hob over three drawers, terrazzo end pier, cream shaker and reeded-glass
     wall cabinets, slim black hood, mint stack-tile splashback, oak LED shelf, chopping boards, copper casserole, bud
     vase with mandarins; patterns `stack-bond` and `fine-terrazzo`) and the ready-made group "Sage shaker L kitchen
     with oak bar" (Kitchens; the bar is the modular waterfall desk in its Slim model, chairs the bentwood café chair in
     white). Colours were sampled from the photo, white-balanced on its white walls, then set so they render like the
     photo beside the cream uppers (sage #5f6d55; the 3D view lights fronts ~1.4× brighter). Packs cannot use another
     pack's patterns (`kitchen-collection:matte-lacquer` rendered plain and got no swatch). Checked in 3D from the
     photo's angle (done).
     Checked on 60LTN's guest page at desktop and phone width: switching options still swaps the model and overview (done).
181. "Remove the walkthrough mode on guest view" (exported / live Guest HTML viewer only) → `src/guest-viewer/main.ts` and
     `guestExport.ts` are orbit-only: removed Walk through / Exit, Fly, Ghost, WASD / pointer-lock / touch joysticks,
     click-plan-to-walk, `spawn` / `colliders` / `startMode` / `walk` from `GuestData`, and the Start-walking / Walkthrough
     controls in `GuestExportPane.tsx`; `#/guest/:id` (`GuestPage.tsx`) and `GuestSettingsSchema` keep walkthrough mode.
     Tests in `guestExport.test.ts` (done).
182. "Allow selecting which option(s) to be shown, and which to be shown by default" + "with the walkthrough removed, move
     the view selection in its place as a dropdown. Remove the custom view." → `GuestSettingsSchema` adds `optionIds` and
     `defaultOptionId` (cleaned up in `deleteOption` and `sanitizeProject`; `guestOptions` filters and picks `start`, and
     changing only `defaultOptionId` reuses the cached GLB); `GuestExportPane.tsx` offers a Layout options checklist +
     Default option drop-down, and removes saved ("custom") views from Views & tour; `guestExport.ts` exports built-in
     `[Overview, Top]` only, and `src/guest-viewer/main.ts` replaces top-right `.ng-views` with a bottom-bar View `<select>`
     pill (`Overview`, `Top`, `2D plan`) in the former Walk through slot. Tests in `guestExport.test.ts` (done).
183. "i can't publish the guest page anymore — Could not publish: git checkout failed: fatal: a branch named 'neest-publish'
     already exists" + "git push failed: fatal: could not read Username for 'https://github.com': terminal prompts disabled"
     → `tools/neest-share-plugin.ts` now builds the single root commit via `git write-tree` + parentless `git commit-tree`
     + `reset --hard` + `push -f origin HEAD:main` (never creating a named `neest-publish` branch), forces `checkout -f -B
     main FETCH_HEAD` + deletes any leftover `neest-publish` branch in `sync()`, supports `GITHUB_TOKEN` / `GH_TOKEN` from
     `.env.local` (git-ignored) for machines using GitHub Desktop where macOS Keychain has no CLI git sign-in, and surfaces a
     clear auth message when CLI git is unsigned. Test in `tools/neest-share-plugin.test.ts` (done).
184. "Cái Note này ở trạng thái show note bỏ mấy thông số không cần thiết đi, để text note là được" → retired automatic
     target parameters (`Height …`, item dimensions/finish, room area/ceiling, area size) across all displayed notes (2D
     plan, 3D overlay, Notes panel, Inspector, captures, DXF and Guest viewer): removed `calloutInfo`/`noteHeading` from
     `content.ts`, `CalloutCard.tsx`, `guestExport.ts` and `src/guest-viewer/main.ts`, retired the `showInfo` toggle in
     `CalloutDialog.tsx` (`CalloutSchema.showInfo` defaults to `false` and is ignored so existing project files still
     validate cleanly). Tests in `callouts.test.ts` and `guestExport.test.ts` (done).
185. "Trong comment, bỏ text hướng dẫn và sửa: Add comment đổi màu thành primary button; Hình mắt show/hide comment chuyển
     xuống dưới phần text hướng dẫn đã bỏ đổi thành toggle button kèm label Show in working hoặc text gì cho dễ hiểu" →
     `NotesPanel.tsx` & `callouts.css`: removed `.notes-mode-hint`, changed `+ Add comment` to `<Button variant="primary">`,
     and moved the header eye icon out to a `<Toggle label="Show in workspace">` below `+ Add comment`. Test in
     `callouts.test.ts` (done).
186. "ở chế độ view sau khi export. Chỗ note 'off' này cũng để thành toggle show in workspace đặt bên trên chế độ view
     (icon, compact, full). và default bật toggle để show" → `src/guest-viewer/main.ts` & `src/features/exports/guestExport.ts`:
     removed `'Off'` from `NOTE_MODES` (leaving `Icons`, `Compact`, `Full`) and placed a `Show in workspace` switch row
     (`.ng-switch-row`, `role="switch"`, synced across the Notes and View panels and on by default via `guest.notes: 'shown'`)
     directly above `.ng-note-modes`. Test in `guestExport.test.ts` (done).
187. "bỏ tour trong chế độ cho khách xem đi, thay bằng tính năng khác với icon reset, khi bấm thì nó auto reset lại layout ở
     vị trí center (theo mặc định default view chế độ khách đã chọn)" → removed Tour from `src/guest-viewer/main.ts`,
     `src/features/exports/guestExport.ts` and `src/features/exports/GuestExportPane.tsx`, and added a `Reset` action button
     (`icon('reset')`, `.ng-act`) next to the View drop-down in `.ng-bar` that smoothly re-centers and resets zoom for the
     currently selected view (`Overview` perspective glide, `Top` orthographic `ortho.zoom = 1` + center, or `2D plan` home
     `viewBox`). Test in `guestExport.test.ts` (done).
188. "Sửa lại đồng nhất sáng trên mọi trình duyệt. thêm 1 tính năng bật chế độ light/dark góc bên trêb bên phải dạng toggle.
     chế độ light mode này chỉ thay đổi nhà không phải thay đổi theme của phần mềm. Hiện cả ở workspace làm việc và chế độ view
     của khách." → `src/features/scene-3d/houseLighting.ts` (`buildStudioEnvironment` renders `RoomEnvironment` via `CubeCamera`
     + `pmrem.fromCubemap` with clean GL state and a 1×1 `UnsignedByteType` pixel readback + calibrated `HemisphereLight`
     fallback so iOS Safari / Metal TBDR matches Chrome/desktop brightness; `resolveHouseLighting` drives `light` vs night/lamp
     `dark` illumination on the 3D house without changing the software UI theme or canvas background), `<meta name="color-scheme"
     content="dark">` + `color-scheme:dark` in `guestExport.ts`, and a top-right `role="switch"` Light/Dark toggle in the
     workspace (`EditorShell.tsx` › `HouseLightToggle`, `editor.houseLighting`), in-app guest view (`GuestPage.tsx`), and
     exported guest HTML viewer (`src/guest-viewer/main.ts` `.ng-light-switch`). Tests in `houseLighting.test.tsx` and
     `guestExport.test.ts` (done).
189. "đổi cái nút update trong mục export html thành màu blue dùm , cho dễ nhìn nhưng khác với primary xanh lá button" → added
     semantic blue `--info` / `--info-strong` / `--info-ring` / `--on-info` tokens in `src/styles/tokens.css`, `variant="info"`
     (`.btn-info`) on `Button` in `src/components/ui.tsx` + `src/components/components.css`, and applied `variant="info"` to the
     live-link `Update` button (`data-testid="live-link-update"`) in `src/features/exports/GuestLiveLink.tsx` (done).
190. "Ở chế độ view cho khách phần title text này chiêms diện tích quá, desktop chỉ để như 1 dòng text nhỏ, bold tên project. ở
     mobile cũng vậy , text nhỏ trắng không cần background" → replaced the multi-line dark card header with a single compact bold
     white project title (`<strong>`, `0.8125rem`, `font-weight: 700`, subtle text shadow, no background box, dark ink when 2D
     plan paper is open) on both desktop and mobile in the exported guest HTML viewer (`src/guest-viewer/main.ts`,
     `src/features/exports/guestExport.ts`) and in-app guest view (`src/features/walkthrough/GuestPage.tsx`,
     `src/features/scene-3d/scene3d.css`) (done).
191. "Đẩy cái export walkthought này lên đầu tiên vì tôi xài nó nhiều nhất" → moved `Guest walkthrough — HTML` (`id: 'guest'`) to
     the top of `FORMATS` and made `'guest'` the initial active tab in `ExportPanel` (`src/features/exports/ExportDialog.tsx`),
     tested in `GuestLiveLink.test.tsx` (done).
192. "Tạo cho tôi 1 kệ gỗ 3D không cửa để treo trên máy giặt sấy, chiều cao phải đủ để mở máy giặt cửa trên. bên phải chia 2 ô,
     bên trái chia 1 ô cao để 1 giỏ quần áo và 1 chai nước giặt cao" → added `packs/laundry-storage.pack.ts`
     (`laundry-storage:over-washer-wood-shelf` with tall bay on the left and two stacked open cubbies on the right, plus mirrored
     `laundry-storage:over-washer-wood-shelf-right` via `variantOf` matching the sketch's right-hand tall bay; `mount: 'wall'`,
     `defaultElevation: 1.45` m to clear an open top-load washer lid, `1.20 × 0.35 × 0.62 m`, woven rattan laundry basket with
     folded cream linen + tall liquid detergent jug in `Filled` model alongside an `Empty shelf` model, wood finish variants, and
     Shape Editor 3D handles for `tallWidth` and `lowerHeight`). Tested in `src/packs/packs.test.ts` (done).
193. "Fix the bug where scrolling the panel also scrolls the left column" (Export dialog) → on desktop (> 900 px) the
     dialog body no longer scrolls; the format list and the options each scroll on their own (`overscroll-behavior:
     contain`, exports.css). One column below 900 px: the body scrolls as before. Checked in the browser (done).
194. "In note mode, user must be able to edit existing note by clicking on them regardless of the Show in workspace
     toggle" → Notes mode draws every note even with the Notes layer hidden, but the tools hit-tested the stored project,
     so a click fell through and started a new note. The plan and 3D tool envs now return `withNotesShown(project)` in
     Notes mode (callouts/layout.ts, cached per project; also used for drawing), and a click on a note (label or spot,
     no drag) opens it in the note editor in Notes mode, in 2D and 3D. Test in plan-2d/tools/calloutTool.test.ts;
     checked in the browser (done).
195. "The edit should show formatting live" → notes are typed in `RichNoteEditor` (callouts/RichNoteEditor.tsx), a
     contentEditable box with the same toolbar (B, I, • List, 1. List, Link) and keys (Ctrl+B / I / K, Ctrl+Enter):
     bold, italic, lists and links show as they will look. The stored note keeps its text syntax (content.ts):
     `richNote.ts` converts note → HTML (`noteToHtml`, from `parseNote`) and HTML → note (`htmlToNote`: divs and
     <br> = paragraphs, b/strong/font-weight bold, i/em, safe links only, lists numbered from their start, nested lists
     flattened, bold+italic as `**_x_**`). Pasted text comes in plain; pasted images still attach. Used in the Edit note
     dialog and the Notes panel composer and inline edit. Tests in richNote.test.ts; checked in the browser (done).
196. "Use the nest logo svg from public/logo, adapted to the app theme, dark and light" + "use the logo itself, not its
     boxed version; the white is just my sketch, it should follow app colors" → the nest mark (public/logo/Nest_logo.svg,
     source shape only) is the app logo: `Logo.tsx` draws it bare in `--accent` (deep teal light, mint dark;
     `.logo-mark` in components.css) in the top bar and home page; `public/favicon.svg` is the bare mark switching with
     the browser's light / dark setting (linked before the PNG in index.html) + "favicon as well": the PNG favicon
     (favicon.png 192, also the PWA "any" icon) is the bare teal mark on transparent; only the home-screen icon (logo.png
     512, apple-touch, maskable) puts it on the app's light background, as iOS fills transparency with black. All built
     by `node tools/build-icons.mjs` (also writes src/components/nestMark.ts) (done).
197. "Make sure the undo system works perfectly with all changes that make sense for an undo system" → audit of
     every path into history (§ state): colour pickers recorded a step per movement (React `onChange`) → `ColorWell`
     commits once on the native change; the 3D background colour now previews live and commits once; a slider released
     outside itself could lose its commit → window `pointerup` / `pointercancel`; the material editor's live edit kept
     its gesture in a module flag that could get stuck and drop the edit → `livePreview` on the store's transaction;
     undo during a drag cancelled the drag **and** undid the step before → it only cancels; redo ignored the 200-step
     cap; 3D drags (openings, services points, note spots, the gizmo, item drag, note pins) ignored `pointercancel`;
     Ctrl+Z did nothing while a slider or checkbox had focus; a held arrow key made one step per repeat →
     `execute(…, { coalesce })`. Already right: selection pruned after undo/redo, the shape editor leaving when its
     item goes, dialogs blocking undo, fields committing on blur / Enter. Tests in state/projectStore.test.ts; checked
     in the browser (picker, slider released outside, Ctrl+Z on a focused control, held-arrow nudge) (done).
198. "Double clicking a group will enter isolation mode (like Illustrator), this will turn other objects xray and allow
     editing inside the group" → `isolatedGroupId` in the editor store, features/editor/isolation.ts (§ Groups):
     members selectable and editable one by one, the rest faded in 2D / X-ray in 3D and out of reach, an
     IsolationBanner with Done, new items join the group, auto-exit when the group goes. Tests in
     editor/isolation.test.ts; checked in the browser (2D and 3D enter, fade / X-ray, member-only picks, Esc) (done).
199. "Animate the app logo instead of this" (the 3D loader) + "Ripple it is" + "these new branding changes should be in
     guest page as well" + notes: "only off, full or icons, remove compact", "limit the amount of text shown … leave …",
     "a small image icon for comments that have images", "when guest clicks on a note, center the spot it points to and
     expand the note" → eight loader motions offered on an artifact page; `SceneLoading` and the guest page's loader now
     show the nest mark lighting up layer by layer (Ripple), the guest page gets the nest favicon. Notes (§ Callouts,
     § Guest): one Off / Full / Icons control in the app's View panel and the guest viewer, Compact removed (old files
     load as Full), labels cut after 4 lines with "…", picture badges on labels and pins, guest click / pin centres the
     spot and opens the note in full. Tests in callouts/clip.test.ts and guestExport.test.ts; checked in the browser
     (app 3D cut, badge, select shows all, Off/Full/Icons; guest export cut, click centres to the pixel, pin opens in
     full, loader) (done).
200. "Why does the app logo not show on the guest page" → it was only on the loading card and the tab icon; once
     the house loaded, the top left showed the project name alone. The nest mark now sits in front of the title in the
     accent teal (§ Guest). Checked in the browser on a guest page built from 60LTN, desktop and phone (done).
201. "For guest page, the middle mouse should also behave like app page" → the guest viewer kept three's default
     (middle-drag dollied); it now pans like the app's 3D view (`controls.mouseButtons`), and the help line says so. The
     2D plan on the guest page already panned with any button (done).
202. "The external wall seems weirdly thick. Check Vietnam standard household external wall thickness and adjust it
     for all options in 60LTN, only external thickness, so the layout, inner wall, room area don't change" + "make sure
     the area doesn't change" → common practice is a 220 mm exterior wall (brick two-wide, "tường 220"; 110 mm inside;
     no binding TCVN figure found). Every exterior wall in all four options went from 0.24 / 0.30 / 0.38 to 0.22 with
     its inner face fixed: each centreline moved toward the room by (old − 0.22) / 2, openings' offsets shifted by how
     far their wall's start moved. The balcony side walls (0.38) and the living walls (0.30 / 0.24) met end to end with
     inner faces 4 / 7 cm apart, so their new centrelines differ: each junction got a second node and a short link
     inside the wall bodies (with the 8 cm balcony wall: that wall's thickness on its own line; without it: 2 cm, 1 cm
     below the line so its inset puts the step exactly at y 1.36, plus a 1 cm piece of the living wall where the
     partial wall meets it). Checked per option: identical room areas (to 1e-4 m²) and inner outlines, rooms still
     matched, no diagnostics. The inner-outline check exposed fold-back spikes from such links → `cleanPolygon` drops
     them (geometry.test.ts). Overall size is now 4.91 × 11.58 m (outer faces moved in); columns keep their place and
     stand a little proud of the façade (done).
203. "Save the app progress in real time in browser (like now), but only write to the actual project file with save
     option (Ctrl+S on Windows). Add a save button as well on the top rail. When saving temporary, don't store in git
     repo" → autosave goes to browser storage only; `saveNow` (Ctrl+S anywhere, also in fields and dialogs, and a
     Save button left of Undo with an accent dot while unsaved) writes the project file; the indicator says "saved to
     file" / "not saved to file". New / duplicated / imported projects no longer appear in projects/ until saved; the
     "Sync to repo" toggle is removed. Tests in projects/projectService.test.ts; checked in the browser with a
     throw-away project (no file after create or edit; Ctrl+S and the button write it; deleted after) (done).
204. "Tạo bếp hình chữ L có thể sửa chiều dài 2 cạnh chữ L độc lập. Không cần bàn và tủ lạnh" + "BỎ GIÁ màu vàng này,
     tạo 1 variant không có dãy tủ trắng bên trên. Sửa trên cả 2 phiên bản" → added parametric L-shaped kitchen
     `sage-shaker-kitchen:l-kitchen` and mirrored `sage-shaker-kitchen:l-kitchen-right` (`variantOf: 'l-kitchen'`) in
     `packs/sage-shaker-kitchen.pack.ts` (Kitchen → Counters & cabinets, no dining bar, fridge, or floating oak wall
     shelves). `Width` (`1.85–4.20 m`, default `2.85 m`) independently resizes the main cooking/sink/ceiling-height
     cream-shaker & reeded-glass upper arm by dynamically adding/sizing bays while keeping counter (`0.60 m`) and upper
     (`0.35 m`) depths fixed; `Depth` (`1.20–3.60 m`, default `1.75 m`) independently resizes the sage-shaker base +
     splashback return arm. Both versions offer 5 models (`styled`, `no-uppers`, `clean`, `no-uppers-clean`, `bare`) so
     users can toggle the entire white/cream upper cabinet row + hood off in 1 click, 4 colour presets, Shape Editor
     handles (`counterDepth`, `worktopHeight`, `upperDrop`, `endPier`), thumbnails and unit tests in
     `src/packs/packs.test.ts` (done).
205. "Thêm cái chất liệu tường bếp xanh nhạt này vào lựa chọn surface" → made placed-item default finishes (including
     pack finishes such as `sage-shaker-kitchen:mint-stack-tile` across all layout options and model variants) appear
     automatically in `FinishPicker` ("In this project & favourites") and `MaterialLibrary` ("This project") via
     `projectUsedMaterialIds` in `src/features/materials/MaterialUI.tsx`, even before any slot is overridden or after a
     slot is changed to another finish; made `Search finishes` search the full material library (project matches first)
     with accent-insensitive multi-word English/Vietnamese matching (`matchesMaterialQuery`); subscribed `FinishPicker`
     and `MaterialLibrary` to `usePackVersion`; and gave `sage-shaker-kitchen:mint-stack-tile` the bilingual name
     `Pale mint green tile (gạch thẻ xanh nhạt)`. Unit tests in `src/features/materials/MaterialUI.test.tsx` (done).
206. "Thêm 1 variant chuyển bếp sang bên phải, tủ dưới bếp nấu ăn để hệ tủ ngang. Cả 2 option khu vực dưới bếp nấu để hệ
     tủ ngang" + "Phần variant chỉ giữ bếp các option clean, còn style bỏ hết" → updated both
     `sage-shaker-kitchen:l-kitchen` and `sage-shaker-kitchen:l-kitchen-right` in `packs/sage-shaker-kitchen.pack.ts` so
     the base bay directly underneath the induction hob uses a 3-tier horizontal shaker drawer bank (`shakerDrawersX` /
     `shakerDrawersZ`: shallow top cutlery drawer over two deep pan drawers with full-depth horizontal shadow reveals and
     centred horizontal leather strap pulls) in BOTH hob placement options, and trimmed `models` to the 4 clean-only
     kitchen options (`clean`: "With upper cabinets", `side-hob`: "Hob on side arm, with uppers", `no-uppers`: "No upper
     cabinets", `side-hob-no-uppers`: "Hob on side arm, no uppers") with all styling/decor props (`copper`, `oak`,
     `ceramic`) removed. Added optional `AssetModelVariant.planDetail` (`src/data/assets/types.ts`,
     `src/data/assets/models.ts`, `src/packs/runtime.ts`, `src/data/assets/assetChecks.ts`) so 2D plan strokes move the
     hob outline & burner rings with the chosen model. Unit tests in `src/packs/packs.test.ts` (done).
207. "Tạo 1 cái bàn này mới không phải varient , có kèm kệ 3 ngăn bên trên. ngăn giữa đựng vài đồ khô, ... 1 varient
     trống và 1 variant có đồ trang trí" → added standalone asset `wardrobe-study:waterfall-bar-shelf-table` ("Curved-
     waterfall bar table with 3-tier shelf hutch", `category: 'kitchen'`, `type: 'surfaces'`, `group: 'Dining tables'`,
     no `variantOf`, `wallSnap: true`) in `packs/wardrobe-study.pack.ts`. Combines the 35 mm lengthwise-grain oak curved-
     waterfall bar table (`defaultSize` `0.55 × 1.35 × 1.75 m`, table top at `0.81 m` with open legroom underneath) with
     an integrated 3-compartment open shelf hutch on the wall end (`-z`), Shape Editor `params` + 3D handles
     (`tableHeight`, `shelfDepth`, `bottomBayHeight`, `midBayHeight`), 8 finish presets, and 2 models (`styled`: glass
     dry-goods jars of oats/grains & coffee beans with bamboo lids, kraft dry-food pouch & ceramic tea caddy in the
     middle bay, rattan basket + cookbooks + bud vase on the top bay, tea tray in the bottom bay, and ceramic fruit bowl
     on the tabletop; `empty`: bare joinery only). Thumbnails and unit tests in `src/packs/packs.test.ts` (done).
208. "Màu xanh mint này khi apply vào nó cứ bị ám vàng, làm nó màu mint sang hơn lạnh hơn" → updated
     `sage-shaker-kitchen:mint-stack-tile` in `packs/sage-shaker-kitchen.pack.ts` from warm chartreuse `#d2e6c2` (Hue 93°,
     `R > B`) to cool architectural celadon/sea-glass mint `#b6ded5` (Hue 166.5°, `B - R = +31`, `roughness: 0.14`) and
     raised `stack-bond` tile face luminance (`226..240`) so warm 3D scene lighting + ACES Filmic tone mapping keep it a
     clean, cool pale mint next to `#f1ece2` cream cabinets. Also upgraded unedited `#d2e6c2` project copies in
     `repairProject` (`src/storage/migrations/index.ts`) and on live pack reload (`src/packs/loader.ts`), cleared pack
     swatch caches on reload (`textureCache.ts`, `swatchFiles.ts`), re-rendered `public/thumbs` + `public/swatches`, and
     added unit tests in `src/packs/packs.test.ts` (done).
209. "Tủ bếp bỏ dãy kệ bên trên vì quá cao với không tới" → removed the high ceiling transom/bridge cabinet row above the
     main upper cabinets on both `sage-shaker-kitchen:l-kitchen` and `sage-shaker-kitchen:l-kitchen-right` in
     `packs/sage-shaker-kitchen.pack.ts` (`buildLKitchenShell` & `buildLKitchenFixtures`), keeping a single ergonomic
     reachable upper cabinet tier (`defaultSize.h = 2.22`, `minSize.h = 1.95`, `maxSize.h = 2.6`, upper cabinets spanning
     `1.45..2.22 m` = `77 cm` tall with solid left/right Shaker doors and 2 stacked horizontal reeded-glass doors over the
     sink). Unedited `height === 2.6` placed instances upgrade automatically to `2.22 m` in `repairProject`
     (`src/storage/migrations/index.ts`) and on live pack reload (`src/packs/loader.ts`). Re-rendered thumbnails and added
     unit tests in `src/packs/packs.test.ts` (done).
210. "Sửa cái góc này Corner portal with half wall and dining ledge: Chiều dài hạ được MIn 2m; sửa được chiều dài của 2
     mảng Tường 2 bên này" → lowered `minSize` on `portal-frames:corner-portal-half-wall` (`packs/portal-frames.pack.ts`)
     from `{ w: 2.8, d: 1.9, h: 2.3 }` to `{ w: 1.4, d: 1.4, h: 2.3 }` so both `Width` and `Depth` shrink cleanly to
     `2.0 m` or `1.4 m`; added `PortalSpec.minOpen` (`0.3 m` on `RUN_A_SPEC`, `RUN_B_SPEC`, `RUN_A_OPEN`) and expanded
     `legA` ("Side wall A (Width arm)") and `legB` ("Side wall B (Depth arm)") to `0.04–4.0 m` (clamped to `armLen - 0.3 m`
     with safe narrow-opening bounds on the half wall and dining ledge); and surfaced `asset.params` directly inside a
     `Shape` section right below `Size` in `ObjectInspector` (`src/features/editor/Inspector.tsx`, backed by
     `setObjectParam` / `resetObjectParams` in `src/features/shape-edit/actions.ts`) in addition to 3D orange handles in
     `Edit shape`. Unit tests in `src/packs/packs.test.ts` and `src/features/shape-edit/shapeEdit.test.ts` (done).
211. "Ở cả 2 version bếp từ chỗ bếp nấu đến cạnh ngoài rộng 20cm. Lắp kính trống văng dầu ở 1 mặt" → updated both
     `sage-shaker-kitchen:l-kitchen` and `sage-shaker-kitchen:l-kitchen-right` across both hob placement options (`main` and
     `return` in `packs/sage-shaker-kitchen.pack.ts`) so the induction hob sits `20 cm` (`HOB_OUTER_MARGIN = 0.2`) inside the
     open outer counter edge (with a narrow `18 cm` outer spice/oil cabinet + centred 3-drawer pan bank on the return arm, and
     a centred 3-drawer hob bay at the outer end of the main arm), and added a 1-sided `8 mm` tempered clear glass oil-splatter
     shield (`slot: 'shield'`, `sage-shaker-kitchen:tempered-glass`, `45 cm` tall in brushed-steel bottom & splashback
     U-channels, plus 2D plan line) along that exposed outer counter edge. Re-rendered thumbnails and added unit tests in
     `src/packs/packs.test.ts` (done).
212. "Tạo 1 cái kệ ngăn dưới dài hơn đủ chỗ cho máy hút bụi cầm tay hoặc robot hút bụi, ngăn trên 1 ô để 1 giỏ trắng" → added
     `laundry-storage:vacuum-niche-basket-shelf` (`Tall vacuum niche shelf with white basket`) and material
     `laundry-storage:white-basket-weave` in `packs/laundry-storage.pack.ts`: a floor-standing open-bottom utility shelf tower
     (`defaultSize` `0.48 × 0.50 × 1.65 m`, resizable `0.34–0.95 × 0.28–0.70 × 0.95–2.45 m`, with parametric `upperHeight`
     slider & 3D handle) whose unobstructed lower bay (`~1.29 m` clear at default height, `~1.00 m` at `1.36 m`) fits cordless
     handheld/stick vacuums (`≤ 1.26 m`) as well as robot vacuum + Omni/Ultra stations (`≤ 0.43 m` wide) rolling directly onto
     the floor, topped by a single open cubby holding 1 woven white storage basket with a stitched tan-leather pull tab (`models`
     `with-basket` / `empty` and 7 carcass colour variants including `Warm cream lacquer`, `Oak & cream back`, and `Walnut`).
     Re-rendered thumbnails/swatches and added unit tests in `src/packs/packs.test.ts` (done).
213. "Tạo 1 bức tường có khoảng trống cong như vậy, sửa được các chiều 2 bên và bên trên. đăt tên sao cho cùng loại với mấy cái đã
     tạo" → added `portal-frames:arched-wall-portal` (`Arched wall portal with oak lining`, `category: 'construction'`,
     `type: 'structure'`, `group: 'Portals & arches'`, also indexed in `Bedroom`) in `packs/portal-frames.pack.ts`: a single
     straight full-height wall (`defaultSize` `3.0 × 0.12 × 2.7 m`, resizable `1.0–7.0 × 0.08–0.45 × 1.8–3.6 m`) matching the
     curved-corner oak-lined front wall of `Arched corner bedroom enclosure`, with independent Shape sliders & 3D handles for
     `leftWall` ("Left wall width", `0.04–4.0 m`), `rightWall` ("Right wall width", `0.04–4.0 m`), `head` ("Top wall drop",
     `0.08–2.0 m`), `rL` and `rR` (`0–1.8 m`), 4 models (`stepped`, `flush`, `plain-flush`, `sidelight`) and 8 finish presets
     (including `Sage lining` and `Walnut lining`). Extended two-leg `minOpen` clamping, `insetGeo` and stepped-face reveal bounds
     in `portalGeo` / `buildPortal` so both side walls can widen independently past 30 % without shifting the opposite wall while
     keeping a safe minimum opening. Re-rendered thumbnails and added unit tests in `src/packs/packs.test.ts` (done).
214. "Plan a multi-user collab system like Figma" → plan (Cloudflare: a Durable Object room per project, D1, R2;
     server-ordered last-writer-wins per property; presence; per-person undo; per-person option view) + "Do it" →
     phase 0, local groundwork with no server: `domain/sync/ops.ts` (diff / apply / invert property-level ops,
     'checked' apply for undo), `domain/sync/doc.ts` (shared document vs per-person view of layout options), history
     in `projectStore` stores ops (undo reverses only your own changes and keeps others'), option switching is no
     longer an edit or undo step, `applyRemote` / `onLocalOps` for the sync layer, `createProjectStore` for tests.
     Tests in domain/sync/sync.test.ts (round trip of every sample and 60LTN, two-person merge, undo skipping others'
     values, per-person option view, random three-person convergence); stress tests compare content after undo.
     60LTN in the browser: ~2 ms per edit, ~0.8 ms per undo; switching options leaves no undo step and the file saved
     (done). Next: phase 1 (Cloudflare room + sign-in + presence).
215. "Can you work yourself through all from here?" + "do not push this deployment automatically" + "You can just
     override those rules for this" → multi-user phase 1: `cloud/` Worker + `ProjectRoom` Durable Object (SQLite
     snapshot in parts + change log, key hash, batch-id de-duplication, compaction every 500 changes), `src/sync/`
     live session and UI (Live button with avatars, Live dialog with link / people / stop, join page, peer pointers and
     selections on the 2D plan), `npm run cloud:dev` / `cloud:deploy`, Vite `/sync` proxy, AGENTS.md exception.
     Checked: protocol smoke test in Node (order, echo, presence, bad op rejected, wrong key 403, backlog on
     reconnect, leave); two real browsers (in-app pane as Alice, Chrome as Bob) on localhost — edits both ways,
     per-person undo, cursor + selection outline shown to the other, per-person option view, offline edit sent after
     the server restarted, identical documents at the end; unit tests above. Account checked: Workers Free includes
     SQLite Durable Objects. **Not deployed** (owner's call: `npm run cloud:deploy`) (done).
216. "I'm only on remote phone control, so do it on your own" + "Go" + "Add 3 accounts with simple log in details.
     Named Danh, Ngan and Linh" + "Test with them carefully" + "Make sure all changes reflects in real-time" → Wrangler
     signed in (OAuth in Chrome), a project permission rule for the two deploy commands, both Workers deployed
     (rooms + app; Pages now deploys as a Worker), accounts (§9 "Live editing"), shared-project list, sign-in gate on
     the deployed site, live previews of gestures. Checked: 16 API checks on the local and the deployed server (sign-in
     per account, wrong password / unknown account / forged token / no session refused, team list, owner-only removal,
     account names on connections); lockout (local); browsers on localhost — wrong password message, Danh in the
     in-app browser, Ngân in Chrome, Linh as a script: share, open from the list, edits all ways, Linh's pointer and
     selection on the others' plans, per-person undo, sign-out (project stays local), sign-in from the Live dialog
     reconnects; real-time: finished edits arrive in ~6–22 ms locally, drags show while they happen (bounded ~60–150 ms
     behind in a covered window; newest preview per frame, older ones dropped) (done).
217. "Use <a simple shared password> for all 3 now, then add password changing feature (or account setting panel)"
     + "Also don't hint danh, ngan Linh etc" → the three passwords reset to the owner's choice (in the git-ignored
     cloud/accounts.local.json, never in the repo) and deployed; account settings (§9 "Live editing"); no account names in the
     UI (sign-in placeholder, sharing texts). Checked on the local server: 11 API checks (wrong current 403, too short
     400, change keeps this device, signs others out, old password refused, new accepted, others unaffected, change
     without signing out keeps other sessions, sign out other devices); admin reset of one person leaves another's
     app-set password; in the browser — mismatch warning, change, toast, old refused / new accepted, Live panel link.
     Deployed both Workers; live endpoints answer 401 without a session (done).
218. "How would she work on the app infrastructure now (as a dev)" + "Once this is done, push the 60LTN project (the
     latest one from ngan) to cloud. The team will edit this from now on but they can still have their own local
     projects" → DEVELOPING.md (pull first, branches, checks, KNOWLEDGEBASE numbering, local live editing with
     `npm run cloud:accounts` local test accounts, deploys: `deploy:app` anywhere with Cloudflare access, `cloud:deploy`
     only from Danh's PC because it uploads that machine's account secrets) + GEMINI.md pointer for Ngân's assistant;
     `npm run cloud:share -- <file>` (tools/share-project.ts via vite-node + tools/vite.tools.config.ts; mints an owner
     session with the server signing key, finds the current session number, refuses a duplicate name without
     `--again`). Shared the 60LTN file from Ngân's commit d2b50c2 (5 options, 22 cm exterior walls) as Danh; checked on the
     local and the live server, seen by Ngân's account, that the stored document is identical to the file. Local
     projects stay as they are; the repo file is no longer the live copy (Save still writes it) (done).
219. "Should I set up automatic app deploys on every push to main" → "Yeah": the `neest` Worker is connected to
     westmere7/Neest in Cloudflare Workers Builds (production branch `main`, preview builds off, build `npm run build`,
     deploy `npx wrangler deploy --config cloud/app.wrangler.jsonc`, its own API token "Neest app builds"). The room
     server (`npm run cloud:deploy`) stays by hand from Danh's PC. DEVELOPING.md, GEMINI.md and cloud/README.md say so
     (done).
220. "Ngan can't log in locally on her Mac" ("The server answered 500": the dev proxy /sync → 127.0.0.1:8787 had no local
     room server) → `.env.development` points `npm run dev` at the team server, so a local copy signs in with the real
     accounts and lists the shared projects (CORS already allowed any origin); `VITE_NEEST_SYNC_URL=/sync` in
     `.env.development.local` goes back to a local `npm run cloud:dev`. Sign-in shows "The team server is not answering"
     on a 5xx without a message. DEVELOPING.md updated (done).
221. "What about the guest page now that we're deployed" → "Move" + "how would she save the file to cloud? She just open the
     collab file" + "the local project file still gets changed, should Ngan commit it": guest live links now live on the
     team server (`cloud/src/guest.ts` GuestPage Durable Object, migration v3; routes PUT/GET/DELETE `/guest/:slug`, public
     `/g/:slug/`), published from any signed-in copy of the app; the GitHub Pages dev plugin (tools/neest-share-plugin.ts)
     is gone. In a shared project the top bar says "Saved to the team" / "Sending to the team…" / "Offline · will send to
     the team" / "Sign in to save to the team" (`teamSaveState` in save.ts), the Save button says so, and Save (Ctrl+S)
     only reports that: it no longer writes the project file (that is what changed Ngân's 60LTN file). Checked on the live
     server with the 60LTN page (11 checks: session needed, gzip only, same bytes back, noindex, 304 revisit, slash
     redirect, publisher recorded, take-down) and in the app against a local server (publish, page opens) (done).
222. "Should we leave the local file outside repo if it's synced to cloud? … how would gemini … change the project file
     now that it's outside" → "Yeah": while a shared project is open in a dev server its file is a two-way mirror
     (`src/features/editor/fileMirror.ts`, started by EditorPage once the room is live): the app writes the team's
     version 0.8 s after any change; a change to the file is merged with `mergeEdits(base, file, current)` (doc.ts:
     three-way, base = the version last written, kept per project in preferences `fileMirrorBase:<id>`, so newer
     changes by others stay and an old file is not merged the first time) and applied with `applyExternal` (undo step
     "Changes from the project file", sent to the room, saved in the browser). The old reload-from-disk path skips
     shared projects. 60LTN's file is untracked and git-ignored. Tests: three merge cases in sync.test.ts; checked in
     the browser against a local room: file edit → app + room server, app edit → file, no rewrites when idle (done).
223. "Allow showing who's working on which layout option" + "what happens when 2 devices log in the same account" →
     presence already carried each person's viewed option (`view`); now shown: small avatars next to each option in the
     Layout options menu and on the switcher button for people on the shown one (OptionSwitcher), top-bar avatars dimmed
     when on another option with "· on <option>" in the tooltip, the Live dialog names the option (`peerOption`,
     `peerName` in LiveUI.tsx). Same account on two devices: two connections, both edit (server order), separate
     undo; the other one shows as "<name> (another device)" (same name and colour). Fixed on the way: sync tests read
     `src/domain/sync/fixtures/60ltn.json` instead of the now git-ignored project file. Tests: OptionSwitcher.test.tsx;
     checked in two browser tabs against a local room (done).
224. "Seems like offline users still show as active" (the Live dialog listed Danh and Ngân several times) → heartbeat: the
     app sends "ping" every 20 s, answered "pong" by the runtime without waking the room
     (`setWebSocketAutoResponse`); the room records when each connection last sent anything and an alarm every 30 s
     (while anyone is connected) drops connections silent for over 60 s, telling the others (`leave`). The app treats
     45 s without hearing the room as a lost connection (offline, reconnect), and checks again when the tab becomes
     visible or the network comes back. In the dev server, an edit of src/sync/live.ts stops the old session and
     reloads the page (the old session used to stay connected beside the new one). Tests: live.test.ts ping and
     silent-connection reconnect; checked on a local room (silent connection dropped after 60 s, pinging one kept) (done).
225. "Fix it yourself" (automatic deploys) + "In local app, the export update hangs at publishing" + "This should be possible on deployed
     site" + "Show the thumb for cloud projects as well and show a cloud icon" + "Show who's working on that project even on that
     thumbnail" → (1) Cloudflare builds: Danh saved the Cloudflare app's repository access on GitHub; pushes to main now
     build and deploy the app (~2 min, `neest` Worker → Deployments shows Build · main). (2) The deployed site showed the
     old Export pane: the offline copy (PWA) kept running the previous version. Now `registerType: 'prompt'` +
     `src/app/appUpdates.ts`: checks every 5 min and on tab focus; a new version loads at once in a background tab,
     otherwise a lasting note offers Reload and it reloads when the tab is next left. (3) Guest publish shows its steps
     on the button (Building the walkthrough…, Compressing…, Uploading n % of m MB…) via XMLHttpRequest upload progress,
     and gives up with a message after a minute without progress (60LTN in the browser: build 8.5 s, gzip 0.6 s, 24 MB).
     (4) Start page: shared projects show a plan preview of the team's version (rendered from the room document,
     cached in preferences `sharedThumbs`, rendered again on load / Refresh) and a cloud mark; local cards of shared
     projects get the cloud mark too (`sharedProjectIds`); ProjectThumb moved to features/projects/ProjectThumb.tsx.
     (5) GET /rooms adds `here` (ProjectRoom.here(): one entry per connected person); the cards show their avatars on
     the preview, the list is asked again every 30 s while visible. Checked in the browser against a local room with a
     scripted teammate (done).
226. "The uploading in export walk through is painfully long" + "Is the site … latest? I can't see the thumbnail" + "The upload
     takes forever" → (1) Live links send the model in content-named pieces and an Update sends only new ones (see §14
     Live guest link): 60LTN Update after moving an item 0.6 MB instead of 24 MB; a dropped connection keeps the pieces
     that arrived. Found on the way: exports wrote the GLB's data blocks in a varying order (texture load order) and
     sometimes stored a block twice, so most pieces looked new each time → `normalizeGlb`. Model exports now wait for
     item models (people figures showed a simpler stand-in when exported right after opening the app). (2) The
     `registerType: 'prompt'` service worker waited for every tab to close, so the deployed site kept showing the
     old version even after reloading: back to `autoUpdate` with `skipWaiting` + `clientsClaim`, own registration in
     appUpdates.ts (checks every 5 min / on focus; controllerchange → Reload note, or reload at once in a background
     tab). Ctrl+Shift+R loads the new version on a stuck browser. (3) Publishing from a phone measured ~50 KB/s upload
     on its network; the button now shows the speed. Checked: splitter tests (cover, under 1 MB, local change, order
     independence, offsets), 60LTN end to end against a local room (first 21 MB, Update 0.6 MB, viewer loads 156 pieces) (done).
227. "Arched wall portal with oak lining, add a variant with a short wall (allow shape editing to adjust)" → new model
     `short-wall` ("Short wall, oak lining") on portal-frames:arched-wall-portal: `PortalSpec.shortWall` builds a plaster
     wall across the opening from jamb to jamb (through the stepped faces) with a 3 cm oak sill (lining slot), and the
     oak lining round the opening starts on the sill (`liningInside` with `yb` = the sill). Height default 0.9 m, kept
     ≥ 0.3 m under the arch's springing (`shortWallHeight`). Engine: `AssetModelVariant.params` — settings only that model
     has; `withModel` appends them to the item's own, so the shape editor (and its handles) offers "Short wall height"
     on that model only (orange handle on the sill, dragged up). Library thumbnail rendered (`npm run thumbs`; the run
     also re-encodes material swatches — those were left out of the commit). Tests in itemEdits.test.ts; checked in the
     shape editor (done).
228. "Another variant that has this for the opening: Alternating glass block daylighting partition (vách gạch kính lấy
     sáng)" + "The partition must follow the curve radius as well so it fully covers the opening" → model `glass-blocks` on
     portal-frames:arched-wall-portal (`glassBlockInfill`): the clear opening inside the oak lining filled with 19 cm
     hollow glass blocks on a square grid fitted to its width, courses alternating checkered / wave glass from the floor
     up to the soffit, blocks crossing the curves or the soffit cut along them (`clipToConvex`, Sutherland–Hodgman on the
     convex opening; cut pieces are prisms placed about their whole block's centre so the glass pattern lines up),
     mortar only in the joints (the glass is see-through: a solid mortar bed behind it made the blocks look like white
     tiles; joints running past the curve end inside the wall). Follows every shape setting (legs, soffit, radii).
     Materials come from the Modern Vietnamese pack: from another pack they are named `modern-vietnamese:glass-block-wave`
     / `-grid` (the plain ids showed "Missing material"); new test: every slot default of every item and model resolves
     in the material catalogue. Thumbnail rendered (done).
229. "The shape edits don't seem to sync. Also I can't change the model variant, it gets stuck on default for that
     portal" → (1) The Inspector's model picker locked the model for any item with `edits`; shape settings (`params`:
     portal leg widths, soffit drop, radii) apply to every model, so only part and section edits lock it now
     (`editsTieModel`); settings carry over, and model-only settings (short wall height) are kept for when you switch
     back. (2) Sync checked with two copies in one local room: settings, model and model-only settings arrive and the
     other copy redraws the same geometry. What looked like no sync is a copy on an older version (an unreloaded
     phone, a local copy before pulling): it does not know the new models/settings and shows the default model and
     ignores the setting. The picker now says so when an item's model is unknown ("from a newer version… reload or
     pull"). Tests: ObjectModels.test.tsx (done).
230. "For the 60LTN, add all used items to 60LTN collection but reset all shape edits" → the shared 60LTN lives on the team
     server and only a signed-in copy can change it, so this is a button: each collection's header in the library has
     "Add every item used in this project" (`addUsedItemsToCollection`, `usedItemIds` in domain/commands/collections.ts:
     every asset placed in any layout option, once). Collections hold library ids, so the items go in as they come from
     the library: no shape edits, default model and finishes; the placed items keep theirs. The local snapshot of 60LTN
     uses 109 items across its 5 options. Test in collections.test.ts; checked in the library (done).
231. "Show what other person is selecting in collab mode, including 3d view" → `usePeerSelections` (src/sync/peerSelections.ts:
     people on the same layout option with a selection; the same account elsewhere named "(another device)"). 3D:
     PostEffects has one OutlinePass per other person (up to 4, `PEER_OUTLINES`), edges in their colour (lighter where
     hidden), under your own selection's outline, off in walk mode and with helpers hidden; `PeerTags3D` puts their name
     over the first thing they selected (drei Html, follows it every frame). 2D: PeerLayer now also outlines doors and
     windows (across the wall along their span) and rooms (clear floor, faint fill in their colour), and names the
     selection when their pointer is not on the plan. Tests: peerSelections.test.tsx; checked with two copies in a local
     room in 2D, 3D and the top view (done).
232. "Sửa cái Bếp Sage & cream shaker L-shaped kitchen. Chỗ kính chắn để màu đục hơn, bvát bên trên, chỗ chân đẻ màu trắng,
     đầu bên kia bếp cũng làm tương tự" + "2 bên miếng chắn bếp để cao đến tủ, hết phần gạch bếp" → updated both
     `sage-shaker-kitchen:l-kitchen` and `sage-shaker-kitchen:l-kitchen-right` in `packs/sage-shaker-kitchen.pack.ts` across all 4
     models (`clean`, `side-hob`, `no-uppers`, `side-hob-no-uppers`) so BOTH open outer ends of the L-counter carry matching
     full-splashback-height `8 mm` frosted glass splatter shields (`sage-shaker-kitchen:tempered-glass`, `#eef3f4`, `opacity: 0.76`,
     `roughness: 0.42`, reaching `yUpper0 - 1 mm` flush to the top of the splashback tiles and underside of the upper cabinets) with
     a 45° diagonal chamfer on the top-front corner (`panelXY` / `panelZY` 5-vertex prisms, preserving rotated prism orientations in
     `rotatePartsCCW90`) mounted in crisp white powder-coated base shoes (`slot: 'shieldBase'`,
     `sage-shaker-kitchen:shield-base-white`, `#f7f7f4`), plus 2D plan strokes at both ends. Stale `#cfe4e2` copies of
     `sage-shaker-kitchen:tempered-glass` upgrade automatically in `repairProject` (`src/storage/migrations/index.ts`) and on live
     pack reload (`src/packs/loader.ts`). Re-rendered thumbnails/swatches and updated unit tests in
     `src/packs/packs.test.ts` (done).
233. (photo of a sage study desk) "Add this set as a group, without chair, remove the wall decoration but keep the pegboard and
     its items" → new pack packs/sage-study.pack.ts (drawer-unit desk; lit slotted pegboard with a top shelf, LED edge strips,
     a small pen shelf and plants/pencil case/bubble candle, model "Empty" without them; digital clock; gingham desk set with
     tablet, round-key keyboard, mouse and notebook; glass cup, sage tumbler, instant camera, organiser with books, egg glow
     lamp) and the ready group `ready-sage-study-desk` (with the white bookcase, architect lamp and tulips; no chair, no wall
     art). Round small pieces size from `Math.min(w, d)` so they stay in their box. (photo) "Painted half-moon wall feature
     ... Add another item without the racks. Allow me to shape edit it including radius, length (even touching floor)" →
     `curved-builtins:painted-half-moon` (structure / Portals & arches so the shape editor opens; floor-to-ceiling box,
     settings radius, length below the curve and top height, each with a handle; length can run it to the floor). (done)
234. (photo of an entry shoe cabinet) "This as well, make sure it's fully shape editable" → new pack
     packs/arch-shoe-cabinet.pack.ts, item `arch-shoe-cabinet:arch-groove-shoe-cabinet` (storage / Hallway storage): cream
     doors with routed grooves (pill above, arch-top below; the groove is a recess in the door's own finish: back slab, frame
     pieces and inner panel), black knobs, an oak-lined niche with an LED strip and a vertical fin, an open shoe gap below.
     Shape settings: open shoe gap, niche height from floor, niche opening height, groove inset (each with a handle), doors
     per row (1-4), oak fin and sides down to the floor (toggles). Its point light sits at the default niche height. (done)
235. (photo of a stacked laundry corner) "Add this as a group as well, use existing appliances" → new pack
     packs/laundry-corner.pack.ts: bamboo washer-dryer stacking frame (settings: dryer shelf height with a handle, shelf on
     top), bamboo shelf on black metal posts (shelf count), wicker basket of rolled towels (model "With bottles"), detergent
     bottles, washer wall tap. Ready group `ready-stacked-laundry-corner` on a new "Laundry setups" shelf: the LG
     FWY996WCTN4 below and the AQUA AQH-V700FW dryer on the frame (no standalone LG dryer in the catalogue), plant and a
     basket of bottles on top, tap on the wall, side shelf with a white laundry basket, towels, a plant and bottles. (done)
236. "The shoe cabinet is missing its lower compartment, just extend its 2 sides to the floor, place 3 pairs of shoes under
     there as well" + "Don't change it's dimensions, just extend the sides. Also remove the separator in the middle compartment"
     → arch-groove shoe cabinet defaults: sides down to the floor (same size, no back rail), no oak fin (still a setting).
     Ready group `ready-arch-shoe-cabinet-shoes` (Entry & hallway): the cabinet with two pairs of sneakers and house slippers
     in the open bay. (done)
237. "Curved-waterfall bar table with 3-tier shelf hutch — Tạo thêm chân bàn dưới giá cho chắc chắn nhưng không bo tròn vì góc có
     giá tựa vào tường" → added a full-width straight square-cornered `topT` (~35 mm) oak slab support leg flush with the `-z`
     wall end (`[z0, z0 + topT]`, `y: 0 .. tableH - topT + 0.004`) directly beneath the 3-tier shelf hutch on
     `wardrobe-study:waterfall-bar-shelf-table` (`packs/wardrobe-study.pack.ts`), keeping the wall-leaning corner unrounded while
     the `+z` front end retains its curved waterfall bend. Re-rendered thumbnails and added unit tests in
     `src/packs/packs.test.ts` (done).
238. "Chỗ 3D view để icon X thay vì icon collapse" → replaced `PanelLeftClose` with `X` (`size={16}`, matching the adjacent
     `LibraryPanel` close button) on the desktop 3D view floating panel header in `src/features/scene-3d/Scene3DView.tsx` (done).
239. "White desk on drawer units — Bỏ ngăn kéo phía bên trái, chỉ giữ bên phải, bên trái để chân bàn binh thường" → updated
     `sage-study:drawer-unit-desk` (`packs/sage-study.pack.ts`) to remove the left-side 3-drawer unit, keeping the right-side
     6-drawer unit and replacing the left end with two standard cylindrical white legs (`Ø 4 cm`) with top mounting plates and
     levelling feet. Re-rendered thumbnail and added unit tests in `src/packs/packs.test.ts` (done).
240. "The cabinet doesn't show the shoes, only the new longer sides" → the shoes were only in a ready group; they are now part
     of the arch-groove shoe cabinet itself (up to three pairs of sneakers in the open bay, uppers in the cabinet finish, soles
     in the knob black), setting "Shoes in the bay" (on by default). The group `ready-arch-shoe-cabinet-shoes` is removed. (done)
241. (phone screenshot: Sending 2 % of 23 MB · 31 KB/s) "What the hell went wrong? Why is it so painfully slow?" → not the
     network: from the same Wi-Fi, Cloudflare (SIN) takes uploads at ~7 MB/s and the team server's edge at ~10 MB/s. The
     slow hop was inside the server: the worker streamed each request body into the guest Durable Object over RPC, chunk
     by chunk, each waiting a round trip to the object (60-400 ms from SIN). Now the worker reads the piece (≤ 1.2 MB) or
     page (≤ 30 MB, `BUFFER_LIMIT`) whole at the edge and hands the bytes over in one call; larger pages still stream.
     Checked against a local server (throwaway secret/account): pieces, page, read-back, missing list, 413 on oversize.
     Needs `npm run cloud:deploy` from Danh's PC to go live. (done)
242. "For the moon piece we just made, allow editing all 4 corner radius" → curved-builtins:painted-half-moon has settings
     rTL, rTR, rBL, rBR (top corners default to half the width = the half-moon, bottom ones square), each with a handle on
     its curve at 45° that drags along the diagonal; two corners on one side never overlap (bottom radii are capped by the
     height left under the top curve). Items placed before keep their single top `radius` for both top corners. The team
     server fix of 241 is deployed (`npm run cloud:deploy`, version a979a871). (done)
243. "It keeps refreshing on mobile when updating the link" → three causes on a phone: (1) the Guest walkthrough pane
     rebuilt the whole offline HTML (≈ 39 MB for 60LTN) to show its size estimate on every project change — a shared
     project changes on every edit by anyone — so the phone ran out of memory and the browser reloaded the tab; now it
     never runs while an export/publish runs and on phones only when "estimate size" is tapped (once). (2) A new
     deployed version reloaded a background tab at once, killing a publish when you switched apps: `holdReload()`
     (src/app/appUpdates.ts) holds that while the Export dialog's `run` works. (3) `keepScreenOn()` (Screen Wake
     Lock) keeps the phone from locking during it. Asked to sign in on the live site with a given password: not done
     (Claude does not enter passwords on the live site); the user signs in. (done)
244. "Corner portal with half wall and dining ledge: giảm độ dày của structure này bằng internal wall" → reduced `CORNER_T` in
     `packs/portal-frames.pack.ts` from `0.2 m` (`20 cm`) to `0.1 m` (`10 cm`, matching the `10 cm` internal wall thickness),
     kept the half wall under the dining ledge flush (`2 mm` z-fight inset instead of `2 cm` when `d <= 0.2`) and preserved the
     `14 cm` curved corner radius on the dining ledge free end. Re-rendered all 4 model thumbnails and added unit test
     assertions in `src/packs/packs.test.ts` (done).
245. "Allow opening a project as view-only (logged in user)" → `#/p/<id>/view` (`parseRoute` → `view: true`) opens the
     editor view-only: `projectStore.readOnly` (`setReadOnly`, set by EditorPage) refuses execute/commit of real changes,
     gestures (begin, livePreview), undo and redo, and notes the refusal in `refusedAt` (the top bar shows "View only
     — press Edit"); showing another layout option still works (not an edit), and others' changes (applyRemote) and
     reloaded files still arrive, so a shared project keeps updating live. Top bar: `ViewOnlyBadge` (eye, "View only"
     on wide screens, Edit → `#/p/<id>` without reloading). Opened from an eye button on each shared project (start
     page, `openShared(room, true)`) and on each local project card (and its More menu). Tests: projectStore view
     only, src/app/routes.test.ts; checked in the app (badge, refused rename + note, Edit, card button). (done)
246. "Just disable the edit features in view only, so not even allowing to place/draw stuff" → view-only now also hides
     and blocks the editing tools: `VIEW_ONLY_TOOLS` (select, pan, measure) in editorStore — `setTool` and `set` drop
     any other tool and opening the library, Comments & notes, Connections or the shape editor (`withoutEditing`);
     entering view-only closes them. Tool rail: Select, Pan, Measure (and the 3D view button) only; mobile bar: no Add.
     Library drops and `enterShapeEdit` do nothing; right-click menus keep Copy, Select all, Fit plan to view; the
     Inspector, material and layers panels sit in a disabled `fieldset.view-only-lock` (display: contents). Checked in
     the app: drag on an item and W do nothing, Edit brings every tool back. Test: projectStore view only: editing tools. (done)
247. "Actually, disable the view mode icon and just open it view-only by default, showing the edit button like
     currently" → the eye buttons are gone; opening an existing project goes to `#/p/<id>/view`: the project card, its
     More menu "Open" (plus "Open for editing" → `#/p/<id>`), a shared project (`openShared` defaults to view-only) and
     a live link. New projects and samples still open for editing; the top bar's Edit switches as before. (done)
248. "Make the share with the team section more prominent than the local projects, and call it Cloud projects" → the
     start page's shared list (`SharedProjects`, src/sync/LiveUI.tsx) is now "Cloud projects": an accent-tinted panel
     with a 20 px heading and a line on what it is, its projects as full-size cards like local ones (`project-card
     cloud`, 180 px plan preview, who is working on it as avatars and a line, owner's remove button). The local list
     below is "Local projects · only in this browser". Messages that named the old section updated. Checked at desktop
     and phone width with a pretend sign-in in the dev browser (nothing sent to the server). (done)
249. "Allow selecting objects but hide the controls (like dragging/resizing handles) in view mode. Basically don't hint
     users of anything that mislead them to think that they're editable" → view-only keeps selection (outline in 2D and
     3D, the Inspector with its values) and drops every editing hint: no 2D handles (SelectionLayer and the select
     tool skip `selectionHandles`, so no move/resize/rotate cursors, no note-anchor drag), no 3D TransformGizmo,
     double-click only selects (no note editor, no room rename), the Inspector header keeps only Focus and Clear
     (no note, duplicate, lock, delete), no Edit shape; its body fields stay visible but disabled. Checked: 9 handles
     on a selected sofa when editing, 0 in view-only; Edit brings them back. (done)
250. "Counter run 2.4 m with sink & hob: thêm 1 variant có option bao tủ lạnh đơn, có thể sửa được size tủ lạnh riêng, khi
     kéo bếp chiều ngang chỉ thay đổi phần bếp bên trong không thay đổi chiều dài tủ lạnh" → added model variant
     `fridge-surround` (**With single-fridge surround**) on `kitchen-counters:run-240-sink-hob` in
     `packs/kitchen-counters.pack.ts` with a full-height `24 mm` outer gable panel and a 2-door Shaker bridge cabinet
     with brass knobs framing an open single-fridge niche at the `-x` (`prep`) end (`maxSize.w = 4.2 m`). Added
     model-specific shape-editor parameters `fridgeWidth` (`0.64 m` default, `0.50–0.95 m`) and `fridgeHeight` (`1.78 m`
     default, `1.45–2.05 m`) with 3D drag handles; because `fridgeWidth` is an absolute length in metres rather than a
     fraction of `w`, resizing the overall kitchen width `w` keeps the fridge cavity width constant and only stretches or
     shrinks the inner counter bays (`prep`, `sink`, `hob`). Rendered thumbnail and added unit tests in
     `src/packs/packs.test.ts` (done).
251. "Corner portal with half wall and dining ledge: cho phép chỉnh shape chiều cao của chỗ bàn và tường này, mặc định là
     75cm" → set `CORNER_HALF_WALL = 0.75` (`75 cm` default dining-table height) on
     `portal-frames:corner-portal-half-wall` in `packs/portal-frames.pack.ts`, parameterized `diningLedge` and
     `buildCornerPortal`'s opening lining on `spec.halfWall`, and added the `halfWall` (**Half wall & ledge height**,
     `0.75 m` default, `0.45–1.35 m`) shape-editor setting with a 3D vertical drag handle on top of the half wall &
     dining ledge. Re-rendered thumbnails and updated unit tests in `src/packs/packs.test.ts` (done).
252. "Wall-backed peninsula dining table on turned bead leg: tạo 1 bàn giống bàn này, 4 chân L shape có ngăn kéo, cho phép
     chỉnh 2 chiều chữ L độc lập, chiều rộng bàn min 50cm" → added `soft-curve-furniture:l-shaped-bead-table`
     (**L-shaped table on turned bead legs with drawers**) in `packs/soft-curve-furniture.pack.ts` with an eased L-shaped
     tabletop (`laminate-sage` default, matching `wall-peninsula-bead-table`'s finishes and colour variants), 4 sculptural
     white turned bead legs, under-top pull-out drawers with brass knobs (`both-drawers`, `main-drawers`, `no-drawers`
     models), `minSize: { w: 0.5, d: 0.5, h: 0.7 }`, and independent shape-editor parameters `mainArmDepth` (**Main arm
     width**, `0.50–0.95 m`, `0.60 m` default) and `returnArmWidth` (**Return arm width**, `0.50–0.95 m`, `0.60 m`
     default) with 3D drag handles so both L-arm lengths (`w`, `d`) and both L-arm widths resize independently down to
     `50 cm`. Rendered thumbnails and added unit tests in `src/packs/packs.test.ts` (done).
253. "Cái bếp lúc sửa shape hiện chiều dài bếp cho dễ căn, thay vì hiện chiều dài cái tủ lạnh" → added optional `label`
     and `value` fields on `ParamHandle` (`src/data/assets/types.ts`, `src/data/assets/itemEdits.ts`) so a 3D shape-editor
     handle (`src/features/shape-edit/ShapeEdit3D.tsx`) and its panel field hint (`src/features/shape-edit/ShapeEditPanel.tsx`)
     can display a derived geometric measurement (such as the complementary counter length `g.w / 2 - g.xRun0`) while
     storing the underlying setting (`fridgeWidth`). Updated `run240FridgeParams()` in `packs/kitchen-counters.pack.ts`
     so hovering or dragging the divider handle between the counter run and fridge surround displays
     `Counter length: <m>` instead of `Fridge niche width` (done).
254. "Tạo riêng 1 cái bàn hình chữ L giống phần bàn của Corner portal with half wall and dining ledge. chân gắn trên tường
     như vậy nhưng màu trắng, sửa chiều dài 2 chữ L. Variant là có vách ngăn hoặc không có" → added
     `soft-curve-furniture:l-shaped-wall-dining-ledge` (**L-shaped wall-mounted dining ledge**) in
     `packs/soft-curve-furniture.pack.ts` with a `4 cm` light-oak L-shaped tabletop (`h = 0.75 m` default), white
     powder-coated triangular wall brackets (`metal-white-powder`) under both arms, 3 model variants (`with-rim` with the
     curved `9.5 cm` raised rim on the side arm, `no-rim` without rim, and `full-rim` wrapping both arms), and 4
     shape-editor parameters (`backArmInset`, `sideArmInset`, `backArmDepth`, `sideArmWidth`) whose 3D handles let the user
     drag and read out both L-arm lengths (`Back arm length`, `Side arm length`) and both L-arm widths (`Back arm width`,
     `Side arm width`) independently. Rendered thumbnails and added unit tests in `src/packs/packs.test.ts` (done).
255. "Portal on a half wall with LED cove: tạo 1 khối giống khối này nhưng độ dày chỉ bằng internal wall. Phần dính tường
     chỉ giữ mặt sát tường, bỏ phần L tô màu blue. Sửa được shape chiều cao, chiều rộng như mũi tên đỏ. Phần bàn gỗ chỉ
     chạm phần tường, không đâm xuyên qua như vậy" → added `portal-frames:half-wall-pier` (**Wall pier with half wall and
     oak ledge**) in `packs/portal-frames.pack.ts` with a `10 cm` (`d = 0.1 m`) internal-wall thickness full-height
     vertical wall pier and a rounded-end half wall (no overhead L-soffit overhang), whose oak cap (`half-wall` model) and
     dining ledge (`ledge`, `ledge-flat`, `ledge-back` models) stop flush at the inner face of the vertical pier (`xPier0`)
     without cutting through the pier. Added shape-editor parameters `pierWidth` (**Wall pier width**), `halfWall` (**Half
     wall height**, `0.75 m` default), `halfWallInset` (with a 3D handle on the rounded nose displaying **Half wall
     width**), and `cove` (**Ceiling LED cove**). Rendered thumbnails and added unit tests in `src/packs/packs.test.ts`
     (done).
256. "khi bấm 1 vật thể, nút edit shape để màu xanh blue giống nút update trong export" → changed the `Edit shape` button
     (`data-testid="edit-shape"`) in `src/features/editor/Inspector.tsx` from `variant="subtle"` to `variant="info"` so it
     renders with the solid blue `btn-info` style matching the `Update` button in `src/features/exports/GuestLiveLink.tsx`
     (done).
257. "Cho phép copy paste 1 vật thể từ option qua option khác trong cùng 1 project" → resolved active option IDs via
     `listOptions` in `copyPayload` and `pasteObjects` (`src/domain/commands/clipboard.ts`), added `inOption`
     (`src/domain/commands/options.ts`) and `copySelectionToOption` (`src/features/editor/clipboard.ts`), added fallback
     clipboard handling (`storedPayload` + `keydown` fallback when native `copy`/`cut`/`paste` events do not fire after
     clicking option switcher buttons), and surfaced `Paste`, `Paste here`, and `Copy to “<Option>”` in the right-click
     context menu (`src/features/plan-2d/contextMenu.ts`) across rooms, walls, objects, and empty space (done).
258. "Tạo cho tôi kệ rửa mặt đặt ngoài, kệ âm vào bàn như này, không cần tường 2 bên, có cả gương tròn. gầm thoáng và chỉ để
     1 ngăn tủ" → added `bathroom-collection:floating-undermount-vanity-mirror` (**Floating single-drawer undermount vanity
     with round LED mirror**) in `packs/bathroom-collection.pack.ts` with a wall-hung single-drawer oak cabinet (`1 ngăn tủ`
     with a centred matte-black knob and >50 cm open clearance underneath), a white stone/ceramic countertop with a rear
     splash lip and recessed undermount ceramic basin, a matte-black single-lever mixer tap, amber soap dispensers (`styled`
     and `bare` models), a round front-lit LED mirror with black rim and touch-sensor icons on the back wall (no side
     walls), and shape-editor parameters (`counterHeight`, `cabinetHeight`, `mirrorSize`). Rendered thumbnails and added unit
     tests in `src/packs/packs.test.ts` (done).
259. "L-shaped wall-mounted dining ledge: cái bàn này cho cái góc gần cửa sổ sát tường kia là góc vuông, có thể chỉnh được
     radius các góc còn lại" → updated `soft-curve-furniture:l-shaped-wall-dining-ledge` in `packs/soft-curve-furniture.pack.ts`
     so the wall-facing corners (`(x0, z0)` and `(x1, z0)`) are crisp 90° square corners flush against the wall, and added 4
     shape-editor radius parameters with 3D handles (`backEndRadius`, `innerRadius`, `sideFrontRadius`, `sideOuterRadius`)
     for the remaining corners. Rendered thumbnails and updated unit tests in `src/packs/packs.test.ts` (done).
260. "Wall pier with half wall and oak ledge: chế độ edit shape chưa chỉnh được chiều kéo dài tường ra cả phần trên lẫn dưới.
     chỉ chỉnh được 1 tý" → updated `portal-frames:half-wall-pier` in `packs/portal-frames.pack.ts` so `pierWidth` (**Wall pier
     width**, `0.08–2.2 m`) is no longer clamped to `w - 0.2` and replaced the inward-only `halfWallInset` parameter with
     `halfWallExtend` (**Half wall extension**, `-1.1–1.8 m`, `dir: [-1, 0, 0]`, displaying **Half wall width** `0.2–2.5 m`) so
     both the upper wall pier and the lower half wall can be freely extended outward or shrunk inward in the 3D shape editor
     regardless of the placed object's initial bounding-box width `w` (while keeping the wall-attached face `xPier1 = +w / 2`
     stationary against the wall). Also placed `bathroom-collection:floating-undermount-vanity-mirror` on `type: 'storage',
     group: 'Bathroom & laundry storage'` so `canEditShape` enables its 3D shape editor (done).
261. "Counter run 2.4 m with sink & hob: Cái bếp này Min là 1.8m và ưu tiên đủ chỗ cho máy rửa bát. nên phần bếp nấu làm nhỏ lại
     sát tường, chỗ rửa dịch vào chút và chỉnh lại tủ sao cho bên phải vẫn đủ chỗ để máy rửa bát hoặc máy giặt như hình" →
     updated `run240Geo` in `packs/kitchen-counters.pack.ts` (`kitchen-counters:run-240-sink-hob`) to reduce `HOB_OUTER_MARGIN`
     from `0.20 m` to `0.06 m`, make the 3-drawer induction hob bay compact (`0.465 m` at `1.80 m` counter length) and shift the
     2-door sink bay (`0.64 m` at `1.80 m`) toward the hob so the prep/appliance bay (`[xStart, prep[1]]`) stays `>= 0.625 m`
     wide even at the `1.80 m` minimum counter length, fitting a standard 60 cm dishwasher or washing machine without overlapping
     the sink cabinet doors. Rendered thumbnails and added unit tests in `src/packs/packs.test.ts` (done).
262. "Tôi muốn tạo 1 miếng lót sàn độc lập có thể thay gạch được không cần phải quây phòng kín. cho phép điều chỉnh 2 chiều và
     độ bo 4 góc độc lập. Ngoài ra cũng cần tạo 1 gờ chắn nước hình chữ L có thể điều chỉnh được chiều dài 2 bên chữ L, min mỗi
     bên bằng 0 để có thể tạo thành 1 đường thẳng. 2 cái này đều để trong thư mục phòng tắm, độc lập 2 cái" → added
     `bathroom-collection:floor-tile-zone` (**Standalone floor tile zone**, `category: 'bathroom'`, `type: 'structure'`,
     `group: 'Built-ins'`) with interchangeable floor tile finishes and 6 shape-editor handles (`zoneWidth`, `zoneDepth`,
     `backLeftRadius`, `backRightRadius`, `frontRightRadius`, `frontLeftRadius`), and `bathroom-collection:l-water-curb`
     (**L-shaped water curb**, `category: 'bathroom'`, `type: 'structure'`, `group: 'Built-ins'`) with independent arm length
     handles (`frontArmLength` and `sideArmLength`, both `min: 0` so setting either arm to `0` produces a straight water curb),
     `curbWidth`, and `cornerRadius`. Rendered thumbnails and added unit tests in `src/packs/packs.test.ts` (done).
263. "Tạo 1 cửa sổ hình chữ nhật bằng kính khung trắng hoặc gỗ, cho phép kéo chiều ngang dọc độc lập và chỉnh bo 4 góc để tạo được
     thành oval và tròn" / "Tạo 1 cửa sổ như hình, có thể điều chỉnh radius 4 góc, mặc định là kính. - 1 variant có kèm rèm đang ở
     trạng thái mở 2 bên" / "Sửa cái cửa sổ này mặc định là kính trong suốt nhìn thấy bên trong kiểu ăn được vào tường" → added
     `portal-frames:rounded-glass-window` (**Rounded-corner & oval glass window**, `category: 'construction'`, `type: 'structure'`,
     `group: 'Partitions'`) in `packs/portal-frames.pack.ts` with walnut, oak and satin-white frame variants, corner wall spandrels
     (`wall` slot), 4 glazing models (`clean` default clear glass, `with-curtains` with pleated curtains parted open on both sides,
     `cross-mullions`, `vertical-mullion`), and 7 shape-editor handles (`windowWidth`, `windowHeight`, `frameWidth`,
     `topLeftRadius`, `topRightRadius`, `bottomRightRadius`, `bottomLeftRadius`). Also added `findWallCutoutForObject` in
     `src/domain/geometry/walls.ts` (used by `computeWallNetwork`, `buildObject`, `ShapeEditObject`, and `hugWall`) so placing
     `portal-frames:rounded-glass-window` on a wall automatically cuts a 3D opening through the wall and embeds the window flush
     with the wall's finish, making the glass see-through into the room behind. Rendered thumbnails and added unit tests in
     `src/packs/packs.test.ts` (done).
264. "Làm 1 vách kính như vậy để tôi đặt được độc lập trong wc" → added `bathroom-collection:reeded-glass-wc-partition`
     (**Fluted glass WC partition screen**, `category: 'bathroom'`, `type: 'structure'`, `group: 'Partitions'`) in
     `packs/bathroom-collection.pack.ts` with vertical fluted/reeded glass (`reeded` and `smooth` models), compact brushed-steel
     wall clamps and floor channel, finish variants (`frosted-chrome`, `clear-chrome`, `reeded-black`, `reeded-brass`,
     `smoked-black`), and 4 shape-editor handles (`screenWidth`, `screenHeight`, `outerTopRadius`, `wallTopRadius`). Rendered
     thumbnails and added unit tests in `src/packs/packs.test.ts` (done).
265. "Tách Structure ra thành 1 tab độc lập nằm giữa furniture và material. Ngoài ra những cái shape window đồng thời cũng phải
     xuất hiện trong mục window" → updated `LibraryTab` (`src/state/editorStore.ts`), `LibraryPanel`
     (`src/features/library/LibraryPanel.tsx`), `EditorShell` (`src/features/editor/EditorShell.tsx`), and `showInLibrary`
     (`src/features/plan-2d/contextMenu.ts`) to promote **Structure** (`lib-tab-structure`) to a standalone top-level tab between
     **Furniture** and **Materials** with its own left category rail (`All structure`, `Recent`, `Windows & glazing`, `Partitions`,
     `Portals & arches`, `Built-ins`, `Columns`, `Beams & ceilings`, `Stairs & steps`, `Heating`), removed `item:structure` from
     `FurnitureTab`'s `By item` list, and added `ShapeWindowsSection` (`shape-windows-grid`) inside `BuildTab` when
     `buildGroup === 'windows'` so shape/custom windows (`portal-frames:rounded-glass-window`,
     `curtain-collection:balcony-window-double-curtains`, `soft-modern-home:glass-block-window-panel`, etc.) also appear directly
     in the **Windows** tool panel (done).
266. "Thêm tính năng rotate 180 độ" → added **Rotate 180°** (`rotateSelection(Math.PI)`) to the right-click context menu
     (`src/features/plan-2d/contextMenu.ts`, right below **Rotate 90°**) and to the single-object and multi-object Inspector panels
     (`src/features/editor/Inspector.tsx`), with unit tests in `src/features/plan-2d/contextMenu.test.ts` (done).
267. "TẠO trong mục door option cửa tròn 1 đầu như vậy, default là cửa gỗ" → added `'door-arched'` (**Arched door**, `0.9 × 2.15 m`)
     to `OpeningKindSchema` (`src/domain/model/schema.ts`), `OPENING_PRESETS` (`src/domain/model/defaults.ts`), `DOOR_KINDS`
     (`src/features/library/BuildExtras.tsx`), `openingSymbol` (`src/features/plan-2d/symbols.ts`), `OpeningDesignPicker`
     (`src/features/editor/OpeningDesignPicker.tsx`), and `buildOpening` (`src/features/scene-3d/openingBuilder.ts`), with
     light-oak wood (`wood-oak-light`) as the default frame and door leaf finish (`addOpening` in
     `src/domain/commands/entities.ts`, `OpeningToolFinish` in `src/features/editor/OpeningFinishes.tsx`, and `Inspector.tsx`) and a
     matte-black lever handle and keyhole escutcheon, plus unit tests in `src/features/scene-3d/openings.test.ts` (done).
268. "Curved-waterfall bar table with 3-tier shelf hutch — Bàn này tạo 1 variant có ngăn kéo bàn trắng" → added `white-drawers`
     (**With white under-table drawers**) and `white-drawers-styled` (**With white drawers & dry goods**) models with inset white matte
     drawer fronts (`front`: `laminate-white-matte`) and brass knobs (`knob`: `metal-brass`) in an oak under-table apron box on
     `wardrobe-study:waterfall-bar-shelf-table` (`packs/wardrobe-study.pack.ts`), re-rendered thumbnails, and updated tests in
     `src/packs/packs.test.ts` (done).
269. "Arch-groove shoe cabinet with oak niche — Tủ này làm thêm 1 variant bên phải có chỗ treo đồ, dưới có 1 ô và khoản hở để nhét giày
     gép" → added `right-coat-niche` (**With right coat niche, lower cubby & shoe gap**) and `right-coat-niche-empty` (**With right coat
     niche (hooks only)**) models to `arch-shoe-cabinet:arch-groove-shoe-cabinet` (`packs/arch-shoe-cabinet.pack.ts`), adding a right-hand
     tall oak-lined LED coat-hanging niche with peg rail, 2 wooden peg hooks and draped hanging garments, a closed lower arch-groove
     compartment (`1 ô`) with black knob below the coat niche, a bottom open shoe gap with shoes underneath, and shape-editor handles
     (`coatBayWidth` and `coatNicheBottom`). Re-rendered thumbnails and added unit tests in `src/packs/packs.test.ts` (done).
270. "Arch-groove shoe cabinet with oak niche — Đổi cái tủ này thành treo 3 bộ quần áo màu đen trắng mint, chứ không phải treo 2 cái khối
     màu kia và làm 1 variant góc phải để hở tròn nhẹ như hình, vẫn có móc và quần áo" → replaced the two blocky wall-pegged garments on
     `arch-shoe-cabinet:arch-groove-shoe-cabinet` (`packs/arch-shoe-cabinet.pack.ts`) with a horizontal matte-black coat rail holding
     three sculpted garments on wooden coat hangers with curved metal hooks, sloped shoulders, collar openings and distinct sleeves in
     black (`clothes-black`), white (`fabric-white-cotton`) and mint (`clothes-mint`), and added the `right-open-coat-niche` (**With open
     rounded-corner right coat niche**) model with an open right-hand oak coat niche, gently rounded front-right outer corners on the
     upper cubby, oak ceiling soffit, oak floor ledge and lower cubby (`coatTopBoxHeight` and `cornerRadius` shape-editor handles), a
     ceiling-dropped hanging rail with the 3 black/white/mint outfits on hangers, and the bottom shoe gap. Re-rendered thumbnails and
     updated tests in `src/packs/packs.test.ts` (done).
271. "tạo 1 cái desktop screen with arm 3d trong đồ đạc" → added `workspace:desktop-screen-arm` (**Desktop screen with monitor arm**,
     `category: 'office'`, `type: 'electronics'`, `group: 'Computers'`, `defaultElevation: 0.75`) in `packs/workspace.pack.ts` with a
     slim-bezel 27-inch monitor floating on a white articulated gas-spring desk-clamp arm (rounded C-clamp base, angled lower strut,
     swivel elbow knuckle, upper gas-spring arm & VESA 100×100 mount), glowing sunset desktop wallpaper (`monitor-wallpaper` pattern &
     material), `with-webcam` / `no-webcam` models, and 5 finish variants (`white-arm`, `black-arm`, `silver-arm`, `white-arm-off`,
     `black-arm-off`). Rendered thumbnails and added unit tests in `src/packs/packs.test.ts` (done).
272. "Mấy tên và tên variant khi text dài quá để 1 dòng và hiện ..." → added `flex: none` on `.inspector-head` (fixing vertical
     compression/overlap of stacked headers in scrollable Inspectors) and switched `.inspector-head h2.inspector-title`,
     `.model-picker span`, `.mp-item span`, `.vs-caption`, and `.aic-name` (`src/features/editor/editor.css`,
     `src/features/library/variants.css`, `src/features/library/library.css`) to single-line `text-overflow: ellipsis` with full-text
     `title` tooltips in `ModelPicker.tsx`, `ObjectVariants.tsx`, `OpeningFinishes.tsx`, and `AssetInfoCard.tsx` (done).
273. "Soft-curve two-person L desk, return left — bên trái để 2 chân, chỉ giữ 1 ngăn kéo bên trái (màu xanh) bên phải bỏ hết phần màu
     trắng dưới mặt bàn, chiều ngang ngăn kéo 40cm" → updated `l-desks:soft-curve-avocado-l-desk-left` (and its mirrored `-right` pair)
     in `packs/l-desks.pack.ts` with 2 white tapered legs on the left return end (5 white floor legs total reaching cleanly to the
     underside of the top), removed the entire white apron/skirt under the right main wing, kept a single standalone `0.40 m` (40 cm)
     under-desk drawer with scalloped pull on the left return wing that stays 40 cm wide when desk lengths change, and added shape-editor
     `params` + 3D handles (`mainLength`, `returnLength`, `mainDepth`, `returnWidth`, `drawerWidth`). Re-rendered thumbnails and added
     unit tests in `src/packs/packs.test.ts` (done).
273. "Allow more robust measuring tool where we can measure more, including vertically, show the snapping points more
     precisely, also entering the measure will show past measures unless deleted later" → measurements saved per layout
     option (`project.measurements`, Vec3 points, undoable) and shown whenever the
     Measure tool is on, deleted one by one (hover + Delete, or ×; Esc no longer clears them all); a 3D measure tool
     on real surfaces with corner / edge-middle snaps, vertical and level locks (Shift = vertical) and F at the
     pointer's height; ↕ / ↔ labels; 2D snap mark with an exact-point dot and the snap's name (§ Walls › Measure tool).
     Tests in features/measure/measures.test.ts and drawTools.test.ts; checked in the browser (2D save, persist, Esc,
     hover + Delete, ×; 3D corner snap, vertical to the floor, Shift vertical, slanted label, level X / Y, F, delete) (done).
274. "Allow editing this shape" (the corner portal's half wall, how far it reaches into the opening) + "leave those
     'Copy to' to another sub menu, too many items" → corner portal setting **Half wall length (extension)**
     (`halfWallExtend`, `PortalSpec.halfWallExtend` and `halfWallReach` in portal-frames, which the half wall, its cap and
     the dining ledges all use; handle on the half wall's free end, labelled with the real length; pack 1.5.0). Context
     menus take submenus (`MenuItem.submenu`: hover, click or → opens, ← / Esc closes, beside the menu or flipped left,
     kept on screen); the item menu's "Copy to “…”" rows are one **Copy to option** submenu. Tests: clipboard.test.ts;
     checked in the browser (submenu, shape panel shows the setting and length) (done).
275. "The measures won't save?" → projects open view-only by default (Open, Cloud projects), where measures were kept
     for the session only, so a reload lost them. Now `projectStore.execute` lets view-only changes through when every
     op is under `plans.*.measurements` (anything else is still refused), and measures always save to the project.
     Also for shared (team) projects: a room's document from before a plan key existed has no such collection, and
     the room skips ops whose parent is missing, so a measure in a layout option other than the shown-at-load one was
     dropped (the view fills every plan key in for other options). `missingPlanKeys` (from `fetchRoom`) lists them;
     `LiveSession.queue` sends the first change inside one as a single op creating the whole collection
     (`liftMissingPlanKeys`), and others' ops that create one are noted (`notePlanKeys`). Tests in
     sync/missingPlanKeys.test.ts and measure/measures.test.ts; checked in the browser (view-only: measure, reload,
     still there) (done).
276. "Build this bird cage for me" (shop photo, 1.3 m × 80 × 50 cm; the cage part 15 cm taller, the stand as it is) +
     "the main door should be centered" + "on the 4 food trays there are mini doors" → pets item **Bird flight cage on
     rolling stand** (`pets:bird-flight-cage-stand`, 0.8 × 0.5 × 1.45 m; `flightCage` in pets.pack.ts, pack 1.1.0): black
     see-through wire panels (`wire-mesh-black`) with cross wires on the front and sides, two bolted sections, a centred
     front door across both, four white feeders each behind a small feeding door, two full-width perches, a wire
     platform beside the door, a hanging block toy, a pull-out tray band and wire floor, on an open square-tube stand
     with a wire shelf and four casters. The stand keeps its height (≈ 34 cm to the tray); extra height goes to the cage.
     Four slots (wire, frame & stand, feeders & toy, perches); White variant. Thumbnail rendered (done).
277. "Thicker measuring lines. Allow editing the 2 points of any measurement line." → saved measures drawn heavier
     (2D underline 2.6 px, 3D screen-space drei `Line` 3 px) with end handles; dragging a handle moves that end with
     the drawing snaps (other end as anchor, 3D vertical / level locks), one undo step, Esc cancels; a click on a 2D end
     starts a new measure from it (§ Walls › Editing a measure). Tests in features/measure/measures.test.ts; checked in
     the browser (2D drag snapping to a wall face with a live label, 3D handle drag with level lock, Esc) (done).
278. "Give me another group of these 2 appliances with this stacking rack" (shop photo of a white metal rack over a
     washer, a dryer on its wood top) + the circled detail (the top rails stand above the board, a clamp at the back) →
     laundry-corner item **White metal washer-dryer stacking rack** (`laundry-corner:white-metal-stack-rack`, 0.7 × 0.68
     × 0.94 m, pack 1.1.0): square white tubes, top rails standing 3 cm above a light wood board set inside them on
     support strips (a lip round the dryer's feet), an anti-tip clamp at the back left, low rails on the sides and back,
     the front open for the washer, about 87 cm clear under the board; Black & oak and White & oak variants. Ready group
     **Washer and dryer on a white stacking rack** (`ready-white-rack-laundry-stack`, Laundry setups): the LG
     FWY996WCTN4 washer under it, the Aqua AQH-V700FW dryer on the board (e 0.91), the tap on the wall beside it.
     Thumbnail rendered; checked in 3D renders (done).
279. "Use a more vibrant color for the measuring lines" → measures in vivid magenta instead of the muted brass snap
     colour: `--measure` token (light / dark) in 2D for saved lines, × and the tool's preview line and dimension
     (`ToolOverlay.tone`), the same magenta in 3D for lines, dots, snap ring and labels (hovered still teal); 3D measures
     no longer show over the loading screen (§ Walls › Colour). Checked in the browser on the dark and light plans and
     in 3D (done).
280. "Give me this, I will need to resize its width, this will be on walls" (photo of a folding aluminium drying rack,
     giàn phơi xếp gắn tường) → laundry-corner item **Wall-mounted folding drying rack**
     (`laundry-corner:wall-folding-drying-rack`, wall mount, elevation 1.65, 1.6 × 0.55 × 0.4 m, width 0.8–3 m, pack
     1.2.0): two wall brackets near the bar ends, each with a scissor arm (lazy tongs, three crossing cells with pivots)
     carrying three flat bars along the width, each a step further out and higher, with end caps and hanger holes. The
     depth is how far the arms are pulled out: a shallow depth (down to 10 cm) draws it folded against the wall. Champagne
     and Black variants. Thumbnail rendered; checked in 3D renders, opened and folded (done).
281. "Another model variant without those legs" (Sony BRAVIA 8 55″) → a separate item `branded-tvs:sony-k-55xr80-wall`
     (`variantOf` the standing one, listed right after it; pack 1.1.0): wall mount, 1.223 × 0.06 × 0.706 m, elevation
     0.9, the same panel on a slim VESA bracket, same price and power service. Not a model: models keep the item's
     size box, and the feet make that 24.8 cm deep, so a feet-less model would hang 13 cm off the wall. Thumbnail
     rendered; checked in 3D beside the standing one (done).
282. "When I browse the furniture, sometimes the floor material changes (mostly the direction of the UV) and fixes itself
     on refresh" → library thumbnails asked the shared material registry for the catalogue version of an id the scene
     uses as a project copy, and the registry (one entry per id) rebuilt the scene's material with it. No-project calls
     now get their own catalogue entry when the scene's entry holds another definition (§ 16 "Thumbnails rebuilding the
     scene's materials"). Tests in scene-3d/materialRegistry.test.ts (the first failed before the fix); the photo
     texture test still checks the in-place update on a material's first edit (done).
283. "Add that new block and make sure it fully supports shape edit. Add the bed as well" (reference renders of a
     full-height partition with a vanity half wall, for NL_Room) → portal-frames item **Alcove partition with vanity
     half wall** (`portal-frames:alcove-partition-vanity`, 3.0 × 0.5 × 2.7 m, pack 1.6.0; `buildAlcove`): a partition on
     the item's front (+z) face built with `buildPortal` (uneven legs: a slim jamb on the right, a broad pier on the left,
     soffit, rounded corners), shifted forward by `zc`; under the jamb a vanity block over the item's whole depth (flush
     on the front, deeper behind as a dressing table) with rounded free corners and an oak edge band; thin oak edging on
     both faces round the opening (walk-through foot to the floor, the other onto the vanity). Every size is a shape
     setting with a handle (`alcoveParams`): jamb, pier, soffit drop, both corner radii, vanity height, vanity length
     (extension of `halfWallReach`), vanity end radius, partition thickness, and an edging toggle; the vanity's depth is
     the item's depth. bedroom-collection item **Cloud bed with scalloped channel headboard** (`cloud-channel-bed`,
     1.95 × 2.25 × 0.95 m, pack 1.1.0): chunky rounded rails round the mattress, a low headboard of plump channels, cream
     fabric, white bedding and a grey bouclé throw. Thumbnails rendered; checked in 3D in NL_Room (done).
284. "That doesn't look right at all! Make sure it fully matches the ref" → the alcove item rebuilt as what the references
     show, a **pod** against a room wall (same id `portal-frames:alcove-partition-vanity`, now "Dressing alcove with vanity half
     wall", 2.6 × 1.6 × 2.7 m, pack 1.7.0): front face with a slim jamb and a round-cornered opening under a 40 cm band; a
     full-height side wall from the front back to the room wall (the opening's right edge); a dropped ceiling at the band's
     underside over the whole pod with downlights, its front-left corner and the jamb rounded in plan; inside, a vanity
     half wall from the jamb, flush with the front and `vanityD` deep, with a rounded free end; the walk-through between it
     and the side wall; oak edging round the opening and the vanity top. Shape settings with handles: jamb, side wall
     thickness, soffit drop, both opening corner radii, outer corner radius, vanity height / length (from the jamb) / depth /
     end radius, downlights and edging toggles; width and depth size the pod. The first version (a free-standing partition
     with a pier) misread the references. NL_Room's copy re-placed against the wardrobe wall (done).
285. The circled right side of the dressing alcove (the 270 cm strip in the reference) + "Slim 20cm pier, open behind" →
     the pod's full-depth side wall replaced by a slim pier in the front face (`pier`, 20 cm), the pod open behind the
     jamb and the pier under its ceiling; the ceiling's two front corners and the jamb and pier below them rounded in plan
     (`frontRounded`); new shape setting `front` (front face thickness); vanity length default 110 cm as the reference
     says (pack 1.8.0). NL_Room's copy follows the item (its settings unchanged) (done).
286. "There's never a column or support at the corner closest to camera… the table curves around it under what a support
     would be, leaving a small open" → dressing alcove rebuilt again (pack 1.9.0): no pier at the open front corner; the
     ceiling box turns it with a plan-rounded corner (`cornerR`) and the vanity is an L in plan (`vanityPlan`) that runs
     along the front, curves round the same corner and back along the side (`vanityRun`); behind its end a walk-in gap
     (`walkIn`) and then a full-height side wall (`side`) back to the room wall, its top front corner rounded in the side
     plane (`rR`, built with `panelZY`). Oak edging follows the opening round the corner and down the side wall's front
     edge. Lesson: read where things meet the floor in a reference render (the side wall's foot sat well behind the
     vanity's), not just the outline (done).
287. "Check the ref. Also the walls should be thinner and the ceiling is hollow, not solid. The table also has a ledge
     with hollow under the table surface for foot" → dressing alcove as thin drywall shells (pack 1.10.0): one `wall`
     thickness (8 cm) for a new full-height left wall, the jamb (now running to the floor, flush with the vanity, so no
     step or oak strip across its foot), the side wall and the ceiling band; the ceiling is a 3 cm board with the band round
     the front, the open corner and the right side, open above; the vanity is a thin outer wall (`cornerBand`) plus a 3 cm
     top slab overhanging it inside (knee space), its free end's top corner rounded (`vanityEndR`, side profile via
     `roundedEndProfile` + `panelZY`) with the oak edge along the outer top edge and down the end (done).
288. Dressing alcove follow-ups ("this part should be seamless… just straight", "a ledge higher than actual surface. The
     surface is around 2cm thick", "allow adjusting table surface height… the ledge (lip) should be as thick as the table
     surface") → pack 1.11.0: the flat front face (jamb, band, vanity front) is one 2 cm skin piece, so the jamb/vanity
     joint has no seam, with a backing behind it making up the wall thickness below the table top; the vanity's outer
     wall above the table is that 2 cm skin (the lip); a 2 cm table top sits inside the lip at its own height (`topH`,
     86 cm, with a handle), hollow under it. Separate coplanar parts show a faint seam line in 3D: build a face that
     must read as one surface as one part. The user's screenshots were of the previous deploy (check the live
     manifest's fingerprint before re-fixing what is already fixed) (done).
289. "Allow editing height of this ceiling… the ceiling itself is just a standalone surface, changing height shouldn't
     move anything else" (dressing alcove) → new setting `ceilRaise` (ceiling board above the opening's top, 0 by
     default) with its handle on the board's centre showing "Ceiling height" in metres (ParamHandle `label`/`value`;
     handles draw over everything, so it shows from above); it moves only the board and its downlights. The soffit drop
     keeps its own handle on the front band and still sets the opening's top (pack 1.12.0). Lesson: a "height of X"
     request means X alone unless the user says otherwise; don't reuse a setting that also moves its neighbours (done).
290. "Model variant: add another option so the front never curves around and will just finish here" (dressing alcove)
     → two models: "Vanity round the corner" (default) and "Vanity ends at the front" (`buildAlcove(s, p, true)`): the
     vanity runs along the front only to the item's right side, its end's top corner rounded in the front face
     (`vanityEndR`) with the oak edge round it and down to the floor; the table top stops where the end dips below it, its free end's back corner curved in plan ("for this variant, also curve the table");
     the ceiling band still turns the corner, the walk-in gap and side wall stay put (pack 1.13.0). A shape setting
     shared by models can't have a per-model handle (handles don't know the model, and a model's own params lose to the
     item's on an id clash), so the vanity-end settings moved into each model's `params` with their own handles; the
     default model carrying params makes `withModel` derive it too (done).
291. "Another model variant, just ditch the table" then "no, only remove the table surface on that variant, not the front
     as well" (dressing alcove) → third model "Half wall, no table" (id 'open', `buildAlcove(s, p, 'none')`): the
     straight front of "Vanity ends at the front" as a plain full-thickness half wall (no table top, no lip), its end's top
     corner rounded, oak along the top and down the end; band, ceiling, walk-in gap and side wall unchanged. The vanity's
     own settings (wall height, top depth, table top height) live in the models' `params`, so this model shows only its
     height and end radius. It ends where the open corner's curve starts (x = xr − cornerR), as the user drew it, not at the item's right side like the vanity model (pack 1.18.0; 1.16.0 briefly made it turn the corner after "use the curved front", but the user meant the end's rounded top corner, "the corner of the plane", not a curve in plan). Lesson: when a choice is between two words ("curved"), ask with a sketch or point at the exact spot, not a label. A first try removed the whole front (jamb to the floor): "ditch the table"
     meant the table top only (done).
292. Added `curved-builtins:arched-window-seat-left-shelf` (**Arched window seat with left shelf niche**,
     `packs/curved-builtins.pack.ts`, `category: 'living'`, `type: 'structure'`, `group: 'Built-ins'`, default
     `2.55 × 0.62 × 2.68 m`): a plastered built-in window alcove with softly rounded upper corners (`panelXY`
     full-depth curved header spandrel), an open back above the low sill for real windows, a tall outward-facing
     (`+z`) arched recessed LED shelf niche on the left with 4 bays and a closed bottom cubby, a row of lower bench
     storage cabinets with real 3D routed finger-pull cutouts (`2..4` bays), an upholstered bench cushion, and
     exactly 2 angled throw pillows. Includes Shape Editor params + 3D handles (`shelfWidth`, `seatHeight`,
     `soffitHeight`, `cornerRadius`, `drawers`), 3 models (`styled` with rounded-top Roman shade & ceramic shelf
     decor, `shade-only`, `clean`), and 4 finish variants (done).
293. Added `structures:window-seat-curtain-bookcases` (**Window seat with bookcases, sconces & sheer curtain**,
     `packs/structures.pack.ts`, `category: 'bedroom'`, `type: 'structure'`, `group: 'Built-ins'`, default
     `3.1 × 0.58 × 2.72 m`): floor-to-ceiling greige shaker joinery with stepped crown moulding, upper bridge shaker
     cupboards, flanking 4-tier illuminated LED bookcases with lower double cupboards and curated shelf decor (books,
     framed prints, sculptural vases/bowls/bookends), brass articulated reading sconces on both inner alcove cheeks,
     3–5 under-seat shaker drawers with brass knobs, thick daybed cushion with 2 cylindrical bolsters and a row of
     back throw pillows, and an always-present full-height pleated sheer curtain. Shape Editor supports independent
     `windowWidth`, `leftShelfWidth`, and `rightShelfWidth` (plus `seatHeight`, `topCabinetHeight`, `drawers`) with
     3D handles, 2 models (`styled`, `empty-shelves` — both keeping the curtain), and 4 finish variants (done).
294. Added right-shelf-only model variants (`right-shelf-only`, `right-shelf-empty`) to
     `structures:window-seat-curtain-bookcases` (`packs/structures.pack.ts`): removes the left bookcase tower and
     finishes the left end with a slim 4 cm painted jamb, keeping the full-height pleated sheer curtain, daybed
     cushion, bolsters, back pillows, brass sconces, under-seat drawers and right illuminated bookcase, with per-model
     Shape Editor params & 3D handles (`windowWidth`, `rightShelfWidth`, `seatHeight`, `topCabinetHeight`, `drawers`)
     (done).
295. Added `shelving:tall-oak-decor-shelf-tower` (**Tall oak shelf tower with trailing plant & books**,
     `packs/shelving.pack.ts`, `category: 'living'`, `type: 'storage'`, `group: 'Bookcases & shelves'`, default
     `0.48 × 0.36 × 2.38 m`): slim golden-oak 4-tier bookcase over a flush greige lower cupboard with an oak edge
     pull, warm top pin spotlight + bright under-shelf LED bar over Bay 1, styled with Bay 0 woven basket + plant &
     books (with 1 tilted), Bay 1 ceramic vase with green stems + 4 stacked books & mini succulent pot, Bay 2 row of
     books with leaning end book, and Bay 3 tall books + ceramic planter with bushy crown and 3 cascading trailing
     pothos vines. Includes Shape Editor params (`cupboardHeight`, `shelves`), 2 models (`styled`, `empty`) and 4
     colour variants (done).
296. Added `sofas:one-arm-open-end-sofa` (**One-arm open-end sofa with pillows**, `packs/sofas.pack.ts`,
     `category: 'living'`, `type: 'seating'`, `group: 'Sofas & loveseats'`, default `2.25 × 1.0 × 0.78 m`): low deep
     warm camel-terracotta (`suede-camel`) modular sofa with one wide softly-bevelled track armrest, two monolithic
     pillow-top seat modules, an extended armless open lounge end projecting past the backrest, low dark block corner
     feet, and 2 white (`fabric-white-cotton`) throw pillows at both corners, plus a reversed `white-terracotta`
     finish variant (white sofa & dark terracotta pillows) and tan leather / dark rust velvet variants. Includes
     Shape Editor params (`seatHeight`, `armWidth`, `openEnd`) and 3 models (`arm-left`, `arm-right`,
     `arm-left-no-pillows`) (done).
297. Added glass luxury handbag showcase model variants (`glass-bag-return`, `glass-bag-return-empty`) to
     `wardrobes-fullheight:l-corner-wardrobe-full-height` (`packs/wardrobes-fullheight.pack.ts`): keeps the main back
     run as closed full-height doors while turning the L-return wing (`+x`-facing leg) into a closed lower cupboard
     with doors (`y <= ~0.78 m`) under a 4-tier warm-LED-lit transparent clear-glass display showcase (`glass-clear`)
     stocked with sculpted designer handbags (`leather-smooth-black` & `leather-tan` totes and flap bags with brass
     clasps) (done).
298. Added `soft-curve-furniture:waterfall-desk-tv-console` (**Stepped waterfall desk & TV console**,
     `packs/soft-curve-furniture.pack.ts`, `category: 'bedroom'`, `type: 'surfaces'`, `group: 'Desks'`, default
     `2.9 × 0.48 × 0.75 m`): continuous S-curve light-oak waterfall desk stepping smoothly down into a lower TV
     console (`0.45 m`) with a right floor-return waterfall leg, fluted oak drawer banks (`wood-slats-oak`) on both
     levels, twin minimalist tapered oak support legs in the centre junction between desk and TV console, and a
     sculpted matte-black turned left leg (plus an `All minimalist oak legs` model). Shape Editor supports
     independent `deskLength`, `tvLength`, and `tvHeight` with 3D handles (done).
299. Fixed `"Project could not be opened: The project data is invalid or corrupted."` caused when projects saved
     pack materials whose `texture.contrast` exceeded `1` (10 pack materials including `shelving:walnut-veneer`,
     `reclaimed-pine`, `powder-grey`, `black-iron-pipe`, `japanese-home:sugi-cedar`, etc., which were copied into
     `project.materials` and then rejected by `TextureRefSchema.contrast.max(1)` on reload) or placed ultra-thin
     objects (`height < 0.005`, e.g. `mats:clear-pvc-chair-mat` at `0.003 m`):
     - `src/packs/runtime.ts`: clamps pack material numeric fields (`contrast`, `scale`, `roughness`, `metalness`,
       `opacity`, `emissiveIntensity`) to `MaterialSchema` bounds.
     - `src/storage/migrations/index.ts`: `sanitizeMaterials` automatically clamps out-of-range material numbers on
       load so already-affected projects reopen without data loss.
     - `src/domain/model/schema.ts`: lowered `PlacedObjectSchema.height` min from `0.005` to `0.001` (1 mm).
     - `src/features/editor/EditorPage.tsx`: surfaces `ProjectImportError.details` on open errors so any schema
       issue is immediately visible.
     - `src/data/assets/assetRules.test.ts` & `src/storage/migrations/index.test.ts`: added schema guard tests for
       every catalogue material and item (done).
300. Improved handbag visibility in `wardrobes-fullheight:l-corner-wardrobe-full-height` (`glass-bag-return` /
     `glass-bag-return-empty`, `packs/wardrobes-fullheight.pack.ts`): added ultra-clear `showcase-glass` (`opacity:
     0.07`, `roughness: 0.02`, 3 mm pane), slimmed door frames to 2 cm, moved the sculpted designer bags forward
     toward the glass (`0.68` depth) with fuller proportions and larger brass clasps, and positioned the warm shelf
     LED strips forward to illuminate the fronts of every bag (done).
301. Added `shelving:single-floating-shelf` (**Single floating wall shelf**, `packs/shelving.pack.ts`,
     `category: 'living'`, `type: 'storage'`, `group: 'Bookcases & shelves'`, wall-mounted `1.05 × 0.22 × 0.44 m` at
     `1.45 m` elevation): a thick single-tier floating oak plank (`plankThick` Shape Editor param, finish variants for
     oak/light oak/walnut/warm white/matte black) with 5 interchangeable decor styling models (`books-art-vase`,
     `books-stack-tray`, `ceramics-plant` with a model-specific `foliage` slot, `gallery-frames`, and `empty`) (done).
302. Updated `arch-shoe-cabinet:arch-groove-shoe-cabinet` (`right-open-coat-niche` model in
     `packs/arch-shoe-cabinet.pack.ts`): lowered the right bench section to chair height (`0.40 m` oak base + `0.05 m`
     separate rounded-edge `fabric-linen` seat pad `seatPad` = `0.45 m` seated height) with a low white drawer front
     underneath and automatic cushion stretching with `coatBayWidth` (up to `1.8 m`); replaced the hanging rod with two
     horizontal oak cleats carrying turned wooden mushroom peg hooks (`móc nấm`) scaling with width plus a hung cream
     brimmed hat, draped mint coat and folded black umbrella (`hangItems` toggle); and added an S-curved wooden outer
     side screen panel partially enclosing the rear of the open bench niche (done).
303. Added `soft-curve-furniture:organic-cane-coffee-table` (**Organic oak & cane coffee table**,
     `packs/soft-curve-furniture.pack.ts`, `category: 'living'`, `type: 'surfaces'`, `group: 'Coffee tables'`,
     `1.25 × 0.78 × 0.38 m`): asymmetric cloud/bean-shaped warm natural oak tabletop (`warm-natural-oak`) on two angled
     rounded-U solid oak sled legs inset with woven rattan cane webbing (`cane-natural`), styled by default (`styled`
     model + `clean` table-only model) with two stacked hardcover coffee-table books, a footed travertine pedestal bowl
     (`aged-stone-vase`), and an ovoid stoneware vase holding 9 arching silver-sage eucalyptus stems
     (`eucalyptus-sage`) (done).
304. Upgraded corner pillows on `sofas:one-arm-open-end-sofa` (`packs/sofas.pack.ts`) and
     `structures:storage-window-seat` (`packs/structures.pack.ts`) to paired karate-chopped throw pillows (5-slice
     lofted `prism` silhouettes with top V-dip & pointed ears) pushed cleanly into both left and right corners — 1
     olive-sage green (`fabric-velvet-sage`) + 1 warm white (`fabric-white-cotton` / `fabric-boucle`) per corner,
     leaving the middle open (done).
305. Added `branded-household:ikea-lennart-drawer-unit` (**IKEA LENNART 3-tier mesh drawer unit**,
     `packs/branded-household.pack.ts`, `category: 'office'`, `type: 'storage'`, `group: 'Office storage'`, published
     size `0.30 × 0.34 × 0.56 m`, `559,000 VND`): slim 14 mm powder-coated steel tubular frame with front floor bar,
     2 rear swivel castors, rear diagonal X-brace wire, perforated steel mesh top tray (`lennart-perforated-mesh`
     pattern), and 3 slide-out perforated mesh basket drawers in White / Dark grey / Matte black, with `closed` and
     `top-open` models (done).
306. Upgraded Library & Materials search (`src/features/library/search.ts`, `LibraryPanel.tsx`, `MaterialUI.tsx`) to
     order-independent, accent-insensitive, punctuation-tolerant multi-word matching (`prepareSearchQuery` /
     `matchesPreparedQuery`): every search token only needs to appear anywhere in the item metadata (so `"Single shelf"`
     and `"shelf single"` both find `"Single floating wall shelf"`), and punctuation/hyphens are normalized as word
     separators and stripped forms (so `"single"`, `"shelf"`, `"single shelf"`, `"singleshelf"` all match
     `"Single-shelf"` or `"Arch-groove shoe cabinet"`), with unit tests in `src/features/library/search.test.ts` (done).
307. Added `soft-curve-furniture:curved-headboard-wall-panel` (**Curved headboard accent wall panel**,
     `packs/soft-curve-furniture.pack.ts`, `category: 'bedroom'`, `type: 'structure'`, `group: 'Built-ins'`,
     wall-mounted `2.1 × 0.036 × 2.5 m`): curved-top decorative accent wall panel in textured natural grasscloth
     (`grasscloth-natural`) framed by a continuous slim raised warm-white perimeter moulding (`paint-warm-white`) with
     Shape Editor controls (`cornerRadius`, `trimWidth`, `showTrim`), 5 material finish variants, and 2 models
     (`arch-panel` standalone + `with-backing` full-height backing wall) (done).
308. Added `shelving:a-frame-rack-mirror` (**A-frame clothes rack with mirror & storage boxes**,
     `packs/shelving.pack.ts`, `category: 'bedroom'`, `type: 'storage'`, `group: 'Wardrobes'`, `1.05 × 0.44 × 1.65 m`):
     clean empty natural-pine A-frame garment rack with an empty wooden hanging bar, two slatted wood shelves, a tall
     vertical wood-framed reflective mirror (`glass-mirror`) standing on the upper shelf (default right side, plus left
     side and no-boxes models), two minimalist matte-white lidded storage boxes with wood dot pulls on the lower shelf,
     and Shape Editor controls (`mirrorWidth`, `shelfGap`) (done).
309. Updated `sofas:one-arm-open-end-sofa` (`packs/sofas.pack.ts`): changed default `openEnd` from `0.26 m` to `0 m` so
     the backrest extends flush all the way across the open end of the sofa by default (while remaining adjustable in
     Shape Editor `0..0.55 m`); also smoothed the karate-chopped pillows on `sofas:one-arm-open-end-sofa` and
     `structures:storage-window-seat` to a single clean central pillow dome + pinched karate-chop flange (removing the
     triple-lobe bumps) (done).
310. Added `wardrobes-fullheight:straight-wardrobe-glass-bag-showcase` (**Straight wardrobe with right glass bag
     showcase, full height**, `packs/wardrobes-fullheight.pack.ts`, `category: 'bedroom'`, `type: 'storage'`,
     `group: 'Wardrobes'`, `2.6 × 0.6 × 2.7 m`, resizable `1.4–4.8 m`): straight floor-to-ceiling counterpart of
     `l-corner-wardrobe-full-height` (no L-return) with closed white slab doors + black bar pulls on the left, a
     Shape-editable (`showcaseWidth`, `0.36–1.6 m`) right-hand 4-tier warm-LED ultra-clear `showcase-glass` luxury
     handbag showcase over a closed lower cupboard, oak carcass default (plus greige/white/oak/navy variants), and
     `with-bags` (default) / `empty` models (done).
311. Added `branded-appliances-vn:karofi-kaq-d36` (**Karofi KAQ-D36 RO water purifier**,
     `packs/branded-appliances-vn.pack.ts`, `category: 'kitchen'`, `type: 'appliances'`, `group: 'Small appliances'`,
     published cabinet `0.31 × 0.38 × 0.96 m`, `1.16 m` overall with top gooseneck tap, `4,590,000 VND`): standing
     10-stage Smax RO purifier with jet-black edge-to-edge tempered glass front & top deck (`fridge-glass-black`),
     dark powder-coated steel chassis, Karofi blue accent stripe & status dots (`karofi-blue`), removable drip tray
     grate, and a gleaming chrome gooseneck drinking tap with quarter-turn lever handle (plus Slate grey & White
     finish variants) (done).
312. Added `both-arms` (**Both arms (4 corner pillows)**) model variant to `sofas:one-arm-open-end-sofa`
     (`packs/sofas.pack.ts`): adds matching left and right monolithic track armrests with symmetric seat & backrest
     modules, 4 corner karate-chopped olive-green & white throw pillows, and `armWidth` / `seatHeight` Shape Editor
     controls (done).
313. Added `beauty:marble-oval-vanity-set` (**Oval marble vanity set with LED mirror & petal chair**,
     `packs/beauty.pack.ts`, `category: 'bedroom'`, `type: 'surfaces'`, `group: 'Vanity & dressing tables'`,
     `1.48 × 0.90 × 1.32 m`): stadium/oval gold-veined Calacatta marble tabletop (`calacatta-gold-marble`) over a
     gloss-white two-drawer rounded apron, architectural brushed-gold right leg frame & rear stretcher, stepped
     two-drawer side chest on splayed gold legs with gold support bracket, round tabletop warm-LED mirror on an oval
     gold base, blush-pink 4-petal scalloped velvet vanity chair (`velvet-petal-pink`), styled tabletop cosmetics,
     dried-flower vase, gold photo frame & side-chest magazines, Shape Editor controls (`cabinetWidth`, `tableHeight`),
     3 chair/finish variants, and 4 models (`side-left`, `side-right`, `side-left-clean`, `no-chair`) (done).
314. Added `soft-curve-furniture:earth-tone-geometric-painting` (**Warm earth-tone abstract geometric painting**,
     `packs/soft-curve-furniture.pack.ts`, `category: 'decor'`, `type: 'decor'`, `group: 'Abstract paintings'`,
     wall-mounted `1.05 × 0.032 × 0.78 m`, resizable): procedural warm mid-century earth-tone geometric abstract print
     (`earth-tone-geometric` pattern & `earth-tone-geometric-art` material — olive-umber hill, curved caramel band,
     sweeping parchment arch, terracotta-sand triangle, dark walnut & espresso crescents) behind a crisp off-white
     museum mat and slim walnut wood frame (`matted-frame` default, plus `gallery-float` and `frameless-canvas` models
     and oak/black/brass/white frame variants) (done).
315. Added two matching warm toasted oat-sand wall materials in `packs/soft-curve-furniture.pack.ts`:
     `woven-oat-linen-wall` (**Warm oat woven linen wallpaper**, `category: 'paint'`, seamless periodic
     `woven-oat-linen` woven linen/grasscloth plaster pattern) and `warm-oat-plaster` (**Warm oat sand plaster**,
     `category: 'plaster'`, `#bda78e` matte plaster), plus added `oat-linen-white` finish variant on
     `soft-curve-furniture:curved-headboard-wall-panel` (done).
316. Added **Move to top** (`moveOptionToTop` in `src/domain/commands/options.ts`) to the Layout Options row context /
     more (`…`) menu in `src/features/editor/OptionSwitcher.tsx`, allowing any option to be moved straight to the first
     position in one click (disabled when already first, undoable and synced) (done).
317. Added bulk option-item actions to the Layout Options row context / more (`…`) menu in
     `src/features/editor/OptionSwitcher.tsx`: **Add all items to collection (N)** (submenu listing every project
     collection plus **New collection with these items…**) and **Favourite all items (N)**, powered by `optionItemIds`
     (`src/domain/commands/collections.ts`), `addFavouriteAssets` (`src/state/uiStores.ts`), and
     `addOptionItemsToCollection` / `favouriteOptionItems` (`src/features/library/collections.ts`), collecting every
     placed item in that option across all rooms/layers regardless of visibility or active option (done).
318. Added `soft-curve-furniture:pill-floating-tv-console` (**Sage & woven-rattan pill floating TV console**,
     `packs/soft-curve-furniture.pack.ts`, `category: 'living'`, `type: 'storage'`, `group: 'Media units'`,
     wall-mounted `1.5 × 0.34 × 0.24 m`): horizontal pill-shaped floating TV unit in muted eucalyptus-sage lacquer
     (`muted-sage-lacquer`) with a true 3D recessed front pill rim (`rimThick` Shape Editor param), two half-pill woven
     natural-rattan drawers (`woven-rattan-drawer`) with matte-black turned round knobs, and styled tabletop props in
     the default `styled` model (matte-black photo frame with misty blush print + compact plump sage-and-white
     vertically striped ceramic bottle vase `striped-sage-ceramic` holding a low ~32 cm arching olive-leaf & berry
     branch sized to clear a wall-mounted TV), plus a `clean` model and warm-white / oak / greige variants (done).
319. Added `soft-curve-furniture:sliding-pegboard-led-mirror` (**Sliding LED wall mirror with walnut pegboard**,
     `packs/soft-curve-furniture.pack.ts`, `category: 'bedroom'`, `type: 'decor'`, `group: 'Mirrors'`, wall-mounted
     `0.96 × 0.16 × 1.56 m`): wall-mounted full-length rounded LED mirror (`sliding-mirror-led` perimeter halo +
     touch power ring + exposed top/bottom steel slide rails) paired with a sliding warm walnut perforated pegboard
     panel (`walnut-pegboard-mat`), 4 wooden peg hooks, 5 staggered rounded walnut shelves, and curated decor in the
     default `open-right` and mirrored `open-left` models (draped scarf, yellow smiley charm, cream headphones, reed
     diffuser, white desk clock, framed portrait on book, potted mini cactus, postcard print, retro flip clock,
     Bluetooth speaker and compact camera), plus an `open-clean` empty-shelves model (done).
320. Updated `l-desks:soft-curve-avocado-l-desk-left` / `-right` (**Soft-curve two-person L desk**,
     `packs/l-desks.pack.ts`): replaced the tapered round legs with straight square-section white legs (`4.2 × 4.2 cm`)
     and anchored the 40 cm left-wing under-desk drawer flush right up against the aligned pair of end square legs
     (`4 mm` clearance) so it stays glued beside the legs across every resize and Shape Editor length change (done).
321. Added `left-two-drawers` (**2 drawers left, wood panel right**) model variant to `structures:storage-window-seat`
     (`packs/structures.pack.ts`, alongside `full-drawers` default): keeps only the 2 left-hand drawers with pulls and
     replaces the remaining right front span with a single continuous flush solid wood panel so a sofa or cabinet can
     sit against the right end cleanly (done).
322. Added `soft-curve-furniture:tennis-pegboard-wall` (**White tennis pegboard with Blade V9 racket, navy bag & cap**,
     `packs/soft-curve-furniture.pack.ts`, `category: 'bedroom'`, `type: 'decor'`, `group: 'Wall art'`, wall-mounted
     `0.50 × 0.22 × 1.00 m`): 50 × 100 cm white slotted wall pegboard (`white-slotted-pegboard`) with black hooks and
     open wire ball basket holding 3 optic-yellow tennis balls (`tennis-ball-yellow`), hanging emerald metallic Blade
     V9 tennis racket (`blade-v9-emerald`, cutout `tennis-strings-bed`, mint-jade `jade-mint-grip` overgrip), navy
     drawstring tennis backpack (`navy-tennis-bag`) with matching mint-jade insulated water bottle + yellow ball pouch
     + bunny charm, and a forest-green baseball cap (`cap-forest-green`), plus an `empty-board` model (done).
323. Added `soft-curve-furniture:two-tier-dumbbell-rack` (**Two-tier white tubular dumbbell rack**,
     `packs/soft-curve-furniture.pack.ts`, `category: 'hobbies'`, `type: 'activities'`, `group: 'Fitness'`,
     `0.48 × 0.28 × 0.44 m`): compact two-tier matte-white powder-coated tubular steel rack with rounded inverted-U side
     arches, flat lipped steel trays, black rubber feet, and 6 matte-black rubber hex dumbbells lined up three across
     front-to-back on both top and bottom tiers (`full-six` default, plus `bottom-single` and `empty-rack` models and
     black/cream/sage rack variants) (done).
324. Hardened live-editing reconnect & error reporting (`src/sync/live.ts`, `src/sync/LiveUI.tsx`,
     `src/features/editor/save.ts`, `src/features/editor/EditorShell.tsx`): classified `fetchRoom` failures into
     `auth` (401 → signs out & sets `signin`), `denied` (403/404 → permanent `error` with real reason shown in
     `teamSaveState`), and `transient` (network/timeout/5xx → stays `offline` and auto-retries with exponential backoff
     plus instant retry on `online` / tab wake instead of getting stuck permanently in `error`); added a 1-tap
     **Reconnect** button in `LiveDialog` when offline or errored (done).
325. Added `no-mirror` (**No mirror + 2 white boxes**) model variant to `shelving:a-frame-rack-mirror`
     (`packs/shelving.pack.ts`), keeping the A-frame rack, two slatted wood shelves and two minimalist white boxes
     without the vertical mirror; also cleared all bowls, colander and jars from the top-most tier of
     `studio-living:black-wire-kitchen-rack` (`packs/studio-living.pack.ts`, top shelf now clear at `1.28 m`) (done).
326. Added `soft-curve-furniture:power-tool-kit-box` (**Red modular toolbox with cordless drill & rotary hammer**,
     `packs/soft-curve-furniture.pack.ts`, `category: 'hobbies'`, `type: 'activities'`, `group: 'Creative'`,
     `0.56 × 0.41 × 0.52 m`): rugged red-and-black PACKOUT-style modular tool case (`tool-case-red`) with 4 brushed
     aluminium corner rails, chrome wire latches, front folding grip handle and stepped black interlocking lid, topped
     with a cordless hammer drill/driver (left) and an L-motor SDS-Plus rotary hammer with gunmetal gearbox, vertical
     auxiliary handle and 5.0 Ah batteries (right) in `with-tools` (default), plus a `box-only` model and yellow/teal
     variants (done).
327. Added `entryway-essentials` model (**Entryway gear (keys, ID badge, cap, glasses & tote)**) to
     `soft-curve-furniture:tennis-pegboard-wall` (`packs/soft-curve-furniture.pack.ts`): keeps the exact same 50 × 100 cm
     white slotted pegboard outline while swapping in 5 hooks, a top-right catch-all tray shelf with black sunglasses,
     mail & cognac card wallet, a forest-green baseball cap, house keys bunch (brass + silver + cognac leather fob),
     matte-black car smart key fob, employee ID badge on a navy lanyard, a natural canvas tote bag and a bottom-right
     wire basket with mail, sanitizer & coin pouch (done).
328. Added `soft-curve-furniture:coastal-wave-impasto-painting-portrait` (`0.78 × 0.04 × 1.05 m`) and paired
     `soft-curve-furniture:coastal-wave-impasto-painting-landscape` (`1.20 × 0.04 × 0.82 m`, `variantOf` portrait)
     (**Textured ocean wave & sand impasto painting — portrait / landscape**, `packs/soft-curve-furniture.pack.ts`,
     `category: 'decor'`, `group: 'Abstract paintings'`): procedural `coastal-wave-impasto` relief-shaded canvas
     (`normalStrength: 1.15`) depicting cool misty grey-white seafoam, a sculpted white breaking impasto wave with
     brushed caramel water curls and cast shadow, wet amber sand wash and fine-grained warm beach sand below, set in
     a slim natural oak gallery float frame with `matted-frame` and `frameless-canvas` models + frame color variants
     (done).
329. Added two new models to `studio-living:black-wire-kitchen-rack` (`packs/studio-living.pack.ts`, keeping default
     `kitchen-baskets` unchanged): `empty-rack` (**Empty wire rack**, bare 4-tier matte-black wire shelving frame) and
     `milwaukee-workshop` (**White boxes, Milwaukee toolbox (tier 2) & drills (tier 3)**, 3 minimalist white lidded
     storage boxes on tier 1, the red/black Milwaukee PACKOUT modular toolbox on tier 2, and the cordless drill/driver
     + SDS-Plus rotary hammer on tier 3, leaving the top tier clear) (done).
330. Kept hanging plants (such as `plant-hanging-pothos` and all ceiling-mounted `plants` assets) always visible when
     ceilings / ceiling fixtures are hidden: `isAssetHidden` now exempts `category === 'plants'` from `CEILING_CATEGORY`
     (they remain toggleable via their own `plants` category chip), and `isCeilingItem` exempts `type === 'plants'` so
     the guest walkthrough also keeps hanging plants visible while orbiting with ceilings off (`src/data/assets/catalog.ts`,
     `src/data/assets/catalog.test.ts`, `src/features/exports/guestExport.test.ts`) (done).
331. Added two drawer-layout models to built-in `desk` (**Desk**, `src/data/assets/office.ts`, keeping `standard`
     pencil drawer + 2-drawer right pedestal as default): `right-one-drawer` (**Single drawer on the right**, 1 hanging
     drawer on the right side only) and `no-drawers` (**No drawers (clean desk)**, clean open space underneath) (done).
332. "Add LG LDT14BLA4 with its accurate specs" → `branded-appliances-vn:lg-ldt14bla4` (**LG LDT14BLA4 QuadWash TrueSteam
     dishwasher**, `packs/branded-appliances-vn.pack.ts` 1.2.0, group Cleaning): freestanding 600 × 850 × 600 mm (W × H × D),
     matte black worktop, cabinet and flat door, a flush black control strip across the top of the door with a lit
     seven-segment readout ("1:39") in the middle and printed touch keys either side, a shadow grip, recessed kick plate
     and levelling feet (height ±2 cm). Specs from LG Vietnam (lg.com/vn/may-rua-bat/ldt14bla4), FPT Shop and Meta.vn: 14
     place settings, 10 programmes, QuadWash + TrueSteam + Inverter Direct Drive, auto door-open drying, ThinQ Wi-Fi, 41 dB,
     1600–1800 W, 9.6 L per cycle, 51 kg, matte black (PCM) with a stainless tub. Price 18,990,000 ₫ (FPT Shop; LG's list
     price 24,990,000 ₫, Meta 16,690,000 ₫ at the time). Sources disagree on the programme count (LG lists 13 option names,
     FPT/Meta say 10), spray arms and warranty; FPT's colour picker says silver though its text says matte black. Services
     `power:dedicated water drain` like the other dishwashers (done).
333. "Each option to have styles. Style only stores look and feel (colour, textures etc.), wired to all material slots";
     "if user is editing material from current style, just only save to that style slot and don't ask anything, but allow
     a toggle to also apply to other styles"; "make sure collab editing takes this into account"; "styles are from each
     option, visually indicate that" → Styles (§9 "Styles"): per-option looks over every material slot, switching per
     person, the Style control joined to its option ("Option A › Style 1", "Styles of Option A"), material edits scoped to
     the style shown with "Also apply to other styles", synced per element and per style for the team (each person views
     their own style), undo back to the style, presence, and a Style picker in the guest viewer (done).
