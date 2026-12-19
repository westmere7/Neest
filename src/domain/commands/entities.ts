import { isDividerWall } from '../model/schema';
import { current, isDraft } from 'immer';
import { DEFAULT_MATERIALS, MATERIAL_CATALOG_BY_ID } from '@/data/materials/catalog';
import { newId } from '../model/ids';
import { OPENING_PRESETS, ROOM_TYPE_LABELS } from '../model/defaults';
import { designFitsKind, designPatch } from '../model/openingDesigns';
import type {
  CameraPreset,
  MaterialDefinition,
  Opening,
  OpeningDesign,
  OpeningKind,
  PlacedObject,
  Project,
  Room,
  RoomType,
  Vec2,
  WallRole,
  WallSide,
} from '../model/schema';
import { computeWallNetwork, openingOffsetRange } from '../geometry/walls';
import { detectRoomFaces, matchFacesToRooms } from '../geometry/rooms';
import { rotate } from '../geometry/vec';
import { deleteCallouts, detachCallouts, duplicateCallouts } from './callouts';
import { deleteServices, duplicateServices } from './services';
import { deleteWalls, type D } from './walls';
import { inEveryOption } from './options';
import { parkedStyleMaterialIds, remapParkedStyles, remapStyles } from './styles';

const plain = (d: D): Project => (isDraft(d) ? (current(d) as Project) : (d as Project));
const snap = <T,>(x: T): T => (isDraft(x) ? (current(x) as T) : x);

// ───────────────────────── Openings ─────────────────────────

export interface AddOpeningArgs {
  wallId: string;
  kind: OpeningKind;
  offset: number;
  width?: number;
  height?: number;
  sillHeight?: number;
  swingSide?: 'left' | 'right';
  hinge?: 'start' | 'end';
  /** Design to apply (ignored when it does not fit the kind); absent = the kind's default look. */
  design?: OpeningDesign | null;
  /** Finish set to apply after the design (see `applyOpeningFinish`). */
  finish?: { materials: OpeningFinishMaterials; defs?: Record<string, MaterialDefinition> };
}

export function addOpening(d: D, args: AddOpeningArgs): string | null {
  const wall = d.walls[args.wallId];
  // Invisible room dividers hold no doors or windows.
  if (!wall || isDividerWall(wall)) return null;
  const preset = OPENING_PRESETS[args.kind];
  const isWindow = args.kind.startsWith('window');
  const isArchedDoor = args.kind === 'door-arched';
  if (isArchedDoor) ensureMaterial(d, 'wood-oak-light');
  const id = newId(isWindow ? 'win' : 'door');
  const opening: Opening = {
    id,
    wallId: args.wallId,
    kind: args.kind,
    offset: args.offset,
    width: args.width ?? preset.width,
    height: Math.min(args.height ?? preset.height, wall.height - 0.05),
    sillHeight: args.sillHeight ?? preset.sill,
    swingSide: args.swingSide ?? 'left',
    hinge: args.hinge ?? 'start',
    openAngle: 0,
    style: preset.style,
    frameMaterialId: isWindow ? DEFAULT_MATERIALS.windowFrame : isArchedDoor ? 'wood-oak-light' : DEFAULT_MATERIALS.doorFrame,
    panelMaterialId: isWindow ? DEFAULT_MATERIALS.glass : isArchedDoor ? 'wood-oak-light' : DEFAULT_MATERIALS.doorPanel,
  };
  if (args.design && designFitsKind(args.design, args.kind)) applyDesign(d, opening, args.design);
  d.openings[id] = opening;
  if (args.finish) applyOpeningFinish(d, [id], args.finish.materials, args.finish.defs);
  clampOpening(d, id);
  return id;
}

/** Materials of a door/window finish set: the frame and (doors) the leaf. */
export interface OpeningFinishMaterials {
  frame: string;
  panel?: string;
}

const isGlass = (d: D, id: string): boolean => (d.materials[id] ?? MATERIAL_CATALOG_BY_ID[id])?.category === 'glass';

/**
 * Applies a finish set to openings: the frame always, the leaf only on doors whose leaf is not
 * glass (windows keep their glazing). `defs` carries copies of project-only materials of a saved
 * finish (see `prepareVariantMaterials`).
 */
