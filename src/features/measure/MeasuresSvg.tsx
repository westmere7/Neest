import type { Measurement, Project, Vec3 } from '@/domain/model/schema';
import { Dimension } from '@/features/plan-2d/PlanDrawing';
import type { PlanPalette } from '@/features/plan-2d/palette';
import { MEASURE_EPS, deleteMeasure, measureParts, measureText, withDrag } from './measures';

/**
 * Saved measurements in the plan (Measure tool on): a dimension line each, or a ring with "↕ …" for a
 * vertical one, a × to delete it and a handle on each end (the Measure tool drags them). The one under the
 * pointer, or being edited, is drawn in the accent colour.
 */
export function MeasuresSvg({
  list,
  hoverId,
  px,
  settings,
  palette,
  drag = null,
}: {
  list: Measurement[];
  hoverId: string | null;
  px: number;
  settings: Pick<Project['settings'], 'units' | 'precision'>;
  palette: PlanPalette;
  /** An end being dragged: drawn at its new place. */
  drag?: { id: string; end: 'a' | 'b'; p: Vec3 } | null;
}) {
  return (
    <g className="plan-measures" data-testid="plan-measures">
      {list.map((saved) => {
        const m = withDrag(saved, drag);
        const hot = m.id === hoverId || m.id === drag?.id;
        const color = hot ? 'var(--accent)' : 'var(--measure)';
        const text = measureText(m, settings.units, settings.precision);
        const vertical = measureParts(m).plan < MEASURE_EPS;
        // The × sits just past the second point (to the right of a vertical one's ring).
        const len = Math.hypot(m.b.x - m.a.x, m.b.y - m.a.y);
        const dir = vertical || len < 1e-9 ? { x: 1, y: 0 } : { x: (m.b.x - m.a.x) / len, y: (m.b.y - m.a.y) / len };
        const del = { x: m.b.x + dir.x * 13 * px, y: m.b.y + dir.y * 13 * px };
        const r = 6 * px;
        return (
          <g key={m.id} className={`plan-measure${hot ? ' hot' : ''}`} data-measure={m.id}>
            {vertical ? (
              <g className="measure-vertical">
                <circle cx={m.a.x} cy={m.a.y} r={5 * px} fill="none" stroke={color} strokeWidth={1.6 * px} />
                <circle cx={m.a.x} cy={m.a.y} r={1.6 * px} fill={color} />
                <text x={m.a.x + 9 * px} y={m.a.y - 8 * px} fontSize={11 * px} strokeWidth={3 * px} className="measure-text" style={{ fill: color }}>
                  {text}
                </text>
              </g>
            ) : (
              <>
                {/* A heavier line under the dimension's own fine one, so it reads over the drawing. */}
                <line x1={m.a.x} y1={m.a.y} x2={m.b.x} y2={m.b.y} stroke={color} strokeWidth={2.6 * px} strokeLinecap="round" opacity={0.9} />
                <Dimension spec={{ a: m.a, b: m.b, offset: 0.0001, text }} px={px} color={color} opts={{ halo: true, palette }} />
                {/* End handles: drag one to move it. */}
                {[m.a, m.b].map((p, i) => (
                  <circle key={i} className="measure-handle" cx={p.x} cy={p.y} r={4.2 * px} stroke={color} strokeWidth={1.8 * px} />
                ))}
              </>
            )}
            <g
              className="measure-del"
              role="button"
              aria-label={`Delete measurement ${text}`}
              data-testid="measure-delete"
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.stopPropagation();
                e.preventDefault();
                deleteMeasure(m.id);
              }}
            >
              <title>Delete this measurement</title>
              <circle cx={del.x} cy={del.y} r={r} strokeWidth={1.2 * px} />
              <path
                d={`M${del.x - r * 0.42} ${del.y - r * 0.42}L${del.x + r * 0.42} ${del.y + r * 0.42}M${del.x + r * 0.42} ${del.y - r * 0.42}L${del.x - r * 0.42} ${del.y + r * 0.42}`}
                strokeWidth={1.4 * px}
              />
            </g>
          </g>
        );
      })}
    </g>
  );
}
