/**
 * Soft-curve furniture & lighting — sculptural, rounded pieces in walnut, oak, bouclé and velvet:
 * a racetrack dining table on a stacked-sphere pedestal, an oval-back dining chair, a floating leaf
 * pendant, a dome wall sconce, a low arched-leg tea table, a palm-leaf ceiling fan, a fluted oval
 * coffee table, a floating rounded vanity shelf, a shouldered mirror, a stacked donut pouf and a
 * walnut bed with a rolled, channel-quilted velvet headboard.
 *
 * Everything is built from the item's real size: curves are computed in metres, and repeated
 * elements (flutes, channels, leaf strips, frame segments) are counted from the size.
 * Coordinates: x across (w), y up (h), z depth (d), front +z; wall items have their back at -z.
 */
import {
  box,
  cellSpans,
  clamp,
  containParts,
  cushion,
  cyl,
  dedupe,
  defineItem,
  definePack,
  ellipsePoints,
  frame4,
  knob,
  lathe,
  lerp,
  line,
  matSlot,
  plantBox,
  prism,
  range,
  rod,
  rodPath,
  rodX,
  roundRectPoints,
  spaced,
  span,
  sphere,
  torus,
  turnedLeg,
  type AssetParam,
  type PackMaterial,
  type PackPattern,
  type ParamValues,
  type Part,
  type PlanStroke,
  type Size3,
  type V2,
  type V3,
} from '@/packs/kit';

const o = { plan: false } as const;
const CEILING = 2.7;
const WARM = '#ffd9a8';
/** Final guard: nudges anything that pokes out back into the item box. */
const keep = (parts: Part[], size: Size3) => containParts(parts, plantBox(size));

// ───────────── Shared helpers ─────────────

/** Pill (racetrack) outline in plan, w along x and d along z. */
const stadium = (w: number, d: number, seg = 10): V2[] => roundRectPoints(0, 0, w, d, Math.min(w, d) / 2, seg);

/**
 * A slab with eased edges: a thin inset underside, the main body and a thin inset top skin, so the
 * edge reads as softly rounded. `outline(inset)` returns the plan outline shrunk by `inset`.
 */
function easedSlab(slot: string, outline: (inset: number) => V2[], y0: number, t: number, ease = 0.006): Part[] {
  return [
    prism(slot, outline(ease), y0, ease, o),
    prism(slot, outline(0), y0 + ease - 0.0005, t - 2 * ease + 0.001),
    prism(slot, outline(ease * 0.9), y0 + t - ease, ease, o),
  ];
}

/** Flat panel in the front (X/Y) plane from [x, y] points, extruded from z0 to z0 + t. */
function panelXY(slot: string, pts: V2[], z0: number, t: number, plan = false): Part {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const part: Part = { shape: 'prism', outline: pts.map(([x, y]) => [x - cx, -(y - cy)] as V2), height: t, position: [cx, cy, z0], rotation: [Math.PI / 2, 0, 0], slot };
  if (!plan) part.plan = false;
  return part;
}

/** Flat panel in the side (Z/Y) plane from [z, y] points, `t` thick, centred on x = xc. */
function panelZY(slot: string, pts: V2[], xc: number, t: number, plan = false): Part {
  const zs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  // Rz(90°) then Rx(90°): outline x → world z, outline z → world -y, extrusion → world -x.
  const part: Part = { shape: 'prism', outline: pts.map(([z, y]) => [z - cz, -(y - cy)] as V2), height: t, position: [xc + t / 2, cy, cz], rotation: [Math.PI / 2, 0, Math.PI / 2], slot };
  if (!plan) part.plan = false;
  return part;
}

/** Points on an elliptical arc in a 2D plane, endpoints included. */
const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number): V2[] =>
  range(n + 1).map((i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as V2;
  });

/** `n` points spread evenly by arc length around a closed outline. */
function alongOutline(pts: V2[], n: number): V2[] {
  const seg = pts.map((p, i) => Math.hypot(pts[(i + 1) % pts.length][0] - p[0], pts[(i + 1) % pts.length][1] - p[1]));
  const per = seg.reduce((s, v) => s + v, 0);
  const out: V2[] = [];
  let i = 0;
  let acc = 0;
  for (const k of range(n)) {
    const target = (k * per) / n;
    while (acc + seg[i] < target && i < pts.length - 1) acc += seg[i++];
    const f = seg[i] > 0 ? (target - acc) / seg[i] : 0;
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}

const perimeter = (pts: V2[]) => pts.reduce((s, p, i) => s + Math.hypot(pts[(i + 1) % pts.length][0] - p[0], pts[(i + 1) % pts.length][1] - p[1]), 0);

// ───────────── 1. Racetrack table on a stacked-sphere pedestal ─────────────

/** One sculptural pedestal at x: half-dome foot, ball, thin disc, second ball and a collar up to H. */
function spherePedestal(x: number, H: number, Rb: number): Part[] {
  const sink = 0.008;
  const fh = H * 0.19;
  const b1 = H * 0.36;
  const dk = Math.max(0.016, H * 0.028);
  const b2 = H * 0.3;
  const parts: Part[] = [];
  // Half-dome foot (quarter-ellipse profile).
  parts.push(lathe('base', [x, 0, 0], [[0, 0], ...arc(0, 0, Rb, fh, 0, Math.PI / 2, 10).map(([r, y]) => [Math.max(0, r), y] as V2)], { segments: 40 }));
  let y = fh - sink;
  const ball = (hh: number, rMax: number) => {
    const r = Math.min(hh / 2, rMax);
    parts.push(sphere('base', [x, y + hh / 2, 0], r, { scale: [1, hh / 2 / r, 1], plan: false }));
    y += hh - sink;
  };
  ball(b1, Rb * 0.62);
  parts.push(cyl('base', [x, y + dk / 2, 0], Rb * 0.74, dk, { segments: 40, plan: false }));
  y += dk - sink / 2;
  ball(b2, Rb * 0.55);
  // Collar under the top, with a slightly flared rim.
  const yc = Math.min(y, H - 0.03);
  parts.push(cyl('base', [x, (yc + H - 0.012) / 2, 0], Rb * 0.4, H - 0.012 - yc, { segments: 32, plan: false }));
  parts.push(cyl('base', [x, H - 0.006, 0], Rb * 0.46, 0.012, { rTop: Rb * 0.5, segments: 32, plan: false }));
  return parts;
}

const spherePedestalTable = defineItem({
  id: 'sphere-pedestal-table',
  name: 'Racetrack dining table on a stacked-sphere pedestal',
  category: 'dining',
  type: 'surfaces',
  group: 'Dining tables',
  tags: ['dining table', 'racetrack', 'oval', 'pill', 'walnut', 'pedestal', 'sculptural', 'spheres', 'bàn ăn'],
  description:
    'A walnut racetrack dining table with softly eased edges on a sculptural cream pedestal stacked from a half-dome foot, a ball, a thin disc, a second ball and a collar. Long tables stand on two pedestals.',
  defaultSize: { w: 1.4, d: 0.8, h: 0.75 },
  minSize: { w: 1.0, d: 0.7, h: 0.72 },
  maxSize: { w: 2.4, d: 1.1, h: 0.78 },
  slots: [matSlot('top', 'Top', 'wood-walnut'), matSlot('base', 'Pedestal', 'venetian-white')],
  variants: [
    { id: 'oak-travertine', name: 'White oak & travertine', materials: { top: 'wood-white-oak', base: 'stone-travertine' } },
    { id: 'smoked-sand', name: 'Smoked oak & sand plaster', materials: { top: 'wood-smoked-oak', base: 'tadelakt-sand' } },
    { id: 'marble-top', name: 'Beige marble top', materials: { top: 'stone-marble-beige', base: 'limewash-warm' } },
  ],
  build: (size) => {
    const { w, d, h } = size;
    const t = 0.04;
    const H = h - t;
    const parts: Part[] = easedSlab('top', (i) => stadium(w - 2 * i, d - 2 * i, 12), H, t, 0.007);
    const Rb = clamp(d * 0.3, 0.19, 0.3);
    // One pedestal, or two under the round ends of a long table.
    const xs = w - d >= 0.85 ? [-(w - d) * 0.42, (w - d) * 0.42] : [0];
    for (const x of xs) parts.push(...spherePedestal(x, H, Rb));
    return keep(parts, size);
  },
});

// ───────────── 2. Oval-back dining chair ─────────────

const ovalBackChair = defineItem({
  id: 'oval-back-dining-chair',
  name: 'Oval-back upholstered dining chair',
  category: 'dining',
  type: 'seating',
  group: 'Dining chairs',
  tags: ['dining chair', 'oval back', 'upholstered', 'walnut', 'boucle', 'mid-century', 'ghế ăn'],
  description: 'A walnut dining chair with square-section legs and an H-stretcher, a padded seat cushion and a large oval upholstered back held between two back posts.',
  defaultSize: { w: 0.5, d: 0.55, h: 0.85 },
  minSize: { w: 0.44, d: 0.48, h: 0.78 },
  maxSize: { w: 0.58, d: 0.62, h: 0.95 },
  slots: [matSlot('frame', 'Frame', 'wood-walnut'), matSlot('upholstery', 'Upholstery', 'fabric-boucle')],
  variants: [
    { id: 'mustard', name: 'Mustard velvet', materials: { upholstery: 'fabric-velvet-mustard' } },
    { id: 'sage-oak', name: 'Sage velvet on oak', materials: { upholstery: 'fabric-velvet-sage', frame: 'wood-white-oak' } },
    { id: 'cognac', name: 'Cognac leather on smoked oak', materials: { upholstery: 'leather-cognac', frame: 'wood-smoked-oak' } },
  ],
  build: (size) => {
    const { w, d, h } = size;
    const t = 0.034;
    const seatTop = clamp(h * 0.54, 0.42, 0.48);
    const sy = seatTop - 0.055;
    const xo = w / 2;
    const zf = d / 2;
    const zb = -d / 2;
    const bev = { bevel: 0.004 };
    const parts: Part[] = [];
    // Oval back: centre and size from what is left above the seat.
    const ow = w - 2 * t - 0.024;
    const y1 = h - 0.01;
    const oh = Math.min(0.4, ow * 0.85, y1 - seatTop - 0.035);
    const yc = y1 - oh / 2;
    const postTop = Math.min(yc + oh * 0.2, h - t * 0.6);
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -xo : xo - t;
      // Front leg, back leg rising into the back post (with a round cap).
      parts.push(span('frame', [x0, x0 + t], [0, sy], [zf - t, zf], bev));
      parts.push(span('frame', [x0, x0 + t], [0, postTop], [zb, zb + t], bev));
      parts.push(sphere('frame', [x0 + t / 2, postTop, zb + t / 2], t * 0.49, o));
      // Side apron and side stretcher.
      parts.push(span('frame', [x0 + 0.004, x0 + t - 0.004], [sy - 0.075, sy], [zb + t, zf - t], o));
      parts.push(span('frame', [x0 + 0.007, x0 + t - 0.007], [0.13, 0.155], [zb + t, zf - t], o));
      // Dowel joining the post to the oval at its widest.
      parts.push(rodX('frame', s * (xo - t), s * (ow / 2 - 0.012), yc, zb + 0.0175, 0.008, { segments: 10, plan: false }));
    }
    // Front and back aprons, centre stretcher of the H.
    parts.push(span('frame', [-xo + t, xo - t], [sy - 0.075, sy], [zf - t + 0.004, zf - 0.004], o));
    parts.push(span('frame', [-xo + t, xo - t], [sy - 0.075, sy], [zb + 0.004, zb + t - 0.004], o));
    parts.push(span('frame', [-xo + t, xo - t], [0.133, 0.152], [-0.011, 0.011], o));
    // Seat cushion.
    parts.push(span('upholstery', [-xo + 0.006, xo - 0.006], [sy, seatTop], [zb + t + 0.004, zf - 0.002], { bevel: 0.022 }));
    // Oval back: an upholstered oval slab, a smaller padded layer on its face (planar fabric, no
    // sphere pole) and a fine piping round the edge.
    const zs = zb + 0.005;
    parts.push(panelXY('upholstery', ellipsePoints(0, yc, ow / 2, oh / 2, 48), zs, 0.04));
    parts.push(panelXY('upholstery', ellipsePoints(0, yc, ow / 2 - 0.012, oh / 2 - 0.012, 48), zs + 0.039, 0.012));
    parts.push(panelXY('upholstery', ellipsePoints(0, yc, ow / 2 - 0.03, oh / 2 - 0.03, 48), zs + 0.05, 0.007));
    parts.push(torus('upholstery', [0, yc, zs + 0.04], oh / 2, 0.005, { scale: [ow / oh, 1, 1], plan: false }));
    return keep(parts, size);
  },
});

// ───────────── 3. Floating leaf pendant ─────────────

/** Leaf pendant geometry shared by the build and the light position. */
function leafGeom({ w, d }: Size3) {
  const L = w - 0.02;
  const D = d - 0.02;
  return { L, D, half: L / 2, zMid: -D * 0.06, curl: clamp(L * 0.07, 0.03, 0.12), yBase: 0.05 };
}

/** Leaf half-width at u ∈ [0, 1] along the leaf; `p` shifts the widest point. */
const leafShape = (u: number, p: number) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(clamp(u, 0, 1), p))), 0.7);

const LEAF_DEFAULT: Size3 = { w: 1.0, d: 0.5, h: 1.0 };

const leafPendant = defineItem({
  id: 'leaf-pendant',
  name: 'Floating leaf pendant',
  category: 'lighting',
  type: 'lighting',
  group: 'Ceiling lights',
  tags: ['pendant', 'leaf', 'paper shade', 'linen', 'sculptural', 'dining light', 'đèn thả', 'đèn lá'],
  description:
    'A wide, shallow linen shade shaped like a curling leaf, folded softly along its midrib and floating on two fine wires from a slim brass canopy, with a warm LED glow tucked underneath.',
  defaultSize: LEAF_DEFAULT,
  minSize: { w: 0.6, d: 0.3, h: 0.5 },
  maxSize: { w: 1.6, d: 0.9, h: 1.8 },
  mount: 'ceiling',
  defaultElevation: CEILING - LEAF_DEFAULT.h,
  slots: [matSlot('shade', 'Shade', 'fabric-linen'), matSlot('metal', 'Canopy & wires', 'metal-brass'), matSlot('light', 'LED glow', 'light-warm')],
  light: { color: WARM, intensity: 1.1, distance: 4.5, y: 0.004, z: leafGeom(LEAF_DEFAULT).zMid },
  variants: [
    { id: 'white-paper', name: 'White cotton shade', materials: { shade: 'fabric-white-cotton' } },
    { id: 'black-fittings', name: 'Black fittings', materials: { metal: 'metal-black-matte' } },
    { id: 'woven', name: 'Woven bamboo shade', materials: { shade: 'bamboo-woven' } },
  ],
  build: (size) => {
    const { h } = size;
    const { L, D, half, zMid, curl, yBase } = leafGeom(size);
    const t = 0.004;
    const fold = 0.13;
    // Midrib curve: tips curl up, one end a little higher than the other.
    const ys = (x: number) => yBase + curl * ((x / half) ** 2 + 0.35 * (x / half) + 0.031);
    const slope = (x: number) => (curl * (2 * (x / half) + 0.35)) / half;
    const front = (u: number) => D * 0.56 * leafShape(u, 0.85);
    const back = (u: number) => D * 0.44 * leafShape(u, 1.18);
    const parts: Part[] = [];
    // The leaf: strips across its length, each half tilted up from the midrib (a soft fold).
    const n = clamp(Math.round(L / 0.07), 8, 20);
    for (const i of range(n)) {
      const xa = -half + (i * L) / n;
      const xb = xa + L / n;
      const xc = (xa + xb) / 2;
      const ua = i / n;
      const ub = (i + 1) / n;
      const th = Math.atan(slope(xc));
      const halves: [V2[], number][] = [
        [dedupe([[xa - xc, 0], [xb - xc, 0], [xb - xc, front(ub)], [xa - xc, front(ua)]]), -fold],
        [dedupe([[xa - xc, 0], [xa - xc, -back(ua)], [xb - xc, -back(ub)], [xb - xc, 0]]), fold],
      ];
      for (const [outline, a] of halves) if (outline.length >= 3) parts.push({ shape: 'prism', outline, height: t, position: [xc, ys(xc), zMid], rotation: [a, 0, th], slot: 'shade' });
    }
    // LED housing and glowing lens under the middle of the leaf.
    const yTop = ys(0) + 0.002;
    parts.push(cyl('metal', [0, (0.012 + yTop) / 2, zMid], 0.032, yTop - 0.012, { segments: 24, plan: false }));
    parts.push(cyl('light', [0, 0.008, zMid], 0.026, 0.008, { segments: 24, plan: false }));
    // Slim linear canopy, two fine suspension wires with grippers and a thin power cord.
    const xw = L * 0.3;
    parts.push(span('metal', [-xw - 0.04, xw + 0.04], [h - 0.02, h], [zMid - 0.028, zMid + 0.028], { bevel: 0.008, plan: false }));
    for (const x of [-xw, xw]) {
      const ya = ys(x) + t;
      parts.push(rod('metal', [x, ya, zMid], [x, h - 0.02, zMid], 0.0012, { segments: 6, plan: false }));
      parts.push(cyl('metal', [x, ya + 0.016, zMid], 0.0035, 0.022, { segments: 8, plan: false }));
    }
    parts.push(rod('metal', [0, ys(0) + t, zMid], [0, h - 0.02, zMid], 0.0018, { segments: 6, plan: false }));
    return keep(parts, size);
  },
});

// ───────────── 4. Dome wall sconce ─────────────

function domeGeom({ w, d, h }: Size3) {
  const R = Math.min(w, h) / 2;
  const pt = clamp(d * 0.12, 0.012, 0.02);
  const Rd = R * 0.78;
  const dz = Math.min(Rd, d - pt - 0.012);
  const collar = Math.max(0.006, d - pt - dz);
  return { R, pt, Rd, dz, collar, z0: -d / 2 + pt + collar };
}

const DOME_DEFAULT: Size3 = { w: 0.22, d: 0.14, h: 0.22 };

const domeSconce = defineItem({
  id: 'dome-wall-sconce',
  name: 'Dome wall sconce',
  category: 'lighting',
  type: 'lighting',
  group: 'Wall lights',
  tags: ['wall light', 'sconce', 'dome', 'opal glass', 'black', 'bedside', 'đèn tường', 'đèn gắn tường'],
  description: 'A round black backplate with a short collar and a fine ring holding a half-dome opal glass shade that glows softly towards the room.',
  defaultSize: DOME_DEFAULT,
  minSize: { w: 0.14, d: 0.09, h: 0.14 },
  maxSize: { w: 0.4, d: 0.25, h: 0.4 },
  mount: 'wall',
  defaultElevation: 1.8,
  wallSnap: true,
  slots: [matSlot('body', 'Backplate & ring', 'metal-black-matte'), matSlot('light', 'Opal shade', 'light-warm')],
  light: (() => {
    const g = domeGeom(DOME_DEFAULT);
    return { color: WARM, intensity: 0.6, distance: 3, y: DOME_DEFAULT.h / 2, z: g.z0 + g.dz * 0.4 };
  })(),
  variants: [
    { id: 'brass', name: 'Brass', materials: { body: 'metal-brass' } },
    { id: 'white', name: 'White', materials: { body: 'metal-white-powder' } },
  ],
  build: (size) => {
    const { d, h } = size;
    const { R, pt, Rd, dz, collar, z0 } = domeGeom(size);
    const yc = h / 2;
    const zb = -d / 2;
    // Backplate (a disc facing the room) and the collar that holds the shade.
    const parts: Part[] = [
      cyl('body', [0, yc, zb + pt / 2], R, pt, { rotation: [Math.PI / 2, 0, 0], segments: 40 }),
      cyl('body', [0, yc, zb + pt + collar / 2], Rd + 0.004, collar + 0.001, { rotation: [Math.PI / 2, 0, 0], segments: 40, plan: false }),
      torus('body', [0, yc, z0], Rd + 0.002, Math.min(0.005, Rd * 0.06), o),
    ];
    // Half-dome shade: a lathe turned to face +z (profile from the rim to the crown).
    const dome = lathe('light', [0, 0, 0], arc(0, 0, Rd, dz, 0, Math.PI / 2, 12).map(([r, y]) => [Math.max(0, r), y] as V2), { segments: 40, plan: false });
    dome.position = [0, yc, z0 + dz / 2];
    dome.rotation = [Math.PI / 2, 0, 0];
    parts.push(dome);
    return keep(parts, size);
  },
});

// ───────────── 5. Low round tea table with arched legs ─────────────

/** Panel outline [along, y] L long and H tall with an arched opening cut up from the floor. */
function archPanel(L: number, H: number): V2[] {
  const legW = clamp(L * 0.15, 0.06, 0.12);
  const a = L / 2 - legW;
  const open = H - clamp(H * 0.2, 0.05, 0.09);
  const ry = Math.min(a, open - 0.02);
  const ys = open - ry;
  return dedupe([[-L / 2, 0], [-a, 0], [-a, ys], ...arc(0, ys, a, ry, Math.PI, 0, 18), [a, ys], [a, 0], [L / 2, 0], [L / 2, H], [-L / 2, H]]);
}

const archedTeaTable = defineItem({
  id: 'arched-leg-tea-table',
  name: 'Low round tea table with arched legs',
  category: 'living',
  type: 'surfaces',
  group: 'Coffee tables',
  tags: ['tea table', 'coffee table', 'round', 'low table', 'oak', 'arched', 'floor seating', 'bàn trà'],
  description: 'A low round oak tea table for floor sitting: a thick top with an eased edge on two crossing oak panels, each cut with a soft arch so the base reads as four arched legs.',
  defaultSize: { w: 0.9, d: 0.9, h: 0.38 },
  minSize: { w: 0.6, d: 0.6, h: 0.3 },
  maxSize: { w: 1.2, d: 1.2, h: 0.5 },
  slots: [matSlot('top', 'Top', 'wood-oak-light'), matSlot('base', 'Base', 'wood-oak-light')],
  variants: [
    { id: 'walnut', name: 'Walnut', materials: { top: 'wood-walnut', base: 'wood-walnut' } },
    { id: 'smoked', name: 'Smoked oak', materials: { top: 'wood-smoked-oak', base: 'wood-smoked-oak' } },
    { id: 'white-oak-dark-base', name: 'White oak on dark base', materials: { top: 'wood-white-oak', base: 'wood-dark-stain' } },
  ],
  build: (size) => {
    const { w, d, h } = size;
    const t = 0.03;
    const H = h - t;
    const pt = clamp(Math.min(w, d) * 0.035, 0.024, 0.04);
    const parts: Part[] = easedSlab('top', (i) => ellipsePoints(0, 0, w / 2 - i, d / 2 - i, 64), H, t, 0.006);
    parts.push(panelXY('base', archPanel(w * 0.76, H), -pt / 2, pt, true));
    parts.push(panelZY('base', archPanel(d * 0.76, H), 0, pt, true));
    return keep(parts, size);
  },
});

// ───────────── 6. Palm-leaf ceiling fan ─────────────

const FAN_DEFAULT: Size3 = { w: 1.3, d: 1.3, h: 0.45 };

const palmLeafFan = defineItem({
  id: 'palm-leaf-fan',
  name: 'Ceiling fan with rattan palm-leaf blades',
  category: 'living',
  type: 'electronics',
  group: 'Climate',
  tags: ['ceiling fan', 'fan', 'palm leaf', 'rattan', 'tropical', 'colonial', 'quạt trần', 'quạt lá'],
  description: 'A tropical ceiling fan with five pointed palm-leaf blades of woven rattan on dark wooden spines and arms, a turned dark wood motor housing with a brass band, a downrod and a canopy.',
  defaultSize: FAN_DEFAULT,
  minSize: { w: 1.0, d: 1.0, h: 0.32 },
  maxSize: { w: 1.6, d: 1.6, h: 0.8 },
  mount: 'ceiling',
  defaultElevation: CEILING - FAN_DEFAULT.h,
  slots: [matSlot('body', 'Housing, spines & arms', 'wood-dark-stain'), matSlot('blades', 'Blades', 'rattan-natural'), matSlot('trim', 'Band & rod', 'metal-brass')],
  variants: [
    { id: 'woven-bamboo', name: 'Woven bamboo blades', materials: { blades: 'bamboo-woven' } },
    { id: 'walnut-black', name: 'Walnut & black', materials: { body: 'wood-walnut', trim: 'metal-black-matte' } },
    { id: 'fine-wicker', name: 'Fine wicker on light oak', materials: { blades: 'wicker-fine', body: 'wood-oak-light' } },
  ],
  build: (size) => {
    const { w, d, h } = size;
    const R = Math.min(w, d) / 2 - 0.005;
    const rh = clamp(R * 0.15, 0.08, 0.11);
    const yb = 0.1;
    const hTop = 0.18;
    const parts: Part[] = [
      // Canopy and downrod.
      lathe('body', [0, h - 0.07, 0], [[0.03, 0], [0.06, 0.03], [0.075, 0.06], [0.075, 0.07]], { segments: 32 }),
      rod('trim', [0, hTop - 0.01, 0], [0, h - 0.065, 0], 0.013, { segments: 12, plan: false }),
      // Turned motor housing with a brass band, and a finial underneath.
      lathe('body', [0, 0.03, 0], [[rh * 0.45, 0], [rh * 0.85, 0.02], [rh, 0.055], [rh, 0.1], [rh * 0.8, 0.13], [rh * 0.35, hTop - 0.03]], { segments: 40 }),
      torus('trim', [0, 0.115, 0], rh * 0.99, 0.006, { rotation: [Math.PI / 2, 0, 0], plan: false }),
      sphere('body', [0, Math.max(0.03, rh * 0.3 + 0.001), 0], rh * 0.42, { scale: [1, 0.7, 1], plan: false }),
    ];
    // Five leaf blades: pointed outline, woven panel on an arm, a wooden spine along the middle.
    const r0 = rh + clamp(R * 0.12, 0.06, 0.1);
    const Lb = R - r0;
    const Wb = Lb * 0.44;
    const pitch = 0.16;
    const outline: V2[] = [];
    const nS = 14;
    for (const k of range(nS + 1)) {
      const s = k / nS;
      outline.push([(Wb / 2) * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.8)), 0.75), s * Lb - Lb / 2]);
    }
    for (const k of range(nS + 1).reverse()) outline.push([-outline[k][0], outline[k][1]]);
    const blade = dedupe(outline);
    for (const k of range(5)) {
      const a = (k * 2 * Math.PI) / 5;
      const dir: V2 = [Math.sin(a), Math.cos(a)];
      const at = (r: number, y: number): V3 => [dir[0] * r, y, dir[1] * r];
      const c = at(r0 + Lb / 2, yb);
      parts.push({ shape: 'prism', outline: blade, height: 0.008, position: c, rotation: [0, a, pitch], slot: 'blades' });
      parts.push(rod('body', at(r0 - 0.01, yb + 0.012), at(R - 0.04, yb + 0.01), 0.006, { segments: 8, plan: false }));
      // Flat arm from the housing under the blade root.
      const ra = rh * 0.85;
      const rb = r0 + Math.min(0.1, Lb * 0.25);
      const m = at((ra + rb) / 2, yb - 0.008);
      parts.push({ shape: 'box', size: [0.032, 0.014, rb - ra], bevel: 0.004, position: m, rotation: [0, a, 0], slot: 'body', plan: false });
    }
    return keep(parts, size);
  },
});

// ───────────── 7. Oval fluted drum coffee table ─────────────

const flutedOvalTable = defineItem({
  id: 'fluted-oval-coffee-table',
  name: 'Oval fluted drum coffee table',
  category: 'living',
  type: 'surfaces',
  group: 'Coffee tables',
  tags: ['coffee table', 'oval', 'fluted', 'reeded', 'drum', 'oak', 'japandi', 'bàn trà'],
  description: 'An oval oak coffee table whose top rests on a drum of close vertical reeds, standing on a recessed plinth so the base seems to float.',
  defaultSize: { w: 1.0, d: 0.6, h: 0.4 },
  minSize: { w: 0.7, d: 0.45, h: 0.3 },
  maxSize: { w: 1.4, d: 0.9, h: 0.48 },
  slots: [matSlot('top', 'Top', 'wood-white-oak'), matSlot('base', 'Fluted base', 'wood-white-oak')],
  variants: [
    { id: 'walnut', name: 'Walnut', materials: { top: 'wood-walnut', base: 'wood-walnut' } },
    { id: 'marble-oak', name: 'Marble top on oak', materials: { top: 'stone-marble-beige' } },
    { id: 'plaster', name: 'Oak on plaster drum', materials: { base: 'venetian-white' } },
  ],
  build: (size) => {
    const { w, d, h } = size;
    const t = 0.032;
    const H = h - t;
    const parts: Part[] = easedSlab('top', (i) => ellipsePoints(0, 0, w / 2 - i, d / 2 - i, 64), H, t, 0.006);
    const rx = w * 0.36;
    const rz = d * 0.36;
    const fr = 0.017;
    const pl = 0.035;
    // Recessed plinth and the core of the drum.
    parts.push(prism('base', ellipsePoints(0, 0, rx - 0.03, rz - 0.03, 48), 0, pl + 0.002));
    parts.push(prism('base', ellipsePoints(0, 0, rx - fr * 0.8, rz - fr * 0.8, 48), pl, H - pl, o));
    // Reeds, counted from the drum's perimeter.
    const ring = ellipsePoints(0, 0, rx - fr, rz - fr, 96);
    const n = clamp(Math.round(perimeter(ring) / (fr * 2.15)), 16, 120);
    for (const [x, z] of alongOutline(ring, n)) parts.push(cyl('base', [x, (pl + H) / 2, z], fr, H - pl, { segments: 10, plan: false }));
    return keep(parts, size);
  },
});

// ───────────── 8. Floating rounded vanity shelf ─────────────

const vanityShelf = defineItem({
  id: 'floating-vanity-shelf',
  name: 'Floating rounded vanity shelf with two drawers',
  category: 'bedroom',
  type: 'surfaces',
  group: 'Vanity & dressing tables',
  tags: ['vanity', 'dressing table', 'floating shelf', 'wall-hung', 'walnut', 'drawers', 'rounded', 'bàn trang điểm'],
  description: 'A wall-hung walnut dressing shelf with fully rounded ends, two drawers with brass knobs and a shadow gap underneath so it seems to float.',
  defaultSize: { w: 0.6, d: 0.3, h: 0.15 },
  minSize: { w: 0.4, d: 0.22, h: 0.1 },
  maxSize: { w: 1.4, d: 0.45, h: 0.25 },
  mount: 'wall',
  defaultElevation: 0.6,
  wallSnap: true,
  slots: [matSlot('body', 'Body', 'wood-walnut'), matSlot('fronts', 'Drawer fronts', 'wood-walnut'), matSlot('knobs', 'Knobs', 'metal-brass')],
  variants: [
    { id: 'white-oak', name: 'White oak', materials: { body: 'wood-white-oak', fronts: 'wood-white-oak' } },
    { id: 'smoked-black', name: 'Smoked oak, black knobs', materials: { body: 'wood-smoked-oak', fronts: 'wood-smoked-oak', knobs: 'metal-black-matte' } },
    { id: 'cream', name: 'Cream plaster front', materials: { fronts: 'venetian-white' } },
  ],
  build: (size) => {
    const { w, d, h } = size;
    const db = d - 0.03;
    const zc = -d / 2 + db / 2;
    const r = Math.min(db / 2, w * 0.3);
    const out = (i: number) => roundRectPoints(0, zc, w - 2 * i, db - 2 * i, Math.max(0.005, r - i), 10);
    const gap = Math.min(0.014, h * 0.1);
    // Shadow gap at the bottom, then the body with eased top edge.
    const parts: Part[] = [prism('body', out(0.012), 0, gap + 0.001, o), prism('body', out(0), gap, h - gap - 0.005), prism('body', out(0.004), h - 0.005, 0.005, o)];
    // Two drawers across the flat front.
    const zf = -d / 2 + db;
    const x0 = -w / 2 + r;
    const x1 = w / 2 - r;
    for (const [a, b] of cellSpans(2, x0, x1)) {
      parts.push(span('fronts', [a + 0.0015, b - 0.0015], [gap + 0.006, h - 0.012], [zf - 0.01, zf + 0.003], { bevel: 0.0015, plan: false }));
      parts.push(...knob('knobs', [(a + b) / 2, (gap + h) / 2, zf + 0.003], clamp(h * 0.07, 0.007, 0.011)));
    }
    return keep(parts, size);
  },
});

// ───────────── 9. Wood-framed mirror with curved shoulders ─────────────

/** Mirror outline [x, y] offset inwards by `i`: straight sides, rounded shoulders and an arched crown. */
function shoulderOutline(W: number, H: number, i: number): V2[] {
  const rs = clamp(W * 0.14, 0.035, 0.14);
  let ry = clamp(W * 0.28, 0.06, 0.3);
  ry = Math.min(ry, H * 0.65 - rs);
  const rx = W / 2 - rs;
  const ys = H - rs - ry;
  const yt = ys + rs;
  return [
    [-W / 2 + i, i],
    [W / 2 - i, i],
    ...arc(rx, ys, rs - i, rs - i, 0, Math.PI / 2, 6),
    [rx - i, yt - i],
    ...arc(0, yt, rx - i, ry - i, 0, Math.PI, 18),
    [-rx + i, yt - i],
    ...arc(-rx, ys, rs - i, rs - i, Math.PI / 2, Math.PI, 6),
  ];
}

const shoulderedMirror = defineItem({
  id: 'shouldered-mirror',
  name: 'Wood-framed mirror with curved shoulders',
  category: 'bedroom',
  type: 'decor',
  group: 'Mirrors',
  tags: ['mirror', 'wall mirror', 'vintage', 'arched', 'shoulders', 'walnut', 'gương', 'gương treo tường'],
  description: 'A tall wall mirror with a vintage outline: rounded shoulders stepping up to a softly arched crown, in a slim walnut frame.',
  defaultSize: { w: 0.5, d: 0.03, h: 0.8 },
  minSize: { w: 0.3, d: 0.02, h: 0.45 },
  maxSize: { w: 1.0, d: 0.06, h: 1.8 },
  mount: 'wall',
  defaultElevation: 1.0,
  wallSnap: true,
  slots: [matSlot('frame', 'Frame', 'wood-walnut'), matSlot('glass', 'Mirror', 'glass-mirror')],
  variants: [
    { id: 'oak', name: 'Light oak', materials: { frame: 'wood-oak-light' } },
    { id: 'brass', name: 'Brass frame', materials: { frame: 'metal-brass' } },
    { id: 'black', name: 'Black frame', materials: { frame: 'metal-black-matte' } },
  ],
  build: (size) => {
    const { w, d, h } = size;
    const fw = clamp(w * 0.05, 0.018, 0.035);
    const outer = shoulderOutline(w, h, 0);
    const inner = shoulderOutline(w, h, fw);
    const parts: Part[] = [
      panelXY('frame', dedupe(outer), -d / 2, d - 0.008, true),
      panelXY('glass', dedupe(inner), d / 2 - 0.008, 0.004),
    ];
    // Raised frame rim: one quad per outline segment between the outer and inner edges.
    for (const k of range(outer.length)) {
      const q = dedupe([outer[k], outer[(k + 1) % outer.length], inner[(k + 1) % inner.length], inner[k]]);
      if (q.length >= 3) parts.push(panelXY('frame', q, d / 2 - 0.012, 0.012));
    }
    return keep(parts, size);
  },
});

// ───────────── 10. Stacked donut pouf ─────────────

const donutPouf = defineItem({
  id: 'stacked-donut-pouf',
  name: 'Stacked donut pouf',
  category: 'living',
  type: 'seating',
  group: 'Ottomans & poufs',
  tags: ['pouf', 'ottoman', 'stacked', 'donut', 'velvet', 'boucle', 'playful', 'đôn', 'ghế đôn'],
  description: 'A playful pouf of three stacked, piped cushions shaped like soft doughnuts: two mustard velvet rings on a cream bouclé base, raised on tiny wooden bun feet.',
  defaultSize: { w: 0.45, d: 0.45, h: 0.5 },
  minSize: { w: 0.35, d: 0.35, h: 0.35 },
  maxSize: { w: 0.7, d: 0.7, h: 0.6 },
  slots: [matSlot('top', 'Top cushions', 'fabric-velvet-mustard'), matSlot('base', 'Base cushion', 'fabric-boucle'), matSlot('feet', 'Feet', 'wood-walnut')],
  variants: [
    { id: 'sage-oat', name: 'Sage & oat', materials: { top: 'fabric-velvet-sage', base: 'fabric-boucle-oat' } },
    { id: 'rust', name: 'Rust velvet', materials: { top: 'fabric-velvet-rust' } },
    { id: 'all-boucle', name: 'All bouclé', materials: { top: 'fabric-boucle-oat', feet: 'wood-oak-light' } },
  ],
  build: (size) => {
    const { w, d, h } = size;
    const m = Math.min(w, d) / 2;
    const sx = w / 2 / m;
    const sz = d / 2 / m;
    const fh = clamp(h * 0.07, 0.025, 0.04);
    const ov = 0.02;
    const total = h - fh + 0.005 + 2 * ov;
    const layers: [string, number, number][] = [
      ['base', 0.36, 1],
      ['top', 0.33, 0.96],
      ['top', 0.31, 0.93],
    ];
    const parts: Part[] = [];
    let y = fh - 0.005;
    for (const [i, [slot, frac, k]] of layers.entries()) {
      const hv = (total * frac) / 2;
      const Ro = m * k - 0.002;
      const rt = Ro * 0.45;
      const R = Ro - rt;
      const yc = y + hv;
      // Doughnut ring, flattened to the layer height; a soft fill in its hole (a dimple on top).
      parts.push(torus(slot, [0, yc, 0], R, rt, { rotation: [Math.PI / 2, 0, 0], scale: [sx, sz, hv / rt], plan: i === 0 }));
      const top = i === layers.length - 1;
      parts.push(sphere(slot, [0, yc - (top ? hv * 0.2 : 0), 0], 1, { scale: [R * sx, hv * (top ? 0.75 : 0.9), R * sz], plan: false }));
      // Piping round the widest point.
      parts.push(torus(slot, [0, yc, 0], Ro - 0.004, 0.0045, { rotation: [Math.PI / 2, 0, 0], scale: [sx, sz, 1], plan: false }));
      if (top) parts.push(sphere(slot, [0, yc + hv * 0.52, 0], Math.min(0.016, R * 0.25), { scale: [1, 0.55, 1], plan: false }));
      y = yc + hv - ov;
    }
    // Tiny bun feet.
    for (const a of [0.25, 0.75, 1.25, 1.75]) parts.push(turnedLeg('feet', Math.cos(a * Math.PI) * m * 0.55 * sx, Math.sin(a * Math.PI) * m * 0.55 * sz, 0, fh, clamp(m * 0.11, 0.018, 0.03), { style: 'bun' }));
    return keep(parts, size);
  },
});