export function applyOpeningFinish(d: D, ids: string[], materials: OpeningFinishMaterials, defs?: Record<string, MaterialDefinition>): void {
  const m = prepareVariantMaterials(d, { ...materials }, defs);
  for (const id of ids) {
    const o = d.openings[id];
    if (!o || o.kind.startsWith('passage')) continue;
    if (m.frame) o.frameMaterialId = m.frame;
    if (m.panel && !o.kind.startsWith('window') && !isGlass(d, o.panelMaterialId)) o.panelMaterialId = m.panel;
  }
}

/** Keeps an opening within its host wall's clear range (never past a wall end or junction). */
export function clampOpening(d: D, id: string): void {
  const o = d.openings[id];
  if (!o) return;
  const net = computeWallNetwork(plain(d));
  const g = net.walls.get(o.wallId);
  if (!g) return;
  const avail = Math.max(0.2, g.clearEnd - g.clearStart);
  if (o.width > avail) o.width = avail;
  const [lo, hi] = openingOffsetRange(g, o.width);
  o.offset = Math.min(Math.max(o.offset, lo), hi);
  const maxH = g.z1 - o.sillHeight - 0.02;
  if (o.height > maxH) o.height = Math.max(0.2, maxH);
}

/** Applies a design and its suggested material (copied into the project like any assigned material). */
function applyDesign(d: D, o: Opening, design: OpeningDesign): void {
  const patch = designPatch(o, design);
  Object.assign(o, patch);
  for (const id of [patch.panelMaterialId, patch.frameMaterialId]) if (id) ensureMaterial(d, id);
}

/** Sets the design of openings whose kind it fits (others are left alone). */
export function setOpeningDesign(d: D, ids: string[], design: OpeningDesign): void {
  for (const id of ids) {
    const o = d.openings[id];
    if (o && designFitsKind(design, o.kind)) applyDesign(d, o, design);
  }
}

export function updateOpening(d: D, id: string, patch: Partial<Omit<Opening, 'id'>>): void {
  const o = d.openings[id];
  if (!o) return;
  if (patch.frameMaterialId) ensureMaterial(d, patch.frameMaterialId);
  if (patch.panelMaterialId) ensureMaterial(d, patch.panelMaterialId);
  Object.assign(o, patch);
  clampOpening(d, id);
}

// ───────────────────────── Objects ─────────────────────────

export interface PlaceObjectArgs {
  assetId: string;
  x: number;
  y: number;
  rotation?: number;
  width: number;
  depth: number;
  height: number;
  elevation?: number;
  materials?: Record<string, string>;
  name?: string | null;
  /** Model variant (omit for the asset's default model). */
  model?: string;
}

export function placeObject(d: D, args: PlaceObjectArgs): string {
  const id = newId('obj');
  const obj: PlacedObject = {
    id,
    assetId: args.assetId,
    name: args.name ?? null,
    x: args.x,
    y: args.y,
    elevation: args.elevation ?? 0,
    rotation: args.rotation ?? 0,
    width: args.width,
    depth: args.depth,
    height: args.height,
    mirrored: false,
    materials: { ...(args.materials ?? {}) },
    locked: false,
    hidden: false,
    ...(args.model ? { model: args.model } : {}),
  };
  d.objects[id] = obj;
  return id;
}

/**
 * Sets the model variant of items (undefined = the default model). Size, place and materials stay:
 * a model only changes the item's contents.
 */
export function setObjectModel(d: D, ids: string[], model: string | undefined): void {
  for (const id of ids) {
    const o = d.objects[id];
    if (!o) continue;
    if (model) o.model = model;
    else delete o.model;
  }
}

export function updateObjects(d: D, ids: string[], patch: Partial<Omit<PlacedObject, 'id'>>): void {
  for (const id of ids) {
    const o = d.objects[id];
    if (!o) continue;
    if (patch.materials) o.materials = { ...o.materials, ...patch.materials };
    const { materials: _m, ...rest } = patch;
    Object.assign(o, rest);
  }
}

