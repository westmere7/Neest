/**
 * Arch-groove shoe cabinet: a tall entry cabinet with cream doors carrying routed grooves (pill-shaped
 * on the upper doors, arch-topped on the lower ones) and round black knobs, an open oak niche with an
 * LED strip under its top and a vertical oak fin, and an open gap underneath for everyday shoes.
 * Everything is a shape setting: the shoe gap, the niche's height and position, doors per row, the
 * groove inset, the fin and whether the sides run down to the floor.
 */
import {
  clamp,
  cushion,
  defineItem,
  definePack,
  knob,
  line,
  matSlot,
  prism,
  range,
  rod,
  rodX,
  span,
  sphere,
  torus,
  vcyl,
  type AssetParam,
  type PackMaterial,
  type ParamValues,
  type Part,
  type PlanStroke,
  type Size3,
} from '@/packs/kit';

type V2 = [number, number];

/** Carcass board, door thickness, gap round the doors, the knobs' room in front of the doors. */
const T = 0.018;
const DT = 0.02;
const GAP = 0.003;
const KNOB_ROOM = 0.03;
/** Routed groove: depth and width. */
const GD = 0.006;
const GW = 0.012;
/** Back panel and the niche's oak lining. */
const BACK = 0.006;
const LINE = 0.008;

/** A flat panel in the x/y plane from an outline, `t` thick from z0 towards the front. */
function panelXY(slot: string, pts: V2[], z0: number, t: number, plan = false): Part {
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
    plan,
  };
}

/** A shape seen from the side: `pts` are [z, y], extruded `t` along +x from x0. */
function sidePlate(slot: string, pts: V2[], x0: number, t: number): Part {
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

/** Plan outline of a rectangle whose front-right (+x, +z) corner is gently rounded with radius `r`. */
function roundedCorner(x0: number, x1: number, z0: number, z1: number, r: number, seg = 16): V2[] {
  const rr = clamp(r, 0.005, Math.min(x1 - x0 - 0.002, z1 - z0 - 0.002));
  const pts: V2[] = [
    [x0, z0],
    [x1, z0],
  ];
  for (const i of range(seg + 1)) {
    const a = (i / seg) * (Math.PI / 2);
    pts.push([x1 - rr + Math.cos(a) * rr, z1 - rr + Math.sin(a) * rr]);
  }
  pts.push([x0, z1]);
  return dedupe(pts);
}

/** Points on a circular arc (centre cx, cy) from angle a0 to a1, both ends included. */
const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n = 14): V2[] =>
  range(n + 1).map((i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as V2;
  });

/** Drops points that repeat the one before (and a last that repeats the first). */
function dedupe(pts: V2[]): V2[] {
  const out: V2[] = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-5) out.push(p);
  }
  if (out.length > 2 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 1e-5) out.pop();
  return out;
}

const num = (p: ParamValues | undefined, k: string, v: number) => (typeof p?.[k] === 'number' && Number.isFinite(p[k]) ? (p[k] as number) : v);
const flag = (p: ParamValues | undefined, k: string, v: boolean) => (typeof p?.[k] === 'boolean' ? (p[k] as boolean) : v);

/** The cabinet's layout for a size and settings, everything clamped to fit. */
function geo({ w, d, h }: Size3, p?: ParamValues) {
  const zb = -d / 2;
  const zf = d / 2 - KNOB_ROOM;
  const y0 = clamp(num(p, 'kick', 0.2), 0, Math.max(0, h - 0.9));
  const nh = clamp(num(p, 'nicheHeight', 0.4), 0.15, Math.max(0.15, h - y0 - 0.55));
  const nb = clamp(num(p, 'nicheBottom', 1.05), y0 + 0.25, Math.max(y0 + 0.25, h - 0.3 - nh));
  const nt = nb + nh;
  const n = clamp(Math.round(num(p, 'doors', 2)), 1, 4);
  const xi0 = -w / 2 + T;
  const xi1 = w / 2 - T;
  const dw = (xi1 - xi0 - (n + 1) * GAP) / n;
  const lower: V2 = [y0 + T + GAP, nb - T - GAP];
  const upper: V2 = [nt + T + GAP, h - T - GAP];
  const shortest = Math.min(dw, lower[1] - lower[0], upper[1] - upper[0]);
  const inset = clamp(num(p, 'groove', 0.07), 0.02, Math.max(0.02, shortest / 2 - GW - 0.02));
  const doorX = range(n).map((i) => [xi0 + GAP + i * (dw + GAP), xi0 + GAP + i * (dw + GAP) + dw] as V2);
  const finX = xi1 - LINE - (xi1 - xi0) * 0.2;
  return { w, d, h, zb, zf, y0, nb, nt, nh, n, xi0, xi1, dw, lower, upper, inset, doorX, finX, fin: flag(p, 'fin', false), sides: flag(p, 'sides', true), shoes: flag(p, 'shoes', true) };
}

/**
 * One door with a routed groove `inset` in from its edges: a pill (round top and bottom) or an arch
 * (round top, flat bottom). The groove is a recess in the door's own finish: a back slab with the
 * frame round the groove and the panel inside it standing proud of it.
 */
