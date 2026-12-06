import { create } from 'zustand';
import type { Measurement, Opening, OpeningDesign, OpeningKind, PlacedObject, Vec2, WallRole } from '@/domain/model/schema';
import type { MaterialTarget } from '@/domain/commands/entities';
import type { ServiceHost, ServicePointKind, ServiceSystem } from '@/domain/model/services';
import { useProjectStore } from './projectStore';

export type ToolId = 'select' | 'pan' | 'wall' | 'curve' | 'room' | 'opening' | 'place' | 'measure' | 'split' | 'extend' | 'callout' | 'service' | 'run';
/** Which line of a new wall follows the drawn points: its centreline or one of its faces. */
export type WallReference = 'center' | 'left' | 'right';
export type Workspace = 'plan' | '3d' | 'split' | 'walk';
export type PlanMode = 'draft' | 'furnished' | 'presentation';
export type SelKind = 'wall' | 'node' | 'opening' | 'object' | 'room' | 'callout' | 'service' | 'run';
export type LibraryTab = 'build' | 'furniture' | 'structure' | 'materials';
/** Structural tools in the Build tab. (Columns, beams and similar pieces are furniture-library items.) */
export type BuildGroup = 'walls' | 'doors' | 'windows';

export interface SelItem {
  kind: SelKind;
  id: string;
}

/** The finish slot being edited in the material panel docked beside the Inspector. */
export interface MaterialPickerRequest {
  /** Identifies the slot row (target + label), so the same row can toggle the panel and show it is active. */
  key: string;
  /** Slot name shown in the panel header, e.g. "Floor" or "Body". */
  label: string;
  target: MaterialTarget;
  /** Material shown when the target has none of its own yet (e.g. default glazing). */
  fallbackId: string;
}

export interface PlanCamera {
  cx: number;
  cy: number;
  /** Screen pixels per metre. */
  zoom: number;
}


export interface SnapSettings {
  grid: boolean;
  geometry: boolean;
  angle: boolean;
  guides: boolean;
}

/** What a duplicated door or window is inserted as (see `EditorState.openingTemplate`). */
export type OpeningTemplate = Omit<Opening, 'id' | 'wallId' | 'offset'>;

/** What a duplicated item is placed with (see `EditorState.placeTemplate`). */
export interface PlaceTemplate {
  assetId: string;
  width: number;
  depth: number;
  height: number;
  elevation: number;
  mirrored: boolean;
  materials: Record<string, string>;
  model?: string;
  /** Shape-editor changes of the original (the copy is built the same). */
  edits?: PlacedObject['edits'];
  name: string | null;
}

/**
 * The shape editor ("edit mode") on one item: the item alone in the 3D view, its sub-items
 * highlighted and editable. `part` is the picked part (index in the item's parts), `hover` the part
 * under the pointer, `section` the section whose field is active; `returnTo` is the view to go back to.
 */
/** A section of an item in the shape editor: a compartment across (x) or a level up (y), counted from the left / bottom. */
export interface ShapeSection {
  axis: 'x' | 'y';
  index: number;
}

export interface ShapeEditState {
  objectId: string;
  /** The picked component (a compartment or level): outlined, its edges' handles bright. */
  section: ShapeSection | null;
  /** The section under the pointer or a hovered field (a light box). */
  hover: ShapeSection | null;
  /** The setting whose handle or field is hovered or dragged (handle and field highlighted). */
  param: string | null;
  returnTo: Workspace;
}

