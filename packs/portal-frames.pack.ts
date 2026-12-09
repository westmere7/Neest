/**
 * Portal frames — rounded drywall portals that frame a zone: a soffit dropping from the ceiling that
 * curves down into one or two legs, as used around kitchens, bed-and-desk nooks and study platforms.
 * Round-cornered, soft-square, round-top and basket-arch openings; L-shaped frames that butt into a
 * wall (mirror the item for the other hand); asymmetric, stepped and LED-cove versions; a deep
 * kitchen portal with downlights; legs with lit shelf niches; a desk nook and a half-wall portal;
 * and a ceiling-hung rounded header.
 *
 * Everything is built from the item's real size: the opening is a 2D outline extruded through the
 * frame's depth, so corners stay circular at any width and height and only shrink when the opening
 * gets too small for them. Coordinates: x across the opening, y up, z through the frame (front +z).
 */
import { box, cells, clamp, cyl, defineItem, definePack, line, matSlot, prism, range, ring, spaced, span, type Part, type AssetModelVariant, type AssetParam, type ParamHandle, type ParamValues, type PlanStroke, type Size3 } from '@/packs/kit';

type V2 = [number, number];
const o = { plan: false };
const CEILING = 2.7;

/** A flat panel in the X/Y (front) plane from [x, y] points, extruded from z0 to z0 + t. */
function panelXY(slot: string, pts: V2[], z0: number, t: number): Part {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return {
    shape: 'prism',
    outline: pts.map(([x, y]) => [x - cx, -(y - cy)] as V2),
    height: t,
    position: [cx, cy, z0],
    rotation: [Math.PI / 2, 0, 0],
    slot,
    plan: false,
  };
}

/** Points on an elliptical arc (centre cx, cy; radii rx, ry) from angle a0 to a1, endpoints included. */
const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 16): V2[] =>
  range(n + 1).map((i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as V2;
  });

/** Drops repeated consecutive points (zero-length edges break the extrusion). */
const dedupe = (pts: V2[]): V2[] =>
  pts.filter((p, i) => {
    const q = pts[(i + pts.length - 1) % pts.length];
    return Math.abs(p[0] - q[0]) > 1e-5 || Math.abs(p[1] - q[1]) > 1e-5;
  });

/** Plan outline [x, z] of a slab with a square end at x1 and a rounded end at x0. */
function roundEnd(x0: number, x1: number, z0: number, z1: number, r: number): V2[] {
  const rr = Math.max(0.005, Math.min(r, (z1 - z0) / 2 - 0.001, x1 - x0 - 0.001));
  return dedupe([
    [x1, z0],
    [x1, z1],
    ...arc(x0 + rr, z1 - rr, rr, rr, Math.PI / 2, Math.PI, 10),
    ...arc(x0 + rr, z0 + rr, rr, rr, Math.PI, (3 * Math.PI) / 2, 10),
  ]);
}

// ---------------------------------------------------------------------------
// The portal builder
// ---------------------------------------------------------------------------

interface PortalSpec {
  /** 'both' = a leg on each side; 'right' = one leg on the right, the left end butts into a wall. */
  legs: 'both' | 'right';
  /** Leg width (m); legs never take more than 30 % (one leg: 40 %) of the width. */
  leg: number;
  /** Left / right leg widths when they differ (a jamb against a wall, a wide pier at a corner). */
  legL?: number;
  legR?: number;
  /** How far the soffit drops below the ceiling (m). */
  head: number;
  /** Corner shape: rounded corners (rL, rR), a semicircular head, or a flattened basket arch. */
  shape?: 'round' | 'semicircle' | 'ellipse';
  rL?: number;
  rR?: number;
  /** Basket arch: rise as a fraction of the half-span. */
  flat?: number;
  /** Height of the legs' feet: 0 on the floor, more when they stand on a desk or half wall. */
  base?: number;
  /** Clear height kept under the soffit (shrinks the soffit first). */
  clear?: number;
  /** Front and back layers set back by this much: a stepped, double-layer frame. */
  step?: number;
  /** LED cove: a shadow-gap reveal at the ceiling line on both faces with a glowing strip. */
  cove?: boolean;
  /** Lit shelf niches in the legs (front face). */
  niche?: 'both' | 'right';
  /** Recessed downlights in the soffit underside. */
  downlights?: boolean;
  /** A built-in desk cantilevered from the right leg into the opening, at this height. */
  desk?: number;
  /** A capped half wall under the right leg reaching into the opening, at this height. */
  halfWall?: number;
  /** Metres added to (or, negative, taken off) the half wall's length into the opening (shape editor). */
  halfWallExtend?: number;
  /** Timber lining this thick around the opening, through the full depth (shows as a band on both faces). */
  lining?: number;
  /**
   * Timber lining this thick inside the opening, from foot to foot round the arch, standing a few mm
   * proud of both faces (works with the stepped frame; the opening narrows by it).
   */
  liningIn?: number;
  /** Minimum clear opening width (m); when set, legs may grow past the 30 % / 40 % default cap up to w - minOpen. */
  minOpen?: number;
  /**
   * A short wall across the bottom of the opening, from jamb to jamb, this high (m) to the top of its timber sill;
   * the opening (and its lining) starts on the sill. Kept at least 0.3 m under the arch's springing.
   */
  shortWall?: number;
}

interface Geo {
  w: number;
  d: number;
  h: number;
  legL: boolean;
  xl: number;
  xr: number;
  yi: number;
  yb: number;
  cl: V2;
  cr: V2;
}

function portalGeo({ w, d, h }: Size3, s: PortalSpec): Geo {
  const legL = s.legs === 'both';
  let xl: number;
  let xr: number;
  if (s.minOpen !== undefined && legL) {
    const maxTotal = Math.max(0.08, w - s.minOpen);
    let lL = Math.max(0.04, s.legL ?? s.leg);
    let lR = Math.max(0.04, s.legR ?? s.leg);
    if (lL + lR > maxTotal) {
      const half = maxTotal / 2;
      if (lL <= half) lR = maxTotal - lL;
      else if (lR <= half) lL = maxTotal - lR;
      else {
        lL = half;
        lR = half;
      }
    }
    xl = -w / 2 + lL;
    xr = w / 2 - lR;
  } else {
    const cap = s.minOpen !== undefined ? Math.max(0.04, w - s.minOpen) : w * (legL ? 0.3 : 0.4);
    xl = legL ? -w / 2 + Math.min(s.legL ?? s.leg, cap) : -w / 2;
    xr = w / 2 - Math.min(s.legR ?? s.leg, cap);
  }
  const yb = s.base ?? 0;
  const head = clamp(h - yb - (s.clear ?? 1.85), 0.08, s.head);
  const yi = h - head;
  const ow = xr - xl;
  const room = Math.max(0, yi - yb - 0.04);
  let rl = legL ? (s.rL ?? 0.3) : 0;
  let rr = s.rR ?? 0.3;
  if (s.shape === 'semicircle' || s.shape === 'ellipse') {
    rl = legL ? ow / 2 : 0;
    rr = legL ? ow / 2 : ow;
  }
  const fit = rl + rr > ow ? ow / (rl + rr) : 1;
  rl *= fit;
  rr *= fit;
  const corner = (r: number): V2 => {
    if (r <= 0.001) return [0, 0];
    if (s.shape === 'ellipse') return [r, Math.min(r * (s.flat ?? 0.4), room)];
    const c = Math.min(r, room);
    return [c, c];
  };
  return { w, d, h, legL, xl, xr, yi, yb, cl: corner(rl), cr: corner(rr) };
}

/** Thickness of the timber sill capping a short wall. */
const SHORT_WALL_SILL = 0.03;

/** The short wall's height at this size (null when the spec has none): under the arch's springing by 0.3 m at most. */
function shortWallHeight(g: Geo, s: PortalSpec): number | null {
  if (s.shortWall === undefined) return null;
  const spring = g.yi - Math.max(g.cl[1], g.cr[1]);
  return clamp(s.shortWall, 0.1, Math.max(0.1, Math.min(spring, g.yi - 0.3)));
}

/** One layer of the frame (z0..z1): the soffit and corner curves as one outline, the straight legs as boxes. */
function frameLayer(g: Geo, z: V2, grow: number, top: number, s: PortalSpec): Part[] {
  const { w, legL, yb } = g;
  const xl = legL ? g.xl - grow : g.xl;
  const xr = g.xr + grow;
  const y = g.yi + grow;
  const cr: V2 = g.cr[0] > 0 ? [g.cr[0] + grow, g.cr[1] + grow] : [0, 0];
  const cl: V2 = g.cl[0] > 0 ? [g.cl[0] + grow, g.cl[1] + grow] : [0, 0];
  const ysR = y - cr[1];
  const ysL = y - cl[1];
  const pts: V2[] = [legL ? [-w / 2, ysL] : [-w / 2, y], [-w / 2, top], [w / 2, top], [w / 2, ysR], [xr, ysR]];
  if (cr[0] > 0) pts.push(...arc(xr - cr[0], ysR, cr[0], cr[1], 0, Math.PI / 2));
  else pts.push([xr, y]);
  if (legL) {
    if (cl[0] > 0) pts.push(...arc(xl + cl[0], ysL, cl[0], cl[1], Math.PI / 2, Math.PI));
    else pts.push([xl, y], [xl, ysL]);
  }
  const parts: Part[] = [panelXY('frame', dedupe(pts), z[0], z[1] - z[0])];
  // Straight leg sections (shown on the plan); niche legs are built separately on the core layer.
  const core = grow === 0;
  if (ysR - yb > 0.005 && !(core && (s.niche === 'right' || s.niche === 'both'))) parts.push(span('frame', [xr, w / 2], [yb, ysR], z));
  if (legL && ysL - yb > 0.005 && !(core && s.niche === 'both')) parts.push(span('frame', [-w / 2, xl], [yb, ysL], z));
  return parts;
}

/** The edge of the opening grown by `grow`: from the left foot, round the head, down to the right foot. */
function openingEdge(g: Geo, grow: number): V2[] {
  const { w, legL, yb } = g;
  const xl = legL ? g.xl - grow : g.xl;
  const xr = g.xr + grow;
  const y = g.yi + grow;
  const cr: V2 = g.cr[0] > 0 ? [g.cr[0] + grow, g.cr[1] + grow] : [0, 0];
  const cl: V2 = g.cl[0] > 0 ? [g.cl[0] + grow, g.cl[1] + grow] : [0, 0];
  const pts: V2[] = [];
  if (legL) {
    pts.push([xl, yb]);
    if (cl[0] > 0) pts.push(...arc(xl + cl[0], y - cl[1], cl[0], cl[1], Math.PI, Math.PI / 2));
    else pts.push([xl, y]);
  } else pts.push([-w / 2, y]);
  if (cr[0] > 0) pts.push(...arc(xr - cr[0], y - cr[1], cr[0], cr[1], Math.PI / 2, 0));
  else pts.push([xr, y]);
  pts.push([xr, yb]);
  return pts;
}

/** A band `t` wide hugging the opening (timber lining), as one outline through the frame depth. */
function liningBand(g: Geo, t: number, z: V2): Part {
  const inner = openingEdge(g, 0);
  const outer = openingEdge(g, t).reverse();
  return panelXY('shelf', dedupe([...inner, ...outer]), z[0], z[1] - z[0]);
}

/** The opening's geometry shrunk by a lining `t` thick (the clear opening inside it). */
function insetGeo(g: Geo, t: number): Geo {
  if (t <= 0) return g;
  const xl = g.legL ? g.xl + t : g.xl;
  const xr = g.xr - t;
  const yi = g.yi - t;
  const ow = Math.max(0.02, xr - xl);
  const room = Math.max(0.01, yi - g.yb - 0.02);
  const shrink = (c: V2): V2 => (c[0] > 0 ? [Math.max(0.01, c[0] - t), Math.min(room, Math.max(0.01, c[1] - t))] : c);
  let cl = shrink(g.cl);
  let cr = shrink(g.cr);
  const sum = cl[0] + cr[0];
  if (sum > ow) {
    const k = ow / sum;
    cl = [cl[0] * k, cl[1] * k];
    cr = [cr[0] * k, cr[1] * k];
  }
  return { ...g, xl, xr, yi, cl, cr };
}

/** Lining inside the opening: a band from the clear opening out to the plaster, 4 mm proud of each face. */
function liningInside(g: Geo, t: number, d: number): Part {
  const inner = openingEdge(insetGeo(g, t), 0);
  // 1 mm short of the plaster so the two never share a face plane.
  const outer = openingEdge(insetGeo(g, 0.001), 0).reverse();
  return panelXY('lining', dedupe([...inner, ...outer]), -d / 2 - 0.004, d + 0.008);
}

/** A leg x0..x1 (y0..y1) with an open, lit shelf niche on its front face. */
function nicheLeg(x0: number, x1: number, y0: number, y1: number, d: number): Part[] {
  const t = Math.min(0.04, (x1 - x0) * 0.15);
  const zb = -d / 2 + Math.max(0.05, d * 0.25);
  const nb = y0 + (y0 < 0.01 ? 0.1 : 0.04);
  const nt = y1 - 0.06;
  const xi: V2 = [x0 + t, x1 - t];
  const parts: Part[] = [
    span('frame', [x0, x1], [y0, y1], [-d / 2, zb]),
    span('frame', [x0, x0 + t], [y0, y1], [zb, d / 2]),
    span('frame', [x1 - t, x1], [y0, y1], [zb, d / 2]),
    span('frame', xi, [y0, nb], [zb, d / 2], o),
    span('frame', xi, [nt, y1], [zb, d / 2], o),
  ];
  if (nt - nb < 0.15) return parts;
  parts.push(
    span('shelf', xi, [nb, nt], [zb, zb + 0.012], o),
    span('glow', [xi[0] + 0.01, xi[1] - 0.01], [nt - 0.006, nt], [d / 2 - 0.06, d / 2 - 0.045], o),
  );
  const n = clamp(Math.round((nt - nb) / 0.38) - 1, 0, 5);
  for (const sy of spaced(n + 2, nb, nt).slice(1, -1)) {
    parts.push(
      span('shelf', xi, [sy - 0.012, sy + 0.012], [zb + 0.012, d / 2 - 0.02], o),
      span('glow', [xi[0] + 0.01, xi[1] - 0.01], [sy - 0.018, sy - 0.012], [d / 2 - 0.06, d / 2 - 0.045], o),
    );
  }
  return parts;
}

function buildPortal(size: Size3, s: PortalSpec): Part[] {
  const g = portalGeo(size, s);
  const { w, d, h } = g;
  const parts: Part[] = [];
  // Layers through the depth.
  if (s.cove) {
    const rv = Math.min(0.03, d * 0.15);
    const gap = 0.05;
    parts.push(
      ...frameLayer(g, [d / 2 - rv, d / 2], 0, h - gap, { ...s, niche: undefined }),
      ...frameLayer(g, [-d / 2 + rv, d / 2 - rv], 0, h, s),
      ...frameLayer(g, [-d / 2, -d / 2 + rv], 0, h - gap, { ...s, niche: undefined }),
      // The strip lines the back of each reveal, so it reads as a lit line at the ceiling.
      span('glow', [-w / 2, w / 2], [h - gap + 0.004, h - 0.004], [d / 2 - rv + 0.001, d / 2 - rv + 0.006], o),
      span('glow', [-w / 2, w / 2], [h - gap + 0.004, h - 0.004], [-d / 2 + rv - 0.006, -d / 2 + rv - 0.001], o),
    );
  } else if (s.step) {
    const ds = Math.min(d * 0.3, 0.08);
    const minLeg = g.legL ? Math.min(g.xl + w / 2, w / 2 - g.xr) : w / 2 - g.xr;
    const st = Math.min(s.step, s.leg * 0.4, minLeg * 0.4, (h - g.yi) * 0.4);
    parts.push(
      ...frameLayer(g, [d / 2 - ds, d / 2], st, h, s),
      ...frameLayer(g, [-d / 2 + ds, d / 2 - ds], 0, h, s),
      ...frameLayer(g, [-d / 2, -d / 2 + ds], st, h, s),
    );
  } else if (s.lining) {
    // Plaster frame set back from the opening by the lining; the timber band fills the gap.
    const t = Math.min(s.lining, s.leg * 0.4);
    // The band sits 1 mm inside the faces so the two finishes never share a face plane.
    parts.push(...frameLayer(g, [-d / 2, d / 2], t, h, s), liningBand(g, t, [-d / 2 + 0.001, d / 2 - 0.001]));
  } else parts.push(...frameLayer(g, [-d / 2, d / 2], 0, h, s));
  // A short wall across the opening: plaster from jamb to jamb (through the stepped faces too), an oak sill on top,
  // and the lining round the opening from the sill up instead of from the floor.
  const sh = shortWallHeight(g, s);
  if (sh !== null) {
    const st = s.step ? Math.min(s.step, s.leg * 0.4, (g.legL ? Math.min(g.xl + w / 2, w / 2 - g.xr) : w / 2 - g.xr) * 0.4, (h - g.yi) * 0.4) : 0;
    const x0 = g.legL ? g.xl - st : -w / 2;
    const x1 = g.xr + st;
    const sill = Math.min(SHORT_WALL_SILL, sh / 2);
    parts.push(
      span('frame', [x0, x1], [0, sh - sill], [-d / 2, d / 2]),
      span(s.liningIn ? 'lining' : 'frame', [x0, x1], [sh - sill, sh], [-d / 2 - 0.004, d / 2 + 0.004], { bevel: 0.003 }),
    );
  }
  if (s.liningIn) parts.push(liningInside(sh !== null ? { ...g, yb: sh } : g, s.liningIn, d));

  // Niche legs (on the core layer's place).
  const ysR = g.yi - g.cr[1];
  const ysL = g.yi - g.cl[1];
  const zc: number = s.cove ? Math.min(0.03, d * 0.15) : 0;
  const dz = d - 2 * zc;
  const shiftZ = (ps: Part[]) => ps; // the core layer is centred, so no shift is needed
  if (s.niche === 'right' || s.niche === 'both') parts.push(...shiftZ(nicheLeg(g.xr, w / 2, g.yb, ysR, dz)));
  if (s.niche === 'both' && g.legL) parts.push(...shiftZ(nicheLeg(-w / 2, g.xl, g.yb, ysL, dz)));

  // Desk nook: closed leg below the desk, the desk cantilevered into the opening.
  if (s.desk !== undefined) {
    const H = s.desk;
    const L = clamp((g.xr - g.xl) * 0.6, 0.5, 1.5);
    const x0 = g.xr - L;
    const r = Math.min(d / 2 - 0.01, 0.25);
    parts.push(
      span('frame', [g.xr, w / 2], [0, H], [-d / 2, d / 2]),
      prism('shelf', roundEnd(x0, g.xr, -d / 2, d / 2, r), H - 0.035, 0.035),
      span('shelf', [x0 + r, g.xr], [H - 0.15, H - 0.035], [-d / 2 + 0.03, d / 2 - 0.03], o),
    );
    // A solid half-round timber end under the desk's free end, set in 1 cm from the top's edge.
    parts.push(prism('shelf', roundEnd(x0 + 0.01, x0 + 0.01 + r, -d / 2 + 0.01, d / 2 - 0.01, r - 0.01), 0, H - 0.036));
  }

  // Half wall under the right leg with a timber cap and a rounded end.
  if (s.halfWall !== undefined) {
    const H = s.halfWall - 0.04;
    const x0 = g.xr - halfWallReach(g, s);
    const r = Math.min(d / 2 - 0.01, 0.3);
    const wallInset = d > 0.2 ? 0.02 : 0.002;
    parts.push(
      prism('frame', roundEnd(x0 + wallInset, w / 2, -d / 2 + wallInset, d / 2 - wallInset, r - wallInset), 0, H),
      prism('shelf', roundEnd(x0, w / 2, -d / 2, d / 2, r), H, 0.04),
    );
  }

  // Recessed downlights along the soffit underside.
  if (s.downlights) {
    const x0 = g.xl + g.cl[0] + 0.15;
    const x1 = g.xr - g.cr[0] - 0.15;
    if (x1 - x0 > 0.2) {
      for (const x of cells(clamp(Math.round((x1 - x0) / 0.7), 1, 8), x0, x1)) {
        parts.push(ring('trim', [x, g.yi - 0.003, 0], 0.042, 0.006, o), cyl('glow', [x, g.yi - 0.002, 0], 0.036, 0.008, o));
      }
    }
  }
  return parts;
}