function grooveDoor([x0, x1]: V2, [y0, y1]: V2, zf: number, inset: number, pill: boolean): Part[] {
  const a0 = x0 + inset;
  const a1 = x1 - inset;
  const b0 = y0 + inset;
  const b1 = y1 - inset;
  const cx = (a0 + a1) / 2;
  const ro = Math.max(GW + 0.01, Math.min((a1 - a0) / 2, pill ? (b1 - b0) / 2 : b1 - b0));
  const ri = ro - GW;
  const ys = b1 - ro; // centre of the top curve
  const yb = pill ? b0 + ro : b0; // centre of the bottom curve (pill), or the groove's floor
  const zg = zf - GD;
  const parts: Part[] = [
    span('body', [x0, x1], [y0, y1], [zf - DT, zg]),
    span('body', [x0, a0], [y0, y1], [zg, zf], { plan: false }),
    span('body', [a1, x1], [y0, y1], [zg, zf], { plan: false }),
    panelXY('body', dedupe([[a0, y1], [a1, y1], ...arc(cx, ys, ro, 0, Math.PI)]), zg, GD),
    pill ? panelXY('body', dedupe([[a1, y0], [a0, y0], ...arc(cx, yb, ro, Math.PI, 2 * Math.PI)]), zg, GD) : span('body', [a0, a1], [y0, b0], [zg, zf], { plan: false }),
  ];
  const inner: V2[] = pill
    ? [...arc(cx, ys, ri, 0, Math.PI), ...arc(cx, yb, ri, Math.PI, 2 * Math.PI)]
    : [[a0 + GW, b0 + GW], [a1 - GW, b0 + GW], ...arc(cx, Math.max(ys, b0 + GW), ri, 0, Math.PI)];
  parts.push(panelXY('body', dedupe(inner), zg, GD));
  return parts;
}

/**
 * Pairs of low sneakers standing in a horizontal bay `[xStart, xEnd]`, toes to the front: uppers in the cabinet's
 * finish, soles in the knobs' black. As many pairs as fit, up to three.
 */
function shoesInRange(xStart: number, xEnd: number, g: { y0: number; zb: number; zf: number }, maxPairs = 3): Part[] {
  if (g.y0 < 0.1) return [];
  const span01 = xEnd - xStart;
  if (span01 < 0.2) return [];
  const pairs = clamp(Math.floor(span01 / 0.3), 1, maxPairs);
  const sw = 0.09;
  const sh = 0.08;
  const st = 0.024;
  const z1 = g.zf - 0.005;
  const z0 = z1 - Math.min(0.27, z1 - g.zb - 0.02);
  const parts: Part[] = [];
  for (const i of range(pairs)) {
    const cx = xStart + (span01 * (i + 0.5)) / pairs;
    for (const x of [cx - sw / 2 - 0.007, cx + sw / 2 + 0.007]) {
      const r = sw / 2 - 0.006;
      parts.push(
        span('knob', [x - sw / 2, x + sw / 2], [0, st], [z0, z1], { bevel: 0.008, plan: false }),
        span('body', [x - r, x + r], [st, sh], [z0 + 0.005, z1 - 0.07], { bevel: 0.012, plan: false }),
        sphere('body', [x, st + 0.005, z1 - 0.07], r, { scale: [1, ((sh - st) * 0.5) / r, 1.5], plan: false }),
      );
    }
  }
  return parts;
}

function shoesInBay(g: ReturnType<typeof geo>): Part[] {
  return shoesInRange(g.xi0, g.xi1, g);
}

function buildShoeCabinet(size: Size3, p?: ParamValues): Part[] {
  const g = geo(size, p);
  const { w, h, zb, zf, y0, nb, nt, xi0, xi1 } = g;
  const ySide = g.sides ? 0 : y0;
  const parts: Part[] = [
    // Carcass.
    span('body', [-w / 2, xi0], [ySide, h], [zb, zf]),
    span('body', [xi1, w / 2], [ySide, h], [zb, zf]),
    span('body', [xi0, xi1], [h - T, h], [zb, zf]),
    span('body', [xi0, xi1], [y0, y0 + T], [zb, zf]),
    span('body', [xi0, xi1], [y0 + T, h - T], [zb, zb + BACK], { plan: false }),
    // Oak niche: floor and top boards, back and side linings.
    span('wood', [xi0, xi1], [nb - T, nb], [zb + BACK, zf]),
    span('wood', [xi0, xi1], [nt, nt + T], [zb + BACK, zf]),
    span('wood', [xi0, xi1], [nb, nt], [zb + BACK, zb + BACK + LINE], { plan: false }),
    span('wood', [xi0, xi0 + LINE], [nb, nt], [zb + BACK + LINE, zf], { plan: false }),
    span('wood', [xi1 - LINE, xi1], [nb, nt], [zb + BACK + LINE, zf], { plan: false }),
    // LED strip under the niche's top, towards the front.
    span('light', [xi0 + LINE + 0.01, xi1 - LINE - 0.01], [nt - 0.01, nt - 0.001], [zf - 0.06, zf - 0.04], { plan: false }),
  ];
  if (g.shoes) parts.push(...shoesInBay(g));
  if (g.fin) parts.push(span('wood', [g.finX - 0.012, g.finX + 0.012], [nb, nt], [zb + BACK + LINE, zf - 0.004], { plan: false }));
  // Doors: pill grooves above the niche, arch grooves below it; knobs by the meeting edges.
  g.doorX.forEach(([x0, x1], i) => {
    const right = g.n === 1 || i < g.n / 2 || (g.n % 2 === 1 && i === (g.n - 1) / 2);
    const kx = right ? x1 - 0.04 : x0 + 0.04;
    for (const [ys, pill] of [[g.lower, false], [g.upper, true]] as const) {
      if (ys[1] - ys[0] < 0.12) continue;
      parts.push(...grooveDoor([x0, x1], ys, zf, g.inset, pill));
      const ky = pill ? ys[0] + Math.min(0.09, (ys[1] - ys[0]) / 3) : ys[1] - Math.min(0.09, (ys[1] - ys[0]) / 3);
      parts.push(...knob('knob', [kx, ky, zf], 0.012));
    }
  });
  return parts;
}