// ───────────── 11. Walnut bed with rolled velvet headboard ─────────────

/** Pillow height that keeps a leaning pillow, sunk 3 cm into the mattress, within `avail` of height. */
const fitPillow = (avail: number, want: number, t: number, lean: number) => clamp((avail - t * Math.sin(lean)) / Math.cos(lean), 0.1, want);
/** Centre height of a leaning pillow sitting 3 cm into a mattress whose top is at `top`. */
const pillowY = (top: number, ph: number, t: number, lean: number) => top - 0.03 + (ph * Math.cos(lean) + t * Math.sin(lean)) / 2;

const rolledBed = defineItem({
  id: 'rolled-headboard-bed',
  name: 'Walnut bed with rolled velvet headboard',
  category: 'bedroom',
  type: 'beds',
  group: 'Beds',
  tags: ['bed', 'queen bed', 'walnut', 'velvet headboard', 'channel tufted', 'bolster', 'mid-century', 'giường'],
  description:
    'A low walnut platform bed with a raised lip around the mattress and a headboard of horizontal channel-quilted mustard velvet under a rolled bolster, dressed with white sheets, pillows and a folded throw.',
  defaultSize: { w: 1.75, d: 2.15, h: 1.05 },
  minSize: { w: 1.15, d: 2.05, h: 0.85 },
  maxSize: { w: 2.15, d: 2.3, h: 1.3 },
  wallSnap: true,
  slots: [matSlot('frame', 'Frame', 'wood-walnut'), matSlot('headboard', 'Headboard', 'fabric-velvet-mustard'), matSlot('bedding', 'Sheets & pillows', 'fabric-white-cotton'), matSlot('throw', 'Throw & cushion', 'fabric-linen')],
  variants: [
    { id: 'sage', name: 'Sage velvet', materials: { headboard: 'fabric-velvet-sage', throw: 'fabric-linen-sage' } },
    { id: 'oak-boucle', name: 'Oak & oat bouclé', materials: { frame: 'wood-white-oak', headboard: 'fabric-boucle-oat', throw: 'fabric-teddy-cream' } },
    { id: 'rust', name: 'Rust velvet', materials: { headboard: 'fabric-velvet-rust', throw: 'fabric-linen-rust' } },
  ],
  build: (size) => {
    const { w, d, h } = size;
    const z0 = -d / 2;
    const lipT = 0.05;
    const side = 0.075;
    const plinth = 0.07;
    const deck = 0.22;
    const lipTop = 0.29;
    const back = 0.03;
    const hbT = 0.12;
    const zH = z0 + hbT;
    const parts: Part[] = [
      // Recessed plinth, platform and the raised lip at the sides and foot.
      span('frame', [-w / 2 + 0.08, w / 2 - 0.08], [0, plinth + 0.002], [z0 + back + 0.06, d / 2 - 0.08], o),
      span('frame', [-w / 2, w / 2], [plinth, deck], [z0 + back, d / 2], { bevel: 0.01 }),
      span('frame', [-w / 2, -w / 2 + lipT], [deck - 0.01, lipTop], [zH, d / 2], { bevel: 0.012, plan: false }),
      span('frame', [w / 2 - lipT, w / 2], [deck - 0.01, lipTop], [zH, d / 2], { bevel: 0.012, plan: false }),
      span('frame', [-w / 2 + lipT - 0.005, w / 2 - lipT + 0.005], [deck - 0.01, lipTop], [d / 2 - lipT, d / 2], { bevel: 0.012, plan: false }),
      // Walnut headboard back.
      span('frame', [-w / 2, w / 2], [plinth, h - 0.03], [z0, z0 + back], { bevel: 0.008 }),
    ];
    // Rolled bolster along the top with piped ends.
    const rB = 0.072;
    const zB = z0 + back + rB * 0.85;
    parts.push(rodX('headboard', -w / 2 + 0.004, w / 2 - 0.004, h - rB, zB, rB, { segments: 28, plan: false }));
    for (const s of [-1, 1]) parts.push(torus('headboard', [s * (w / 2 - 0.006), h - rB, zB], rB - 0.006, 0.005, { rotation: [0, Math.PI / 2, 0], plan: false }));
    // Horizontal channels, counted from the height under the bolster.
    const yt = h - 2 * rB + 0.02;
    const nC = clamp(Math.round((yt - deck) / 0.1), 3, 10);
    for (const [a, b] of cellSpans(nC, deck, yt)) parts.push(span('headboard', [-w / 2 + 0.012, w / 2 - 0.012], [a - 0.004, b + 0.004], [z0 + back - 0.002, zH], { bevel: (b - a) * 0.4, plan: false }));

    // Bedding: mattress, duvet with a turned-down sheet, pillows, a lumbar cushion and a folded throw.
    const a0 = -w / 2 + side;
    const a1 = w / 2 - side;
    const l0 = zH + 0.005;
    const l1 = d / 2 - lipT - 0.02;
    const top = deck + 0.22;
    const mw = a1 - a0;
    const ov = 0.025;
    parts.push(span('bedding', [a0, a1], [deck, top], [l0, l1], { bevel: 0.04 }));
    const fold = l0 + clamp((l1 - l0) * 0.27, 0.4, 0.6);
    const drop = lipTop + 0.012;
    const sd = { bevel: 0.006, plan: false };
    parts.push(
      span('bedding', [a0 - ov * 0.6, a1 + ov * 0.6], [top - 0.012, top + 0.05], [fold, l1 + ov * 0.6], { bevel: 0.024, plan: false }),
      span('bedding', [a0 - ov, a0 - ov + 0.016], [drop, top + 0.035], [fold + 0.03, l1 + ov - 0.01], sd),
      span('bedding', [a1 + ov - 0.016, a1 + ov], [drop, top + 0.035], [fold + 0.03, l1 + ov - 0.01], sd),
      span('bedding', [a0 - ov + 0.01, a1 + ov - 0.01], [drop, top + 0.035], [l1 + ov - 0.016, l1 + ov], sd),
      span('bedding', [a0 - ov * 0.8, a1 + ov * 0.8], [top + 0.035, top + 0.085], [fold, fold + 0.22], { bevel: 0.022, plan: false }),
      span('bedding', [a0 - 0.004, a1 + 0.004], [top + 0.075, top + 0.093], [fold + 0.02, fold + 0.12], { bevel: 0.008, plan: false }),
    );
    // Pillows: rectangular sleeping pillows standing against the headboard, kept under its top,
    // with two square accent cushions leaning in front of them.
    const n = mw >= 1.15 ? 2 : 1;
    const pw = n === 1 ? Math.min(0.66, mw - 0.1) : Math.min(0.7, mw / n - 0.04);
    const avail = h - top + 0.03 - 0.01;
    const xs = range(n).map((i) => a0 + ((i + 0.5) * mw) / n);
    /** A soft rectangular cushion standing on the mattress, its back leaning towards the head by `lean`. */
    const standing = (slot: string, x: number, zBack: number, cw: number, ch: number, ct: number, lean: number, turn = 0): number => {
      const depth = ct * Math.cos(lean) + ch * Math.sin(lean);
      const zc = zBack + depth / 2;
      parts.push(cushion(slot, [x - cw / 2, x + cw / 2], [pillowY(top, ch, ct, lean) - ch / 2, pillowY(top, ch, ct, lean) + ch / 2], [zc - ct / 2, zc + ct / 2], { softness: 0.45, rotation: [-lean, turn, 0], plan: false }));
      return zBack + depth;
    };
    const pLean = 0.3;
    const ph = fitPillow(avail, 0.48, 0.15, pLean);
    let zFront = l0;
    for (const x of xs) zFront = standing('bedding', x, l0 + 0.005, pw, ph, 0.15, pLean);
    const cLean = 0.26;
    const cs = Math.min(0.45, mw * 0.27, fitPillow(avail - 0.04, 0.45, 0.12, cLean));
    for (const sx of [-1, 1]) standing('throw', sx * Math.min(cs * 0.56, mw / 4), zFront - 0.04, cs, cs, 0.12, cLean, sx * 0.12);
    // Throw folded across the foot, hanging down both sides.
    const tl: V2 = [l1 - Math.min(0.52, (l1 - l0) * 0.27), l1 - 0.16];
    const td = Math.max(lipTop + 0.02, top - 0.17);
    parts.push(
      span('throw', [a0 - ov - 0.006, a1 + ov + 0.006], [top + 0.045, top + 0.072], tl, { bevel: 0.01, plan: false }),
      span('throw', [a0 - ov - 0.02, a0 - ov - 0.006], [td, top + 0.072], tl, { bevel: 0.005, plan: false }),
      span('throw', [a1 + ov + 0.006, a1 + ov + 0.02], [td, top + 0.072], tl, { bevel: 0.005, plan: false }),
    );
    return keep(parts, size);
  },
});

// ───────────── 12. Wall-backed peninsula dining table on turned bead leg ─────────────

const wallPeninsulaBeadTable = defineItem({
  id: 'wall-peninsula-bead-table',
  name: 'Wall-backed peninsula dining table on turned bead leg',
  category: 'dining',
  type: 'surfaces',
  group: 'Dining tables',
  wallSnap: true,
  tags: [
    'dining table',
    'peninsula table',
    'breakfast table',
    'wall table',
    'half-oval',
    'sage green',
    'pastel',
    'turned leg',
    'pedestal',
    'kitchen',
    'bàn ăn',
    'bàn ăn sát tường',
    'bàn bán đảo',
    'bàn ăn nhỏ',
  ],
  description:
    'A compact wall-backed peninsula dining table with a flat wall edge, generously rounded front corners, a rounded-bottom wall support panel and a sculptural white turned pedestal leg with a central bead orb.',
  defaultSize: { w: 0.8, d: 1.25, h: 0.76 },
  minSize: { w: 0.65, d: 0.9, h: 0.72 },
  maxSize: { w: 1.15, d: 1.85, h: 0.92 },
  price: { vnd: 4_800_000, estimate: true },
  slots: [matSlot('top', 'Top & wall panel', 'laminate-sage'), matSlot('base', 'Turned pedestal leg', 'paint-satin-white')],
  variants: [
    { id: 'cream-white', name: 'Cream lacquer & white', materials: { top: 'laminate-cream', base: 'paint-satin-white' } },
    { id: 'butter-white', name: 'Butter yellow & white', materials: { top: 'paint-butter', base: 'paint-satin-white' } },
    { id: 'pink-white', name: 'Dusty pink & white', materials: { top: 'laminate-pink', base: 'paint-satin-white' } },
    { id: 'oak-white', name: 'Light oak & warm white', materials: { top: 'wood-oak-light', base: 'paint-warm-white' } },
    { id: 'walnut-cream', name: 'Walnut & cream plaster', materials: { top: 'wood-walnut', base: 'venetian-white' } },
    { id: 'marble-white', name: 'Beige marble & white', materials: { top: 'stone-marble-beige', base: 'paint-satin-white' } },
  ],
  build: (size) => {
    const { w, d, h } = size;
    const topT = 0.036;
    const H = h - topT;

    // Flat back edge against the wall (-z), generously rounded front corners (+z).
    const rFrontBase = Math.min(0.145, w * 0.23, d * 0.22);
    const peninsulaOutline = (inset: number): V2[] => {
      const x1 = w / 2 - inset;
      const z0 = -d / 2 + inset;
      const z1 = d / 2 - inset;
      const rb = Math.max(0.002, 0.005 - inset);
      const rf = Math.max(0.015, rFrontBase - inset);
      return [
        ...arc(-x1 + rb, z0 + rb, rb, rb, Math.PI, Math.PI * 1.5, 2),
        ...arc(x1 - rb, z0 + rb, rb, rb, -Math.PI / 2, 0, 2),
        ...arc(x1 - rf, z1 - rf, rf, rf, 0, Math.PI / 2, 12),
        ...arc(-x1 + rf, z1 - rf, rf, rf, Math.PI / 2, Math.PI, 12),
      ];
    };
    const parts: Part[] = easedSlab('top', peninsulaOutline, H, topT, 0.006);

    // Matching wall-end vertical support panel with generously rounded bottom corners.
    const pw = clamp(w * 0.72, 0.42, w - 0.14);
    const yP0 = 0.004;
    const yP1 = H + 0.008;
    const rPanel = Math.min(0.09, pw * 0.24, (yP1 - yP0) * 0.25);
    const panelOutline = (inset: number): V2[] => {
      const xh = pw / 2 - inset;
      const y0 = yP0 + inset;
      const rr = Math.max(0.01, rPanel - inset);
      return [
        [-xh, yP1],
        [xh, yP1],
        ...arc(xh - rr, y0 + rr, rr, rr, 0, -Math.PI / 2, 10),
        ...arc(-xh + rr, y0 + rr, rr, rr, -Math.PI / 2, -Math.PI, 10),
      ];
    };
    const zBack = -d / 2 + 0.002;
    parts.push(
      panelXY('top', panelOutline(0.0025), zBack, 0.003),
      panelXY('top', panelOutline(0), zBack + 0.003, 0.026),
      panelXY('top', panelOutline(0.0025), zBack + 0.029, 0.003),
      span('top', [-pw / 2 + rPanel + 0.02, pw / 2 - rPanel - 0.02], [0, yP0], [zBack + 0.006, zBack + 0.026], o),
      span('top', [-pw / 2 + 0.025, pw / 2 - 0.025], [H - 0.042, H + 0.006], [zBack + 0.028, zBack + 0.085], o),
    );

    // Sculptural turned white pedestal leg near the front: tall tapered lower cone, central sphere orb
    // around 60% height, tall upper inverted conical flare and sub-top mounting plate.
    const rFoot = clamp(Math.min(w, d) * 0.132, 0.09, 0.118);
    const zPed = d / 2 - Math.max(rFoot + 0.12, d * 0.19);
    const rNeck = rFoot * 0.39;
    const yW1 = H * 0.52;
    const yW2 = H * 0.685;
    const yOrb = (yW1 + yW2) / 2;
    const halfBand = (yW2 - yW1) / 2;
    const rSphere = Math.hypot(rNeck, halfBand);
    const thMax = Math.asin(clamp(halfBand / rSphere, -0.98, 0.98));
    const orbProfile: V2[] = range(17).map((i) => {
      const th = -thMax + (2 * thMax * i) / 16;
      return [rSphere * Math.cos(th), yOrb + rSphere * Math.sin(th)] as V2;
    });
    const rTopCone = rFoot * 0.9;
    const rPlate = rFoot * 1.1;
    const profile: V2[] = [
      [0, 0],
      [rFoot - 0.003, 0],
      [rFoot, 0.005],
      ...orbProfile,
      [rTopCone, H - 0.013],
      [rPlate, H - 0.011],
      [rPlate, H - 0.002],
      [rPlate - 0.004, H + 0.003],
      [0, H + 0.003],
    ];
    parts.push(lathe('base', [0, 0, zPed], profile, { segments: 36, plan: false }));

    return keep(parts, size);
  },
});

// ───────────── 12b. L-shaped table on 4 turned bead legs with drawers ─────────────

function turnedBeadLegAt(x: number, z: number, H: number, rFoot: number): Part {
  const rNeck = rFoot * 0.39;
  const yW1 = H * 0.52;
  const yW2 = H * 0.685;
  const yOrb = (yW1 + yW2) / 2;
  const halfBand = (yW2 - yW1) / 2;
  const rSphere = Math.hypot(rNeck, halfBand);
  const thMax = Math.asin(clamp(halfBand / rSphere, -0.98, 0.98));
  const orbProfile: V2[] = range(17).map((i) => {
    const th = -thMax + (2 * thMax * i) / 16;
    return [rSphere * Math.cos(th), yOrb + rSphere * Math.sin(th)] as V2;
  });
  const rTopCone = rFoot * 0.9;
  const rPlate = rFoot * 1.1;
  const profile: V2[] = [
    [0, 0],
    [rFoot - 0.003, 0],
    [rFoot, 0.005],
    ...orbProfile,
    [rTopCone, H - 0.013],
    [rPlate, H - 0.011],
    [rPlate, H - 0.002],
    [rPlate - 0.004, H + 0.003],
    [0, H + 0.003],
  ];
  return lathe('base', [x, 0, z], profile, { segments: 32, plan: false });
}

interface LTableGeo {
  w: number;
  d: number;
  h: number;
  topT: number;
  H: number;
  armD: number;
  armW: number;
}

function lShapedBeadTableGeo({ w, d, h }: Size3, params?: ParamValues): LTableGeo {
  const topT = 0.036;
  const H = h - topT;
  const rawD = typeof params?.mainArmDepth === 'number' && Number.isFinite(params.mainArmDepth) ? params.mainArmDepth : 0.6;
  const rawW = typeof params?.returnArmWidth === 'number' && Number.isFinite(params.returnArmWidth) ? params.returnArmWidth : 0.6;
  const minD = Math.min(0.5, d * 0.56);
  const maxD = Math.max(minD, Math.min(0.95, d - 0.16));
  const minW = Math.min(0.5, w * 0.56);
  const maxW = Math.max(minW, Math.min(0.95, w - 0.16));
  const armD = clamp(rawD, minD, maxD);
  const armW = clamp(rawW, minW, maxW);
  return { w, d, h, topT, H, armD, armW };
}

function lShapedBeadTableParams(): AssetParam[] {
  return [
    {
      id: 'mainArmDepth',
      label: 'Main arm width',
      kind: 'length',
      default: 0.6,
      min: 0.5,
      max: 0.95,
      step: 0.01,
      handle: (size, p) => {
        const g = lShapedBeadTableGeo(size, p);
        const xMid = (-size.w / 2 + g.armW + size.w / 2) / 2;
        return { at: [xMid, g.H + g.topT / 2, -size.d / 2 + g.armD], dir: [0, 0, 1] };
      },
    },
    {
      id: 'returnArmWidth',
      label: 'Return arm width',
      kind: 'length',
      default: 0.6,
      min: 0.5,
      max: 0.95,
      step: 0.01,
      handle: (size, p) => {
        const g = lShapedBeadTableGeo(size, p);
        const zMid = (-size.d / 2 + g.armD + size.d / 2) / 2;
        return { at: [-size.w / 2 + g.armW, g.H + g.topT / 2, zMid], dir: [1, 0, 0] };
      },
    },
  ];
}

function buildLShapedBeadTable(size: Size3, params?: ParamValues, drawers: 'both' | 'main' | 'none' = 'both'): Part[] {
  const g = lShapedBeadTableGeo(size, params);
  const { w, d, h, topT, H, armD, armW } = g;

  const rEndXBase = Math.min(0.145, armD * 0.24, Math.max(0.02, (w - armW) * 0.42));
  const rEndZBase = Math.min(0.145, armW * 0.24, Math.max(0.02, (d - armD) * 0.42));
  const rInnerBase = Math.min(0.075, Math.max(0.012, (w - armW) * 0.28), Math.max(0.012, (d - armD) * 0.28));

  const lOutline = (inset: number): V2[] => {
    const x0 = -w / 2 + inset;
    const x1 = w / 2 - inset;
    const z0 = -d / 2 + inset;
    const z1 = d / 2 - inset;
    const xIn = -w / 2 + armW - inset;
    const zIn = -d / 2 + armD - inset;
    const rb = Math.max(0.002, 0.008 - inset);
    const rx = Math.max(0.01, rEndXBase - inset);
    const rz = Math.max(0.01, rEndZBase - inset);
    const ri = Math.max(0.008, rInnerBase + inset);
    return dedupe([
      ...arc(x0 + rb, z0 + rb, rb, rb, Math.PI, Math.PI * 1.5, 3),
      ...arc(x1 - rx, z0 + rx, rx, rx, -Math.PI / 2, 0, 8),
      ...arc(x1 - rx, zIn - rx, rx, rx, 0, Math.PI / 2, 8),
      ...arc(xIn + ri, zIn + ri, ri, ri, -Math.PI / 2, -Math.PI, 8),
      ...arc(xIn - rz, z1 - rz, rz, rz, 0, Math.PI / 2, 8),
      ...arc(x0 + rz, z1 - rz, rz, rz, Math.PI / 2, Math.PI, 8),
    ]);
  };

  const parts: Part[] = easedSlab('top', lOutline, H, topT, 0.006);

  // 4 sculptural turned bead legs: outer corner, inner L-junction, right end of main arm, front end of return arm.
  const rFoot = clamp(Math.min(armW, armD) * 0.125, 0.036, 0.092);
  const rPlate = rFoot * 1.1;
  const cornerInset = clamp(Math.max(rPlate + 0.018, Math.min(armW, armD) * 0.22), 0.055, Math.min(armW, armD) * 0.32);

  const xL1 = -w / 2 + cornerInset;
  const zL1 = -d / 2 + cornerInset;
  const xL2 = -w / 2 + armW - cornerInset;
  const zL2 = -d / 2 + armD - cornerInset;
  const xL3 = w / 2 - cornerInset;
  const zL3 = -d / 2 + armD * 0.5;
  const xL4 = -w / 2 + armW * 0.5;
  const zL4 = d / 2 - cornerInset;

  parts.push(
    turnedBeadLegAt(xL1, zL1, H, rFoot),
    turnedBeadLegAt(xL2, zL2, H, rFoot),
    turnedBeadLegAt(xL3, zL3, H, rFoot),
    turnedBeadLegAt(xL4, zL4, H, rFoot),
  );

  // Under-top drawer apron boxes & drawers along the seating sides of the L.
  const apronH = clamp(h * 0.135, 0.082, 0.106);
  const yA0 = H - apronH;

  if (drawers === 'both' || drawers === 'main') {
    const xD0 = Math.min(xL2 + rPlate + 0.012, (xL2 + xL3) / 2 - 0.045);
    const xD1 = Math.max(xD0 + 0.09, xL3 - rPlate - 0.012);
    const zD0 = -d / 2 + 0.022;
    const zD1 = -d / 2 + armD - 0.022;
    parts.push(span('top', [xD0, xD1], [yA0, H + 0.001], [zD0, zD1 - 0.014], o));
    for (const [dx0, dx1] of cellSpans(2, xD0 + 0.006, xD1 - 0.006)) {
      parts.push(
        span('base', [dx0, dx1], [yA0 + 0.006, H - 0.006], [zD1 - 0.013, zD1], { bevel: 0.004, plan: false }),
        sphere('knob', [(dx0 + dx1) / 2, (yA0 + H) / 2, zD1 + 0.01], 0.009, o),
      );
    }
  }

  if (drawers === 'both') {
    const zR0 = Math.min(zL2 + rPlate + 0.012, (zL2 + zL4) / 2 - 0.035);
    const zR1 = Math.max(zR0 + 0.07, zL4 - rPlate - 0.012);
    const xR0 = -w / 2 + 0.022;
    const xR1 = -w / 2 + armW - 0.022;
    parts.push(span('top', [xR0, xR1 - 0.014], [yA0, H + 0.001], [zR0, zR1], o));
    parts.push(
      span('base', [xR1 - 0.013, xR1], [yA0 + 0.006, H - 0.006], [zR0 + 0.006, zR1 - 0.006], {
        bevel: 0.004,
        plan: false,
      }),
      sphere('knob', [xR1 + 0.01, (yA0 + H) / 2, (zR0 + zR1) / 2], 0.009, o),
    );
  }

  return keep(parts, size);
}

const lShapedBeadTable = defineItem({
  id: 'l-shaped-bead-table',
  name: 'L-shaped table on turned bead legs with drawers',
  category: 'dining',
  type: 'surfaces',
  group: 'Dining tables',
  wallSnap: true,
  resizable: { w: true, d: true, h: true },
  tags: [
    'dining table',
    'l-shaped table',
    'l-shaped desk',
    'corner table',
    'corner desk',
    'breakfast table',
    'drawers',
    'sage green',
    'pastel',
    'turned leg',
    'bead leg',
    'bàn chữ L',
    'bàn ăn chữ L',
    'bàn làm việc chữ L',
    'bàn có ngăn kéo',
  ],
  description:
    'An L-shaped dining and study table with softly rounded peninsula ends, under-top pull-out drawers with brass knobs, and four sculptural white turned bead legs; resize both arms of the L independently down to a 50 cm minimum tabletop width.',
  defaultSize: { w: 1.5, d: 1.35, h: 0.76 },
  minSize: { w: 0.5, d: 0.5, h: 0.7 },
  maxSize: { w: 2.6, d: 2.4, h: 0.92 },
  price: { vnd: 6_800_000, estimate: true },
  slots: [
    matSlot('top', 'Top & apron', 'laminate-sage'),
    matSlot('base', 'Turned legs & drawer fronts', 'paint-satin-white'),
    matSlot('knob', 'Drawer knobs', 'metal-brass'),
  ],
  variants: [
    { id: 'cream-white', name: 'Cream lacquer & white', materials: { top: 'laminate-cream', base: 'paint-satin-white', knob: 'metal-brass' } },
    { id: 'butter-white', name: 'Butter yellow & white', materials: { top: 'paint-butter', base: 'paint-satin-white', knob: 'metal-brass' } },
    { id: 'pink-white', name: 'Dusty pink & white', materials: { top: 'laminate-pink', base: 'paint-satin-white', knob: 'metal-brass' } },
    { id: 'oak-white', name: 'Light oak & warm white', materials: { top: 'wood-oak-light', base: 'paint-warm-white', knob: 'metal-brass' } },
    { id: 'walnut-cream', name: 'Walnut & cream plaster', materials: { top: 'wood-walnut', base: 'venetian-white', knob: 'metal-brass' } },
    { id: 'marble-white', name: 'Beige marble & white', materials: { top: 'stone-marble-beige', base: 'paint-satin-white', knob: 'metal-brass' } },
  ],
  models: [
    { id: 'both-drawers', name: 'Drawers on both arms' },
    {
      id: 'main-drawers',
      name: 'Drawers on main arm only',
      build: (size, params) => buildLShapedBeadTable(size, params, 'main'),
    },
    {
      id: 'no-drawers',
      name: 'No drawers',
      hide: ['knob'],
      build: (size, params) => buildLShapedBeadTable(size, params, 'none'),
    },
  ],
  params: lShapedBeadTableParams(),
  build: (size, params) => buildLShapedBeadTable(size, params, 'both'),
});

// ───────────── 12c. L-shaped wall-mounted dining ledge ─────────────

interface LWallLedgeGeo {
  w: number;
  d: number;
  h: number;
  topT: number;
  H: number;
  armD: number;
  armW: number;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  xIn: number;
  zIn: number;
  rFrontX: number;
  rLeftZ: number;
  rRightZ: number;
  rIn: number;
}

function lWallDiningLedgeGeo({ w, d, h }: Size3, params?: ParamValues): LWallLedgeGeo {
  const topT = 0.04;
  const H = h - topT;
  const rawD = typeof params?.backArmDepth === 'number' && Number.isFinite(params.backArmDepth) ? params.backArmDepth : 0.45;
  const rawW = typeof params?.sideArmWidth === 'number' && Number.isFinite(params.sideArmWidth) ? params.sideArmWidth : 0.45;
  const minD = Math.min(0.28, d * 0.56);
  const maxD = Math.max(minD, Math.min(0.85, d - 0.16));
  const minW = Math.min(0.28, w * 0.56);
  const maxW = Math.max(minW, Math.min(0.85, w - 0.16));
  const armD = clamp(rawD, minD, maxD);
  const armW = clamp(rawW, minW, maxW);

  const rawBackInset = typeof params?.backArmInset === 'number' && Number.isFinite(params.backArmInset) ? params.backArmInset : 0;
  const rawSideInset = typeof params?.sideArmInset === 'number' && Number.isFinite(params.sideArmInset) ? params.sideArmInset : 0;
  const maxBackInset = Math.max(0, w - armW - 0.18);
  const maxSideInset = Math.max(0, d - armD - 0.18);
  const backInset = clamp(rawBackInset, 0, maxBackInset);
  const sideInset = clamp(rawSideInset, 0, maxSideInset);

  const x0 = -w / 2;
  const x1 = w / 2 - backInset;
  const z0 = -d / 2;
  const z1 = d / 2 - sideInset;
  const xIn = x0 + armW;
  const zIn = z0 + armD;

  const remX = Math.max(0.04, x1 - xIn);
  const remZ = Math.max(0.04, z1 - zIn);

  const rawInnerR = typeof params?.innerRadius === 'number' && Number.isFinite(params.innerRadius) ? params.innerRadius : 0.08;
  const rawBackEndR = typeof params?.backEndRadius === 'number' && Number.isFinite(params.backEndRadius) ? params.backEndRadius : 0.16;
  const rawSideOuterR = typeof params?.sideOuterRadius === 'number' && Number.isFinite(params.sideOuterRadius) ? params.sideOuterRadius : 0.14;
  const rawSideFrontR = typeof params?.sideFrontRadius === 'number' && Number.isFinite(params.sideFrontRadius) ? params.sideFrontRadius : 0.16;

  const rIn = clamp(rawInnerR, 0.008, Math.min(0.35, remX * 0.45, remZ * 0.45));
  const rFrontX = clamp(rawBackEndR, 0.008, Math.max(0.008, Math.min(armD - 0.012, remX - rIn - 0.008)));
  const rLeftZ = clamp(rawSideOuterR, 0.015, Math.max(0.015, Math.min(armW - 0.02, (z1 - z0) * 0.48)));
  const rRightZ = clamp(rawSideFrontR, 0.008, Math.max(0.008, Math.min(armW - rLeftZ - 0.012, remZ - rIn - 0.008)));

  return {
    w,
    d,
    h,
    topT,
    H,
    armD,
    armW,
    x0,
    x1,
    z0,
    z1,
    xIn,
    zIn,
    rFrontX,
    rLeftZ,
    rRightZ,
    rIn,
  };
}

function lWallDiningLedgeParams(): AssetParam[] {
  return [
    {
      id: 'backArmInset',
      label: 'Back arm inset',
      kind: 'length',
      default: 0,
      min: 0,
      max: 0.8,
      step: 0.01,
      handle: (size, p) => {
        const g = lWallDiningLedgeGeo(size, p);
        return {
          at: [g.x1, g.H + g.topT / 2, g.z0 + g.armD / 2],
          dir: [-1, 0, 0],
          label: 'Back arm length',
          value: g.x1 - g.x0,
        };
      },
    },
    {
      id: 'sideArmInset',
      label: 'Side arm inset',
      kind: 'length',
      default: 0,
      min: 0,
      max: 0.8,
      step: 0.01,
      handle: (size, p) => {
        const g = lWallDiningLedgeGeo(size, p);
        return {
          at: [g.x0 + g.armW / 2, g.H + g.topT / 2, g.z1],
          dir: [0, 0, -1],
          label: 'Side arm length',
          value: g.z1 - g.z0,
        };
      },
    },
    {
      id: 'backArmDepth',
      label: 'Back arm width',
      kind: 'length',
      default: 0.45,
      min: 0.28,
      max: 0.85,
      step: 0.01,
      handle: (size, p) => {
        const g = lWallDiningLedgeGeo(size, p);
        return { at: [(g.xIn + g.x1) / 2, g.H + g.topT / 2, g.zIn], dir: [0, 0, 1] };
      },
    },
    {
      id: 'sideArmWidth',
      label: 'Side arm width',
      kind: 'length',
      default: 0.45,
      min: 0.28,
      max: 0.85,
      step: 0.01,
      handle: (size, p) => {
        const g = lWallDiningLedgeGeo(size, p);
        return { at: [g.xIn, g.H + g.topT / 2, (g.zIn + g.z1) / 2], dir: [1, 0, 0] };
      },
    },
    {
      id: 'backEndRadius',
      label: 'Back arm corner radius',
      kind: 'length',
      default: 0.16,
      min: 0.01,
      max: 0.4,
      step: 0.01,
      handle: (size, p) => {
        const g = lWallDiningLedgeGeo(size, p);
        const k = 1 - Math.SQRT1_2;
        return {
          at: [g.x1 - g.rFrontX * k, g.H + g.topT, g.zIn - g.rFrontX * k],
          dir: [-Math.SQRT1_2, 0, -Math.SQRT1_2],
        };
      },
    },
    {
      id: 'innerRadius',
      label: 'Inner L corner radius',
      kind: 'length',
      default: 0.08,
      min: 0.01,
      max: 0.3,
      step: 0.01,
      handle: (size, p) => {
        const g = lWallDiningLedgeGeo(size, p);
        const k = 1 - Math.SQRT1_2;
        return {
          at: [g.xIn + g.rIn * k, g.H + g.topT, g.zIn + g.rIn * k],
          dir: [Math.SQRT1_2, 0, Math.SQRT1_2],
        };
      },
    },
    {
      id: 'sideFrontRadius',
      label: 'Side arm inner corner radius',
      kind: 'length',
      default: 0.16,
      min: 0.01,
      max: 0.4,
      step: 0.01,
      handle: (size, p) => {
        const g = lWallDiningLedgeGeo(size, p);
        const k = 1 - Math.SQRT1_2;
        return {
          at: [g.xIn - g.rRightZ * k, g.H + g.topT, g.z1 - g.rRightZ * k],
          dir: [-Math.SQRT1_2, 0, -Math.SQRT1_2],
        };
      },
    },
    {
      id: 'sideOuterRadius',
      label: 'Side arm outer corner radius',
      kind: 'length',
      default: 0.14,
      min: 0.02,
      max: 0.4,
      step: 0.01,
      handle: (size, p) => {
        const g = lWallDiningLedgeGeo(size, p);
        const k = 1 - Math.SQRT1_2;
        return {
          at: [g.x0 + g.rLeftZ * k, g.H + g.topT, g.z1 - g.rLeftZ * k],
          dir: [Math.SQRT1_2, 0, -Math.SQRT1_2],
        };
      },
    },
  ];
}

function buildLWallDiningLedgeBase(size: Size3, params?: ParamValues): Part[] {
  const g = lWallDiningLedgeGeo(size, params);
  const { h, topT, H, armD, armW, x0, x1, z0, z1, xIn, zIn, rFrontX, rLeftZ, rRightZ, rIn } = g;

  const lOutline = (inset: number): V2[] => {
    const ox0 = x0 + inset;
    const ox1 = x1 - inset;
    const oz0 = z0 + inset;
    const oz1 = z1 - inset;
    const oxIn = xIn - inset;
    const ozIn = zIn - inset;
    const fX = Math.max(0.004, rFrontX - inset);
    const lZ = Math.max(0.004, rLeftZ - inset);
    const rZ = Math.max(0.004, rRightZ - inset);
    const iR = Math.max(0.004, rIn + inset);
    // Wall corners (ox0, oz0) and (ox1, oz0) are crisp 90° square corners against the wall;
    // the remaining 4 corners use their configurable radii.
    return dedupe([
      [ox0, oz0],
      [ox1, oz0],
      ...arc(ox1 - fX, ozIn - fX, fX, fX, 0, Math.PI / 2, 10),
      ...arc(oxIn + iR, ozIn + iR, iR, iR, -Math.PI / 2, -Math.PI, 8),
      ...arc(oxIn - rZ, oz1 - rZ, rZ, rZ, 0, Math.PI / 2, 10),
      ...arc(ox0 + lZ, oz1 - lZ, lZ, lZ, Math.PI / 2, Math.PI, 10),
    ]);
  };

  const parts: Part[] = easedSlab('top', lOutline, H, topT, 0.004);

  // White powder-coated triangular wall brackets under both arms of the L (matching diningLedge on corner-portal-half-wall).
  const drop = Math.min(0.2, Math.max(0.08, H - 0.04));
  const t = 0.012;

  // 1. Back wall brackets (at z = z0 + 0.002, reaching +z under the back arm).
  const armLenBack = Math.min(0.26, armD - 0.07);
  const diagBack = Math.hypot(armLenBack, drop);
  const tiltBack = Math.atan2(-drop, armLenBack);
  const zFace = z0 + 0.002;
  const spanX = x1 - x0;
  const aX = x0 + Math.min(0.26, spanX * 0.28);
  const bX = Math.max(aX, x1 - Math.min(0.26, spanX * 0.25));
  const nX = bX - aX > 0.18 ? Math.max(2, Math.round((bX - aX) / 0.65) + 1) : 1;
  for (const x of spaced(nX, aX, bX)) {
    parts.push(
      span('bracket', [x - 0.015, x + 0.015], [H - t, H - 0.0005], [zFace, zFace + armLenBack], o),
      span('bracket', [x - 0.015, x + 0.015], [H - drop, H - t], [zFace, zFace + t], o),
      box('bracket', [x, H - drop / 2, zFace + armLenBack / 2], [0.02, t, diagBack], {
        rotation: [tiltBack, 0, 0],
        plan: false,
      }),
    );
  }

  // 2. Side wall / half-wall brackets (at x = x0 + 0.002, reaching +x under the side arm).
  const armLenSide = Math.min(0.26, armW - 0.07);
  const diagSide = Math.hypot(armLenSide, drop);
  const tiltSide = Math.atan2(drop, armLenSide);
  const xFace = x0 + 0.002;
  const aZ = Math.min(z1 - 0.12, Math.max(zIn + 0.04, z0 + 0.28));
  const bZ = Math.max(aZ, z1 - Math.min(0.24, (z1 - z0) * 0.22));
  const nZ = bZ - aZ > 0.18 ? Math.max(2, Math.round((bZ - aZ) / 0.65) + 1) : 1;
  for (const z of spaced(nZ, aZ, bZ)) {
    parts.push(
      span('bracket', [xFace, xFace + armLenSide], [H - t, H - 0.0005], [z - 0.015, z + 0.015], o),
      span('bracket', [xFace, xFace + t], [H - drop, H - t], [z - 0.015, z + 0.015], o),
      box('bracket', [xFace + armLenSide / 2, H - drop / 2, z], [diagSide, t, 0.02], {
        rotation: [0, 0, tiltSide],
        plan: false,
      }),
    );
  }

  return keep(parts, { w: size.w, d: size.d, h });
}