export interface EditorState {
  tool: ToolId;
  wallRole: WallRole;
  wallThickness: number | null;
  /** Wall preset applied to newly drawn walls (see domain/model/wallPresets), or null for plain walls. */
  wallPreset: string | null;
  wallReference: WallReference;
  openingKind: OpeningKind;
  /** Designs for newly inserted doors / windows (null = the kind's default look). */
  doorDesign: OpeningDesign | null;
  windowDesign: OpeningDesign | null;
  /** Finish set for the next door / window placed: a finish id or `user:<id>`; null = the default look. */
  doorFinish: string | null;
  windowFinish: string | null;
  placeAssetId: string | null;
  placeRotation: number;
  /**
   * Placement of a copy (Duplicate): the item's own size, elevation, finishes, model and name, used
   * while `placeAssetId` is its asset. Cleared whenever something else sets `placeAssetId`.
   */
  placeTemplate: PlaceTemplate | null;
  /**
   * Insertion of a copied door or window (Duplicate): every setting of the original, used while
   * `openingKind` is its kind. Cleared whenever something else sets `openingKind`.
   */
  openingTemplate: OpeningTemplate | null;
  /** Colour variant chosen per asset in the library (asset id → variant id); new items are placed in it. */
  variantChoice: Record<string, string>;
  /** Model variant chosen per asset in the library (used for new items). */
  modelChoice: Record<string, string>;
  selection: SelItem[];
  hover: SelItem | null;
  workspace: Workspace;
  planMode: PlanMode;
  chromeHidden: boolean;
  libraryOpen: boolean;
  libraryTab: LibraryTab;
  /** Asks the library to show an item's card (Inspector → Show in library); the nonce re-triggers it. */
  libraryReveal: { assetId: string; nonce: number } | null;
  /** Library: show this collection in the furniture tab (set after creating one). */
  libraryCollection: { id: string; nonce: number } | null;
  buildGroup: BuildGroup;
  libraryWidth: number;
  /** Desktop 3D view settings panel shown; when false it is stashed behind the rail's View button (P). */
  viewPanelOpen: boolean;
  /** Project overview in the Inspector's place whenever nothing is selected, in every view (top-bar toggle). */
  projectPanelOpen: boolean;
  /** Item layers panel (top-bar Layers button): organise placed items into user layers. */
  layersPanelOpen: boolean;
  snap: SnapSettings;
  gridVisible: boolean;
  planCamera: PlanCamera;
  /** Request for the plan canvas to fit the plan on next render. */
  fitRequest: number;
  /** Bumped by Focus: the plan and the 3D view close in on the selection (3D also orbits around it). */
  focusRequest: number;
  cursor: Vec2 | null;
  snapLabel: string | null;
  hint: string | null;
  /**
   * Measurements kept for this session only: a view-only project cannot save them (saved ones live in
   * `project.measurements`, see features/measure/measures.ts).
   */
  measurements: Measurement[];
  /** The measurement under the pointer in the Measure tool (Delete removes it). */
  measureHover: string | null;
  /** Currently focused material in the material editor. */
  activeMaterialId: string | null;
  /** Open finish picker panel (desktop), or null. Closed when the selection changes. */
  materialPicker: MaterialPickerRequest | null;
  /** 3D: request to move the camera to a preset id or a named view. */
  cameraRequest: { view: string; nonce: number } | null;
  /**
   * Services mode (rail → Services, U): the house turns X-ray and only power and plumbing points, runs,
   * connections and the items that need them show; everything else is hidden from view and picking.
   */
  servicesMode: boolean;
  /** Systems shown in Services mode. */
  servicesShown: Record<ServiceSystem, boolean>;
  /** Point kind the services point tool places, and the host it is forced into (null = the kind's default). */
  serviceKind: ServicePointKind;
  serviceHost: ServiceHost | null;
  /** Run tool: system, level (drain runs are floor only), hot water line, wall-run height. */
  runSystem: ServiceSystem;
  runLevel: ServiceHost;
  runHot: boolean;
  runHeight: number;
  /**
   * Dedicated Comments & Notes mode (top-bar Comments icon, K): opens the Comments panel, shows all
   * notes, and restricts viewport & keyboard operations to note-only actions (like Figma comment mode).
   * Picking another tool or mode leaves it.
   */
  notesMode: boolean;
  /** Note id currently hovered in the Comments panel (highlights the note and its linked object/room). */
  hoveredNoteId: string | null;
  /**
   * Shape editor on an item (Inspector → Edit shape, or its right-click menu). While on, no other tool,
   * mode or view can start: those requests are dropped (see `set` and `setTool`).
   */
  shapeEdit: ShapeEditState | null;
  /**
   * Group isolation (double-click a group, like Illustrator): the group's own items are selected and
   * edited one by one while everything else is X-ray, faded and out of reach. Null = off. See
   * features/editor/isolation.ts.
   */
  isolatedGroupId: string | null;
  /** Light or dark illumination of the 3D house (independent of the software's UI theme). */
  houseLighting: 'light' | 'dark';