/**
 * How far the half wall reaches into the opening from the right leg: about half the opening (0.5–1.6 m),
 * plus the shape editor's extension, always leaving a gap to the other leg.
 */
function halfWallReach(g: { xl: number; xr: number }, s: Pick<PortalSpec, 'halfWallExtend'>): number {
  const openW = Math.max(0.12, g.xr - g.xl);
  const base = Math.min(openW * 0.85, clamp(openW * 0.55, 0.5, 1.6));
  if (!s.halfWallExtend) return base;
  return clamp(base + s.halfWallExtend, Math.min(0.2, openW), Math.max(0.2, openW - 0.05));
}

/** Plan: the soffit's edges across the opening (it is overhead, so only its outline is drawn). */
function portalPlan(size: Size3, s: PortalSpec) {
  const g = portalGeo(size, s);
  const { d } = size;
  return [line([g.xl, -d / 2], [g.xr, -d / 2]), line([g.xl, d / 2], [g.xr, d / 2])];
}

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

const FRAME = matSlot('frame', 'Frame', 'paint-warm-white');
const GLOW = matSlot('glow', 'LED strip', 'light-warm');
const SHELF = matSlot('shelf', 'Shelves & timber', 'wood-oak-light');
const RIMS = matSlot('trim', 'Downlight rims', 'metal-white-powder');

const PAINT_VARIANTS = [
  { id: 'limewash', name: 'Warm limewash', materials: { frame: 'limewash-warm' } },
  { id: 'greige', name: 'Greige', materials: { frame: 'paint-greige' } },
  { id: 'sage', name: 'Sage', materials: { frame: 'paint-sage' } },
  { id: 'terracotta', name: 'Terracotta limewash', materials: { frame: 'limewash-terracotta' } },
  { id: 'venetian', name: 'Venetian plaster', materials: { frame: 'venetian-white' } },
];

const TAGS = ['portal', 'portal frame', 'arch', 'archway', 'rounded arch', 'bulkhead', 'soffit', 'khung vòm', 'cổng vòm', 'trần thạch cao', 'zoning'];

interface ItemCfg {
  id: string;
  name: string;
  description: string;
  tags: string[];
  spec: PortalSpec;
  size: Size3;
  min?: Partial<Size3>;
  max?: Partial<Size3>;
  slots?: ReturnType<typeof matSlot>[];
  variants?: { id: string; name: string; materials: Record<string, string> }[];
  ceiling?: boolean;
  models?: AssetModelVariant[];
}

type HandleAt = (g: Geo) => ParamHandle;

/**
 * Where the shape editor's handles sit on a portal (its own space, front face): the leg width on the
 * right leg's inner face (dragged inwards), the soffit drop under the middle of the soffit (dragged
 * down), each corner radius where its curve meets the soffit (dragged along the soffit, away from the
 * corner), the basket arch's rise where the arch springs from the right leg (dragged down).
 */
const PORTAL_HANDLES: Record<string, HandleAt> = {
  leg: (g) => ({ at: [g.xr, (g.yb + g.yi - g.cr[1]) / 2, g.d / 2 + 0.01], dir: [-1, 0, 0] }),
  legR: (g) => ({ at: [g.xr, (g.yb + g.yi - g.cr[1]) / 2, g.d / 2 + 0.01], dir: [-1, 0, 0] }),
  legLeft: (g) => ({ at: [g.xl, (g.yb + g.yi - g.cl[1]) / 2, g.d / 2 + 0.01], dir: [1, 0, 0] }),
  head: (g) => ({ at: [(g.xl + g.xr) / 2, g.yi, g.d / 2 + 0.01], dir: [0, -1, 0] }),
  rL: (g) => ({ at: [g.xl + g.cl[0], g.yi, g.d / 2 + 0.01], dir: [1, 0, 0] }),
  rR: (g) => ({ at: [g.xr - g.cr[0], g.yi, g.d / 2 + 0.01], dir: [-1, 0, 0] }),
  flat: (g) => ({ at: [g.xr, g.yi - g.cr[1], g.d / 2 + 0.01], dir: [0, -1, 0], per: 1 / Math.max(0.05, g.cr[0]) }),
};

const lengthParam = (id: string, label: string, v: number, min: number, max: number, handle?: AssetParam['handle']): AssetParam => ({
  id,
  label,
  kind: 'length',
  default: v,
  min,
  max,
  step: 0.01,
  ...(handle ? { handle } : {}),
});

/**
 * Shape-editor settings of a portal: leg width, soffit drop, corner radii (rounded corners), the arch's
 * rise (basket arch) and the leg niches. Defaults are the item's own spec, so an unedited item is unchanged.
 * The lengths have a handle in the editor's 3D view (`PORTAL_HANDLES`).
 */
function portalParams(s: PortalSpec): AssetParam[] {
  const handle = (id: string, at = id): AssetParam['handle'] => (size, p) => PORTAL_HANDLES[at](portalGeo(size, specWith(s, p)));
  const len = (id: string, label: string, v: number, min: number, max: number, at = id) => lengthParam(id, label, v, min, max, handle(id, at));
  // Uneven legs (a slim jamb and a broad pier) are two settings; even legs one.
  const out: AssetParam[] = uneven(s)
    ? [len('leg', 'Jamb width (left)', s.legL ?? s.leg, 0.06, 0.8, 'legLeft'), len('legR', 'Pier width (right)', s.legR!, 0.06, 1.2)]
    : [len('leg', s.legs === 'both' ? 'Leg width' : 'Pier width', s.leg, 0.06, 0.8)];
  out.push(len('head', 'Soffit drop', s.head, 0.08, 1.2));
  if (!s.shape || s.shape === 'round') {
    if (s.legs === 'both') out.push(len('rL', 'Left corner radius', s.rL ?? 0.3, 0, 1.5));
    out.push(len('rR', s.legs === 'both' ? 'Right corner radius' : 'Corner radius', s.rR ?? 0.3, 0, 1.5));
  }
  if (s.shape === 'ellipse') out.push({ id: 'flat', label: 'Arch rise', kind: 'length', default: s.flat ?? 0.4, min: 0.1, max: 1, step: 0.05, hint: 'Share of the half-span', handle: handle('flat') });
  if (s.niche) out.push({ id: 'niche', label: 'Lit niches in the legs', kind: 'toggle', default: true });
  return out;
}

/** A portal whose two legs differ (a slim jamb at a wall, a broad pier): its legs are two settings. */
const uneven = (s: PortalSpec) => s.legs === 'both' && s.legR !== undefined && s.legR !== (s.legL ?? s.leg);

/** The spec with shape-editor settings applied (with uneven legs, `leg` is the left jamb and `legR` the right pier). */
function specWith(s: PortalSpec, p?: ParamValues): PortalSpec {
  if (!p) return s;
  const out: PortalSpec = { ...s };
  if (uneven(s)) {
    if (typeof p.leg === 'number') out.legL = p.leg;
    if (typeof p.legR === 'number') out.legR = p.legR;
  } else if (typeof p.leg === 'number' && p.leg !== s.leg) Object.assign(out, { leg: p.leg, legL: undefined, legR: undefined });
  if (typeof p.head === 'number') out.head = p.head;
  if (typeof p.rL === 'number') out.rL = p.rL;
  if (typeof p.rR === 'number') out.rR = p.rR;
  if (typeof p.flat === 'number') out.flat = p.flat;
  if (p.niche === false) out.niche = undefined;
  return out;
}

function portal(c: ItemCfg) {
  const min: Size3 = { w: 1.0, d: 0.1, h: 2.1, ...c.min };
  const max: Size3 = { w: 6.0, d: 0.8, h: 3.6, ...c.max };
  return defineItem({
    id: c.id,
    name: c.name,
    category: 'construction',
    type: 'structure',
    group: 'Portals & arches',
    tags: [...c.tags, ...TAGS],
    description: c.description,
    defaultSize: c.size,
    minSize: min,
    maxSize: max,
    ...(c.ceiling ? { mount: 'ceiling' as const, defaultElevation: CEILING - c.size.h } : {}),
    slots: c.slots ?? [FRAME],
    variants: c.variants ?? PAINT_VARIANTS,
    ...(c.models ? { models: c.models } : {}),
    params: portalParams(c.spec),
    build: (size, p) => buildPortal(size, specWith(c.spec, p)),
    planDetail: (size, p) => portalPlan(size, specWith(c.spec, p)),
  });
}

const rounded = portal({
  id: 'rounded-portal',
  name: 'Rounded portal frame',
  description:
    'A plasterboard portal that frames a zone without closing it: a soffit dropping from the ceiling that curves down into a leg on each side, with generously rounded inner corners.',
  tags: ['kitchen entrance', 'open plan'],
  spec: { legs: 'both', leg: 0.2, head: 0.35, rL: 0.35, rR: 0.35 },
  size: { w: 2.4, d: 0.3, h: CEILING },
});

const softSquare = portal({
  id: 'soft-square-portal',
  name: 'Soft-square portal frame',
  description: 'A slim, crisp portal with a shallow soffit and tight 10 cm corner radii: modern and quiet, almost a square opening with softened corners.',
  tags: ['minimal', 'square'],
  spec: { legs: 'both', leg: 0.15, head: 0.3, rL: 0.1, rR: 0.1 },
  size: { w: 2.2, d: 0.25, h: CEILING },
});

const roundTop = portal({
  id: 'round-top-portal',
  name: 'Round-top portal frame',
  description: 'An open archway frame whose head is a full semicircle springing from two straight legs; wider frames keep a round crown and turn into a rounded-corner portal.',
  tags: ['semicircle', 'round arch', 'doorway'],
  spec: { legs: 'both', leg: 0.2, head: 0.2, shape: 'semicircle' },
  size: { w: 1.6, d: 0.3, h: CEILING },
});

const basket = portal({
  id: 'basket-arch-portal',
  name: 'Basket-arch portal frame',
  description: 'A wide, flattened elliptical arch across the full span: the soft curve suits living-to-dining openings where a round head would be too tall.',
  tags: ['elliptical arch', 'basket arch', 'flat arch', 'wide opening'],
  spec: { legs: 'both', leg: 0.2, head: 0.3, shape: 'ellipse', flat: 0.3 },
  size: { w: 3.0, d: 0.3, h: CEILING },
});

const lPortal = portal({
  id: 'l-portal',
  name: 'L-shaped portal frame',
  description: 'A soffit that runs from a wall and curves down into a single rounded leg: frames a bed recess, study corner or kitchen run. Mirror it for a leg on the left.',
  tags: ['one leg', 'L-shaped', 'bed recess', 'alcove'],
  spec: { legs: 'right', leg: 0.22, head: 0.4, rR: 0.45 },
  size: { w: 2.0, d: 0.3, h: CEILING },
});

const asymmetric = portal({
  id: 'asymmetric-portal',
  name: 'Asymmetric portal frame',
  description: 'A portal with one big sweeping curve on the right and a crisp, square corner on the left: a playful frame that leads the eye into the room.',
  tags: ['asymmetric', 'sweep', 'curved'],
  spec: { legs: 'both', leg: 0.2, head: 0.35, rL: 0.04, rR: 0.75 },
  size: { w: 2.4, d: 0.3, h: CEILING },
});

const stepped = portal({
  id: 'stepped-portal',
  name: 'Stepped double portal frame',
  description: 'A rounded portal in two layers: the faces step back 6 cm from the inner frame on both sides, giving the opening a deep, sculpted reveal.',
  tags: ['double frame', 'layered', 'stepped', 'reveal'],
  spec: { legs: 'both', leg: 0.24, head: 0.38, rL: 0.4, rR: 0.4, step: 0.06 },
  size: { w: 2.4, d: 0.4, h: CEILING },
  min: { d: 0.2 },
});

const cove = portal({
  id: 'led-cove-portal',
  name: 'Rounded portal with LED cove',
  description: 'A deep rounded portal with a shadow-gap reveal at the ceiling line on both faces, each hiding a warm LED strip that washes light along the frame.',
  tags: ['LED cove', 'shadow gap', 'hidden light', 'đèn hắt'],
  spec: { legs: 'both', leg: 0.22, head: 0.42, rL: 0.4, rR: 0.4, cove: true },
  size: { w: 2.6, d: 0.35, h: CEILING },
  min: { d: 0.15 },
  slots: [FRAME, GLOW],
  variants: [...PAINT_VARIANTS, { id: 'cool', name: 'Cool white LED', materials: { glow: 'light-cool' } }],
});

const kitchen = portal({
  id: 'kitchen-portal',
  name: 'Deep kitchen portal with downlights',
  description: 'A deep rounded portal around a kitchen run or fridge wall, its soffit as deep as the cabinets below and fitted with a row of recessed LED downlights.',
  tags: ['kitchen', 'fridge alcove', 'downlights', 'cabinet soffit'],
  spec: { legs: 'both', leg: 0.18, head: 0.4, rL: 0.3, rR: 0.3, downlights: true },
  size: { w: 3.0, d: 0.6, h: CEILING },
  min: { d: 0.3 },
  slots: [FRAME, GLOW, RIMS],
  variants: [...PAINT_VARIANTS, { id: 'black-rims', name: 'Black downlights', materials: { trim: 'metal-black-matte' } }],
});

const niches = portal({
  id: 'niche-portal',
  name: 'Portal with lit shelf niches',
  description: 'A rounded portal whose wide legs hold open display niches on the front, lined in oak with floating shelves and a warm LED strip under each shelf.',
  tags: ['niche', 'display shelves', 'built-in shelves', 'lit shelves', 'hốc tường'],
  spec: { legs: 'both', leg: 0.42, head: 0.35, rL: 0.35, rR: 0.35, niche: 'both' },
  size: { w: 2.8, d: 0.35, h: CEILING },
  min: { w: 1.6, d: 0.25 },
  slots: [FRAME, SHELF, GLOW],
  variants: [...PAINT_VARIANTS, { id: 'walnut', name: 'Walnut niches', materials: { shelf: 'wood-walnut' } }],
});

const deskNook = portal({
  id: 'desk-nook-portal',
  name: 'Desk nook portal with lit shelves',
  description:
    'A soffit from the wall curving into one wide leg with lit oak shelves above a built-in desk; the desk runs into the opening and ends in a rounded, supported end. Mirror it for the other hand.',
  tags: ['desk nook', 'study corner', 'built-in desk', 'bed and desk', 'góc làm việc'],
  spec: { legs: 'right', leg: 0.42, head: 0.4, rR: 0.5, niche: 'right', desk: 0.75, clear: 1.7 },
  size: { w: 2.2, d: 0.55, h: CEILING },
  min: { w: 1.6, d: 0.4, h: 2.3 },
  slots: [FRAME, SHELF, GLOW],
  variants: [...PAINT_VARIANTS, { id: 'walnut', name: 'Walnut desk & shelves', materials: { shelf: 'wood-walnut' } }],
});

// ---------------------------------------------------------------------------
// Half wall with a dining ledge (a model of the half-wall portal)
// ---------------------------------------------------------------------------

const HALF_WALL = 1.0;
/** How far the dining ledge reaches out past the half wall's face. */
const LEDGE = 0.4;
const LEDGE_LEG = matSlot('leg', 'Ledge brackets', 'metal-black-matte');
/** Bracket arm under the ledge and drop down the wall face (set back, so they hide under the top). */
const BRACKET_ARM = 0.26;
const BRACKET_DROP = 0.2;