/** Rotates objects about their own centres, or about the group centre when several are selected. */
export function rotateObjects(d: D, ids: string[], delta: number): void {
  const objs = ids.map((id) => d.objects[id]).filter(Boolean);
  if (!objs.length) return;
  const cx = objs.reduce((s, o) => s + o.x, 0) / objs.length;
  const cy = objs.reduce((s, o) => s + o.y, 0) / objs.length;
  for (const o of objs) {
    if (objs.length > 1) {
      const p = rotate({ x: o.x, y: o.y }, delta, { x: cx, y: cy });
      o.x = p.x;
      o.y = p.y;
    }
    o.rotation = normalizeRotation(o.rotation + delta);
  }
}

/**
 * Mirrors (flips) objects left-to-right: a single object toggles `mirrored` in its own local frame;
 * multiple objects reflect across the centroid plane perpendicular to the largest item's width axis.
 */
export function mirrorObjects(d: D, ids: string[]): void {
  const objs = ids.map((id) => d.objects[id]).filter(Boolean);
  if (!objs.length) return;
  if (objs.length === 1) {
    objs[0].mirrored = !objs[0].mirrored;
    return;
  }
  const cx = objs.reduce((s, o) => s + o.x, 0) / objs.length;
  const cy = objs.reduce((s, o) => s + o.y, 0) / objs.length;
  const lead = objs.reduce((best, cur) => (cur.width * cur.depth > best.width * best.depth ? cur : best), objs[0]);
  const alpha = lead.rotation;
  const nx = Math.cos(alpha);
  const ny = Math.sin(alpha);
  for (const o of objs) {
    const dot = (o.x - cx) * nx + (o.y - cy) * ny;
    o.x -= 2 * dot * nx;
    o.y -= 2 * dot * ny;
    o.rotation = normalizeRotation(2 * alpha - o.rotation);
    o.mirrored = !o.mirrored;
  }
}

export function normalizeRotation(r: number): number {
  const t = Math.PI * 2;
  let v = r % t;
  if (v < 0) v += t;
  if (Math.abs(v - t) < 1e-9) v = 0;
  return v;
}

export function translateObjects(d: D, ids: string[], delta: Vec2): void {
  for (const id of ids) {
    const o = d.objects[id];
    if (!o) continue;
    o.x += delta.x;
    o.y += delta.y;
  }
}

/** Duplicates objects and openings with an offset. Returns new ids (same order). */
export function duplicateEntities(d: D, ids: string[], offset: Vec2): string[] {
  const out: string[] = [];
  // Copies of grouped items form new groups (one per original group).
  const regroup = new Map<string, string>();
  for (const id of ids) {
    const o = d.objects[id];
    if (o) {
      const nid = newId('obj');
      const copy = { ...structuredClone(snap(o)), id: nid, x: o.x + offset.x, y: o.y + offset.y };
      if (o.groupId) {
        let g = regroup.get(o.groupId);
        if (!g) {
          g = newId('grp');
          regroup.set(o.groupId, g);
          d.groups ??= {};
          d.groups[g] = { id: g, name: `${d.groups[o.groupId]?.name ?? 'Group'} copy`.slice(0, 80) };
        }
        copy.groupId = g;
      }
      d.objects[nid] = copy;
      out.push(nid);
      continue;
    }
    const op = d.openings[id];
    if (op) {
      const nid = newId(op.kind.startsWith('window') ? 'win' : 'door');
      d.openings[nid] = { ...structuredClone(snap(op)), id: nid, offset: op.offset + op.width + 0.1 };
      clampOpening(d, nid);
      out.push(nid);
    }
  }
  out.push(...duplicateCallouts(d, ids, offset));
  out.push(...duplicateServices(d, ids, offset));
  return out;
}

// ───────────────────────── Deletion ─────────────────────────

/** Deletes any mix of walls, openings, objects, nodes, and rooms (a room deletes walls bounding only it). */
export function deleteEntities(d: D, ids: string[]): void {
  // Callouts on deleted items and rooms stay put as spot callouts.
  detachCallouts(d, new Set(ids));
  deleteCallouts(d, ids);
  deleteServices(d, ids);
  const wallIds: string[] = [];
  for (const id of ids) {
    if (d.objects[id]) delete d.objects[id];
    else if (d.openings[id]) delete d.openings[id];
    else if (d.walls[id]) wallIds.push(id);
    else if (d.nodes[id]) {
      for (const w of Object.values(d.walls)) if (w.a === id || w.b === id) wallIds.push(w.id);
    } else if (d.rooms[id]) wallIds.push(...exclusiveRoomWalls(plain(d), id));
  }
  if (wallIds.length) deleteWalls(d, [...new Set(wallIds)]);
  pruneGroups(d);
}