function buildLWallDiningLedgeRim(size: Size3, params?: ParamValues, mode: 'side' | 'both' = 'side'): Part[] {
  const g = lWallDiningLedgeGeo(size, params);
  const { h, x0, x1, z0, z1, xIn, rLeftZ, rRightZ } = g;
  const tRim = Math.min(0.024, rLeftZ * 0.45);
  const rimH = 0.095;
  const capH = 0.004;
  const xNose = Math.max(x0 + rLeftZ + 0.02, xIn - rRightZ);

  if (mode === 'side') {
    const zStart = z0 + 0.016;
    if (z1 - zStart < rLeftZ + 0.04) return [];
    const band = (inset: number): V2[] => {
      const rOut = Math.max(0.004, rLeftZ - inset);
      const rIn = Math.max(0.003, rLeftZ - tRim + inset);
      const rCap = Math.max(0.002, tRim / 2 - inset);
      const pts: V2[] = [
        ...arc(x0 + tRim / 2, zStart, rCap, rCap, 0, -Math.PI, 8),
        ...arc(x0 + rLeftZ, z1 - rLeftZ, rOut, rOut, Math.PI, Math.PI / 2, 12),
        ...arc(xNose, z1 - tRim / 2, rCap, rCap, Math.PI / 2, -Math.PI / 2, 8),
        ...arc(x0 + rLeftZ, z1 - rLeftZ, rIn, rIn, Math.PI / 2, Math.PI, 12),
      ];
      return dedupe(pts.reverse());
    };
    return [
      { ...prism('top', band(0), h - 0.002, rimH - capH + 0.002), plan: false },
      { ...prism('top', band(0.0025), h + rimH - capH, capH), plan: false },
    ];
  }

  // Full L-edge rim wrapping the square back-wall edge and the curved side arm.
  const xBackEnd = Math.max(x0 + tRim + 0.04, x1 - 0.012);
  const fullBand = (inset: number): V2[] => {
    const rCap = Math.max(0.002, tRim / 2 - inset);
    const lOut = Math.max(0.004, rLeftZ - inset);
    const lIn = Math.max(0.003, rLeftZ - tRim + inset);
    const pts: V2[] = [
      ...arc(xBackEnd, z0 + tRim / 2, rCap, rCap, -Math.PI / 2, Math.PI / 2, 8),
      [x0 + tRim - inset, z0 + tRim - inset],
      ...arc(x0 + rLeftZ, z1 - rLeftZ, lIn, lIn, Math.PI, Math.PI / 2, 12),
      ...arc(xNose, z1 - tRim / 2, rCap, rCap, -Math.PI / 2, Math.PI / 2, 8),
      ...arc(x0 + rLeftZ, z1 - rLeftZ, lOut, lOut, Math.PI / 2, Math.PI, 12),
      [x0 + inset, z0 + inset],
    ];
    return dedupe(pts);
  };
  return [
    { ...prism('top', fullBand(0), h - 0.002, rimH - capH + 0.002), plan: false },
    { ...prism('top', fullBand(0.0025), h + rimH - capH, capH), plan: false },
  ];
}

const lShapedWallDiningLedge = defineItem({
  id: 'l-shaped-wall-dining-ledge',
  name: 'L-shaped wall-mounted dining ledge',
  category: 'dining',
  type: 'surfaces',
  group: 'Dining tables',
  wallSnap: true,
  resizable: { w: true, d: true, h: true },
  tags: [
    'dining ledge',
    'breakfast bar',
    'wall-mounted table',
    'l-shaped table',
    'l-shaped ledge',
    'corner bar table',
    'half wall ledge',
    'white brackets',
    'raised rim',
    'bàn chữ L gắn tường',
    'bàn bar chữ L',
    'bàn ăn gắn tường',
    'bàn vách lửng',
  ],
  description:
    'A standalone L-shaped timber dining ledge matching the half-wall ledge of the corner portal, supported by white powder-coated triangular wall brackets along both arms; resize the length and width of both L arms independently and switch between a raised curved rim on the side arm, a full L-perimeter rim, or a flat top without rim.',
  defaultSize: { w: 1.5, d: 1.35, h: 0.75 },
  minSize: { w: 0.5, d: 0.5, h: 0.45 },
  maxSize: { w: 3.2, d: 2.6, h: 1.15 },
  price: { vnd: 4_200_000, estimate: true },
  slots: [
    matSlot('top', 'Tabletop & rim', 'wood-oak-light'),
    matSlot('bracket', 'Wall brackets', 'metal-white-powder'),
  ],
  variants: [
    { id: 'walnut-white', name: 'Walnut & white brackets', materials: { top: 'wood-walnut', bracket: 'metal-white-powder' } },
    { id: 'white-oak-white', name: 'White oak & white brackets', materials: { top: 'wood-white-oak', bracket: 'metal-white-powder' } },
    { id: 'sage-white', name: 'Sage lacquer & white brackets', materials: { top: 'laminate-sage', bracket: 'metal-white-powder' } },
    { id: 'cream-white', name: 'Cream lacquer & white brackets', materials: { top: 'laminate-cream', bracket: 'metal-white-powder' } },
    { id: 'oak-black', name: 'Light oak & black brackets', materials: { top: 'wood-oak-light', bracket: 'metal-black-matte' } },
  ],
  models: [
    {
      id: 'with-rim',
      name: 'With raised rim (có vách ngăn)',
      props: (size, params) => buildLWallDiningLedgeRim(size, params, 'side'),
    },
    {
      id: 'no-rim',
      name: 'Without rim (không vách ngăn)',
    },
    {
      id: 'full-rim',
      name: 'Rim on both arms (vách ngăn 2 cạnh)',
      props: (size, params) => buildLWallDiningLedgeRim(size, params, 'both'),
    },
  ],
  params: lWallDiningLedgeParams(),
  build: (size, params) => buildLWallDiningLedgeBase(size, params),
});

// ───────────── 13. Rounded-corner full-length wall mirror ─────────────

function buildRoundedWallMirror(size: Size3, rimStyle: 'slim' | 'wide' | 'micro' = 'slim'): Part[] {
  const { w, d, h } = size;
  const z0 = -d / 2;
  const z1 = d / 2;
  const r = clamp(Math.min(w, h) * 0.095, 0.02, 0.044);
  const wantBezel =
    rimStyle === 'wide'
      ? clamp(Math.min(w, h) * 0.058, 0.018, 0.028)
      : rimStyle === 'micro'
        ? clamp(Math.min(w, h) * 0.012, 0.004, 0.006)
        : clamp(Math.min(w, h) * 0.024, 0.008, 0.013);
  const bezel = Math.min(wantBezel, r - 0.004);

  const cleatT = clamp(d * 0.12, 0.002, 0.005);
  const rimRecess = clamp(d * 0.16, 0.003, 0.007);
  const glassT = clamp(d * 0.12, 0.0025, 0.004);
  const lipT = Math.min(0.0015, rimRecess * 0.4);
  const zGlassFront = z1 - rimRecess;
  const zGlassBack = zGlassFront - glassT;
  const zBody0 = z0 + cleatT - 0.0005;
  const zBody1 = zGlassBack + 0.001;

  const seg = 8;
  const outer = roundRectPoints(0, h / 2, w, h, r, seg);
  const outerEase = roundRectPoints(0, h / 2, w - 0.0024, h - 0.0024, Math.max(0.002, r - 0.0012), seg);
  const inner = roundRectPoints(0, h / 2, w - 2 * bezel, h - 2 * bezel, Math.max(0.003, r - bezel), seg);

  const parts: Part[] = [
    // Concealed wall-mounting cleat so the outer frame floats slightly proud of the wall.
    span('frame', [-w / 2 + r + 0.01, w / 2 - r - 0.01], [r + 0.02, h - r - 0.02], [z0, z0 + cleatT], o),
    // Full wrap-around backing body (drives the 2D plan footprint).
    panelXY('frame', outer, zBody0, zBody1 - zBody0, true),
    // Recessed mirror glass pane inside the raised perimeter rim.
    panelXY('mirror', inner, zGlassBack, glassT),
  ];

  const zRim0 = zGlassBack - 0.002;
  const zRim1 = z1 - lipT + 0.0005;
  for (const k of range(outer.length)) {
    const kn = (k + 1) % outer.length;
    parts.push(panelXY('frame', [outer[k], outer[kn], inner[kn], inner[k]], zRim0, zRim1 - zRim0));
    parts.push(panelXY('frame', [outerEase[k], outerEase[kn], inner[kn], inner[k]], z1 - lipT, lipT));
  }

  return keep(parts, size);
}

function roundedWallMirrorPlan({ w, d }: Size3): PlanStroke[] {
  return [line([-w / 2 + 0.012, d / 2 - 0.005], [w / 2 - 0.012, d / 2 - 0.005])];
}

const roundedRectWallMirror = defineItem({
  id: 'rounded-rect-wall-mirror',
  name: 'Rounded-corner full-length wall mirror',
  category: 'bedroom',
  type: 'decor',
  group: 'Mirrors',
  mount: 'wall',
  defaultElevation: 0.35,
  wallSnap: true,
  resizable: { w: true, d: true, h: true },
  tags: [
    'mirror',
    'wall mirror',
    'full length mirror',
    'dressing mirror',
    'vanity mirror',
    'rounded rectangle',
    'slim frame',
    'wood frame',
    'white frame',
    'bedroom',
    'hallway',
    'gương',
    'gương treo tường',
    'gương toàn thân',
    'gương soi',
  ],
  description:
    'A tall, slim wall-mounted full-length mirror with softly rounded corners and a recessed glass pane inside a sleek wrap-around frame; resize width and height freely and switch between matte black, white, oak, walnut and pastel finishes.',
  defaultSize: { w: 0.42, d: 0.035, h: 1.5 },
  minSize: { w: 0.25, d: 0.02, h: 0.45 },
  maxSize: { w: 1.2, d: 0.07, h: 2.2 },
  price: { vnd: 1_800_000, estimate: true },
  slots: [matSlot('frame', 'Frame', 'metal-black-matte'), matSlot('mirror', 'Mirror', 'glass-mirror')],
  build: (s) => buildRoundedWallMirror(s, 'slim'),
  planDetail: roundedWallMirrorPlan,
  models: [
    { id: 'slim-rim', name: 'Slim rim' },
    { id: 'wood-frame', name: 'Wider frame bezel', build: (s) => buildRoundedWallMirror(s, 'wide') },
    { id: 'micro-rim', name: 'Minimal micro-rim', build: (s) => buildRoundedWallMirror(s, 'micro') },
  ],
  variants: [
    { id: 'satin-white', name: 'Satin white', materials: { frame: 'paint-satin-white' } },
    { id: 'cream-lacquer', name: 'Cream lacquer', materials: { frame: 'laminate-cream' } },
    { id: 'light-oak', name: 'Light oak', materials: { frame: 'wood-oak-light' } },
    { id: 'natural-oak', name: 'Oak veneer', materials: { frame: 'laminate-oak' } },
    { id: 'walnut', name: 'Walnut', materials: { frame: 'wood-walnut' } },
    { id: 'sage-green', name: 'Sage green', materials: { frame: 'laminate-sage' } },
    { id: 'buttercream', name: 'Buttercream', materials: { frame: 'paint-butter' } },
    { id: 'dusty-pink', name: 'Dusty pink', materials: { frame: 'laminate-pink' } },
    { id: 'brushed-brass', name: 'Brushed brass', materials: { frame: 'metal-brass' } },
  ],
});

// ───────────── 14. Curved-waterfall shoe cabinet with towel cubby top ─────────────

/** Counter-clockwise [x, y] outline with radius `r` at 3 corners and `rTR` at the top-right (+x, +y) corner. */
function doorRectXY(x0: number, x1: number, y0: number, y1: number, r: number, rTR: number, seg = 4): V2[] {
  return [
    ...arc(x0 + r, y0 + r, r, r, Math.PI, 1.5 * Math.PI, seg),
    ...arc(x1 - r, y0 + r, r, r, -0.5 * Math.PI, 0, seg),
    ...arc(x1 - rTR, y1 - rTR, rTR, rTR, 0, 0.5 * Math.PI, seg),
    ...arc(x0 + r, y1 - r, r, r, 0.5 * Math.PI, Math.PI, seg),
  ];
}

/** Quarter-circle waterfall band in [x, y] around (cx, cy) from +y (π/2) to +x (0). */
function waterfallBendXY(cx: number, cy: number, rOut: number, rIn: number, seg = 20): V2[] {
  return [...arc(cx, cy, rOut, rOut, Math.PI / 2, 0, seg), ...arc(cx, cy, rIn, rIn, 0, Math.PI / 2, seg)];
}

/** Lengthwise-grained horizontal board (rotated 90° around Y so wood grain runs along X). */
function grainedTop(slot: string, x0: number, x1: number, y0: number, y1: number, d: number, zc = 0, plan = true): Part {
  const part: Part = {
    shape: 'box',
    size: [d, y1 - y0, x1 - x0],
    position: [(x0 + x1) / 2, (y0 + y1) / 2, zc],
    rotation: [0, Math.PI / 2, 0],
    bevel: 0.002,
    slot,
  };
  if (!plan) part.plan = false;
  return part;
}

/** Asymmetric left/right contoured footbed outline in local [x, z] (heel at -len/2, toe at +len/2). */
function slipperFootOutline(wid: number, len: number, side: -1 | 1): V2[] {
  const fore = arc(side * wid * 0.025, len * 0.05, wid * 0.49, len * 0.45, 0, Math.PI, 8);
  const heel = arc(-side * wid * 0.02, -len * 0.11, wid * 0.41, len * 0.39, Math.PI, Math.PI * 2, 8);
  return dedupe([...fore, ...heel]);
}

/** Single open-toe indoor slide slipper (cushioned footbed + hollow arched instep strap), fixed width & height. */
function buildSingleSlipper(slot: string, cx: number, cz: number, y0: number, wid: number, len: number, side: -1 | 1): Part[] {
  const soleH = 0.016;
  const strapOuter = arc(cx, y0 + soleH - 0.003, wid * 0.49, 0.036, 0, Math.PI, 10);
  const strapInner = arc(cx, y0 + soleH - 0.001, wid * 0.36, 0.023, Math.PI, 0, 10);
  const zStrap0 = cz - len * 0.02;
  const strapLen = len * 0.36;
  return [
    { ...prism(slot, slipperFootOutline(wid, len, side), y0 + 0.001, soleH), position: [cx, y0 + 0.001, cz], plan: false },
    panelXY(slot, dedupe([...strapOuter, ...strapInner]), zStrap0, strapLen, false),
  ];
}

/**
 * Two pairs of indoor house slippers tucked into the open floor bay under the cabinet.
 * Width, height and pair spacing are completely independent of `w` so horizontal scaling never stretches them.
 */
function floorIndoorSlippers({ d }: Size3): Part[] {
  const z1 = d / 2;
  const wid1 = 0.092;
  const len1 = Math.min(0.25, d - 0.042);
  const cz1 = z1 - 0.014 - len1 / 2;

  const wid2 = 0.086;
  const len2 = Math.min(0.234, d - 0.048);
  const cz2 = z1 - 0.022 - len2 / 2;

  const cxPair1 = -0.114;
  const cxPair2 = 0.114;
  const sep1 = wid1 / 2 + 0.005;
  const sep2 = wid2 / 2 + 0.005;

  return [
    ...buildSingleSlipper('slippers1', cxPair1 - sep1, cz1, 0, wid1, len1, -1),
    ...buildSingleSlipper('slippers1', cxPair1 + sep1, cz1 + 0.005, 0, wid1, len1, 1),
    ...buildSingleSlipper('slippers2', cxPair2 - sep2, cz2 + 0.004, 0, wid2, len2, -1),
    ...buildSingleSlipper('slippers2', cxPair2 + sep2, cz2, 0, wid2, len2, 1),
  ];
}

/** Single structured shoe (sneaker or loafer) of fixed width `wid`, for interior cabinet shelves. */
function buildShelfShoe(
  soleSlot: string,
  upperSlot: string,
  cx: number,
  cz: number,
  y0: number,
  wid: number,
  len: number,
  maxH: number,
  side: -1 | 1,
  style: 'sneaker' | 'loafer',
): Part[] {
  const soleH = style === 'sneaker' ? 0.014 : 0.009;
  const hw = wid * 0.42;
  const vampH = Math.min(style === 'sneaker' ? 0.046 : 0.038, maxH * 0.62);
  const collarH = Math.min(style === 'sneaker' ? 0.074 : 0.054, maxH);
  return [
    { ...prism(soleSlot, slipperFootOutline(wid, len, side), y0 + 0.001, soleH), position: [cx, y0 + 0.001, cz], plan: false },
    cushion(upperSlot, [cx - hw, cx + hw], [y0 + soleH - 0.001, y0 + vampH], [cz - len * 0.1, cz + len * 0.44], { softness: 0.42, plan: false }),
    cushion(upperSlot, [cx - hw * 0.96, cx + hw * 0.96], [y0 + soleH - 0.001, y0 + collarH], [cz - len * 0.45, cz + len * 0.08], {
      softness: 0.38,
      plan: false,
    }),
  ];
}

const SLIPPER_CREAM = matSlot('slippers1', 'Indoor slippers (pair 1)', 'fabric-cream');
const SLIPPER_SAGE = matSlot('slippers2', 'Indoor slippers (pair 2)', 'fabric-linen-sage');
const SHOE_TAN = matSlot('shoes', 'Tan leather shoes', 'leather-tan');
const SHOE_WHITE = matSlot('soles', 'Sneakers & soles', 'leather-white');
const SHOE_BLACK = matSlot('darkShoes', 'Black loafers', 'leather-smooth-black');

function buildShoeTowelCabinet(size: Size3, openLeftDoor = false): Part[] {
  const { w, d, h } = size;
  const x0 = -w / 2;
  const x1 = w / 2;
  const z0 = -d / 2;
  const z1 = d / 2;

  // ── 1. Lower curved-waterfall shoe cabinet (0 .. yBaseTop) ──
  const yBaseTop = clamp(h * 0.69, 0.7, 1.02);
  const yShoe = clamp(yBaseTop * 0.19, 0.13, 0.19);
  const t = 0.02;
  const R = clamp(Math.min(w * 0.13, yBaseTop * 0.12), t + 0.025, 0.095);
  const zf = z1 - 0.004; // inset door face
  const doorT = 0.018;
  const zDoor0 = zf - doorT;

  const carcassOutline: V2[] = [
    [x0 + t - 0.002, yShoe + t - 0.002],
    [x1 - t + 0.002, yShoe + t - 0.002],
    ...arc(x1 - R, yBaseTop - R, R - t + 0.002, R - t + 0.002, 0, Math.PI / 2, 12),
    [x0 + t - 0.002, yBaseTop - t + 0.002],
  ];

  const parts: Part[] = [
    // Left full-depth gable down to floor.
    span('oak', [x0, x0 + t], [0, yBaseTop - t + 0.002], [z0, z1], { bevel: 0.002 }),
    // Lengthwise-grained top board flowing into the right waterfall curve.
    grainedTop('oak', x0, x1 - R + 0.008, yBaseTop - t, yBaseTop, d, 0, true),
    // Smooth 20-step curved waterfall top-right corner.
    panelXY('oak', waterfallBendXY(x1 - R, yBaseTop - R, R, R - t, 20), z0, d, true),
    // Right vertical waterfall gable down to floor.
    span('oak', [x1 - t, x1], [0, yBaseTop - R + 0.008], [z0, z1], { bevel: 0.002, plan: false }),
    // Open bottom everyday-shoe bay back panel & bottom frame rail under the doors.
    span('oak', [x0 + t - 0.002, x1 - t + 0.002], [0, yShoe + 0.004], [z0, z0 + 0.016], o),
    span('oak', [x0 + t - 0.002, x1 - t + 0.002], [yShoe, yShoe + t], [z0, z1 - 0.002], { bevel: 0.0015, plan: false }),
  ];

  if (!openLeftDoor) {
    // Closed state: recessed interior cabinet carcass behind the inset doors.
    parts.push(panelXY('oak', dedupe(carcassOutline), z0, zDoor0 - 0.002 - z0));
  } else {
    // Open-door state: hollow oak interior back panel + 2 shelves forming 3 shoe tiers.
    const zBackFront = z0 + 0.016;
    const zShelfFront = zDoor0 - 0.008;
    parts.push(panelXY('oak', dedupe(carcassOutline), z0, 0.016));

    const yBotInner = yShoe + t;
    const yTopInner = yBaseTop - t;
    const ts = 0.015;
    const tierH = (yTopInner - yBotInner - 2 * ts) / 3;
    const yS1 = yBotInner + tierH;
    const yS2 = yS1 + ts + tierH;
    parts.push(
      span('oak', [x0 + t - 0.002, x1 - t + 0.002], [yS1, yS1 + ts], [zBackFront - 0.002, zShelfFront], { bevel: 0.0015, plan: false }),
      span('oak', [x0 + t - 0.002, x1 - t + 0.002], [yS2, yS2 + ts], [zBackFront - 0.002, zShelfFront], { bevel: 0.0015, plan: false }),
    );

    // Populate the 3 tiers with fixed-width shoes & slippers (more pairs fit when widened, never stretched).
    const tierYs = [yBotInner, yS1 + ts, yS2 + ts];
    const shoeL = Math.min(0.238, zShelfFront - zBackFront - 0.014);
    const czShoe = zShelfFront - 0.008 - shoeL / 2;
    const shoeW = 0.082;
    const shoeSep = shoeW / 2 + 0.005;
    const innerW = w - 2 * t - 0.028;
    const nPairs = clamp(Math.floor((innerW + 0.02) / 0.205), 2, 4);
    const xStart = x0 + t + 0.016 + shoeSep + shoeW / 2;
    const xEnd = x1 - t - 0.016 - shoeSep - shoeW / 2;
    const maxShoeH = Math.max(0.052, tierH - 0.024);

    for (const tIdx of range(3)) {
      const yT = tierYs[tIdx];
      for (const pIdx of range(nPairs)) {
        const px = nPairs === 1 ? 0 : xStart + ((xEnd - xStart) * pIdx) / (nPairs - 1);
        if (tIdx === 2) {
          // Top tier: casual low-top sneakers with crisp white soles.
          const up = pIdx % 2 === 0 ? 'shoes' : pIdx % 3 === 1 ? 'soles' : 'darkShoes';
          const sl = up === 'soles' ? 'darkShoes' : 'soles';
          parts.push(
            ...buildShelfShoe(sl, up, px - shoeSep, czShoe, yT, shoeW, shoeL, maxShoeH, -1, 'sneaker'),
            ...buildShelfShoe(sl, up, px + shoeSep, czShoe, yT, shoeW, shoeL, maxShoeH, 1, 'sneaker'),
          );
        } else if (tIdx === 1) {
          // Middle tier: smart leather loafers.
          const up = pIdx % 2 === 0 ? 'darkShoes' : 'shoes';
          const sl = up === 'darkShoes' ? 'soles' : 'darkShoes';
          parts.push(
            ...buildShelfShoe(sl, up, px - shoeSep, czShoe, yT, shoeW * 0.96, shoeL * 0.97, maxShoeH, -1, 'loafer'),
            ...buildShelfShoe(sl, up, px + shoeSep, czShoe, yT, shoeW * 0.96, shoeL * 0.97, maxShoeH, 1, 'loafer'),
          );
        } else {
          // Bottom interior tier: guest slide sandals & slippers.
          const slot = pIdx % 2 === 0 ? 'slippers2' : 'slippers1';
          parts.push(
            ...buildSingleSlipper(slot, px - shoeSep, czShoe, yT, shoeW * 1.02, shoeL * 0.96, -1),
            ...buildSingleSlipper(slot, px + shoeSep, czShoe, yT, shoeW * 1.02, shoeL * 0.96, 1),
          );
        }
      }
    }
  }

  // Inset shaker doors with rounded inner corners; rightmost door hugs the curved waterfall corner.
  const nDoors = w >= 1.05 ? 3 : 2;
  const dx0 = x0 + t + 0.0025;
  const dx1 = x1 - t - 0.0025;
  const dy0 = yShoe + t + 0.0025;
  const dy1 = yBaseTop - t - 0.0025;
  const dGap = 0.003;
  const dW = (dx1 - dx0 - dGap * (nDoors - 1)) / nDoors;
  const rail = clamp(dW * 0.13, 0.03, 0.044);

  for (const i of range(nDoors)) {
    const a = dx0 + i * (dW + dGap);
    const b = a + dW;

    if (openLeftDoor && i === 0) {
      // Left shaker door swung open ~78° outward on its left hinge, revealing the 3 shoe tiers.
      const ry = -1.36;
      const c = Math.cos(ry);
      const s = Math.sin(ry);
      const hx = a + 0.004;
      const hz = zf - 0.002;
      const pt = (u: number, y: number, v: number): V3 => [hx + u * c + v * s, y, hz - u * s + v * c];
      const openBox = (slot: string, u0: number, u1: number, yA: number, yB: number, v0: number, v1: number): Part => ({
        shape: 'box',
        size: [u1 - u0, yB - yA, v1 - v0],
        position: pt((u0 + u1) / 2, (yA + yB) / 2, (v0 + v1) / 2),
        rotation: [0, ry, 0],
        bevel: 0.0015,
        slot,
        plan: false,
      });

      parts.push(
        openBox('doors', rail - 0.002, dW - rail + 0.002, dy0 + rail - 0.002, dy1 - rail + 0.002, -doorT + 0.004, -0.004),
        openBox('doors', 0, rail, dy0, dy1, -doorT, 0),
        openBox('doors', dW - rail, dW, dy0, dy1, -doorT, 0),
        openBox('doors', rail, dW - rail, dy1 - rail, dy1, -doorT, 0),
        openBox('doors', rail, dW - rail, dy0, dy0 + rail, -doorT, 0),
      );
      // Concealed metal cup hinges near top and bottom of the open door.
      for (const hy of [dy0 + 0.085, dy1 - 0.085]) {
        parts.push(openBox('metal', 0.002, 0.016, hy - 0.016, hy + 0.016, -doorT - 0.004, -doorT + 0.001));
      }
      // Brass knob on the outer face of the swung-open door.
      const uk = dW - rail * 0.55;
      const yk = dy1 - rail * 0.62;
      parts.push(
        rod('metal', pt(uk, yk, 0.0005), pt(uk, yk, 0.011), 0.0033, { plan: false }),
        sphere('metal', pt(uk, yk, 0.0155), 0.0095, { scale: [1, 1, 0.7], rotation: [0, ry, 0], plan: false }),
      );
      continue;
    }

    const isRightmost = i === nDoors - 1;
    const rOutTR = isRightmost ? Math.max(0.008, R - t - 0.0025) : 0.004;
    const rInTR = isRightmost ? Math.max(0.012, rOutTR - rail) : 0.014;
    const dOuter = doorRectXY(a, b, dy0, dy1, 0.004, rOutTR, 4);
    const dInner = doorRectXY(a + rail, b - rail, dy0 + rail, dy1 - rail, 0.014, rInTR, 4);

    parts.push(panelXY('doors', dOuter, zDoor0, doorT - 0.006));
    for (const k of range(dOuter.length)) {
      const kn = (k + 1) % dOuter.length;
      parts.push(panelXY('doors', [dOuter[k], dOuter[kn], dInner[kn], dInner[k]], zf - 0.006, 0.006));
    }

    // Small round brass knob near the top meeting stile, matching the reference photo.
    const lone = nDoors % 2 === 1 && i === nDoors - 1;
    const kx = i % 2 === 0 && !lone ? b - rail * 0.55 : a + rail * 0.55;
    const ky = dy1 - rail * 0.62;
    parts.push(...knob('metal', [kx, ky, zf + 0.0005], 0.0095));
  }

  // ── 2. Upper open divided cubby organiser for bath towels (yBaseTop .. h) ──
  const setbackX = clamp(R * 0.72, 0.045, 0.07);
  const xCub1 = x1 - setbackX;
  const zCub1 = z1 - clamp(d * 0.08, 0.02, 0.032);
  const dCub = zCub1 - z0;
  const zCubMid = (z0 + zCub1) / 2;
  const tc = 0.018;
  const cubbyH = h - yBaseTop;
  const rCub = clamp(Math.min((xCub1 - x0) * 0.12, cubbyH * 0.2), tc + 0.016, 0.058);

  const cubBackOutline: V2[] = [
    [x0 + tc - 0.002, yBaseTop - 0.002],
    [xCub1 - tc + 0.002, yBaseTop - 0.002],
    ...arc(xCub1 - rCub, h - rCub, rCub - tc + 0.002, rCub - tc + 0.002, 0, Math.PI / 2, 10),
    [x0 + tc - 0.002, h - tc + 0.002],
  ];

  parts.push(
    span('oak', [x0, x0 + tc], [yBaseTop - 0.002, h - tc + 0.002], [z0, zCub1], { bevel: 0.002, plan: false }),
    grainedTop('oak', x0, xCub1 - rCub + 0.006, h - tc, h, dCub, zCubMid, false),
    panelXY('oak', waterfallBendXY(xCub1 - rCub, h - rCub, rCub, rCub - tc, 16), z0, dCub, false),
    span('oak', [xCub1 - tc, xCub1], [yBaseTop - 0.006, h - rCub + 0.006], [z0, zCub1], { bevel: 0.002, plan: false }),
    panelXY('oak', dedupe(cubBackOutline), z0, 0.014, false),
  );

  const ix0 = x0 + tc;
  const ix1 = xCub1 - tc;
  const iy0 = yBaseTop;
  const iy1 = h - tc;
  const iz0 = z0 + 0.014;
  const iz1 = zCub1 - 0.004;
  const td = 0.015;

  const nCols = clamp(Math.round((ix1 - ix0) / 0.23), 2, 4);
  const nRows = clamp(Math.round((iy1 - iy0) / 0.19), 2, 4);
  const colW = (ix1 - ix0 - td * (nCols - 1)) / nCols;
  const rowH = (iy1 - iy0 - td * (nRows - 1)) / nRows;

  for (const rIdx of range(nRows - 1)) {
    const sy = iy0 + (rIdx + 1) * rowH + rIdx * td;
    parts.push(span('oak', [ix0 - 0.002, ix1 + 0.002], [sy, sy + td], [iz0, iz1], { bevel: 0.0015, plan: false }));
  }
  for (const cIdx of range(nCols - 1)) {
    const sx = ix0 + (cIdx + 1) * colW + cIdx * td;
    parts.push(span('oak', [sx, sx + td], [iy0 - 0.002, iy1 + 0.002], [iz0, iz1 - 0.002], { bevel: 0.0015, plan: false }));
  }

  // ── 3. Folded & rolled plush bath towels inside the cubbies ──
  const zMid = (iz0 + iz1) / 2;
  const tDepth = Math.max(0.08, iz1 - iz0 - 0.024);

  for (const rIdx of range(nRows)) {
    const cy0 = iy0 + rIdx * (rowH + td);
    const cy1 = cy0 + rowH;
    for (const cIdx of range(nCols)) {
      const cx0 = ix0 + cIdx * (colW + td);
      const cx1 = cx0 + colW;
      const xc = (cx0 + cx1) / 2;
      const cw = cx1 - cx0;

      if ((cIdx + rIdx) % 2 === 0) {
        // Neatly stacked folded bath towels.
        const tw = Math.max(0.06, cw - 0.026);
        const nStack = rowH >= 0.165 ? 3 : 2;
        const th = Math.min(0.036, (rowH - 0.026) / nStack);
        for (const k of range(nStack)) {
          const ty0 = cy0 + 0.0015 + k * (th + 0.002);
          const inset = k * 0.003;
          parts.push(
            span('towels', [xc - tw / 2 + inset, xc + tw / 2 - inset], [ty0, ty0 + th], [zMid - tDepth / 2, zMid + tDepth / 2], {
              bevel: Math.min(0.012, th * 0.38),
              plan: false,
            }),
          );
        }
      } else {
        // Spa-rolled bath towels oriented front-to-back (2 on the shelf + 1 nestled on top when room allows).
        const rr = Math.min(cw * 0.21, (rowH - 0.02) * 0.27, 0.042);
        const dx = rr + 0.003;
        const yBot = cy0 + rr + 0.0015;
        for (const s of [-1, 1]) {
          parts.push({ ...cyl('towels', [xc + s * dx, yBot, zMid], rr, tDepth, { segments: 18, plan: false }), rotation: [Math.PI / 2, 0, 0] });
        }
        const yTopRoll = yBot + rr * 1.72;
        if (yTopRoll + rr <= cy1 - 0.012) {
          parts.push({ ...cyl('towels', [xc, yTopRoll, zMid], rr * 0.96, tDepth, { segments: 18, plan: false }), rotation: [Math.PI / 2, 0, 0] });
        }
      }
    }
  }

  return parts;
}

const shoeTowelCabinet = defineItem({
  id: 'curved-shoe-towel-cubby-cabinet',
  name: 'Curved-waterfall shoe cabinet with towel cubbies',
  category: 'bathroom',
  type: 'storage',
  group: 'Hallway storage',
  wallSnap: true,
  resizable: { w: true, d: true, h: true },
  tags: [
    'shoe cabinet',
    'slippers',
    'house slippers',
    'towel storage',
    'bath towels',
    'cubby shelf',
    'curved cabinet',
    'waterfall edge',
    'oak',
    'entryway',
    'bedroom',
    'bathroom',
    'tủ giày',
    'dép đi trong nhà',
    'tủ khăn tắm',
    'tủ chia ô',
    'kệ khăn tắm',
  ],
  description:
    'A waist-height oak shoe cabinet with two pairs of indoor slippers in the open floor bay, inset shaker doors with brass knobs (including an open-door three-tier shoe storage option) and a smooth curved waterfall right side, topped by a divided cubby organiser stacked with plush bath towels.',
  defaultSize: { w: 0.8, d: 0.36, h: 1.36 },
  minSize: { w: 0.55, d: 0.28, h: 1.05 },
  maxSize: { w: 1.4, d: 0.55, h: 1.85 },
  price: { vnd: 5_400_000, estimate: true },
  slots: [
    matSlot('oak', 'Cabinet & cubbies', 'laminate-oak'),
    matSlot('doors', 'Cabinet doors', 'laminate-oak'),
    matSlot('metal', 'Knobs', 'metal-brass'),
    matSlot('towels', 'Bath towels', 'fabric-terry-white'),
  ],
  models: [
    {
      id: 'with-towels',
      name: 'With towels & slippers',
      slots: [SLIPPER_CREAM, SLIPPER_SAGE],
      props: (size) => floorIndoorSlippers(size),
    },
    {
      id: 'open-door',
      name: 'Open door, 3 shoe tiers',
      slots: [SLIPPER_CREAM, SLIPPER_SAGE, SHOE_TAN, SHOE_WHITE, SHOE_BLACK],
      reach: { front: 0.52 },
      build: (size) => buildShoeTowelCabinet(size, true),
      props: (size) => floorIndoorSlippers(size),
    },
    { id: 'empty', name: 'Empty cubbies', hide: ['towels'] },
  ],
  variants: [
    { id: 'oak-cream', name: 'Oak & cream doors', materials: { doors: 'laminate-cream' } },
    { id: 'light-oak', name: 'Light oak & oat towels', materials: { oak: 'wood-oak-light', doors: 'wood-oak-light', towels: 'fabric-boucle-oat' } },
    { id: 'oak-white', name: 'Oak & satin white doors', materials: { oak: 'wood-oak-light', doors: 'paint-satin-white' } },
    { id: 'oak-sage', name: 'Oak & sage green doors', materials: { doors: 'laminate-sage', towels: 'fabric-waffle-white' } },
    { id: 'all-sage', name: 'Sage green & oat', materials: { oak: 'laminate-sage', doors: 'laminate-sage', towels: 'fabric-boucle-oat' } },
    { id: 'cream-lacquer', name: 'Cream lacquer', materials: { oak: 'laminate-cream', doors: 'laminate-cream', towels: 'fabric-linen-sage' } },
    { id: 'walnut', name: 'Walnut & oat towels', materials: { oak: 'wood-walnut', doors: 'wood-walnut', towels: 'fabric-boucle-oat' } },
    { id: 'satin-white', name: 'Satin white', materials: { oak: 'paint-satin-white', doors: 'paint-satin-white', metal: 'metal-black-matte', towels: 'fabric-linen-sage' } },
  ],
  planDetail: ({ w, d, h }) => {
    const yBaseTop = clamp(h * 0.69, 0.7, 1.02);
    const R = clamp(Math.min(w * 0.13, yBaseTop * 0.12), 0.045, 0.095);
    const setbackX = clamp(R * 0.72, 0.045, 0.07);
    const zCub1 = d / 2 - clamp(d * 0.08, 0.02, 0.032);
    return [line([-w / 2, zCub1], [w / 2 - setbackX, zCub1]), line([w / 2 - setbackX, -d / 2], [w / 2 - setbackX, zCub1])];
  },
  build: (size) => buildShoeTowelCabinet(size, false),
});

// ───────────── 15. Horizontal sage watercolor hills wall painting ─────────────

const sstep = (e0: number, e1: number, x: number): number => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

function ih2(ix: number, iy: number, seed: number): number {
  let h = (Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iy | 0, 0x165667b1) ^ (seed | 0)) | 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function vnoise2(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const n00 = ih2(ix, iy, seed);
  const n10 = ih2(ix + 1, iy, seed);
  const n01 = ih2(ix, iy + 1, seed);
  const n11 = ih2(ix + 1, iy + 1, seed);
  return lerp(lerp(n00, n10, sx), lerp(n01, n11, sx), sy);
}

function fbm2(x: number, y: number, seed: number): number {
  return (
    0.57 * vnoise2(x, y, seed) +
    0.29 * vnoise2(x * 2.03 + 11.7, y * 2.03 + 5.3, seed + 37) +
    0.14 * vnoise2(x * 4.11 + 23.1, y * 4.11 + 17.9, seed + 73)
  );
}

const ART_PAD = 0.04;
const ART_SPAN = 1 - 2 * ART_PAD;

/**
 * Procedural cold-pressed watercolor & hand-torn deckle-paper layered sage hills artwork.
 * Rolled by half the tile (matching `paintings.pack.ts`) with a 4% clamped edge margin so an
 * unscaled `ART_SPAN × ART_SPAN` box stretched to `cw × ch` renders edge-to-edge with zero seams.
 */