/** Plan outline of a slab with a square end at x1 and its two x0 corners rounded (front rf, back rb). */
function twoCorners(x0: number, x1: number, z0: number, z1: number, rf: number, rb: number): V2[] {
  const f = Math.max(0.005, Math.min(rf, (z1 - z0) / 2 - 0.001, x1 - x0 - 0.001));
  const b = Math.max(0.005, Math.min(rb, (z1 - z0) / 2 - 0.001, x1 - x0 - 0.001));
  return dedupe([[x1, z0], [x1, z1], ...arc(x0 + f, z1 - f, f, f, Math.PI / 2, Math.PI, 10), ...arc(x0 + b, z0 + b, b, b, Math.PI, (3 * Math.PI) / 2, 10)]);
}

interface LedgeOpts {
  /** Raised timber curb along the outer back edge and round the free end so dishes/food cannot slide off. */
  raisedRim?: boolean;
  /** Inset from g.xr where the raised rim stops so it clears an opening lining on the portal leg. */
  rimClearRight?: number;
}

/**
 * Plan outline of the U/J-shaped raised curb hugging the dining ledge's back edge (z0) from `xEnd`
 * round the back corner `rb` and across the free end (x0) up to `zNose`, with a semicircular nose.
 */
function ledgeRimBand(x0: number, xEnd: number, z0: number, zNose: number, rb: number, tRim: number, inset = 0): V2[] {
  const rOut = Math.max(0.004, rb - inset);
  const rIn = Math.max(0.003, rb - tRim + inset);
  const rCap = Math.max(0.002, tRim / 2 - inset);
  const pts: V2[] = [
    [xEnd - inset, z0 + inset],
    ...arc(x0 + rb, z0 + rb, rOut, rOut, (3 * Math.PI) / 2, Math.PI, 12),
    ...arc(x0 + tRim / 2, zNose, rCap, rCap, Math.PI, 0, 8),
    ...arc(x0 + rb, z0 + rb, rIn, rIn, Math.PI, (3 * Math.PI) / 2, 12),
    [xEnd - inset, z0 + tRim - inset],
  ];
  return dedupe(pts.reverse());
}

/**
 * The half wall's cap widened into a compact dining ledge at bar height: one timber top flush with
 * the cap over the whole half wall, reaching `LEDGE` past one face (`side` +1 front, −1 back), its
 * free corner rounded, carried by small triangular steel brackets on the wall face, set back under the
 * top. Replaces the cap (the model hides it).
 */
function diningLedge(size: Size3, spec: PortalSpec, side: 1 | -1, opts: LedgeOpts = {}): Part[] {
  const g = portalGeo(size, spec);
  const { w, d } = size;
  const hw = spec.halfWall ?? HALF_WALL;
  const H = hw - 0.04;
  const x0 = g.xr - halfWallReach(g, spec);
  const rf = 0.22;
  const rEnd = opts.raisedRim ? Math.min(0.14, (d + LEDGE) / 2 - 0.02) : Math.min(d / 2 - 0.01, 0.3);
  const z0 = -d / 2;
  const z1 = d / 2 + LEDGE;
  const flipZ = (pts: V2[]): V2[] => {
    const mapped = pts.map(([x, z]) => [x, z * side] as V2);
    return side === 1 ? mapped : mapped.reverse();
  };
  // In front coordinates: the wall's back face at -d/2, the ledge's edge at d/2 + LEDGE.
  const parts: Part[] = [prism('shelf', flipZ(twoCorners(x0, w / 2, z0, z1, rf, rEnd)), H, 0.04)];

  if (opts.raisedRim) {
    const f = Math.max(0.005, Math.min(rf, (z1 - z0) / 2 - 0.001, w / 2 - x0 - 0.001));
    const b = Math.max(0.005, Math.min(rEnd, (z1 - z0) / 2 - 0.001, w / 2 - x0 - 0.001));
    const tRim = Math.min(0.024, b * 0.45);
    const rimH = 0.095;
    const capH = 0.004;
    const xEnd = g.xr - (opts.rimClearRight ?? 0.002);
    const zNose = Math.max(z0 + b + 0.02, z1 - f);
    if (xEnd - x0 > b + 0.05) {
      parts.push(
        { ...prism('shelf', flipZ(ledgeRimBand(x0, xEnd, z0, zNose, b, tRim, 0)), hw - 0.002, rimH - capH + 0.002), plan: false },
        { ...prism('shelf', flipZ(ledgeRimBand(x0, xEnd, z0, zNose, b, tRim, 0.0025)), hw + rimH - capH, capH), plan: false },
      );
    }
  }
  // Brackets about every 80 cm along the half wall, 25 cm in from each end.
  const spanW = w / 2 - x0;
  const a = x0 + Math.min(0.25, spanW * 0.35);
  const b = Math.max(a, w / 2 - Math.min(0.35, spanW * 0.35));
  const n = b - a > 0.1 ? Math.max(2, Math.round((b - a) / 0.8) + 1) : 1;
  const face = (d / 2 - (d > 0.2 ? 0.02 : 0.002)) * side;
  const t = 0.012;
  const len = Math.hypot(BRACKET_ARM, BRACKET_DROP);
  // A box long in z turned about x to run from the wall (low) up to the arm's tip.
  const tilt = Math.atan2(-BRACKET_DROP, BRACKET_ARM * side);
  for (const x of spaced(n, a, b)) {
    const zArm: [number, number] = side === 1 ? [face, face + BRACKET_ARM] : [face - BRACKET_ARM, face];
    const zPlate: [number, number] = side === 1 ? [face, face + t] : [face - t, face];
    parts.push(
      span('leg', [x - 0.015, x + 0.015], [H - t, H], zArm, { plan: false }),
      span('leg', [x - 0.015, x + 0.015], [H - BRACKET_DROP, H], zPlate, { plan: false }),
      box('leg', [x, H - BRACKET_DROP / 2, face + (BRACKET_ARM / 2) * side], [0.02, t, len], { rotation: [tilt, 0, 0], plan: false }),
    );
  }
  return parts;
}

const HALF_WALL_SPEC: PortalSpec = { legs: 'right', leg: 0.3, head: 0.42, rR: 0.55, halfWall: HALF_WALL, cove: true, clear: 1.2 };

/** Timber lining for the half-wall portal's models (as on the oak-lined portals). */
const HALF_WALL_LINING = matSlot('lining', 'Opening lining', 'wood-oak-light');

/**
 * Oak lining round the half-wall portal's opening: from the wall along the soffit, round the curve and
 * down the leg, stopping on the half wall's top (the cap or the dining ledge).
 */
function halfWallLining(size: Size3): Part {
  return liningInside({ ...portalGeo(size, HALF_WALL_SPEC), yb: HALF_WALL }, 0.04, size.d);
}

const halfWall = portal({
  id: 'half-wall-portal',
  name: 'Portal on a half wall with LED cove',
  description:
    'A soffit from the wall that curves down onto a capped half wall reaching into the opening with a rounded end, lit along the ceiling line: frames a study platform or reading corner. Its Dining ledge model widens the timber cap into a compact bar-height dining table.',
  tags: ['half wall', 'study platform', 'reading corner', 'LED cove', 'tường lửng', 'dining ledge', 'breakfast bar', 'bàn ăn gắn tường'],
  spec: HALF_WALL_SPEC,
  size: { w: 2.6, d: 0.35, h: CEILING },
  min: { w: 1.6, d: 0.2, h: 2.3 },
  slots: [FRAME, SHELF, GLOW],
  variants: [...PAINT_VARIANTS, { id: 'walnut', name: 'Walnut cap', materials: { shelf: 'wood-walnut' } }],
  // The cap widened into a compact bar-height dining ledge, on either face of the half wall.
  models: [
    { id: 'half-wall', name: 'Half wall' },
    { id: 'ledge', name: 'Dining ledge', hide: ['shelf'], slots: [SHELF, LEDGE_LEG], reach: { front: LEDGE }, props: (s) => diningLedge(s, HALF_WALL_SPEC, 1) },
    { id: 'ledge-back', name: 'Ledge, other side', hide: ['shelf'], slots: [SHELF, LEDGE_LEG], reach: { back: LEDGE }, props: (s) => diningLedge(s, HALF_WALL_SPEC, -1) },
    // The same three with an oak lining round the opening.
    { id: 'lined', name: 'Half wall, oak lining', slots: [HALF_WALL_LINING], props: (s) => [halfWallLining(s)] },
    {
      id: 'ledge-lined',
      name: 'Dining ledge, oak lining',
      hide: ['shelf'],
      slots: [SHELF, LEDGE_LEG, HALF_WALL_LINING],
      reach: { front: LEDGE },
      props: (s) => [...diningLedge(s, HALF_WALL_SPEC, 1), halfWallLining(s)],
    },
    {
      id: 'ledge-back-lined',
      name: 'Ledge, other side, oak lining',
      hide: ['shelf'],
      slots: [SHELF, LEDGE_LEG, HALF_WALL_LINING],
      reach: { back: LEDGE },
      props: (s) => [...diningLedge(s, HALF_WALL_SPEC, -1), halfWallLining(s)],
    },
  ],
});

const oakLined = portal({
  id: 'oak-lined-portal',
  name: 'Rounded portal with oak lining',
  description:
    'A rounded plaster portal whose opening is lined in solid oak right through its depth, so a warm timber band traces the curve on both faces: frames a tea platform, reading corner or bedroom.',
  tags: ['oak lining', 'timber frame', 'tea room', 'japandi', 'khung gỗ'],
  spec: { legs: 'both', leg: 0.2, head: 0.4, rL: 0.4, rR: 0.4, lining: 0.06 },
  size: { w: 2.6, d: 0.3, h: CEILING },
  slots: [FRAME, SHELF],
  variants: [
    { id: 'walnut', name: 'Walnut lining', materials: { shelf: 'wood-walnut' } },
    { id: 'white-oak', name: 'White oak & limewash', materials: { shelf: 'wood-white-oak', frame: 'limewash-warm' } },
    { id: 'sage', name: 'Oak & sage', materials: { frame: 'paint-sage' } },
  ],
});

const oakLinedL = portal({
  id: 'oak-lined-l-portal',
  name: 'L-shaped portal with oak lining',
  description: 'A soffit running from a wall and curving down into one leg, the whole opening lined in oak: the frame around a raised tea platform or study corner. Mirror it for a leg on the left.',
  tags: ['oak lining', 'timber frame', 'one leg', 'tea platform', 'khung gỗ'],
  spec: { legs: 'right', leg: 0.22, head: 0.42, rR: 0.5, lining: 0.06 },
  size: { w: 2.4, d: 0.3, h: CEILING },
  slots: [FRAME, SHELF],
  variants: [
    { id: 'walnut', name: 'Walnut lining', materials: { shelf: 'wood-walnut' } },
    { id: 'white-oak', name: 'White oak & limewash', materials: { shelf: 'wood-white-oak', frame: 'limewash-warm' } },
  ],
});

const header = portal({
  id: 'rounded-header',
  name: 'Rounded ceiling header',
  description: 'A ceiling-hung soffit band whose ends curve down in short rounded returns: marks out a zone overhead between two walls without any legs on the floor.',
  tags: ['header', 'ceiling band', 'dropped ceiling', 'trần giật cấp'],
  spec: { legs: 'both', leg: 0.15, head: 0.22, rL: 0.35, rR: 0.35, clear: 0.05 },
  size: { w: 3.0, d: 0.3, h: 0.6 },
  min: { w: 1.0, d: 0.1, h: 0.3 },
  max: { w: 8.0, d: 0.8, h: 1.2 },
  ceiling: true,
});

const headerCove = portal({
  id: 'rounded-header-led',
  name: 'Rounded ceiling header with LED cove',
  description: 'The rounded ceiling header with a shadow-gap reveal at the ceiling line on both faces and a hidden warm LED strip in each.',
  tags: ['header', 'LED cove', 'shadow gap', 'đèn hắt'],
  spec: { legs: 'both', leg: 0.15, head: 0.25, rL: 0.35, rR: 0.35, clear: 0.05, cove: true },
  size: { w: 3.0, d: 0.35, h: 0.6 },
  min: { w: 1.0, d: 0.15, h: 0.3 },
  max: { w: 8.0, d: 0.8, h: 1.2 },
  ceiling: true,
  slots: [FRAME, GLOW],
  variants: [...PAINT_VARIANTS, { id: 'cool', name: 'Cool white LED', materials: { glow: 'light-cool' } }],
});

// ---------------------------------------------------------------------------
// Arched partition and corner bedroom enclosure
// ---------------------------------------------------------------------------

/** Wall thickness of the partition and enclosure faces, as an interior wall (fixed: resizing changes spans, not walls). */
const WALL_T = 0.12;
/** Corner radius of their arches: fixed at every size, only smaller when the opening cannot hold it. */
const ARCH_R = 0.45;
/** Timber lining round the arch openings. */
const ARCH_LINING = 0.03;
const ARCH: PortalSpec = { legs: 'both', leg: 0.12, legR: 0.55, head: 0.38, rL: ARCH_R, rR: ARCH_R, step: 0.08, liningIn: ARCH_LINING };
const LINING = matSlot('lining', 'Arch lining', 'wood-oak-light');
const ARCH_VARIANTS = [
  ...PAINT_VARIANTS,
  { id: 'walnut-lining', name: 'Walnut lining', materials: { lining: 'wood-walnut' } },
  { id: 'plain', name: 'Painted lining', materials: { lining: 'paint-warm-white' } },
];

/** Turns parts built along x (front +z) a quarter turn about the vertical, then moves them by (dx, dz). */
function quarterTurn(parts: Part[], dx: number, dz: number): Part[] {
  return parts.map((p) => {
    const [x, y, z] = p.position;
    const q: Part = { ...p, position: [dx + z, y, dz - x] };
    if (p.shape === 'box' && !p.rotation) return { ...q, size: [p.size[2], p.size[1], p.size[0]] } as Part;
    // Ry(90°)·Rx(90°) = Rx(90°)·Rz(-90°): the X/Y panels become Z/Y panels.
    if (p.shape === 'prism' && p.rotation && Math.abs(p.rotation[0] - Math.PI / 2) < 1e-6 && !p.rotation[1] && !p.rotation[2])
      return { ...q, rotation: [Math.PI / 2, 0, -Math.PI / 2] };
    return { ...q, rotation: [p.rotation?.[0] ?? 0, (p.rotation?.[1] ?? 0) + Math.PI / 2, p.rotation?.[2] ?? 0] };
  });
}
const shiftZ = (parts: Part[], dz: number): Part[] => parts.map((p) => ({ ...p, position: [p.position[0], p.position[1], p.position[2] + dz] }));

/**
 * The enclosure's two faces in item space: the front face runs along x at the front (+z) edge, from a
 * jamb at the left room wall to the corner pier; the side face runs along z at the right (+x) edge,
 * from a jamb at the back room wall to the corner pier. Mirror the item for a left-hand corner.
 */
function enclosureFaces({ w, d, h }: Size3) {
  const t = Math.min(WALL_T, d / 3, w / 3);
  const front: Size3 = { w, d: t, h };
  const sideLen = d - t;
  const side: Size3 = { w: sideLen, d: t, h };
  // Side face built along x: its left end is the corner, its right end the back wall. Its arch sits
  // by the corner (slim jamb there), with the solid stretch towards the back wall.
  const sideSpec: PortalSpec = { ...ARCH, legL: ARCH.leg, legR: ARCH.legR };
  return {
    t,
    front: { size: front, spec: ARCH, dz: d / 2 - t / 2 },
    side: { size: side, spec: sideSpec, dx: w / 2 - t / 2, dz: -t / 2 },
  };
}

function buildEnclosure(size: Size3): Part[] {
  const e = enclosureFaces(size);
  return [
    ...shiftZ(buildPortal(e.front.size, e.front.spec), e.front.dz),
    ...quarterTurn(buildPortal(e.side.size, e.side.spec), e.side.dx, e.side.dz),
  ];
}

function enclosurePlan(size: Size3): PlanStroke[] {
  const e = enclosureFaces(size);
  const gf = portalGeo(e.front.size, e.front.spec);
  const gs = portalGeo(e.side.size, e.side.spec);
  const { w, d } = size;
  const t = e.t;
  // Soffit edges over both openings (overhead, so outlines only); side face x along its length maps to -z.
  return [
    line([gf.xl, d / 2 - t], [gf.xr, d / 2 - t]),
    line([gf.xl, d / 2], [gf.xr, d / 2]),
    line([w / 2 - t, e.side.dz - gs.xl], [w / 2 - t, e.side.dz - gs.xr]),
    line([w / 2, e.side.dz - gs.xl], [w / 2, e.side.dz - gs.xr]),
  ];
}

/** The side opening as a glass panel (glazed model). */
function sideGlass(size: Size3): Part[] {
  const e = enclosureFaces(size);
  const g = insetGeo(portalGeo(e.side.size, e.side.spec), ARCH_LINING);
  const edge = openingEdge(g, 0);
  const pane = panelXY('glass', dedupe(edge), -0.006, 0.012);
  // A slim black frame: sill and the two jambs (the head follows the arch, so it is left to the glass edge).
  const bar = (x0: number, x1: number, y0: number, y1: number) => span('mullion', [x0, x1], [y0, y1], [-0.012, 0.012], o);
  const parts: Part[] = [pane, bar(g.xl, g.xr, 0, 0.03), bar(g.xl, g.xl + 0.03, 0, g.yi - g.cl[1]), bar(g.xr - 0.03, g.xr, 0, g.yi - g.cr[1])];
  // Two transom bars across the glass.
  for (const y of [0.9, 1.8]) if (y < g.yi - Math.max(g.cl[1], g.cr[1])) parts.push(bar(g.xl, g.xr, y - 0.012, y + 0.012));
  return quarterTurn(parts, e.side.dx, e.side.dz);
}