// ───────────────────────── Groups ─────────────────────────

/** Groups the objects among `ids` (two or more) into one new group; earlier groups of those items are merged in. Returns its id or null. */
export function groupObjects(d: D, ids: string[], name?: string, description?: string): string | null {
  const objs = ids.map((id) => d.objects[id]).filter(Boolean);
  if (objs.length < 2) return null;
  d.groups ??= {};
  const id = newId('grp');
  d.groups[id] = { id, name: (name ?? `Group ${Object.keys(d.groups).length + 1}`).slice(0, 80) };
  if (description?.trim()) d.groups[id].description = description.trim().slice(0, 500);
  for (const o of objs) o.groupId = id;
  pruneGroups(d);
  return id;
}

/** Removes the groups of the given objects (every member of each group is released). */
export function ungroupObjects(d: D, ids: string[]): void {
  const groups = new Set(ids.map((id) => d.objects[id]?.groupId).filter((g): g is string => Boolean(g)));
  for (const o of Object.values(d.objects)) if (o.groupId && groups.has(o.groupId)) delete o.groupId;
  pruneGroups(d);
}

export function renameGroup(d: D, groupId: string, name: string): void {
  const g = d.groups?.[groupId];
  if (g && name.trim()) g.name = name.trim().slice(0, 80);
}

/** Sets a group's name and description (an empty description removes it). */
export function setGroupDetails(d: D, groupId: string, details: { name: string; description: string }): void {
  const g = d.groups?.[groupId];
  if (!g) return;
  if (details.name.trim()) g.name = details.name.trim().slice(0, 80);
  const text = details.description.trim().slice(0, 500);
  if (text) g.description = text;
  else delete g.description;
}

/** Drops groups with fewer than two members and member links to missing groups. */
export function pruneGroups(d: D): void {
  d.groups ??= {};
  const count = new Map<string, number>();
  for (const o of Object.values(d.objects)) if (o.groupId) count.set(o.groupId, (count.get(o.groupId) ?? 0) + 1);
  for (const o of Object.values(d.objects)) if (o.groupId && (!d.groups[o.groupId] || (count.get(o.groupId) ?? 0) < 2)) delete o.groupId;
  for (const id of Object.keys(d.groups)) if ((count.get(id) ?? 0) < 2) delete d.groups[id];
}

/** Ids of every object in the same groups as `ids` (plus `ids` themselves). */
export function withGroupMates(p: Pick<Project, 'objects'>, ids: string[]): string[] {
  const groups = new Set(ids.map((id) => p.objects[id]?.groupId).filter((g): g is string => Boolean(g)));
  if (!groups.size) return ids;
  const out = new Set(ids);
  for (const o of Object.values(p.objects)) if (o.groupId && groups.has(o.groupId)) out.add(o.id);
  return [...out];
}

/** Walls that bound the given room and no other room. */
export function exclusiveRoomWalls(p: Project, roomId: string): string[] {
  const faces = detectRoomFaces(p);
  const match = matchFacesToRooms(faces, p.rooms);
  let target = -1;
  match.forEach((rid, fi) => {
    if (rid === roomId) target = fi;
  });
  if (target < 0) return [];
  const counts = new Map<string, number>();
  for (const f of faces) for (const w of f.wallIds) counts.set(w, (counts.get(w) ?? 0) + 1);
  return faces[target].wallIds.filter((w) => counts.get(w) === 1);
}

// ───────────────────────── Rooms ─────────────────────────

export function updateRoom(d: D, id: string, patch: Partial<Omit<Room, 'id'>>): void {
  const r = d.rooms[id];
  if (!r) return;
  Object.assign(r, patch);
}

const WET_TYPES: RoomType[] = ['bathroom', 'wc', 'laundry'];

