import { produce } from 'immer';
import { newId } from '../model/ids';
import type { LayoutOption, LayoutStyle, OptionPlan, Opening, PlacedObject, Project, Room, StyleLook, StyleSlots, WallSegment } from '../model/schema';
import { ensureOptions, listOptions } from './options';
import type { D } from './walls';

/**
 * Styles: several looks for one layout option. A style is only the look — every material choice on the
 * option's walls (both faces, top, glass/railing infill, skirting, cornice, rail and band), doors and windows
 * (frame, panel/glass), rooms (floor, ceiling) and placed items (every material slot) — never the geometry.
 *
 * Like options, the shown style's choices live in the plan's own fields (so everything that reads materials —
 * 3D, plan, inspector, exports — shows the active style unchanged) and every other style parks its choices in
 * `option.styles[i].look`. Switching swaps them. An element added after a style was parked has no entry in it
 * and keeps its current material when that style is switched in; entries of deleted elements are ignored and
 * dropped the next time the style is parked.
 *
 * An option without `styles` has one implicit look. Material definitions (`project.materials`) stay shared:
 * two styles differ by pointing at different materials (see `forkMaterialForStyle`).
 */

/** The parts of a plan a look covers. */
export type LookPlan = Pick<OptionPlan, 'walls' | 'openings' | 'rooms' | 'objects'>;
export type LookKind = keyof StyleLook;
export const LOOK_KINDS: LookKind[] = ['walls', 'openings', 'rooms', 'objects'];

const TRIM_PARTS = ['skirting', 'cornice', 'rail', 'band'] as const;
const SIDES = ['left', 'right'] as const;

export const emptyLook = (): StyleLook => ({ walls: {}, openings: {}, rooms: {}, objects: {} });

// ───────────────────────── Reading and applying a look ─────────────────────────

/** A wall's material choices. */
export function wallSlots(w: WallSegment): StyleSlots {
  const s: StyleSlots = { left: w.materials.left, right: w.materials.right, top: w.materials.top, style: w.styleMaterialId ?? null };
  for (const side of SIDES)
    for (const part of TRIM_PARTS) {
      const m = w.finishes?.[side]?.[part]?.materialId;
      if (m) s[`${side}.${part}`] = m;
    }
  return s;
}

const openingSlots = (o: Opening): StyleSlots => ({ frame: o.frameMaterialId, panel: o.panelMaterialId });
const roomSlots = (r: Room): StyleSlots => ({ floor: r.floorMaterialId, ceiling: r.ceilingMaterialId });
const objectSlots = (o: PlacedObject): StyleSlots => ({ ...o.materials });

/** The look the plan shows now (every element's material choices). */
export function readLook(p: LookPlan): StyleLook {
  const look = emptyLook();
  for (const w of Object.values(p.walls)) look.walls[w.id] = wallSlots(w);
  for (const o of Object.values(p.openings)) look.openings[o.id] = openingSlots(o);
  for (const r of Object.values(p.rooms)) look.rooms[r.id] = roomSlots(r);
  for (const o of Object.values(p.objects)) look.objects[o.id] = objectSlots(o);
  return look;
}

function applyWall(w: WallSegment, slots: StyleSlots): void {
  for (const [key, v] of Object.entries(slots)) {
    if (key === 'left' || key === 'right' || key === 'top') {
      if (v && w.materials[key] !== v) w.materials[key] = v;
    } else if (key === 'style') {
      if (v == null) {
        if (w.styleMaterialId !== undefined) delete w.styleMaterialId;
      } else if (w.styleMaterialId !== v) w.styleMaterialId = v;
    } else {
      const [side, part] = key.split('.') as [(typeof SIDES)[number], (typeof TRIM_PARTS)[number]];
      const layer = w.finishes?.[side]?.[part];
      // A trim the geometry no longer has is skipped (geometry is not part of a style).
      if (layer && v && layer.materialId !== v) layer.materialId = v;
    }
  }
}

