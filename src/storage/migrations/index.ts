import { PROJECT_FORMAT, ProjectSchema, SCHEMA_VERSION, type Project } from '@/domain/model/schema';
import { MATERIAL_CATALOG_BY_ID, PHOTO_SCALE_UPDATES } from '@/data/materials/catalog';
import { upgradeRetiredItem } from '@/data/assets/models';

export class ProjectImportError extends Error {
  constructor(
    message: string,
    public readonly details?: string[],
  ) {
    super(message);
    this.name = 'ProjectImportError';
  }
}

type RawProject = Record<string, unknown>;

/**
 * Step migrations keyed by the version they upgrade FROM. Each returns data in
 * the next version's shape. Version 1 is the first public schema, so there are
 * no steps yet; add entries here when SCHEMA_VERSION increases.
 */
const MIGRATIONS: Record<number, (raw: RawProject) => RawProject> = {};

export interface MigrationResult {
  project: Project;
  /** Repairs applied (e.g. dangling references removed). Shown to the user. */
  warnings: string[];
}

/** Validates, migrates, and repairs raw project data from storage or an import. */
export function migrateProject(input: unknown): MigrationResult {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ProjectImportError('This file does not contain a Neest project.');
  }
  let raw = { ...(input as RawProject) };
  if (raw.format !== undefined && raw.format !== PROJECT_FORMAT) {
    throw new ProjectImportError('This file is not a Neest project (unknown format identifier).');
  }
  let version = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : NaN;
  if (!Number.isInteger(version)) throw new ProjectImportError('The project file is missing its schema version.');
  if (version > SCHEMA_VERSION) {
    throw new ProjectImportError(
      `This project was saved by a newer version of Neest (schema ${version}); this version supports up to ${SCHEMA_VERSION}.`,
    );
  }
  while (version < SCHEMA_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) throw new ProjectImportError(`No migration available from schema version ${version}.`);
    raw = step(raw);
    version += 1;
    raw.schemaVersion = version;
  }
  attachCatalogPhotos(raw);
  sanitizeMaterials(raw);
  const parsed = ProjectSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues.slice(0, 8).map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`);
    throw new ProjectImportError('The project data is invalid or corrupted.', details);
  }
  return repairProject(parsed.data);
}

/**
 * Clamp out-of-range numeric material fields saved by older pack definitions (e.g. `texture.contrast > 1`
 * from packs before `packs/runtime.ts` clamped pack materials to MaterialSchema bounds) so affected
 * projects always reopen cleanly.
 */
function sanitizeMaterials(raw: RawProject): void {
  const mats = raw.materials;
  if (!mats || typeof mats !== 'object' || Array.isArray(mats)) return;
  const clampNum = (v: unknown, lo: number, hi: number): unknown => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : v);
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(mats as Record<string, unknown>)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      out[key] = value;
      continue;
    }
    const m: Record<string, unknown> = { ...(value as Record<string, unknown>) };
    m.roughness = clampNum(m.roughness, 0, 1);
    m.metalness = clampNum(m.metalness, 0, 1);
    m.opacity = clampNum(m.opacity, 0.05, 1);
    m.emissiveIntensity = clampNum(m.emissiveIntensity, 0, 20);
    if (m.texture && typeof m.texture === 'object' && !Array.isArray(m.texture)) {
      const t: Record<string, unknown> = { ...(m.texture as Record<string, unknown>) };
      t.scale = clampNum(t.scale, 0.01, 20);
      t.contrast = clampNum(t.contrast, 0, 1);
      m.texture = t;
    }
    if (m.photo && typeof m.photo === 'object' && !Array.isArray(m.photo)) {
      const p: Record<string, unknown> = { ...(m.photo as Record<string, unknown>) };
      p.scale = clampNum(p.scale, 0.01, 20);
      p.contrast = clampNum(p.contrast, 0, 1);
      m.photo = p;
    }
    out[key] = m;
  }
  raw.materials = out;
}

/**
 * Materials saved before photo textures existed have no photo (missing or
 * null). Give catalogue copies (and overrides of them) the catalogue's photo
 * texture when their procedural pattern is still the catalogue one, so older
 * projects pick up photo textures without a schema bump. Switching a material
 * to procedural keeps its photo with `enabled: false`, which is preserved.
 */
function attachCatalogPhotos(raw: RawProject): void {
  const mats = raw.materials;
  if (!mats || typeof mats !== 'object' || Array.isArray(mats)) return;
  const all = mats as Record<string, unknown>;
  const catalogOf = (m: Record<string, unknown>, depth = 0): string | null => {
    if (typeof m.catalogId === 'string') return m.catalogId;
    const parent = typeof m.overrideOf === 'string' ? all[m.overrideOf] : undefined;
    if (typeof m.overrideOf === 'string' && MATERIAL_CATALOG_BY_ID[m.overrideOf] && !parent) return m.overrideOf;
    return parent && typeof parent === 'object' && depth < 4 ? catalogOf(parent as Record<string, unknown>, depth + 1) : null;
  };
  for (const value of Object.values(all)) {
    if (!value || typeof value !== 'object') continue;
    const m = value as Record<string, unknown>;
    if (m.photo !== undefined && m.photo !== null) continue;
    const id = catalogOf(m);
    const cat = id ? MATERIAL_CATALOG_BY_ID[id] : undefined;
    if (!cat?.photo) continue;
    const pattern = (m.texture as { patternId?: unknown } | null | undefined)?.patternId ?? null;
    if (pattern !== (cat.texture?.patternId ?? null)) continue;
    m.photo = { ...cat.photo };
  }
  // Swapped photo sets with a new real-world size: move old default scales to the new ones.
  for (const value of Object.values(all)) {
    const photo = value && typeof value === 'object' ? (value as Record<string, unknown>).photo : null;
    if (!photo || typeof photo !== 'object') continue;
    const p = photo as { setId?: unknown; scale?: unknown };
    const updates = typeof p.setId === 'string' ? PHOTO_SCALE_UPDATES[p.setId] : undefined;
    const hit = updates?.find(([from]) => typeof p.scale === 'number' && Math.abs(p.scale - from) < 1e-6);
    if (hit) p.scale = hit[1];
  }
}

/** Moves a retired note title into the body as a bold first line (asterisks dropped so the markup holds). */
export function foldNoteTitle(c: { title: string; note: string }): void {
  const title = c.title.replace(/\*/g, '').trim();
  c.title = '';
  if (!title) return;
  c.note = (`**${title}**` + (c.note.trim() ? `\n\n${c.note}` : '')).slice(0, 4000);
}

/** Removes dangling references so the editor never renders broken geometry. */
export function repairProject(project: Project): MigrationResult {
  const warnings: string[] = [];
  const p = project;
  for (const [key, n] of Object.entries(p.nodes)) {
    if (n.id !== key) n.id = key;
  }
  let droppedWalls = 0;
  for (const [key, w] of Object.entries(p.walls)) {
    if (w.id !== key) w.id = key;
    if (!p.nodes[w.a] || !p.nodes[w.b] || w.a === w.b) {
      delete p.walls[key];
      droppedWalls++;
    }
  }
  if (droppedWalls) warnings.push(`${droppedWalls} wall(s) referenced missing endpoints and were removed.`);
  let droppedOpenings = 0;
  for (const [key, o] of Object.entries(p.openings)) {
    if (o.id !== key) o.id = key;
    if (!p.walls[o.wallId]) {
      delete p.openings[key];
      droppedOpenings++;
    }
  }
  if (droppedOpenings) warnings.push(`${droppedOpenings} door/window(s) referenced missing walls and were removed.`);
  for (const [key, o] of Object.entries(p.objects)) if (o.id !== key) o.id = key;
  // Separate empty/styled version items became model variants of the original item.
  let upgraded = 0;
  for (const o of Object.values(p.objects)) if (upgradeRetiredItem(o)) upgraded++;
  for (const opt of p.options ?? []) for (const o of Object.values(opt.plan?.objects ?? {})) if (upgradeRetiredItem(o)) upgraded++;
  if (upgraded) warnings.push(`${upgraded} retired item(s) replaced: empty or styled versions now use the original item with a model variant, look-alike items the one kept, generic appliances and electronics the branded product.`);
  const lowerKitchenHeight = (o: { assetId: string; height: number }) => {
    if ((o.assetId === 'sage-shaker-kitchen:l-kitchen' || o.assetId === 'sage-shaker-kitchen:l-kitchen-right') && Math.abs(o.height - 2.6) < 1e-4) {
      o.height = 2.22;
    }
  };
  for (const o of Object.values(p.objects)) lowerKitchenHeight(o);
  for (const opt of p.options ?? []) for (const o of Object.values(opt.plan?.objects ?? {})) lowerKitchenHeight(o);
  for (const [key, r] of Object.entries(p.rooms)) if (r.id !== key) r.id = key;
  const catMint = MATERIAL_CATALOG_BY_ID['sage-shaker-kitchen:mint-stack-tile'];
  const catShield = MATERIAL_CATALOG_BY_ID['sage-shaker-kitchen:tempered-glass'];
  for (const [key, m] of Object.entries(p.materials)) {
    if (m.id !== key) m.id = key;
    if ((m.id === 'sage-shaker-kitchen:mint-stack-tile' || m.catalogId === 'sage-shaker-kitchen:mint-stack-tile') && m.color.toLowerCase() === '#d2e6c2') {
      m.color = catMint?.color ?? '#b6ded5';
      if (m.roughness === 0.16) m.roughness = catMint?.roughness ?? 0.14;
    }
    if (
      (m.id === 'sage-shaker-kitchen:tempered-glass' || m.catalogId === 'sage-shaker-kitchen:tempered-glass') &&
      m.color.toLowerCase() === '#cfe4e2' &&
      Math.abs(m.opacity - 0.36) < 1e-4
    ) {
      m.color = catShield?.color ?? '#eef3f4';
      m.roughness = catShield?.roughness ?? 0.42;
      m.opacity = catShield?.opacity ?? 0.76;
      if (catShield?.name) m.name = catShield.name;
    }
  }
  // Callouts pinned to items or rooms that no longer exist have nothing to point at.
  let droppedCallouts = 0;
  for (const [key, c] of Object.entries(p.callouts ?? {})) {
    if (c.id !== key) c.id = key;
    const t = c.target;
    if ((t.kind === 'object' && !p.objects[t.objectId]) || (t.kind === 'room' && !p.rooms[t.roomId])) {
      delete p.callouts[key];
      droppedCallouts++;
    }
  }
  if (droppedCallouts) warnings.push(`${droppedCallouts} callout(s) pointed at missing items or rooms and were removed.`);
  // Notes no longer have a title: an old title becomes the note's bold first line.
  for (const c of Object.values(p.callouts ?? {})) foldNoteTitle(c);
  for (const opt of p.options ?? []) for (const c of Object.values(opt.plan?.callouts ?? {})) foldNoteTitle(c);
  // Services: a wall point whose wall is gone keeps its spot; ids match their keys.
  for (const [key, s] of Object.entries(p.servicePoints ?? {})) {
    if (s.id !== key) s.id = key;
    if (s.wallId && !p.walls[s.wallId]) s.wallId = null;
  }
  for (const [key, r] of Object.entries(p.serviceRuns ?? {})) if (r.id !== key) r.id = key;
  for (const [key, m] of Object.entries(p.measurements ?? {})) if (m.id !== key) m.id = key;
  // Item layers: one entry per id; items filed under a missing layer go back to Unassigned.
  const layerIds = new Set<string>();
  p.itemLayers = (p.itemLayers ?? []).filter((l) => (layerIds.has(l.id) ? false : (layerIds.add(l.id), true)));
  let unfiled = 0;
  const unfile = (o: { layerId?: string }) => {
    if (o.layerId && !layerIds.has(o.layerId)) {
      delete o.layerId;
      unfiled++;
    }
  };
  for (const o of Object.values(p.objects)) unfile(o);
  for (const opt of p.options ?? []) for (const o of Object.values(opt.plan?.objects ?? {})) unfile(o);
  if (unfiled) warnings.push(`${unfiled} item(s) were on a missing layer and are now unassigned.`);
  const camIds = new Set<string>();
  p.cameras = p.cameras.filter((c) => (camIds.has(c.id) ? false : (camIds.add(c.id), true)));
  if (p.guest.startCameraId && p.guest.startCameraId !== '__top__' && !camIds.has(p.guest.startCameraId)) p.guest.startCameraId = null;
  if (p.guest.viewIds) p.guest.viewIds = p.guest.viewIds.filter((v) => camIds.has(v));
  const optIds = new Set((p.options ?? []).map((o) => o.id));
  if (p.guest.defaultOptionId && !optIds.has(p.guest.defaultOptionId)) p.guest.defaultOptionId = null;
  if (p.guest.optionIds) {
    const next = p.guest.optionIds.filter((v) => optIds.has(v));
    p.guest.optionIds = next.length ? next : null;
  }
  return { project: p, warnings };
}