/** Floor material suggested when a room type changes (only if the floor is still the default). */
export function suggestedFloor(type: RoomType): string {
  return WET_TYPES.includes(type) ? DEFAULT_MATERIALS.wetFloor : DEFAULT_MATERIALS.floor;
}

/**
 * Keeps persisted room records in sync with the faces detected from the wall
 * network: matched records get fresh identity hints, new faces get new
 * records, and records whose face disappeared are removed.
 */
export function reconcileRooms(d: D): void {
  const p = plain(d);
  const faces = detectRoomFaces(p);
  const match = matchFacesToRooms(faces, p.rooms);
  const matchedRooms = new Set(match.values());
  for (const id of Object.keys(d.rooms)) if (!matchedRooms.has(id)) delete d.rooms[id];
  const usedNames = new Set(Object.values(d.rooms).map((r) => r.name));
  let counter = 1;
  faces.forEach((f, fi) => {
    const rid = match.get(fi);
    if (rid) {
      const r = d.rooms[rid];
      if (Math.abs(r.anchor.x - f.label.x) > 1e-6 || Math.abs(r.anchor.y - f.label.y) > 1e-6) r.anchor = f.label;
      if (r.boundaryWallIds.join() !== f.wallIds.join()) r.boundaryWallIds = f.wallIds;
      return;
    }
    while (usedNames.has(`Room ${counter}`)) counter++;
    const name = `Room ${counter}`;
    usedNames.add(name);
    const id = newId('room');
    d.rooms[id] = {
      id,
      name,
      type: 'other',
      anchor: f.label,
      boundaryWallIds: f.wallIds,
      floorMaterialId: DEFAULT_MATERIALS.floor,
      ceilingMaterialId: DEFAULT_MATERIALS.ceiling,
      showCeiling: true,
      ceilingHeight: null,
      showLabel: true,
      labelOffset: { x: 0, y: 0 },
    };
  });
}

export const roomTypeLabel = (t: RoomType) => ROOM_TYPE_LABELS[t];

// ───────────────────────── Materials ─────────────────────────

export type MaterialTarget =
  | { kind: 'wall-side'; wallId: string; side: WallSide | 'top' }
  /** The same face of several walls at once (multi-wall editing; shows the first wall's material). */
  | { kind: 'walls-side'; wallIds: string[]; side: WallSide | 'top' }
  | { kind: 'wall-both'; wallId: string }
  | { kind: 'room-floor'; roomId: string }
  | { kind: 'room-ceiling'; roomId: string }
  | { kind: 'object-slot'; objectId: string; slot: string }
  | { kind: 'opening-frame'; openingId: string }
  | { kind: 'opening-panel'; openingId: string }
  | { kind: 'wall-trim'; wallId: string; side: WallSide; part: WallTrimPart }
  | { kind: 'wall-style'; wallId: string };

/** Finish layers on a wall face that carry their own material. */
export type WallTrimPart = 'skirting' | 'cornice' | 'rail' | 'band';
export const WALL_TRIM_PARTS: WallTrimPart[] = ['skirting', 'cornice', 'rail', 'band'];

export type MaterialScope =
  | 'this'
  /** All walls sharing the target wall's role (both sides). */
  | 'walls-of-role'
  /** Every instance of the same asset (same slot). */
  | 'asset-instances'
  /** Every room floor of the same room type. */
  | 'rooms-of-type'
  /** Every surface currently using the target's material. */
  | 'same-material';

/**
 * Makes the materials of a colour variant available in the project and returns the slot → id map
 * to use. Catalogue materials are copied as usual; materials the variant carries (`defs`, from a
 * variant saved in another project) are added, under a new id when this project already has a
 * different material with that id, so edited surfaces elsewhere are never overwritten.
 */
export function prepareVariantMaterials(d: D, materials: Record<string, string>, defs?: Record<string, MaterialDefinition>): Record<string, string> {
  const out: Record<string, string> = {};
  const remap = new Map<string, string>();
  for (const [slot, id] of Object.entries(materials)) {
    const def = defs?.[id];
    if (!def) {
      out[slot] = ensureMaterial(d, id);
      continue;
    }
    if (!remap.has(id)) {
      const same = (m: MaterialDefinition | undefined) => !!m && JSON.stringify({ ...m, id: def.id }) === JSON.stringify(def);
      let target = id;
      if (d.materials[id] ? !same(d.materials[id]) : MATERIAL_CATALOG_BY_ID[id] && !same(MATERIAL_CATALOG_BY_ID[id])) target = newId('mat');
      if (!d.materials[target]) d.materials[target] = { ...structuredClone(def), id: target };
      remap.set(id, target);
    }
    out[slot] = remap.get(id)!;
  }
  return out;
}