function sameSlots(a: Record<string, string>, b: StyleSlots): boolean {
  const ka = Object.keys(a);
  const kb = Object.keys(b).filter((k) => b[k] != null);
  return ka.length === kb.length && ka.every((k) => a[k] === b[k]);
}

/**
 * Applies a look to a plan in place (an immer draft or a plain object): every element the look lists takes its
 * choices; elements it does not list keep theirs. A placed item takes the whole slot map (a slot the style left
 * on the item's default goes back to the default).
 */
export function applyLookInPlace(p: LookPlan, look: StyleLook): void {
  for (const [id, slots] of Object.entries(look.walls ?? {})) {
    const w = p.walls[id];
    if (w) applyWall(w, slots);
  }
  for (const [id, slots] of Object.entries(look.openings ?? {})) {
    const o = p.openings[id];
    if (!o) continue;
    if (slots.frame && o.frameMaterialId !== slots.frame) o.frameMaterialId = slots.frame;
    if (slots.panel && o.panelMaterialId !== slots.panel) o.panelMaterialId = slots.panel;
  }
  for (const [id, slots] of Object.entries(look.rooms ?? {})) {
    const r = p.rooms[id];
    if (!r) continue;
    if (slots.floor && r.floorMaterialId !== slots.floor) r.floorMaterialId = slots.floor;
    if (slots.ceiling && r.ceilingMaterialId !== slots.ceiling) r.ceilingMaterialId = slots.ceiling;
  }
  for (const [id, slots] of Object.entries(look.objects ?? {})) {
    const o = p.objects[id];
    if (!o || sameSlots(o.materials, slots)) continue;
    const next: Record<string, string> = {};
    for (const [k, v] of Object.entries(slots)) if (v) next[k] = v;
    o.materials = next;
  }
}

/** A copy of `plan` showing `look` (unchanged records are shared with `plan`). */
export function withLook<P extends LookPlan>(plan: P, look: StyleLook): P {
  return produce(plan, (d) => applyLookInPlace(d as unknown as LookPlan, look));
}

// The document conversion (domain/sync/doc) reads and applies looks on every edit: these caches keep the results
// (and so object identity, which keeps diffs and React memos cheap) while the inputs are the same objects.
const readCache = new WeakMap<object, { openings: object; rooms: object; objects: object; look: StyleLook }>();
const applyCache = new WeakMap<StyleLook, { walls: object; openings: object; rooms: object; objects: object; out: LookPlan }>();

/** `readLook`, cached on the plan's record objects. */
export function readLookCached(p: LookPlan): StyleLook {
  const hit = readCache.get(p.walls);
  if (hit && hit.openings === p.openings && hit.rooms === p.rooms && hit.objects === p.objects) return hit.look;
  const look = readLook(p);
  readCache.set(p.walls, { openings: p.openings, rooms: p.rooms, objects: p.objects, look });
  return look;
}

/** `withLook` for the look-covered records of `plan`, cached on the look and the plan's record objects. */
export function withLookCached<P extends LookPlan>(plan: P, look: StyleLook): P {
  const hit = applyCache.get(look);
  if (hit && hit.walls === plan.walls && hit.openings === plan.openings && hit.rooms === plan.rooms && hit.objects === plan.objects)
    return { ...plan, ...hit.out };
  const out = withLook({ walls: plan.walls, openings: plan.openings, rooms: plan.rooms, objects: plan.objects }, look);
  applyCache.set(look, { walls: plan.walls, openings: plan.openings, rooms: plan.rooms, objects: plan.objects, out });
  return { ...plan, ...out };
}

/** The look without entries for elements the plan no longer has. Returns `look` itself when nothing is dropped. */
export function pruneLook(look: StyleLook, p: LookPlan): StyleLook {
  let out: StyleLook | null = null;
  for (const kind of LOOK_KINDS) {
    const entries = look[kind] ?? {};
    const have = p[kind] as Record<string, unknown>;
    if (Object.keys(entries).every((id) => id in have)) continue;
    out ??= { ...look };
    out[kind] = Object.fromEntries(Object.entries(entries).filter(([id]) => id in have));
  }
  return out ?? look;
}