  setTool(tool: ToolId): void;
  setSelection(sel: SelItem[]): void;
  toggleSelection(item: SelItem): void;
  clearSelection(): void;
  setHover(item: SelItem | null): void;
  set(partial: Partial<EditorState>): void;
  requestFit(): void;
  requestFocus(): void;
  requestCamera(view: string): void;
}

/** Tools that only look: all that view-only mode (how projects open) offers. */
export const VIEW_ONLY_TOOLS: ToolId[] = ['select', 'pan', 'measure'];

const viewOnly = () => useProjectStore.getState().readOnly;

/**
 * A request without what view-only mode does not allow: drawing and placing tools, the library (where items are
 * placed from), Comments & notes, Connections and the shape editor.
 */
function withoutEditing(partial: Partial<EditorState>): Partial<EditorState> {
  const p = { ...partial };
  if (p.tool && !VIEW_ONLY_TOOLS.includes(p.tool)) delete p.tool;
  if (p.libraryOpen) delete p.libraryOpen;
  if (p.notesMode) delete p.notesMode;
  if (p.servicesMode) delete p.servicesMode;
  if (p.shapeEdit) delete p.shapeEdit;
  return p;
}

export const useEditorStore = create<EditorState>((set) => ({
  tool: 'select',
  wallRole: 'interior',
  wallThickness: null,
  wallPreset: null,
  wallReference: 'center',
  openingKind: 'door-single',
  doorDesign: null,
  windowDesign: null,
  doorFinish: null,
  windowFinish: null,
  placeAssetId: null,
  placeRotation: 0,
  placeTemplate: null,
  openingTemplate: null,
  variantChoice: {},
  modelChoice: {},
  selection: [],
  hover: null,
  workspace: 'plan',
  planMode: 'draft',
  chromeHidden: false,
  libraryOpen: true,
  libraryTab: 'furniture',
  libraryReveal: null,
  libraryCollection: null,
  buildGroup: 'walls',
  libraryWidth: 416,
  // Opened on demand (top-bar button or P), not every time the 3D view is shown.
  viewPanelOpen: false,
  projectPanelOpen: true,
  layersPanelOpen: false,
  snap: { grid: true, geometry: true, angle: true, guides: true },
  gridVisible: true,
  planCamera: { cx: 0, cy: 0, zoom: 60 },
  fitRequest: 0,
  focusRequest: 0,
  cursor: null,
  snapLabel: null,
  hint: null,
  measurements: [],
  measureHover: null,
  activeMaterialId: null,
  materialPicker: null,
  cameraRequest: null,
  servicesMode: false,
  servicesShown: { power: true, water: true, drain: true },
  serviceKind: 'socket',
  serviceHost: null,
  runSystem: 'power',
  runLevel: 'wall',
  runHot: false,
  runHeight: 0.3,
  notesMode: false,
  hoveredNoteId: null,
  shapeEdit: null,
  isolatedGroupId: null,
  houseLighting: 'light',

  // Picking another tool in Comments & notes mode leaves the mode (see the subscription below).
  // The shape editor allows no other tool; view-only allows only the tools that look (VIEW_ONLY_TOOLS).
  setTool: (tool) =>
    set((s) =>
      (s.shapeEdit && tool !== 'select') || (viewOnly() && !VIEW_ONLY_TOOLS.includes(tool)) ? s : { tool, hint: null, snapLabel: null },
    ),
  setSelection: (selection) =>
    set((s) => ({
      selection: s.notesMode ? selection.filter((x) => x.kind === 'callout') : expandSelection(selection),
    })),
  toggleSelection: (item) =>
    set((s) => {
      if (s.notesMode && item.kind !== 'callout') return s;
      // A grouped item toggles with its whole group.
      const items = s.notesMode ? [item] : expandSelection([item]);
      const exists = s.selection.some((x) => x.id === item.id);
      const ids = new Set(items.map((x) => x.id));
      return { selection: exists ? s.selection.filter((x) => !ids.has(x.id)) : [...s.selection, ...items.filter((x) => !s.selection.some((y) => y.id === x.id))] };
    }),
  clearSelection: () => set({ selection: [] }),
  setHover: (hover) => set((s) => (s.hover?.id === hover?.id && s.hover?.kind === hover?.kind ? s : { hover })),
  // Picking another item, door or window to place drops a Duplicate's template.
  set: (partial) =>
    set((s) => {
      const asked = viewOnly() ? withoutEditing(partial) : partial;
      const p = s.shapeEdit && !('shapeEdit' in asked) ? withoutOtherModes(asked) : asked;
      return {
        ...p,
        ...('placeAssetId' in p && !('placeTemplate' in p) ? { placeTemplate: null } : {}),
        ...('openingKind' in p && !('openingTemplate' in p) ? { openingTemplate: null } : {}),
      };
    }),
  requestFit: () => set((s) => ({ fitRequest: s.fitRequest + 1 })),
  requestFocus: () => set((s) => ({ focusRequest: s.focusRequest + 1 })),
  requestCamera: (view) => set({ cameraRequest: { view, nonce: Math.random() } }),
}));

