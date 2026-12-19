import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { createEmptyProject } from '../model/defaults';
import type { Project, WallSegment } from '../model/schema';
import { addWallChain, type D } from '../commands/walls';
import { addOpening, placeObject, reconcileRooms } from '../commands/entities';
import { addOption } from '../commands/options';
import { addStyle, deleteStyle, listStyles, moveStyleToTop, readLook, switchStyle } from '../commands/styles';
import { createProjectStore } from '@/state/projectStore';
import { applyOps, diff, type Op } from './ops';
import { diffProjects, fromDoc, toDoc, viewedOption, type ProjectDoc } from './doc';

type Store = ReturnType<typeof createProjectStore>;

/** A room with a trimmed wall, a door and an item. */
function base(): { p: Project; wall: string; door: string; obj: string; room: string } {
  const ids = { wall: '', door: '', obj: '', room: '' };
  const p = produce(createEmptyProject(), (d) => {
    const walls = addWallChain(d, [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }], { closed: true, thickness: 0.12, height: 2.7, role: 'exterior' });
    reconcileRooms(d);
    ids.wall = walls[0];
    d.walls[ids.wall].finishes = {
      left: { skirting: { height: 0.1, depth: 0.012, materialId: 'skirt-a' }, cornice: null, rail: null, band: null },
      right: { skirting: null, cornice: null, rail: null, band: null },
    } as WallSegment['finishes'];
    ids.door = addOpening(d, { wallId: ids.wall, kind: 'door-single', offset: 1.5, width: 0.8 })!;
    ids.obj = placeObject(d, { assetId: 'side-table', x: 1, y: 1, width: 0.5, depth: 0.5, height: 0.5 });
    ids.room = Object.keys(d.rooms)[0];
  });
  return { p, ...ids };
}

/**
 * A shared room as the team server runs it: it applies what each person sends (`applyOps`, cloud/src/room.ts)
 * and relays it to everyone else (`applyRemote`). People join from the room's document.
 */
function room(initial: ProjectDoc) {
  let doc = initial;
  const people: Store[] = [];
  const join = (show?: string) => {
    const store = createProjectStore();
    store.getState().load(fromDoc(doc, show ?? doc.optionOrder[0] ?? 'default'));
    store.getState().onLocalOps((ops: Op[]) => {
      doc = applyOps(doc, structuredClone(ops)).doc;
      for (const other of people) if (other !== store) other.getState().applyRemote(structuredClone(ops), 'peer');
    });
    people.push(store);
    return store;
  };
  return { join, doc: () => doc };
}

const proj = (s: Store) => s.getState().project!;
const run = (s: Store, label: string, fn: (d: D) => unknown) => s.getState().execute(label, fn);
const styleNamed = (p: Project, name: string) => listStyles(p).styles.find((x) => x.name === name)!.id;
const shownStyle = (p: Project) => listStyles(p).styles.find((x) => x.id === listStyles(p).activeId)!.name;

describe('styles in the project document', () => {
  it('leaves the document unchanged while no option has styles', () => {
    const { p } = base();
    const doc = toDoc(p);
    expect('styleOrder' in doc || 'styleMeta' in doc || 'styleLooks' in doc).toBe(false);
  });

  it('round-trips every style; switching is not a document change; the plan always holds the first style', () => {
    const { p, wall, room: rid } = base();
    const q = produce(p, (d) => {
      addStyle(d, 'Warm');
      d.walls[wall].materials.left = 'paint-sage';
      d.rooms[rid].floorMaterialId = 'tile-terrazzo';
      addStyle(d, 'Cool');
      d.walls[wall].materials.left = 'paint-navy';
    });
    const doc = toDoc(q);
    const opt = q.activeOptionId!;
    expect(doc.styleOrder![opt]).toEqual(listStyles(q).styles.map((x) => x.id));
    // The document plan shows Style 1 (the first); Warm and Cool are looks.
    expect((doc.plans[opt].walls as Project['walls'])[wall].materials.left).toBe(p.walls[wall].materials.left);
    expect(doc.styleLooks![opt][styleNamed(q, 'Warm')].walls[wall].left).toBe('paint-sage');
    expect(doc.styleLooks![opt][styleNamed(q, 'Cool')].walls[wall].left).toBe('paint-navy');
    expect(fromDoc(doc, viewedOption(q), q)).toEqual(q);
    for (const name of ['Style 1', 'Warm', 'Cool']) {
      const other = produce(q, (d) => void switchStyle(d, styleNamed(q, name)));
      expect(diffProjects(q, other)).toEqual([]);
      // A view built from the document for that style equals switching to it.
      const built = fromDoc(doc, viewedOption(q), undefined, { [opt]: styleNamed(q, name) });
      expect(readLook(built)).toEqual(readLook(other));
      expect(shownStyle(built)).toBe(name);
    }
  });

  it('switching style records no undo step', () => {
    const { p } = base();
    const store = createProjectStore();
    store.getState().load(produce(p, (d) => void addStyle(d, 'Warm')));
    store.getState().execute('Switch style', (d) => void switchStyle(d, listStyles(d).styles[0].id));
    expect(store.getState().past).toHaveLength(0);
    expect(shownStyle(proj(store))).toBe('Style 1');
  });
});