/** Every material id a look points at. */
export function lookMaterialIds(look: StyleLook, into = new Set<string>()): Set<string> {
  for (const kind of LOOK_KINDS) for (const slots of Object.values(look[kind] ?? {})) for (const v of Object.values(slots)) if (v) into.add(v);
  return into;
}

// ───────────────────────── Listing ─────────────────────────

/** Name of the implicit single look of an option without styles. */
export const FIRST_STYLE_NAME = 'Style 1';
/** Id of the implicit look (never stored). */
export const IMPLICIT_STYLE = 'base';

/** An option's styles (the implicit single look when it has none) and the one its plan shows. */
export function optionStyles(o: Pick<LayoutOption, 'styles' | 'activeStyleId' | 'createdAt'>): { styles: LayoutStyle[]; activeId: string } {
  if (o.styles?.length) {
    const ids = new Set(o.styles.map((s) => s.id));
    const activeId = o.activeStyleId && ids.has(o.activeStyleId) ? o.activeStyleId : (o.styles.find((s) => !s.look)?.id ?? o.styles[0].id);
    return { styles: o.styles, activeId };
  }
  return { styles: [{ id: IMPLICIT_STYLE, name: FIRST_STYLE_NAME, createdAt: o.createdAt, look: null }], activeId: IMPLICIT_STYLE };
}

/** Styles of the option the project shows, as the switcher lists them. */
export function listStyles(p: Pick<Project, 'options' | 'activeOptionId' | 'createdAt'>): { styles: LayoutStyle[]; activeId: string; optionId: string } {
  const { options, activeId } = listOptions(p);
  const o = options.find((x) => x.id === activeId) ?? options[0];
  return { ...optionStyles(o), optionId: o.id };
}

/** The style each option shows (only options with explicit styles). */
export function viewedStyles(p: Pick<Project, 'options'>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const o of p.options ?? []) if (o.styles?.length) out[o.id] = optionStyles(o).activeId;
  return out;
}

/** Next free style name: Style 1, Style 2… */
export function nextStyleName(styles: Pick<LayoutStyle, 'name'>[]): string {
  const used = new Set(styles.map((s) => s.name.toLowerCase()));
  for (let i = 1; i < 1000; i++) if (!used.has(`style ${i}`)) return `Style ${i}`;
  return `Style ${styles.length + 1}`;
}

// ───────────────────────── Commands (the option shown) ─────────────────────────

/** The shown option, with its implicit look turned into an explicit "Style 1". */
function ensureStyles(d: D): LayoutOption {
  const options = ensureOptions(d);
  const o = options.find((x) => x.id === d.activeOptionId) ?? options[0];
  if (!o.styles?.length) {
    const id = newId('sty');
    o.styles = [{ id, name: FIRST_STYLE_NAME, createdAt: Date.now(), look: null }];
    o.activeStyleId = id;
  }
  const { activeId } = optionStyles(o);
  if (o.activeStyleId !== activeId) o.activeStyleId = activeId;
  return o;
}

/** Switches the shown option to another style: parks the current look and applies the other. */
export function switchStyle(d: D, id: string): boolean {
  const o = ensureStyles(d);
  const styles = o.styles!;
  const target = styles.find((s) => s.id === id);
  if (!target || id === o.activeStyleId) return false;
  const active = styles.find((s) => s.id === o.activeStyleId);
  const incoming = target.look;
  if (active) active.look = readLook(d);
  if (incoming) applyLookInPlace(d, incoming);
  target.look = null;
  o.activeStyleId = id;
  return true;
}

/** Adds a style to the shown option, starting as a copy of the current look, and switches to it. Returns its id. */
export function addStyle(d: D, name?: string): string {
  const o = ensureStyles(d);
  const id = newId('sty');
  o.styles!.push({ id, name: name?.trim().slice(0, 60) || nextStyleName(o.styles!), createdAt: Date.now(), look: readLook(d) });
  switchStyle(d, id);
  return id;
}

