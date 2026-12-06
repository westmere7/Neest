import { useMemo } from 'react';
import type { Measurement, Project, Vec2, Vec3 } from '@/domain/model/schema';
import { newId } from '@/domain/model/ids';
import { formatLength } from '@/domain/model/units';
import { useProjectStore } from '@/state/projectStore';
import { useEditorStore } from '@/state/editorStore';

/**
 * Saved measurements (Measure tool, 2D and 3D). They live in the active layout option's plan
 * (`project.measurements`, one undo step each) and show whenever the Measure tool is on. A view-only project
 * saves them too (the store lets measurement changes through: measuring changes no design).
 */

/** Below this (m) a part of a measurement counts as nothing (a vertical one has no plan length). */
export const MEASURE_EPS = 0.005;

/** The saved measurements of the shown layout option. */
export function listMeasures(project: Project | null | undefined): Measurement[] {
  return Object.values(project?.measurements ?? {});
}

/** The measurements shown in the Measure tool. */
export function useMeasures(): Measurement[] {
  const saved = useProjectStore((s) => s.project?.measurements);
  return useMemo(() => Object.values(saved ?? {}), [saved]);
}

/** Adds a measurement between two points; returns its id. */
export function addMeasure(a: Vec3, b: Vec3): string {
  const m: Measurement = { id: newId('m'), a: { ...a }, b: { ...b } };
  useProjectStore.getState().execute('Measure', (d) => {
    d.measurements ??= {};
    d.measurements[m.id] = m;
  });
  return m.id;
}

/** Removes a measurement (saved or this session's). */
export function deleteMeasure(id: string): void {
  const ed = useEditorStore.getState();
  if (ed.measureHover === id) ed.set({ measureHover: null });
  const ps = useProjectStore.getState();
  if (ps.project?.measurements?.[id])
    ps.execute('Delete measurement', (d) => {
      delete d.measurements[id];
    });
}

/** Moves one end of a measurement (one undo step). */
export function moveMeasureEnd(id: string, end: 'a' | 'b', p: Vec3): void {
  const ps = useProjectStore.getState();
  if (!ps.project?.measurements?.[id]) return;
  ps.execute('Move measurement point', (d) => {
    const m = d.measurements[id];
    if (m) m[end] = { x: p.x, y: p.y, z: p.z ?? 0 };
  });
}

/** A measurement as drawn: with the end being dragged at its new place. */
export function withDrag(m: Measurement, drag: { id: string; end: 'a' | 'b'; p: Vec3 } | null): Measurement {
  return drag && drag.id === m.id ? { ...m, [drag.end]: drag.p } : m;
}

/** The measurement end point nearest a plan point, within `tol` (2D: grab it to move it). */
export function measureEndNear(list: Measurement[], p: Vec2, tol: number): { id: string; end: 'a' | 'b' } | null {
  let best: { id: string; end: 'a' | 'b' } | null = null;
  let bestD = tol;
  for (const m of list)
    for (const end of ['a', 'b'] as const) {
      const d = Math.hypot(m[end].x - p.x, m[end].y - p.y);
      if (d <= bestD) {
        bestD = d;
        best = { id: m.id, end };
      }
    }
  return best;
}

/** A measurement's length, its plan (horizontal) part and its height difference. */
export function measureParts(m: Pick<Measurement, 'a' | 'b'>): { total: number; plan: number; rise: number } {
  const plan = Math.hypot(m.b.x - m.a.x, m.b.y - m.a.y);
  const rise = Math.abs((m.b.z ?? 0) - (m.a.z ?? 0));
  return { total: Math.hypot(plan, rise), plan, rise };
}

/**
 * Label of a measurement: its length; a vertical one starts with ↕, a slanted one adds its horizontal and
 * vertical parts.
 */
export function measureText(m: Pick<Measurement, 'a' | 'b'>, units: Project['settings']['units'], precision: Project['settings']['precision']): string {
  const f = (v: number) => formatLength(v, units, precision);
  const { total, plan, rise } = measureParts(m);
  if (rise < MEASURE_EPS) return f(total);
  if (plan < MEASURE_EPS) return `↕ ${f(total)}`;
  return `${f(total)}  (↔ ${f(plan)} · ↕ ${f(rise)})`;
}

/** Distance from a plan point to a segment. */
function segDist(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  const t = l2 < 1e-12 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}

/** The measurement drawn nearest a plan point, within `tol` (2D hover). */
export function measureNear(list: Measurement[], p: Vec2, tol: number): string | null {
  let best: string | null = null;
  let bestD = tol;
  for (const m of list) {
    const d = segDist(p, m.a, m.b);
    if (d <= bestD) {
      bestD = d;
      best = m.id;
    }
  }
  return best;
}