function shoePlan(size: Size3, p?: ParamValues): PlanStroke[] {
  const g = geo(size, p);
  const strokes: PlanStroke[] = [line([g.xi0, g.zf], [g.xi1, g.zf])];
  for (const [, x1] of g.doorX.slice(0, -1)) strokes.push(line([x1 + GAP / 2, g.zf], [x1 + GAP / 2, g.zf - 0.05]));
  return strokes;
}

/**
 * Layout when the right-hand coat-hanging bay, lower closed compartment and bottom open shoe gap are
 * included alongside the main left shoe cabinet.
 */
function coatGeo(size: Size3, p?: ParamValues, openRight = false) {
  const base = geo(size, p);
  const { w, h, zb, zf, y0, n, xi0, xi1, lower, upper } = base;
  const xRightOut = openRight ? w / 2 : xi1;
  const totalInner = Math.max(0.4, xRightOut - xi0 - T);
  const coatW = clamp(num(p, 'coatBayWidth', 0.36), Math.min(0.22, totalInner * 0.34), Math.max(0.22, totalInner - 0.24));
  const xDiv1 = xRightOut - coatW;
  const xDiv0 = xDiv1 - T;
  const leftW = Math.max(0.18, xDiv0 - xi0);
  const dw = (leftW - (n + 1) * GAP) / n;
  const doorX = range(n).map((i) => [xi0 + GAP + i * (dw + GAP), xi0 + GAP + i * (dw + GAP) + dw] as V2);
  const yCoatBot = clamp(num(p, 'coatNicheBottom', 0.65), y0 + 0.22, Math.max(y0 + 0.22, h - 0.55));
  const rawTopBox = openRight ? num(p, 'coatTopBoxHeight', 0.38) : 0;
  const topBoxH = openRight ? clamp(rawTopBox, 0, Math.max(0, h - yCoatBot - 0.6)) : 0;
  const hasTopBox = openRight && topBoxH >= 0.14;
  const yCoatTop = hasTopBox ? h - topBoxH - T : h - T - LINE;
  const rr = openRight ? clamp(num(p, 'cornerRadius', 0.085), 0.03, Math.min(0.16, coatW * 0.38, (zf - zb) * 0.38)) : 0;
  const xf = xRightOut - rr;
  const coatLower: V2 = [y0 + T + GAP, yCoatBot - T - GAP];
  const coatDoorSpan = Math.max(0.1, (openRight ? xf : xi1) - xDiv1 - 2 * GAP);
  const shortest = Math.min(dw, lower[1] - lower[0], upper[1] - upper[0]);
  const inset = clamp(num(p, 'groove', 0.07), 0.02, Math.max(0.02, shortest / 2 - GW - 0.02));
  const coatShortest = Math.min(coatDoorSpan, coatLower[1] - coatLower[0]);
  const coatInset = clamp(num(p, 'groove', 0.055), 0.02, Math.max(0.02, coatShortest / 2 - GW - 0.015));
  const finX = xDiv0 - LINE - leftW * 0.2;
  return {
    ...base,
    openRight,
    xRightOut,
    coatW,
    xDiv0,
    xDiv1,
    dw,
    doorX,
    inset,
    finX,
    yCoatBot,
    topBoxH,
    hasTopBox,
    yCoatTop,
    rr,
    xf,
    coatLower,
    coatInset,
  };
}

const PACK_MATERIALS: PackMaterial[] = [
  { id: 'clothes-black', name: 'Black wool fabric', category: 'fabric', color: '#26272b', roughness: 0.93 },
  { id: 'clothes-mint', name: 'Mint linen fabric', category: 'fabric', color: '#a8dccb', roughness: 0.94 },
];

const COAT_NICHE_SLOTS = [
  matSlot('clothesBlack', 'Black hanging coat', 'clothes-black'),
  matSlot('clothesWhite', 'White hanging shirt', 'fabric-white-cotton'),
  matSlot('clothesMint', 'Mint hanging jacket', 'clothes-mint'),
];

/**
 * One sculpted garment hanging on a wooden coat hanger from a horizontal rail along X (`rodX`).
 * Shoulders span along Z (`zRail - sh .. zRail + sh`) with sloped shoulders, collar dip, draped torso
 * silhouette, soft 3D fullness and distinct front/back hanging sleeves.
 */