/**
 * While the shape editor is on, requests that would start another tool, mode, panel or view are dropped
 * (the editor ends them itself when it starts and leaves through Done or Esc).
 */
function withoutOtherModes(partial: Partial<EditorState>): Partial<EditorState> {
  const p = { ...partial };
  if (p.tool && p.tool !== 'select') delete p.tool;
  if (p.workspace && p.workspace !== '3d') delete p.workspace;
  for (const k of ['servicesMode', 'notesMode', 'layersPanelOpen', 'libraryOpen', 'chromeHidden', 'viewPanelOpen'] as const) if (p[k]) delete p[k];
  delete p.placeAssetId;
  delete p.materialPicker;
  return p;
}

/**
 * Widens a selection to whole groups of placed items. Installed by the editor
 * (features/editor/groups.ts) so this store needs no project access; identity until then.
 */
let expandSelection: (sel: SelItem[]) => SelItem[] = (sel) => sel;
export function setSelectionExpander(fn: (sel: SelItem[]) => SelItem[]): void {
  expandSelection = fn;
}

const selectionKey = (sel: SelItem[]) => sel.map((s) => `${s.kind}:${s.id}`).join('|');

// The material panel belongs to the selection shown in the Inspector: close it when the selection changes or
// the Inspector goes away (walkthrough, hidden interface).
useEditorStore.subscribe((s, prev) => {
  if (!s.materialPicker) return;
  const selChanged = s.selection !== prev.selection && selectionKey(s.selection) !== selectionKey(prev.selection);
  if (selChanged || s.workspace === 'walk' || s.chromeHidden) s.set({ materialPicker: null });
});

/** Tools that belong to Comments & notes mode; any other tool leaves it. */
const NOTE_MODE_TOOLS: ReadonlySet<ToolId> = new Set(['callout', 'select', 'pan']);

// Comments & notes mode ends by itself when another tool or mode is picked: a drawing or placing tool,
// Connections, the Layers panel or the walkthrough (switching between 2D and 3D keeps it).
useEditorStore.subscribe((s, prev) => {
  if (!s.notesMode || !prev.notesMode) return;
  const otherTool = s.tool !== prev.tool && !NOTE_MODE_TOOLS.has(s.tool);
  const otherMode =
    (s.servicesMode && !prev.servicesMode) || (s.layersPanelOpen && !prev.layersPanelOpen) || (s.workspace === 'walk' && prev.workspace !== 'walk');
  if (otherTool || otherMode) s.set({ notesMode: false, hoveredNoteId: null, hover: null });
});

export const selectionIds = (sel: SelItem[]) => sel.map((s) => s.id);
