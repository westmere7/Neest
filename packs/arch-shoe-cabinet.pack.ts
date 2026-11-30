/**
 * Arch-groove shoe cabinet: a tall entry cabinet with cream doors carrying routed grooves (pill-shaped
 * on the upper doors, arch-topped on the lower ones) and round black knobs, an open oak niche with an
 * LED strip under its top and a vertical oak fin, and an open gap underneath for everyday shoes.
 * Everything is a shape setting: the shoe gap, the niche's height and position, doors per row, the
 * groove inset, the fin and whether the sides run down to the floor.
 */
import {
  clamp,
  defineItem,
  definePack,
  knob,
  line,
  matSlot,
  range,
  span,
  sphere,
  type AssetParam,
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
function coatGeo(size: Size3, p?: ParamValues) {
  const base = geo(size, p);
  const { h, y0, n, xi0, xi1, lower, upper } = base;
  const totalInner = Math.max(0.4, xi1 - xi0 - T);
  const coatW = clamp(num(p, 'coatBayWidth', 0.36), Math.min(0.22, totalInner * 0.34), Math.max(0.22, totalInner - 0.24));
  const xDiv1 = xi1 - coatW;
  const xDiv0 = xDiv1 - T;
  const leftW = Math.max(0.18, xDiv0 - xi0);
  const dw = (leftW - (n + 1) * GAP) / n;
  const doorX = range(n).map((i) => [xi0 + GAP + i * (dw + GAP), xi0 + GAP + i * (dw + GAP) + dw] as V2);
  const yCoatBot = clamp(num(p, 'coatNicheBottom', 0.65), y0 + 0.22, Math.max(y0 + 0.22, h - 0.55));
  const coatLower: V2 = [y0 + T + GAP, yCoatBot - T - GAP];
  const shortest = Math.min(dw, lower[1] - lower[0], upper[1] - upper[0]);
  const inset = clamp(num(p, 'groove', 0.07), 0.02, Math.max(0.02, shortest / 2 - GW - 0.02));
  const coatShortest = Math.min(coatW - 2 * GAP, coatLower[1] - coatLower[0]);
  const coatInset = clamp(num(p, 'groove', 0.055), 0.02, Math.max(0.02, coatShortest / 2 - GW - 0.015));
  const finX = xDiv0 - LINE - leftW * 0.2;
  return {
    ...base,
    coatW,
    xDiv0,
    xDiv1,
    dw,
    doorX,
    inset,
    finX,
    yCoatBot,
    coatLower,
    coatInset,
  };
}

const COAT_NICHE_SLOTS = [
  matSlot('coat', 'Hanging cardigan & coat', 'leather-cognac'),
  matSlot('scarf', 'Second hanging garment', 'fabric-linen-sage'),
];

function buildCoatBayShoeCabinet(size: Size3, p: ParamValues | undefined, withClothes: boolean): Part[] {
  const g = coatGeo(size, p);
  const { w, h, zb, zf, y0, nb, nt, xi0, xi1, xDiv0, xDiv1, yCoatBot, coatLower, coatInset } = g;
  const ySide = g.sides ? 0 : y0;
  const parts: Part[] = [
    // Outer carcass + central vertical divider separating the left shoe cabinet and the right coat bay.
    span('body', [-w / 2, xi0], [ySide, h], [zb, zf]),
    span('body', [xi1, w / 2], [ySide, h], [zb, zf]),
    span('body', [xi0, xi1], [h - T, h], [zb, zf]),
    span('body', [xi0, xi1], [y0, y0 + T], [zb, zf]),
    span('body', [xi0, xi1], [y0 + T, h - T], [zb, zb + BACK], { plan: false }),
    span('body', [xDiv0, xDiv1], [y0 + T, h - T], [zb + BACK, zf]),
    ...(g.sides && y0 > 0.005 ? [span('body', [xDiv0, xDiv1], [0, y0], [zb, zf])] : []),

    // Left bay oak middle niche: floor, top, back and side linings + LED strip.
    span('wood', [xi0, xDiv0], [nb - T, nb], [zb + BACK, zf]),
    span('wood', [xi0, xDiv0], [nt, nt + T], [zb + BACK, zf]),
    span('wood', [xi0, xDiv0], [nb, nt], [zb + BACK, zb + BACK + LINE], { plan: false }),
    span('wood', [xi0, xi0 + LINE], [nb, nt], [zb + BACK + LINE, zf], { plan: false }),
    span('wood', [xDiv0 - LINE, xDiv0], [nb, nt], [zb + BACK + LINE, zf], { plan: false }),
    span('light', [xi0 + LINE + 0.01, xDiv0 - LINE - 0.01], [nt - 0.01, nt - 0.001], [zf - 0.06, zf - 0.04], { plan: false }),

    // Right bay tall oak coat-hanging niche: floor board at yCoatBot, top lining, back and side linings + LED strip.
    span('wood', [xDiv1, xi1], [yCoatBot - T, yCoatBot], [zb + BACK, zf]),
    span('wood', [xDiv1, xi1], [h - T - LINE, h - T], [zb + BACK, zf], { plan: false }),
    span('wood', [xDiv1, xi1], [yCoatBot, h - T - LINE], [zb + BACK, zb + BACK + LINE], { plan: false }),
    span('wood', [xDiv1, xDiv1 + LINE], [yCoatBot, h - T - LINE], [zb + BACK + LINE, zf], { plan: false }),
    span('wood', [xi1 - LINE, xi1], [yCoatBot, h - T - LINE], [zb + BACK + LINE, zf], { plan: false }),
    span('light', [xDiv1 + LINE + 0.01, xi1 - LINE - 0.01], [h - T - LINE - 0.01, h - T - LINE - 0.001], [zf - 0.06, zf - 0.04], { plan: false }),
  ];

  // Shoes in both bottom open shoe gaps (left main bay and right coat bay).
  if (g.shoes) {
    parts.push(...shoesInRange(xi0, xDiv0, g, 3), ...shoesInRange(xDiv1, xi1, g, 2));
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

  // Right bay lower closed 1-compartment ("dưới có 1 ô") with routed arch groove and centered black knob.
  if (coatLower[1] - coatLower[0] >= 0.12 && xi1 - xDiv1 - 2 * GAP >= 0.14) {
    const cx0 = xDiv1 + GAP;
    const cx1 = xi1 - GAP;
    parts.push(...grooveDoor([cx0, cx1], coatLower, zf, coatInset, false));
    const ky = coatLower[1] - Math.min(0.08, (coatLower[1] - coatLower[0]) / 3);
    parts.push(...knob('knob', [(cx0 + cx1) / 2, ky, zf], 0.012));
  }

  // Right bay coat peg rail, 2 wooden peg hooks, and optional hanging coats/garments.
  const nx0 = xDiv1 + LINE;
  const nx1 = xi1 - LINE;
  const nw = nx1 - nx0;
  const ny1 = h - T - LINE;
  const nhCoat = ny1 - yCoatBot;
  if (nw >= 0.12 && nhCoat >= 0.35) {
    const zBack = zb + BACK + LINE;
    const depthAvail = Math.max(0.08, zf - zBack);
    const zRail = zBack + Math.min(0.018, depthAvail * 0.08);
    const yRail = yCoatBot + nhCoat * 0.72;
    const px1 = nx0 + nw * 0.33;
    const px2 = nx0 + nw * 0.69;
    parts.push(
      span('wood', [nx0 + 0.008, nx1 - 0.008], [yRail - 0.024, yRail + 0.024], [zBack, zRail], { bevel: 0.003, plan: false }),
    );
    const zPegNeck = Math.min(zf - 0.03, zRail + Math.min(0.068, depthAvail * 0.26));
    const zPegTip = Math.min(zf - 0.014, zPegNeck + 0.015);
    for (const px of [px1, px2]) {
      parts.push(
        span('wood', [px - 0.01, px + 0.01], [yRail - 0.01, yRail + 0.01], [zRail, zPegNeck], { bevel: 0.004, plan: false }),
        span('wood', [px - 0.016, px + 0.016], [yRail - 0.016, yRail + 0.016], [zPegNeck, zPegTip], { bevel: 0.006, plan: false }),
      );
    }

    if (withClothes && depthAvail >= 0.12) {
      const zG0 = zRail + 0.004;
      const zG1 = Math.min(zf - 0.022, zRail + Math.min(0.145, depthAvail * 0.48));
      const zGMid = (zG0 + zG1) / 2;
      const gTop = yRail - 0.018;
      const gBot1 = yCoatBot + nhCoat * 0.14;
      const gBot2 = yCoatBot + nhCoat * 0.22;
      const hw1 = clamp(nw * 0.155, 0.022, 0.062);
      const hw2 = clamp(nw * 0.135, 0.02, 0.054);
      if (gTop - gBot1 > 0.18 && zG1 - zG0 > 0.025) {
        parts.push(
          // Left hanging cognac coat/cardigan with softly draped folds and sleeves.
          span('coat', [px1 - hw1 * 0.46, px1 + hw1 * 0.46], [gTop - 0.05, gTop], [zG0 + 0.003, zG1 - 0.008], { bevel: 0.008, plan: false }),
          span('coat', [px1 - hw1, px1 + hw1], [gBot1 + 0.055, gTop - 0.038], [zG0, zG1], { bevel: 0.014, plan: false }),
          span('coat', [px1 - hw1 * 0.88, px1 - hw1 * 0.06], [gBot1, gBot1 + 0.068], [zG0 + 0.003, zGMid + 0.012], { bevel: 0.009, plan: false }),
          span('coat', [px1 + hw1 * 0.06, px1 + hw1 * 0.84], [gBot1 + 0.016, gBot1 + 0.068], [zGMid - 0.012, zG1 - 0.003], { bevel: 0.009, plan: false }),
        );
      }
      if (gTop - gBot2 > 0.16 && zG1 - zG0 > 0.025) {
        parts.push(
          // Right hanging sage linen jacket / scarf.
          span('scarf', [px2 - hw2 * 0.44, px2 + hw2 * 0.44], [gTop - 0.045, gTop], [zG0 + 0.003, zG1 - 0.01], { bevel: 0.007, plan: false }),
          span('scarf', [px2 - hw2 * 0.9, px2 + hw2 * 0.9], [gBot2 + 0.045, gTop - 0.034], [zG0 + 0.002, zG1 - 0.004], { bevel: 0.012, plan: false }),
          span('scarf', [px2 - hw2 * 0.74, px2 + hw2 * 0.58], [gBot2, gBot2 + 0.054], [zG0 + 0.004, zG1 - 0.006], { bevel: 0.008, plan: false }),
        );
      }
    }
  }

  return parts;
}

function coatShoePlan(size: Size3, p?: ParamValues): PlanStroke[] {
  const g = coatGeo(size, p);
  const strokes: PlanStroke[] = [
    line([g.xi0, g.zf], [g.xi1, g.zf]),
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
      build: (size, p) => buildCoatBayShoeCabinet(size, p, true),
      planDetail: (size, p) => coatShoePlan(size, p),
    },
    {
      id: 'right-coat-niche-empty',
      name: 'With right coat niche (hooks only)',
      params: coatBayParams,
      build: (size, p) => buildCoatBayShoeCabinet(size, p, false),
      planDetail: (size, p) => coatShoePlan(size, p),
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
  items: [archShoeCabinet],
});