describe('two people and styles', () => {
  it('each person views their own style; a material change lands in the style it was made in', () => {
    const { p, wall } = base();
    const r = room(toDoc(p));
    const a = r.join();
    const b = r.join();
    run(a, 'New style', (d) => addStyle(d, 'Warm'));
    run(a, 'Paint', (d) => void (d.walls[wall].materials.left = 'paint-sage'));
    // B sees the new style but stays on Style 1, unchanged.
    expect(listStyles(proj(b)).styles.map((x) => x.name)).toEqual(['Style 1', 'Warm']);
    expect(shownStyle(proj(b))).toBe('Style 1');
    expect(proj(b).walls[wall].materials.left).toBe(p.walls[wall].materials.left);
    // B switching to Warm sees A's paint.
    run(b, 'Switch', (d) => void switchStyle(d, styleNamed(proj(b), 'Warm')));
    expect(proj(b).walls[wall].materials.left).toBe('paint-sage');
    expect(diff(toDoc(proj(a)), toDoc(proj(b)))).toEqual([]);
    expect(diff(toDoc(proj(a)), r.doc())).toEqual([]);
  });

  it('concurrent edits in different styles merge: materials stay per style, geometry is shared', () => {
    const { p, wall, obj } = base();
    const r = room(toDoc(produce(p, (d) => void addStyle(d, 'Warm'))));
    const a = r.join();
    const b = r.join();
    run(b, 'Switch', (d) => void switchStyle(d, styleNamed(proj(b), 'Style 1')));
    expect(shownStyle(proj(a))).toBe('Style 1');
    run(a, 'Switch', (d) => void switchStyle(d, styleNamed(proj(a), 'Warm')));
    // A paints in Warm, B paints the same wall in Style 1 and moves the item.
    run(a, 'Paint', (d) => void (d.walls[wall].materials.left = 'paint-sage'));
    run(b, 'Paint', (d) => void (d.walls[wall].materials.left = 'paint-navy'));
    run(b, 'Move', (d) => void (d.objects[obj].x = 2.5));
    run(a, 'Item finish', (d) => void (d.objects[obj].materials = { top: 'stone-marble' }));
    expect(proj(a).walls[wall].materials.left).toBe('paint-sage');
    expect(proj(b).walls[wall].materials.left).toBe('paint-navy');
    expect(proj(a).objects[obj].x).toBe(2.5);
    expect(proj(a).objects[obj].materials).toEqual({ top: 'stone-marble' });
    expect(proj(b).objects[obj].materials).toEqual({});
    expect(diff(toDoc(proj(a)), toDoc(proj(b)))).toEqual([]);
    expect(diff(toDoc(proj(a)), r.doc())).toEqual([]);
  });

  it('a new element added in one style shows in every style; changing it in another style keeps each style’s choice', () => {
    const { p } = base();
    const r = room(toDoc(produce(p, (d) => void addStyle(d, 'Warm'))));
    const a = r.join();
    const b = r.join();
    run(a, 'Switch', (d) => void switchStyle(d, styleNamed(proj(a), 'Warm')));
    expect(shownStyle(proj(b))).toBe('Style 1');
    let late = '';
    run(a, 'Place', (d) => {
      late = placeObject(d, { assetId: 'side-table', x: 2, y: 2, width: 0.5, depth: 0.5, height: 0.5 });
      d.objects[late].materials = { top: 'wood-walnut' };
    });
    expect(proj(b).objects[late].materials).toEqual({ top: 'wood-walnut' });
    run(b, 'Finish', (d) => void (d.objects[late].materials = { top: 'stone-marble' }));
    expect(proj(b).objects[late].materials).toEqual({ top: 'stone-marble' });
    expect(proj(a).objects[late].materials).toEqual({ top: 'wood-walnut' });
    expect(diff(toDoc(proj(a)), toDoc(proj(b)))).toEqual([]);
  });

  it('undo of a change made in another style shows that style again', () => {
    const { p, wall } = base();
    const store = createProjectStore();
    store.getState().load(produce(p, (d) => void addStyle(d, 'Warm')));
    store.getState().execute('Paint', (d) => void (d.walls[wall].materials.left = 'paint-sage'));
    store.getState().execute('Switch', (d) => void switchStyle(d, listStyles(d).styles[0].id));
    expect(shownStyle(proj(store))).toBe('Style 1');
    store.getState().undo();
    expect(shownStyle(proj(store))).toBe('Warm');
    expect(proj(store).walls[wall].materials.left).toBe(p.walls[wall].materials.left);
    store.getState().redo();
    expect(shownStyle(proj(store))).toBe('Warm');
    expect(proj(store).walls[wall].materials.left).toBe('paint-sage');
  });

  it('a shared room made before styles existed takes the first style; someone joining later sees it', () => {
    const { p, wall } = base();
    // The room's document has no style keys (and no explicit options).
    const r = room(toDoc(p));
    expect(r.doc().styleOrder).toBeUndefined();
    const a = r.join();
    run(a, 'New style', (d) => addStyle(d, 'Warm'));
    run(a, 'Paint', (d) => void (d.walls[wall].materials.left = 'paint-sage'));
    const opt = proj(a).activeOptionId!;
    expect(r.doc().styleOrder?.[opt]).toHaveLength(2);
    const c = r.join(opt);
    expect(listStyles(proj(c)).styles.map((x) => x.name)).toEqual(['Style 1', 'Warm']);
    run(c, 'Switch', (d) => void switchStyle(d, styleNamed(proj(c), 'Warm')));
    expect(proj(c).walls[wall].materials.left).toBe('paint-sage');
  });

  it('moving a style to the top (it becomes the document plan) keeps every style for someone viewing another', () => {
    const { p, wall } = base();
    const r = room(toDoc(p));
    const a = r.join();
    const b = r.join();
    run(a, 'New style', (d) => addStyle(d, 'Warm'));
    run(a, 'Paint', (d) => void (d.walls[wall].materials.left = 'paint-sage'));
    run(b, 'Switch', (d) => void switchStyle(d, styleNamed(proj(b), 'Warm')));
    run(a, 'Switch', (d) => void switchStyle(d, styleNamed(proj(a), 'Style 1')));
    run(a, 'Move to top', (d) => moveStyleToTop(d, styleNamed(proj(a), 'Warm')));
    expect(listStyles(proj(b)).styles.map((x) => x.name)).toEqual(['Warm', 'Style 1']);
    expect(shownStyle(proj(b))).toBe('Warm');
    expect(proj(b).walls[wall].materials.left).toBe('paint-sage');
    expect(shownStyle(proj(a))).toBe('Style 1');
    expect(proj(a).walls[wall].materials.left).toBe(p.walls[wall].materials.left);
    expect(diff(toDoc(proj(a)), toDoc(proj(b)))).toEqual([]);
    expect(diff(toDoc(proj(a)), r.doc())).toEqual([]);
  });

  it('someone deleting the style another person views moves that person to the first style', () => {
    const { p, wall } = base();
    const r = room(toDoc(p));
    const a = r.join();
    const b = r.join();
    run(a, 'New style', (d) => addStyle(d, 'Warm'));
    run(a, 'Paint', (d) => void (d.walls[wall].materials.left = 'paint-sage'));
    run(b, 'Switch', (d) => void switchStyle(d, styleNamed(proj(b), 'Warm')));
    run(a, 'Switch', (d) => void switchStyle(d, styleNamed(proj(a), 'Style 1')));
    run(a, 'Delete style', (d) => void deleteStyle(d, styleNamed(proj(a), 'Warm')));
    expect(listStyles(proj(b)).styles.map((x) => x.name)).toEqual(['Style 1']);
    expect(proj(b).walls[wall].materials.left).toBe(p.walls[wall].materials.left);
    expect(diff(toDoc(proj(a)), toDoc(proj(b)))).toEqual([]);
  });

  it("someone's live material preview in another style does not touch the style I view", () => {
    const { p, wall } = base();
    const q = produce(p, (d) => void addStyle(d, 'Warm'));
    const mine = createProjectStore();
    mine.getState().load(produce(q, (d) => void switchStyle(d, listStyles(d).styles[0].id)));
    // Their preview: Warm's wall, as their store would send it.
    const theirs = produce(q, (d) => void (d.walls[wall].materials.left = 'paint-sage'));
    const ops = diffProjects(q, theirs);
    expect(ops.every((o) => o.path[0] === 'styleLooks')).toBe(true);
    mine.getState().previewRemote('peer', ops);
    expect(proj(mine).walls[wall].materials.left).toBe(p.walls[wall].materials.left);
    mine.getState().previewRemote('peer', null);
    mine.getState().applyRemote(ops, 'peer');
    mine.getState().execute('Switch', (d) => void switchStyle(d, listStyles(d).styles[1].id));
    expect(proj(mine).walls[wall].materials.left).toBe('paint-sage');
  });

  it('styles of different options stay apart for two people on different options', () => {
    const { p, wall } = base();
    const r = room(toDoc(p));
    const a = r.join();
    run(a, 'New style', (d) => addStyle(d, 'Warm'));
    run(a, 'Paint', (d) => void (d.walls[wall].materials.left = 'paint-sage'));
    run(a, 'Option B', (d) => addOption(d, 'duplicate'));
    const b = r.join(viewedOption(proj(a)));
    expect(listStyles(proj(b)).styles.map((x) => x.name)).toEqual(['Style 1', 'Warm']);
    run(b, 'Switch', (d) => void switchStyle(d, styleNamed(proj(b), 'Warm')));
    run(b, 'Paint B', (d) => void (d.walls[wall].materials.left = 'paint-navy'));
    const optA = proj(a).options![0].id;
    const docNow = r.doc();
    expect(docNow.styleLooks![optA][styleNamed(proj(a), 'Warm')].walls[wall].left).toBe('paint-sage');
    expect(docNow.styleLooks![viewedOption(proj(b))][styleNamed(proj(b), 'Warm')].walls[wall].left).toBe('paint-navy');
  });

  it('random concurrent style, material and geometry edits from three people converge', () => {
    const { p, wall, obj, room: rid, door } = base();
    const r = room(toDoc(produce(p, (d) => void addStyle(d, 'Warm'))));
    const people = [r.join(), r.join(), r.join()];
    let seed = 7;
    const rnd = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % n;
    };
    const mats = ['paint-sage', 'paint-navy', 'wood-walnut', 'stone-marble', 'tile-terrazzo'];
    for (let i = 0; i < 120; i++) {
      const s = people[rnd(3)];
      const m = mats[rnd(mats.length)];
      switch (rnd(8)) {
        case 0:
          run(s, 'Switch', (d) => void switchStyle(d, listStyles(d).styles[rnd(listStyles(d).styles.length)].id));
          break;
        case 1:
          run(s, 'Wall', (d) => void (d.walls[wall].materials[(['left', 'right', 'top'] as const)[rnd(3)]] = m));
          break;
        case 2:
          run(s, 'Floor', (d) => void (d.rooms[rid] && (d.rooms[rid].floorMaterialId = m)));
          break;
        case 3:
          run(s, 'Item', (d) => void (d.objects[obj].materials = rnd(2) ? { top: m } : {}));
          break;
        case 4:
          run(s, 'Door', (d) => void (d.openings[door].frameMaterialId = m));
          break;
        case 5:
          run(s, 'Move', (d) => void (d.objects[obj].x = 1 + rnd(20) / 10));
          break;
        case 6:
          run(s, 'Trim', (d) => void (d.walls[wall].finishes!.left!.skirting!.materialId = m));
          break;
        case 7:
          if (listStyles(proj(s)).styles.length < 4) run(s, 'New style', (d) => addStyle(d));
          break;
      }
    }
    const docs = people.map((s) => toDoc(proj(s)));
    expect(diff(docs[0], docs[1])).toEqual([]);
    expect(diff(docs[0], docs[2])).toEqual([]);
    expect(diff(docs[0], r.doc())).toEqual([]);
    // Every person's view is what the document says for the style they show.
    for (const s of people) {
      const pr = proj(s);
      const opt = pr.activeOptionId!;
      const rebuilt = fromDoc(r.doc(), opt, undefined, { [opt]: listStyles(pr).activeId });
      expect(readLook(rebuilt)).toEqual(readLook(pr));
    }
  });
});