/** Width of a side-light (fixed: it stays one pane wide as the opening grows), at most 45 % of the opening. */
const SIDELIGHT_W = 0.9;

/**
 * A fixed glass side-light (kính lấy sáng) filling the opening next to the right pier, from the floor up
 * into the arch, in a slim black frame; the rest of the opening stays open. Built in face space.
 */
function sidelight(size: Size3, spec: PortalSpec): Part[] {
  const g = insetGeo(portalGeo(size, spec), spec.liningIn ?? 0);
  const width = Math.min(SIDELIGHT_W, (g.xr - g.xl) * 0.45);
  const xg = g.xr - width;
  // The opening's top edge (left foot → arch → right foot) is monotonic in x across the head.
  const edge = openingEdge(g, 0).filter((p) => p[1] > g.yb + 1e-4);
  let yAt = g.yi;
  for (let i = 1; i < edge.length; i++) {
    const [a, b] = [edge[i - 1], edge[i]];
    if ((a[0] - xg) * (b[0] - xg) <= 0 && a[0] !== b[0]) {
      yAt = a[1] + ((xg - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
      break;
    }
  }
  const head = edge.filter((p) => p[0] > xg + 1e-4);
  const pane = panelXY('glass', dedupe([[xg, g.yb], [xg, yAt], ...head, [g.xr, g.yb]]), -0.006, 0.012);
  const bar = (x0: number, x1: number, y0: number, y1: number) => span('mullion', [x0, x1], [y0, y1], [-0.015, 0.015], o);
  return [pane, bar(xg, xg + 0.035, g.yb, yAt), bar(xg, g.xr, g.yb, g.yb + 0.035)];
}

const SIDELIGHT_SLOTS = [matSlot('glass', 'Glass', 'glass-reeded'), matSlot('mullion', 'Glazing bars', 'metal-black-matte')];

/** A linen curtain on a rail under the front soffit, gathered at the corner pier (curtain model). */
function frontCurtain(size: Size3): Part[] {
  const e = enclosureFaces(size);
  const g = insetGeo(portalGeo(e.front.size, e.front.spec), ARCH_LINING);
  const top = g.yi - Math.max(g.cl[1], g.cr[1]) * 0.15 - 0.03;
  const zc = -e.t / 2 - 0.08;
  const width = clamp((g.xr - g.xl) * 0.28, 0.35, 0.9);
  const x1 = g.xr - 0.03;
  const x0 = x1 - width;
  // Gathered folds: a wavy band in plan, extruded from just above the floor to the rail.
  const n = Math.max(4, Math.round(width / 0.08));
  const amp = 0.035;
  const fwd: [number, number][] = range(n * 4 + 1).map((i) => [x0 + (width * i) / (n * 4), zc + Math.sin((i / 4) * Math.PI) * amp]);
  const back = fwd.map(([x, z]) => [x, z - 0.012] as [number, number]).reverse();
  return shiftZ(
    [
      span('rail', [g.xl + 0.02, g.xr - 0.02], [top, top + 0.025], [zc - 0.012, zc + 0.012], o),
      prism('curtain', [...fwd, ...back], 0.015, top - 0.04, { plan: false }),
    ],
    e.front.dz,
  );
}

const archedWall = portal({
  id: 'arched-partition-wall',
  name: 'Arched partition wall',
  description:
    'A full-height partition with one wide arched opening: a slim jamb where it meets a wall, a broad pier at the free end and a soffit with softly rounded corners, stepped on both faces like a ceiling bulkhead, the arch lined in timber. Add a fixed glass side-light beside the pier, or leave it open.',
  tags: ['partition', 'arched wall', 'room divider', 'bedroom', 'vách ngăn', 'vách vòm', 'phòng ngủ'],
  spec: ARCH,
  size: { w: 3.0, d: WALL_T, h: CEILING },
  slots: [FRAME, LINING],
  variants: ARCH_VARIANTS,
  min: { w: 1.6, d: 0.1, h: 2.1 },
  max: { w: 6.0, d: 0.3, h: 3.6 },
  models: [
    { id: 'open', name: 'Open' },
    { id: 'sidelight', name: 'Glass side-light', slots: SIDELIGHT_SLOTS, props: (size, p) => sidelight(size, specWith(ARCH, p)) },
  ],
});

const ARCHED_WALL_PORTAL_SPEC: PortalSpec = {
  legs: 'both',
  leg: 0.2,
  legL: 0.22,
  legR: 0.55,
  head: 0.38,
  rL: ARCH_R,
  rR: ARCH_R,
  step: 0.08,
  liningIn: ARCH_LINING,
  clear: 0.45,
  minOpen: 0.28,
};

function archedWallPortalSpec(p?: ParamValues): PortalSpec {
  if (!p) return ARCHED_WALL_PORTAL_SPEC;
  const num = (k: string, v: number) => (typeof p[k] === 'number' ? (p[k] as number) : v);
  return {
    ...ARCHED_WALL_PORTAL_SPEC,
    legL: num('leftWall', ARCHED_WALL_PORTAL_SPEC.legL!),
    legR: num('rightWall', ARCHED_WALL_PORTAL_SPEC.legR!),
    head: num('head', ARCHED_WALL_PORTAL_SPEC.head),
    rL: num('rL', ARCHED_WALL_PORTAL_SPEC.rL!),
    rR: num('rR', ARCHED_WALL_PORTAL_SPEC.rR!),
  };
}

// Glass block infill (gạch kính lấy sáng) for the arched wall portal's opening, matching the glass block
// daylighting partition of the Modern Vietnamese pack (its 19 cm blocks and wave / checkered glass).

/** Block size the glass-block textures are drawn for (one pattern per block face). */
const GLASS_BLOCK = 0.19;
/** Blocks plus their mortar joint: the grid pitch, stretched slightly so a whole number of blocks fits the width. */
const GLASS_BLOCK_PITCH = 0.2;
const GLASS_BLOCK_SLOTS = [
  // The glass block materials live in the Modern Vietnamese pack (pack materials are named <pack>:<id>).
  matSlot('wave', 'Wave glass blocks', 'modern-vietnamese:glass-block-wave'),
  matSlot('grid', 'Checkered glass blocks', 'modern-vietnamese:glass-block-grid'),
  matSlot('mortar', 'Mortar joints', 'paint-pure-white'),
];

/** Signed area of an outline (positive when its points run anticlockwise). */
const signedArea = (poly: V2[]) => poly.reduce((a, [x, y], i) => {
  const [nx, ny] = poly[(i + 1) % poly.length];
  return a + x * ny - nx * y;
}, 0) / 2;

/**
 * A polygon clipped to a convex outline (Sutherland–Hodgman). The opening of a portal is convex: straight jambs and
 * a soffit joined by quarter curves.
 */
function clipToConvex(subject: V2[], clip: V2[]): V2[] {
  const ccw = signedArea(clip) > 0;
  const inside = (p: V2, a: V2, b: V2) => {
    const c = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    return ccw ? c >= -1e-9 : c <= 1e-9;
  };
  const cross = (p: V2, q: V2, a: V2, b: V2): V2 => {
    const [x1, y1] = p;
    const [x2, y2] = q;
    const [x3, y3] = a;
    const [x4, y4] = b;
    const den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(den) < 1e-12) return q;
    const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den;
    return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)];
  };
  let out = subject;
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i];
    const b = clip[(i + 1) % clip.length];
    const input = out;
    out = [];
    for (let k = 0; k < input.length; k++) {
      const p = input[k];
      const q = input[(k + 1) % input.length];
      const pin = inside(p, a, b);
      const qin = inside(q, a, b);
      if (pin && qin) out.push(q);
      else if (pin && !qin) out.push(cross(p, q, a, b));
      else if (!pin && qin) out.push(cross(p, q, a, b), q);
    }
  }
  return dedupe(out);
}

/**
 * A glass block cut along the opening's edge: its outline (clipped) placed about the whole block's centre, so its
 * glass pattern lines up with the whole blocks around it.
 */
function cutBlock(slot: string, pts: V2[], cx: number, cy: number, bz: number): Part {
  return {
    shape: 'prism',
    outline: pts.map(([x, y]) => [x - cx, -(y - cy)] as V2),
    height: 2 * bz,
    position: [cx, cy, -bz],
    rotation: [Math.PI / 2, 0, 0],
    slot,
    uv: [GLASS_BLOCK / 2, GLASS_BLOCK / 2],
    plan: false,
  };
}

/**
 * The opening (inside its lining) filled with hollow glass blocks in recessed white mortar joints: square blocks on a
 * grid that fits the opening's width exactly, courses alternating checkered and wave glass from the floor up to the
 * soffit. Blocks crossing the rounded corners or the soffit are cut along them, so the glass covers the whole opening
 * and follows its curves, like an arched glass-block infill.
 */
function glassBlockInfill(size: Size3, s: PortalSpec): Part[] {
  const g = portalGeo(size, s);
  const gi = insetGeo(g, s.liningIn ?? 0);
  // The clear opening as a closed outline: up the left jamb, round the head, down the right jamb, along the floor.
  const outline = dedupe(openingEdge(gi, 0));
  const ow = gi.xr - gi.xl;
  const oh = gi.yi - gi.yb;
  if (ow < 0.15 || oh < 0.15 || outline.length < 3) return [];
  // Hollow blocks are 8 cm deep at most; the joints sit a little deeper so the block faces stand out.
  const bz = Math.max(0.012, Math.min(0.04, g.d / 2 - 0.012));
  const mz = Math.max(0.008, bz - 0.006);
  // Square cells fitting the width; coarser cells when the opening is huge (at most ~260 blocks).
  let pitch = GLASS_BLOCK_PITCH;
  let nx = Math.max(1, Math.round(ow / pitch));
  while (nx * Math.ceil(oh / (ow / nx)) > 260) {
    pitch *= 1.08;
    nx = Math.max(1, Math.round(ow / pitch));
  }
  const cell = ow / nx;
  const ny = Math.max(1, Math.ceil(oh / cell - 1e-6));
  const joint = clamp(cell * 0.05, 0.006, 0.012);
  // Joints: a full grid up to the soffit. Where they run past the curved edge they end inside the wall or its
  // lining, out of sight.
  const parts: Part[] = [];
  for (let i = 1; i < nx; i++) {
    const x = gi.xl + i * cell;
    parts.push(span('mortar', [x - joint / 2, x + joint / 2], [gi.yb, gi.yi], [-mz, mz], o));
  }
  for (let j = 1; j < ny; j++) {
    const y = gi.yb + j * cell;
    parts.push(span('mortar', [gi.xl, gi.xr], [y - joint / 2, y + joint / 2], [-mz + 0.0005, mz - 0.0005], o));
  }
  for (let j = 0; j < ny; j++) {
    const y0 = gi.yb + j * cell + (j === 0 ? 0 : joint / 2);
    const y1 = Math.min(gi.yi, gi.yb + (j + 1) * cell - joint / 2);
    if (y1 - y0 < 0.004) continue;
    const slot = j % 2 === 0 ? 'grid' : 'wave';
    const cy = gi.yb + (j + 0.5) * cell;
    for (let i = 0; i < nx; i++) {
      const x0 = gi.xl + i * cell + (i === 0 ? 0 : joint / 2);
      const x1 = gi.xl + (i + 1) * cell - (i === nx - 1 ? 0 : joint / 2);
      const cx = gi.xl + (i + 0.5) * cell;
      const rect: V2[] = [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ];
      if (rect.every((c) => insidePoly(c, outline)) && y1 < gi.yi - 1e-6) {
        parts.push(
          box(slot, [(x0 + x1) / 2, (y0 + y1) / 2, 0], [GLASS_BLOCK, GLASS_BLOCK, 2 * bz], {
            scale: [(x1 - x0) / GLASS_BLOCK, (y1 - y0) / GLASS_BLOCK, 1],
            uv: [GLASS_BLOCK / 2, GLASS_BLOCK / 2],
            plan: false,
          }),
        );
        continue;
      }
      // Cut along the curve (or the soffit); slivers too small to read as glass are left to the lining.
      const piece = clipToConvex(rect, outline);
      if (piece.length < 3 || Math.abs(signedArea(piece)) < 1e-4) continue;
      parts.push(cutBlock(slot, piece, cx, cy, bz));
    }
  }
  return parts;
}