function hangingOutfit(
  slot: string,
  gx: number,
  zRail: number,
  yRail: number,
  sh: number,
  len: number,
  opts: { thick: number; sleeveFrac: number; hemFlare: number; sleeveTilt?: number },
): Part[] {
  const { thick, sleeveFrac, hemFlare, sleeveTilt = 0.008 } = opts;
  const yApex = yRail - 0.046;
  const ySh = yApex - clamp(sh * 0.38, 0.032, 0.052);
  const yCollar = yApex - 0.015;
  const yHem = yCollar - len;
  const neck = sh * 0.34;
  const wArmpit = sh * 0.66;
  const wWaist = sh * 0.64;
  const wHem = sh * (hemFlare * 0.84);
  const yArmpit = ySh - clamp(len * 0.22, 0.09, 0.16);
  const yWaist = ySh - len * 0.5;
  const ySleeveBot = ySh - clamp(len * sleeveFrac, 0.14, Math.max(0.16, len * 0.72));
  const sleeveR = clamp(thick * 0.68, 0.011, 0.017);

  // Tailored torso silhouette with sloped shoulders, V-collar opening, inset armpits, waist taper & gently draped hem.
  const torsoPts = dedupe([
    [zRail - neck, yCollar],
    [zRail - sh * 0.86, ySh],
    [zRail - wArmpit, yArmpit],
    [zRail - wWaist, yWaist],
    [zRail - wHem, yHem + 0.01],
    [zRail - wHem * 0.35, yHem],
    [zRail + wHem * 0.35, yHem + 0.006],
    [zRail + wHem, yHem + 0.01],
    [zRail + wWaist, yWaist],
    [zRail + wArmpit, yArmpit],
    [zRail + sh * 0.86, ySh],
    [zRail + neck, yCollar],
    [zRail, yCollar - 0.038],
  ]);

  const parts: Part[] = [
    // Metal hook looped over the horizontal rail + stem down to the wooden hanger apex.
    torus('knob', [gx, yRail + 0.004, zRail], 0.014, 0.0024, { arc: Math.PI * 1.15, rotation: [0, Math.PI / 2, 0], plan: false }),
    rod('knob', [gx, yRail - 0.01, zRail], [gx, yApex + 0.004, zRail], 0.0025, { plan: false }),
    // Sloped wooden coat hanger arms clearly visible at the neckline and shoulder tips.
    rod('wood', [gx, yApex, zRail], [gx, ySh + 0.007, zRail - sh], 0.0055, { plan: false }),
    rod('wood', [gx, yApex, zRail], [gx, ySh + 0.007, zRail + sh], 0.0055, { plan: false }),
    // Contoured torso + soft 3D fabric fullness down the chest/back.
    sidePlate(slot, torsoPts, gx - thick / 2, thick),
    cushion(slot, [gx - thick * 0.82, gx + thick * 0.82], [yHem + 0.025, ySh - 0.006], [zRail - wWaist * 0.92, zRail + wWaist * 0.92], {
      softness: 0.58,
      plan: false,
    }),
    // Soft fabric shoulder slopes & folded collar lapels.
    rod(slot, [gx, yCollar - 0.012, zRail - neck * 0.95], [gx, ySh - 0.005, zRail - sh * 0.92], clamp(thick * 0.65, 0.01, 0.015), { plan: false }),
    rod(slot, [gx, yCollar - 0.012, zRail + neck * 0.95], [gx, ySh - 0.005, zRail + sh * 0.92], clamp(thick * 0.65, 0.01, 0.015), { plan: false }),
    // Distinct hanging front (+z) and back (-z) sleeves angled gently away from the torso with tapered cuffs.
    rod(slot, [gx, ySh - 0.008, zRail + sh * 0.86], [gx + sleeveTilt, ySleeveBot, zRail + sh * 1.02], sleeveR * 0.78, {
      rTop: sleeveR * 1.1,
      plan: false,
    }),
    rod(slot, [gx, ySh - 0.008, zRail - sh * 0.86], [gx - sleeveTilt, ySleeveBot, zRail - sh * 1.02], sleeveR * 0.78, {
      rTop: sleeveR * 1.1,
      plan: false,
    }),
  ];
  return parts;
}