function drawSageHillsWatercolor(ctx: CanvasRenderingContext2D, size: number): void {
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const half = size >> 1;
  const aa = 1.35 / (size * ART_SPAN);

  const U = new Float32Array(size);
  const Y1 = new Float32Array(size);
  const D1 = new Float32Array(size);
  const Y2G = new Float32Array(size);
  const Y2 = new Float32Array(size);
  const Y3 = new Float32Array(size);
  const D3 = new Float32Array(size);
  const Y4A = new Float32Array(size);
  const Y4BL = new Float32Array(size);
  const Y4B = new Float32Array(size);
  const Y5 = new Float32Array(size);
  const STREAK = new Float32Array(size);

  for (let x = 0; x < size; x++) {
    const u = clamp((x / size - ART_PAD) / ART_SPAN, 0, 1);
    U[x] = u;

    // 1. Backmost pale celadon ridge with hand-torn white fibrous deckle crest
    const tear1 = (fbm2(u * 26, 1.7, 101) - 0.5) * 0.011 + (vnoise2(u * 96, 3.1, 102) - 0.5) * 0.0042;
    Y1[x] = 0.352 - 0.034 * Math.exp(-(((u - 0.35) / 0.27) ** 2)) + 0.116 * u ** 1.85 + 0.006 * Math.sin(u * 9.2 + 0.5) + tear1;
    D1[x] = (0.0065 + 0.0055 * sstep(0.2, 0.85, u)) * (0.74 + 0.58 * fbm2(u * 38, 5.2, 103));

    // 2. Smooth mint-sage ridge + translucent apple-sage watercolor brush glaze above it
    const y2 = 0.458 + 0.068 * (1 - u) ** 2.3 - 0.007 * Math.sin(u * Math.PI) + (fbm2(u * 18, 7.3, 201) - 0.5) * 0.0035;
    Y2[x] = y2;
    const env2 =
      Math.max(0, Math.sin(clamp((u - 0.15) / 0.72, 0, 1) * Math.PI)) *
      (0.54 + 0.58 * Math.exp(-(((u - 0.68) / 0.14) ** 2)));
    Y2G[x] = y2 - env2 * (0.04 + 0.01 * (fbm2(u * 22, 9.1, 205) - 0.5));

    // 3. Warm oat-parchment olive S-wave with prominent white torn-paper deckle edge
    const tear3 = (fbm2(u * 29, 11.4, 301) - 0.5) * 0.009 + (vnoise2(u * 105, 13.7, 302) - 0.5) * 0.0036;
    Y3[x] =
      0.516 -
      0.016 * Math.exp(-(((u - 0.1) / 0.095) ** 2)) +
      0.008 * Math.exp(-(((u - 0.28) / 0.1) ** 2)) -
      0.012 * Math.exp(-(((u - 0.51) / 0.12) ** 2)) +
      0.092 * (Math.max(0, u - 0.45) / 0.55) ** 1.52 +
      tear3;
    D3[x] = (0.006 + 0.0052 * sstep(0.06, 0.36, u)) * (0.72 + 0.62 * fbm2(u * 40, 14.8, 303));

    // 4a. Lower-left muted olive-khaki diagonal torn paper fold
    Y4A[x] = 0.688 - 0.22 * u + 0.007 * Math.sin(u * 14) + (fbm2(u * 32, 16.1, 401) - 0.5) * 0.0085;

    // 4b. Lush mid-ground botanical moss hill + upper wet chartreuse-moss watercolor bloom
    const y4b =
      0.588 +
      0.246 * Math.max(0, 1 - u / 0.55) ** 2.15 +
      (0.014 * Math.max(0, u - 0.65)) / 0.35 +
      (fbm2(u * 22, 19.3, 411) - 0.5) * 0.0042;
    Y4B[x] = y4b;
    const env4 =
      Math.max(0, Math.sin(clamp((u - 0.36) / 0.47, 0, 1) * Math.PI)) *
      (0.46 + 0.68 * Math.exp(-(((u - 0.73) / 0.095) ** 2)));
    Y4BL[x] = y4b - env4 * (0.025 + 0.006 * (fbm2(u * 28, 21.7, 415) - 0.5));

    // 5. Foreground deep botanical forest-sage dome
    Y5[x] =
      0.678 +
      0.184 * Math.max(0, 1 - u / 0.68) ** 1.95 +
      0.016 * (Math.max(0, u - 0.68) / 0.32) ** 1.6 +
      (fbm2(u * 16, 25.4, 501) - 0.5) * 0.0035;

    // Vertical wet watercolor brush-wash modulation across x
    STREAK[x] =
      (fbm2(u * 19, 31.2, 601) - 0.5) * 0.9 +
      0.38 * Math.exp(-(((u - 0.72) / 0.065) ** 2)) -
      0.18 * Math.exp(-(((u - 0.63) / 0.04) ** 2));
  }

  for (let y = 0; y < size; y++) {
    const v = clamp((y / size - ART_PAD) / ART_SPAN, 0, 1);
    const ty = (y + half) % size;
    for (let x = 0; x < size; x++) {
      const u = U[x];
      const tx = (x + half) % size;

      // Cold-pressed cotton paper tooth & broad watercolor granulation
      const tooth = vnoise2(u * 155, v * 105, 701) - 0.5;
      const cloud = fbm2(u * 7.5, v * 6.2, 709) - 0.5;
      const brushV = vnoise2(u * 36, v * 6.5, 719) - 0.5;

      // Base warm creamy off-white watercolor paper sky (#fafaf6)
      let r = 250.5 - v * 3.5 + tooth * 3.2 + cloud * 2.2;
      let g = 250.5 - v * 3.2 + tooth * 3.2 + cloud * 2.2;
      let b = 246.0 - v * 4.2 + tooth * 3.0 + cloud * 2.4;

      // Subtle lifted-paper shadow cast by Layer 1 onto the sky
      const y1 = Y1[x];
      if (v > y1 - 0.015 && v < y1 + aa) {
        const sh = sstep(y1 - 0.015, y1, v) * (1 - sstep(y1 - aa, y1 + aa, v));
        r -= sh * 14;
        g -= sh * 13;
        b -= sh * 13;
      }

      // Layer 1: Pale misty-celadon watercolor ridge + raw white torn-paper deckle crest
      if (v > y1 - aa) {
        const cov = sstep(y1 - aa, y1 + aa, v);
        const d1 = D1[x];
        const intoWash = sstep(y1 + d1 * 0.48, y1 + d1 * 1.4, v);
        const depth1 = clamp((v - y1) / 0.2, 0, 1);
        const wr = lerp(215, 198, u * 0.55 + depth1 * 0.45) + cloud * 10 + tooth * 4.8;
        const wg = lerp(226, 213, u * 0.5 + depth1 * 0.5) + cloud * 9 + tooth * 4.5;
        const wb = lerp(203, 185, u * 0.55 + depth1 * 0.45) + cloud * 10 + tooth * 4.8;
        const lr = lerp(252.0 + tooth * 2.5, wr, intoWash);
        const lg = lerp(252.5 + tooth * 2.5, wg, intoWash);
        const lb = lerp(249.0 + tooth * 2.5, wb, intoWash);
        r = lerp(r, lr, cov);
        g = lerp(g, lg, cov);
        b = lerp(b, lb, cov);
      }

      // Layer 2a: Translucent pale spring-apple watercolor brush halo
      const y2g = Y2G[x];
      const y2 = Y2[x];
      if (y2g < y2 - 0.001 && v > y2g - aa) {
        const cov = sstep(y2g - aa, y2g + aa * 1.4, v);
        const rim = Math.exp(-(((v - y2g - 0.002) / 0.004) ** 2)) * 0.24;
        const alpha = cov * clamp(0.56 + rim + cloud * 0.12, 0, 0.78);
        const gr = 179 - rim * 20 + cloud * 8 + tooth * 4;
        const gg = 211 - rim * 11 + cloud * 7 + tooth * 4;
        const gb = 162 - rim * 20 + cloud * 8 + tooth * 4;
        r = lerp(r, gr, alpha);
        g = lerp(g, gg, alpha);
        b = lerp(b, gb, alpha);
      }

      // Layer 2b: Smooth mint-sage watercolor ridge
      if (v > y2 - aa) {
        const cov = sstep(y2 - aa, y2 + aa, v);
        const rim2 = Math.exp(-(((v - y2 - 0.0018) / 0.0032) ** 2));
        const midPool = Math.exp(-(((u - 0.66) / 0.2) ** 2));
        const lr = lerp(175, 152, midPool * 0.78) - rim2 * 13 + cloud * 9 + brushV * 5.5 + tooth * 4.5;
        const lg = lerp(203, 187, midPool * 0.72) - rim2 * 9 + cloud * 8 + brushV * 5 + tooth * 4.2;
        const lb = lerp(164, 143, midPool * 0.78) - rim2 * 13 + cloud * 9 + brushV * 5.5 + tooth * 4.5;
        r = lerp(r, lr, cov);
        g = lerp(g, lg, cov);
        b = lerp(b, lb, cov);
      }

      // Overlap drop shadow cast by Layer 3's torn deckle onto Layer 2
      const y3 = Y3[x];
      if (v > y3 - 0.013 && v < y3 + aa) {
        const sh = sstep(y3 - 0.013, y3, v) * (1 - sstep(y3 - aa, y3 + aa, v));
        r -= sh * 19;
        g -= sh * 17;
        b -= sh * 17;
      }

      // Layer 3: Warm oat-parchment olive S-wave + crisp white hand-torn deckle crest
      if (v > y3 - aa) {
        const cov = sstep(y3 - aa, y3 + aa, v);
        const d3 = D3[x];
        const intoWash = sstep(y3 + d3 * 0.48, y3 + d3 * 1.35, v);
        const depth3 = clamp((v - y3) / 0.18, 0, 1);
        const crestShade = Math.exp(-(((v - y3 - d3 * 1.5) / 0.018) ** 2)) * sstep(0.15, 0.55, u) * (1 - sstep(0.65, 0.95, u));
        const wr = lerp(196, 173, u * 0.42 + depth3 * 0.36) - crestShade * 14 + cloud * 10 + brushV * 5.5 + tooth * 4.8;
        const wg = lerp(203, 184, u * 0.4 + depth3 * 0.36) - crestShade * 12 + cloud * 9 + brushV * 5 + tooth * 4.5;
        const wb = lerp(172, 151, u * 0.44 + depth3 * 0.36) - crestShade * 14 + cloud * 10 + brushV * 5.5 + tooth * 4.8;
        const lr = lerp(251.0 + tooth * 2.5, wr, intoWash);
        const lg = lerp(251.5 + tooth * 2.5, wg, intoWash);
        const lb = lerp(246.5 + tooth * 2.5, wb, intoWash);
        r = lerp(r, lr, cov);
        g = lerp(g, lg, cov);
        b = lerp(b, lb, cov);
      }

      // Layer 4a: Lower-left muted olive-khaki diagonal torn fold
      const y4a = Y4A[x];
      if (u < 0.46 && v > y4a - 0.009) {
        if (v < y4a + aa) {
          const sh = sstep(y4a - 0.009, y4a, v) * (1 - sstep(y4a - aa, y4a + aa, v));
          r -= sh * 18;
          g -= sh * 17;
          b -= sh * 17;
        }
        if (v > y4a - aa) {
          const cov = sstep(y4a - aa, y4a + aa, v);
          const tearRim = sstep(y4a, y4a + 0.005, v);
          const wr = lerp(151, 132, clamp((v - y4a) / 0.16, 0, 1) * 0.6 + u * 0.7) + cloud * 9 + tooth * 4.8;
          const wg = lerp(164, 148, clamp((v - y4a) / 0.16, 0, 1) * 0.6 + u * 0.7) + cloud * 8.5 + tooth * 4.5;
          const wb = lerp(129, 114, clamp((v - y4a) / 0.16, 0, 1) * 0.6 + u * 0.7) + cloud * 9 + tooth * 4.8;
          r = lerp(r, lerp(222, wr, tearRim), cov);
          g = lerp(g, lerp(226, wg, tearRim), cov);
          b = lerp(b, lerp(206, wb, tearRim), cov);
        }
      }

      // Layer 4b bloom: Fresh wet chartreuse-moss watercolor bloom above Layer 4b
      const y4bl = Y4BL[x];
      const y4b = Y4B[x];
      if (y4bl < y4b - 0.001 && v > y4bl - aa) {
        const cov = sstep(y4bl - aa, y4bl + aa * 1.3, v);
        const rim = Math.exp(-(((v - y4bl - 0.0018) / 0.0035) ** 2)) * 0.25;
        const alpha = cov * clamp(0.62 + rim + cloud * 0.1, 0, 0.82);
        const br = 128 - rim * 16 + cloud * 8 + tooth * 4;
        const bg = 171 - rim * 10 + cloud * 7 + tooth * 4;
        const bb = 104 - rim * 16 + cloud * 8 + tooth * 4;
        r = lerp(r, br, alpha);
        g = lerp(g, bg, alpha);
        b = lerp(b, bb, alpha);
      }

      // Layer 4b: Lush mid-ground botanical moss-green hill
      if (v > y4b - aa) {
        const cov = sstep(y4b - aa, y4b + aa, v);
        const rim4 = Math.exp(-(((v - y4b - 0.0016) / 0.003) ** 2));
        const strk = STREAK[x];
        const lr = lerp(116, 98, sstep(0.15, 0.78, u)) - strk * 18 - rim4 * 13 + cloud * 10 + brushV * 6 + tooth * 5;
        const lg = lerp(150, 134, sstep(0.15, 0.78, u)) - strk * 15 - rim4 * 10 + cloud * 9 + brushV * 5.5 + tooth * 4.8;
        const lb = lerp(97, 83, sstep(0.15, 0.78, u)) - strk * 16 - rim4 * 13 + cloud * 10 + brushV * 6 + tooth * 5;
        r = lerp(r, lr, cov);
        g = lerp(g, lg, cov);
        b = lerp(b, lb, cov);
      }

      // Subtle translucent corner overlap on the far right crest of Layer 4b
      if (u > 0.89 && v > y4b && v < y5Ref(U[x], Y5[x])) {
        const rw = sstep(0.9, 0.99, u) * (1 - sstep(y4b + 0.02, y4b + 0.085, v)) * 0.22;
        r = lerp(r, 162, rw);
        g = lerp(g, 184, rw);
        b = lerp(b, 146, rw);
      }

      // Layer 5: Foreground deep botanical forest-sage dome with vertical wet-wash brush streaks
      const y5 = Y5[x];
      if (v > y5 - aa) {
        const cov = sstep(y5 - aa, y5 + aa, v);
        const depth5 = clamp((v - y5) / Math.max(0.08, 1 - y5), 0, 1);
        const rim5 = Math.exp(-(((v - y5 - 0.0018) / 0.0035) ** 2));
        const strk = STREAK[x];
        const leftShade = (1 - sstep(0.0, 0.38, u)) * 0.48;
        const dryLift = Math.max(0, vnoise2(u * 48 + 3.1, v * 11 + 8.4, 809) - 0.68) * 24 * sstep(0.25, 0.85, depth5);
        const lr =
          lerp(86, 50, depth5 * 0.78 + leftShade * 0.34) -
          strk * 15 -
          rim5 * 10 +
          dryLift * 0.9 +
          cloud * 9.5 +
          brushV * 6.5 +
          tooth * 5.2;
        const lg =
          lerp(124, 85, depth5 * 0.75 + leftShade * 0.3) -
          strk * 13 -
          rim5 * 8 +
          dryLift +
          cloud * 8.5 +
          brushV * 6.0 +
          tooth * 5.0;
        const lb =
          lerp(75, 45, depth5 * 0.78 + leftShade * 0.34) -
          strk * 14 -
          rim5 * 10 +
          dryLift * 0.85 +
          cloud * 9.5 +
          brushV * 6.5 +
          tooth * 5.2;
        r = lerp(r, lr, cov);
        g = lerp(g, lg, cov);
        b = lerp(b, lb, cov);
      }

      const idx = (ty * size + tx) * 4;
      data[idx] = clamp(Math.round(r), 0, 255);
      data[idx + 1] = clamp(Math.round(g), 0, 255);
      data[idx + 2] = clamp(Math.round(b), 0, 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

const y5Ref = (_u: number, y5: number): number => y5;

/**
 * Procedural warm mid-century earth-tone geometric abstract art print (olive-umber hill, caramel
 * stripes, sweeping parchment arch, terracotta-sand triangle, dark walnut & espresso crescents).
 * Rolled by half the tile with a 4% clamped edge margin so an unscaled `ART_SPAN × ART_SPAN` box
 * stretched to `cw × ch` renders edge-to-edge with zero seams.
 */
function drawEarthToneGeometricArt(ctx: CanvasRenderingContext2D, size: number): void {
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const half = size >> 1;
  const aa = 1.4 / (size * ART_SPAN);

  const blend = (dst: [number, number, number], src: [number, number, number], a: number) => {
    dst[0] = lerp(dst[0], src[0], a);
    dst[1] = lerp(dst[1], src[1], a);
    dst[2] = lerp(dst[2], src[2], a);
  };

  for (let y = 0; y < size; y++) {
    const v = clamp((y / size - ART_PAD) / ART_SPAN, 0, 1);
    const ty = (y + half) % size;
    for (let x = 0; x < size; x++) {
      const u = clamp((x / size - ART_PAD) / ART_SPAN, 0, 1);
      const tx = (x + half) % size;

      // Subtle matte gouache mottling and warm cotton rag paper tooth.
      const tooth = vnoise2(u * 145, v * 110, 811) - 0.5;
      const mottle = fbm2(u * 6.5, v * 5.2, 823) - 0.5;
      const grain = fbm2(u * 18, v * 14, 839) - 0.5;

      // 1. Base grid fields divided along u1 = 0.31, u2 = 0.56, u3 = 0.945 and equator vH = 0.62.
      const c: [number, number, number] = [225, 212, 199]; // pale warm ivory-cream
      const belowEq = sstep(0.62 - aa, 0.62 + aa, v);
      const rightOfU1 = sstep(0.31 - aa, 0.31 + aa, u);
      const rightOfU2 = sstep(0.56 - aa, 0.56 + aa, u);
      const rightOfU3 = sstep(0.945 - aa, 0.945 + aa, u);

      // Upper-left block (u < 0.31, v < 0.62): muted warm taupe-beige + curved vertical caramel band.
      const inUpperLeft = (1 - rightOfU1) * (1 - belowEq);
      if (inUpperLeft > 0) {
        blend(c, [205, 183, 160], inUpperLeft);
        const uRibbon = 0.172 + 0.18 * Math.max(0, (v - 0.14) / 0.48) ** 2.1;
        const inRibbon = sstep(uRibbon - aa, uRibbon + aa, u) * inUpperLeft;
        blend(c, [189, 149, 111], inRibbon);
      }

      // Upper-right background (0.56 <= u < 0.945, v < 0.62): slightly warmer parchment.
      blend(c, [223, 209, 194], rightOfU2 * (1 - rightOfU3) * (1 - belowEq));

      // Lower-left caramel block (0.31 <= u < 0.56, v >= 0.62).
      blend(c, [192, 148, 109], rightOfU1 * (1 - rightOfU2) * belowEq);

      // Lower-right soft warm taupe-greige sweep (0.56 <= u < 0.945, v >= 0.62).
      const inLowerRight = rightOfU2 * (1 - rightOfU3) * belowEq;
      if (inLowerRight > 0) {
        blend(c, [207, 190, 173], inLowerRight);
        // Soft pale cream highlight corner below the horizon on the far right.
        const hiCurve = 0.62 + 0.34 * clamp((u - 0.68) / 0.27, 0, 1) ** 1.35;
        const inHi = (1 - sstep(hiCurve - aa * 2, hiCurve + aa * 2, v)) * sstep(0.68 - aa, 0.68 + aa, u) * inLowerRight;
        blend(c, [224, 211, 198], inHi);
      }

      // Far-right narrow vertical strip (u >= 0.945): pale sand top, lighter ivory bottom.
      if (rightOfU3 > 0) {
        blend(c, [214, 197, 179], rightOfU3 * (1 - belowEq));
        blend(c, [229, 217, 204], rightOfU3 * belowEq);
      }

      // 2. Central large sweeping dome/arch (v <= 0.62): warm sand left of u2, pale cream right of u2.
      if (v < 0.62 + aa) {
        const du = (u - 0.66) / 0.255;
        const dv = (v - 0.415) / 0.375;
        const dDome = Math.hypot(du, dv);
        const inDome = (1 - sstep(1 - aa * 3.2, 1 + aa * 3.2, dDome)) * (1 - belowEq);
        if (inDome > 0) {
          blend(c, [202, 175, 147], inDome * (1 - rightOfU2));
          blend(c, [218, 200, 181], inDome * rightOfU2 * (1 - rightOfU3));
        }
      }

      // 3. Crisp right-center warm terracotta-sand triangle (flat base on v = 0.62, diagonal rising right).
      if (v < 0.62 + aa && u > 0.48 && u < 0.95) {
        const yDiag = 0.62 - 1.46 * (u - 0.505);
        const inTri = sstep(yDiag - aa * 1.4, yDiag + aa * 1.4, v) * (1 - belowEq) * (1 - rightOfU3);
        blend(c, [204, 165, 128], inTri);
      }

      // 4. Upper-right deep walnut-umber crescent (sweeping from (0.745, 0) down to (0.945, 0.62)).
      if (v < 0.62 + aa && u > 0.72) {
        const uCresc = 0.745 + 0.200 * clamp(v / 0.62, 0, 1) ** 1.42;
        const inCresc = sstep(uCresc - aa, uCresc + aa, u) * (1 - rightOfU3) * (1 - belowEq);
        if (inCresc > 0) {
          blend(c, [104 + mottle * 14, 77 + mottle * 11, 52 + mottle * 8], inCresc);
        }
      }

      // 5. Bottom-left deep olive-umber rounded hill (u <= 0.31, curving from (0, 0.20) to (0.31, 0.57)).
      if (u < 0.31 + aa) {
        const yHill = 0.20 + 0.37 * clamp(u / 0.31, 0, 1) ** 1.72;
        const inHill = sstep(yHill - aa, yHill + aa, v) * (1 - rightOfU1);
        if (inHill > 0) {
          blend(c, [94 + mottle * 16, 75 + mottle * 13, 45 + mottle * 9], inHill);
        }
      }

      // Subtle translucent continuation fold curving from (0.31, 0.57) toward (0.42, 0.62).
      if (u >= 0.29 && u <= 0.44 && v >= 0.45 && v <= 0.63) {
        const yFold = 0.57 + 0.05 * clamp((u - 0.31) / 0.11, 0, 1) ** 0.85;
        const foldGlow = Math.exp(-(((v - yFold) / 0.004) ** 2)) * rightOfU1 * (1 - belowEq);
        blend(c, [238, 229, 219], foldGlow * 0.45);
      }

      // 6. Lower-center deep espresso leaf/crescent (starting sharply at (0.42, 0.62) down to bottom edge).
      if (v > 0.62 - aa && u > 0.41 && u < 0.79) {
        const t = clamp((v - 0.62) / 0.38, 0, 1);
        const uL = 0.42 + 0.115 * t ** 0.84;
        const uR = 0.42 + 0.35 * t ** 0.58;
        const inLeaf = sstep(uL - aa, uL + aa, u) * (1 - sstep(uR - aa, uR + aa, u)) * belowEq;
        if (inLeaf > 0) {
          blend(c, [64 + mottle * 12, 46 + mottle * 9, 30 + mottle * 7], inLeaf);
        }
      }

      // Paper tooth & subtle tactile painterly finish across the whole print.
      const delta = tooth * 4.5 + mottle * 5.0 + grain * 2.5;
      const idx = (ty * size + tx) * 4;
      data[idx] = clamp(Math.round(c[0] + delta), 0, 255);
      data[idx + 1] = clamp(Math.round(c[1] + delta * 0.95), 0, 255);
      data[idx + 2] = clamp(Math.round(c[2] + delta * 0.88), 0, 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Procedural textured plaster & sand coastal ocean wave painting:
 * cool misty grey-white top seafoam band, sculptural thick white impasto breaking wave crest with
 * brushed caramel-umber water curls and cast relief shadow, wet amber sand wash and fine-grained
 * warm oatmeal quartz sand beach below.
 */
function drawCoastalWaveImpastoArt(ctx: CanvasRenderingContext2D, size: number): void {
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const half = size >> 1;

  // Piecewise linear + smoothstep curve helper through [u, v] control knots.
  const sampleCurve = (u: number, knots: readonly V2[]): number => {
    if (u <= knots[0][0]) return knots[0][1];
    for (let i = 0; i < knots.length - 1; i++) {
      const [u0, v0] = knots[i];
      const [u1, v1] = knots[i + 1];
      if (u <= u1) {
        const t = (u - u0) / Math.max(1e-6, u1 - u0);
        const st = t * t * (3 - 2 * t);
        return lerp(v0, v1, st);
      }
    }
    return knots[knots.length - 1][1];
  };

  const crestKnots: readonly V2[] = [
    [0.0, 0.235],
    [0.14, 0.262],
    [0.3, 0.222],
    [0.45, 0.232],
    [0.62, 0.184],
    [0.77, 0.235],
    [0.88, 0.205],
    [1.0, 0.242],
  ];
  const foamKnots: readonly V2[] = [
    [0.0, 0.545],
    [0.07, 0.572],
    [0.18, 0.512],
    [0.31, 0.525],
    [0.45, 0.405],
    [0.54, 0.422],
    [0.64, 0.378],
    [0.78, 0.434],
    [0.9, 0.388],
    [1.0, 0.402],
  ];

  // Precompute crest and foam y-profiles per column for fast inner loop.
  const yCrestArr = new Float32Array(size);
  const yFoamArr = new Float32Array(size);
  for (let x = 0; x < size; x++) {
    const u = clamp((x / size - ART_PAD) / ART_SPAN, 0, 1);
    const cTurb = (fbm2(u * 13, 2.3, 911) - 0.5) * 0.042 + (fbm2(u * 30, 5.1, 919) - 0.5) * 0.014;
    const fTurb = (fbm2(u * 11, 7.4, 929) - 0.5) * 0.048 + (fbm2(u * 26, 3.7, 937) - 0.5) * 0.016;
    yCrestArr[x] = sampleCurve(u, crestKnots) + cTurb;
    yFoamArr[x] = Math.max(yCrestArr[x] + 0.09, sampleCurve(u, foamKnots) + fTurb);
  }

  for (let y = 0; y < size; y++) {
    const v = clamp((y / size - ART_PAD) / ART_SPAN, 0, 1);
    const ty = (y + half) % size;
    for (let x = 0; x < size; x++) {
      const u = clamp((x / size - ART_PAD) / ART_SPAN, 0, 1);
      const tx = (x + half) % size;

      const yCrest = yCrestArr[x];
      const yFoam = yFoamArr[x];

      let r = 216;
      let g = 194;
      let b = 166;

      if (v < yCrest) {
        // 1. Upper misty slate-grey & chalky white impasto seafoam band with crisp plaster relief.
        const topDepth = clamp(v / Math.max(0.08, yCrest), 0, 1);
        const mistMask = (1 - sstep(0.0, 0.62, topDepth)) * (0.55 + 0.45 * fbm2(u * 10, v * 14, 941));
        const h1 = fbm2(u * 16, v * 26, 943) * 0.58 + fbm2(u * 44, v * 58, 945) * 0.42;
        const h2 = fbm2((u - 0.011) * 16, (v - 0.014) * 26, 943) * 0.58 + fbm2((u - 0.011) * 44, (v - 0.014) * 58, 945) * 0.42;
        const relief = (h1 - h2) * 240;
        const coarse = (vnoise2(u * 115, v * 135, 947) - 0.5) * 30;
        // Bright raised white crest lip right above yCrest.
        const lipBoost = sstep(yCrest - 0.024, yCrest - 0.003, v) * 18;
        const baseR = lerp(230, 114, mistMask * 0.88);
        const baseG = lerp(230, 120, mistMask * 0.88);
        const baseB = lerp(229, 127, mistMask * 0.85);
        r = baseR + relief + coarse + lipBoost;
        g = baseG + relief * 0.98 + coarse + lipBoost;
        b = baseB + relief * 0.96 + coarse + lipBoost;
      } else if (v < yFoam) {
        // 2. Sculptural breaking white impasto wave with brushed caramel-umber water streaks peeking through.
        const bandH = Math.max(0.08, yFoam - yCrest);
        const tWave = clamp((v - yCrest) / bandH, 0, 1);
        // Sweeping curved impasto ridge height & bold top-left directional relief lighting.
        const warpU = u * 13 + Math.sin(v * 18 + u * 6) * 0.48;
        const warpV = v * 22 + Math.cos(u * 11) * 0.38;
        const h1 = fbm2(warpU, warpV, 951) * 0.56 + fbm2(u * 34, v * 46, 953) * 0.44;
        const h2 = fbm2(warpU - 0.16, warpV - 0.21, 951) * 0.56 + fbm2((u - 0.010) * 34, (v - 0.013) * 46, 953) * 0.44;
        const relief = (h1 - h2) * 255;

        // Brushed amber-caramel under-curl streaks strongest in the upper ~62% of the breaking wave.
        const streak = fbm2(u * 34 - v * 15, v * 11 + u * 5, 955);
        const brownZone =
          (1 - sstep(0.16, 0.78, tWave)) *
          sstep(0.28, 0.70, fbm2(u * 7.5 + 1.2, v * 6.5, 957) * 0.7 + streak * 0.45);
        // Thick lacy white foam ribbons & solid bottom scalloped cushion.
        const bottomFoam = sstep(0.56, 0.88, tWave);
        const foamMask = clamp(1 - brownZone * (1 - bottomFoam * 0.92), 0, 1);

        // Caramel brushed water colors vs creamy white impasto plaster.
        const brR = 140 + (streak - 0.5) * 56 + relief * 0.55;
        const brG = 95 + (streak - 0.5) * 44 + relief * 0.48;
        const brB = 54 + (streak - 0.5) * 30 + relief * 0.38;

        const fmR = 238 + relief * 0.85;
        const fmG = 234 + relief * 0.82;
        const fmB = 227 + relief * 0.78;

        r = lerp(brR, fmR, foamMask);
        g = lerp(brG, fmG, foamMask);
        b = lerp(brB, fmB, foamMask);

        // Deep sculpted shadow crease tucked right under yCrest + sunlit rim along yFoam.
        const underCrestShadow = (1 - sstep(0.0, 0.020, v - yCrest)) * 0.40;
        const foamLip = sstep(yFoam - 0.016, yFoam - 0.002, v) * 16;
        r = r * (1 - underCrestShadow) + foamLip;
        g = g * (1 - underCrestShadow * 1.04) + foamLip * 0.96;
        b = b * (1 - underCrestShadow * 1.08) + foamLip * 0.92;
      } else {
        // 3. Wet caramel-amber brushed sand transitioning into warm toasted coarse-grained beach sand.
        const dSand = v - yFoam;
        // Soft vertical wet runoff brush streaks directly below the foam line.
        const wetStreak = fbm2(u * 26, v * 4.5, 961) - 0.5;
        const sandVar = fbm2(u * 7, v * 7, 963) - 0.5;
        // Wet-to-dry gradient: rich wet amber near the foam, transitioning to warm toasted quartz sand below.
        const dryT = sstep(0.14, 0.40 + sandVar * 0.09, dSand);

        // Tactile medium + fine quartz sand-grain stipple with top-left micro-relief shading.
        const g1 = vnoise2(u * 135, v * 165, 967) * 0.55 + vnoise2(u * 240, v * 280, 971) * 0.45;
        const g2 = vnoise2((u - 0.005) * 135, (v - 0.006) * 165, 967) * 0.55 + vnoise2((u - 0.003) * 240, (v - 0.0035) * 280, 971) * 0.45;
        const grainShade = (g1 - g2) * lerp(28, 72, dryT) + (g1 - 0.5) * lerp(14, 34, dryT);

        // Wet caramel-amber sand vs warm toasted beige-sand beach.
        const wetR = 144 + wetStreak * 30 + sandVar * 14;
        const wetG = 93 + wetStreak * 22 + sandVar * 11;
        const wetB = 46 + wetStreak * 14 + sandVar * 8;

        const dryR = lerp(190, 204, sstep(0.35, 0.95, v)) + sandVar * 12;
        const dryG = lerp(160, 177, sstep(0.35, 0.95, v)) + sandVar * 11;
        const dryB = lerp(128, 146, sstep(0.35, 0.95, v)) + sandVar * 9;

        r = lerp(wetR, dryR, dryT) + grainShade;
        g = lerp(wetG, dryG, dryT) + grainShade * 0.94;
        b = lerp(wetB, dryB, dryT) + grainShade * 0.86;

        // Crisp soft cast drop shadow directly beneath the thick 3D plaster foam lip.
        const castShadow = (1 - sstep(0.0, 0.036, dSand)) * 0.34;
        r *= 1 - castShadow;
        g *= 1 - castShadow * 1.04;
        b *= 1 - castShadow * 1.1;
      }

      const idx = (ty * size + tx) * 4;
      data[idx] = clamp(Math.round(r), 0, 255);
      data[idx + 1] = clamp(Math.round(g), 0, 255);
      data[idx + 2] = clamp(Math.round(b), 0, 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Seamless warm toasted oat-beige woven linen / fine grasscloth plaster wallcovering pattern.
 * Uses periodic noise & periodic warp/weft slub threads so large walls tile with zero seams.
 */
function drawWovenOatLinenWall(ctx: CanvasRenderingContext2D, size: number): void {
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const pnoise = (x: number, y: number, period: number, seed: number): number => {
    const gx = x * period;
    const gy = y * period;
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    const fx = gx - ix;
    const fy = gy - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const x0 = ((ix % period) + period) % period;
    const x1 = (x0 + 1) % period;
    const y0 = ((iy % period) + period) % period;
    const y1 = (y0 + 1) % period;
    const n00 = ih2(x0, y0, seed);
    const n10 = ih2(x1, y0, seed);
    const n01 = ih2(x0, y1, seed);
    const n11 = ih2(x1, y1, seed);
    return lerp(lerp(n00, n10, sx), lerp(n01, n11, sx), sy);
  };

  // Precompute per-column & per-row linen thread shade variation (periodic across the tile).
  const warpThread = new Float32Array(size);
  const weftThread = new Float32Array(size);
  const threads = 64;
  for (let i = 0; i < size; i++) {
    const t = (i / size) * threads;
    const idx = Math.floor(t) % threads;
    const frac = t - Math.floor(t);
    const rib = Math.sin(frac * Math.PI); // raised thread crown
    warpThread[i] = (ih2(idx, 13, 911) - 0.5) * 0.7 + (rib - 0.5) * 0.42;
    weftThread[i] = (ih2(29, idx, 919) - 0.5) * 0.8 + (rib - 0.5) * 0.48;
  }

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const wt = weftThread[y];
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const wp = warpThread[x];

      // Broad soft organic tonal clouding (warm sand plaster / woven fabric variation).
      const cloud =
        (pnoise(u, v, 4, 929) - 0.5) * 0.55 +
        (pnoise(u, v, 8, 937) - 0.5) * 0.30 +
        (pnoise(u, v, 16, 941) - 0.5) * 0.15;

      // Subtle elongated linen slubs (slightly stronger vertical & horizontal micro-fibers).
      const slubH = (pnoise(u, v * 3, 24, 953) - 0.5) * 0.65;
      const slubV = (pnoise(u * 3, v, 24, 967) - 0.5) * 0.55;
      const fine = (pnoise(u, v, 48, 977) - 0.5) * 0.5;

      // Natural warm oat-beige sand base matching the reference wall (#bda78e).
      const weave = wt * 5.2 + wp * 4.4 + slubH * 4.8 + slubV * 4.2 + fine * 3.8;
      const warmShift = cloud * 13.5;

      const idx = (y * size + x) * 4;
      data[idx] = clamp(Math.round(189 + warmShift + weave), 0, 255);
      data[idx + 1] = clamp(Math.round(167 + warmShift * 0.94 + weave * 0.93), 0, 255);
      data[idx + 2] = clamp(Math.round(142 + warmShift * 0.86 + weave * 0.85), 0, 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** Seamless fine woven natural rattan/jute drawer texture (#c7a37e warm sandy caramel). */
function drawWovenRattanFine(ctx: CanvasRenderingContext2D, size: number): void {
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const cellsN = 32;
  for (let y = 0; y < size; y++) {
    const gy = (y / size) * cellsN;
    const iy = Math.floor(gy);
    const fy = gy - iy;
    const rowTone = (ih2(11, iy % cellsN, 1013) - 0.5) * 18;
    for (let x = 0; x < size; x++) {
      const gx = (x / size) * cellsN;
      const ix = Math.floor(gx);
      const fx = gx - ix;
      const colTone = (ih2(ix % cellsN, 23, 1019) - 0.5) * 14;
      const over = (ix + iy) % 2 === 0;
      const crown = over ? Math.sin(fx * Math.PI) : Math.sin(fy * Math.PI);
      const cross = over ? Math.sin(fy * Math.PI) : Math.sin(fx * Math.PI);
      const strand = (crown - 0.5) * 34 + (cross - 0.5) * 12;
      const fiber = (ih2(x >> 1, y >> 1, 1031) - 0.5) * 14;
      const d = strand + (over ? rowTone : colTone) * 0.9 + fiber;
      const idx = (y * size + x) * 4;
      data[idx] = clamp(Math.round(182 + d), 0, 255);
      data[idx + 1] = clamp(Math.round(143 + d * 0.88), 0, 255);
      data[idx + 2] = clamp(Math.round(106 + d * 0.74), 0, 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** Vertical hand-glazed dusty sage & warm off-white ceramic stripes for the bottle vase. */
function drawSageCeramicStripes(ctx: CanvasRenderingContext2D, size: number): void {
  const stripes = 4; // 4 sage + 4 off-white per tile (~12–14 stripes around the vase belly)
  const step = size / (stripes * 2);
  ctx.fillStyle = '#f1eee7';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < stripes; i++) {
    const x0 = i * step * 2;
    const g = ctx.createLinearGradient(x0, 0, x0 + step, 0);
    g.addColorStop(0, '#728277');
    g.addColorStop(0.18, '#627367');
    g.addColorStop(0.82, '#657569');
    g.addColorStop(1, '#79887d');
    ctx.fillStyle = g;
    ctx.fillRect(x0, 0, step * 0.96, size);
  }
}

/** Soft misty dusty-blush & warm taupe painterly gradient for the tabletop photo frame. */
function drawWarmMistArt(ctx: CanvasRenderingContext2D, size: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, '#dbc7bc');
  g.addColorStop(0.45, '#caa99b');
  g.addColorStop(0.75, '#b2938a');
  g.addColorStop(1, '#846e69');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  // Soft pale warm horizon cloud glow.
  const rad = ctx.createRadialGradient(size * 0.48, size * 0.42, size * 0.04, size * 0.48, size * 0.45, size * 0.44);
  rad.addColorStop(0, 'rgba(244, 232, 224, 0.65)');
  rad.addColorStop(1, 'rgba(244, 232, 224, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, size, size);
}

/** Seamless warm medium-walnut wood pegboard with regular dark recessed circular holes (~6 cm spacing). */
function drawWalnutPegboard(ctx: CanvasRenderingContext2D, size: number): void {
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const grid = 4; // 4x4 holes per tile (at scale 0.24 m => 6 cm hole spacing)
  const cell = size / grid;
  const holeR = cell * 0.095;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const cy = (Math.floor(y / cell) + 0.5) * cell;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const cx = (Math.floor(x / cell) + 0.5) * cell;
      // Vertical warm walnut wood grain.
      const g1 = Math.sin((u * 14 + Math.sin(v * Math.PI * 2) * 0.28) * Math.PI * 2);
      const g2 = Math.sin((u * 34 + ih2(x >> 2, y >> 4, 1103) * 0.7) * Math.PI * 2);
      const fine = (ih2(x, y >> 2, 1109) - 0.5) * 10;
      const grain = g1 * 9 + g2 * 4.5 + fine;
      let r = 142 + grain;
      let g = 104 + grain * 0.78;
      let b = 74 + grain * 0.62;

      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < holeR + 1.4) {
        const t = clamp((dist - (holeR - 0.8)) / 2.2, 0, 1);
        r = lerp(34, r, t);
        g = lerp(23, g, t);
        b = lerp(16, b, t);
      }
      const idx = (y * size + x) * 4;
      data[idx] = clamp(Math.round(r), 0, 255);
      data[idx + 1] = clamp(Math.round(g), 0, 255);
      data[idx + 2] = clamp(Math.round(b), 0, 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** Seamless white IKEA SKÅDIS-style slotted pegboard pattern (staggered vertical pill slots). */
function drawWhiteSlottedPegboard(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.fillStyle = '#f4f2ec';
  ctx.fillRect(0, 0, size, size);
  const cols = 6;
  const rows = 4;
  const cw = size / cols;
  const ch = size / rows;
  const sw = Math.max(3, cw * 0.22);
  const sh = ch * 0.42;
  const r = sw / 2;
  ctx.fillStyle = '#5c5850';
  for (let c = 0; c < cols; c++) {
    const x = (c + 0.5) * cw;
    const yShift = (c % 2) * (ch * 0.5);
    for (let row = -1; row <= rows; row++) {
      const y = (row + 0.5) * ch + yShift;
      const y0 = y - sh / 2;
      const y1 = y + sh / 2;
      ctx.beginPath();
      ctx.arc(x, y0 + r, r, Math.PI, 0);
      ctx.arc(x, y1 - r, r, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
    }
  }
}

/** See-through tennis racket string bed (cutout white-silver grid with subtle red W center stencil). */
function drawTennisStringMesh(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.clearRect(0, 0, size, size);
  const n = 14;
  const step = size / n;
  ctx.strokeStyle = 'rgba(228, 226, 220, 0.92)';
  ctx.lineWidth = Math.max(1.5, size * 0.014);
  for (let i = 0; i <= n; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }
}

const packPatterns: PackPattern[] = [
  {
    id: 'sage-hills-watercolor',
    name: 'Sage watercolor hills',
    colored: true,
    normalStrength: 0.16,
    draw: drawSageHillsWatercolor,
  },
  {
    id: 'earth-tone-geometric',
    name: 'Warm earth-tone abstract geometric',
    colored: true,
    normalStrength: 0.12,
    draw: drawEarthToneGeometricArt,
  },
  {
    id: 'woven-oat-linen',
    name: 'Warm oat woven linen',
    colored: true,
    normalStrength: 0.32,
    draw: drawWovenOatLinenWall,
  },
  {
    id: 'woven-rattan-fine',
    name: 'Woven natural rattan',
    colored: true,
    normalStrength: 0.45,
    draw: drawWovenRattanFine,
  },
  {
    id: 'sage-ceramic-stripes',
    name: 'Sage striped ceramic',
    colored: true,
    normalStrength: 0.08,
    draw: drawSageCeramicStripes,
  },
  {
    id: 'warm-mist-art',
    name: 'Warm misty horizon art',
    colored: true,
    normalStrength: 0.05,
    draw: drawWarmMistArt,
  },
  {
    id: 'coastal-wave-impasto',
    name: 'Textured ocean wave & sand impasto',
    colored: true,
    normalStrength: 1.15,
    draw: drawCoastalWaveImpastoArt,
  },
  {
    id: 'walnut-pegboard',
    name: 'Walnut pegboard',
    colored: true,
    normalStrength: 0.55,
    draw: drawWalnutPegboard,
  },
  {
    id: 'skadis-white-slots',
    name: 'White slotted pegboard',
    colored: true,
    normalStrength: 0.55,
    draw: drawWhiteSlottedPegboard,
  },
  {
    id: 'tennis-string-mesh',
    name: 'Tennis racket strings',
    colored: true,
    cutout: true,
    normalStrength: 0.2,
    draw: drawTennisStringMesh,
  },
];

const packMaterials: PackMaterial[] = [
  {
    id: 'sage-hills-art',
    name: 'Sage watercolor hills canvas',
    category: 'solid',
    color: '#ffffff',
    roughness: 0.86,
    pattern: { id: 'sage-hills-watercolor', scale: 1, contrast: 1 },
  },
  {
    id: 'earth-tone-geometric-art',
    name: 'Warm earth-tone abstract geometric print',
    category: 'solid',
    color: '#ffffff',
    roughness: 0.84,
    pattern: { id: 'earth-tone-geometric', scale: 1, contrast: 1 },
  },
  {
    id: 'coastal-wave-impasto-art',
    name: 'Textured ocean wave & warm sand impasto canvas',
    category: 'solid',
    color: '#ffffff',
    roughness: 0.88,
    pattern: { id: 'coastal-wave-impasto', scale: 1, contrast: 1 },
  },
  {
    id: 'woven-oat-linen-wall',
    name: 'Warm oat woven linen wallpaper',
    category: 'paint',
    color: '#ffffff',
    roughness: 0.92,
    pattern: { id: 'woven-oat-linen', scale: 0.45, contrast: 1 },
  },
  {
    id: 'warm-oat-plaster',
    name: 'Warm oat sand plaster',
    category: 'plaster',
    color: '#bda78e',
    roughness: 0.94,
    pattern: { id: 'plaster', scale: 1.8, contrast: 0.75 },
  },
  {
    id: 'muted-sage-lacquer',
    name: 'Muted eucalyptus sage lacquer',
    category: 'laminate',
    color: '#788574',
    roughness: 0.42,
  },
  {
    id: 'woven-rattan-drawer',
    name: 'Woven natural rattan',
    category: 'fabric',
    color: '#ffffff',
    roughness: 0.85,
    pattern: { id: 'woven-rattan-fine', scale: 0.16, contrast: 1 },
  },
  {
    id: 'striped-sage-ceramic',
    name: 'Sage & white striped ceramic',
    category: 'solid',
    color: '#ffffff',
    roughness: 0.24,
    pattern: { id: 'sage-ceramic-stripes', scale: 0.11, contrast: 1 },
  },
  {
    id: 'autumn-olive-leaves',
    name: 'Dried olive-bronze foliage',
    category: 'solid',
    color: '#6b5941',
    roughness: 0.72,
  },
  {
    id: 'warm-mist-print',
    name: 'Warm misty blush art print',
    category: 'solid',
    color: '#ffffff',
    roughness: 0.8,
    pattern: { id: 'warm-mist-art', scale: 0.25, contrast: 1 },
  },
  {
    id: 'warm-walnut-wood',
    name: 'Warm medium walnut',
    category: 'wood',
    color: '#8f694b',
    roughness: 0.56,
    pattern: { id: 'wood-grain', scale: 0.85, contrast: 0.75 },
  },
  {
    id: 'walnut-pegboard-mat',
    name: 'Warm walnut pegboard',
    category: 'wood',
    color: '#ffffff',
    roughness: 0.62,
    pattern: { id: 'walnut-pegboard', scale: 0.24, contrast: 1 },
  },
  {
    id: 'sliding-mirror-led',
    name: 'Daylight mirror LED strip',
    category: 'solid',
    color: '#f8fbff',
    roughness: 0.25,
    emissive: '#f0f5ff',
    emissiveIntensity: 2.8,
  },
  {
    id: 'charm-mustard-yellow',
    name: 'Smiley mustard yellow',
    category: 'solid',
    color: '#ebb926',
    roughness: 0.45,
  },
  {
    id: 'cactus-moss-green',
    name: 'Mini cactus green',
    category: 'solid',
    color: '#4c7a38',
    roughness: 0.72,
  },
  {
    id: 'white-slotted-pegboard',
    name: 'White slotted pegboard',
    category: 'solid',
    color: '#ffffff',
    roughness: 0.58,
    pattern: { id: 'skadis-white-slots', scale: 0.16, contrast: 1 },
  },
  {
    id: 'tennis-strings-bed',
    name: 'Tennis racket string bed',
    category: 'solid',
    color: '#ffffff',
    roughness: 0.5,
    pattern: { id: 'tennis-string-mesh', scale: 0.18, contrast: 1 },
  },
  {
    id: 'blade-v9-emerald',
    name: 'Blade V9 emerald green',
    category: 'metal',
    color: '#144d43',
    roughness: 0.28,
    metalness: 0.48,
  },
  {
    id: 'jade-mint-grip',
    name: 'Mint-jade overgrip & bottle',
    category: 'solid',
    color: '#84cfc0',
    roughness: 0.62,
  },
  {
    id: 'navy-tennis-bag',
    name: 'Slate-navy technical nylon',
    category: 'fabric',
    color: '#233447',
    roughness: 0.72,
    pattern: { id: 'weave', scale: 0.08, contrast: 0.3 },
  },
  {
    id: 'tennis-ball-yellow',
    name: 'Optic tennis-ball yellow',
    category: 'fabric',
    color: '#dced2c',
    roughness: 0.9,
  },
  {
    id: 'cap-forest-green',
    name: 'Forest green cotton twill',
    category: 'fabric',
    color: '#2c7040',
    roughness: 0.84,
    pattern: { id: 'weave', scale: 0.08, contrast: 0.3 },
  },
  {
    id: 'tool-case-red',
    name: 'Power tool case red',
    category: 'solid',
    color: '#b3121a',
    roughness: 0.36,
  },
  {
    id: 'warm-natural-oak',
    name: 'Warm natural oak',
    category: 'wood',
    color: '#bc9163',
    roughness: 0.56,
    pattern: { id: 'wood-grain', scale: 0.9, contrast: 0.72 },
  },
  {
    id: 'aged-stone-vase',
    name: 'Aged travertine stoneware',
    category: 'stone',
    color: '#aba192',
    roughness: 0.8,
    pattern: { id: 'plaster', scale: 0.3, contrast: 0.62 },
  },
  {
    id: 'coffee-book-taupe',
    name: 'Warm taupe linen book cover',
    category: 'fabric',
    color: '#6f6960',
    roughness: 0.88,
    pattern: { id: 'weave', scale: 0.12, contrast: 0.45 },
  },
  {
    id: 'eucalyptus-sage',
    name: 'Silver-sage eucalyptus foliage',
    category: 'solid',
    color: '#6e7e67',
    roughness: 0.78,
  },
];

type PaintingFrameStyle = 'float' | 'matted' | 'canvas';

function sageArtPanel(cw: number, ch: number, cy: number, z0: number, z1: number): Part {
  const half = ART_SPAN / 2;
  return {
    ...span('art', [-half, half], [-half, half], [z0, z1], o),
    position: [0, cy, (z0 + z1) / 2],
    scale: [cw / ART_SPAN, ch / ART_SPAN, 1],
  };
}

function buildSageHillsPainting({ w, d, h }: Size3, style: PaintingFrameStyle): Part[] {
  const z0 = -d / 2;
  const z1 = d / 2;
  const s = Math.min(w, h);

  if (style === 'canvas') {
    return keep(
      [
        span('mat', [-w / 2, w / 2], [0, h], [z0, z1 - 0.002], { bevel: 0.002, plan: true }),
        sageArtPanel(Math.max(0.06, w - 0.003), Math.max(0.06, h - 0.003), h / 2, z1 - 0.005, z1),
      ],
      { w, d, h },
    );
  }

  if (style === 'matted') {
    const f = clamp(s * 0.028, 0.014, 0.026);
    const matW = clamp(s * 0.105, 0.036, 0.085);
    const cw = Math.max(0.08, w - 2 * (f + matW));
    const ch = Math.max(0.08, h - 2 * (f + matW));
    const zMatFront = z1 - 0.006;
    return keep(
      [
        ...frame4('frame', [-w / 2, w / 2], [0, h], [z0, z1], f, { plan: true }),
        span('frame', [-w / 2 + f, w / 2 - f], [f, h - f], [z0, z0 + 0.005], o),
        span('mat', [-w / 2 + f + 0.002, w / 2 - f - 0.002], [f + 0.002, h - f - 0.002], [z0 + 0.0065, zMatFront - 0.006], o),
        ...frame4('mat', [-w / 2 + f, w / 2 - f], [f, h - f], [zMatFront - 0.004, zMatFront], matW, o),
        sageArtPanel(cw + 0.004, ch + 0.004, h / 2, zMatFront - 0.0075, zMatFront - 0.0045),
      ],
      { w, d, h },
    );
  }

  // Default 'float': slim Scandinavian L-section gallery float frame with shadow reveal
  const t = clamp(s * 0.02, 0.009, 0.018);
  const gap = clamp(s * 0.011, 0.005, 0.009);
  const cw = Math.max(0.08, w - 2 * (t + gap));
  const ch = Math.max(0.08, h - 2 * (t + gap));
  const zBack = z0 + 0.005;
  const zArtFront = z1 - 0.003;
  return keep(
    [
      ...frame4('frame', [-w / 2, w / 2], [0, h], [z0, z1], t, { plan: true }),
      span('frame', [-w / 2 + t, w / 2 - t], [t, h - t], [z0, zBack], o),
      span('mat', [-cw / 2 - 0.0015, cw / 2 + 0.0015], [h / 2 - ch / 2 - 0.0015, h / 2 + ch / 2 + 0.0015], [zBack + 0.0015, zArtFront - 0.002], o),
      sageArtPanel(cw, ch, h / 2, zArtFront - 0.005, zArtFront),
    ],
    { w, d, h },
  );
}

const sageWatercolorHillsPainting = defineItem({
  id: 'sage-watercolor-hills-painting',
  name: 'Horizontal sage watercolor hills painting',
  category: 'decor',
  type: 'decor',
  group: 'Landscape paintings',
  mount: 'wall',
  wallSnap: true,
  defaultElevation: 1.35,
  resizable: { w: true, d: true, h: true },
  tags: [
    'painting',
    'wall art',
    'landscape painting',
    'horizontal painting',
    'watercolor',
    'sage green',
    'rolling hills',
    'torn paper',
    'minimalist art',
    'botanical',
    'framed art',
    'living room',
    'bedroom',
    'tranh',
    'tranh treo tường',
    'tranh ngang',
    'tranh chữ nhật ngang',
    'tranh phong cảnh',
    'tranh màu nước',
  ],
  description:
    'A serene horizontal wall painting of layered sage, celadon and deep moss-green watercolor hills with hand-torn white deckle-paper edges against a warm off-white cotton paper sky; resize freely and choose a slim gallery float frame, white museum mat or frameless canvas.',
  defaultSize: { w: 1.2, d: 0.04, h: 0.75 },
  minSize: { w: 0.45, d: 0.025, h: 0.28 },
  maxSize: { w: 2.4, d: 0.07, h: 1.5 },
  price: { vnd: 1_450_000, estimate: true },
  slots: [
    matSlot('frame', 'Frame', 'wood-oak-light'),
    matSlot('mat', 'Mat & canvas edge', 'fabric-white-cotton'),
    matSlot('art', 'Artwork', 'sage-hills-art'),
  ],
  models: [
    { id: 'gallery-float', name: 'Slim gallery float frame' },
    { id: 'matted-frame', name: 'Framed with white museum mat', build: (s) => buildSageHillsPainting(s, 'matted') },
    { id: 'frameless-canvas', name: 'Frameless gallery canvas', hide: ['frame'], build: (s) => buildSageHillsPainting(s, 'canvas') },
  ],
  variants: [
    { id: 'natural-oak', name: 'Oak veneer', materials: { frame: 'laminate-oak' } },
    { id: 'satin-white', name: 'Satin white', materials: { frame: 'paint-satin-white' } },
    { id: 'matte-black', name: 'Matte black', materials: { frame: 'metal-black-matte' } },
    { id: 'walnut', name: 'Walnut', materials: { frame: 'wood-walnut' } },
    { id: 'brushed-brass', name: 'Brushed brass', materials: { frame: 'metal-brass' } },
    { id: 'cream-lacquer', name: 'Cream lacquer', materials: { frame: 'laminate-cream' } },
    { id: 'sage-green', name: 'Sage green', materials: { frame: 'laminate-sage' } },
    { id: 'buttercream', name: 'Buttercream', materials: { frame: 'paint-butter' } },
  ],
  planDetail: ({ w, d, h }) => {
    const t = clamp(Math.min(w, h) * 0.02, 0.009, 0.018);
    return [line([-w / 2 + t, d / 2 - 0.003], [w / 2 - t, d / 2 - 0.003])];
  },
  build: (s) => buildSageHillsPainting(s, 'float'),
});

const earthToneGeometricPainting = defineItem({
  id: 'earth-tone-geometric-painting',
  name: 'Warm earth-tone abstract geometric painting',
  category: 'decor',
  type: 'decor',
  group: 'Abstract paintings',
  mount: 'wall',
  wallSnap: true,
  defaultElevation: 1.35,
  resizable: { w: true, d: true, h: true },
  tags: [
    'painting',
    'wall art',
    'abstract painting',
    'geometric art',
    'mid-century modern',
    'earth tone',
    'beige brown',
    'framed print',
    'headboard art',
    'bedroom',
    'living room',
    'tranh',
    'tranh treo tường',
    'tranh trừu tượng',
    'tranh đầu giường',
  ],
  description:
    'A warm mid-century abstract geometric framed wall print in olive-umber, caramel, terracotta-sand, espresso and soft parchment curves behind a crisp off-white museum mat and slim walnut wood frame; resize freely or switch to a slim gallery float frame or frameless canvas.',
  defaultSize: { w: 1.05, d: 0.032, h: 0.78 },
  minSize: { w: 0.45, d: 0.02, h: 0.34 },
  maxSize: { w: 2.2, d: 0.06, h: 1.65 },
  price: { vnd: 1_250_000, estimate: true },
  slots: [
    matSlot('frame', 'Frame', 'wood-walnut'),
    matSlot('mat', 'Mat & canvas edge', 'paint-warm-white'),
    matSlot('art', 'Artwork', 'earth-tone-geometric-art'),
  ],
  models: [
    { id: 'matted-frame', name: 'Framed with white museum mat' },
    { id: 'gallery-float', name: 'Slim gallery float frame', build: (s) => buildSageHillsPainting(s, 'float') },
    { id: 'frameless-canvas', name: 'Frameless gallery canvas', hide: ['frame'], build: (s) => buildSageHillsPainting(s, 'canvas') },
  ],
  variants: [
    { id: 'natural-oak', name: 'Natural oak frame', materials: { frame: 'wood-oak-natural' } },
    { id: 'matte-black', name: 'Matte black frame', materials: { frame: 'metal-black-matte' } },
    { id: 'brushed-brass', name: 'Brushed brass frame', materials: { frame: 'metal-brass' } },
    { id: 'satin-white', name: 'Satin white frame', materials: { frame: 'paint-satin-white' } },
  ],
  planDetail: ({ w, d, h }) => {
    const t = clamp(Math.min(w, h) * 0.028, 0.014, 0.026);
    return [line([-w / 2 + t, d / 2 - 0.003], [w / 2 - t, d / 2 - 0.003])];
  },
  build: (s) => buildSageHillsPainting(s, 'matted'),
});

const COASTAL_WAVE_PAINTING_SHARED = {
  category: 'decor' as const,
  type: 'decor' as const,
  group: 'Abstract paintings',
  mount: 'wall' as const,
  wallSnap: true,
  defaultElevation: 1.35,
  resizable: { w: true, d: true, h: true },
  tags: [
    'painting',
    'wall art',
    'textured art',
    'impasto',
    'plaster art',
    'ocean wave',
    'coastal',
    'beach sand',
    'wabi sabi',
    'framed art',
    'living room',
    'bedroom',
    'tranh',
    'tranh treo tường',
    'tranh nổi',
    'tranh đắp nổi',
    'tranh sóng biển',
    'tranh cát',
  ],
  price: { vnd: 1_850_000, estimate: true },
  slots: [
    matSlot('frame', 'Frame', 'wood-oak-natural'),
    matSlot('mat', 'Mat & canvas edge', 'paint-warm-white'),
    matSlot('art', 'Artwork', 'coastal-wave-impasto-art'),
  ],
  models: [
    { id: 'gallery-float', name: 'Slim gallery float frame' },
    { id: 'matted-frame', name: 'Framed with white museum mat', build: (s: Size3) => buildSageHillsPainting(s, 'matted') },
    { id: 'frameless-canvas', name: 'Frameless gallery canvas', hide: ['frame'], build: (s: Size3) => buildSageHillsPainting(s, 'canvas') },
  ],
  variants: [
    { id: 'walnut', name: 'Walnut frame', materials: { frame: 'wood-walnut' } },
    { id: 'light-oak', name: 'Light oak frame', materials: { frame: 'wood-oak-light' } },
    { id: 'matte-black', name: 'Matte black frame', materials: { frame: 'metal-black-matte' } },
    { id: 'satin-white', name: 'Satin white frame', materials: { frame: 'paint-satin-white' } },
    { id: 'brushed-brass', name: 'Brushed brass frame', materials: { frame: 'metal-brass' } },
  ],
  planDetail: ({ w, d, h }: Size3) => {
    const t = clamp(Math.min(w, h) * 0.02, 0.009, 0.018);
    return [line([-w / 2 + t, d / 2 - 0.003], [w / 2 - t, d / 2 - 0.003])];
  },
  build: (s: Size3) => buildSageHillsPainting(s, 'float'),
};

const coastalWavePaintingPortrait = defineItem({
  ...COASTAL_WAVE_PAINTING_SHARED,
  id: 'coastal-wave-impasto-painting-portrait',
  name: 'Textured ocean wave & sand impasto painting — portrait',
  tags: [...COASTAL_WAVE_PAINTING_SHARED.tags, 'portrait painting', 'vertical painting', 'tranh dọc'],
  description:
    'A vertical textured plaster and sand impasto coastal painting featuring cool misty seafoam above a sculpted white crashing wave with brushed caramel water curls and warm quartz-sand beach below, set in a slim natural oak gallery float frame.',
  defaultSize: { w: 0.78, d: 0.04, h: 1.05 },
  minSize: { w: 0.36, d: 0.025, h: 0.48 },
  maxSize: { w: 1.6, d: 0.07, h: 2.1 },
});

const coastalWavePaintingLandscape = defineItem({
  ...COASTAL_WAVE_PAINTING_SHARED,
  id: 'coastal-wave-impasto-painting-landscape',
  variantOf: 'coastal-wave-impasto-painting-portrait',
  name: 'Textured ocean wave & sand impasto painting — landscape',
  tags: [...COASTAL_WAVE_PAINTING_SHARED.tags, 'landscape painting', 'horizontal painting', 'tranh ngang'],
  description:
    'A horizontal textured plaster and sand impasto coastal painting featuring cool misty seafoam above a wide sculpted white crashing wave with brushed caramel water curls and warm quartz-sand beach below, set in a slim natural oak gallery float frame.',
  defaultSize: { w: 1.2, d: 0.04, h: 0.82 },
  minSize: { w: 0.48, d: 0.025, h: 0.34 },
  maxSize: { w: 2.4, d: 0.07, h: 1.6 },
});

// ---------------------------------------------------------------------------
// Stepped S-curve waterfall desk & TV console with fluted drawers & middle wood legs
// ---------------------------------------------------------------------------

function waterfallDeskTvGeo(size: Size3, p?: ParamValues) {
  const { w, d, h } = size;
  const hasLen = typeof p?.deskLength === 'number' || typeof p?.tvLength === 'number';
  const baseDesk = Math.abs(w - 2.9) < 1e-9 ? 1.4 : clamp(w * (1.4 / 2.9), 0.75, 2.4);
  const baseTv = Math.abs(w - 2.9) < 1e-9 ? 1.5 : Math.max(0.75, w - baseDesk);
  const deskW = typeof p?.deskLength === 'number' ? clamp(p.deskLength, 0.75, 2.5) : hasLen ? 1.4 : baseDesk;
  const tvW = typeof p?.tvLength === 'number' ? clamp(p.tvLength, 0.75, 2.6) : hasLen ? 1.5 : baseTv;
  const totalW = deskW + tvW;

  const xL = -totalW / 2;
  const xStep = xL + deskW;
  const xR = totalW / 2;

  const yDesk = h;
  const yTv = clamp(Number(p?.tvHeight ?? 0.45), 0.32, Math.min(0.58, h - 0.22));
  const T = 0.036;
  const R = Math.min(0.082, (yDesk - yTv) * 0.44);
  const rIn = Math.max(0.016, R - T);
  const drawerH = clamp((yTv - T) * 0.32, 0.1, 0.14);

  return { w, d, h, deskW, tvW, totalW, xL, xStep, xR, yDesk, yTv, T, R, rIn, drawerH };
}

const waterfallDeskTvParams: AssetParam[] = [
  {
    id: 'deskLength',
    label: 'Desk length',
    kind: 'length',
    default: 1.4,
    min: 0.75,
    max: 2.5,
    step: 0.02,
    hint: 'Length of the higher desk side (independent of the TV console)',
    handle: (size, p) => {
      const g = waterfallDeskTvGeo(size, p);
      return { at: [g.xL, g.yDesk, g.d / 2], dir: [-1, 0, 0] };
    },
  },
  {
    id: 'tvLength',
    label: 'TV console length',
    kind: 'length',
    default: 1.5,
    min: 0.75,
    max: 2.6,
    step: 0.02,
    hint: 'Length of the lower TV console side (independent of the desk)',
    handle: (size, p) => {
      const g = waterfallDeskTvGeo(size, p);
      return { at: [g.xR, g.yTv, g.d / 2], dir: [1, 0, 0] };
    },
  },
  {
    id: 'tvHeight',
    label: 'TV console height',
    kind: 'length',
    default: 0.45,
    min: 0.32,
    max: 0.58,
    step: 0.02,
    handle: (size, p) => {
      const g = waterfallDeskTvGeo(size, p);
      return { at: [(g.xStep + g.xR) / 2, g.yTv, g.d / 2], dir: [0, 1, 0] };
    },
  },
];

function buildWaterfallDeskTv(size: Size3, p: ParamValues | undefined, legStyle: 'sculpted-black' | 'minimal-wood'): Part[] {
  const g = waterfallDeskTvGeo(size, p);
  const { d, xL, xStep, xR, yDesk, yTv, T, R, rIn, drawerH } = g;

  // Single continuous S-curve waterfall ribbon from desk top -> vertical step -> TV top -> right floor leg.
  const ribbonPts = dedupe([
    [xL, yDesk],
    ...arc(xStep - R, yDesk - R, R, R, Math.PI / 2, 0, 10),
    ...arc(xStep + rIn, yTv + rIn, rIn, rIn, Math.PI, 1.5 * Math.PI, 10),
    ...arc(xR - R, yTv - R, R, R, Math.PI / 2, 0, 10),
    [xR, 0],
    [xR - T, 0],
    ...arc(xR - R, yTv - R, rIn, rIn, 0, Math.PI / 2, 10),
    ...arc(xStep + rIn, yTv + rIn, R, R, 1.5 * Math.PI, Math.PI, 10),
    ...arc(xStep - R, yDesk - R, rIn, rIn, 0, Math.PI / 2, 10),
    [xL, yDesk - T],
  ]);

  const parts: Part[] = [panelXY('wood', ribbonPts, -d / 2, d, true)];

  // Desk fluted drawer bank (under higher left desk section).
  const deskX0 = xL + 0.014;
  const deskX1 = xStep - R - 0.008;
  const deskY0 = yDesk - T - drawerH;
  const deskY1 = yDesk - T - 0.002;
  const zCarc0 = -d / 2 + 0.02;
  const zCarc1 = d / 2 - 0.032;
  const zFlute0 = d / 2 - 0.03;
  const zFlute1 = d / 2 - 0.012;
  parts.push(span('wood', [deskX0, deskX1], [deskY0, yDesk - T], [zCarc0, zCarc1], o));
  const nDesk = clamp(Math.round((deskX1 - deskX0) / 0.44), 2, 5);
  for (const [a, b] of cellSpans(nDesk, deskX0, deskX1)) {
    parts.push(span('flutes', [a + 0.003, b - 0.003], [deskY0 + 0.002, deskY1], [zFlute0, zFlute1], { bevel: 0.003, plan: false }));
  }

  // TV console fluted drawer bank (under lower right TV section).
  const tvX0 = xStep + rIn + 0.008;
  const tvX1 = xR - R - 0.008;
  const tvY0 = yTv - T - drawerH;
  const tvY1 = yTv - T - 0.002;
  parts.push(span('wood', [tvX0, tvX1], [tvY0, yTv - T], [zCarc0, zCarc1], o));
  const nTv = clamp(Math.round((tvX1 - tvX0) / 0.36), 2, 6);
  for (const [a, b] of cellSpans(nTv, tvX0, tvX1)) {
    parts.push(span('flutes', [a + 0.003, b - 0.003], [tvY0 + 0.002, tvY1], [zFlute0, zFlute1], { bevel: 0.003, plan: false }));
  }

  // Minimalist solid wood support legs right in the middle between the desk and TV console (front & back).
  const zLegOff = Math.max(0.06, d / 2 - 0.08);
  const xMidLeg = xStep - T * 0.5;
  const midLegH = yTv - T + 0.012;
  for (const sz of [-1, 1] as const) {
    parts.push(cyl('wood', [xMidLeg, midLegH / 2, sz * zLegOff], 0.02, midLegH, o));
  }

  // Left end support under the desk: sculpted matte-black turned spindle leg (matching photo) or minimalist oak legs.
  const xLeftLeg = xL + Math.min(0.18, (deskX1 - deskX0) * 0.16);
  const leftLegH = deskY0 - 0.001;
  if (legStyle === 'sculpted-black') {
    const H = leftLegH;
    const profile: V2[] = [
      [0.015, 0],
      [0.026, H * 0.05],
      [0.014, H * 0.16],
      [0.022, H * 0.25],
      [0.044, H * 0.36],
      [0.016, H * 0.44],
      [0.016, H * 0.53],
      [0.046, H * 0.64],
      [0.046, H * 0.7],
      [0.018, H * 0.78],
      [0.026, H * 0.88],
      [0.022, H],
    ];
    parts.push(
      lathe('accent', [xLeftLeg, 0, zLegOff], profile, { segments: 24, plan: false }),
      cyl('accent', [xLeftLeg, leftLegH / 2, -zLegOff], 0.018, leftLegH, o),
    );
  } else {
    for (const sz of [-1, 1] as const) {
      parts.push(cyl('wood', [xLeftLeg, leftLegH / 2, sz * zLegOff], 0.02, leftLegH, o));
    }
  }

  return parts;
}

function waterfallDeskTvPlan(size: Size3, p?: ParamValues): PlanStroke[] {
  const g = waterfallDeskTvGeo(size, p);
  return [
    line([g.xStep, -g.d / 2], [g.xStep, g.d / 2]),
    line([g.xL, g.d / 2 - 0.014], [g.xStep - g.R, g.d / 2 - 0.014]),
    line([g.xStep + g.rIn, g.d / 2 - 0.014], [g.xR - g.R, g.d / 2 - 0.014]),
  ];
}

const waterfallDeskTvConsole = defineItem({
  id: 'waterfall-desk-tv-console',
  name: 'Stepped waterfall desk & TV console',
  category: 'bedroom',
  type: 'surfaces',
  group: 'Desks',
  wallSnap: true,
  tags: [
    'desk',
    'tv console',
    'media unit',
    'waterfall desk',
    'fluted drawers',
    'oak desk',
    'stepped console',
    'bàn làm việc',
    'kệ tivi',
    'bàn liền kệ tivi',
  ],
  description:
    'A continuous S-curve waterfall light-oak desk stepping smoothly down into a matching lower TV console: fluted oak drawer banks on both levels, minimalist solid-wood support legs in the centre junction, and a sculpted black turned leg (or matching oak legs) on the desk end.',
  defaultSize: { w: 2.9, d: 0.48, h: 0.75 },
  minSize: { w: 1.7, d: 0.38, h: 0.68 },
  maxSize: { w: 4.8, d: 0.7, h: 0.85 },
  price: { vnd: 14_500_000, estimate: true },
  slots: [
    matSlot('wood', 'Oak body & middle legs', 'wood-oak-light'),
    matSlot('flutes', 'Fluted drawer fronts', 'wood-slats-oak'),
    matSlot('accent', 'Sculpted left leg', 'metal-black-matte'),
  ],
  params: waterfallDeskTvParams,
  variants: [
    { id: 'natural-oak', name: 'Natural oak & black leg', materials: { wood: 'wood-oak-natural', flutes: 'wood-slats-oak', accent: 'metal-black-matte' } },
    { id: 'walnut-black', name: 'Walnut & black leg', materials: { wood: 'wood-walnut', flutes: 'wood-slats-walnut', accent: 'metal-black-matte' } },
    { id: 'oak-brass', name: 'Light oak & brass leg', materials: { wood: 'wood-oak-light', flutes: 'wood-slats-oak', accent: 'metal-brass' } },
    { id: 'white-oak', name: 'Warm white & oak flutes', materials: { wood: 'paint-warm-white', flutes: 'wood-slats-oak', accent: 'metal-black-matte' } },
  ],
  build: (size, p) => buildWaterfallDeskTv(size, p, 'sculpted-black'),
  planDetail: waterfallDeskTvPlan,
  models: [
    {
      id: 'sculpted-left-leg',
      name: 'Sculpted black left leg + minimalist oak middle legs',
    },
    {
      id: 'minimal-wood-legs',
      name: 'All minimalist oak legs',
      hide: ['accent'],
      build: (size, p) => buildWaterfallDeskTv(size, p, 'minimal-wood'),
    },
  ],
});

// ───────────── 17. Organic oak & rattan cane coffee table with styled decor ─────────────

/**
 * Smooth asymmetric organic bean/cloud tabletop outline in plan, normalized to exact
 * [-(w/2 - inset), w/2 - inset] × [-(d/2 - inset), d/2 - inset] bounds.
 */
function organicBeanOutline(w: number, d: number, inset = 0, seg = 64): V2[] {
  const raw: V2[] = range(seg).map((i) => {
    const a = (i / seg) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const pinchFront = Math.exp(-Math.pow((a - 1.18) / 0.5, 2)) * 0.28;
    const pinchBack = Math.exp(-Math.pow((a - 4.42) / 0.62, 2)) * 0.15;
    const leftLobe = Math.exp(-Math.pow((a - Math.PI) / 0.95, 2)) * 0.08;
    const r = 1 - pinchFront - pinchBack + leftLobe;
    return [c * r, s * r] as V2;
  });
  const xs = raw.map((p) => p[0]);
  const zs = raw.map((p) => p[1]);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const z0 = Math.min(...zs);
  const z1 = Math.max(...zs);
  const hw = Math.max(0.05, w / 2 - inset);
  const hd = Math.max(0.05, d / 2 - inset);
  return dedupe(
    raw.map(([x, z]) => [(((x - x0) / (x1 - x0)) * 2 - 1) * hw, (((z - z0) / (z1 - z0)) * 2 - 1) * hd] as V2),
  );
}

/** Vertical panel in its own [along, y] plane, extruded `t` thick, centred at (cx, cz) and rotated `yaw` around world Y. */
function rotatedPanelY(slot: string, pts: V2[], cx: number, cz: number, t: number, yaw: number, plan = false): Part {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const mx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const my = (Math.min(...ys) + Math.max(...ys)) / 2;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const part: Part = {
    shape: 'prism',
    outline: pts.map(([lx, ly]) => [lx - mx, -(ly - my)] as V2),
    height: t,
    position: [cx + c * mx - s * (t / 2), my, cz - s * mx - c * (t / 2)],
    rotation: [Math.PI / 2, 0, -yaw],
    slot,
  };
  if (!plan) part.plan = false;
  return part;
}

/**
 * One rounded-bottom U-shaped solid oak sled leg framing a recessed rattan cane webbing panel.
 * Built from a single simple U-strip polygon (outer U forward + inner U reversed) plus the inner cane panel.
 */
function caneSledLeg(cx: number, cz: number, L: number, H: number, yaw: number): Part[] {
  const fw = clamp(L * 0.092, 0.032, 0.046);
  const ft = clamp(L * 0.068, 0.024, 0.036);
  const rOut = clamp(Math.min(L * 0.22, H * 0.34), 0.05, 0.1);
  const rIn = Math.max(0.014, rOut - fw);
  const hl = L / 2;
  const seg = 12;

  // Outer U contour: top-left → down → bottom-left arc → floor → bottom-right arc → up → top-right.
  const outerU: V2[] = [
    [-hl, H],
    [-hl, rOut],
    ...arc(-hl + rOut, rOut, rOut, rOut, Math.PI, Math.PI * 1.5, seg),
    ...arc(hl - rOut, rOut, rOut, rOut, Math.PI * 1.5, Math.PI * 2, seg),
    [hl, H],
  ];
  // Inner U contour (top-right → down → bottom-right inner arc → bottom-left inner arc → up → top-left).
  const innerHi = hl - fw;
  const innerURev: V2[] = [
    [innerHi, H],
    [innerHi, fw + rIn],
    ...arc(innerHi - rIn, fw + rIn, rIn, rIn, 0, -Math.PI / 2, seg),
    ...arc(-innerHi + rIn, fw + rIn, rIn, rIn, -Math.PI / 2, -Math.PI, seg),
    [-innerHi, H],
  ];
  const framePoly = dedupe([...outerU, ...innerURev]);
  const canePoly = dedupe([
    [-innerHi + 0.002, H - 0.002],
    ...arc(-innerHi + rIn + 0.002, fw + rIn + 0.002, Math.max(0.01, rIn - 0.002), Math.max(0.01, rIn - 0.002), Math.PI, Math.PI * 1.5, seg),
    ...arc(innerHi - rIn - 0.002, fw + rIn + 0.002, Math.max(0.01, rIn - 0.002), Math.max(0.01, rIn - 0.002), Math.PI * 1.5, Math.PI * 2, seg),
    [innerHi - 0.002, H - 0.002],
  ]);

  return [
    rotatedPanelY('wood', framePoly, cx, cz, ft, yaw, true),
    rotatedPanelY('cane', canePoly, cx, cz, Math.max(0.008, ft * 0.34), yaw, false),
  ];
}

function buildOrganicCaneCoffeeTableBase(size: Size3): Part[] {
  const { w, d, h } = size;
  const topT = clamp(h * 0.085, 0.026, 0.038);
  const H = h - topT;
  const legL = clamp(Math.min(d * 0.63, w * 0.44), 0.3, 0.6);
  const lx = w * 0.255;

  const parts: Part[] = [
    // Organic bean/cloud solid-oak tabletop with eased edges.
    ...easedSlab('wood', (ins) => organicBeanOutline(w, d, ins), H, topT, 0.006),
    // Two angled U-shaped solid oak sled legs filled with woven rattan cane webbing.
    ...caneSledLeg(-lx, d * 0.02, legL, H, Math.PI / 2 + 0.16),
    ...caneSledLeg(lx, -d * 0.02, legL, H, Math.PI / 2 - 0.16),
    // Slim recessed under-top oak rail tying the two sled frames together.
    span('wood', [-lx, lx], [H - 0.022, H - 0.001], [-0.022, 0.022], o),
  ];
  return keep(parts, size);
}

/**
 * Exact tabletop decor matching the photo:
 * - Two stacked coffee-table books (dark taupe bottom, light stone-grey top)
 * - Sculptural footed travertine pedestal bowl on the books
 * - Aged stoneware ovoid vase holding 7 arching silver-sage eucalyptus stems
 */
function buildOrganicCaneCoffeeTableDecor(size: Size3): Part[] {
  const { w, d, h } = size;
  const parts: Part[] = [];
  const xMin = -w / 2 + 0.03;
  const xMax = w / 2 - 0.03;
  const zMin = -d / 2 + 0.03;
  const zMax = d / 2 - 0.03;

  // 1. Two stacked hardcover coffee-table books on the left-center lobe.
  const scale = clamp(Math.min(w / 1.25, d / 0.78), 0.72, 1.22);
  const bx = -w * 0.11;
  const bz = d * 0.05;
  const b1W = 0.27 * scale;
  const b1D = 0.21 * scale;
  const b1H = 0.024 * scale;
  const b2W = 0.245 * scale;
  const b2D = 0.19 * scale;
  const b2H = 0.021 * scale;
  const bRot1 = -0.22;
  const bRot2 = -0.17;
  parts.push(
    box('books', [bx, h + b1H / 2, bz], [b1W, b1H, b1D], { rotation: [0, bRot1, 0], bevel: 0.002, plan: false }),
    box('stone', [bx + 0.002, h + b1H / 2, bz + 0.002], [b1W - 0.008, b1H * 0.72, b1D - 0.008], { rotation: [0, bRot1, 0], plan: false }),
    box('stone', [bx + 0.004, h + b1H + b2H / 2, bz - 0.003], [b2W, b2H, b2D], { rotation: [0, bRot2, 0], bevel: 0.002, plan: false }),
    box('books', [bx + 0.004, h + b1H + b2H + 0.001, bz - 0.003], [b2W * 0.52, 0.002, b2D * 0.42], { rotation: [0, bRot2, 0], plan: false }),
  );

  // 2. Footed travertine pedestal bowl / candle dish resting centered on the top book.
  const yBowl = h + b1H + b2H;
  const br = 0.072 * scale;
  const bh = 0.076 * scale;
  const bowlProfile: V2[] = [
    [0, 0],
    [br * 0.5, 0],
    [br * 0.5, bh * 0.28],
    [br * 0.74, bh * 0.36],
    [br * 0.98, bh * 0.56],
    [br, bh * 0.88],
    [br * 0.95, bh],
    [br * 0.74, bh],
    [br * 0.68, bh * 0.62],
    [0, bh * 0.58],
  ];
  parts.push(lathe('stone', [bx + 0.004, yBowl, bz - 0.003], bowlProfile, { segments: 28, plan: false }));

  // 3. Aged stoneware ovoid vase on the right-back section of the tabletop.
  const vx = w * 0.16;
  const vz = -d * 0.06;
  const vr = 0.092 * scale;
  const vh = 0.215 * scale;
  const vaseProfile: V2[] = [
    [0, 0],
    [vr * 0.58, 0],
    [vr * 0.86, vh * 0.18],
    [vr, vh * 0.46],
    [vr * 0.94, vh * 0.72],
    [vr * 0.66, vh * 0.88],
    [vr * 0.36, vh * 0.94],
    [vr * 0.38, vh],
    [vr * 0.3, vh],
    [vr * 0.26, vh * 0.9],
  ];
  parts.push(lathe('stone', [vx, h, vz], vaseProfile, { segments: 28, plan: false }));

  // 4. Airy bouquet of 9 arching silver-sage eucalyptus stems with paired round leaves.
  const mouthY = h + vh * 0.9;
  const maxReachX = Math.min(0.25 * scale, xMax - vx - 0.025, vx - xMin - 0.025);
  const maxReachZ = Math.min(0.23 * scale, zMax - vz - 0.025, vz - zMin - 0.025);
  const stemSpecs: { az: number; rF: number; hF: number; leafPairs: number }[] = [
    { az: -2.65, rF: 0.94, hF: 0.96, leafPairs: 5 },
    { az: -1.95, rF: 0.68, hF: 1.0, leafPairs: 5 },
    { az: -1.2, rF: 0.82, hF: 0.9, leafPairs: 5 },
    { az: -0.45, rF: 0.92, hF: 0.82, leafPairs: 5 },
    { az: 0.28, rF: 0.96, hF: 0.72, leafPairs: 4 },
    { az: 1.05, rF: 0.78, hF: 0.78, leafPairs: 5 },
    { az: 1.85, rF: 0.74, hF: 0.86, leafPairs: 5 },
    { az: 2.55, rF: 0.86, hF: 0.88, leafPairs: 5 },
    { az: 3.1, rF: 0.36, hF: 0.94, leafPairs: 4 },
  ];
  const baseRise = 0.36 * scale;

  for (const [si, st] of stemSpecs.entries()) {
    const dx = Math.cos(st.az) * maxReachX * st.rF;
    const dz = Math.sin(st.az) * maxReachZ * st.rF;
    const rise = baseRise * st.hF;
    const p0: V3 = [vx, mouthY, vz];
    const p1: V3 = [clamp(vx + dx * 0.46, xMin, xMax), mouthY + rise * 0.58, clamp(vz + dz * 0.46, zMin, zMax)];
    const p2: V3 = [clamp(vx + dx, xMin, xMax), mouthY + rise, clamp(vz + dz, zMin, zMax)];
    parts.push(
      rod('foliage', p0, p1, 0.0028 * scale, o),
      rod('foliage', p1, p2, 0.0022 * scale, o),
    );

    // Paired silver-dollar eucalyptus discs along each arching stem.
    const perpX = -Math.sin(st.az);
    const perpZ = Math.cos(st.az);
    for (let li = 0; li < st.leafPairs; li++) {
      const f = 0.2 + (li / Math.max(1, st.leafPairs - 1)) * 0.78;
      const onUpper = f > 0.5;
      const t = onUpper ? (f - 0.5) * 2 : f * 2;
      const a = onUpper ? p1 : p0;
      const b = onUpper ? p2 : p1;
      const sx = lerp(a[0], b[0], t);
      const sy = lerp(a[1], b[1], t);
      const sz = lerp(a[2], b[2], t);
      const leafR = lerp(0.027, 0.015, f) * scale;
      for (const side of [-1, 1] as const) {
        const off = leafR * 0.82;
        const lx = clamp(sx + perpX * side * off, xMin + leafR, xMax - leafR);
        const lz = clamp(sz + perpZ * side * off, zMin + leafR, zMax - leafR);
        const ly = sy + (side > 0 ? 0.006 : -0.004) * scale;
        parts.push(
          sphere('foliage', [lx, ly, lz], leafR, {
            scale: [1, 0.85, 0.18],
            rotation: [0.35 + ((si + li) % 3) * 0.18, st.az + side * 0.65, side * 0.4],
            plan: false,
          }),
        );
      }
    }
  }

  return parts;
}

const organicCaneCoffeeTable = defineItem({
  id: 'organic-cane-coffee-table',
  name: 'Organic oak & cane coffee table',
  category: 'living',
  type: 'surfaces',
  group: 'Coffee tables',
  tags: [
    'coffee table',
    'sofa table',
    'organic',
    'cloud table',
    'bean table',
    'cane',
    'rattan',
    'oak',
    'eucalyptus',
    'travertine',
    'bàn sofa',
    'bàn trà',
    'bàn trà mây',
  ],
  description:
    'An organic cloud-shaped natural oak coffee table resting on two angled U-shaped solid oak sled legs inset with woven rattan cane webbing, styled by default with two stacked hardcover books, a footed travertine pedestal bowl, and an aged stoneware vase filled with arching silver-sage eucalyptus stems.',
  defaultSize: { w: 1.25, d: 0.78, h: 0.38 },
  minSize: { w: 0.85, d: 0.55, h: 0.3 },
  maxSize: { w: 1.8, d: 1.15, h: 0.5 },
  price: { vnd: 5_800_000, estimate: true },
  slots: [
    matSlot('wood', 'Oak top & sled legs', 'warm-natural-oak'),
    matSlot('cane', 'Rattan cane webbing', 'cane-natural'),
  ],
  variants: [
    { id: 'light-oak-cane', name: 'Light oak & natural cane', materials: { wood: 'wood-oak-light', cane: 'cane-natural' } },
    { id: 'teak-cane', name: 'Warm teak & natural cane', materials: { wood: 'wood-teak', cane: 'cane-natural' } },
    { id: 'walnut-cane', name: 'Walnut & natural cane', materials: { wood: 'wood-walnut', cane: 'cane-natural' } },
    { id: 'ash-cane', name: 'White ash & natural cane', materials: { wood: 'wood-ash-white', cane: 'cane-natural' } },
    { id: 'walnut-black-cane', name: 'Walnut & black cane', materials: { wood: 'wood-walnut', cane: 'cane-black' } },
  ],
  build: (size) => buildOrganicCaneCoffeeTableBase(size),
  models: [
    {
      id: 'styled',
      name: 'Styled (with books, travertine bowl & eucalyptus vase)',
      slots: [
        matSlot('stone', 'Travertine vase & bowl', 'aged-stone-vase'),
        matSlot('books', 'Coffee-table books', 'coffee-book-taupe'),
        matSlot('foliage', 'Eucalyptus bouquet', 'eucalyptus-sage'),
      ],
      props: (size) => buildOrganicCaneCoffeeTableDecor(size),
    },
    {
      id: 'clean',
      name: 'Table only (no decor)',
    },
  ],
});

// ───────────── 18. Curved headboard accent wall panel ─────────────

function curvedPanelGeo(size: Size3, p?: ParamValues, withBacking = false) {
  const { w, d, h } = size;
  const sideM = withBacking ? Math.min(0.08, w * 0.04) : 0;
  const topM = withBacking ? Math.min(0.16, h * 0.08) : 0;
  const aw = Math.max(0.3, w - 2 * sideM);
  const ah = Math.max(0.3, h - topM);
  const maxR = Math.min(aw / 2 - 0.005, ah * 0.85);
  const r = clamp(Number(p?.cornerRadius ?? 0.52), 0.06, Math.max(0.06, maxR));
  const tw = clamp(Number(p?.trimWidth ?? 0.026), 0.01, Math.min(0.08, aw * 0.12, r * 0.65));
  const showTrim = typeof p?.showTrim === 'boolean' ? p.showTrim : true;
  return { w, d, h, aw, ah, r, tw, showTrim };
}

/** Flat-bottom, smoothly rounded-top-corners arch outline in [x, y]. */
function archTopOutline(aw: number, ah: number, r: number, seg = 20): V2[] {
  const hw = aw / 2;
  const rr = clamp(r, 0.01, Math.min(hw - 0.001, ah - 0.001));
  return dedupe([
    [-hw, 0],
    [hw, 0],
    [hw, ah - rr],
    ...arc(hw - rr, ah - rr, rr, rr, 0, Math.PI / 2, seg),
    ...arc(-hw + rr, ah - rr, rr, rr, Math.PI / 2, Math.PI, seg),
    [-hw, ah - rr],
  ]);
}

/** Single simple U-arch strip outline for the raised curved perimeter moulding (zero holes). */
function archTrimOutline(aw: number, ah: number, r: number, tw: number, seg = 20): V2[] {
  const hw = aw / 2;
  const rr = clamp(r, 0.02, Math.min(hw - 0.002, ah - 0.002));
  const t = clamp(tw, 0.006, Math.min(hw * 0.4, rr - 0.006));
  const hwIn = hw - t;
  const ahIn = ah - t;
  const rIn = Math.max(0.006, rr - t);
  const outer: V2[] = [
    [-hw, 0],
    [-hw, ah - rr],
    ...arc(-hw + rr, ah - rr, rr, rr, Math.PI, Math.PI / 2, seg),
    ...arc(hw - rr, ah - rr, rr, rr, Math.PI / 2, 0, seg),
    [hw, 0],
  ];
  const innerRev: V2[] = [
    [hwIn, 0],
    [hwIn, ahIn - rIn],
    ...arc(hwIn - rIn, ahIn - rIn, rIn, rIn, 0, Math.PI / 2, seg),
    ...arc(-hwIn + rIn, ahIn - rIn, rIn, rIn, Math.PI / 2, Math.PI, seg),
    [-hwIn, 0],
  ];
  return dedupe([...outer, ...innerRev]);
}

function buildCurvedHeadboardWallPanel(size: Size3, p?: ParamValues, withBacking = false): Part[] {
  const g = curvedPanelGeo(size, p, withBacking);
  const { w, d, h, aw, ah, r, tw, showTrim } = g;
  const zBack = -d / 2;
  const parts: Part[] = [];

  if (withBacking) {
    const backT = clamp(d * 0.44, 0.006, d * 0.5);
    const panelT = clamp(d * 0.24, 0.004, d * 0.3);
    const trimT = Math.max(0.004, d - backT - panelT);
    // Full-height rectangular backing wall with subtle vertical side-border grooves.
    parts.push(
      span('backing', [-w / 2, w / 2], [0, h], [zBack, zBack + backT]),
      panelXY('panel', archTopOutline(aw, ah, r, 22), zBack + backT, panelT, false),
    );
    if (showTrim) {
      parts.push(panelXY('trim', archTrimOutline(aw, ah, r, tw, 22), zBack + backT + panelT, trimT, false));
    }
  } else {
    const panelT = showTrim ? clamp(d * 0.58, 0.008, d - 0.006) : d;
    const trimT = Math.max(0.004, d - panelT);
    // Standalone curved-top decorative accent panel mounted flush on the wall.
    parts.push(panelXY('panel', archTopOutline(aw, ah, r, 22), zBack, panelT, true));
    if (showTrim) {
      parts.push(panelXY('trim', archTrimOutline(aw, ah, r, tw, 22), zBack + panelT, trimT, false));
    }
  }

  return parts;
}

const curvedWallPanelParams: AssetParam[] = [
  {
    id: 'cornerRadius',
    label: 'Top curve radius',
    kind: 'length',
    default: 0.52,
    min: 0.06,
    max: 1.8,
    step: 0.02,
    hint: 'Rounding of the top corners (drag up to half the width for a full semicircular arch)',
    handle: (size, p) => {
      const g = curvedPanelGeo(size, p);
      return { at: [-g.aw / 2 + g.r, g.ah, g.d / 2], dir: [1, 0, 0] };
    },
  },
  {
    id: 'trimWidth',
    label: 'Moulding width',
    kind: 'length',
    default: 0.026,
    min: 0.01,
    max: 0.08,
    step: 0.002,
    hint: 'Width of the raised curved perimeter moulding trim',
    handle: (size, p) => {
      const g = curvedPanelGeo(size, p);
      return { at: [-g.aw / 2 + g.tw, g.ah * 0.5, g.d / 2], dir: [1, 0, 0] };
    },
  },
  {
    id: 'showTrim',
    label: 'Raised perimeter moulding',
    kind: 'toggle',
    default: true,
  },
];

const curvedHeadboardWallPanel = defineItem({
  id: 'curved-headboard-wall-panel',
  name: 'Curved headboard accent wall panel',
  category: 'bedroom',
  type: 'structure',
  group: 'Built-ins',
  mount: 'wall',
  wallSnap: true,
  defaultElevation: 0,
  tags: [
    'headboard wall',
    'accent wall',
    'arch panel',
    'curved wall panel',
    'wall moulding',
    'wall decor',
    'grasscloth',
    'bedroom wall',
    'tường cong',
    'vách đầu giường',
    'ốp tường đầu giường',
    'trang trí đầu giường',
  ],
  description:
    'A curved-top decorative headboard accent wall panel finished in textured natural grasscloth with a slim raised warm-white curved perimeter moulding — with adjustable top corner radius (up to a full arch) and an optional full-height backing wall.',
  defaultSize: { w: 2.1, d: 0.036, h: 2.5 },
  minSize: { w: 0.8, d: 0.02, h: 0.8 },
  maxSize: { w: 4.5, d: 0.12, h: 3.0 },
  slots: [
    matSlot('panel', 'Curved accent panel', 'grasscloth-natural'),
    matSlot('trim', 'Curved moulding trim', 'paint-warm-white'),
  ],
  params: curvedWallPanelParams,
  variants: [
    { id: 'oat-linen-white', name: 'Warm oat woven linen & white trim', materials: { panel: 'woven-oat-linen-wall', trim: 'paint-warm-white' } },
    { id: 'linen-white', name: 'Natural linen & white trim', materials: { panel: 'fabric-linen', trim: 'paint-warm-white' } },
    { id: 'greige-white', name: 'Warm greige & white trim', materials: { panel: 'paint-greige', trim: 'paint-warm-white' } },
    { id: 'sage-white', name: 'Sage grasscloth & white trim', materials: { panel: 'grasscloth-sage', trim: 'paint-warm-white' } },
    { id: 'oak-white', name: 'Light oak & white trim', materials: { panel: 'wood-oak-light', trim: 'paint-warm-white' } },
    { id: 'stone-oak', name: 'Stone weave & oak trim', materials: { panel: 'fabric-stone', trim: 'wood-oak-light' } },
  ],
  build: (size, p) => buildCurvedHeadboardWallPanel(size, p, false),
  planDetail: ({ w, d }) => [line([-w / 2, d / 2], [w / 2, d / 2])],
  models: [
    {
      id: 'arch-panel',
      name: 'Curved panel with moulding',
    },
    {
      id: 'with-backing',
      name: 'Curved panel on full-height backing wall',
      slots: [matSlot('backing', 'Full-height backing wall', 'paint-greige')],
      build: (size, p) => buildCurvedHeadboardWallPanel(size, p, true),
    },
  ],
});

// ---------------------------------------------------------------------------
// Floating pill-shaped sage & woven-rattan TV console with framed art & striped vase
// ---------------------------------------------------------------------------

/** Extrudes an X–Y elevation polygon cleanly forward along +Z from `z0` to `z0 + depth`. */
function zPrism(slot: string, ptsXY: V2[], z0: number, depth: number, opts?: { plan?: boolean }): Part {
  // Under Rx(+pi/2), local (x, y, z) maps to (x, -z, y); so negate Y and reverse winding.
  const outline: V2[] = ptsXY.map(([x, y]) => [x, -y] as V2).reverse();
  const base = prism(slot, outline, 0, depth, opts);
  const [cx, , cz] = base.position;
  return { ...base, position: [cx, -cz, z0], rotation: [Math.PI / 2, 0, 0] };
}

/** Closed C-shaped semicircular arc band in X–Y from angle `a0` to `a1` (radians). */
function xyArcBand(cx: number, cy: number, rOut: number, rIn: number, a0: number, a1: number, seg = 14): V2[] {
  const pts: V2[] = [];
  for (let i = 0; i <= seg; i++) {
    const a = a0 + ((a1 - a0) * i) / seg;
    pts.push([cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut]);
  }
  for (let i = seg; i >= 0; i--) {
    const a = a0 + ((a1 - a0) * i) / seg;
    pts.push([cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn]);
  }
  return pts;
}

/** Half-pill polygon in X–Y: straight inner edge at `xInner`, semicircular outer end at `cxArc`. */
function xyHalfPill(side: 'left' | 'right', xInner: number, cxArc: number, cy: number, r: number, seg = 14): V2[] {
  const pts: V2[] = [];
  if (side === 'left') {
    pts.push([xInner, cy + r]);
    for (let i = 0; i <= seg; i++) {
      const a = Math.PI / 2 + (Math.PI * i) / seg;
      pts.push([cxArc + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    pts.push([xInner, cy - r]);
  } else {
    pts.push([xInner, cy - r]);
    for (let i = 0; i <= seg; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / seg;
      pts.push([cxArc + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    pts.push([xInner, cy + r]);
  }
  return pts;
}

function pillTvRim(size: Size3, p?: ParamValues): number {
  return clamp(Number(p?.rimThick ?? 0.022), 0.014, Math.min(0.042, size.h * 0.24));
}

const pillTvParams: AssetParam[] = [
  {
    id: 'rimThick',
    label: 'Outer rim thickness',
    kind: 'length',
    default: 0.022,
    min: 0.014,
    max: 0.042,
    step: 0.002,
    handle: (size, p) => {
      const t = pillTvRim(size, p);
      return { at: [0, size.h - t, size.d / 2], dir: [0, -1, 0] };
    },
  },
];

function buildPillFloatingTvConsole(size: Size3, p?: ParamValues): Part[] {
  const { w, d, h } = size;
  const rOut = h / 2;
  const rimT = pillTvRim(size, p);
  const rIn = Math.max(0.02, rOut - rimT);
  const straightHalf = Math.max(0.04, w / 2 - rOut);
  const zBack = -d / 2;
  const zFront = d / 2;
  const recessD = Math.min(0.018, d * 0.12);
  const zRecess = zFront - recessD;

  const parts: Part[] = [];

  // 1. Rear solid pill-shaped sage outer shell (wall-flush back to recessed front face).
  const outerPillXY = roundRectPoints(0, h / 2, w, h, rOut - 0.001, 14);
  parts.push(zPrism('body', outerPillXY, zBack, d - recessD, { plan: true }));

  // 2. True 3D hollow recessed front pill bezel lip (top bar, bottom bar, left & right C-arcs + center mullion).
  const lipZ0 = zRecess - 0.002;
  const lipDepth = recessD + 0.002;
  parts.push(
    span('body', [-straightHalf, straightHalf], [h - rimT, h], [lipZ0, zFront], o),
    span('body', [-straightHalf, straightHalf], [0, rimT], [lipZ0, zFront], o),
    zPrism('body', xyArcBand(-straightHalf, h / 2, rOut, rIn, Math.PI / 2, (3 * Math.PI) / 2, 14), lipZ0, lipDepth, o),
    zPrism('body', xyArcBand(straightHalf, h / 2, rOut, rIn, -Math.PI / 2, Math.PI / 2, 14), lipZ0, lipDepth, o),
    span('body', [-0.0025, 0.0025], [rimT - 0.002, h - rimT + 0.002], [lipZ0, zFront - 0.007], o),
  );

  // 3. Two woven natural-rattan half-pill drawer fronts, cleanly recessed inside the sage lip.
  const rDrw = Math.max(0.015, rIn - 0.003);
  const drwZ0 = zRecess + 0.002;
  const drwZ1 = zFront - 0.006;
  const drwDepth = Math.max(0.005, drwZ1 - drwZ0);
  parts.push(
    zPrism('cane', xyHalfPill('left', -0.0035, -straightHalf, h / 2, rDrw, 14), drwZ0, drwDepth, o),
    zPrism('cane', xyHalfPill('right', 0.0035, straightHalf, h / 2, rDrw, 14), drwZ0, drwDepth, o),
  );

  // 4. Two minimalist matte-black turned round knobs centered on each drawer.
  const knobX = Math.max(0.08, (w / 2 - rimT) * 0.5);
  for (const s of [-1, 1]) {
    const kx = s * knobX;
    parts.push(
      { ...cyl('hardware', [0, 0, 0], 0.0055, 0.016, { segments: 12, plan: false }), position: [kx, h / 2, drwZ1 + 0.006], rotation: [Math.PI / 2, 0, 0] } as Part,
      { ...cyl('hardware', [0, 0, 0], 0.008, 0.009, { rTop: 0.0135, segments: 18, plan: false }), position: [kx, h / 2, drwZ1 + 0.015], rotation: [Math.PI / 2, 0, 0] } as Part,
    );
  }

  return parts;
}

/** Tabletop decorations matching the reference photo: left matte-black photo frame + right striped ceramic vase & arching olive-leaf branch. */
function buildPillTvProps(size: Size3): Part[] {
  const { w, d, h } = size;
  const yTop = h + 0.001;
  const straightHalf = Math.max(0.06, w / 2 - h / 2);
  const parts: Part[] = [];

  // 1. Left matte-black vertical tabletop photo frame with warm misty art print & easel back stand.
  const frX = -Math.min(straightHalf - 0.11, w * 0.31);
  const frZ = Math.min(0.02, d * 0.08);
  const frW = 0.155;
  const frH = 0.195;
  const frRot: V3 = [-0.14, 0.22, 0];
  parts.push(
    box('hardware', [frX, yTop + frH / 2 - 0.002, frZ], [frW, frH, 0.014], { bevel: 0.002, rotation: frRot, plan: false }),
    box('print', [frX + Math.sin(0.22) * 0.0085, yTop + frH / 2 - 0.001, frZ + Math.cos(0.22) * 0.0085], [frW - 0.03, frH - 0.03, 0.002], {
      rotation: frRot,
      plan: false,
    }),
    rod('hardware', [frX - Math.sin(0.22) * 0.01, yTop + frH * 0.45, frZ - Math.cos(0.22) * 0.01], [frX - Math.sin(0.22) * 0.055, yTop + 0.004, frZ - Math.cos(0.22) * 0.055], 0.004, o),
  );

  // 2. Right plump striped sage-and-white glazed ceramic bottle vase (compact height to stay clear below a wall TV).
  const vx = Math.min(straightHalf - 0.10, w * 0.29);
  const vz = Math.min(0.015, d * 0.06);
  const vaseProfile: V2[] = [
    [0, 0],
    [0.033, 0],
    [0.048, 0.024],
    [0.053, 0.056],
    [0.048, 0.090],
    [0.032, 0.118],
    [0.015, 0.135],
    [0.017, 0.146],
    [0.011, 0.146],
    [0.010, 0.132],
  ];
  parts.push(lathe('vase', [vx, yTop, vz], vaseProfile, { segments: 28, plan: false }));

  // 3. Compact arching dark-woody branch (~32 cm total above console top so it never blocks a wall-mounted TV).
  const stemPts: V3[] = [
    [vx, yTop + 0.125, vz],
    [vx + 0.016, yTop + 0.168, vz - 0.004],
    [vx + 0.038, yTop + 0.212, vz - 0.008],
    [vx + 0.064, yTop + 0.256, vz - 0.011],
    [vx + 0.092, yTop + 0.295, vz - 0.014],
  ];
  parts.push(...rodPath('hardware', stemPts, 0.0024, { segments: 8, plan: false }));

  // 6 compact paired oval olive-bronze leaves symmetrically flanking the low arching stem.
  for (let i = 0; i < 6; i++) {
    const t = (i + 0.5) / 6.3;
    const lxBase = vx + 0.01 + 0.072 * t ** 1.15;
    const lyBase = yTop + 0.142 + 0.136 * t;
    const lzBase = vz - 0.002 - 0.011 * t;
    const leafR = 0.0155 - i * 0.001;
    for (const s of [-1, 1]) {
      const offX = s * (0.014 + (1 - t) * 0.004);
      const offY = s * -0.005 + 0.002;
      const offZ = (i % 2 === 0 ? 1 : -1) * 0.004 * s;
      parts.push(
        sphere('foliage', [lxBase + offX, lyBase + offY, lzBase + offZ], leafR, {
          scale: [1.25, 0.68, 0.24],
          rotation: [0.18 * s, 0.25 * s, s * -0.35 - 0.25],
          plan: false,
        }),
      );
    }
  }

  // Low airy berry twig cluster crowning the branch tip (~32 cm max above console top).
  const topA = stemPts[4];
  const twigTips: V3[] = [
    [topA[0] + 0.024, topA[1] + 0.026, topA[2] - 0.008],
    [topA[0] - 0.016, topA[1] + 0.024, topA[2] + 0.008],
    [topA[0] + 0.038, topA[1] + 0.012, topA[2] + 0.006],
  ];
  for (const tip of twigTips) {
    parts.push(
      rod('hardware', topA, tip, 0.0014, { segments: 6, plan: false }),
      sphere('foliage', tip, 0.0055, o),
      sphere('foliage', [topA[0] * 0.45 + tip[0] * 0.55, topA[1] * 0.45 + tip[1] * 0.55 + 0.004, tip[2]], 0.0045, o),
    );
  }

  return parts;
}

const pillFloatingTvConsole = defineItem({
  id: 'pill-floating-tv-console',
  name: 'Sage & woven-rattan pill floating TV console',
  category: 'living',
  type: 'storage',
  group: 'Media units',
  mount: 'wall',
  wallSnap: true,
  defaultElevation: 0.36,
  tags: [
    'tv console',
    'tv unit',
    'media unit',
    'floating tv stand',
    'wall-mounted',
    'pill shape',
    'rounded',
    'sage green',
    'rattan',
    'cane',
    'kệ tivi',
    'kệ tivi treo tường',
    'tủ tivi',
  ],
  description:
    'A wall-mounted horizontal pill-shaped floating TV console in muted eucalyptus sage lacquer with a recessed front rim, two woven natural-rattan half-pill drawers with matte-black round knobs, and styled tabletop decor (a black photo frame and a sage-and-white striped ceramic vase with an arching olive-leaf branch).',
  defaultSize: { w: 1.5, d: 0.34, h: 0.24 },
  minSize: { w: 0.9, d: 0.24, h: 0.18 },
  maxSize: { w: 2.6, d: 0.48, h: 0.36 },
  price: { vnd: 4_200_000, estimate: true },
  slots: [
    matSlot('body', 'Sage console body', 'muted-sage-lacquer'),
    matSlot('cane', 'Woven rattan drawers', 'woven-rattan-drawer'),
    matSlot('hardware', 'Black knobs & frame', 'metal-black-matte'),
  ],
  params: pillTvParams,
  variants: [
    { id: 'warm-white', name: 'Warm white & rattan', materials: { body: 'paint-warm-white' } },
    { id: 'warm-oak', name: 'Warm oak & rattan', materials: { body: 'warm-natural-oak' } },
    { id: 'greige', name: 'Warm greige & rattan', materials: { body: 'laminate-greige' } },
  ],
  build: (size, p) => buildPillFloatingTvConsole(size, p),
  planDetail: ({ w, d }) => [
    line([-w / 2, d / 2 - 0.008], [w / 2, d / 2 - 0.008]),
    line([0, d / 2 - 0.018], [0, d / 2]),
  ],
  models: [
    {
      id: 'styled',
      name: 'Styled with vase & photo frame',
      slots: [
        matSlot('vase', 'Striped ceramic vase', 'striped-sage-ceramic'),
        matSlot('foliage', 'Branch & olive leaves', 'autumn-olive-leaves'),
        matSlot('print', 'Photo frame art', 'warm-mist-print'),
      ],
      props: (size) => buildPillTvProps(size),
    },
    {
      id: 'clean',
      name: 'Clean (console only)',
    },
  ],
});

// ---------------------------------------------------------------------------
// Wall-mounted sliding LED mirror with walnut pegboard, shelves & decor
// ---------------------------------------------------------------------------

function mirrorXSlidingParts(parts: Part[]): Part[] {
  return parts.map((p) => {
    const q: Part = { ...p, position: [-p.position[0], p.position[1], p.position[2]] };
    if (p.rotation) q.rotation = [p.rotation[0], -p.rotation[1], -p.rotation[2]];
    if (q.shape === 'prism') q.outline = q.outline.map(([x, z]) => [-x, z] as V2).reverse();
    return q;
  });
}

function slidingMirrorLayout({ w, d, h }: Size3) {
  const zBack = -d / 2;
  const zFront = d / 2;
  const mirW = w * 0.51;
  const mirX0 = -w / 2;
  const mirX1 = mirX0 + mirW;
  const mirCx = (mirX0 + mirX1) / 2;

  const pegW = w * 0.505;
  const pegX1 = w / 2;
  const pegX0 = pegX1 - pegW;
  const pegCx = (pegX0 + pegX1) / 2;

  const backZ1 = zBack + 0.020;
  const mirZ0 = backZ1 + 0.002;
  const mirZ1 = mirZ0 + 0.007;
  const doorZ0 = mirZ1 + 0.010;
  const doorZ1 = doorZ0 + 0.018;
  const pegFaceZ0 = doorZ1 + 0.001;
  const pegFaceZ1 = pegFaceZ0 + 0.002;
  const shelfD = clamp(zFront - pegFaceZ1 - 0.005, 0.045, 0.088);

  return { w, d, h, zBack, zFront, mirW, mirX0, mirX1, mirCx, pegW, pegX0, pegX1, pegCx, backZ1, mirZ0, mirZ1, doorZ0, doorZ1, pegFaceZ0, pegFaceZ1, shelfD };
}

/** Core sliding LED mirror + walnut pegboard panel + 4 pegs + 5 staggered rounded walnut shelves. */
function buildSlidingPegboardMirrorCore(size: Size3, mirrorLeft: boolean): Part[] {
  const g = slidingMirrorLayout(size);
  const parts: Part[] = [];
  const cornerR = 0.024;

  // 1. Rear walnut mirror board (left half).
  parts.push(
    zPrism('wood', roundRectPoints(g.mirCx, g.h / 2, g.mirW, g.h, cornerR, 6), g.zBack, g.backZ1 - g.zBack, { plan: true }),
  );

  // 2. Exposed top & bottom silver steel sliding drawer rails above and below the mirror glass.
  const trackH = 0.032;
  const trackMarginX = 0.028;
  for (const ty0 of [0.024, g.h - 0.024 - trackH]) {
    parts.push(
      span('mirror', [g.mirX0 + trackMarginX, g.mirX1 - 0.012], [ty0, ty0 + trackH], [g.mirZ0, g.mirZ1 + 0.003], { bevel: 0.002, plan: false }),
    );
  }

  // 3. Full-length rounded-corner mirror glass pane sitting cleanly between the steel rails.
  const glassW = Math.max(0.14, g.mirW - 0.044);
  const glassH = Math.max(0.5, g.h - 0.148);
  const glassR = Math.min(0.032, glassW * 0.16);
  const glassCx = g.mirX0 + 0.022 + glassW / 2;
  parts.push(
    zPrism('mirror', roundRectPoints(glassCx, g.h / 2, glassW, glassH, glassR, 8), g.mirZ0, g.mirZ1 - g.mirZ0, o),
  );

  // 4. Continuous glowing perimeter LED strip inset ~2.4 cm inside the rounded mirror glass + touch power icon.
  const ledInset = 0.024;
  const ledW = Math.max(0.08, glassW - ledInset * 2);
  const ledH = Math.max(0.3, glassH - ledInset * 2);
  const ledR = Math.min(0.036, ledW * 0.18);
  const ledT = 0.009;
  const ledZ0 = g.mirZ1 + 0.001;
  const ledZ1 = ledZ0 + 0.003;
  const lx0 = glassCx - ledW / 2;
  const lx1 = glassCx + ledW / 2;
  const ly0 = g.h / 2 - ledH / 2;
  const ly1 = g.h / 2 + ledH / 2;
  parts.push(
    // 4 straight glowing bars.
    span('light', [lx0 + ledR, lx1 - ledR], [ly1 - ledT, ly1], [ledZ0, ledZ1], o),
    span('light', [lx0 + ledR, lx1 - ledR], [ly0, ly0 + ledT], [ledZ0, ledZ1], o),
    span('light', [lx0, lx0 + ledT], [ly0 + ledR, ly1 - ledR], [ledZ0, ledZ1], o),
    span('light', [lx1 - ledT, lx1], [ly0 + ledR, ly1 - ledR], [ledZ0, ledZ1], o),
    // 4 smooth glowing rounded corner arcs.
    zPrism('light', xyArcBand(lx0 + ledR, ly1 - ledR, ledR, ledR - ledT, Math.PI / 2, Math.PI, 8), ledZ0, ledZ1 - ledZ0, o),
    zPrism('light', xyArcBand(lx1 - ledR, ly1 - ledR, ledR, ledR - ledT, 0, Math.PI / 2, 8), ledZ0, ledZ1 - ledZ0, o),
    zPrism('light', xyArcBand(lx0 + ledR, ly0 + ledR, ledR, ledR - ledT, Math.PI, (3 * Math.PI) / 2, 8), ledZ0, ledZ1 - ledZ0, o),
    zPrism('light', xyArcBand(lx1 - ledR, ly0 + ledR, ledR, ledR - ledT, (3 * Math.PI) / 2, Math.PI * 2, 8), ledZ0, ledZ1 - ledZ0, o),
    // Subtle glowing touch power icon on mid-right of mirror.
    { ...torus('light', [0, 0, 0], 0.013, 0.0022, o), position: [glassCx + glassW * 0.30, g.h * 0.43, ledZ1 + 0.001] } as Part,
  );

  // 5. Front sliding walnut pegboard door (right half, proud of the mirror plane).
  parts.push(
    zPrism('wood', roundRectPoints(g.pegCx, g.h / 2, g.pegW, g.h, cornerR, 6), g.doorZ0, g.doorZ1 - g.doorZ0, { plan: true }),
    // Front perforated pegboard face inset 3 mm in X/Y and 1 mm proud in Z so zero coplanar clash.
    zPrism('pegboard', roundRectPoints(g.pegCx, g.h / 2, g.pegW - 0.006, g.h - 0.006, cornerR - 0.002, 6), g.pegFaceZ0, g.pegFaceZ1 - g.pegFaceZ0, o),
  );

  // 6. Top row of 4 turned wooden peg hooks (for scarf, yellow charm & headphones).
  const pegY = g.h * 0.895;
  for (const fx of [0.14, 0.42, 0.58, 0.78]) {
    const px = g.pegX0 + g.pegW * fx;
    parts.push(
      { ...cyl('wood', [0, 0, 0], 0.008, 0.032, { segments: 12, plan: false }), position: [px, pegY, g.pegFaceZ1 + 0.015], rotation: [Math.PI / 2, 0, 0] } as Part,
      sphere('wood', [px, pegY, g.pegFaceZ1 + 0.033], 0.012, o),
    );
  }

  // 7. Five staggered rounded-edge walnut pegboard shelves (top to bottom, matching the reference layout).
  const shelfT = 0.016;
  const shelves: [number, number, number][] = [
    [0.50, 0.36, 0.65], // Shelf 1: reed diffuser + round white clock
    [0.64, 0.40, 0.48], // Shelf 2: dried flower bud vase + framed portrait on book
    [0.36, 0.58, 0.36], // Shelf 3: mini cactus pot + leaning coastal postcard
    [0.64, 0.38, 0.19], // Shelf 4: retro mechanical flip clock
    [0.42, 0.72, 0.045], // Shelf 5: retro Bluetooth speaker + compact camera
  ];
  for (const [fx, fw, fy] of shelves) {
    const sw = Math.max(0.10, g.pegW * fw);
    const sx = clamp(g.pegX0 + g.pegW * fx, g.pegX0 + sw / 2 + 0.018, g.pegX1 - sw / 2 - 0.018);
    const sy = g.h * fy;
    parts.push(
      span('wood', [sx - sw / 2, sx + sw / 2], [sy, sy + shelfT], [g.pegFaceZ1 + 0.001, g.pegFaceZ1 + g.shelfD], { bevel: 0.004, plan: false }),
    );
  }

  return mirrorLeft ? parts : mirrorXSlidingParts(parts);
}

/** Curated pegboard decorations matching the photo: scarf, smiley charm, headphones, diffuser, clock, art, cactus, flip clock, retro speaker & camera. */
function buildSlidingPegboardMirrorProps(size: Size3, mirrorLeft: boolean): Part[] {
  const g = slidingMirrorLayout(size);
  const parts: Part[] = [];
  const zFace = g.pegFaceZ1;
  const zShelfMid = zFace + g.shelfD * 0.50;
  const pegY = g.h * 0.895;
  const shelfT = 0.016;
  const maxR = Math.min(0.032, g.shelfD * 0.40);

  // 1. Top row hanging props: draped beige scarf (peg 1), yellow smiley charm (peg 2), cream headphones (pegs 3–4).
  const scarfX = g.pegX0 + g.pegW * 0.14;
  for (let i = 0; i < 4; i++) {
    const dx = (i - 1.5) * 0.022;
    const len = 0.19 + (i % 2) * 0.035;
    parts.push(
      cyl('cream', [scarfX + dx, pegY - len * 0.48, zFace + 0.022 + (i % 2) * 0.006], 0.014, len, {
        rTop: 0.008,
        segments: 10,
        rotation: [0, 0, dx * 1.4],
        plan: false,
      }),
    );
  }
  const charmX = g.pegX0 + g.pegW * 0.42;
  parts.push(
    rod('cream', [charmX, pegY - 0.005, zFace + 0.022], [charmX, pegY - 0.055, zFace + 0.024], 0.003, o),
    sphere('accent', [charmX, pegY - 0.075, zFace + 0.026], Math.min(0.030, maxR), { scale: [1, 1.05, 0.58], plan: false }),
  );
  const hpX = g.pegX0 + g.pegW * 0.74;
  const hpR = Math.min(0.062, g.pegW * 0.13);
  parts.push(
    { ...torus('cream', [0, 0, 0], hpR, 0.009, { arc: Math.PI, plan: false }), position: [hpX, pegY - 0.055, zFace + 0.024] } as Part,
    cyl('cream', [hpX - hpR + 0.004, pegY - 0.078, zFace + 0.026], 0.018, 0.044, { segments: 14, scale: [0.85, 1, 0.75], plan: false }),
    cyl('cream', [hpX + hpR - 0.004, pegY - 0.078, zFace + 0.026], 0.018, 0.044, { segments: 14, scale: [0.85, 1, 0.75], plan: false }),
  );

  // Helper matching the shelf positions above.
  const shelfAt = (fx: number, fw: number, fy: number) => {
    const sw = Math.max(0.10, g.pegW * fw);
    const sx = clamp(g.pegX0 + g.pegW * fx, g.pegX0 + sw / 2 + 0.018, g.pegX1 - sw / 2 - 0.018);
    const sy = g.h * fy + shelfT + 0.001;
    return { sx, sy, sw };
  };

  // 2. Shelf 1: dark reed diffuser bottle with 4 wooden reeds + round white desk clock.
  const s1 = shelfAt(0.50, 0.36, 0.65);
  const diffX = s1.sx - s1.sw * 0.25;
  parts.push(
    cyl('dark', [diffX, s1.sy + 0.028, zShelfMid], Math.min(0.022, maxR * 0.8), 0.056, { segments: 16, plan: false }),
    cyl('cream', [diffX, s1.sy + 0.062, zShelfMid], 0.010, 0.010, { segments: 12, plan: false }),
  );
  for (let k = 0; k < 4; k++) {
    const sp = (k - 1.5) * 0.016;
    parts.push(rod('wood', [diffX, s1.sy + 0.055, zShelfMid], [diffX + sp, s1.sy + 0.14, zShelfMid - 0.006], 0.0016, o));
  }
  const clkX = s1.sx + s1.sw * 0.25;
  const clkR = Math.min(0.032, s1.sw * 0.22);
  parts.push(
    { ...cyl('dark', [0, 0, 0], clkR, 0.018, { segments: 24, plan: false }), position: [clkX, s1.sy + clkR, zShelfMid], rotation: [Math.PI / 2, 0, 0] } as Part,
    { ...cyl('cream', [0, 0, 0], clkR - 0.004, 0.004, { segments: 24, plan: false }), position: [clkX, s1.sy + clkR, zShelfMid + 0.010], rotation: [Math.PI / 2, 0, 0] } as Part,
  );

  // 3. Shelf 2: tiny dried-flower vase + brass-framed portrait resting on a slim book.
  const s2 = shelfAt(0.64, 0.40, 0.48);
  parts.push(
    span('cream', [s2.sx - s2.sw * 0.20, s2.sx + s2.sw * 0.38], [s2.sy, s2.sy + 0.014], [zFace + 0.010, zFace + g.shelfD - 0.008], o),
    box('accent', [s2.sx + s2.sw * 0.09, s2.sy + 0.072, zFace + 0.022], [Math.min(0.11, s2.sw * 0.56), 0.115, 0.010], { rotation: [-0.08, 0, 0], plan: false }),
    box('cream', [s2.sx + s2.sw * 0.09, s2.sy + 0.072, zFace + 0.028], [Math.min(0.092, s2.sw * 0.46), 0.096, 0.002], { rotation: [-0.08, 0, 0], plan: false }),
    cyl('dark', [s2.sx - s2.sw * 0.34, s2.sy + 0.025, zShelfMid], 0.012, 0.050, { segments: 12, plan: false }),
    rod('wood', [s2.sx - s2.sw * 0.34, s2.sy + 0.048, zShelfMid], [s2.sx - s2.sw * 0.38, s2.sy + 0.11, zShelfMid], 0.0018, o),
  );

  // 4. Shelf 3: small white ceramic pot with plump green mini cactus + leaning postcard print.
  const s3 = shelfAt(0.36, 0.58, 0.36);
  const potX = s3.sx - s3.sw * 0.28;
  const potR = Math.min(0.028, maxR * 0.9);
  parts.push(
    cyl('cream', [potX, s3.sy + 0.015, zShelfMid], potR, 0.030, { rTop: potR * 0.92, segments: 18, plan: false }),
    sphere('plant', [potX, s3.sy + 0.044, zShelfMid], potR * 0.68, { scale: [0.85, 1.35, 0.85], plan: false }),
    sphere('plant', [potX - potR * 0.45, s3.sy + 0.040, zShelfMid], potR * 0.38, { scale: [0.8, 1.1, 0.8], plan: false }),
    box('cream', [s3.sx + s3.sw * 0.18, s3.sy + 0.055, zFace + 0.022], [Math.min(0.095, s3.sw * 0.36), 0.11, 0.008], { rotation: [-0.10, 0, 0], plan: false }),
    box('accent', [s3.sx + s3.sw * 0.18, s3.sy + 0.055, zFace + 0.027], [Math.min(0.078, s3.sw * 0.29), 0.092, 0.002], { rotation: [-0.10, 0, 0], plan: false }),
  );

  // 5. Shelf 4: retro silver-stand black mechanical flip clock ("10 | 35").
  const s4 = shelfAt(0.64, 0.38, 0.19);
  const flipW = Math.min(0.055, s4.sw * 0.30);
  parts.push(
    cyl('mirror', [s4.sx, s4.sy + 0.005, zShelfMid], Math.min(0.026, maxR * 0.85), 0.010, { segments: 18, plan: false }),
    cyl('mirror', [s4.sx, s4.sy + 0.055, zShelfMid], 0.008, 0.092, { segments: 14, plan: false }),
    span('dark', [s4.sx - flipW - 0.005, s4.sx - 0.005], [s4.sy + 0.040, s4.sy + 0.098], [zShelfMid - 0.010, zShelfMid + 0.010], { bevel: 0.002, plan: false }),
    span('dark', [s4.sx + 0.005, s4.sx + flipW + 0.005], [s4.sy + 0.040, s4.sy + 0.098], [zShelfMid - 0.010, zShelfMid + 0.010], { bevel: 0.002, plan: false }),
    span('cream', [s4.sx - flipW + 0.004, s4.sx - 0.012], [s4.sy + 0.066, s4.sy + 0.072], [zShelfMid + 0.011, zShelfMid + 0.013], o),
    span('cream', [s4.sx + 0.012, s4.sx + flipW - 0.004], [s4.sy + 0.066, s4.sy + 0.072], [zShelfMid + 0.011, zShelfMid + 0.013], o),
  );

  // 6. Shelf 5 (bottom wide shelf): retro silver/cream Bluetooth radio speaker + compact black-and-silver camera.
  const s5 = shelfAt(0.42, 0.72, 0.045);
  const spkW = Math.min(0.155, s5.sw * 0.48);
  const spkX = s5.sx - s5.sw * 0.21;
  const spkD = Math.min(0.050, g.shelfD * 0.65);
  parts.push(
    span('cream', [spkX - spkW / 2, spkX + spkW / 2], [s5.sy, s5.sy + 0.078], [zShelfMid - spkD / 2, zShelfMid + spkD / 2], { bevel: 0.006, plan: false }),
    span('dark', [spkX - spkW * 0.42, spkX + spkW * 0.42], [s5.sy + 0.056, s5.sy + 0.068], [zShelfMid + spkD / 2 + 0.001, zShelfMid + spkD / 2 + 0.003], o),
  );
  const camW = Math.min(0.088, s5.sw * 0.28);
  const camX = s5.sx + s5.sw * 0.27;
  const camD = Math.min(0.036, g.shelfD * 0.50);
  parts.push(
    span('dark', [camX - camW / 2, camX + camW / 2], [s5.sy, s5.sy + 0.044], [zShelfMid - camD / 2, zShelfMid + camD / 2], { bevel: 0.003, plan: false }),
    span('cream', [camX - camW / 2 + 0.002, camX + camW / 2 - 0.002], [s5.sy + 0.045, s5.sy + 0.056], [zShelfMid - camD / 2 + 0.002, zShelfMid + camD / 2 - 0.002], o),
    { ...cyl('dark', [0, 0, 0], 0.017, 0.020, { segments: 18, plan: false }), position: [camX + 0.006, s5.sy + 0.024, zShelfMid + camD / 2 + 0.009], rotation: [Math.PI / 2, 0, 0] } as Part,
    { ...cyl('mirror', [0, 0, 0], 0.012, 0.004, { segments: 18, plan: false }), position: [camX + 0.006, s5.sy + 0.024, zShelfMid + camD / 2 + 0.020], rotation: [Math.PI / 2, 0, 0] } as Part,
  );

  return mirrorLeft ? parts : mirrorXSlidingParts(parts);
}

const SLIDING_MIRROR_PROP_SLOTS = [
  matSlot('cream', 'Headphones, scarf & speaker', 'fabric-boucle'),
  matSlot('dark', 'Diffuser, flip clock & camera', 'metal-black-matte'),
  matSlot('accent', 'Smiley charm & brass frame', 'charm-mustard-yellow'),
  matSlot('plant', 'Mini cactus', 'cactus-moss-green'),
];

const slidingPegboardLedMirror = defineItem({
  id: 'sliding-pegboard-led-mirror',
  name: 'Sliding LED wall mirror with walnut pegboard',
  category: 'bedroom',
  type: 'decor',
  group: 'Mirrors',
  mount: 'wall',
  wallSnap: true,
  defaultElevation: 0.30,
  resizable: { w: true, d: true, h: true },
  tags: [
    'sliding mirror',
    'wall mirror',
    'full length mirror',
    'LED mirror',
    'pegboard',
    'wooden pegboard',
    'walnut mirror',
    'shelves',
    'bedroom',
    'hallway',
    'gương trượt',
    'gương treo tường',
    'gương toàn thân',
    'gương LED',
    'bảng lỗ gỗ',
  ],
  description:
    'A wall-mounted sliding full-length LED mirror paired with a warm walnut pegboard organizer door on exposed steel rails, complete with wooden pegs, five staggered shelves, a draped scarf, headphones, smiley charm, reed diffuser, clocks, framed prints, mini cactus, retro speaker and camera.',
  defaultSize: { w: 0.96, d: 0.16, h: 1.56 },
  minSize: { w: 0.74, d: 0.12, h: 1.25 },
  maxSize: { w: 1.35, d: 0.22, h: 1.95 },
  price: { vnd: 3_650_000, estimate: true },
  slots: [
    matSlot('wood', 'Walnut frame & shelves', 'warm-walnut-wood'),
    matSlot('pegboard', 'Walnut pegboard', 'walnut-pegboard-mat'),
    matSlot('mirror', 'Mirror & steel rails', 'glass-mirror'),
    matSlot('light', 'Mirror LED strip', 'sliding-mirror-led'),
  ],
  light: {
    color: '#f2f6ff',
    intensity: 0.42,
    distance: 2.6,
    y: 0.80,
    heads: [{ x: -0.24, y: 0.80, z: -0.02 }],
  },
  variants: [
    { id: 'natural-oak', name: 'Natural oak', materials: { wood: 'warm-natural-oak' } },
    { id: 'dark-walnut', name: 'Dark walnut', materials: { wood: 'wood-walnut' } },
    { id: 'warm-white', name: 'Warm white frame', materials: { wood: 'paint-warm-white' } },
  ],
  build: (size) => buildSlidingPegboardMirrorCore(size, true),
  planDetail: ({ w, d }) => [
    line([-w / 2, -d / 2 + 0.025], [0, -d / 2 + 0.025]),
    line([0, -d / 2 + 0.055], [w / 2, -d / 2 + 0.055]),
  ],
  models: [
    {
      id: 'open-right',
      name: 'Open: mirror left, styled pegboard right',
      slots: SLIDING_MIRROR_PROP_SLOTS,
      props: (size) => buildSlidingPegboardMirrorProps(size, true),
    },
    {
      id: 'open-left',
      name: 'Open: styled pegboard left, mirror right',
      slots: SLIDING_MIRROR_PROP_SLOTS,
      build: (size) => buildSlidingPegboardMirrorCore(size, false),
      props: (size) => buildSlidingPegboardMirrorProps(size, false),
    },
    {
      id: 'open-clean',
      name: 'Open: empty shelves (no decor)',
    },
  ],
});

// ---------------------------------------------------------------------------
// 50 × 100 cm white slotted pegboard with Blade V9 racket, navy backpack, 3 balls & green cap
// ---------------------------------------------------------------------------

function tennisPegboardGeo({ w, d, h }: Size3) {
  const zBack = -d / 2;
  const zFront = d / 2;
  const zBoard = zBack + 0.028;
  const sx = w / 0.50;
  const sy = h / 1.00;
  const basketCx = -0.105 * sx;
  const basketY0 = 0.095 * sy;
  const basketW = 0.225 * sx;
  const basketH = 0.072 * sy;
  const basketD = clamp(zFront - zBoard - 0.04, 0.068, 0.094);
  return { w, d, h, zBack, zFront, zBoard, sx, sy, basketCx, basketY0, basketW, basketH, basketD };
}

/** Shared rounded-corner white slotted pegboard backing & front face (identical plan outline across all models). */
function buildTennisPegboardBoard(size: Size3): Part[] {
  const g = tennisPegboardGeo(size);
  return [
    // Hidden rear mounting standoff + rounded-corner white board + front slotted pegboard face (zero coplanar clash).
    span('boardEdge', [-g.w * 0.42, g.w * 0.42], [g.h * 0.06, g.h * 0.94], [g.zBack, g.zBack + 0.012], o),
    zPrism('boardEdge', roundRectPoints(0, g.h / 2, g.w, g.h, 0.012, 5), g.zBack + 0.013, 0.012, { plan: true }),
    zPrism('board', roundRectPoints(0, g.h / 2, g.w - 0.004, g.h - 0.004, 0.010, 5), g.zBack + 0.026, 0.002, o),
  ];
}

/** Helper to add a matte-black pegboard hook at `[hx, hy]`. */
function pegHookParts(hx: number, hy: number, zBoard: number): Part[] {
  return [
    { ...cyl('hooks', [0, 0, 0], 0.013, 0.008, { segments: 14, plan: false }), position: [hx, hy, zBoard + 0.006], rotation: [Math.PI / 2, 0, 0] } as Part,
    rod('hooks', [hx, hy, zBoard + 0.008], [hx, hy + 0.015, zBoard + 0.034], 0.0042, o),
  ];
}

/** Helper to add a matte-black wire mesh basket on the pegboard. */
function pegWireBasketParts(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Part[] {
  const parts: Part[] = [];
  const wr = 0.0024;
  for (const y of [y0, y1]) {
    parts.push(
      rod('hooks', [x0, y, z0], [x1, y, z0], wr, o),
      rod('hooks', [x0, y, z1], [x1, y, z1], wr, o),
      rod('hooks', [x0, y, z0], [x0, y, z1], wr, o),
      rod('hooks', [x1, y, z0], [x1, y, z1], wr, o),
    );
  }
  for (let i = 0; i <= 5; i++) {
    const rx = lerp(x0, x1, i / 5);
    parts.push(rod('hooks', [rx, y0, z1], [rx, y1, z1], wr * 0.82, o));
    if (i === 0 || i === 5) parts.push(rod('hooks', [rx, y0, z0], [rx, y1, z0], wr * 0.85, o));
    if (i > 0 && i < 5) parts.push(rod('hooks', [rx, y0, z0], [rx, y0, z1], wr * 0.8, o));
  }
  const zMid = (z0 + z1) / 2;
  parts.push(
    rod('hooks', [x0, y0, zMid], [x0, y1, zMid], wr * 0.8, o),
    rod('hooks', [x1, y0, zMid], [x1, y1, zMid], wr * 0.8, o),
  );
  return parts;
}

/** Core white slotted pegboard (50 × 100 cm), black hooks, and bottom-left wire tennis-ball basket. */
function buildTennisPegboardCore(size: Size3): Part[] {
  const g = tennisPegboardGeo(size);
  const parts: Part[] = buildTennisPegboardBoard(size);

  // 3 matte-black pegboard hooks (backpack top-left, Blade V9 top-right, green cap bottom-right).
  for (const [hx, hy] of [
    [-0.088 * g.sx, 0.875 * g.sy],
    [0.125 * g.sx, 0.910 * g.sy],
    [0.130 * g.sx, 0.255 * g.sy],
  ] as V2[]) {
    parts.push(...pegHookParts(hx, hy, g.zBoard));
  }

  // Bottom-left matte-black wire mesh basket for 3 tennis balls.
  const x0 = g.basketCx - g.basketW / 2;
  const x1 = g.basketCx + g.basketW / 2;
  const z0 = g.zBoard + 0.005;
  parts.push(...pegWireBasketParts(x0, x1, g.basketY0, g.basketY0 + g.basketH, z0, z0 + g.basketD));

  return parts;
}

/** Tennis gear hanging on the 50 × 100 cm white pegboard: Blade V9 emerald racket, navy drawstring bag + mint-jade bottle & charms, 3 tennis balls & green baseball cap. */
function buildTennisPegboardGear(size: Size3): Part[] {
  const g = tennisPegboardGeo(size);
  const parts: Part[] = [];
  const availD = g.zFront - g.zBoard - 0.006;

  // ── 1. Wilson Blade V9 emerald green tennis racket with mint-jade overgrip (top-right) ──
  const rx = 0.125 * g.sx;
  const zR = g.zBoard + 0.028;
  const headW = Math.min(0.205 * g.sx, g.w * 0.42);
  const headH = 0.265 * g.sy;
  const headCy = 0.755 * g.sy;
  const baseTorusR = 0.11;
  parts.push(
    // Emerald metallic oval frame hoop.
    torus('racket', [rx, headCy, zR], baseTorusR, 0.0105, {
      scale: [(headW / 2) / baseTorusR, (headH / 2) / baseTorusR, 0.85],
      plan: false,
    }),
    // See-through string bed stretched cleanly inside the hoop.
    {
      ...cyl('strings', [0, 0, 0], 0.10, 0.002, { segments: 28, plan: false }),
      position: [rx, headCy, zR],
      rotation: [Math.PI / 2, 0, 0],
      scale: [(headW / 2 - 0.008) / 0.10, 1, (headH / 2 - 0.008) / 0.10],
    } as Part,
    // Emerald Y-throat arms + throat bridge bar.
    rod('racket', [rx - headW * 0.24, headCy - headH * 0.43, zR], [rx - 0.008, 0.535 * g.sy, zR], 0.0085, o),
    rod('racket', [rx + headW * 0.24, headCy - headH * 0.43, zR], [rx + 0.008, 0.535 * g.sy, zR], 0.0085, o),
    rod('racket', [rx - headW * 0.17, headCy - headH * 0.46, zR], [rx + headW * 0.17, headCy - headH * 0.46, zR], 0.0065, o),
    // Black finishing tape collar above the mint-jade overgrip.
    cyl('hooks', [rx, 0.525 * g.sy, zR], 0.0155, 0.018 * g.sy, { segments: 14, plan: false }),
    // Mint-jade overgrip handle + emerald butt cap.
    cyl('jade', [rx, 0.430 * g.sy, zR], 0.0145, 0.168 * g.sy, { segments: 16, plan: false }),
    cyl('racket', [rx, 0.340 * g.sy, zR], 0.0175, 0.012 * g.sy, { rTop: 0.015, segments: 14, plan: false }),
  );

  // ── 2. Navy drawstring tennis backpack with mint-jade water bottle & cute charms (top-left) ──
  const bx = -0.088 * g.sx;
  const bagW = Math.min(0.162 * g.sx, g.w * 0.34);
  const bagH = 0.315 * g.sy;
  const bagD = clamp(availD * 0.60, 0.075, 0.112);
  const bagY0 = 0.485 * g.sy;
  const bagY1 = bagY0 + bagH;
  const bagZ0 = g.zBoard + 0.008;
  const bagZ1 = bagZ0 + bagD;
  const bagZMid = (bagZ0 + bagZ1) / 2;
  const botX = Math.max(-g.w / 2 + 0.032, bx - bagW / 2 - 0.022 * g.sx);
  const botR = Math.min(0.025, bagD * 0.28);
  const botZ = bagZMid + 0.012;
  const botY0 = bagY0 + 0.120 * g.sy;
  parts.push(
    // Top black hanging loop hooked on Hook 1.
    { ...torus('bag', [0, 0, 0], 0.022, 0.005, { arc: Math.PI, plan: false }), position: [bx, bagY1 + 0.042 * g.sy, g.zBoard + 0.028] } as Part,
    // Main soft rounded navy drawstring body.
    span('bag', [bx - bagW / 2, bx + bagW / 2], [bagY0, bagY1], [bagZ0, bagZ1], { bevel: Math.min(0.030, bagD * 0.35), plan: false }),
    // Gathered drawstring top cinch collar.
    cyl('bag', [bx, bagY1 + 0.022 * g.sy, bagZMid - 0.006], bagW * 0.36, 0.052 * g.sy, { rTop: bagW * 0.26, segments: 18, scale: [1, 1, 0.68], plan: false }),
    // Left black mesh side pocket cradling the mint-jade water bottle + right slim zipped accessory pocket.
    cyl('hooks', [botX, bagY0 + 0.078 * g.sy, botZ], botR + 0.005, 0.115 * g.sy, { segments: 16, plan: false }),
    span('bag', [bx + bagW * 0.14, bx + bagW * 0.44], [bagY0 + 0.09 * g.sy, bagY0 + 0.20 * g.sy], [bagZ1 - 0.004, bagZ1 + 0.022], { bevel: 0.009, plan: false }),
    // Mint-jade insulated water bottle proudly standing out of the left mesh pocket (matching racket overgrip color!).
    cyl('jade', [botX, botY0 + 0.068 * g.sy, botZ], botR, 0.136 * g.sy, { segments: 18, plan: false }),
    cyl('jade', [botX, botY0 + 0.148 * g.sy, botZ], botR * 0.74, 0.024 * g.sy, { segments: 16, plan: false }),
    { ...torus('jade', [0, 0, 0], 0.017, 0.004, { arc: Math.PI, plan: false }), position: [botX, botY0 + 0.164 * g.sy, botZ] } as Part,
  );
  // Bright optic-yellow round plush tennis-ball zipper pouch hanging on the right front strap + tiny cream bunny charm.
  const pouchX = bx + bagW * 0.44;
  const pouchY = bagY0 + 0.175 * g.sy;
  const pouchZ = Math.min(g.zFront - 0.024, bagZ1 + 0.018);
  parts.push(
    sphere('ball', [pouchX, pouchY, pouchZ], Math.min(0.030, bagW * 0.16), { scale: [1, 1, 0.62], plan: false }),
    // Tiny cute cream bunny plush charm at lower-front left holding a mini tennis ball.
    sphere('boardEdge', [bx - bagW * 0.18, bagY0 + 0.075 * g.sy, Math.min(g.zFront - 0.016, bagZ1 + 0.010)], 0.016, o),
    sphere('boardEdge', [bx - bagW * 0.18 - 0.007, bagY0 + 0.098 * g.sy, Math.min(g.zFront - 0.016, bagZ1 + 0.010)], 0.0055, { scale: [0.8, 1.8, 0.7], plan: false }),
    sphere('boardEdge', [bx - bagW * 0.18 + 0.007, bagY0 + 0.098 * g.sy, Math.min(g.zFront - 0.016, bagZ1 + 0.010)], 0.0055, { scale: [0.8, 1.8, 0.7], plan: false }),
    sphere('ball', [bx - bagW * 0.18, bagY0 + 0.056 * g.sy, Math.min(g.zFront - 0.012, bagZ1 + 0.018)], 0.009, o),
  );

  // ── 3. Three optic-yellow tennis balls sitting side-by-side inside the black wire basket ──
  const ballR = Math.min(0.032, g.basketW / 7.2, g.basketD * 0.38);
  const ballZ = g.zBoard + 0.005 + g.basketD * 0.50;
  for (const off of [-0.068, 0, 0.068]) {
    parts.push(sphere('ball', [g.basketCx + off * g.sx, g.basketY0 + ballR + 0.003, ballZ], ballR, o));
  }

  // ── 4. Forest-green baseball cap hanging on the bottom-right hook ──
  const capX = 0.130 * g.sx;
  const capY = 0.195 * g.sy;
  const capR = Math.min(0.066 * g.sx, g.w * 0.14);
  const capZ = Math.min(g.zFront - capR * 0.78, g.zBoard + 0.052);
  // Domed green 6-panel crown + crown button + curved forward-downward visor brim.
  const brimPts: V2[] = [
    [-capR * 0.92, 0],
    [-capR * 0.78, 0.048],
    [-capR * 0.35, 0.072],
    [0, 0.078],
    [capR * 0.35, 0.072],
    [capR * 0.78, 0.048],
    [capR * 0.92, 0],
  ];
  parts.push(
    sphere('cap', [capX, capY, capZ], capR, { scale: [1.05, 0.96, 0.72], plan: false }),
    sphere('cap', [capX, capY + capR * 0.08, capZ + capR * 0.73], 0.007, o),
    {
      ...prism('cap', brimPts, 0, 0.007, o),
      position: [capX, capY - capR * 0.88, capZ + 0.022],
      rotation: [0.58, 0, 0],
    } as Part,
  );

  return parts;
}

const TENNIS_PEGBOARD_GEAR_SLOTS = [
  matSlot('racket', 'Blade V9 emerald frame', 'blade-v9-emerald'),
  matSlot('strings', 'Racket strings', 'tennis-strings-bed'),
  matSlot('jade', 'Mint-jade grip & bottle', 'jade-mint-grip'),
  matSlot('bag', 'Navy tennis backpack', 'navy-tennis-bag'),
  matSlot('ball', 'Tennis balls & pouch', 'tennis-ball-yellow'),
  matSlot('cap', 'Green baseball cap', 'cap-forest-green'),
];

/** Entryway pegboard core: identical white slotted board + 5 black hooks, top-right white tray shelf & bottom-right wire basket. */
function buildEntrywayPegboardCore(size: Size3): Part[] {
  const g = tennisPegboardGeo(size);
  const availD = g.zFront - g.zBoard - 0.008;
  const parts: Part[] = buildTennisPegboardBoard(size);

  // 5 matte-black pegboard hooks (cap top-left, house keys, car key, ID lanyard, canvas tote bottom-left).
  for (const [hx, hy] of [
    [-0.125 * g.sx, 0.870 * g.sy],
    [-0.165 * g.sx, 0.615 * g.sy],
    [-0.045 * g.sx, 0.615 * g.sy],
    [0.115 * g.sx, 0.635 * g.sy],
    [-0.120 * g.sx, 0.425 * g.sy],
  ] as V2[]) {
    parts.push(...pegHookParts(hx, hy, g.zBoard));
  }

  // Top-right white SKÅDIS-style entryway catch-all tray shelf with slim front lip & black underside brackets.
  const shelfX0 = 0.005 * g.sx;
  const shelfX1 = 0.215 * g.sx;
  const shelfY = 0.775 * g.sy;
  const shelfD = clamp(availD * 0.54, 0.068, 0.095);
  const shelfZ0 = g.zBoard + 0.005;
  const shelfZ1 = shelfZ0 + shelfD;
  parts.push(
    span('hooks', [shelfX0, shelfX1], [shelfY, shelfY + 0.008], [shelfZ0, shelfZ1], { bevel: 0.002, plan: false }),
    span('hooks', [shelfX0, shelfX1], [shelfY + 0.006, shelfY + 0.022], [shelfZ1 - 0.006, shelfZ1], { bevel: 0.0015, plan: false }),
    // Two underside black steel mounting brackets.
    span('hooks', [shelfX0 + 0.022, shelfX0 + 0.032], [shelfY - 0.022, shelfY - 0.001], [shelfZ0 + 0.002, shelfZ0 + shelfD * 0.65], o),
    span('hooks', [shelfX1 - 0.032, shelfX1 - 0.022], [shelfY - 0.022, shelfY - 0.001], [shelfZ0 + 0.002, shelfZ0 + shelfD * 0.65], o),
  );

  // Bottom-right matte-black wire catch-all basket for mail envelopes, pocket sanitizer & coin pouch.
  const bx0 = 0.005 * g.sx;
  const bx1 = 0.215 * g.sx;
  const by0 = 0.115 * g.sy;
  const by1 = 0.195 * g.sy;
  const bz0 = g.zBoard + 0.005;
  const bz1 = bz0 + clamp(availD * 0.50, 0.065, 0.088);
  parts.push(...pegWireBasketParts(bx0, bx1, by0, by1, bz0, bz1));

  return parts;
}

/** Entryway daily essentials hanging on the white pegboard: cap, sunglasses & wallet tray, house keys, car key fob, employee ID badge lanyard, canvas tote & mail basket. */
function buildEntrywayPegboardProps(size: Size3): Part[] {
  const g = tennisPegboardGeo(size);
  const availD = g.zFront - g.zBoard - 0.008;
  const zH = g.zBoard + 0.026;
  const parts: Part[] = [];

  // ── 1. Forest-green baseball cap (top-left) ──
  const capX = -0.125 * g.sx;
  const capY = 0.802 * g.sy;
  const capR = Math.min(0.065 * g.sx, g.w * 0.14);
  const capZ = Math.min(g.zFront - capR * 0.78, g.zBoard + 0.052);
  const brimPts: V2[] = [
    [-capR * 0.92, 0],
    [-capR * 0.78, 0.048],
    [-capR * 0.35, 0.072],
    [0, 0.078],
    [capR * 0.35, 0.072],
    [capR * 0.78, 0.048],
    [capR * 0.92, 0],
  ];
  parts.push(
    sphere('cap', [capX, capY, capZ], capR, { scale: [1.05, 0.96, 0.72], plan: false }),
    sphere('cap', [capX, capY + capR * 0.08, capZ + capR * 0.73], 0.007, o),
    {
      ...prism('cap', brimPts, 0, 0.007, o),
      position: [capX, capY - capR * 0.88, capZ + 0.022],
      rotation: [0.58, 0, 0],
    } as Part,
  );

  // ── 2. Top-right tray shelf items: black sunglasses, upright white mail envelopes & cognac leather card wallet ──
  const shelfD = clamp(availD * 0.54, 0.068, 0.095);
  const shelfZ0 = g.zBoard + 0.005;
  const shelfTopY = 0.775 * g.sy + 0.010;
  // Matte-black sunglasses with tinted lenses resting on the left half of the tray.
  const sgX = 0.068 * g.sx;
  const sgY = shelfTopY + 0.018;
  const sgZ = shelfZ0 + shelfD * 0.62;
  parts.push(
    torus('hooks', [sgX - 0.020 * g.sx, sgY, sgZ], 0.015, 0.0028, o),
    torus('hooks', [sgX + 0.020 * g.sx, sgY, sgZ], 0.015, 0.0028, o),
    rod('hooks', [sgX - 0.006 * g.sx, sgY + 0.004, sgZ], [sgX + 0.006 * g.sx, sgY + 0.004, sgZ], 0.0025, o),
    // Dark-tinted sunglass lenses tucked slightly behind rims.
    { ...cyl('lanyard', [0, 0, 0], 0.0135, 0.0022, { segments: 16, plan: false }), position: [sgX - 0.020 * g.sx, sgY, sgZ - 0.001], rotation: [Math.PI / 2, 0, 0] } as Part,
    { ...cyl('lanyard', [0, 0, 0], 0.0135, 0.0022, { segments: 16, plan: false }), position: [sgX + 0.020 * g.sx, sgY, sgZ - 0.001], rotation: [Math.PI / 2, 0, 0] } as Part,
    // Folded side arms extending back toward the pegboard.
    rod('hooks', [sgX - 0.035 * g.sx, sgY + 0.005, sgZ], [sgX - 0.032 * g.sx, sgY + 0.003, shelfZ0 + 0.014], 0.0024, o),
    rod('hooks', [sgX + 0.035 * g.sx, sgY + 0.005, sgZ], [sgX + 0.032 * g.sx, sgY + 0.003, shelfZ0 + 0.014], 0.0024, o),
  );
  // Crisp white mail letter & cognac leather card wallet on the right half of the tray.
  const envX0 = 0.118 * g.sx;
  const envX1 = 0.204 * g.sx;
  parts.push(
    span('badge', [envX0, envX1], [shelfTopY, shelfTopY + 0.088 * g.sy], [shelfZ0 + 0.008, shelfZ0 + 0.014], { bevel: 0.001, plan: false }),
    span('accent', [envX1 - 0.022 * g.sx, envX1 - 0.008 * g.sx], [shelfTopY + 0.062 * g.sy, shelfTopY + 0.078 * g.sy], [shelfZ0 + 0.0155, shelfZ0 + 0.017], o),
    // Cognac leather slim wallet propped cleanly in front of the mail.
    span('leather', [0.130 * g.sx, 0.202 * g.sx], [shelfTopY, shelfTopY + 0.056 * g.sy], [shelfZ0 + 0.026, shelfZ0 + 0.042], { bevel: 0.004, plan: false }),
  );

  // ── 3. House keys bunch (middle-left hook): steel ring, cognac leather fob, brass key & silver key ──
  const kx1 = -0.165 * g.sx;
  const ky1 = 0.615 * g.sy;
  parts.push(
    torus('steel', [kx1, ky1 - 0.008, zH], 0.014, 0.0026, o),
    // Warm cognac leather oval key fob hanging slightly left + brass snap stud.
    box('leather', [kx1 - 0.020 * g.sx, ky1 - 0.054 * g.sy, zH], [0.022 * g.sx, 0.062 * g.sy, 0.007], { bevel: 0.003, rotation: [0, 0, -0.14], plan: false }),
    { ...cyl('brass', [0, 0, 0], 0.0045, 0.0025, { segments: 12, plan: false }), position: [kx1 - 0.017 * g.sx, ky1 - 0.032 * g.sy, zH + 0.0055], rotation: [Math.PI / 2, 0, 0] } as Part,
    // Brass house key (round bow + notched shaft).
    { ...cyl('brass', [0, 0, 0], 0.0115, 0.0032, { segments: 16, plan: false }), position: [kx1 + 0.002, ky1 - 0.032 * g.sy, zH + 0.005], rotation: [Math.PI / 2, 0, 0] } as Part,
    span('brass', [kx1 - 0.002, kx1 + 0.006], [ky1 - 0.088 * g.sy, ky1 - 0.041 * g.sy], [zH + 0.0035, zH + 0.0065], o),
    // Brushed-steel apartment key angled slightly right.
    { ...cyl('steel', [0, 0, 0], 0.0105, 0.003, { segments: 12, plan: false }), position: [kx1 + 0.019 * g.sx, ky1 - 0.034 * g.sy, zH - 0.003], rotation: [Math.PI / 2, 0, 0] } as Part,
    box('steel', [kx1 + 0.024 * g.sx, ky1 - 0.064 * g.sy, zH - 0.003], [0.007, 0.044 * g.sy, 0.0028], { rotation: [0, 0, 0.14], plan: false }),
  );

  // ── 4. Matte-black car smart key fob (middle-center hook) ──
  const kx2 = -0.045 * g.sx;
  const ky2 = 0.615 * g.sy;
  parts.push(
    torus('steel', [kx2, ky2 - 0.008, zH], 0.013, 0.0025, o),
    span('steel', [kx2 - 0.012, kx2 + 0.012], [ky2 - 0.025 * g.sy, ky2 - 0.017 * g.sy], [zH - 0.005, zH + 0.005], { bevel: 0.002, plan: false }),
    span('hooks', [kx2 - 0.018, kx2 + 0.018], [ky2 - 0.092 * g.sy, ky2 - 0.026 * g.sy], [zH - 0.007, zH + 0.007], { bevel: 0.005, plan: false }),
    // Three brushed-steel lock/unlock/trunk button accents on the front face (1.2 mm clear).
    span('steel', [kx2 - 0.009, kx2 + 0.009], [ky2 - 0.046 * g.sy, ky2 - 0.039 * g.sy], [zH + 0.0082, zH + 0.0102], o),
    span('steel', [kx2 - 0.009, kx2 + 0.009], [ky2 - 0.060 * g.sy, ky2 - 0.053 * g.sy], [zH + 0.0082, zH + 0.0102], o),
    span('steel', [kx2 - 0.007, kx2 + 0.007], [ky2 - 0.074 * g.sy, ky2 - 0.068 * g.sy], [zH + 0.0082, zH + 0.0102], o),
  );

  // ── 5. Employee ID badge on navy lanyard (middle-right hook — thẻ nhân viên) ──
  const ix = 0.115 * g.sx;
  const iy = 0.635 * g.sy;
  const clipY = iy - 0.132 * g.sy;
  const cardW = Math.min(0.066 * g.sx, g.w * 0.15);
  const cardH = 0.100 * g.sy;
  const cardY1 = clipY - 0.012;
  const cardY0 = cardY1 - cardH;
  parts.push(
    // Navy woven lanyard strap draping cleanly from hook down to the badge clip.
    rod('lanyard', [ix - 0.004, iy + 0.007, zH], [ix - 0.019 * g.sx, iy - 0.058 * g.sy, zH + 0.003], 0.0048, o),
    rod('lanyard', [ix + 0.004, iy + 0.007, zH], [ix + 0.019 * g.sx, iy - 0.058 * g.sy, zH + 0.003], 0.0048, o),
    rod('lanyard', [ix - 0.019 * g.sx, iy - 0.058 * g.sy, zH + 0.003], [ix - 0.005, clipY + 0.010, zH + 0.003], 0.0048, o),
    rod('lanyard', [ix + 0.019 * g.sx, iy - 0.058 * g.sy, zH + 0.003], [ix + 0.005, clipY + 0.010, zH + 0.003], 0.0048, o),
    // Brushed-steel swivel lobster clasp.
    cyl('steel', [ix, clipY, zH + 0.003], 0.0055, 0.018, { segments: 12, plan: false }),
    // Slim navy ID badge holder sleeve + crisp pure-white vertical ID card.
    span('lanyard', [ix - cardW / 2 - 0.004, ix + cardW / 2 + 0.004], [cardY0 - 0.004, cardY1 + 0.004], [zH - 0.002, zH + 0.003], { bevel: 0.002, plan: false }),
    span('badge', [ix - cardW / 2, ix + cardW / 2], [cardY0, cardY1], [zH + 0.0045, zH + 0.0075], { bevel: 0.001, plan: false }),
    // Dusty-blue corporate header bar + photo portrait square + dark avatar & name text bars (all proud by 1.3 mm).
    span('accent', [ix - cardW * 0.44, ix + cardW * 0.44], [cardY1 - cardH * 0.21, cardY1 - cardH * 0.06], [zH + 0.0088, zH + 0.0105], o),
    span('accent', [ix - cardW * 0.24, ix + cardW * 0.24], [cardY1 - cardH * 0.62, cardY1 - cardH * 0.28], [zH + 0.0088, zH + 0.0105], o),
    sphere('lanyard', [ix, cardY1 - cardH * 0.41, zH + 0.012], Math.min(0.0065, cardW * 0.11), { scale: [1, 1, 0.45], plan: false }),
    span('hooks', [ix - cardW * 0.34, ix + cardW * 0.34], [cardY0 + cardH * 0.22, cardY0 + cardH * 0.27], [zH + 0.0088, zH + 0.0102], o),
    span('hooks', [ix - cardW * 0.24, ix + cardW * 0.24], [cardY0 + cardH * 0.11, cardY0 + cardH * 0.15], [zH + 0.0088, zH + 0.0102], o),
  );

  // ── 6. Natural canvas tote bag hanging on bottom-left hook ──
  const tx = -0.120 * g.sx;
  const ty = 0.425 * g.sy;
  const toteW = Math.min(0.188 * g.sx, g.w * 0.38);
  const toteY0 = 0.088 * g.sy;
  const toteY1 = 0.330 * g.sy;
  const toteZ0 = g.zBoard + 0.008;
  const toteZ1 = Math.min(g.zFront - 0.014, toteZ0 + clamp(availD * 0.34, 0.036, 0.056));
  const toteZMid = (toteZ0 + toteZ1) / 2;
  parts.push(
    // Two woven canvas straps looped cleanly over Hook 5 into the bag rim.
    rod('tote', [tx - 0.004, ty + 0.008, zH], [tx - toteW * 0.28, toteY1 - 0.006, toteZMid], 0.0065, o),
    rod('tote', [tx + 0.004, ty + 0.008, zH], [tx + toteW * 0.28, toteY1 - 0.006, toteZMid], 0.0065, o),
    // Soft draped natural linen tote body + front slip pocket + tiny navy woven label tag.
    span('tote', [tx - toteW / 2, tx + toteW / 2], [toteY0, toteY1], [toteZ0, toteZ1], { bevel: 0.012, plan: false }),
    span('tote', [tx - toteW * 0.32, tx + toteW * 0.32], [toteY0 + 0.055 * g.sy, toteY0 + 0.155 * g.sy], [toteZ1 - 0.003, toteZ1 + 0.007], { bevel: 0.003, plan: false }),
    span('lanyard', [tx - 0.018 * g.sx, tx + 0.018 * g.sx], [toteY0 + 0.122 * g.sy, toteY0 + 0.138 * g.sy], [toteZ1 + 0.0085, toteZ1 + 0.0105], o),
  );

  // ── 7. Bottom-right wire basket items: upright mail letters, pocket sanitizer & cognac coin pouch ──
  const by0 = 0.115 * g.sy;
  const bz0 = g.zBoard + 0.005;
  const bzD = clamp(availD * 0.50, 0.065, 0.088);
  const bzMid = bz0 + bzD * 0.52;
  parts.push(
    // Upright white envelopes peeking neatly above the wire rim.
    span('badge', [0.020 * g.sx, 0.105 * g.sx], [by0 + 0.006, by0 + 0.132 * g.sy], [bz0 + 0.010, bz0 + 0.018], { bevel: 0.001, plan: false }),
    span('badge', [0.028 * g.sx, 0.114 * g.sx], [by0 + 0.006, by0 + 0.115 * g.sy], [bz0 + 0.024, bz0 + 0.032], { bevel: 0.001, plan: false }),
    span('accent', [0.084 * g.sx, 0.104 * g.sx], [by0 + 0.092 * g.sy, by0 + 0.106 * g.sy], [bz0 + 0.0335, bz0 + 0.0355], o),
    // Compact dusty-blue pocket hand-sanitizer spray bottle + white cap.
    cyl('accent', [0.142 * g.sx, by0 + 0.050 * g.sy, bzMid], Math.min(0.017, bzD * 0.24), 0.084 * g.sy, { segments: 16, plan: false }),
    cyl('badge', [0.142 * g.sx, by0 + 0.102 * g.sy, bzMid], Math.min(0.011, bzD * 0.16), 0.017 * g.sy, { segments: 14, plan: false }),
    // Small cognac leather coin/card pouch tucked on the right.
    span('leather', [0.168 * g.sx, 0.204 * g.sx], [by0 + 0.006, by0 + 0.084 * g.sy], [bz0 + 0.016, bz0 + bzD - 0.012], { bevel: 0.006, plan: false }),
  );

  return parts;
}

const ENTRYWAY_PEGBOARD_SLOTS = [
  matSlot('cap', 'Baseball cap', 'cap-forest-green'),
  matSlot('lanyard', 'ID lanyard & trim', 'navy-tennis-bag'),
  matSlot('badge', 'ID card & mail', 'paint-pure-white'),
  matSlot('accent', 'Badge stripe & sanitizer', 'paint-dusty-blue'),
  matSlot('leather', 'Leather fob & wallet', 'leather-cognac'),
  matSlot('brass', 'Brass house key', 'metal-brass'),
  matSlot('steel', 'Keyrings & clasp', 'metal-brushed-steel'),
  matSlot('tote', 'Canvas tote bag', 'fabric-linen'),
];

const tennisPegboardWall = defineItem({
  id: 'tennis-pegboard-wall',
  name: 'White tennis pegboard with Blade V9 racket, navy bag & cap',
  category: 'bedroom',
  type: 'decor',
  group: 'Wall art',
  mount: 'wall',
  wallSnap: true,
  defaultElevation: 1.05,
  resizable: { w: true, d: true, h: true },
  tags: [
    'pegboard',
    'white pegboard',
    'wall organizer',
    'tennis',
    'tennis racket',
    'blade v9',
    'tennis backpack',
    'tennis balls',
    'baseball cap',
    'sport wall',
    'entryway',
    'key holder',
    'keys',
    'id badge',
    'lanyard',
    'tote bag',
    'bảng lỗ',
    'bảng pegboard',
    'vợt tennis',
    'balo tennis',
    'bóng tennis',
    'mũ lưỡi trai',
    'chìa khóa',
    'thẻ nhân viên',
    'treo đồ cạnh cửa',
  ],
  description:
    'A 50 × 100 cm white slotted wall pegboard outfitted with a hanging emerald Blade V9 tennis racket with mint-jade overgrip, a navy drawstring tennis backpack with matching mint-jade water bottle and yellow ball charm, a black wire basket holding three tennis balls, and a forest-green baseball cap — plus an entryway variant with keys, employee ID lanyard, cap, sunglasses tray and canvas tote.',
  defaultSize: { w: 0.5, d: 0.22, h: 1.0 },
  minSize: { w: 0.38, d: 0.16, h: 0.75 },
  maxSize: { w: 0.9, d: 0.3, h: 1.4 },
  price: { vnd: 1_850_000, estimate: true },
  slots: [
    matSlot('board', 'White pegboard', 'white-slotted-pegboard'),
    matSlot('boardEdge', 'Board edge & trim', 'paint-warm-white'),
    matSlot('hooks', 'Black hooks & wire basket', 'metal-black-matte'),
  ],
  variants: [
    { id: 'black-board', name: 'Matte black board', materials: { boardEdge: 'metal-black-matte' } },
    { id: 'oak-board', name: 'Natural oak trim', materials: { boardEdge: 'warm-natural-oak' } },
  ],
  build: (size) => buildTennisPegboardCore(size),
  planDetail: ({ w, d }) => [line([-w / 2, -d / 2 + 0.025], [w / 2, -d / 2 + 0.025])],
  models: [
    {
      id: 'full-gear',
      name: 'Full tennis gear (Blade V9, navy bag, balls & cap)',
      slots: TENNIS_PEGBOARD_GEAR_SLOTS,
      props: (size) => buildTennisPegboardGear(size),
    },
    {
      id: 'entryway-essentials',
      name: 'Entryway gear (keys, ID badge, cap, glasses & tote)',
      slots: ENTRYWAY_PEGBOARD_SLOTS,
      build: (size) => buildEntrywayPegboardCore(size),
      props: (size) => buildEntrywayPegboardProps(size),
    },
    {
      id: 'empty-board',
      name: 'Empty pegboard with hooks & basket',
    },
  ],
});

// ---------------------------------------------------------------------------
// Two-tier white tubular steel dumbbell rack with 6 hex dumbbells (3 top + 3 bottom)
// ---------------------------------------------------------------------------

/** Single matte-black hex dumbbell: flat-bottom hexagonal heads + central steel handle. */
function hexDumbbell(
  cx: number,
  yBottom: number,
  cz: number,
  headR: number,
  headT: number,
  gripLen: number,
  axis: 'z' | 'x',
): Part[] {
  const cy = yBottom + headR * Math.cos(Math.PI / 6); // flat hexagonal facet sits flush at yBottom
  const halfSpan = gripLen / 2 + headT / 2;
  const gripR = Math.max(0.012, headR * 0.30);
  if (axis === 'z') {
    return [
      { ...cyl('rubber', [0, 0, 0], headR, headT, { segments: 6, plan: false }), position: [cx, cy, cz - halfSpan], rotation: [Math.PI / 2, 0, Math.PI / 6] } as Part,
      { ...cyl('rubber', [0, 0, 0], headR, headT, { segments: 6, plan: false }), position: [cx, cy, cz + halfSpan], rotation: [Math.PI / 2, 0, Math.PI / 6] } as Part,
      { ...cyl('handle', [0, 0, 0], gripR, gripLen + 0.008, { segments: 14, plan: false }), position: [cx, cy, cz], rotation: [Math.PI / 2, 0, 0] } as Part,
    ];
  }
  return [
    { ...cyl('rubber', [0, 0, 0], headR, headT, { segments: 6, plan: false }), position: [cx - halfSpan, cy, cz], rotation: [0, 0, Math.PI / 2] } as Part,
    { ...cyl('rubber', [0, 0, 0], headR, headT, { segments: 6, plan: false }), position: [cx + halfSpan, cy, cz], rotation: [0, 0, Math.PI / 2] } as Part,
    { ...cyl('handle', [0, 0, 0], gripR, gripLen + 0.008, { segments: 14, plan: false }), position: [cx, cy, cz], rotation: [0, 0, Math.PI / 2] } as Part,
  ];
}

function dumbbellRackGeo({ w, d, h }: Size3) {
  const tubeR = 0.0145;
  const xL = -w / 2 + tubeR + 0.002;
  const xR = w / 2 - tubeR - 0.002;
  const zBack = -d / 2 + tubeR + 0.004;
  const zFront = d / 2 - tubeR - 0.004;
  const shelfT = 0.014;
  const apronH = 0.028;
  const yBot0 = 0.072;
  const yBotTop = yBot0 + shelfT;
  const yTop0 = Math.max(yBotTop + 0.145, h - 0.148);
  const yTopTop = yTop0 + shelfT;
  const archTopY = Math.min(h - tubeR - 0.002, yTopTop + 0.068);
  return { w, d, h, tubeR, xL, xR, zBack, zFront, shelfT, apronH, yBot0, yBotTop, yTop0, yTopTop, archTopY };
}

/** Core white powder-coated tubular steel 2-tier dumbbell rack with inverted-U side arches & black rubber feet. */
function buildDumbbellRackCore(size: Size3): Part[] {
  const g = dumbbellRackGeo(size);
  const parts: Part[] = [];
  const footH = 0.009;
  const bendR = Math.min(0.045, (g.zFront - g.zBack) * 0.28, (g.archTopY - g.yTopTop) * 0.85);

  // Left & right inverted-U arched tubular steel side frames + 4 black non-slip rubber foot caps.
  for (const x of [g.xL, g.xR]) {
    parts.push(
      cyl('rubber', [x, footH / 2, g.zBack], g.tubeR + 0.0005, footH, { segments: 16, plan: false }),
      cyl('rubber', [x, footH / 2, g.zFront], g.tubeR + 0.0005, footH, { segments: 16, plan: false }),
    );
    const pts: V3[] = [[x, footH + 0.001, g.zBack]];
    const seg = 6;
    // Smooth back-top 90° bend.
    for (let i = 0; i <= seg; i++) {
      const a = Math.PI - (Math.PI / 2) * (i / seg);
      pts.push([x, g.archTopY - bendR + Math.sin(a) * bendR, g.zBack + bendR + Math.cos(a) * bendR]);
    }
    // Smooth front-top 90° bend.
    for (let i = 0; i <= seg; i++) {
      const a = Math.PI / 2 - (Math.PI / 2) * (i / seg);
      pts.push([x, g.archTopY - bendR + Math.sin(a) * bendR, g.zFront - bendR + Math.cos(a) * bendR]);
    }
    pts.push([x, footH + 0.001, g.zFront]);
    parts.push(...rodPath('frame', pts, g.tubeR, { segments: 14, plan: false }));
  }

  // Two flat steel tray shelves with crisp front & back upturned apron lips spanning between the side arches.
  const sx0 = g.xL + g.tubeR * 0.4;
  const sx1 = g.xR - g.tubeR * 0.4;
  const sz0 = g.zBack + g.tubeR * 0.3;
  const sz1 = g.zFront - g.tubeR * 0.3;
  for (const [y0, yTop, inPlan] of [
    [g.yBot0, g.yBotTop, false],
    [g.yTop0, g.yTopTop, true],
  ] as [number, number, boolean][]) {
    parts.push(
      span('frame', [sx0, sx1], [y0, yTop], [sz0, sz1], { bevel: 0.002, plan: inPlan }),
      span('frame', [sx0, sx1], [y0 - g.apronH + g.shelfT, yTop + 0.004], [sz1 - 0.012, sz1 + 0.002], { bevel: 0.002, plan: false }),
      span('frame', [sx0, sx1], [y0 - g.apronH + g.shelfT, yTop + 0.004], [sz0 - 0.002, sz0 + 0.012], { bevel: 0.002, plan: false }),
    );
  }

  return parts;
}

/** Dumbbells placed on the 2-tier rack: 3 hex dumbbells front-to-back on BOTH tiers (default) or 3 top + 1 heavy horizontal bottom. */
function buildDumbbellRackWeights(size: Size3, mode: 'full-six' | 'bottom-single'): Part[] {
  const g = dumbbellRackGeo(size);
  const parts: Part[] = [];
  const innerW = Math.max(0.24, g.xR - g.xL - g.tubeR * 2.4);
  const availD = Math.max(0.16, g.zFront - g.zBack - 0.016);
  const topClear = Math.max(0.09, g.h - g.yTopTop - 0.006);
  const botClear = Math.max(0.10, g.yTop0 - g.apronH + g.shelfT - g.yBotTop - 0.012);

  // Helper to place 3 hex dumbbells side-by-side facing front-to-back on a tray at `yTray`.
  const rowOfThree = (yTray: number, baseRadii: [number, number, number], maxClear: number) => {
    const maxRByWidth = innerW / 7.2;
    const maxRByHeight = maxClear / (2 * Math.cos(Math.PI / 6));
    const xs = cellSpans(3, -innerW / 2, innerW / 2).map(([a, b]) => (a + b) / 2);
    for (let i = 0; i < 3; i++) {
      const r = Math.min(baseRadii[i], maxRByWidth, maxRByHeight);
      const headT = Math.min(0.056 + i * 0.006, availD * 0.29);
      const gripLen = Math.min(0.092, Math.max(0.055, availD - headT * 2 - 0.01));
      parts.push(...hexDumbbell(xs[i], yTray + 0.001, 0, r, headT, gripLen, 'z'));
    }
  };

  // Top tier: 3 hex dumbbells (2 kg, 3 kg, 4 kg progression) lined up front-to-back.
  rowOfThree(g.yTopTop, [0.046, 0.051, 0.056], topClear);

  if (mode === 'full-six') {
    // Bottom tier: identical 3-across front-to-back arrangement (slightly heavier hex set).
    rowOfThree(g.yBotTop, [0.049, 0.053, 0.057], botClear);
  } else {
    // Alternate photo layout: 1 heavy horizontal hex dumbbell centered across the bottom tier.
    const r = Math.min(0.068, botClear / (2 * Math.cos(Math.PI / 6)), availD * 0.34);
    const headT = Math.min(0.072, innerW * 0.24);
    const gripLen = Math.min(0.115, Math.max(0.07, innerW - headT * 2 - 0.05));
    parts.push(...hexDumbbell(0, g.yBotTop + 0.001, 0, r, headT, gripLen, 'x'));
  }

  return parts;
}

const twoTierDumbbellRack = defineItem({
  id: 'two-tier-dumbbell-rack',
  name: 'Two-tier white tubular dumbbell rack',
  category: 'hobbies',
  type: 'activities',
  group: 'Fitness',
  wallSnap: true,
  tags: [
    'dumbbell rack',
    'dumbbells',
    'weights',
    'hex dumbbell',
    'home gym',
    'fitness',
    'workout',
    'kệ tạ',
    'giá để tạ',
    'tạ tay',
    'tạ lục giác',
  ],
  description:
    'A compact two-tier matte-white powder-coated tubular steel dumbbell rack with rounded inverted-U side handles, black non-slip feet and six matte-black rubber hex dumbbells lined up three across on both tiers.',
  defaultSize: { w: 0.48, d: 0.28, h: 0.44 },
  minSize: { w: 0.36, d: 0.22, h: 0.34 },
  maxSize: { w: 0.90, d: 0.38, h: 0.64 },
  price: { vnd: 1_250_000, estimate: true },
  slots: [
    matSlot('frame', 'Tubular steel rack', 'metal-white-powder'),
    matSlot('rubber', 'Hex dumbbells & feet', 'metal-black-matte'),
    matSlot('handle', 'Dumbbell handles', 'metal-gunmetal'),
  ],
  variants: [
    { id: 'matte-black', name: 'Matte black rack', materials: { frame: 'metal-black-matte', handle: 'metal-chrome' } },
    { id: 'warm-cream', name: 'Warm cream rack', materials: { frame: 'laminate-cream' } },
    { id: 'sage-rack', name: 'Sage green rack', materials: { frame: 'laminate-sage' } },
  ],
  build: (size) => buildDumbbellRackCore(size),
  planDetail: ({ w, d }) => [
    line([-w / 2 + 0.02, -d / 2 + 0.02], [-w / 2 + 0.02, d / 2 - 0.02]),
    line([w / 2 - 0.02, -d / 2 + 0.02], [w / 2 - 0.02, d / 2 - 0.02]),
  ],
  models: [
    {
      id: 'full-six',
      name: 'Both tiers filled (6 hex dumbbells)',
      props: (size) => buildDumbbellRackWeights(size, 'full-six'),
    },
    {
      id: 'bottom-single',
      name: 'Top 3 hex + bottom 1 wide dumbbell',
      props: (size) => buildDumbbellRackWeights(size, 'bottom-single'),
    },
    {
      id: 'empty-rack',
      name: 'Empty rack',
    },
  ],
});

// ---------------------------------------------------------------------------
// Red & black modular toolbox with cordless drill/driver & SDS rotary hammer
// ---------------------------------------------------------------------------

function toolKitGeo({ w, d, h }: Size3, withTools: boolean) {
  const boxH = withTools ? clamp(h * 0.54, 0.20, 0.31) : h;
  const lidY0 = boxH * 0.76;
  const lidY1 = boxH * 0.96;
  const cleatY1 = boxH;
  return { w, d, h, boxH, lidY0, lidY1, cleatY1 };
}

/** Rugged red & black modular PACKOUT-style tool case with 4 aluminium corner rails, wire latches & top interlocking cleats. */
function buildPowerToolCase(size: Size3, withTools: boolean): Part[] {
  const g = toolKitGeo(size, withTools);
  const { w, d, lidY0, lidY1, cleatY1 } = g;
  const parts: Part[] = [];
  const bw = w - 0.024;
  const bd = d - 0.024;

  // 1. Main rugged red polymer case body + vertical front ribs + 4 beefy red corner bumpers (top & bottom).
  parts.push(
    span('red', [-bw / 2, bw / 2], [0.014, lidY0 - 0.002], [-bd / 2, bd / 2], { bevel: 0.008, plan: true }),
  );
  // Subtle front red center emblem block + vertical structural ribs.
  parts.push(
    span('red', [-w * 0.16, w * 0.16], [0.055, lidY0 - 0.012], [bd / 2 - 0.004, d / 2 - 0.004], { bevel: 0.004, plan: false }),
  );
  // 4 corner bumper feet & upper corner caps + 4 vertical brushed-aluminium reinforced corner rails.
  const cSize = Math.min(0.048, w * 0.10, d * 0.12);
  const railY0 = 0.044;
  const railY1 = Math.max(railY0 + 0.04, lidY0 - 0.036);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx0 = sx < 0 ? -w / 2 : w / 2 - cSize;
      const cx1 = sx < 0 ? -w / 2 + cSize : w / 2;
      const cz0 = sz < 0 ? -d / 2 : d / 2 - cSize;
      const cz1 = sz < 0 ? -d / 2 + cSize : d / 2;
      parts.push(
        span('red', [cx0, cx1], [0, railY0 - 0.002], [cz0, cz1], { bevel: 0.005, plan: false }),
        span('red', [cx0, cx1], [railY1 + 0.002, lidY0 + 0.012], [cz0, cz1], { bevel: 0.005, plan: false }),
        // Gleaming brushed-aluminium corner rail bar cleanly separated from the red caps.
        cyl('metal', [sx * (w / 2 - cSize * 0.36), (railY0 + railY1) / 2, sz * (d / 2 - cSize * 0.36)], 0.012, railY1 - railY0, { segments: 12, plan: false }),
      );
    }
  }

  // 2. Stepped matte-black polymer lid + molded interlocking top cleat pads.
  parts.push(
    span('black', [-bw / 2 + 0.004, bw / 2 - 0.004], [lidY0, lidY1], [-bd / 2 + 0.004, bd / 2 - 0.004], { bevel: 0.008, plan: false }),
  );
  const cleatH = Math.max(0.006, cleatY1 - lidY1);
  for (const fx of [-0.28, 0, 0.28]) {
    for (const fz of [-0.22, 0.22]) {
      const px = fx * bw;
      const pz = fz * bd;
      const cw = bw * 0.20;
      const cd = bd * 0.26;
      parts.push(span('black', [px - cw / 2, px + cw / 2], [lidY1, lidY1 + cleatH], [pz - cd / 2, pz + cd / 2], { bevel: 0.002, plan: false }));
    }
  }

  // 3. Two heavy-duty front compression latches (black tabs + chrome wire bail loops) + front carry handle.
  const zFront = d / 2 - 0.006;
  for (const s of [-1, 1]) {
    const lx = s * w * 0.29;
    const lw = Math.min(0.058, w * 0.11);
    const lyTop = lidY0 + 0.008;
    const lyMid = lidY0 - 0.036;
    const lyBot = Math.max(0.05, lidY0 - 0.105);
    parts.push(
      span('black', [lx - lw / 2, lx + lw / 2], [lyMid, lyTop], [zFront - 0.006, zFront + 0.008], { bevel: 0.003, plan: false }),
      // Chrome wire bail loop below the black latch tab.
      rod('metal', [lx - lw * 0.48, lyMid + 0.004, zFront + 0.004], [lx - lw * 0.48, lyBot, zFront + 0.004], 0.0032, o),
      rod('metal', [lx + lw * 0.48, lyMid + 0.004, zFront + 0.004], [lx + lw * 0.48, lyBot, zFront + 0.004], 0.0032, o),
      rod('metal', [lx - lw * 0.48, lyBot, zFront + 0.004], [lx + lw * 0.48, lyBot, zFront + 0.004], 0.0032, o),
    );
  }
  // Center front folding carry handle (black rubber grip bar + red side hinge arms).
  const gripW = Math.min(0.11, w * 0.22);
  const handleY = Math.max(0.048, lidY0 * 0.36);
  parts.push(
    span('red', [-gripW * 0.62, -gripW * 0.46], [handleY, lidY0 * 0.62], [zFront - 0.008, zFront + 0.004], o),
    span('red', [gripW * 0.46, gripW * 0.62], [handleY, lidY0 * 0.62], [zFront - 0.008, zFront + 0.004], o),
    { ...cyl('black', [0, 0, 0], 0.011, gripW * 0.90, { segments: 14, plan: false }), position: [0, handleY + 0.008, zFront + 0.002], rotation: [0, 0, Math.PI / 2] } as Part,
    // Crisp white-silver front nameplate badge.
    span('metal', [-w * 0.085, w * 0.085], [lidY0 - 0.056, lidY0 - 0.036], [zFront + 0.002, zFront + 0.005], o),
  );

  return parts;
}

/** Two M18 FUEL cordless power tools standing upright on top of the toolbox lid: left drill/driver + right SDS rotary hammer. */
function buildPowerToolsOnTop(size: Size3): Part[] {
  const g = toolKitGeo(size, true);
  const { w, h, cleatY1 } = g;
  const parts: Part[] = [];
  const y0 = cleatY1 + 0.001; // 1 mm proud of black lid cleats (zero coplanar clash)
  const availH = Math.max(0.16, h - y0);
  const s = clamp(Math.min(w / 0.56, availH / 0.23), 0.72, 1.28);
  const zT = 0.01;

  // ── 1. Left: M18 cordless hammer drill/driver standing on its 5.0 Ah battery (facing left -X) ──
  const dx = -w * 0.29;
  const batW = 0.112 * s;
  const batD = 0.078 * s;
  const batH = 0.044 * s;
  const bootH = 0.020 * s;
  parts.push(
    // 5.0 Ah black lithium battery + red top boot + brushed-steel belt clip.
    span('black', [dx - batW / 2, dx + batW / 2], [y0, y0 + batH], [zT - batD / 2, zT + batD / 2], { bevel: 0.005 * s, plan: false }),
    span('red', [dx - batW * 0.44, dx + batW * 0.44], [y0 + batH + 0.001, y0 + batH + bootH], [zT - batD * 0.42, zT + batD * 0.42], { bevel: 0.004 * s, plan: false }),
    span('metal', [dx + batW * 0.34, dx + batW * 0.48], [y0 + 0.012 * s, y0 + 0.052 * s], [zT + batD / 2 + 0.002, zT + batD / 2 + 0.006], o),
    // Angled black rubberized pistol grip + red trigger collar.
    rod('black', [dx + 0.018 * s, y0 + batH + bootH - 0.004 * s, zT], [dx + 0.004 * s, y0 + 0.158 * s, zT], 0.019 * s, { segments: 14, plan: false }),
    span('red', [dx - 0.018 * s, dx + 0.014 * s], [y0 + 0.145 * s, y0 + 0.168 * s], [zT - 0.018 * s, zT + 0.018 * s], { bevel: 0.003 * s, plan: false }),
    // Horizontal red brushless motor barrel + metallic clutch ring + stepped matte-black keyless chuck (pointing left -X).
    span('red', [dx - 0.014 * s, dx + 0.058 * s], [y0 + 0.169 * s, y0 + 0.224 * s], [zT - 0.028 * s, zT + 0.028 * s], { bevel: 0.007 * s, plan: false }),
    { ...cyl('grey', [0, 0, 0], 0.025 * s, 0.032 * s, { segments: 18, plan: false }), position: [dx - 0.032 * s, y0 + 0.197 * s, zT], rotation: [0, 0, Math.PI / 2] } as Part,
    { ...cyl('black', [0, 0, 0], 0.022 * s, 0.054 * s, { rTop: 0.017 * s, segments: 18, plan: false }), position: [dx - 0.076 * s, y0 + 0.197 * s, zT], rotation: [0, 0, Math.PI / 2] } as Part,
  );

  // ── 2. Right: M18 FUEL SDS-Plus rotary hammer standing on rear 5.0 Ah battery + front auxiliary handle (facing left -X) ──
  const rx = w * 0.10;
  const rBatX = rx + 0.115 * s;
  const auxX = rx - 0.088 * s;
  parts.push(
    // Rear 5.0 Ah battery + red boot.
    span('black', [rBatX - batW / 2, rBatX + batW / 2], [y0, y0 + batH], [zT - batD / 2, zT + batD / 2], { bevel: 0.005 * s, plan: false }),
    span('red', [rBatX - batW * 0.44, rBatX + batW * 0.44], [y0 + batH + 0.001, y0 + batH + bootH], [zT - batD * 0.42, zT + batD * 0.42], { bevel: 0.004 * s, plan: false }),
    // Rear black D-handle grip + red upper anti-vibration bridge + black AVS bellows boot.
    rod('black', [rBatX + 0.006 * s, y0 + batH + bootH - 0.004 * s, zT], [rBatX + 0.002 * s, y0 + 0.188 * s, zT], 0.018 * s, { segments: 14, plan: false }),
    span('red', [rx + 0.048 * s, rBatX + 0.020 * s], [y0 + 0.182 * s, y0 + 0.212 * s], [zT - 0.020 * s, zT + 0.020 * s], { bevel: 0.005 * s, plan: false }),
    span('black', [rx + 0.028 * s, rx + 0.047 * s], [y0 + 0.182 * s, y0 + 0.210 * s], [zT - 0.022 * s, zT + 0.022 * s], o),
    // Lower red bridge linking motor barrel to rear battery base.
    span('red', [rx + 0.028 * s, rBatX - 0.020 * s], [y0 + batH + 0.004 * s, y0 + 0.115 * s], [zT - 0.022 * s, zT + 0.022 * s], { bevel: 0.005 * s, plan: false }),
    // Vertical L-motor barrel (black base boot + chunky red brushless motor housing).
    span('black', [rx - 0.026 * s, rx + 0.036 * s], [y0 + 0.004 * s, y0 + 0.032 * s], [zT - 0.032 * s, zT + 0.032 * s], { bevel: 0.005 * s, plan: false }),
    span('red', [rx - 0.030 * s, rx + 0.038 * s], [y0 + 0.033 * s, y0 + 0.145 * s], [zT - 0.034 * s, zT + 0.034 * s], { bevel: 0.008 * s, plan: false }),
    // Iconic dark-grey cast magnesium upper gearbox housing + side black mode-selector dial.
    span('grey', [rx - 0.075 * s, rx + 0.032 * s], [y0 + 0.146 * s, y0 + 0.218 * s], [zT - 0.036 * s, zT + 0.036 * s], { bevel: 0.010 * s, plan: false }),
    { ...cyl('black', [0, 0, 0], 0.020 * s, 0.008 * s, { segments: 18, plan: false }), position: [rx - 0.028 * s, y0 + 0.166 * s, zT + 0.039 * s], rotation: [Math.PI / 2, 0, 0] } as Part,
    // Left-pointing matte-black SDS-Plus chuck barrel.
    { ...cyl('black', [0, 0, 0], 0.024 * s, 0.068 * s, { rTop: 0.019 * s, segments: 18, plan: false }), position: [rx - 0.110 * s, y0 + 0.184 * s, zT], rotation: [0, 0, Math.PI / 2] } as Part,
    // Front vertical black auxiliary side handle resting cleanly on the toolbox lid.
    { ...cyl('black', [0, 0, 0], 0.027 * s, 0.022 * s, { segments: 18, plan: false }), position: [auxX, y0 + 0.184 * s, zT], rotation: [0, 0, Math.PI / 2] } as Part,
    cyl('black', [auxX, y0 + 0.088 * s, zT + 0.018 * s], 0.015 * s, 0.164 * s, { rTop: 0.017 * s, segments: 16, plan: false }),
    cyl('black', [auxX, y0 + 0.118 * s, zT + 0.018 * s], 0.026 * s, 0.008 * s, { segments: 16, plan: false }),
    cyl('black', [auxX, y0 + 0.008 * s, zT + 0.018 * s], 0.021 * s, 0.012 * s, { segments: 16, plan: false }),
  );

  return parts;
}

const powerToolKitBox = defineItem({
  id: 'power-tool-kit-box',
  name: 'Red modular toolbox with cordless drill & rotary hammer',
  category: 'hobbies',
  type: 'activities',
  group: 'Creative',
  tags: [
    'toolbox',
    'tool case',
    'power tools',
    'cordless drill',
    'rotary hammer',
    'packout',
    'milwaukee',
    'workshop',
    'diy',
    'bộ đồ nghề',
    'hộp đồ nghề',
    'máy khoan',
    'máy khoan pin',
    'dụng cụ',
  ],
  description:
    'A rugged red-and-black modular rolling-style tool case with brushed aluminium corner rails, chrome wire latches and top interlocking cleats, topped with a cordless hammer drill/driver and an SDS-Plus rotary hammer with front auxiliary handle and 5.0 Ah batteries.',
  defaultSize: { w: 0.56, d: 0.41, h: 0.52 },
  minSize: { w: 0.42, d: 0.30, h: 0.38 },
  maxSize: { w: 0.85, d: 0.58, h: 0.72 },
  price: { vnd: 12_500_000, estimate: true },
  slots: [
    matSlot('red', 'Toolbox & tool housing', 'tool-case-red'),
    matSlot('black', 'Lid, grips & batteries', 'metal-black-matte'),
    matSlot('metal', 'Corner rails & latches', 'metal-brushed-steel'),
    matSlot('grey', 'Gearbox & clutch', 'metal-pewter'),
  ],
  variants: [
    { id: 'yellow-black', name: 'Yellow & black', materials: { red: 'charm-mustard-yellow' } },
    { id: 'teal-black', name: 'Emerald teal & black', materials: { red: 'blade-v9-emerald' } },
  ],
  build: (size) => buildPowerToolCase(size, true),
  planDetail: ({ w, d }) => [
    line([-w / 2, -d / 2], [w / 2, -d / 2]),
    line([w / 2, -d / 2], [w / 2, d / 2]),
    line([w / 2, d / 2], [-w / 2, d / 2]),
    line([-w / 2, d / 2], [-w / 2, -d / 2]),
    line([-w * 0.32, d / 2], [-w * 0.24, d / 2]),
    line([w * 0.24, d / 2], [w * 0.32, d / 2]),
  ],
  models: [
    {
      id: 'with-tools',
      name: 'Toolbox with drill & rotary hammer',
      props: (size) => buildPowerToolsOnTop(size),
    },
    {
      id: 'box-only',
      name: 'Modular toolbox only',
      build: (size) => buildPowerToolCase(size, false),
    },
  ],
});

export default definePack({
  name: 'Soft-curve furniture & lighting',
  version: '1.3.0',
  author: 'Neest',
  description:
    'Sculptural, rounded pieces in walnut, oak, bouclé and velvet: a stacked-sphere pedestal table, a wall-backed peninsula table on a turned bead leg, an oval-back chair, a leaf pendant, a dome sconce, an arched tea table, a palm-leaf fan, a fluted oval coffee table, an organic oak & cane coffee table, a curved headboard accent wall panel, a floating vanity shelf, a shouldered mirror, a rounded-corner full-length wall mirror, a curved-waterfall shoe & towel cubby cabinet, a horizontal sage watercolor hills wall painting, a donut pouf and a rolled-headboard bed. All resize freely.',
  license: 'CC0-1.0',
  patterns: packPatterns,
  materials: packMaterials,
  items: [
    spherePedestalTable,
    wallPeninsulaBeadTable,
    lShapedBeadTable,
    lShapedWallDiningLedge,
    ovalBackChair,
    leafPendant,
    domeSconce,
    archedTeaTable,
    palmLeafFan,
    flutedOvalTable,
    organicCaneCoffeeTable,
    curvedHeadboardWallPanel,
    vanityShelf,
    shoulderedMirror,
    roundedRectWallMirror,
    slidingPegboardLedMirror,
    tennisPegboardWall,
    twoTierDumbbellRack,
    powerToolKitBox,
    shoeTowelCabinet,
    sageWatercolorHillsPainting,
    earthToneGeometricPainting,
    coastalWavePaintingPortrait,
    coastalWavePaintingLandscape,
    waterfallDeskTvConsole,
    pillFloatingTvConsole,
    donutPouf,
    rolledBed,
  ],
});