export function renameStyle(d: D, id: string, name: string): void {
  const o = ensureStyles(d);
  const v = name.trim().slice(0, 60);
  const s = o.styles!.find((x) => x.id === id || (id === IMPLICIT_STYLE && x.id === o.activeStyleId));
  if (s && v) s.name = v;
}

/** Deletes a style (never the last one). Deleting the shown style switches to a neighbour first. */
export function deleteStyle(d: D, id: string): boolean {
  const o = ensureStyles(d);
  const styles = o.styles!;
  if (styles.length < 2) return false;
  const i = styles.findIndex((s) => s.id === id);
  if (i < 0) return false;
  if (id === o.activeStyleId) switchStyle(d, styles[i === 0 ? 1 : i - 1].id);
  styles.splice(
    styles.findIndex((s) => s.id === id),
    1,
  );
  return true;
}

/** Moves a style one place up or down. */
export function moveStyle(d: D, id: string, dir: -1 | 1): void {
  const styles = ensureStyles(d).styles!;
  const i = styles.findIndex((s) => s.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= styles.length) return;
  const [s] = styles.splice(i, 1);
  styles.splice(j, 0, s);
}

/** Moves a style to the top of the list. */
export function moveStyleToTop(d: D, id: string): void {
  const styles = ensureStyles(d).styles!;
  const i = styles.findIndex((s) => s.id === id);
  if (i <= 0) return;
  const [s] = styles.splice(i, 1);
  styles.unshift(s);
}

/**
 * The project as it looks with style `styleId` of the option shown switched in (read-only: a copy; the style shown
 * or an unknown id returns the project itself).
 */
export function projectWithStyle(p: Project, styleId: string): Project {
  const { styles, activeId } = listStyles(p);
  if (styleId === activeId || !styles.some((s) => s.id === styleId)) return p;
  return produce(p, (d) => void switchStyle(d, styleId));
}

// ───────────────────────── Materials in parked styles ─────────────────────────

/** Every material id a parked style (of any option) points at. */
export function parkedStyleMaterialIds(p: Pick<Project, 'options'>): Set<string> {
  const ids = new Set<string>();
  for (const o of p.options ?? []) for (const s of o.styles ?? []) if (s.look) lookMaterialIds(s.look, ids);
  return ids;
}

/** Points every parked style (of every option) that uses material `from` at `to` instead. */
export function remapParkedStyles(d: D, from: string, to: string): void {
  for (const o of d.options ?? [])
    for (const s of o.styles ?? []) {
      if (!s.look) continue;
      for (const kind of LOOK_KINDS) for (const slots of Object.values(s.look[kind] ?? {})) for (const [k, v] of Object.entries(slots)) if (v === from) slots[k] = to;
    }
}

/** Points the listed styles of the option shown (parked ones) that use material `from` at `to` instead. */
export function remapStyles(d: D, from: string, to: string, styleIds: string[]): void {
  const { options, activeId } = listOptions(d);
  const o = options.find((x) => x.id === activeId);
  const want = new Set(styleIds);
  for (const s of o?.styles ?? []) {
    if (!s.look || !want.has(s.id)) continue;
    for (const kind of LOOK_KINDS) for (const slots of Object.values(s.look[kind] ?? {})) for (const [k, v] of Object.entries(slots)) if (v === from) slots[k] = to;
  }
}

/**
 * Other styles of the option shown that use material `id` (editing the material changes them too). The style shown
 * is not listed.
 */
export function otherStylesUsing(p: Pick<Project, 'options' | 'activeOptionId' | 'createdAt'>, id: string): LayoutStyle[] {
  const { styles, activeId } = listStyles(p);
  return styles.filter((s) => s.id !== activeId && s.look && lookMaterialIds(s.look).has(id));
}