/** Whether a point lies inside a closed outline (even–odd rule). */
function insidePoly([x, y]: V2, poly: V2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Default height of the arched wall portal's short wall: a knee wall you can sit a plant or books on. */
const SHORT_WALL_DEFAULT = 0.9;
const shortWallOf = (p?: ParamValues): number => (typeof p?.shortWall === 'number' ? p.shortWall : SHORT_WALL_DEFAULT);

/** Plan of the short-wall model: the soffit outline over the opening, and the short wall drawn as wall across it. */
function shortWallPlan(size: Size3, s: PortalSpec): PlanStroke[] {
  const g = portalGeo(size, s);
  return [...portalPlan(size, s), line([g.xl, -g.d / 2], [g.xl, g.d / 2]), line([g.xr, -g.d / 2], [g.xr, g.d / 2])];
}

function archedWallPortalParams(): AssetParam[] {
  const handle = (at: string): AssetParam['handle'] => (size, p) => PORTAL_HANDLES[at](portalGeo(size, archedWallPortalSpec(p)));
  return [
    lengthParam('leftWall', 'Left wall width', ARCHED_WALL_PORTAL_SPEC.legL!, 0.04, 4.0, handle('legLeft')),
    lengthParam('rightWall', 'Right wall width', ARCHED_WALL_PORTAL_SPEC.legR!, 0.04, 4.0, handle('legR')),
    lengthParam('head', 'Top wall drop', ARCHED_WALL_PORTAL_SPEC.head, 0.08, 2.0, handle('head')),
    lengthParam('rL', 'Left corner radius', ARCHED_WALL_PORTAL_SPEC.rL!, 0, 1.8, handle('rL')),
    lengthParam('rR', 'Right corner radius', ARCHED_WALL_PORTAL_SPEC.rR!, 0, 1.8, handle('rR')),
  ];
}

const archedWallPortal = defineItem({
  id: 'arched-wall-portal',
  name: 'Arched wall portal with oak lining',
  category: 'construction',
  type: 'structure',
  group: 'Portals & arches',
  tags: [
    ...TAGS,
    'arched wall',
    'curved opening',
    'partition wall',
    'oak lining',
    'bedroom',
    'sleeping nook',
    'room divider',
    'tường vòm',
    'tường khoét cong',
    'vách ngăn cong',
    'vách vòm phòng ngủ',
    'phòng ngủ',
    'glass block',
    'gạch kính lấy sáng',
    'vách gạch kính',
  ],
  description:
    'A single straight full-height wall with a wide curved-corner arched opening lined in warm oak, matching the front face of the arched corner bedroom enclosure. Independently resize the left side wall width, right side wall width, top header drop and left/right arch radii, or switch between a stepped bulkhead wall, flush wall, painted opening, glass side-light, a short wall with an oak sill across the bottom of the opening (its height is a shape setting) or a glass block infill (gạch kính lấy sáng) of alternating wave and checkered blocks filling the opening.',
  defaultSize: { w: 3.0, d: WALL_T, h: CEILING },
  minSize: { w: 1.0, d: 0.08, h: 1.8 },
  maxSize: { w: 7.0, d: 0.45, h: 3.6 },
  resizable: { w: true, d: true, h: true },
  slots: [FRAME, LINING],
  variants: [
    ...ARCH_VARIANTS,
    { id: 'sage-lining', name: 'Sage lining', materials: { lining: 'paint-sage' } },
  ],
  params: archedWallPortalParams(),
  build: (size, p) => buildPortal(size, archedWallPortalSpec(p)),
  planDetail: (size, p) => portalPlan(size, archedWallPortalSpec(p)),
  models: [
    { id: 'stepped', name: 'Stepped wall, oak lining' },
    {
      id: 'flush',
      name: 'Flush wall, oak lining',
      build: (size, p) => buildPortal(size, { ...archedWallPortalSpec(p), step: undefined }),
      planDetail: (size, p) => portalPlan(size, archedWallPortalSpec(p)),
    },
    {
      id: 'plain-flush',
      name: 'Flush wall, no lining',
      hide: ['lining'],
      build: (size, p) => buildPortal(size, { ...archedWallPortalSpec(p), step: undefined, liningIn: undefined }),
      planDetail: (size, p) => portalPlan(size, archedWallPortalSpec(p)),
    },
    {
      id: 'sidelight',
      name: 'Glass side-light',
      slots: SIDELIGHT_SLOTS,
      props: (size, p) => sidelight(size, archedWallPortalSpec(p)),
    },
    {
      id: 'short-wall',
      name: 'Short wall, oak lining',
      params: [
        lengthParam('shortWall', 'Short wall height', SHORT_WALL_DEFAULT, 0.1, 2.4, (size, p) => {
          const s = { ...archedWallPortalSpec(p), shortWall: shortWallOf(p) };
          const g = portalGeo(size, s);
          const sh = shortWallHeight(g, s) ?? SHORT_WALL_DEFAULT;
          return { at: [(g.xl + g.xr) / 2, sh, g.d / 2 + 0.01], dir: [0, 1, 0] };
        }),
      ],
      build: (size, p) => buildPortal(size, { ...archedWallPortalSpec(p), shortWall: shortWallOf(p) }),
      planDetail: (size, p) => shortWallPlan(size, { ...archedWallPortalSpec(p), shortWall: shortWallOf(p) }),
    },
    {
      id: 'glass-blocks',
      name: 'Glass block infill (gạch kính lấy sáng)',
      slots: GLASS_BLOCK_SLOTS,
      build: (size, p) => [...buildPortal(size, archedWallPortalSpec(p)), ...glassBlockInfill(size, archedWallPortalSpec(p))],
      planDetail: (size, p) => shortWallPlan(size, archedWallPortalSpec(p)),
    },
  ],
});

const cornerRoom = defineItem({
  id: 'corner-bedroom-enclosure',
  name: 'Arched corner bedroom enclosure',
  category: 'construction',
  type: 'structure',
  group: 'Portals & arches',
  tags: [...TAGS, 'corner bedroom', 'bedroom box', 'enclosure', 'studio', 'sleeping nook', 'partition', 'L-shaped', 'phòng ngủ góc', 'vách ngăn phòng ngủ', 'căn hộ studio'],
  description:
    'Boxes a bedroom into the corner of an open room: two full-height arched partitions with timber-lined arches meet at a broad corner pier, each with a slim jamb where it reaches the room walls. The arch corners keep their radius at any size. Mirror it for a left-hand corner.',
  defaultSize: { w: 3.2, d: 2.8, h: CEILING },
  minSize: { w: 1.8, d: 1.6, h: 2.1 },
  maxSize: { w: 6.0, d: 6.0, h: 3.6 },
  slots: [FRAME, LINING],
  variants: ARCH_VARIANTS,
  models: [
    { id: 'open', name: 'Open' },
    {
      id: 'glazed',
      name: 'Glass side',
      slots: [matSlot('glass', 'Glass', 'glass-reeded'), matSlot('mullion', 'Glazing bars', 'metal-black-matte')],
      props: sideGlass,
    },
    {
      id: 'sidelight',
      name: 'Glass side-light',
      slots: SIDELIGHT_SLOTS,
      props: (size) => {
        const e = enclosureFaces(size);
        return shiftZ(sidelight(e.front.size, e.front.spec), e.front.dz);
      },
    },
    {
      id: 'curtain',
      name: 'Curtain',
      slots: [matSlot('curtain', 'Curtain', 'fabric-linen'), matSlot('rail', 'Curtain rail', 'metal-black-matte')],
      props: frontCurtain,
    },
  ],
  build: buildEnclosure,
  planDetail: enclosurePlan,
});

// ---------------------------------------------------------------------------
// Corner portal: the half-wall portal (with its dining ledge) and the oak-lined L portal in one item,
// their soffits joined round a curved corner
// ---------------------------------------------------------------------------

/** Wall thickness of both runs (10 cm interior wall). */
const CORNER_T = 0.1;
/** Radius of the corner in plan, on the soffit's centre line (as a rounded 10 cm wall corner, 0.28 m). */
const CORNER_R = 0.28;
const CORNER_LINE = 0.04;
/** Default height of the corner portal's half wall & dining ledge (75 cm dining table height). */
const CORNER_HALF_WALL = 0.75;
const RUN_A_SPEC: PortalSpec = { legs: 'right', leg: 0.3, head: 0.42, rR: 0.55, halfWall: CORNER_HALF_WALL, clear: 1.2, minOpen: 0.3 };
const RUN_B_SPEC: PortalSpec = { legs: 'right', leg: 0.22, head: 0.42, rR: 0.5, clear: 1.2, liningIn: CORNER_LINE, minOpen: 0.3 };
/** Run A as an open portal: no half wall, its leg down to the floor, lined all the way down. */
const RUN_A_OPEN: PortalSpec = { legs: 'right', leg: 0.3, head: 0.42, rR: 0.55, clear: 1.2, liningIn: CORNER_LINE, minOpen: 0.3 };

/** The two runs' specs with the corner portal's shape settings (absent = the item as designed). */
function cornerSpecs(p?: ParamValues): { a: PortalSpec; b: PortalSpec; open: PortalSpec } {
  if (!p) return { a: RUN_A_SPEC, b: RUN_B_SPEC, open: RUN_A_OPEN };
  const num = (k: string, v: number) => (typeof p[k] === 'number' ? (p[k] as number) : v);
  const head = num('head', RUN_A_SPEC.head);
  const halfWall = clamp(num('halfWall', CORNER_HALF_WALL), 0.45, 1.35);
  const runA = { leg: num('legA', RUN_A_SPEC.leg), rR: num('rA', RUN_A_SPEC.rR!), head };
  const halfWallExtend = num('halfWallExtend', 0);
  return {
    a: { ...RUN_A_SPEC, ...runA, halfWall, ...(halfWallExtend ? { halfWallExtend } : {}) },
    b: { ...RUN_B_SPEC, leg: num('legB', RUN_B_SPEC.leg), rR: num('rB', RUN_B_SPEC.rR!), head },
    open: { ...RUN_A_OPEN, ...runA },
  };
}

/** Mirror parts left-to-right (x → -x). */
function mirrorX(parts: Part[]): Part[] {
  return parts.map((p) => {
    const q: Part = { ...p, position: [-p.position[0], p.position[1], p.position[2]] };
    if (p.rotation) q.rotation = [p.rotation[0], -p.rotation[1], -p.rotation[2]];
    if (q.shape === 'prism') q.outline = q.outline.map(([x, z]) => [-x, z] as V2).reverse();
    return q;
  });
}
const shift = (parts: Part[], dx: number, dz: number): Part[] => parts.map((p) => ({ ...p, position: [p.position[0] + dx, p.position[1], p.position[2] + dz] }));

/** A quarter ring in plan (centre cx, cz; radii r0 < r1) from angle a0 to a1. */
function quarterRing(cx: number, cz: number, r0: number, r1: number, a0: number, a1: number): V2[] {
  return dedupe([...arc(cx, cz, r1, r1, a0, a1, 14), ...arc(cx, cz, r0, r0, a1, a0, 14)]);
}

/**
 * Item space: run B along the left edge (x = -w/2 face) from the corner at the back to its leg at the
 * front; run A along the back edge from the corner to its leg at the right, its half wall carrying the
 * dining ledge on the inside of the L (the front-right). A model puts the ledge outside instead.
 */
function cornerLayout({ w, d }: Size3) {
  const t = CORNER_T;
  const xB = -w / 2 + t / 2;
  const zA = -d / 2 + t / 2;
  const cx = xB + CORNER_R;
  const cz = zA + CORNER_R;
  return { t, xB, zA, cx, cz, lenA: w / 2 - cx, lenB: d / 2 - cz };
}

const CORNER_LEDGE_OPTS: LedgeOpts = { raisedRim: true, rimClearRight: CORNER_LINE + 0.001 };

/** Run A's ledge (side +1 inside, -1 outside) or its plain cap (side 0), in item space: for the models. */
function cornerRunTop(size: Size3, side: 1 | -1 | 0, params?: ParamValues): Part[] {
  const L = cornerLayout(size);
  const sizeA: Size3 = { w: L.lenA, d: L.t, h: size.h };
  const specA = cornerSpecs(params).a;
  const parts =
    side === 0
      ? buildPortal(sizeA, specA).filter((p) => p.slot === 'shelf')
      : diningLedge(sizeA, specA, side, CORNER_LEDGE_OPTS);
  return shift(parts, (L.cx + size.w / 2) / 2, L.zA);
}

function buildCornerPortal(size: Size3, open = false, params?: ParamValues): Part[] {
  const { h } = size;
  const L = cornerLayout(size);
  const { a: RUN_A_SPEC, b: RUN_B_SPEC, open: RUN_A_OPEN } = cornerSpecs(params);
  const sizeA: Size3 = { w: L.lenA, d: L.t, h };
  const sizeB: Size3 = { w: L.lenB, d: L.t, h };
  // Run A: the half-wall portal without its cap, the dining ledge on the inside, lining round the opening.
  const runA = open
    ? buildPortal(sizeA, RUN_A_OPEN)
    : [
        ...buildPortal(sizeA, RUN_A_SPEC).filter((p) => p.slot !== 'shelf'),
        ...diningLedge(sizeA, RUN_A_SPEC, 1, CORNER_LEDGE_OPTS),
        liningInside({ ...portalGeo(sizeA, RUN_A_SPEC), yb: RUN_A_SPEC.halfWall ?? CORNER_HALF_WALL }, CORNER_LINE, L.t),
      ];
  // Run B: built along x with its leg at +x, then turned so the leg points to the front.
  const runB = quarterTurn(mirrorX(buildPortal(sizeB, RUN_B_SPEC)), L.xB, (L.cz + size.d / 2) / 2);
  // The curved soffit and its lining between the two runs.
  const g = portalGeo(sizeA, RUN_A_SPEC);
  const ring = quarterRing(L.cx, L.cz, CORNER_R - L.t / 2, CORNER_R + L.t / 2, Math.PI, (3 * Math.PI) / 2);
  const liningRing = quarterRing(L.cx, L.cz, CORNER_R - L.t / 2 - 0.004, CORNER_R + L.t / 2 + 0.004, Math.PI, (3 * Math.PI) / 2);
  return [
    ...shift(runA, (L.cx + size.w / 2) / 2, L.zA),
    ...runB,
    { ...prism('frame', ring, g.yi, h - g.yi), plan: false },
    { ...prism('lining', liningRing, g.yi - CORNER_LINE, CORNER_LINE - 0.001), plan: false },
  ];
}

/**
 * Shape-editor settings of the corner portal: the soffit drop of both runs, each run's leg width and
 * corner radius, and the half-wall & dining-ledge height, with handles on the inside faces of the L.
 */
function cornerPortalParams(): AssetParam[] {
  const runA = (size: Size3, p: ParamValues, at: HandleAt): ParamHandle => {
    const L = cornerLayout(size);
    const sizeA: Size3 = { w: L.lenA, d: L.t, h: size.h };
    const hd = at(portalGeo(sizeA, cornerSpecs(p).a));
    return { ...hd, at: [hd.at[0] + (L.cx + size.w / 2) / 2, hd.at[1], hd.at[2] + L.zA] };
  };
  // Run B is built along x with its leg at +x, mirrored and turned a quarter: its x runs along item z.
  const runB = (size: Size3, p: ParamValues, at: HandleAt): ParamHandle => {
    const L = cornerLayout(size);
    const sizeB: Size3 = { w: L.lenB, d: L.t, h: size.h };
    const hd = at(portalGeo(sizeB, cornerSpecs(p).b));
    const cz = (L.cz + size.d / 2) / 2;
    return { ...hd, at: [L.xB + hd.at[2], hd.at[1], cz + hd.at[0]], dir: [hd.dir[2], hd.dir[1], hd.dir[0]] };
  };
  const pier = (hw: number): HandleAt => (g) => ({ at: [g.xr, (hw + g.yi - g.cr[1]) / 2, g.d / 2 + 0.01], dir: [-1, 0, 0] });
  const halfWallHandle = (spec: PortalSpec): HandleAt => (g) => {
    const x0 = g.xr - halfWallReach(g, spec);
    return { at: [(x0 + g.xr) / 2, spec.halfWall ?? CORNER_HALF_WALL, g.d / 2 + 0.01], dir: [0, 1, 0] };
  };
  // On the half wall's free end, halfway up: drag it along the run to make the half wall longer or shorter.
  const halfWallEnd = (spec: PortalSpec): HandleAt => (g) => {
    const reach = halfWallReach(g, spec);
    return { at: [g.xr - reach, (spec.halfWall ?? CORNER_HALF_WALL) / 2, g.d / 2 + 0.01], dir: [-1, 0, 0], label: 'Half wall length', value: reach };
  };
  return [
    lengthParam('legA', 'Side wall A (Width arm)', RUN_A_SPEC.leg, 0.04, 4.0, (s, p) =>
      runA(s, p, pier(cornerSpecs(p).a.halfWall ?? CORNER_HALF_WALL)),
    ),
    lengthParam('legB', 'Side wall B (Depth arm)', RUN_B_SPEC.leg, 0.04, 4.0, (s, p) => runB(s, p, PORTAL_HANDLES.leg)),
    lengthParam('head', 'Soffit drop', RUN_A_SPEC.head, 0.08, 1.2, (s, p) => runA(s, p, PORTAL_HANDLES.head)),
    lengthParam('rA', 'Corner radius (Width arm)', RUN_A_SPEC.rR!, 0, 1.5, (s, p) => runA(s, p, PORTAL_HANDLES.rR)),
    lengthParam('rB', 'Corner radius (Depth arm)', RUN_B_SPEC.rR!, 0, 1.5, (s, p) => runB(s, p, PORTAL_HANDLES.rR)),
    lengthParam('halfWall', 'Half wall & ledge height', CORNER_HALF_WALL, 0.45, 1.35, (s, p) => runA(s, p, halfWallHandle(cornerSpecs(p).a))),
    // The half wall's length along its run (with its ledge), as an extension of the default length.
    lengthParam('halfWallExtend', 'Half wall length (extension)', 0, -1.6, 6, (s, p) => runA(s, p, halfWallEnd(cornerSpecs(p).a))),
  ];
}

/** Plan: the soffit's two edges round the L (it is overhead, so only its outline is drawn). */
function cornerPortalPlan(size: Size3): PlanStroke[] {
  const L = cornerLayout(size);
  const edge = (off: number): V2[] => {
    const r = CORNER_R + off;
    return [[L.xB - off, size.d / 2], ...arc(L.cx, L.cz, r, r, Math.PI, (3 * Math.PI) / 2, 14), [size.w / 2, L.zA - off]];
  };
  return [
    { kind: 'poly', points: edge(L.t / 2) },
    { kind: 'poly', points: edge(-L.t / 2) },
  ];
}

const cornerPortal = defineItem({
  id: 'corner-portal-half-wall',
  name: 'Corner portal with half wall and dining ledge',
  category: 'construction',
  type: 'structure',
  group: 'Portals & arches',
  tags: ['corner portal', 'L-shaped soffit', 'half wall', 'dining ledge', 'breakfast bar', 'kitchen corner', 'khung vòm góc', 'tường lửng', ...TAGS],
  description:
    'Two portals joined round a soft curved corner: a soffit wrapping an open kitchen corner, one leg on a half wall carrying a bar-height dining ledge with a raised curved timber rim along its outer edge and free end to keep dishes from sliding off (on the inside of the L, or outside, or a plain cap), the other a slim leg, the whole opening lined in timber.',
  defaultSize: { w: 4.2, d: 2.9, h: CEILING },
  minSize: { w: 1.4, d: 1.4, h: 2.3 },
  maxSize: { w: 8.0, d: 6.0, h: 3.6 },
  resizable: { w: true, d: true, h: true },
  slots: [FRAME, SHELF, LEDGE_LEG, HALF_WALL_LINING],
  variants: [
    ...PAINT_VARIANTS,
    { id: 'sage-lining', name: 'Sage lining', materials: { lining: 'paint-sage' } },
    { id: 'walnut', name: 'Walnut ledge & lining', materials: { shelf: 'wood-walnut', lining: 'wood-walnut' } },
  ],
  params: cornerPortalParams(),
  build: (s, p) => buildCornerPortal(s, false, p),
  planDetail: cornerPortalPlan,
  models: [
    { id: 'ledge-inside', name: 'Dining ledge inside' },
    { id: 'ledge-outside', name: 'Dining ledge outside', hide: ['shelf', 'leg'], slots: [SHELF, LEDGE_LEG], reach: { back: LEDGE }, props: (s, p) => cornerRunTop(s, -1, p) },
    { id: 'half-wall', name: 'Half wall, no ledge', hide: ['shelf', 'leg'], slots: [SHELF], props: (s, p) => cornerRunTop(s, 0, p) },
    { id: 'open', name: 'Open portal', hide: ['shelf', 'leg'], build: (s, p) => buildCornerPortal(s, true, p) },
  ],
});

// ---------------------------------------------------------------------------
// Wall pier with half wall and oak ledge (10 cm internal wall thickness, no top soffit overhang,
// oak top stopping flush at the full-height pier face without penetrating through it)
// ---------------------------------------------------------------------------

interface HalfWallPierGeo {
  w: number;
  d: number;
  h: number;
  pierW: number;
  halfWall: number;
  H: number;
  x0: number;
  xPier0: number;
  xPier1: number;
  cove: boolean;
}

function halfWallPierGeo({ w, d, h }: Size3, params?: ParamValues): HalfWallPierGeo {
  const num = (k: string, v: number) => (typeof params?.[k] === 'number' && Number.isFinite(params[k]) ? (params[k] as number) : v);
  const pierW = clamp(num('pierWidth', 0.3), 0.08, 2.2);
  const halfWall = clamp(num('halfWall', CORNER_HALF_WALL), 0.45, Math.min(1.35, h - 0.3));
  const H = halfWall - 0.04;
  const xPier1 = w / 2;
  const xPier0 = xPier1 - pierW;
  const rawExtend =
    typeof params?.halfWallExtend === 'number' && Number.isFinite(params.halfWallExtend)
      ? params.halfWallExtend
      : typeof params?.halfWallInset === 'number' && Number.isFinite(params.halfWallInset)
        ? -params.halfWallInset
        : 0;
  const halfWallW = clamp(w + rawExtend, 0.2, 2.5);
  const x0 = xPier1 - halfWallW;
  const cove = params?.cove !== false;
  return { w, d, h, pierW, halfWall, H, x0, xPier0, xPier1, cove };
}

function halfWallPierParams(): AssetParam[] {
  return [
    lengthParam('pierWidth', 'Wall pier width', 0.3, 0.08, 2.2, (size, p) => {
      const g = halfWallPierGeo(size, p);
      return { at: [g.xPier0, (g.halfWall + g.h) / 2, g.d / 2 + 0.01], dir: [-1, 0, 0] };
    }),
    lengthParam('halfWall', 'Half wall height', CORNER_HALF_WALL, 0.45, 1.35, (size, p) => {
      const g = halfWallPierGeo(size, p);
      const xHalfEnd = g.x0 <= g.xPier0 - 0.16 ? g.xPier0 : g.xPier1;
      return { at: [(g.x0 + xHalfEnd) / 2, g.halfWall, g.d / 2 + 0.01], dir: [0, 1, 0] };
    }),
    {
      id: 'halfWallExtend',
      label: 'Half wall extension',
      kind: 'length',
      default: 0,
      min: -1.1,
      max: 1.8,
      step: 0.01,
      handle: (size, p) => {
        const g = halfWallPierGeo(size, p);
        return {
          at: [g.x0, g.halfWall / 2, g.d / 2 + 0.01],
          dir: [-1, 0, 0],
          label: 'Half wall width',
          value: g.xPier1 - g.x0,
        };
      },
    },
    {
      id: 'cove',
      label: 'Ceiling LED cove',
      kind: 'toggle',
      default: true,
    },
  ];
}

function buildHalfWallPier(size: Size3, params?: ParamValues): Part[] {
  const g = halfWallPierGeo(size, params);
  const { d, h, halfWall, H, x0, xPier0, xPier1, cove } = g;
  const stepped = x0 <= xPier0 - 0.16;
  const yPier0 = stepped ? 0 : halfWall;
  const xHalfEnd = stepped ? xPier0 : xPier1;
  const parts: Part[] = [];

  // 1. Vertical wall pier (floor-to-ceiling when stepped; sits on the half wall when upper pier extends past it).
  if (cove) {
    const rv = Math.min(0.018, d * 0.16);
    const gap = 0.05;
    parts.push(
      span('frame', [xPier0, xPier1], [yPier0, h - gap], [d / 2 - rv, d / 2]),
      span('frame', [xPier0, xPier1], [yPier0, h], [-d / 2 + rv, d / 2 - rv]),
      span('frame', [xPier0, xPier1], [yPier0, h - gap], [-d / 2, -d / 2 + rv]),
      span('glow', [xPier0, xPier1], [h - gap + 0.004, h - 0.004], [d / 2 - rv + 0.001, d / 2 - rv + 0.006], o),
      span('glow', [xPier0, xPier1], [h - gap + 0.004, h - 0.004], [-d / 2 + rv - 0.006, -d / 2 + rv - 0.001], o),
    );
  } else {
    parts.push(span('frame', [xPier0, xPier1], [yPier0, h], [-d / 2, d / 2]));
  }

  // 2. Rounded-end half wall extending out to x0, and oak cap stopping flush at xPier0 when stepped.
  const r = Math.min(d / 2 - 0.006, 0.3);
  const wallInset = d > 0.2 ? 0.02 : 0.002;
  parts.push(
    prism('frame', roundEnd(x0 + wallInset, xHalfEnd, -d / 2 + wallInset, d / 2 - wallInset, Math.max(0.005, r - wallInset)), 0, H),
    prism('shelf', roundEnd(x0, xHalfEnd, -d / 2, d / 2, r), H, 0.04),
  );

  return parts;
}

function buildHalfWallPierLedge(size: Size3, params: ParamValues | undefined, side: 1 | -1, raisedRim: boolean): Part[] {
  const g = halfWallPierGeo(size, params);
  const { d, halfWall, H, x0, xPier0, xPier1 } = g;
  const xHalfEnd = x0 <= xPier0 - 0.16 ? xPier0 : xPier1;
  const rf = 0.22;
  const rEnd = raisedRim ? Math.min(0.14, (d + LEDGE) / 2 - 0.02) : Math.min(d / 2 - 0.006, 0.3);
  const z0 = -d / 2;
  const z1 = d / 2 + LEDGE;
  const flipZ = (pts: V2[]): V2[] => {
    const mapped = pts.map(([x, z]) => [x, z * side] as V2);
    return side === 1 ? mapped : mapped.reverse();
  };
  // Tabletop stops at xHalfEnd (flush at xPier0 when stepped) so it does not penetrate through the pier.
  const parts: Part[] = [prism('shelf', flipZ(twoCorners(x0, xHalfEnd, z0, z1, rf, rEnd)), H, 0.04)];

  if (raisedRim) {
    const f = Math.max(0.005, Math.min(rf, (z1 - z0) / 2 - 0.001, xHalfEnd - x0 - 0.001));
    const b = Math.max(0.005, Math.min(rEnd, (z1 - z0) / 2 - 0.001, xHalfEnd - x0 - 0.001));
    const tRim = Math.min(0.024, b * 0.45);
    const rimH = 0.095;
    const capH = 0.004;
    const xEnd = xHalfEnd - 0.002;
    const zNose = Math.max(z0 + b + 0.02, z1 - f);
    if (xEnd - x0 > b + 0.05) {
      parts.push(
        { ...prism('shelf', flipZ(ledgeRimBand(x0, xEnd, z0, zNose, b, tRim, 0)), halfWall - 0.002, rimH - capH + 0.002), plan: false },
        { ...prism('shelf', flipZ(ledgeRimBand(x0, xEnd, z0, zNose, b, tRim, 0.0025)), halfWall + rimH - capH, capH), plan: false },
      );
    }
  }

  const spanW = xHalfEnd - x0;
  const a = x0 + Math.min(0.22, spanW * 0.32);
  const b = Math.max(a, xHalfEnd - Math.min(0.22, spanW * 0.32));
  const n = b - a > 0.14 ? Math.max(2, Math.round((b - a) / 0.7) + 1) : 1;
  const face = (d / 2 - (d > 0.2 ? 0.02 : 0.002)) * side;
  const t = 0.012;
  const len = Math.hypot(BRACKET_ARM, BRACKET_DROP);
  const tilt = Math.atan2(-BRACKET_DROP, BRACKET_ARM * side);
  for (const x of spaced(n, a, b)) {
    const zArm: [number, number] = side === 1 ? [face, face + BRACKET_ARM] : [face - BRACKET_ARM, face];
    const zPlate: [number, number] = side === 1 ? [face, face + t] : [face - t, face];
    parts.push(
      span('leg', [x - 0.015, x + 0.015], [H - t, H - 0.0005], zArm, { plan: false }),
      span('leg', [x - 0.015, x + 0.015], [H - BRACKET_DROP, H - t], zPlate, { plan: false }),
      box('leg', [x, H - BRACKET_DROP / 2, face + (BRACKET_ARM / 2) * side], [0.02, t, len], { rotation: [tilt, 0, 0], plan: false }),
    );
  }
  return parts;
}

const halfWallPier = defineItem({
  id: 'half-wall-pier',
  name: 'Wall pier with half wall and oak ledge',
  category: 'construction',
  type: 'structure',
  group: 'Portals & arches',
  tags: [
    'half wall',
    'wall pier',
    'partition',
    'room divider',
    'dining ledge',
    'breakfast bar',
    'LED cove',
    'tường lửng',
    'vách lửng',
    'bàn ăn gắn tường',
    ...TAGS,
  ],
  description:
    'A 10 cm internal-wall thickness full-height wall pier paired with a rounded-end half wall (no overhead L-soffit), whose oak cap or dining ledge meets the vertical pier cleanly without cutting through it; resize the pier width, half-wall height and half-wall width independently.',
  defaultSize: { w: 1.3, d: CORNER_T, h: CEILING },
  minSize: { w: 0.5, d: 0.08, h: 1.8 },
  maxSize: { w: 4.5, d: 0.4, h: 3.6 },
  resizable: { w: true, d: true, h: true },
  slots: [FRAME, SHELF, GLOW, LEDGE_LEG],
  variants: [
    ...PAINT_VARIANTS,
    { id: 'walnut', name: 'Walnut cap & ledge', materials: { shelf: 'wood-walnut' } },
    { id: 'white-brackets', name: 'Oak & white brackets', materials: { leg: 'metal-white-powder' } },
  ],
  params: halfWallPierParams(),
  build: (s, p) => buildHalfWallPier(s, p),
  models: [
    { id: 'half-wall', name: 'Half wall with oak cap', hide: ['leg'] },
    {
      id: 'ledge',
      name: 'Dining ledge (with rim)',
      hide: ['shelf'],
      slots: [SHELF, LEDGE_LEG],
      reach: { front: LEDGE },
      props: (s, p) => buildHalfWallPierLedge(s, p, 1, true),
    },
    {
      id: 'ledge-flat',
      name: 'Dining ledge (no rim)',
      hide: ['shelf'],
      slots: [SHELF, LEDGE_LEG],
      reach: { front: LEDGE },
      props: (s, p) => buildHalfWallPierLedge(s, p, 1, false),
    },
    {
      id: 'ledge-back',
      name: 'Dining ledge, other side',
      hide: ['shelf'],
      slots: [SHELF, LEDGE_LEG],
      reach: { back: LEDGE },
      props: (s, p) => buildHalfWallPierLedge(s, p, -1, true),
    },
  ],
});

// ---------------------------------------------------------------------------
// Rounded-corner, oval & round glass window in white or wood frame
// ---------------------------------------------------------------------------

interface RoundedGlassWindowGeo {
  w: number;
  d: number;
  h: number;
  winW: number;
  winH: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  frameW: number;
  rTL: number;
  rTR: number;
  rBR: number;
  rBL: number;
  rxTL: number;
  ryTL: number;
  rxTR: number;
  ryTR: number;
  rxBR: number;
  ryBR: number;
  rxBL: number;
  ryBL: number;
  upperArc: (ins: number) => V2[];
  lowerArc: (ins: number) => V2[];
}

function roundedGlassWindowGeo({ w, d, h }: Size3, p?: ParamValues): RoundedGlassWindowGeo {
  const num = (k: string, v: number) => (typeof p?.[k] === 'number' && Number.isFinite(p[k] as number) ? (p[k] as number) : v);
  const winW = typeof p?.windowWidth === 'number' ? clamp(num('windowWidth', w), 0.35, 3.2) : w;
  const winH = typeof p?.windowHeight === 'number' ? clamp(num('windowHeight', h), 0.35, 2.6) : h;
  const x0 = -w / 2;
  const x1 = x0 + winW;
  const y0 = 0;
  const y1 = y0 + winH;
  const maxFrameW = Math.max(0.025, Math.min(0.1, winW * 0.22, winH * 0.22));
  const frameW = clamp(num('frameWidth', 0.045), 0.025, maxFrameW);

  const rTL = clamp(num('topLeftRadius', 0.26), 0, 1.2);
  const rTR = clamp(num('topRightRadius', 0.26), 0, 1.2);
  const rBR = clamp(num('bottomRightRadius', 0.02), 0, 1.2);
  const rBL = clamp(num('bottomLeftRadius', 0.02), 0, 1.2);

  const radiiAt = (ins: number) => {
    const xa = x0 + ins;
    const xb = x1 - ins;
    const ya = y0 + ins;
    const yb = y1 - ins;
    const spanX = Math.max(0.02, xb - xa);
    const spanY = Math.max(0.02, yb - ya);
    const availX = Math.max(0.008, spanX - 0.002);
    const availY = Math.max(0.008, spanY - 0.002);

    let xTL = clamp(rTL - ins, 0.002, availX * 0.5);
    let xTR = clamp(rTR - ins, 0.002, availX * 0.5);
    let xBR = clamp(rBR - ins, 0.002, availX * 0.5);
    let xBL = clamp(rBL - ins, 0.002, availX * 0.5);
    if (xTL + xTR > availX) {
      const k = availX / (xTL + xTR);
      xTL *= k;
      xTR *= k;
    }
    if (xBL + xBR > availX) {
      const k = availX / (xBL + xBR);
      xBL *= k;
      xBR *= k;
    }

    let yTL = clamp(rTL - ins, 0.002, availY * 0.5);
    let yTR = clamp(rTR - ins, 0.002, availY * 0.5);
    let yBR = clamp(rBR - ins, 0.002, availY * 0.5);
    let yBL = clamp(rBL - ins, 0.002, availY * 0.5);
    if (yTL + yBL > availY) {
      const k = availY / (yTL + yBL);
      yTL *= k;
      yBL *= k;
    }
    if (yTR + yBR > availY) {
      const k = availY / (yTR + yBR);
      yTR *= k;
      yBR *= k;
    }

    return { xa, xb, ya, yb, xTL, yTL, xTR, yTR, xBR, yBR, xBL, yBL };
  };

  const outer = radiiAt(0);

  const upperArc = (ins: number): V2[] => {
    const c = radiiAt(ins);
    const yLeftMid = (c.ya + c.yBL + (c.yb - c.yTL)) / 2;
    const yRightMid = (c.ya + c.yBR + (c.yb - c.yTR)) / 2;
    return dedupe([
      [c.xa, yLeftMid],
      ...arc(c.xa + c.xTL, c.yb - c.yTL, c.xTL, c.yTL, Math.PI, Math.PI * 0.5, 14),
      ...arc(c.xb - c.xTR, c.yb - c.yTR, c.xTR, c.yTR, Math.PI * 0.5, 0, 14),
      [c.xb, yRightMid],
    ]);
  };

  const lowerArc = (ins: number): V2[] => {
    const c = radiiAt(ins);
    const yLeftMid = (c.ya + c.yBL + (c.yb - c.yTL)) / 2;
    const yRightMid = (c.ya + c.yBR + (c.yb - c.yTR)) / 2;
    return dedupe([
      [c.xb, yRightMid],
      ...arc(c.xb - c.xBR, c.ya + c.yBR, c.xBR, c.yBR, 0, -Math.PI * 0.5, 14),
      ...arc(c.xa + c.xBL, c.ya + c.yBL, c.xBL, c.yBL, Math.PI * 1.5, Math.PI, 14),
      [c.xa, yLeftMid],
    ]);
  };

  return {
    w,
    d,
    h,
    winW,
    winH,
    x0,
    x1,
    y0,
    y1,
    frameW,
    rTL,
    rTR,
    rBR,
    rBL,
    rxTL: outer.xTL,
    ryTL: outer.yTL,
    rxTR: outer.xTR,
    ryTR: outer.yTR,
    rxBR: outer.xBR,
    ryBR: outer.yBR,
    rxBL: outer.xBL,
    ryBL: outer.yBL,
    upperArc,
    lowerArc,
  };
}

function roundedGlassWindowParams(): AssetParam[] {
  return [
    {
      id: 'windowWidth',
      label: 'Window width',
      kind: 'length',
      default: 1.1,
      min: 0.35,
      max: 3.2,
      step: 0.01,
      handle: (size, p) => {
        const g = roundedGlassWindowGeo(size, p);
        return { at: [g.x1, (g.y0 + g.y1) / 2, size.d / 2 + 0.01], dir: [1, 0, 0] };
      },
    },
    {
      id: 'windowHeight',
      label: 'Window height',
      kind: 'length',
      default: 1.0,
      min: 0.35,
      max: 2.6,
      step: 0.01,
      handle: (size, p) => {
        const g = roundedGlassWindowGeo(size, p);
        return { at: [(g.x0 + g.x1) / 2, g.y1, size.d / 2 + 0.01], dir: [0, 1, 0] };
      },
    },
    {
      id: 'frameWidth',
      label: 'Frame thickness',
      kind: 'length',
      default: 0.045,
      min: 0.025,
      max: 0.1,
      step: 0.005,
      handle: (size, p) => {
        const g = roundedGlassWindowGeo(size, p);
        return { at: [(g.x0 + g.x1) / 2, g.y0 + g.frameW, size.d / 2 + 0.01], dir: [0, 1, 0] };
      },
    },
    {
      id: 'topLeftRadius',
      label: 'Top-left corner radius',
      kind: 'length',
      default: 0.26,
      min: 0,
      max: 1.2,
      step: 0.01,
      handle: (size, p) => {
        const g = roundedGlassWindowGeo(size, p);
        return {
          at: [g.x0 + g.rxTL * 0.55 + 0.02, g.y1 - g.ryTL * 0.55 - 0.02, size.d / 2 + 0.01],
          dir: [Math.SQRT1_2, -Math.SQRT1_2, 0],
        };
      },
    },
    {
      id: 'topRightRadius',
      label: 'Top-right corner radius',
      kind: 'length',
      default: 0.26,
      min: 0,
      max: 1.2,
      step: 0.01,
      handle: (size, p) => {
        const g = roundedGlassWindowGeo(size, p);
        return {
          at: [g.x1 - g.rxTR * 0.55 - 0.02, g.y1 - g.ryTR * 0.55 - 0.02, size.d / 2 + 0.01],
          dir: [-Math.SQRT1_2, -Math.SQRT1_2, 0],
        };
      },
    },
    {
      id: 'bottomRightRadius',
      label: 'Bottom-right corner radius',
      kind: 'length',
      default: 0.02,
      min: 0,
      max: 1.2,
      step: 0.01,
      handle: (size, p) => {
        const g = roundedGlassWindowGeo(size, p);
        return {
          at: [g.x1 - g.rxBR * 0.55 - 0.02, g.y0 + g.ryBR * 0.55 + 0.02, size.d / 2 + 0.01],
          dir: [-Math.SQRT1_2, Math.SQRT1_2, 0],
        };
      },
    },
    {
      id: 'bottomLeftRadius',
      label: 'Bottom-left corner radius',
      kind: 'length',
      default: 0.02,
      min: 0,
      max: 1.2,
      step: 0.01,
      handle: (size, p) => {
        const g = roundedGlassWindowGeo(size, p);
        return {
          at: [g.x0 + g.rxBL * 0.55 + 0.02, g.y0 + g.ryBL * 0.55 + 0.02, size.d / 2 + 0.01],
          dir: [Math.SQRT1_2, Math.SQRT1_2, 0],
        };
      },
    },
  ];
}

function buildRoundedGlassWindow(
  size: Size3,
  p?: ParamValues,
  style: 'none' | 'curtains' | 'cross' | 'vertical' = 'none',
): Part[] {
  const g = roundedGlassWindowGeo(size, p);
  const { d, x0, x1, y0, y1, frameW, upperArc, lowerArc } = g;
  const yMid = (y0 + y1) / 2;
  const xMid = (x0 + x1) / 2;
  const sashW = Math.min(0.018, frameW * 0.35);
  const frameD = Math.max(0.024, d - 0.004);
  const sashD = Math.max(0.016, d * 0.42);
  const glassT = Math.min(0.008, sashD * 0.4);

  const upperOuter = upperArc(0.0015);
  const upperInner = upperArc(frameW);
  const lowerOuter = lowerArc(0.0015);
  const lowerInner = lowerArc(frameW);

  const upperSashIn = upperArc(frameW + sashW);
  const lowerSashIn = lowerArc(frameW + sashW);
  const glassOutline = dedupe([...upperArc(frameW + sashW - 0.004), ...lowerArc(frameW + sashW - 0.004)]);

  const yLeftSplit = upperOuter[0][1];
  const yRightSplit = upperOuter[upperOuter.length - 1][1];
  const upperWallSpandrel = dedupe([
    [x0, yLeftSplit],
    [x0, y1],
    [x1, y1],
    [x1, yRightSplit],
    ...[...upperArc(0.0025)].reverse(),
  ]);
  const lowerWallSpandrel = dedupe([
    [x1, yRightSplit],
    [x1, y0],
    [x0, y0],
    [x0, yLeftSplit],
    ...[...lowerArc(0.0025)].reverse(),
  ]);

  const parts: Part[] = [
    // Plan-visible jamb cores at the horizontal equator (stay inside the frame at all corner radii, including oval/circle).
    span('frame', [x0 + 0.003, x0 + frameW - 0.003], [yMid - 0.004, yMid + 0.004], [-frameD / 2, frameD / 2]),
    span('frame', [x1 - frameW + 0.003, x1 - 0.003], [yMid - 0.004, yMid + 0.004], [-frameD / 2, frameD / 2]),
    // Corner wall spandrels filling the space between the rectangular wall hole and the curved window frame.
    panelXY('wall', upperWallSpandrel, -d / 2, d),
    panelXY('wall', lowerWallSpandrel, -d / 2, d),
    // Timber/painted outer window casing (split into upper and lower half-rings).
    panelXY('frame', dedupe([...upperOuter, ...[...upperInner].reverse()]), -frameD / 2, frameD),
    panelXY('frame', dedupe([...lowerOuter, ...[...lowerInner].reverse()]), -frameD / 2, frameD),
    // Recessed inner sash bead holding the glass.
    panelXY('frame', dedupe([...upperInner, ...[...upperSashIn].reverse()]), -sashD / 2, sashD),
    panelXY('frame', dedupe([...lowerInner, ...[...lowerSashIn].reverse()]), -sashD / 2, sashD),
    // Centered transparent glass pane.
    panelXY('glass', glassOutline, -glassT / 2, glassT),
  ];

  const barT = 0.022;
  const barD = Math.min(frameD - 0.006, sashD + 0.008);
  const innerClip = dedupe([...upperSashIn, ...lowerSashIn]);
  if (style === 'vertical' || style === 'cross') {
    const vBar = clipToConvex(
      [
        [xMid - barT / 2, y0],
        [xMid + barT / 2, y0],
        [xMid + barT / 2, y1],
        [xMid - barT / 2, y1],
      ],
      innerClip,
    );
    if (vBar.length >= 3) parts.push(panelXY('frame', vBar, -barD / 2, barD));
  }
  if (style === 'cross') {
    const hBar = clipToConvex(
      [
        [x0, yMid - barT / 2],
        [x1, yMid - barT / 2],
        [x1, yMid + barT / 2],
        [x0, yMid + barT / 2],
      ],
      innerClip,
    );
    if (hBar.length >= 3) parts.push(panelXY('frame', hBar, -barD / 2, barD));
  }
  if (style === 'curtains') {
    const innerW = Math.max(0.16, x1 - x0 - 2 * (frameW + sashW));
    const stackW = clamp(innerW * 0.27, 0.08, 0.36);
    const folds = 5;
    const foldW = stackW / folds;
    const zCurtain0 = Math.min(d / 2 - 0.014, glassT / 2 + 0.003);
    const zCurtain1 = Math.min(d / 2 - 0.006, zCurtain0 + 0.007);
    const yTie = y0 + (y1 - y0) * 0.36;

    for (const side of [-1, 1] as const) {
      const xStart = side === -1 ? x0 + frameW + sashW : x1 - frameW - sashW - stackW;
      for (let i = 0; i < folds; i++) {
        const fx0 = xStart + i * foldW + 0.001;
        const fx1 = xStart + (i + 1) * foldW - 0.001;
        const strip = clipToConvex(
          [
            [fx0, y0],
            [fx1, y0],
            [fx1, y1],
            [fx0, y1],
          ],
          innerClip,
        );
        if (strip.length >= 3) {
          const zf = i % 2 === 0 ? zCurtain0 : (zCurtain0 + zCurtain1) / 2;
          parts.push(panelXY('curtain', strip, zf, 0.0055));
        }
      }
      const tieBand = clipToConvex(
        [
          [xStart, yTie - 0.014],
          [xStart + stackW, yTie - 0.014],
          [xStart + stackW, yTie + 0.014],
          [xStart, yTie + 0.014],
        ],
        innerClip,
      );
      if (tieBand.length >= 3) parts.push(panelXY('curtain', tieBand, zCurtain1, 0.005));
    }
  }

  return parts;
}

function roundedGlassWindowPlan(size: Size3, p?: ParamValues): PlanStroke[] {
  const g = roundedGlassWindowGeo(size, p);
  const { d, x0, x1, frameW } = g;
  const xg0 = Math.min((x0 + x1) / 2 - 0.01, x0 + frameW);
  const xg1 = Math.max((x0 + x1) / 2 + 0.01, x1 - frameW);
  return [
    line([x0, -d / 2], [x1, -d / 2]),
    line([x0, d / 2], [x1, d / 2]),
    line([x0, -d / 2], [x0, d / 2]),
    line([x1, -d / 2], [x1, d / 2]),
    line([xg0, -0.006], [xg1, -0.006]),
    line([xg0, 0.006], [xg1, 0.006]),
  ];
}

const WINDOW_FRAME_SLOT = matSlot('frame', 'Window frame', 'wood-walnut');
const WINDOW_GLASS_SLOT = matSlot('glass', 'Window glass', 'glass-clear');
const WINDOW_WALL_SLOT = matSlot('wall', 'Corner wall spandrel', 'plaster-white');
const WINDOW_CURTAIN_SLOT = matSlot('curtain', 'Open curtains', 'fabric-white-cotton');

const roundedGlassWindow = defineItem({
  id: 'rounded-glass-window',
  name: 'Rounded-corner & oval glass window',
  category: 'construction',
  type: 'structure',
  group: 'Partitions',
  mount: 'wall',
  wallSnap: true,
  defaultElevation: 0.9,
  resizable: { w: true, d: true, h: true },
  tags: [
    'window',
    'glass window',
    'interior window',
    'partition window',
    'rounded window',
    'oval window',
    'round window',
    'circular window',
    'arched window',
    'white frame',
    'wood frame',
    'oak window',
    'curtain window',
    'cửa sổ',
    'cửa sổ kính',
    'cửa sổ bo góc',
    'cửa sổ tròn',
    'cửa sổ oval',
    'cửa sổ có rèm',
    'ô kính',
  ],
  description:
    'A recessed see-through glass window in a walnut, oak or satin-white frame that cuts into the wall it is placed on, with independent horizontal width, vertical height and four corner radii (rectangle, arched top, capsule, oval or circle) and an optional model with parted curtains open on both sides.',
  defaultSize: { w: 1.1, d: 0.1, h: 1.0 },
  minSize: { w: 0.35, d: 0.05, h: 0.35 },
  maxSize: { w: 3.2, d: 0.35, h: 2.6 },
  slots: [WINDOW_FRAME_SLOT, WINDOW_GLASS_SLOT, WINDOW_WALL_SLOT],
  variants: [
    { id: 'satin-white', name: 'Satin white frame', materials: { frame: 'paint-satin-white' } },
    { id: 'light-oak', name: 'Light oak frame', materials: { frame: 'wood-oak-light' } },
    { id: 'warm-oak', name: 'Warm oak frame', materials: { frame: 'laminate-oak' } },
    { id: 'teak', name: 'Teak wood frame', materials: { frame: 'wood-teak' } },
    { id: 'warm-cream', name: 'Warm cream frame', materials: { frame: 'laminate-cream' } },
    { id: 'sage-green', name: 'Sage green frame', materials: { frame: 'laminate-sage' } },
    { id: 'matte-black', name: 'Matte black frame', materials: { frame: 'metal-black-matte' } },
    { id: 'white-frosted', name: 'White frame & frosted glass', materials: { frame: 'paint-satin-white', glass: 'glass-frosted' } },
    { id: 'oak-frosted', name: 'Light oak & frosted glass', materials: { frame: 'wood-oak-light', glass: 'glass-frosted' } },
  ],
  models: [
    { id: 'clean', name: 'Clear glass window' },
    {
      id: 'with-curtains',
      name: 'With open curtains (both sides)',
      slots: [WINDOW_CURTAIN_SLOT],
      build: (s, p) => buildRoundedGlassWindow(s, p, 'curtains'),
      planDetail: (s, p) => roundedGlassWindowPlan(s, p),
    },
    {
      id: 'cross-mullions',
      name: 'With cross mullions',
      build: (s, p) => buildRoundedGlassWindow(s, p, 'cross'),
      planDetail: (s, p) => roundedGlassWindowPlan(s, p),
    },
    {
      id: 'vertical-mullion',
      name: 'With vertical mullion',
      build: (s, p) => buildRoundedGlassWindow(s, p, 'vertical'),
      planDetail: (s, p) => roundedGlassWindowPlan(s, p),
    },
  ],
  params: roundedGlassWindowParams(),
  build: (s, p) => buildRoundedGlassWindow(s, p, 'none'),
  planDetail: (s, p) => roundedGlassWindowPlan(s, p),
});

// ---------------------------------------------------------------------------
// Dressing alcove with a vanity half wall (from reference renders): a drywall pod built against a room wall
// (its back, -z), all thin shells. A thin left wall closes its left end; the front face (+z, toward the bed)
// is a slim 20 cm jamb running to the floor and a big opening under a 40 cm band. The ceiling is hollow: a
// ceiling board at the band's underside with a thin band (fascia) round the front and the right side, open
// above (it meets the room ceiling), with downlights. There is no column at the open front-right corner:
// the band turns it with a rounded corner, and below it the vanity runs along the front from the jamb,
// curves round the same corner and back along the side. The vanity is a thin outer wall with a top slab
// overhanging it inside (knee space under the top); its free end has a rounded top corner. Behind its end
// is a small walk-in gap, then a thin full-height side wall back to the room wall, its top front corner
// rounded. Oak edging round the opening (down the jamb onto the vanity, round the corner, down the side
// wall's front edge) and along the vanity's outer top edge and down its end. Mirror it for the other hand.
// ---------------------------------------------------------------------------

const ALCOVE_EDGE = 0.018;
const ALCOVE_BAND = 0.025;
const ALCOVE_PROUD = 0.003;
const ALCOVE_BOARD = 0.03;
/** The vanity's table top: 2 cm thick, hollow under it. */
const ALCOVE_TOP = 0.02;

/** A flat panel in the Z/Y (side) plane from [z, y] points, extruded from x0 to x0 + t. */
function panelZY(slot: string, pts: V2[], x0: number, t: number): Part {
  const zs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return {
    shape: 'prism',
    outline: pts.map(([z, y]) => [-(y - cy), z - cz] as V2),
    height: t,
    position: [x0, cy, cz],
    rotation: [0, 0, -Math.PI / 2],
    slot,
    plan: false,
  };
}

interface AlcoveSet {
  jamb: number;
  wall: number;
  head: number;
  rL: number;
  rR: number;
  cornerR: number;
  walkIn: number;
  vanityH: number;
  vanityD: number;
  vanityRun: number;
  vanityEndR: number;
  /** Height of the vanity's table top (its outer wall stands above it as a lip). */
  topH: number;
  /** How far the ceiling board sits above the opening's top (a standalone surface: nothing else follows it). */
  ceilRaise: number;
  downlights: boolean;
  edging: boolean;
}

function alcoveSet(p?: ParamValues): AlcoveSet {
  const num = (k: string, v: number) => (typeof p?.[k] === 'number' && Number.isFinite(p[k]) ? (p[k] as number) : v);
  return {
    jamb: num('jamb', 0.2),
    wall: num('wall', 0.08),
    head: num('head', 0.4),
    rL: num('rL', 0.25),
    rR: num('rR', 0.35),
    cornerR: num('cornerR', 0.35),
    walkIn: num('walkIn', 0.6),
    vanityH: num('vanityH', 0.9),
    vanityD: num('vanityD', 0.45),
    vanityRun: num('vanityRun', 0.7),
    vanityEndR: num('vanityEndR', 0.15),
    topH: num('topH', 0.86),
    ceilRaise: num('ceilRaise', 0),
    downlights: p?.downlights !== false,
    edging: p?.edging !== false,
  };
}

/** Everything the parts and the handles need, clamped to the item's size. */
function alcoveGeo({ w, d, h }: Size3, a: AlcoveSet) {
  const zf = d / 2;
  const zb = -d / 2;
  const xr = w / 2;
  const tw = clamp(a.wall, ALCOVE_TOP + 0.02, 0.3);
  const jamb = clamp(a.jamb, tw, w * 0.4);
  const xl = -w / 2 + jamb;
  const yi = h - clamp(a.head, 0.08, h - 1.9);
  const H = clamp(a.vanityH, 0.4, yi - 0.3);
  const vd = clamp(a.vanityD, tw + 0.1, Math.min(0.9, d - 0.3, w - jamb - 0.3));
  const run = clamp(a.vanityRun, vd + 0.05, d - 0.05);
  const zEnd = zf - run;
  // The walk-in gap behind the vanity's end; the side wall fills the rest back to the room wall (if any is left).
  const walk = clamp(a.walkIn, 0.3, Math.max(0.3, d - run));
  const zs = zEnd - walk;
  const hasSide = zs - zb > 0.02;
  // The open front corner (band and vanity alike): at least the wall's thickness.
  const R = clamp(a.cornerR, tw + 0.02, Math.min(run - 0.01, w - jamb - 0.3, d / 2));
  const re = clamp(a.vanityEndR, 0, Math.max(0, Math.min(H - 0.1, run - Math.max(R, vd) - 0.01)));
  const rl = clamp(a.rL, 0, Math.max(0, Math.min(yi - H - 0.05, xr - R - xl - 0.05)));
  const rr = hasSide ? clamp(a.rR, 0, Math.max(0, Math.min(walk - 0.05, yi - 0.3))) : 0;
  const yTop = clamp(a.topH, 0.3, H);
  // The ceiling board's height: from the opening's top up to just under the item's top.
  const yc = clamp(yi + a.ceilRaise, yi, h - ALCOVE_BOARD);
  // The straight vanity (model "ends at the front"): its end's top corner radius, in the front face.
  const reS = clamp(a.vanityEndR, 0, Math.max(0, Math.min(H - 0.1, (xr - xl) / 2)));
  return { w, d, h, zf, zb, xr, tw, jamb, xl, yi, H, vd, run, zEnd, walk, zs, hasSide, R, re, rl, rr, yTop, yc, reS };
}

/** Plan outline of a rectangle x0..x1 × z0..z1 with its front-right corner (x1, z1) rounded. */
function frontRightRounded(x0: number, x1: number, z0: number, z1: number, r: number): V2[] {
  return dedupe([[x0, z0], [x1, z0], ...arc(x1 - r, z1 - r, r, r, 0, Math.PI / 2, 12), [x0, z1]]);
}

/** Plan outline of just the rounded part of a thin wall turning the front-right corner (radius R > tw). */
function cornerArc(xr: number, zf: number, R: number, tw: number): V2[] {
  return dedupe([...arc(xr - R, zf - R, R, R, 0, Math.PI / 2, 12), ...arc(xr - R, zf - R, R - tw, R - tw, Math.PI / 2, 0, 12)]);
}

/** Side-elevation outline [z, y] of a strip running back from z0 to zEnd at height top, its end corner rounded (re). */
function roundedEndProfile(z0: number, zEnd: number, top: number, re: number): V2[] {
  const end: V2[] = re > 0.005 ? arc(zEnd + re, top - re, re, re, Math.PI / 2, Math.PI, 10) : [[zEnd, top]];
  return dedupe([[z0, 0], [z0, top], ...end, [zEnd, 0]]);
}

/** The part of roundedEndProfile(z0, zEnd, top, re) below the height yb. */
function roundedEndBelow(z0: number, zEnd: number, top: number, re: number, yb: number): V2[] {
  const cz = zEnd + re;
  const cy = top - re;
  if (re <= 0.005 || yb <= cy) return dedupe([[z0, 0], [z0, yb], [zEnd, yb], [zEnd, 0]]);
  const sin = (yb - cy) / re;
  if (sin >= 1) return roundedEndProfile(z0, zEnd, top, re);
  return dedupe([[z0, 0], [z0, yb], ...arc(cz, cy, re, re, Math.PI - Math.asin(sin), Math.PI, 10), [zEnd, 0]]);
}

type AlcoveMode = 'wrap' | 'straight' | 'none';

/**
 * The dressing alcove. `wrap`: the vanity runs along the front, curves round the open corner and back along the side.
 * `straight`: it runs along the front only and ends at the item's right side (its end's top corner rounded in the
 * front face). `none`: the same straight front as a plain half wall, without the table top.
 */
function buildAlcove(size: Size3, p?: ParamValues, mode: AlcoveMode = 'wrap'): Part[] {
  const straight = mode === 'straight';
  const bare = mode === 'none';
  const a = alcoveSet(p);
  const x = alcoveGeo(size, a);
  const { w, h, zf, zb, xr, tw, xl, yi, H, vd, zEnd, zs, hasSide, R, re, rl, rr, yTop, yc, reS } = x;
  const xw = -w / 2 + tw;
  const parts: Part[] = [];
  const xc = xr - R;
  // The vanity's lip (its outer wall above the table top) is as thin as the table top itself.
  const lip = ALCOVE_TOP;
  const yb = yTop - ALCOVE_TOP;
  // The front face, flat part: the jamb from the floor, the band above the opening (its rounded corner at the
  // jamb) and the vanity's front below it, up to where the corner turns. Its outer skin is one piece so it reads
  // seamless and gives the vanity its thin lip; behind it a backing makes up the wall's thickness, up to the
  // underside of the table top on the vanity.
  // Where the straight front ends: the vanity at the item's right side, the plain half wall where the open
  // corner's curve starts; its top corner's radius there.
  const xE = bare ? xc : xr;
  const rE = Math.min(reS, Math.max(0, (xE - xl) / 2 - 0.01));
  // The straight front's end in the front face, from the floor up to the height top (its rounded corner).
  const endUp = (top: number): V2[] => {
    const cx = xE - rE;
    const cy = H - rE;
    if (rE <= 0.005 || top <= cy) return [[xE, 0], [xE, top]];
    return [[xE, 0], ...arc(cx, cy, rE, rE, 0, Math.asin(Math.min(1, (top - cy) / rE)), 10)];
  };
  const face = (top: number): V2[] => {
    const pts: V2[] = straight || bare ? [[-w / 2, 0], ...endUp(top), [xl, top]] : [[-w / 2, 0], [xc, 0], [xc, top], [xl, top]];
    pts.push(...(rl > 0.001 ? arc(xl + rl, yi - rl, rl, rl, Math.PI, Math.PI / 2, 12) : [[xl, yi] as V2]));
    pts.push([xc, yi], [xc, h], [-w / 2, h]);
    return dedupe(pts);
  };
  // No table top: the front is a plain half wall of the full thickness (no lip).
  if (bare) parts.push(panelXY('frame', face(H), zf - tw, tw));
  else parts.push(panelXY('frame', face(H), zf - lip, lip), panelXY('frame', face(yb), zf - tw, tw - lip));
  // Hollow ceiling: a standalone board (at the band's underside unless raised); the band turns the open corner
  // and runs along the right side; open above.
  parts.push({ ...prism('frame', frontRightRounded(-w / 2, xr, zb, zf, R), yc, ALCOVE_BOARD), plan: false });
  parts.push({ ...prism('frame', cornerArc(xr, zf, R, tw), yi, h - yi), plan: false });
  parts.push({ ...span('frame', [xr - tw, xr], [yi, h], [zb, zf - R]), plan: false });
  // Thin left wall closing the pod's left end, behind the front face.
  parts.push(span('frame', [-w / 2, xw], [0, h], [zb, zf - tw]));
  // Thin side wall from behind the walk-in gap back to the room wall.
  if (hasSide) parts.push(span('frame', [xr - tw, xr], [0, yi], [zb, zs]));
  // The side opening's rounded top corner at the side wall's front edge.
  if (rr > 0.001) {
    parts.push({ ...panelZY('frame', dedupe([...arc(zs + rr, yi - rr, rr, rr, Math.PI, Math.PI / 2, 12), [zs, yi]]), xr - tw, tw), plan: false });
  }
  // Downlights in the ceiling board, along the middle of the space behind the vanity.
  if (a.downlights) {
    const n = clamp(Math.round((xr - vd - xl) / 0.9), 1, 5);
    const zc = (zb + zf - vd) / 2;
    for (const lx of cells(n, xl, xr - vd)) {
      parts.push(ring('trim', [lx, yc - 0.003, zc], 0.042, 0.006, o), cyl('glow', [lx, yc - 0.002, zc], 0.036, 0.008, o));
    }
  }
  if (bare) {
    // Half wall only: no table top.
  } else if (straight) {
    // Vanity along the front only: its outer wall is the front face (above), ending at the right side with its
    // top corner rounded; a 2 cm table top inside the lip from the left wall, hollow under it for the feet,
    // stopping where the rounded end dips below it, its free end's back corner curved (the same radius).
    const dip = reS - (H - yTop);
    const xTop = dip > 0 ? xr - reS + Math.sqrt(reS * reS - dip * dip) : xr;
    const rT = clamp(reS, 0, Math.min(vd - lip - 0.005, xTop - xw - 0.05));
    const corner: V2[] = rT > 0.005 ? arc(xTop - rT, zf - vd + rT, rT, rT, -Math.PI / 2, 0, 10) : [[xTop, zf - vd]];
    parts.push(prism('frame', dedupe([[xw, zf - vd], ...corner, [xTop, zf - lip], [xw, zf - lip]]), yb, ALCOVE_TOP));
  } else {
    // Vanity: its outer wall is the front face (above), then turns the open corner and runs back along the side,
    // its free end's top corner rounded: a thin skin up to the lip, with the backing behind it below the table top …
    parts.push(prism('frame', cornerArc(xr, zf, R, lip), 0, H));
    parts.push(prism('frame', dedupe([...arc(xc, zf - R, R - lip, R - lip, 0, Math.PI / 2, 12), ...arc(xc, zf - R, R - tw, R - tw, Math.PI / 2, 0, 12)]), 0, yb));
    parts.push({ ...panelZY('frame', roundedEndProfile(zf - R, zEnd, H, re), xr - lip, lip), plan: true });
    parts.push(panelZY('frame', roundedEndBelow(zf - R, zEnd, H, re, yb), xr - tw, tw - lip));
    // … and a 2 cm table top inside the lip, from the left wall: hollow under it for the feet. Along the side it
    // stops where the rounded end dips below it.
    const dip = re - (H - yTop);
    const zTop = dip > 0 ? zEnd + re - Math.sqrt(re * re - dip * dip) : zEnd;
    const top: V2[] = [[xw, zf - vd]];
    const ri = R - vd;
    if (ri > 0.005) top.push(...arc(xc, zf - R, ri, ri, Math.PI / 2, 0, 10));
    else top.push([xr - vd, zf - vd]);
    top.push([xr - vd, zTop], [xr - lip, zTop], ...arc(xc, zf - R, R - lip, R - lip, 0, Math.PI / 2, 12), [xw, zf - lip]);
    parts.push(prism('frame', dedupe(top), yb, ALCOVE_TOP));
  }
  if (a.edging) {
    const E = ALCOVE_EDGE;
    const e = 0.0015;
    // Front face: up the jamb from the vanity top, round the corner, along under the band to the open corner.
    const inner: V2[] = [[xl, H], ...arc(xl + rl, yi - rl, rl, rl, Math.PI, Math.PI / 2, 12), [xc, yi]];
    const outer: V2[] = [[xc, yi + E], ...arc(xl + rl, yi - rl, rl + E, rl + E, Math.PI / 2, Math.PI, 12), [xl - E, H]];
    parts.push(panelXY('lining', dedupe([...inner, ...outer]), zf, ALCOVE_PROUD));
    // Round the open corner, on the band's curved face.
    const ro = R + ALCOVE_PROUD;
    parts.push({ ...prism('lining', dedupe([...arc(xc, zf - R, ro, ro, 0, Math.PI / 2, 12), ...arc(xc, zf - R, R, R, Math.PI / 2, 0, 12)]), yi + 0.001, E - 0.001), plan: false });
    // Side face: along under the band, then (if there is a side wall) round its corner and down its front edge.
    const zc = zf - R;
    const side: V2[] = hasSide
      ? [[zc, yi], ...arc(zs + rr, yi - rr, rr, rr, Math.PI / 2, Math.PI, 12), [zs, 0], [zs - E, 0], ...arc(zs + rr, yi - rr, rr + E, rr + E, Math.PI, Math.PI / 2, 12), [zc, yi + E]]
      : [[zc, yi], [zb, yi], [zb, yi + E], [zc, yi + E]];
    parts.push(panelZY('lining', dedupe(side), xr, ALCOVE_PROUD));
    const Ht = H - 0.002;
    const b = ALCOVE_BAND;
    if (straight || bare) {
      // Vanity: along its outer top edge from the jamb, round its end's corner and down the end.
      const outerEnd: V2[] = rE > 0.005 ? arc(xE - rE, Ht - rE, rE, rE, Math.PI / 2, 0, 10) : [[xE, Ht]];
      const innerEnd: V2[] = rE > b + 0.005 ? arc(xE - rE, Ht - rE, rE - b, rE - b, 0, Math.PI / 2, 10) : [[xE - b, Ht - b]];
      parts.push(panelXY('lining', dedupe([[xl + 0.001, Ht], ...outerEnd, [xE, 0], [xE - b, 0], ...innerEnd, [xl + 0.001, Ht - b]]), zf, e));
      return parts;
    }
    // Vanity: along its outer top edge from the jamb, round the corner, along the side and down its end.
    parts.push({
      ...prism('lining', dedupe([[xl + 0.001, zf], [xc, zf], ...arc(xc, zf - R, R, R, Math.PI / 2, 0, 12), ...arc(xc, zf - R, R + e, R + e, 0, Math.PI / 2, 12), [xl + 0.001, zf + e]]), Ht - b, b),
      plan: false,
    });
    const endOuter: V2[] = re > 0.005 ? arc(zEnd + re, Ht - re, re, re, Math.PI / 2, Math.PI, 10) : [[zEnd, Ht]];
    const endInner: V2[] = re > b + 0.005 ? arc(zEnd + re, Ht - re, re - b, re - b, Math.PI, Math.PI / 2, 10) : [[zEnd + b, Ht - b]];
    parts.push(panelZY('lining', dedupe([[zc, Ht], ...endOuter, [zEnd, 0], [zEnd + b, 0], ...endInner, [zc, Ht - b]]), xr, e));
  }
  return parts;
}

function alcoveParams(): { item: AssetParam[]; wrap: AssetParam[]; straight: AssetParam[]; open: AssetParam[] } {
  type G = ReturnType<typeof alcoveGeo>;
  const at = (fn: (x: G) => ParamHandle): AssetParam['handle'] => (size, p) => fn(alcoveGeo(size, alcoveSet(p)));
  const front = (x: G) => x.zf + 0.01;
  const right = (x: G) => x.xr + 0.01;
  const item: AssetParam[] = [
    lengthParam('jamb', 'Jamb width', 0.2, 0.04, 1.0, at((x) => ({ at: [x.xl, (x.H + x.yi) / 2, front(x)], dir: [1, 0, 0] }))),
    lengthParam('wall', 'Wall thickness', 0.08, 0.04, 0.3, at((x) => ({ at: [-x.w / 2 + x.tw, x.yi / 2, (x.zb + x.zf - x.vd) / 2], dir: [1, 0, 0] }))),
    lengthParam('head', 'Soffit drop', 0.4, 0.08, 1.2, at((x) => ({ at: [(x.xl + x.xr - x.R) / 2, x.yi, front(x)], dir: [0, -1, 0] }))),
    // The ceiling board on its own: its handle sits on the board and shows its height; nothing else moves with it.
    lengthParam('ceilRaise', 'Ceiling above the opening top', 0, 0, 1.2, at((x) => ({ at: [0, x.yc + ALCOVE_BOARD, (x.zb + x.zf) / 2], dir: [0, 1, 0], label: 'Ceiling height', value: x.yc }))),
    lengthParam('rL', 'Opening corner radius (jamb)', 0.25, 0, 1.5, at((x) => ({ at: [x.xl + x.rl, x.yi, front(x)], dir: [1, 0, 0] }))),
    lengthParam('cornerR', 'Open corner radius', 0.35, 0, 1.0, at((x) => ({ at: [x.xr - x.R, x.yi + 0.2, front(x)], dir: [-1, 0, 0] }))),
    lengthParam('walkIn', 'Walk-in gap', 0.6, 0.3, 2, at((x) => ({ at: [right(x), x.yi / 2, x.zs], dir: [0, 0, -1] }))),
    lengthParam('rR', 'Side opening corner radius', 0.35, 0, 1.5, at((x) => ({ at: [right(x), x.yi, x.zs + x.rr], dir: [0, 0, 1] }))),
    { id: 'downlights', label: 'Downlights in the ceiling', kind: 'toggle', default: true },
    { id: 'edging', label: 'Oak edging', kind: 'toggle', default: true },
  ];
  // The vanity (models that have one), then its end: round the corner and back along the side, or along the front only.
  const vanity: AssetParam[] = [
    lengthParam('vanityH', 'Vanity wall height (lip)', 0.9, 0.4, 1.3, at((x) => ({ at: [(x.xl + x.xr - x.R) / 2, x.H, front(x)], dir: [0, 1, 0] }))),
    lengthParam('vanityD', 'Vanity top depth', 0.45, 0.15, 0.9, at((x) => ({ at: [(x.xl + x.xr - x.R) / 2, x.H - 0.1, x.zf - x.vd - 0.01], dir: [0, 0, -1] }))),
    lengthParam('topH', 'Table top height', 0.86, 0.3, 1.3, at((x) => ({ at: [(x.xl + x.xr - x.R) / 2, x.yTop, x.zf - x.vd / 2], dir: [0, 1, 0] }))),
  ];
  const wrap: AssetParam[] = [
    ...vanity,
    lengthParam('vanityRun', 'Vanity run along the side', 0.7, 0.2, 3, at((x) => ({ at: [right(x), x.H / 2, x.zEnd], dir: [0, 0, -1] }))),
    lengthParam('vanityEndR', 'Vanity end corner radius', 0.15, 0, 0.6, at((x) => ({ at: [right(x), x.H - x.re, x.zEnd], dir: [0, -1, 0] }))),
  ];
  const straight: AssetParam[] = [
    ...vanity,
    lengthParam('vanityEndR', 'Vanity end corner radius', 0.15, 0, 0.6, at((x) => ({ at: [x.xr, x.H - x.reS, front(x)], dir: [0, -1, 0] }))),
  ];
  // The half wall without a table: its height and its end's corner.
  // The half wall ends where the open corner's curve starts; its end radius handle sits there.
  const open: AssetParam[] = [
    { ...vanity[0], label: 'Half wall height' },
    lengthParam('vanityEndR', 'Half wall end corner radius', 0.15, 0, 0.6, at((x) => ({ at: [x.xr - x.R, x.H - x.reS, front(x)], dir: [0, -1, 0] }))),
  ];
  return { item, wrap, straight, open };
}

const ALCOVE_PARAMS = alcoveParams();

/** Plan strokes: the front face (one 3D piece) and the ceiling band over the walk-in gap (overhead). */
function alcovePlan(s: Size3, p: ParamValues | undefined, mode: AlcoveMode): PlanStroke[] {
  const x = alcoveGeo(s, alcoveSet(p));
  const straight = mode === 'straight';
  const bare = mode === 'none';
  const xe = straight ? x.xr : x.xr - x.R;
  const face = [line([-x.w / 2, x.zf], [xe, x.zf]), line([-x.w / 2, x.zf - x.tw], [xe, x.zf - x.tw]), line([-x.w / 2, x.zf], [-x.w / 2, x.zf - x.tw])];
  return x.hasSide ? [...face, line([x.xr, x.zs], [x.xr, bare ? x.zf - x.tw : straight ? x.zf - x.vd : x.zEnd])] : face;
}

const alcovePartition = defineItem({
  id: 'alcove-partition-vanity',
  name: 'Dressing alcove with vanity half wall',
  category: 'construction',
  type: 'structure',
  group: 'Portals & arches',
  tags: ['dressing alcove', 'walk-in', 'pod', 'vanity', 'dressing table', 'half wall', 'walk-through', 'bedroom divider', 'phòng thay đồ', 'vách ngăn', 'bàn trang điểm', 'tường lửng', ...TAGS],
  description:
    'A thin-walled drywall dressing pod built against a wall: a left wall, a slim 20 cm jamb and a big opening under a 40 cm band, and a hollow dropped ceiling with downlights. No column at the open front corner: the band turns it with a rounded corner, and below it a 90 cm vanity runs along the front, curves round the corner and back along the side (other models: ending at the front, with or without its table top), its 2 cm table top set just below a 2 cm lip with knee space under it, and its end rounded; behind it a small walk-in gap before a full-height side wall. Oak edging round the opening and the vanity. Width, depth and every part are shape settings; mirror it for the other hand.',
  defaultSize: { w: 2.4, d: 1.6, h: CEILING },
  minSize: { w: 1.4, d: 0.8, h: 2.2 },
  maxSize: { w: 5.0, d: 3.0, h: 3.6 },
  wallSnap: true,
  slots: [FRAME, HALF_WALL_LINING, GLOW, RIMS],
  variants: PAINT_VARIANTS,
  params: ALCOVE_PARAMS.item,
  build: (s, p) => buildAlcove(s, p),
  planDetail: (s, p) => alcovePlan(s, p, 'wrap'),
  models: [
    { id: 'wraparound', name: 'Vanity round the corner', params: ALCOVE_PARAMS.wrap },
    {
      id: 'straight',
      name: 'Vanity ends at the front',
      params: ALCOVE_PARAMS.straight,
      build: (s, p) => buildAlcove(s, p, 'straight'),
      planDetail: (s, p) => alcovePlan(s, p, 'straight'),
    },
    { id: 'open', name: 'Half wall, no table', params: ALCOVE_PARAMS.open, build: (s, p) => buildAlcove(s, p, 'none'), planDetail: (s, p) => alcovePlan(s, p, 'none') },
  ],
});

export default definePack({
  name: 'Portal frames',
  version: '1.18.0',
  author: 'Neest team',
  description:
    'Rounded drywall portals that frame a zone: round-cornered, soft-square, round-top and basket-arch portals, L-shaped and asymmetric frames, a stepped double frame, oak-lined portals, LED-cove and kitchen downlight portals, legs with lit shelf niches, a desk nook, a half-wall portal, rounded ceiling headers, arched partition walls with editable side walls and top drop, and an arched corner bedroom enclosure. All resize freely; the curves are rebuilt for every size.',
  license: 'CC0 (made for Neest)',
  items: [rounded, softSquare, roundTop, basket, lPortal, asymmetric, stepped, oakLined, oakLinedL, cove, kitchen, niches, deskNook, halfWall, halfWallPier, roundedGlassWindow, header, headerCove, archedWall, archedWallPortal, cornerRoom, cornerPortal, alcovePartition],
});