function buildCoatBayShoeCabinet(size: Size3, p: ParamValues | undefined, opts: { withClothes: boolean; openRight: boolean }): Part[] {
  const { withClothes, openRight } = opts;
  const g = coatGeo(size, p, openRight);
  const { w, h, zb, zf, y0, nb, nt, xi0, xi1, xRightOut, xDiv0, xDiv1, yCoatBot, hasTopBox, yCoatTop, rr, xf, coatLower, coatInset } = g;
  const ySide = g.sides ? 0 : y0;
  const parts: Part[] = [
    // Left outer side panel + central vertical divider separating the left shoe cabinet and the right coat bay.
    span('body', [-w / 2, xi0], [ySide, h], [zb, zf]),
    span('body', [xDiv0, xDiv1], [y0 + T, h - T], [zb + BACK, zf]),
    ...(g.sides && y0 > 0.005 ? [span('body', [xDiv0, xDiv1], [0, y0], [zb, zf])] : []),
  ];

  if (!openRight) {
    // Closed right side panel + full-width top, bottom and back panels.
    parts.push(
      span('body', [xi1, w / 2], [ySide, h], [zb, zf]),
      span('body', [xi0, xi1], [h - T, h], [zb, zf]),
      span('body', [xi0, xi1], [y0, y0 + T], [zb, zf]),
      span('body', [xi0, xi1], [y0 + T, h - T], [zb, zb + BACK], { plan: false }),
    );
  } else {
    // Left shoe-cabinet top, bottom and back panels.
    parts.push(
      span('body', [xi0, xDiv1], [h - T, h], [zb, zf]),
      span('body', [xi0, xDiv1], [y0, y0 + T], [zb, zf]),
      span('body', [xi0, xDiv1], [y0 + T, h - T], [zb, zb + BACK], { plan: false }),
      // Right open bay back panel behind the oak lining.
      span('body', [xDiv1, xRightOut - 0.002], [y0, h], [zb, zb + BACK], { plan: false }),
      // Gently rounded lower closed cubby (right rounded corner column + carcass behind the lower door).
      prism('body', roundedCorner(xf, xRightOut, zb + BACK, zf, rr), y0, Math.max(0.02, yCoatBot - T - y0)),
      span('body', [xDiv1, xf], [y0, yCoatBot - T], [zb + BACK, zf - DT]),
      // Slim recessed back-right leg to the floor when sides-to-floor is on (keeps the front-right shoe gap open).
      ...(g.sides && y0 > 0.005 ? [span('body', [xRightOut - T, xRightOut], [0, y0], [zb, Math.max(zb + 0.04, zf - rr - 0.01)])] : []),
    );
    if (hasTopBox) {
      // Gently rounded top closed cubby matching the open corner design.
      const yBox0 = yCoatTop + T;
      parts.push(
        prism('body', roundedCorner(xf, xRightOut, zb + BACK, zf, rr), yBox0, Math.max(0.02, h - yBox0)),
        span('body', [xDiv1, xf], [yBox0, h], [zb + BACK, zf - DT]),
      );
      const topDoorY: V2 = [yBox0 + GAP, h - T - GAP];
      if (topDoorY[1] - topDoorY[0] >= 0.1 && xf - xDiv1 - 2 * GAP >= 0.12) {
        const tx0 = xDiv1 + GAP;
        const tx1 = xf - GAP;
        const topShortest = Math.min(tx1 - tx0, topDoorY[1] - topDoorY[0]);
        const topInset = clamp(g.inset * 0.7, 0.02, Math.max(0.02, topShortest / 2 - GW - 0.012));
        parts.push(
          ...grooveDoor([tx0, tx1], topDoorY, zf, topInset, true),
          ...knob('knob', [tx0 + Math.min(0.04, (tx1 - tx0) * 0.28), topDoorY[0] + Math.min(0.055, (topDoorY[1] - topDoorY[0]) / 3), zf], 0.011),
        );
      }
    } else {
      // No upper box: gently rounded white top cap resting directly over the rounded oak ceiling soffit.
      parts.push(prism('body', roundedCorner(xDiv1, xRightOut, zb + BACK, zf, rr), h - T, T));
    }
  }

  // Left bay oak middle niche: floor, top, back and side linings + LED strip.
  parts.push(
    span('wood', [xi0, xDiv0], [nb - T, nb], [zb + BACK, zf]),
    span('wood', [xi0, xDiv0], [nt, nt + T], [zb + BACK, zf]),
    span('wood', [xi0, xDiv0], [nb, nt], [zb + BACK, zb + BACK + LINE], { plan: false }),
    span('wood', [xi0, xi0 + LINE], [nb, nt], [zb + BACK + LINE, zf], { plan: false }),
    span('wood', [xDiv0 - LINE, xDiv0], [nb, nt], [zb + BACK + LINE, zf], { plan: false }),
    span('light', [xi0 + LINE + 0.01, xDiv0 - LINE - 0.01], [nt - 0.01, nt - 0.001], [zf - 0.06, zf - 0.04], { plan: false }),
  );

  // Right bay tall oak coat-hanging niche (closed on +x, or open with gently rounded oak floor & soffit).
  if (!openRight) {
    parts.push(
      span('wood', [xDiv1, xi1], [yCoatBot - T, yCoatBot], [zb + BACK, zf]),
      span('wood', [xDiv1, xi1], [yCoatTop, h - T], [zb + BACK, zf], { plan: false }),
      span('wood', [xDiv1, xi1], [yCoatBot, yCoatTop], [zb + BACK, zb + BACK + LINE], { plan: false }),
      span('wood', [xDiv1, xDiv1 + LINE], [yCoatBot, yCoatTop], [zb + BACK + LINE, zf], { plan: false }),
      span('wood', [xi1 - LINE, xi1], [yCoatBot, yCoatTop], [zb + BACK + LINE, zf], { plan: false }),
      span('light', [xDiv1 + LINE + 0.01, xi1 - LINE - 0.01], [yCoatTop - 0.01, yCoatTop - 0.001], [zf - 0.06, zf - 0.04], { plan: false }),
    );
  } else {
    const oakSlab = roundedCorner(xDiv1, xRightOut, zb + BACK, zf, rr);
    parts.push(
      { ...prism('wood', oakSlab, yCoatBot - T, T), plan: false },
      { ...prism('wood', oakSlab, yCoatTop, hasTopBox ? T : LINE), plan: false },
      span('wood', [xDiv1, xRightOut - 0.002], [yCoatBot, yCoatTop], [zb + BACK, zb + BACK + LINE], { plan: false }),
      span('wood', [xDiv1, xDiv1 + LINE], [yCoatBot, yCoatTop], [zb + BACK + LINE, zf - 0.001], { plan: false }),
      span('light', [xDiv1 + LINE + 0.01, Math.max(xDiv1 + LINE + 0.03, xf - 0.01)], [yCoatTop - 0.01, yCoatTop - 0.001], [zf - 0.06, zf - 0.04], {
        plan: false,
      }),
    );
  }

  // Shoes in both bottom open shoe gaps (left main bay and right coat bay).
  if (g.shoes) {
    parts.push(...shoesInRange(xi0, xDiv0, g, 3), ...shoesInRange(xDiv1, openRight ? xRightOut - T : xi1, g, 2));
  }
  if (g.fin) parts.push(span('wood', [g.finX - 0.012, g.finX + 0.012], [nb, nt], [zb + BACK + LINE, zf - 0.004], { plan: false }));

  // Left bay doors: pill grooves above the niche, arch grooves below it.
  g.doorX.forEach(([x0, x1], i) => {
    const right = g.n === 1 || i < g.n / 2 || (g.n % 2 === 1 && i === (g.n - 1) / 2);
    const kx = right ? x1 - 0.04 : x0 + 0.04;
    for (const [ys, pill] of [[g.lower, false], [g.upper, true]] as const) {
      if (ys[1] - ys[0] < 0.12) continue;
      parts.push(...grooveDoor([x0, x1], ys, zf, g.inset, pill));
      const ky = pill ? ys[0] + Math.min(0.09, (ys[1] - ys[0]) / 3) : ys[1] - Math.min(0.09, (ys[1] - ys[0]) / 3);
      parts.push(...knob('knob', [kx, ky, zf], 0.012));
    }
  });

  // Right bay lower closed 1-compartment ("dưới có 1 ô") with routed arch groove and black knob.
  const lowerX1 = (openRight ? xf : xi1) - GAP;
  const lowerX0 = xDiv1 + GAP;
  if (coatLower[1] - coatLower[0] >= 0.12 && lowerX1 - lowerX0 >= 0.12) {
    parts.push(...grooveDoor([lowerX0, lowerX1], coatLower, zf, coatInset, false));
    const ky = coatLower[1] - Math.min(0.075, (coatLower[1] - coatLower[0]) / 3);
    const kx = openRight ? lowerX0 + Math.min(0.04, (lowerX1 - lowerX0) * 0.28) : (lowerX0 + lowerX1) / 2;
    parts.push(...knob('knob', [kx, ky, zf], 0.012));
  }

  // Right bay hanging rail, hangers, and 3 sculpted outfits (black, white, mint) — or hooks when empty.
  const nx0 = xDiv1 + LINE;
  const nx1 = openRight ? xRightOut - 0.015 : xi1 - LINE;
  const nw = nx1 - nx0;
  const ny1 = yCoatTop;
  const nhCoat = ny1 - yCoatBot;
  const zBack = zb + BACK + LINE;
  const depthAvail = Math.max(0.08, zf - zBack);
  if (nw >= 0.14 && nhCoat >= 0.42) {
    const zRail = zBack + depthAvail * 0.5;
    const yRail = Math.min(ny1 - 0.09, yCoatBot + Math.min(1.42, nhCoat * 0.88));
    if (!openRight) {
      parts.push(
        rodX('knob', nx0 + 0.002, nx1 - 0.002, yRail, zRail, 0.0085, { plan: false }),
        rod('knob', [nx0 + 0.001, yRail, zRail], [nx0 + 0.009, yRail, zRail], 0.016, { plan: false }),
        rod('knob', [nx1 - 0.009, yRail, zRail], [nx1 - 0.001, yRail, zRail], 0.016, { plan: false }),
      );
    } else {
      const railEnd = Math.max(nx0 + 0.08, nx1 - 0.012);
      const dropX = Math.max(nx0 + 0.05, railEnd - 0.02);
      parts.push(
        rodX('knob', nx0 + 0.002, railEnd, yRail, zRail, 0.0085, { plan: false }),
        rod('knob', [nx0 + 0.001, yRail, zRail], [nx0 + 0.009, yRail, zRail], 0.016, { plan: false }),
        sphere('knob', [railEnd, yRail, zRail], 0.0105, { plan: false }),
        vcyl('knob', dropX, zRail, yRail, ny1 - 0.002, 0.007, { plan: false }),
        vcyl('knob', dropX, zRail, ny1 - 0.01, ny1 - 0.001, 0.015, { plan: false }),
      );
    }

    if (withClothes) {
      const dropAvail = Math.max(0.28, yRail - 0.06 - (yCoatBot + 0.06));
      const sh = clamp((depthAvail - 0.055) / 2, 0.065, 0.135);
      const thick = clamp(nw * 0.072, 0.014, 0.024);
      const railRight = openRight ? Math.max(nx0 + 0.08, nx1 - 0.032) : nx1;
      const spanX = Math.max(0.09, railRight - nx0);
      const garments: { slot: string; fracX: number; lenFrac: number; maxLen: number; sleeveFrac: number; hemFlare: number; tilt: number }[] = [
        { slot: 'clothesBlack', fracX: 0.21, lenFrac: 0.84, maxLen: 0.94, sleeveFrac: 0.62, hemFlare: 1.02, tilt: -0.006 },
        { slot: 'clothesWhite', fracX: 0.5, lenFrac: 0.6, maxLen: 0.66, sleeveFrac: 0.34, hemFlare: 0.95, tilt: 0.005 },
        { slot: 'clothesMint', fracX: 0.79, lenFrac: 0.72, maxLen: 0.78, sleeveFrac: 0.58, hemFlare: 1.0, tilt: 0.007 },
      ];
      for (const gm of garments) {
        const gx = nx0 + spanX * gm.fracX;
        const len = clamp(dropAvail * gm.lenFrac, 0.24, Math.min(dropAvail, gm.maxLen));
        parts.push(
          ...hangingOutfit(gm.slot, gx, zRail, yRail, sh, len, {
            thick,
            sleeveFrac: gm.sleeveFrac,
            hemFlare: gm.hemFlare,
            sleeveTilt: gm.tilt,
          }),
        );
      }
    } else {
      // Hooks-only model: wooden peg rail with 3 round wooden hooks below the empty hanging rod.
      const zPegRail = zBack + Math.min(0.016, depthAvail * 0.08);
      const yPegRail = yCoatBot + nhCoat * 0.64;
      const zPegNeck = Math.min(zf - 0.03, zPegRail + Math.min(0.052, depthAvail * 0.22));
      const zPegTip = Math.min(zf - 0.014, zPegNeck + 0.013);
      parts.push(span('wood', [nx0 + 0.008, nx1 - 0.008], [yPegRail - 0.022, yPegRail + 0.022], [zBack, zPegRail], { bevel: 0.003, plan: false }));
      for (const frac of [0.22, 0.5, 0.78]) {
        const px = nx0 + nw * frac;
        parts.push(
          span('wood', [px - 0.009, px + 0.009], [yPegRail - 0.009, yPegRail + 0.009], [zPegRail, zPegNeck], { bevel: 0.004, plan: false }),
          span('wood', [px - 0.014, px + 0.014], [yPegRail - 0.014, yPegRail + 0.014], [zPegNeck, zPegTip], { bevel: 0.005, plan: false }),
        );
      }
    }
  }

  return parts;
}

