import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { createEmptyProject } from '../model/defaults';
import { ProjectSchema, type Project, type WallSegment } from '../model/schema';
import { migrateProject } from '@/storage/migrations';
import type { D } from './walls';
import { addWallChain } from './walls';
import { addOpening, deleteMaterial, forkMaterialForStyle, materialInUse, materialUsage, placeObject, reconcileRooms } from './entities';
import { addOption, listOptions, switchOption } from './options';
import {
  addStyle,
  deleteStyle,
  listStyles,
  moveStyle,
  moveStyleToTop,
  otherStylesUsing,
  parkedStyleMaterialIds,
  readLook,
  renameStyle,
  switchStyle,
  viewedStyles,
} from './styles';

const edit = (p: Project, fn: (d: D) => void): Project => produce(p, fn);

const trim = (materialId: string) => ({ height: 0.1, depth: 0.012, materialId });
const face = (skirting: string) => ({ skirting: trim(skirting), cornice: trim(`${skirting}-c`), rail: null, band: null });

/** A room of four walls (one with skirting & cornice on both faces and glass infill), a door and an item. */
function base() {
  const ids = { wall: '', door: '', obj: '', room: '' };
  const p = edit(createEmptyProject(), (d) => {
    const walls = addWallChain(d, [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }], { closed: true, thickness: 0.12, height: 2.7, role: 'exterior' });
    reconcileRooms(d);
    ids.wall = walls[0];
    const w = d.walls[ids.wall];
    w.finishes = { left: face('skirt-a'), right: face('skirt-b') } as WallSegment['finishes'];
    w.styleMaterialId = 'glass-clear';
    ids.door = addOpening(d, { wallId: ids.wall, kind: 'door-single', offset: 1.5, width: 0.8 })!;
    ids.obj = placeObject(d, { assetId: 'side-table', x: 1, y: 1, width: 0.5, depth: 0.5, height: 0.5 });
    ids.room = Object.keys(d.rooms)[0];
  });
  return { p, ...ids };
}

/** Restyles every slot type in the plan shown. */
function restyle(d: D, ids: { wall: string; door: string; obj: string; room: string }) {
  const w = d.walls[ids.wall];
  w.materials = { left: 'paint-sage', right: 'paint-navy', top: 'stone-marble' };
  delete w.styleMaterialId;
  w.finishes!.left!.skirting!.materialId = 'wood-walnut';
  w.finishes!.right!.cornice!.materialId = 'paint-gold';
  d.openings[ids.door].frameMaterialId = 'metal-black-matte';
  d.openings[ids.door].panelMaterialId = 'wood-walnut';
  d.rooms[ids.room].floorMaterialId = 'tile-terrazzo';
  d.rooms[ids.room].ceilingMaterialId = 'paint-sage';
  d.objects[ids.obj].materials = { top: 'stone-marble' };
}

/** Everything but the materials: geometry must never change with a style. */
const geometry = (p: Project) =>
  JSON.parse(
    JSON.stringify({ nodes: p.nodes, walls: p.walls, openings: p.openings, rooms: p.rooms, objects: p.objects }, (k, v) =>
      ['materials', 'styleMaterialId', 'materialId', 'frameMaterialId', 'panelMaterialId', 'floorMaterialId', 'ceilingMaterialId'].includes(k) ? undefined : v,
    ),
  );

