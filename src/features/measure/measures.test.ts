import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyProject } from '@/domain/model/defaults';
import { ProjectSchema } from '@/domain/model/schema';
import { addOption, switchOption } from '@/domain/commands/options';
import { fromDoc, toDoc } from '@/domain/sync/doc';
import { useProjectStore } from '@/state/projectStore';
import { useEditorStore } from '@/state/editorStore';
import { createMeasureTool } from '@/features/plan-2d/tools/drawTools';
import type { PointerInfo, ToolEnv } from '@/features/plan-2d/tools/types';
import { derivePlan } from '@/domain/geometry/derive';
import { addMeasure, deleteMeasure, listMeasures, measureNear, measureParts, measureText } from './measures';

const project = () => useProjectStore.getState().project!;
const past = () => useProjectStore.getState().past.length;

beforeEach(() => {
  useProjectStore.getState().load(createEmptyProject({ name: 'Measure' }));
  useProjectStore.getState().setReadOnly(false);
  useEditorStore.setState({ measureHover: null, tool: 'measure' });
});

describe('saved measurements', () => {
  it('are kept in the project, one undo step each, and deleted one by one', () => {
    const p0 = past();
    const id = addMeasure({ x: 0, y: 0, z: 0 }, { x: 3, y: 4, z: 0 });
    expect(past()).toBe(p0 + 1);
    expect(project().measurements[id].b).toEqual({ x: 3, y: 4, z: 0 });
    deleteMeasure(id);
    expect(project().measurements[id]).toBeUndefined();
    useProjectStore.getState().undo();
    expect(project().measurements[id]).toBeDefined();
  });

  it('survive a save and load, and older files without them load', () => {
    const id = addMeasure({ x: 1, y: 1, z: 0 }, { x: 1, y: 1, z: 2.4 });
    const again = ProjectSchema.parse(JSON.parse(JSON.stringify(project())));
    expect(again.measurements[id].b.z).toBe(2.4);
    const old = JSON.parse(JSON.stringify(project()));
    delete old.measurements;
    expect(ProjectSchema.parse(old).measurements).toEqual({});
  });

  it('belong to the layout option they were made in, also in the shared document', () => {
    const id = addMeasure({ x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 0 });
    let other = '';
    useProjectStore.getState().execute('Option', (d) => {
      other = addOption(d, 'duplicate', 'B');
    });
    // A duplicated option starts with a copy; a blank one has none.
    expect(Object.keys(project().measurements)).toEqual([id]);
    useProjectStore.getState().execute('Blank', (d) => {
      const blank = addOption(d, 'blank', 'C');
      switchOption(d, blank);
    });
    expect(project().measurements).toEqual({});
    const doc = toDoc(project());
    expect(Object.keys(doc.plans[other].measurements ?? {})).toEqual([id]);
    expect(fromDoc(doc, other, project()).measurements[id]).toBeDefined();
  });

  it('are saved in a view-only project too (projects open view-only), while other changes stay refused', () => {
    useProjectStore.getState().setReadOnly(true);
    const p0 = past();
    const id = addMeasure({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 });
    expect(past()).toBe(p0 + 1);
    expect(listMeasures(project()).map((m) => m.id)).toEqual([id]);
    useProjectStore.getState().execute('Rename', (d) => void (d.name = 'Changed'));
    expect(project().name).toBe('Measure');
    deleteMeasure(id);
    expect(project().measurements[id]).toBeUndefined();
  });
});

describe('measurement labels', () => {
  const s = { units: 'm', precision: 2 } as const;
  it('say how long, and mark vertical and slanted ones', () => {
    expect(measureText({ a: { x: 0, y: 0, z: 0 }, b: { x: 3, y: 4, z: 0 } }, s.units, s.precision)).not.toMatch(/↕/);
    expect(measureText({ a: { x: 1, y: 1, z: 0 }, b: { x: 1, y: 1, z: 2.4 } }, s.units, s.precision)).toMatch(/^↕ /);
    const slanted = measureText({ a: { x: 0, y: 0, z: 0 }, b: { x: 3, y: 0, z: 4 } }, s.units, s.precision);
    expect(slanted).toMatch(/↔/);
    expect(slanted).toMatch(/↕/);
    expect(measureParts({ a: { x: 0, y: 0, z: 0 }, b: { x: 3, y: 0, z: 4 } })).toEqual({ total: 5, plan: 3, rise: 4 });
  });
});