function coatShoePlan(size: Size3, p?: ParamValues, openRight = false): PlanStroke[] {
  const g = coatGeo(size, p, openRight);
  const strokes: PlanStroke[] = [
    line([g.xi0, g.zf], [openRight ? g.xf : g.xi1, g.zf]),
    line([g.xDiv0 + T / 2, g.zb], [g.xDiv0 + T / 2, g.zf]),
  ];
  for (const [, x1] of g.doorX.slice(0, -1)) strokes.push(line([x1 + GAP / 2, g.zf], [x1 + GAP / 2, g.zf - 0.05]));
  return strokes;
}

const coatBayParams: AssetParam[] = [
  {
    id: 'coatBayWidth',
    label: 'Right coat bay width',
    kind: 'length',
    default: 0.36,
    min: 0.22,
    max: 1.1,
    step: 0.01,
    hint: 'Width of the right-hand coat-hanging & shoe section',
    handle: (size, p) => {
      const g = coatGeo(size, p);
      return { at: [g.xDiv0 + T / 2, (g.nb + g.nt) / 2, g.zf + 0.01], dir: [-1, 0, 0] };
    },
  },
  {
    id: 'coatNicheBottom',
    label: 'Coat niche floor height',
    kind: 'length',
    default: 0.65,
    min: 0.35,
    max: 1.4,
    step: 0.01,
    hint: 'Height of the lower closed compartment under the coat-hanging niche',
    handle: (size, p) => {
      const g = coatGeo(size, p);
      return { at: [(g.xDiv1 + g.xi1) / 2, g.yCoatBot, g.zf + 0.01], dir: [0, 1, 0] };
    },
  },
];

