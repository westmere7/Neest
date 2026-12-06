import type { Measurement, Project } from '@/domain/model/schema';
import { Dimension } from '@/features/plan-2d/PlanDrawing';
import type { PlanPalette } from '@/features/plan-2d/palette';
import { MEASURE_EPS, deleteMeasure, measureParts, measureText } from './measures';

/**
 * Saved measurements in the plan (Measure tool on): a dimension line each, or a ring with "↕ …" for a
 * vertical one, and a × to delete it. The one under the pointer is drawn in the accent colour.
 */
export function MeasuresSvg({
  list,
  hoverId,
  px,
  settings,
  palette,
}: {
  list: Measurement[];
  hoverId: string | null;
  px: number;
  settings: Pick<Project['settings'], 'units' | 'precision'>;
  palette: PlanPalette;
}) {
  return (
    <g className="plan-measures" data-testid="plan-measures">
      {list.map((m) => {
        const hot = m.id === hoverId;
        const color = hot ? 'var(--accent)' : 'var(--snap)';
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
              <Dimension spec={{ a: m.a, b: m.b, offset: 0.0001, text }} px={px} color={color} opts={{ halo: true, palette }} />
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