/** Applies a colour variant to objects: their slot materials become exactly the variant's (other slots return to the defaults). */
export function applyObjectVariant(d: D, objectIds: string[], materials: Record<string, string>, defs?: Record<string, MaterialDefinition>): void {
  const ids = prepareVariantMaterials(d, materials, defs);
  for (const oid of objectIds) {
    const o = d.objects[oid];
    if (o) o.materials = { ...ids };
  }
}

/** Copies a catalogue material into the project if not present. Returns its id. */
export function ensureMaterial(d: D, id: string): string {
  if (d.materials[id]) return id;
  const cat = MATERIAL_CATALOG_BY_ID[id];
  if (cat) d.materials[id] = structuredClone(cat);
  return id;
}

export function getTargetMaterialId(p: Project, t: MaterialTarget, assetDefault?: (assetId: string, slot: string) => string | undefined): string | null {
  switch (t.kind) {
    case 'wall-side': {
      const w = p.walls[t.wallId];
      return w ? w.materials[t.side] : null;
    }
    case 'walls-side':
      return p.walls[t.wallIds[0]]?.materials[t.side] ?? null;
    case 'wall-both':
      return p.walls[t.wallId]?.materials.left ?? null;
    case 'room-floor':
      return p.rooms[t.roomId]?.floorMaterialId ?? null;
    case 'room-ceiling':
      return p.rooms[t.roomId]?.ceilingMaterialId ?? null;
    case 'object-slot': {
      const o = p.objects[t.objectId];
      if (!o) return null;
      return o.materials[t.slot] ?? assetDefault?.(o.assetId, t.slot) ?? null;
    }
    case 'opening-frame':
      return p.openings[t.openingId]?.frameMaterialId ?? null;
    case 'opening-panel':
      return p.openings[t.openingId]?.panelMaterialId ?? null;
    case 'wall-trim':
      return p.walls[t.wallId]?.finishes?.[t.side]?.[t.part]?.materialId ?? null;
    case 'wall-style':
      return p.walls[t.wallId]?.styleMaterialId ?? null;
  }
}

/** Every reference to a material id across the project. */
export function materialUsage(p: Project, materialId: string): MaterialTarget[] {
  const out: MaterialTarget[] = [];
  for (const w of Object.values(p.walls)) {
    for (const side of ['left', 'right', 'top'] as const)
      if (w.materials[side] === materialId) out.push({ kind: 'wall-side', wallId: w.id, side });
  }
  for (const r of Object.values(p.rooms)) {
    if (r.floorMaterialId === materialId) out.push({ kind: 'room-floor', roomId: r.id });
    if (r.ceilingMaterialId === materialId) out.push({ kind: 'room-ceiling', roomId: r.id });
  }
  for (const o of Object.values(p.objects)) {
    for (const [slot, m] of Object.entries(o.materials))
      if (m === materialId) out.push({ kind: 'object-slot', objectId: o.id, slot });
  }
  for (const o of Object.values(p.openings)) {
    if (o.frameMaterialId === materialId) out.push({ kind: 'opening-frame', openingId: o.id });
    if (o.panelMaterialId === materialId) out.push({ kind: 'opening-panel', openingId: o.id });
  }
  for (const w of Object.values(p.walls)) {
    if (w.styleMaterialId === materialId) out.push({ kind: 'wall-style', wallId: w.id });
    for (const side of ['left', 'right'] as const) {
      const fin = w.finishes?.[side];
      for (const part of WALL_TRIM_PARTS) if (fin?.[part]?.materialId === materialId) out.push({ kind: 'wall-trim', wallId: w.id, side, part });
    }
  }
  return out;
}