const openCoatBayParams: AssetParam[] = [
  ...coatBayParams,
  {
    id: 'coatTopBoxHeight',
    label: 'Top corner cubby height',
    kind: 'length',
    default: 0.38,
    min: 0,
    max: 0.75,
    step: 0.01,
    hint: 'Height of the rounded upper cupboard above the open coat niche (0 = full-height open niche)',
    handle: (size, p) => {
      const g = coatGeo(size, p, true);
      return { at: [(g.xDiv1 + g.xf) / 2, g.h - g.topBoxH, g.zf + 0.01], dir: [0, -1, 0] };
    },
  },
  {
    id: 'cornerRadius',
    label: 'Right corner radius',
    kind: 'length',
    default: 0.085,
    min: 0.03,
    max: 0.16,
    step: 0.005,
    hint: 'Gentle rounding of the open right outer corner',
    handle: (size, p) => {
      const g = coatGeo(size, p, true);
      return { at: [g.xf, g.yCoatBot - T / 2, g.zf + 0.01], dir: [-1, 0, 0] };
    },
  },
];

const at = (pick: (g: ReturnType<typeof geo>) => { at: [number, number, number]; dir: [number, number, number] }): AssetParam['handle'] => (size, p) => pick(geo(size, p));

const shoeParams: AssetParam[] = [
  { id: 'kick', label: 'Open shoe gap', kind: 'length', default: 0.2, min: 0, max: 0.4, step: 0.01, hint: 'Open space under the cabinet for everyday shoes', handle: at((g) => ({ at: [0, g.y0, g.zf + 0.01], dir: [0, 1, 0] })) },
  { id: 'nicheBottom', label: 'Niche height from floor', kind: 'length', default: 1.05, min: 0.3, max: 2.4, step: 0.01, handle: at((g) => ({ at: [-g.w / 4, g.nb, g.zf + 0.01], dir: [0, 1, 0] })) },
  { id: 'nicheHeight', label: 'Niche opening height', kind: 'length', default: 0.4, min: 0.15, max: 0.9, step: 0.01, handle: at((g) => ({ at: [g.w / 4, g.nt, g.zf + 0.01], dir: [0, 1, 0] })) },
  { id: 'doors', label: 'Doors per row', kind: 'count', default: 2, min: 1, max: 4, step: 1 },
  { id: 'groove', label: 'Groove inset', kind: 'length', default: 0.07, min: 0.02, max: 0.25, step: 0.005, hint: 'How far the routed groove sits in from the door edges', handle: at((g) => ({ at: [g.doorX[0][0] + g.inset, (g.upper[0] + g.upper[1]) / 2, g.zf + 0.005], dir: [1, 0, 0] })) },
  { id: 'fin', label: 'Oak fin in the niche', kind: 'toggle', default: false },
  { id: 'sides', label: 'Sides down to the floor', kind: 'toggle', default: true, hint: 'Off: the cabinet floats over the shoe gap' },
  { id: 'shoes', label: 'Shoes in the bay', kind: 'toggle', default: true, hint: 'Up to three pairs of sneakers in the open bay' },
];

