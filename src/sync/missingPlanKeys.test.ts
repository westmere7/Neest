import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyProject } from '@/domain/model/defaults';
import { fromDoc, liftMissingPlanKeys, missingPlanKeys, notePlanKeys, toDoc, type ProjectDoc } from '@/domain/sync/doc';
import { applyOps, type Op } from '@/domain/sync/ops';
import { useProjectStore } from '@/state/projectStore';
import { useEditorStore } from '@/state/editorStore';
import { addMeasure } from '@/features/measure/measures';
import { addOption, switchOption } from '@/domain/commands/options';

/**
 * A team project shared before a plan collection existed (measurements, added later) has no such key in the
 * room's document. The room applies an op only where its parent exists, so record-level ops inside the missing
 * collection must be sent as one op that creates the collection.
 */
function oldRoomDoc(): ProjectDoc {
  const doc = structuredClone(toDoc(createEmptyProject({ name: 'Shared' }))) as ProjectDoc;
  for (const plan of Object.values(doc.plans)) delete (plan as Record<string, unknown>).measurements;
  return doc;
}

beforeEach(() => {
  useProjectStore.getState().setReadOnly(false);
  useEditorStore.setState({ measureHover: null });
});

describe('plan collections missing from an older shared document', () => {
  /** The ops one person's change sends, and the room's document after it (with and without lifting). */
  function roundTrip(server: ProjectDoc, change: () => void) {
    const sent: Op[] = [];
    const off = useProjectStore.getState().onLocalOps((ops) => sent.push(...ops));
    change();
    off();
    const plain = applyOps(server, sent).doc as ProjectDoc;
    const lifted = applyOps(server, liftMissingPlanKeys(sent, new Set(missingPlanKeys(server)), toDoc(useProjectStore.getState().project!))).doc as ProjectDoc;
    const count = (doc: ProjectDoc, id: string) => Object.keys(((doc.plans[id] as Record<string, unknown>).measurements as object | undefined) ?? {}).length;
    return { plain, lifted, count };
  }

  it('in the shown option, the first measure creates the collection by itself', () => {
    const server = oldRoomDoc();
    const id = Object.keys(server.plans)[0];
    useProjectStore.getState().load(fromDoc(server, server.optionOrder[0] ?? 'default'));
    const { plain, lifted, count } = roundTrip(server, () => addMeasure({ x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }));
    expect(count(plain, id)).toBe(1);
    expect(count(lifted, id)).toBe(1);
  });

  it('in another layout option the room would drop it; lifting keeps it', () => {
    // A room with two options, both from before measurements existed.
    const p = createEmptyProject({ name: 'Shared' });
    useProjectStore.getState().load(p);
    useProjectStore.getState().execute('Option', (d) => void addOption(d, 'duplicate', 'B'));
    const server = structuredClone(toDoc(useProjectStore.getState().project!)) as ProjectDoc;
    for (const plan of Object.values(server.plans)) delete (plan as Record<string, unknown>).measurements;
    const [first, second] = server.optionOrder;
    useProjectStore.getState().load(fromDoc(server, first));
    // Look at the other option (per person, not shared), then measure there.
    useProjectStore.getState().execute('Show option', (d) => void switchOption(d, second));
    const { plain, lifted, count } = roundTrip(server, () => addMeasure({ x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }));
    expect(count(plain, second)).toBe(0);
    expect(count(lifted, second)).toBe(1);
  });

  it('lists the missing collections and lifts ops into one that creates the collection', () => {
    const server = oldRoomDoc();
    const missing = new Set(missingPlanKeys(server));
    const id = Object.keys(server.plans)[0];
    expect(missing.has(`${id}/measurements`)).toBe(true);
    const m1 = { id: 'm1', a: { x: 0, y: 0, z: 0 }, b: { x: 1, y: 0, z: 0 } };
    const m2 = { id: 'm2', a: { x: 0, y: 0, z: 0 }, b: { x: 0, y: 0, z: 2 } };
    const current = { ...server, plans: { [id]: { ...server.plans[id], measurements: { m1, m2 } } } } as ProjectDoc;
    const ops: Op[] = [
      { path: ['plans', id, 'measurements', 'm1'], value: m1 },
      { path: ['plans', id, 'measurements', 'm2'], value: m2 },
      { path: ['plans', id, 'walls', 'w1'], value: { id: 'w1' } },
    ];
    const out = liftMissingPlanKeys(ops, missing, current);
    expect(out).toEqual([{ path: ['plans', id, 'measurements'], value: { m1, m2 } }, ops[2]]);
    // Once created it is no longer missing: later ops go out as they are.
    expect(missing.has(`${id}/measurements`)).toBe(false);
    expect(liftMissingPlanKeys([ops[0]], missing, current)).toEqual([ops[0]]);
    const room = applyOps(server, out).doc as ProjectDoc;
    expect(Object.keys((room.plans[id] as Record<string, object>).measurements)).toEqual(['m1', 'm2']);
  });

  it('notes collections someone else created', () => {
    const server = oldRoomDoc();
    const id = Object.keys(server.plans)[0];
    const missing = new Set(missingPlanKeys(server));
    notePlanKeys([{ path: ['plans', id, 'measurements'], value: {} }], missing);
    expect(missing.has(`${id}/measurements`)).toBe(false);
    const again = new Set(missingPlanKeys(server));
    notePlanKeys([{ path: ['plans', id], value: { ...server.plans[id], measurements: {} } }], again);
    expect(again.size).toBe(0);
  });
});