function setTarget(d: D, t: MaterialTarget, materialId: string) {
  switch (t.kind) {
    case 'walls-side': {
      for (const id of t.wallIds) {
        const w = d.walls[id];
        if (w) w.materials[t.side] = materialId;
      }
      break;
    }
    case 'wall-side': {
      const w = d.walls[t.wallId];
      if (w) w.materials[t.side] = materialId;
      break;
    }
    case 'wall-both': {
      const w = d.walls[t.wallId];
      if (w) {
        w.materials.left = materialId;
        w.materials.right = materialId;
      }
      break;
    }
    case 'room-floor': {
      const r = d.rooms[t.roomId];
      if (r) r.floorMaterialId = materialId;
      break;
    }
    case 'room-ceiling': {
      const r = d.rooms[t.roomId];
      if (r) r.ceilingMaterialId = materialId;
      break;
    }
    case 'object-slot': {
      const o = d.objects[t.objectId];
      if (o) o.materials[t.slot] = materialId;
      break;
    }
    case 'opening-frame': {
      const o = d.openings[t.openingId];
      if (o) o.frameMaterialId = materialId;
      break;
    }
    case 'opening-panel': {
      const o = d.openings[t.openingId];
      if (o) o.panelMaterialId = materialId;
      break;
    }
    case 'wall-trim': {
      const layer = d.walls[t.wallId]?.finishes?.[t.side]?.[t.part];
      if (layer) layer.materialId = materialId;
      break;
    }
    case 'wall-style': {
      const w = d.walls[t.wallId];
      if (w) w.styleMaterialId = materialId;
      break;
    }
  }
}

/** Expands a target + scope into the concrete list of targets that will change. */
export function expandScope(
  p: Project,
  target: MaterialTarget,
  scope: MaterialScope,
  assetDefault?: (assetId: string, slot: string) => string | undefined,
): MaterialTarget[] {
  if (scope === 'this') return [target];
  if (scope === 'same-material') {
    const id = getTargetMaterialId(p, target, assetDefault);
    if (!id) return [target];
    const usage = materialUsage(p, id);
    // Object slots using the asset default (no explicit entry) also count.
    if (assetDefault) {
      for (const o of Object.values(p.objects)) {
        if (target.kind !== 'object-slot') break;
        if (o.materials[target.slot] === undefined && assetDefault(o.assetId, target.slot) === id)
          usage.push({ kind: 'object-slot', objectId: o.id, slot: target.slot });
      }
    }
    return usage.length ? usage : [target];
  }
  if (scope === 'walls-of-role' && (target.kind === 'wall-side' || target.kind === 'wall-both')) {
    const role: WallRole | undefined = p.walls[target.wallId]?.role;
    const side = target.kind === 'wall-side' ? target.side : null;
    return Object.values(p.walls)
      .filter((w) => w.role === role)
      .map((w): MaterialTarget => (side ? { kind: 'wall-side', wallId: w.id, side } : { kind: 'wall-both', wallId: w.id }));
  }
  if (scope === 'asset-instances' && target.kind === 'object-slot') {
    const assetId = p.objects[target.objectId]?.assetId;
    return Object.values(p.objects)
      .filter((o) => o.assetId === assetId)
      .map((o): MaterialTarget => ({ kind: 'object-slot', objectId: o.id, slot: target.slot }));
  }
  if (scope === 'rooms-of-type' && (target.kind === 'room-floor' || target.kind === 'room-ceiling')) {
    const type = p.rooms[target.roomId]?.type;
    return Object.values(p.rooms)
      .filter((r) => r.type === type)
      .map((r): MaterialTarget => ({ kind: target.kind, roomId: r.id }));
  }
  return [target];
}

export function assignMaterial(
  d: D,
  targets: MaterialTarget[],
  materialId: string,
): void {
  ensureMaterial(d, materialId);
  for (const t of targets) setTarget(d, t, materialId);
}

export function updateMaterial(d: D, id: string, patch: Partial<Omit<MaterialDefinition, 'id'>>): void {
  ensureMaterial(d, id);
  const m = d.materials[id];
  if (!m) return;
  if (patch.texture !== undefined) m.texture = patch.texture ? { ...patch.texture } : null;
  if (patch.photo !== undefined) m.photo = patch.photo ? { ...patch.photo } : null;
  const { texture: _t, photo: _p, ...rest } = patch;
  Object.assign(m, rest);
}