const archShoeCabinet = defineItem({
  id: 'arch-groove-shoe-cabinet',
  name: 'Arch-groove shoe cabinet with oak niche',
  category: 'storage',
  type: 'storage',
  group: 'Hallway storage',
  tags: ['shoe cabinet', 'entry cabinet', 'hallway', 'arch', 'groove', 'routed', 'niche', 'led', 'oak', 'tủ giày', 'tủ giày cửa vòm'],
  description:
    'Tall entry shoe cabinet: cream doors with routed grooves (pill-shaped above, arch-topped below) and black knobs, an open oak niche with an LED strip, and an open shoe bay between its sides at the bottom with three pairs of sneakers. In the shape editor, set the shoe bay height, the shoes, the niche height and position, doors per row, the groove inset, an oak fin in the niche and whether the sides reach the floor.',
  defaultSize: { w: 1.0, d: 0.38, h: 2.4 },
  minSize: { w: 0.45, d: 0.28, h: 1.2 },
  maxSize: { w: 3.0, d: 0.6, h: 2.8 },
  slots: [
    matSlot('body', 'Cabinet, doors & shoes', 'paint-warm-white'),
    matSlot('wood', 'Niche & fin', 'wood-oak-light'),
    matSlot('light', 'LED strip', 'light-warm'),
    matSlot('knob', 'Knobs & shoe soles', 'metal-black-matte'),
  ],
  models: [
    {
      id: 'standard',
      name: 'Standard (shoe cabinet only)',
    },
    {
      id: 'right-coat-niche',
      name: 'With right coat niche, lower cubby & shoe gap',
      slots: COAT_NICHE_SLOTS,
      params: coatBayParams,
      build: (size, p) => buildCoatBayShoeCabinet(size, p, { withClothes: true, openRight: false }),
      planDetail: (size, p) => coatShoePlan(size, p, false),
    },
    {
      id: 'right-open-coat-niche',
      name: 'With open rounded-corner right coat niche',
      slots: COAT_NICHE_SLOTS,
      params: openCoatBayParams,
      build: (size, p) => buildCoatBayShoeCabinet(size, p, { withClothes: true, openRight: true }),
      planDetail: (size, p) => coatShoePlan(size, p, true),
    },
    {
      id: 'right-coat-niche-empty',
      name: 'With right coat niche (hooks only)',
      params: coatBayParams,
      build: (size, p) => buildCoatBayShoeCabinet(size, p, { withClothes: false, openRight: false }),
      planDetail: (size, p) => coatShoePlan(size, p, false),
    },
  ],
  variants: [
    { id: 'cream', name: 'Cream & oak', materials: { body: 'paint-cream' } },
    { id: 'sage', name: 'Sage & oak', materials: { body: 'paint-sage' } },
    { id: 'greige', name: 'Greige & walnut', materials: { body: 'paint-greige', wood: 'wood-walnut' } },
  ],
  // A soft glow in the niche, under the LED strip at the default niche height (1.05 m + 0.4 m).
  light: { color: '#ffd9a8', intensity: 0.3, distance: 1.2, y: 1.42, z: 0.1 },
  params: shoeParams,
  build: (size, p) => buildShoeCabinet(size, p),
  planDetail: (size, p) => shoePlan(size, p),
});

export default definePack({
  name: 'Arch-groove shoe cabinet',
  version: '1.0.0',
  author: 'Neest team',
  description: 'A tall entry shoe cabinet with routed arch grooves on its doors, an oak niche with an LED strip and an open shoe gap underneath; fully shape-editable.',
  license: 'CC0 (made for Neest)',
  materials: PACK_MATERIALS,
  items: [archShoeCabinet],
});
