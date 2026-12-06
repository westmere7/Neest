import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyProject } from '@/domain/model/defaults';
import type { Measurement, Project } from '@/domain/model/schema';
import { addOption, switchOption } from '@/domain/commands/options';
import { fromDoc, liftMissingPlanKeys, missingPlanKeys, notePlanKeys, toDoc, type ProjectDoc } from '@/domain/sync/doc';
import { applyOps, type Op } from '@/domain/sync/ops';
import { createProjectStore } from '@/state/projectStore';

/**
 * Measurements in a shared (team) project, end to end through the same pieces live editing uses: each person's
 * store emits its local ops (`onLocalOps`), the session lifts ops into collections the room lacks
 * (`liftMissingPlanKeys`, as `LiveSession.queue`), the room applies them with `applyOps` and relays them as sent
 * (cloud/src/room.ts), and the other person applies them with `applyRemote`.
 */
type Store = ReturnType<typeof createProjectStore>;

function room(initial: ProjectDoc) {
  let doc = initial;
  const people: { store: Store; missing: Set<string> }[] = [];
  const join = (show: string) => {
    const store = createProjectStore();
    store.getState().load(fromDoc(doc, show));
    const me = { store, missing: new Set(missingPlanKeys(doc)) };
    store.getState().onLocalOps((ops: Op[]) => {
      const sent = liftMissingPlanKeys(ops, me.missing, toDoc(store.getState().project!));
      doc = applyOps(doc, sent).doc;
      for (const other of people) {
        if (other === me) continue;
        notePlanKeys(sent, other.missing);
        other.store.getState().applyRemote(sent, 'peer');
      }
    });
    people.push(me);
    return store;
  };
  return { join, doc: () => doc };
}

const measure = (id: string, x: number): Measurement => ({ id, a: { x: 0, y: 0, z: 0 }, b: { x, y: 0, z: 1.2 } });
const add = (s: Store, m: Measurement) =>
  s.getState().execute('Measure', (d) => {
    d.measurements ??= {};
    d.measurements[m.id] = m;
  });
const ids = (p: Project) => Object.keys(p.measurements ?? {}).sort();

let base: Project;
beforeEach(() => {
  base = createEmptyProject({ name: 'Shared' });
});

describe('measurements in a shared project', () => {
  it('adding, moving and deleting reach the other person, both ways, and the room keeps them', () => {
    const r = room(toDoc(base));
    const show = r.doc().optionOrder[0] ?? 'default';
    const a = r.join(show);
    const b = r.join(show);
    add(a, measure('m1', 2));
    expect(ids(b.getState().project!)).toEqual(['m1']);
    add(b, measure('m2', 3));
    expect(ids(a.getState().project!)).toEqual(['m1', 'm2']);
    // Moving an end point (as the Measure tool's drag does on drop).
    a.getState().execute('Move measurement point', (d) => void (d.measurements.m2.b = { x: 4, y: 1, z: 2 }));
    expect(b.getState().project!.measurements.m2.b).toEqual({ x: 4, y: 1, z: 2 });
    b.getState().execute('Delete measurement', (d) => void delete d.measurements.m1);
    expect(ids(a.getState().project!)).toEqual(['m2']);
    // Someone opening the room now gets the same.
    const c = r.join(show);
    expect(c.getState().project!.measurements).toEqual(a.getState().project!.measurements);
  });

  it('works in a room shared before measurements existed, in every layout option', () => {
    const s = createProjectStore();
    s.getState().load(base);
    s.getState().execute('Option', (d) => void addOption(d, 'duplicate', 'B'));
    const old = structuredClone(toDoc(s.getState().project!)) as ProjectDoc;
    for (const plan of Object.values(old.plans)) delete (plan as Record<string, unknown>).measurements;
    const [first, second] = old.optionOrder;
    const r = room(old);
    const a = r.join(first);
    const b = r.join(first);
    // A looks at option B and measures there; B (looking at the first option) switches over and sees it.
    a.getState().execute('Show option', (d) => void switchOption(d, second));
    add(a, measure('m1', 2));
    expect(Object.keys((r.doc().plans[second] as Record<string, object>).measurements ?? {})).toEqual(['m1']);
    b.getState().execute('Show option', (d) => void switchOption(d, second));
    expect(ids(b.getState().project!)).toEqual(['m1']);
    // A second measure in the same option goes out as a plain op and is kept too.
    add(b, measure('m2', 3));
    expect(ids(a.getState().project!)).toEqual(['m1', 'm2']);
    expect(Object.keys((r.doc().plans[second] as Record<string, object>).measurements).sort()).toEqual(['m1', 'm2']);
  });
});