/** Creates an independent copy of a material. */
export function duplicateMaterial(d: D, id: string, opts: { name?: string; overrideOf?: string | null; newId?: string } = {}): string | null {
  const src = d.materials[id] ?? MATERIAL_CATALOG_BY_ID[id];
  if (!src) return null;
  const nid = opts.newId ?? newId('mat');
  const base = snap(src);
  d.materials[nid] = {
    ...structuredClone(base),
    id: nid,
    name: opts.name ?? `${src.name} copy`,
    overrideOf: opts.overrideOf ?? null,
    catalogId: null,
  };
  return nid;
}

/** Unlinks a single target from its shared material by giving it a private override copy. */
export function createOverride(d: D, target: MaterialTarget, sourceId: string): string | null {
  const src = d.materials[sourceId] ?? MATERIAL_CATALOG_BY_ID[sourceId];
  if (!src) return null;
  const nid = duplicateMaterial(d, sourceId, { name: `${src.name} (override)`, overrideOf: sourceId });
  if (!nid) return null;
  setTarget(d, target, nid);
  return nid;
}

/** Points every surface of the plan shown (its current style) that uses material `from` at `to` instead. */
export function replaceMaterialInPlan(d: D, from: string, to: string): void {
  for (const t of materialUsage(plain(d), from)) setTarget(d, t, to);
}

/**
 * Splits material `id` off for the style shown: a copy named after the style takes over every surface of the plan
 * shown (its current style) that used `id`, plus those of the styles in `alsoStyleIds` (parked styles of the same
 * option), so editing the copy leaves every other style as it is. Returns the copy's id.
 */
export function forkMaterialForStyle(d: D, id: string, styleName: string, alsoStyleIds: string[] = [], copyId?: string): string | null {
  const src = d.materials[id] ?? MATERIAL_CATALOG_BY_ID[id];
  if (!src) return null;
  const nid = duplicateMaterial(d, id, { name: `${src.name} (${styleName})`.slice(0, 80), newId: copyId });
  if (!nid) return null;
  replaceMaterialInPlan(d, id, nid);
  if (alsoStyleIds.length) remapStyles(d, id, nid, alsoStyleIds);
  return nid;
}

/**
 * True when material `id` is used anywhere in the project: the plan shown, another layout option's plan, or a
 * style that is not shown (of any option).
 */
export function materialInUse(p: Project, id: string): boolean {
  if (materialUsage(p, id).length) return true;
  for (const o of p.options ?? []) if (o.plan && materialUsage({ ...p, ...o.plan } as Project, id).length) return true;
  return parkedStyleMaterialIds(p).has(id);
}

/** Deletes a material, reassigning every reference to `replacementId`. */
export function deleteMaterial(d: D, id: string, replacementId: string): void {
  if (id === replacementId) return;
  ensureMaterial(d, replacementId);
  // Every layout option, not just the one shown, and every style that is not shown.
  inEveryOption(d, (p) => {
    for (const t of materialUsage(plain(p), id)) setTarget(p, t, replacementId);
  });
  remapParkedStyles(d, id, replacementId);
  for (const m of Object.values(d.materials)) if (m.overrideOf === id) m.overrideOf = null;
  delete d.materials[id];
}

// ───────────────────────── Cameras & settings ─────────────────────────

export function addCameraPreset(d: D, preset: Omit<CameraPreset, 'id'>): string {
  const id = newId('cam');
  d.cameras.push({ ...preset, id });
  return id;
}

export function updateCameraPreset(d: D, id: string, patch: Partial<Omit<CameraPreset, 'id'>>): void {
  const c = d.cameras.find((x) => x.id === id);
  if (c) Object.assign(c, patch);
}

export function deleteCameraPreset(d: D, id: string): void {
  const i = d.cameras.findIndex((x) => x.id === id);
  if (i >= 0) d.cameras.splice(i, 1);
  if (d.guest.startCameraId === id) d.guest.startCameraId = null;
  if (d.guest.viewIds) d.guest.viewIds = d.guest.viewIds.filter((v) => v !== id);
}