describe('styles', () => {
  it('a project starts with one implicit style', () => {
    const { styles, activeId } = listStyles(createEmptyProject());
    expect(styles.map((s) => s.name)).toEqual(['Style 1']);
    expect(activeId).toBe('base');
    expect(viewedStyles(createEmptyProject())).toEqual({});
  });

  it('a new style copies the current look; every slot type switches back and forth; geometry never changes', () => {
    const { p, ...ids } = base();
    const before = readLook(p);
    let s2 = '';
    const q = edit(p, (d) => {
      s2 = addStyle(d);
    });
    expect(listStyles(q).styles.map((s) => s.name)).toEqual(['Style 1', 'Style 2']);
    expect(listStyles(q).activeId).toBe(s2);
    expect(readLook(q)).toEqual(before);

    const styled = edit(q, (d) => restyle(d, ids));
    const s2look = readLook(styled);
    const s1 = listStyles(styled).styles[0].id;
    const back = edit(styled, (d) => void switchStyle(d, s1));
    // Style 1 is back exactly: walls (faces, top, infill, trims), door, room and item.
    expect(readLook(back)).toEqual(before);
    expect(back.walls[ids.wall].styleMaterialId).toBe('glass-clear');
    expect(back.walls[ids.wall].finishes!.left!.skirting!.materialId).toBe('skirt-a');
    expect(back.objects[ids.obj].materials).toEqual({});
    expect(geometry(back)).toEqual(geometry(styled));

    const again = edit(back, (d) => void switchStyle(d, s2));
    expect(readLook(again)).toEqual(s2look);
    expect(again.walls[ids.wall].styleMaterialId).toBeUndefined();
    expect(again.walls[ids.wall].finishes!.right!.cornice!.materialId).toBe('paint-gold');
    expect(again.openings[ids.door].panelMaterialId).toBe('wood-walnut');
    expect(again.rooms[ids.room].floorMaterialId).toBe('tile-terrazzo');
    expect(again.objects[ids.obj].materials).toEqual({ top: 'stone-marble' });
    expect(geometry(again)).toEqual(geometry(p));
  });

  it('an element added after a style was parked keeps its current material there; deleted ones are dropped', () => {
    const { p, obj } = base();
    let s2 = '';
    let late = '';
    const q = edit(p, (d) => {
      s2 = addStyle(d);
      late = placeObject(d, { assetId: 'side-table', x: 2, y: 2, width: 0.5, depth: 0.5, height: 0.5 });
      d.objects[late].materials = { top: 'wood-walnut' };
      delete d.objects[obj];
    });
    const s1 = listStyles(q).styles[0].id;
    const back = edit(q, (d) => void switchStyle(d, s1));
    // Style 1 never saw the new item: it keeps what it had.
    expect(back.objects[late].materials).toEqual({ top: 'wood-walnut' });
    // Style 2 is parked without the deleted item.
    const parked = back.options!.find((o) => o.id === back.activeOptionId)!.styles!.find((s) => s.id === s2)!.look!;
    expect(parked.objects[obj]).toBeUndefined();
    expect(parked.objects[late]).toEqual({ top: 'wood-walnut' });
  });

  it('renames, reorders and deletes (never the last; deleting the shown one switches to a neighbour)', () => {
    const { p, ...ids } = base();
    let s2 = '';
    let s3 = '';
    let q = edit(p, (d) => {
      s2 = addStyle(d, 'Warm');
      restyle(d, ids);
      s3 = addStyle(d);
    });
    // The next free name (Warm took the second).
    expect(listStyles(q).styles.map((s) => s.name)).toEqual(['Style 1', 'Warm', 'Style 2']);
    q = edit(q, (d) => renameStyle(d, s3, '  Cool  '));
    q = edit(q, (d) => moveStyle(d, s3, -1));
    expect(listStyles(q).styles.map((s) => s.name)).toEqual(['Style 1', 'Cool', 'Warm']);
    q = edit(q, (d) => moveStyleToTop(d, s2));
    expect(listStyles(q).styles.map((s) => s.name)).toEqual(['Warm', 'Style 1', 'Cool']);
    // Deleting the shown style (Cool, a copy of Warm) shows its neighbour above (Style 1).
    q = edit(q, (d) => void deleteStyle(d, s3));
    expect(listStyles(q).styles.map((s) => s.name)).toEqual(['Warm', 'Style 1']);
    expect(listStyles(q).styles.find((s) => s.id === listStyles(q).activeId)!.name).toBe('Style 1');
    expect(q.walls[ids.wall].materials.left).toBe(p.walls[ids.wall].materials.left);
    q = edit(q, (d) => void switchStyle(d, s2));
    expect(q.walls[ids.wall].materials.left).toBe('paint-sage');
    q = edit(q, (d) => void deleteStyle(d, s2));
    expect(listStyles(q).styles.map((s) => s.name)).toEqual(['Style 1']);
    expect(q.walls[ids.wall].materials.left).toBe(p.walls[ids.wall].materials.left);
    expect(edit(q, (d) => void deleteStyle(d, listStyles(q).activeId))).toEqual(q);
  });

  it('styles belong to their option; a duplicated option takes copies, a blank one has none', () => {
    const { p, ...ids } = base();
    let q = edit(p, (d) => {
      addStyle(d, 'Warm');
      restyle(d, ids);
    });
    const optA = q.activeOptionId!;
    q = edit(q, (d) => void addOption(d, 'duplicate'));
    expect(listStyles(q).styles.map((s) => s.name)).toEqual(['Style 1', 'Warm']);
    expect(q.walls[ids.wall].materials.left).toBe('paint-sage');
    // Switching style in the copy leaves option A on Warm.
    q = edit(q, (d) => void switchStyle(d, listStyles(q).styles[0].id));
    expect(q.walls[ids.wall].materials.left).not.toBe('paint-sage');
    q = edit(q, (d) => void switchOption(d, optA));
    expect(listStyles(q).styles[listStyles(q).styles.findIndex((s) => s.id === listStyles(q).activeId)].name).toBe('Warm');
    expect(q.walls[ids.wall].materials.left).toBe('paint-sage');
    q = edit(q, (d) => void addOption(d, 'blank'));
    expect(listStyles(q).styles.map((s) => s.name)).toEqual(['Style 1']);
    expect(Object.keys(viewedStyles(q)).sort()).toEqual(listOptions(q).options.filter((o) => o.styles?.length).map((o) => o.id).sort());
  });

  it('a material used only in a parked style is in use; deleting it reaches parked styles', () => {
    const { p, ...ids } = base();
    let q = edit(p, (d) => {
      addStyle(d);
      restyle(d, ids);
    });
    const s1 = listStyles(q).styles[0].id;
    q = edit(q, (d) => void switchStyle(d, s1));
    expect(materialUsage(q, 'tile-terrazzo')).toEqual([]);
    expect(parkedStyleMaterialIds(q).has('tile-terrazzo')).toBe(true);
    expect(materialInUse(q, 'tile-terrazzo')).toBe(true);
    q = edit(q, (d) => deleteMaterial(d, 'tile-terrazzo', 'wood-oak-natural'));
    expect(parkedStyleMaterialIds(q).has('tile-terrazzo')).toBe(false);
    q = edit(q, (d) => void switchStyle(d, listStyles(q).styles[1].id));
    expect(q.rooms[ids.room].floorMaterialId).toBe('wood-oak-natural');
  });

  it('editing a shared material for this style only splits it off, optionally with picked styles', () => {
    const { p, room } = base();
    const shared = p.rooms[room].floorMaterialId;
    let s2 = '';
    let s3 = '';
    let q = edit(p, (d) => {
      s2 = addStyle(d);
      s3 = addStyle(d);
    });
    const s1 = listStyles(q).styles[0].id;
    expect(otherStylesUsing(q, shared).map((s) => s.id).sort()).toEqual([s1, s2].sort());
    // This style only.
    let nid: string | null = null;
    const only = edit(q, (d) => {
      nid = forkMaterialForStyle(d, shared, 'Style 3');
    });
    expect(only.rooms[room].floorMaterialId).toBe(nid);
    expect(only.materials[nid!].name).toContain('(Style 3)');
    expect(otherStylesUsing(only, shared).length).toBe(2);
    // This style and Style 2 (picked); Style 1 keeps the original.
    q = edit(q, (d) => {
      nid = forkMaterialForStyle(d, shared, 'Style 3', [s2]);
    });
    expect(q.rooms[room].floorMaterialId).toBe(nid);
    q = edit(q, (d) => void switchStyle(d, s2));
    expect(q.rooms[room].floorMaterialId).toBe(nid);
    q = edit(q, (d) => void switchStyle(d, s1));
    expect(q.rooms[room].floorMaterialId).toBe(shared);
    expect(s3).toBeTruthy();
  });

  it('a project with styles passes the schema and the loader; one without is unchanged', () => {
    const { p, ...ids } = base();
    const q = edit(p, (d) => {
      addStyle(d, 'Warm');
      restyle(d, ids);
      switchStyle(d, listStyles(d).styles[0].id);
    });
    const parsed = ProjectSchema.parse(JSON.parse(JSON.stringify(q)));
    expect(parsed.options![0].styles!.map((s) => s.name)).toEqual(['Style 1', 'Warm']);
    expect(parsed.options![0].styles![1].look!.rooms[ids.room].floor).toBe('tile-terrazzo');
    const loaded = migrateProject(JSON.parse(JSON.stringify(q))).project;
    expect(listStyles(loaded).styles.map((s) => s.name)).toEqual(['Style 1', 'Warm']);
    const plain = migrateProject(JSON.parse(JSON.stringify(p))).project;
    expect(plain.options).toBeUndefined();
  });
});