describe('measure tool (plan)', () => {
  const ptr = (x: number, y: number): PointerInfo => ({ world: { x, y }, screen: { x: 0, y: 0 }, button: 0, shift: false, alt: false, mod: false, pointerType: 'mouse' });
  const env = (): ToolEnv => ({
    project: () => project(),
    derived: () => derivePlan(project()),
    editor: () => useEditorStore.getState(),
    px: () => 0.01,
    tol: () => 0.09,
    snap: (p) => ({ point: p, kind: 'none', label: '', guides: [] }),
    setOverlay: () => {},
    setHint: () => {},
    setSnapLabel: () => {},
    setCursor: () => {},
    finish: () => {},
  });

  it('saves measures, Esc cancels only the one being drawn, Delete removes the hovered one', () => {
    const tool = createMeasureTool();
    const e = env();
    tool.onPointerDown?.(ptr(0, 0), e);
    tool.onPointerDown?.(ptr(2, 0), e);
    expect(Object.keys(project().measurements)).toHaveLength(1);
    // Esc with nothing being drawn keeps the saved ones.
    tool.onPointerDown?.(ptr(5, 5), e);
    expect(tool.cancel?.(e)).toBe(true);
    expect(tool.cancel?.(e)).toBe(false);
    expect(Object.keys(project().measurements)).toHaveLength(1);
    // Hover it and press Delete.
    tool.onPointerMove?.(ptr(1, 0.05), e);
    const id = Object.keys(project().measurements)[0];
    expect(useEditorStore.getState().measureHover).toBe(id);
    expect(tool.onKeyDown?.(new KeyboardEvent('keydown', { key: 'Delete' }), e)).toBe(true);
    expect(project().measurements).toEqual({});
  });

  it('drags an end point (one undo step, height kept); a click on one starts a new measure there; Esc drops a drag', () => {
    const id = addMeasure({ x: 0, y: 0, z: 1.2 }, { x: 2, y: 0, z: 1.2 });
    const tool = createMeasureTool();
    const e = env();
    const p0 = past();
    tool.onPointerDown?.(ptr(2.03, 0.02), e);
    tool.onPointerMove?.(ptr(2.5, 1), e);
    tool.onPointerMove?.(ptr(3, 1), e);
    // Drawn at its new place while dragging, saved on release.
    expect(useEditorStore.getState().measureDrag).toEqual({ id, end: 'b', p: { x: 3, y: 1, z: 1.2 } });
    expect(project().measurements[id].b).toEqual({ x: 2, y: 0, z: 1.2 });
    tool.onPointerUp?.(ptr(3, 1), e);
    expect(project().measurements[id].b).toEqual({ x: 3, y: 1, z: 1.2 });
    expect(project().measurements[id].a).toEqual({ x: 0, y: 0, z: 1.2 });
    expect(past()).toBe(p0 + 1);
    expect(useEditorStore.getState().measureDrag).toBeNull();
    // A click on an end without moving: the next click finishes a new measure from that point.
    tool.onPointerDown?.(ptr(0, 0), e);
    tool.onPointerUp?.(ptr(0, 0), e);
    tool.onPointerDown?.(ptr(0, 3), e);
    const made = Object.values(project().measurements).find((m) => m.id !== id)!;
    expect(made.a).toEqual({ x: 0, y: 0, z: 0 });
    expect(made.b).toEqual({ x: 0, y: 3, z: 0 });
    // Esc during a drag leaves it where it was.
    tool.onPointerDown?.(ptr(3, 1), e);
    tool.onPointerMove?.(ptr(5, 5), e);
    expect(tool.cancel?.(e)).toBe(true);
    expect(project().measurements[id].b).toEqual({ x: 3, y: 1, z: 1.2 });
    expect(useEditorStore.getState().measureDrag).toBeNull();
  });

  it('finds the measure under the pointer', () => {
    const list = [{ id: 'm1', a: { x: 0, y: 0, z: 0 }, b: { x: 4, y: 0, z: 0 } }];
    expect(measureNear(list, { x: 2, y: 0.05 }, 0.1)).toBe('m1');
    expect(measureNear(list, { x: 2, y: 0.5 }, 0.1)).toBeNull();
  });
});
