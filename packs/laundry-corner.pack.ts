/**
 * Laundry corner: a bamboo frame that stacks a dryer over a front-load washer (with a shelf on top), a
 * white metal stacking rack with a wood top doing the same, a wall-mounted folding drying rack (scissor
 * arms, three aluminium bars), a bamboo-and-black-metal side shelf, a wicker basket of rolled towels (or of bottles), a pair of
 * detergent bottles and the washer's wall tap. The ready group "Stacked laundry corner" puts them
 * together with the catalogue's own washer and dryer.
 */
import {
  clamp,
  cyl,
  defineItem,
  definePack,
  discZ,
  lathe,
  line,
  matSlot,
  range,
  rod,
  rodX,
  rodZ,
  span,
  type AssetParam,
  type ParamValues,
  type Part,
  type Size3,
} from '@/packs/kit';

const num = (p: ParamValues | undefined, k: string, v: number) => (typeof p?.[k] === 'number' && Number.isFinite(p[k]) ? (p[k] as number) : v);
const flag = (p: ParamValues | undefined, k: string, v: boolean) => (typeof p?.[k] === 'boolean' ? (p[k] as boolean) : v);

// ───────────────────────── Washer-dryer stacking frame ─────────────────────────

const POST = 0.035;
const BOARD = 0.025;

function frameGeo({ w, d, h }: Size3, p?: ParamValues) {
  const shelf = clamp(num(p, 'shelf', 0.9), 0.4, Math.max(0.4, h - 0.35));
  return { w, d, h, shelf, top: flag(p, 'top', true) };
}

/** A shelf of bamboo slats running front to back, with aprons front and back, its top at y. */
function slatShelf(w: number, d: number, y: number): Part[] {
  const x0 = -w / 2 + POST;
  const x1 = w / 2 - POST;
  const n = Math.max(3, Math.round((x1 - x0) / 0.06));
  const sw = (x1 - x0) / n;
  return [
    ...range(n).map((i) => span('wood', [x0 + i * sw + 0.002, x0 + (i + 1) * sw - 0.002], [y - BOARD, y], [-d / 2 + POST, d / 2 - POST])),
    span('wood', [x0, x1], [y - 0.07, y - BOARD], [d / 2 - POST, d / 2 - POST + 0.02], { plan: false }),
    span('wood', [x0, x1], [y - 0.07, y - BOARD], [-d / 2 + POST - 0.02, -d / 2 + POST], { plan: false }),
  ];
}

function buildFrame(size: Size3, p?: ParamValues): Part[] {
  const g = frameGeo(size, p);
  const { w, d, h } = g;
  const parts: Part[] = [];
  for (const x of [-w / 2 + POST / 2, w / 2 - POST / 2]) {
    for (const z of [-d / 2 + POST / 2, d / 2 - POST / 2]) parts.push(span('wood', [x - POST / 2, x + POST / 2], [0, h], [z - POST / 2, z + POST / 2]));
    // Side rails tying front and back posts: low, under the dryer shelf and under the top.
    for (const y of [0.06, g.shelf - 0.05, ...(g.top ? [h - 0.05] : [])]) {
      parts.push(span('wood', [x - POST / 2 + 0.006, x + POST / 2 - 0.006], [y - 0.02, y + 0.02], [-d / 2 + POST, d / 2 - POST], { plan: false }));
    }
  }
  parts.push(...slatShelf(w, d, g.shelf));
  if (g.top) parts.push(...slatShelf(w, d, h));
  return parts;
}

const frameParams: AssetParam[] = [
  {
    id: 'shelf',
    label: 'Dryer shelf height',
    kind: 'length',
    default: 0.9,
    min: 0.4,
    max: 2.2,
    step: 0.01,
    hint: 'Just above the washer (85 cm for most front loaders)',
    handle: (size, p) => {
      const g = frameGeo(size, p);
      return { at: [0, g.shelf, g.d / 2 + 0.01], dir: [0, 1, 0] };
    },
  },
  { id: 'top', label: 'Shelf on top', kind: 'toggle', default: true },
];

const stackFrame = defineItem({
  id: 'washer-dryer-stack-frame',
  name: 'Bamboo washer-dryer stacking frame',
  category: 'laundry',
  type: 'storage',
  group: 'Bathroom & laundry storage',
  tags: ['washer dryer stand', 'stacking frame', 'laundry tower', 'over washer shelf', 'bamboo', 'kệ máy giặt', 'kệ máy sấy'],
  description:
    'A bamboo frame that stands over a front-load washer and holds a dryer on its slatted shelf, with another shelf on top for baskets and plants. In the shape editor, set the dryer shelf height and turn the top shelf on or off.',
  defaultSize: { w: 0.7, d: 0.66, h: 2.0 },
  minSize: { w: 0.62, d: 0.5, h: 1.2 },
  maxSize: { w: 0.9, d: 0.8, h: 2.4 },
  wallSnap: true,
  slots: [matSlot('wood', 'Bamboo frame', 'wood-bamboo')],
  variants: [
    { id: 'oak', name: 'Light oak', materials: { wood: 'wood-oak-light' } },
    { id: 'carbonised', name: 'Carbonised bamboo', materials: { wood: 'wood-bamboo-carbonised' } },
  ],
  params: frameParams,
  build: (size, p) => buildFrame(size, p),
  planDetail: ({ w, d }) => [line([-w / 2, -d / 2], [w / 2, d / 2]), line([-w / 2, d / 2], [w / 2, -d / 2])],
});

// ───────────────────────── White metal stacking rack ─────────────────────────

const TUBE = 0.028;
const TOP_BOARD = 0.02;
/** How far the top rails stand above the board: a lip round the dryer's feet. */
const LIP = 0.03;

/**
 * A white square-tube rack that stands over a front-load washer and carries a dryer on a light wood board
 * (from a shop photo): four legs on small feet, rails round the top standing a little above the board (a
 * lip that keeps the dryer in place), the board set inside them on support strips, a small anti-tip clamp
 * at the back corner, a low rail along each side and across the back, the front left open at the bottom
 * so the washer slides in.
 */
function buildMetalRack({ w, d, h }: Size3): Part[] {
  const parts: Part[] = [];
  const o = { plan: false };
  const xs = [-w / 2 + TUBE / 2, w / 2 - TUBE / 2];
  const zs = [-d / 2 + TUBE / 2, d / 2 - TUBE / 2];
  const railTop = h;
  for (const x of xs)
    for (const z of zs) {
      parts.push(
        span('metal', [x - TUBE / 2, x + TUBE / 2], [0.012, railTop], [z - TUBE / 2, z + TUBE / 2], { bevel: 0.003 }),
        span('feet', [x - TUBE / 2 - 0.002, x + TUBE / 2 + 0.002], [0, 0.012], [z - TUBE / 2 - 0.002, z + TUBE / 2 + 0.002], o),
      );
    }
  // Top rails on all four sides, their tops at the full height.
  parts.push(
    span('metal', [xs[0] + TUBE / 2, xs[1] - TUBE / 2], [railTop - TUBE, railTop], [zs[1] - TUBE / 2, zs[1] + TUBE / 2], o),
    span('metal', [xs[0] + TUBE / 2, xs[1] - TUBE / 2], [railTop - TUBE, railTop], [zs[0] - TUBE / 2, zs[0] + TUBE / 2], o),
    span('metal', [xs[0] - TUBE / 2, xs[0] + TUBE / 2], [railTop - TUBE, railTop], [zs[0] + TUBE / 2, zs[1] - TUBE / 2], o),
    span('metal', [xs[1] - TUBE / 2, xs[1] + TUBE / 2], [railTop - TUBE, railTop], [zs[0] + TUBE / 2, zs[1] - TUBE / 2], o),
  );
  // Low rails: both sides and the back (the front stays open for the washer).
  const lowY: [number, number] = [0.05, 0.05 + TUBE];
  parts.push(
    span('metal', [xs[0] - TUBE / 2, xs[0] + TUBE / 2], lowY, [zs[0] + TUBE / 2, zs[1] - TUBE / 2], o),
    span('metal', [xs[1] - TUBE / 2, xs[1] + TUBE / 2], lowY, [zs[0] + TUBE / 2, zs[1] - TUBE / 2], o),
    span('metal', [xs[0] + TUBE / 2, xs[1] - TUBE / 2], lowY, [zs[0] - TUBE / 2, zs[0] + TUBE / 2], o),
  );
  // The light wood board the dryer stands on, set inside the top rails, LIP below their tops, on two
  // support strips running front to back.
  const boardTop = h - LIP;
  const bx: [number, number] = [xs[0] + TUBE / 2, xs[1] - TUBE / 2];
  const bz: [number, number] = [zs[0] + TUBE / 2, zs[1] - TUBE / 2];
  parts.push(span('wood', bx, [boardTop - TOP_BOARD, boardTop], bz, { bevel: 0.002 }));
  for (const x of [bx[0] + 0.012, bx[1] - 0.012]) parts.push(span('metal', [x - 0.012, x + 0.012], [boardTop - TOP_BOARD - 0.012, boardTop - TOP_BOARD], bz, o));
  // Anti-tip clamp on the back-left top rail: a plate on the rail's inner face, above the board, with a
  // thumb screw pointing forward against the dryer.
  const cx = xs[0] + 0.07;
  const zIn = zs[0] + TUBE / 2;
  parts.push(
    span('metal', [cx - 0.02, cx + 0.02], [boardTop + 0.002, h - 0.002], [zIn, zIn + 0.005], o),
    rod('feet', [cx, (boardTop + h) / 2, zIn + 0.005], [cx, (boardTop + h) / 2, zIn + 0.025], 0.005, o),
  );
  return parts;
}

const metalRack = defineItem({
  id: 'white-metal-stack-rack',
  name: 'White metal washer-dryer stacking rack',
  category: 'laundry',
  type: 'storage',
  group: 'Bathroom & laundry storage',
  tags: ['washer dryer stand', 'stacking rack', 'laundry tower', 'over washer rack', 'white metal', 'kệ máy giặt', 'kệ máy sấy', 'kệ chồng máy sấy'],
  description:
    'A white powder-coated square-tube rack that stands over a front-load washer and holds a dryer on a light wood board: rails round the top standing a little above the board as a lip, a small anti-tip clamp, a low rail along the sides and back, the front open for the washer. 70 × 68 cm, 94 cm high (about 87 cm clear under the board).',
  defaultSize: { w: 0.7, d: 0.68, h: 0.94 },
  minSize: { w: 0.62, d: 0.5, h: 0.75 },
  maxSize: { w: 0.9, d: 0.8, h: 1.2 },
  wallSnap: true,
  slots: [matSlot('metal', 'Frame', 'metal-white-powder'), matSlot('wood', 'Top board', 'wood-plywood'), matSlot('feet', 'Feet', 'plastic-black')],
  variants: [
    { id: 'black', name: 'Black & oak', materials: { metal: 'metal-black-matte', wood: 'wood-oak-light' } },
    { id: 'white-oak', name: 'White & oak', materials: { wood: 'wood-oak-light' } },
  ],
  build: (size) => buildMetalRack(size),
  planDetail: ({ w, d }) => [line([-w / 2, -d / 2], [w / 2, d / 2]), line([-w / 2, d / 2], [w / 2, -d / 2])],
});

// ───────────────────────── Wall-mounted folding drying rack ─────────────────────────

/**
 * A folding clothes drying rack on the wall (from a shop photo, "giàn phơi xếp gắn tường"): two wall
 * brackets, each with a scissor arm (lazy tongs) that folds out from the wall, carrying three flat
 * aluminium bars along the width, each a step further out and a little higher, with hanger holes
 * along them. The width follows the item; the depth is how far the arms are pulled out (narrow = folded
 * flat against the wall); the brackets sit near the bar ends.
 */
function buildFoldingDryer({ w, d, h }: Size3): Part[] {
  const parts: Part[] = [];
  const o = { plan: false };
  const BAR_W = 0.045;
  const BAR_T = 0.016;
  const zWall = -d / 2;
  const PLATE = 0.012;
  const bars = 3;
  // The arm: a lazy tong of `bars` cells from the bracket to the front bar, its height steady, rising a
  // little outward so each bar sits higher than the one behind it.
  const tongH = Math.min(0.13, h * 0.35);
  const rise = Math.min(0.08, h * 0.2);
  const yTop0 = h - BAR_T - rise;
  const z0 = zWall + PLATE + 0.01;
  const z1 = d / 2 - BAR_W / 2;
  const cell = (z1 - z0) / bars;
  const nodeZ = (i: number) => z0 + i * cell;
  const top = (i: number) => yTop0 + (rise * i) / bars;
  const inset = clamp(w * 0.12, 0.08, 0.35);
  for (const bx of [-w / 2 + inset, w / 2 - inset]) {
    // Wall bracket: a tall plate with a channel the arm's back end slides in.
    parts.push(
      span('metal', [bx - 0.025, bx + 0.025], [0, yTop0 + 0.01], [zWall, zWall + PLATE], { bevel: 0.003 }),
      span('metal', [bx - 0.012, bx + 0.012], [yTop0 - tongH - 0.03, yTop0 + 0.01], [zWall + PLATE, zWall + PLATE + 0.012], o),
    );
    for (const y of [0.05, yTop0 - tongH - 0.05]) parts.push(cyl('caps', [bx, y, zWall + PLATE + 0.002], 0.006, 0.006, { rotation: [Math.PI / 2, 0, 0], plan: false }));
    // Scissor links, crossing in every cell; two link sets side by side so the arm reads as a pair of flats.
    for (const i of range(bars)) {
      const za = nodeZ(i);
      const zb = nodeZ(i + 1);
      const ya = top(i);
      const yb = top(i + 1);
      for (const side of [-1, 1]) {
        const x = bx + side * 0.007;
        parts.push(
          rod('metal', side < 0 ? [x, ya, za] : [x, ya - tongH, za], side < 0 ? [x, yb - tongH, zb] : [x, yb, zb], 0.0045, o),
        );
      }
      // The pivot where the two links cross.
      parts.push(cyl('caps', [bx, (ya + yb - tongH) / 2, (za + zb) / 2], 0.006, 0.026, { rotation: [0, 0, Math.PI / 2], plan: false }));
    }
  }
  // Three flat bars along the width, each on top of a tong node, with hanger holes along their faces.
  const holeN = clamp(Math.round(w / 0.12), 6, 14);
  for (const k of range(bars)) {
    const zc = nodeZ(k + 1);
    const y0 = top(k + 1);
    parts.push(span('metal', [-w / 2, w / 2], [y0, y0 + BAR_T], [zc - BAR_W / 2, zc + BAR_W / 2], { bevel: 0.003 }));
    // End caps.
    for (const s of [-1, 1]) parts.push(span('caps', s < 0 ? [-w / 2 - 0.006, -w / 2] : [w / 2, w / 2 + 0.006], [y0, y0 + BAR_T], [zc - BAR_W / 2, zc + BAR_W / 2], o));
    // Hanger holes: dark discs on the outer face.
    const xs = range(holeN).map((i) => -w / 2 + ((i + 0.5) * w) / holeN);
    for (const x of xs) parts.push(cyl('caps', [x, y0 + BAR_T / 2, zc + BAR_W / 2 + 0.0005], 0.005, 0.002, { rotation: [Math.PI / 2, 0, 0], plan: false }));
  }
  return parts;
}

const foldingDryer = defineItem({
  id: 'wall-folding-drying-rack',
  name: 'Wall-mounted folding drying rack',
  category: 'laundry',
  type: 'appliances',
  group: 'Laundry',
  tags: ['drying rack', 'clothes airer', 'wall mounted', 'folding', 'scissor', 'telescopic', 'laundry', 'balcony', 'giàn phơi', 'giàn phơi xếp', 'giàn phơi gắn tường', 'aluminium'],
  description:
    'A folding clothes drying rack on two wall brackets: scissor arms pull out from the wall and carry three flat aluminium bars with hanger holes, each a step further out and higher. Resize the width to the wall; a shallow depth shows it folded flat.',
  mount: 'wall',
  defaultElevation: 1.65,
  defaultSize: { w: 1.6, d: 0.55, h: 0.4 },
  minSize: { w: 0.8, d: 0.1, h: 0.3 },
  maxSize: { w: 3.0, d: 0.8, h: 0.6 },
  resizable: { w: true, d: true, h: true },
  slots: [matSlot('metal', 'Aluminium bars & arms', 'metal-brushed-steel'), matSlot('caps', 'Caps, pivots & holes', 'plastic-black')],
  variants: [
    { id: 'champagne', name: 'Champagne', materials: { metal: 'metal-champagne' } },
    { id: 'black', name: 'Black', materials: { metal: 'metal-black-matte', caps: 'metal-brushed-steel' } },
  ],
  build: (size) => buildFoldingDryer(size),
});

// ───────────────────────── Bamboo and metal side shelf ─────────────────────────

const R_POST = 0.009;

function shelfLevels(h: number, p?: ParamValues): number[] {
  const n = clamp(Math.round(num(p, 'tiers', 3)), 2, 5);
  const y0 = Math.min(0.12, h * 0.15);
  const y1 = h - 0.005;
  return range(n).map((i) => y0 + ((y1 - y0) * i) / (n - 1));
}

const sideShelf = defineItem({
  id: 'bamboo-metal-shelf',
  name: 'Bamboo shelf on black metal posts',
  category: 'laundry',
  type: 'storage',
  group: 'Bathroom & laundry storage',
  tags: ['shelf unit', 'etagere', 'laundry shelf', 'bamboo', 'metal', 'kệ tre', 'kệ 3 tầng'],
  description: 'An open shelf unit with bamboo shelves on thin black metal posts. Set how many shelves in the shape editor.',
  defaultSize: { w: 0.5, d: 0.35, h: 1.25 },
  minSize: { w: 0.3, d: 0.22, h: 0.5 },
  maxSize: { w: 1.2, d: 0.5, h: 2.0 },
  wallSnap: true,
  slots: [matSlot('wood', 'Shelves', 'wood-bamboo'), matSlot('metal', 'Posts', 'metal-black-matte')],
  variants: [
    { id: 'oak-white', name: 'Oak & white', materials: { wood: 'wood-oak-light', metal: 'metal-white-powder' } },
    { id: 'walnut', name: 'Walnut & black', materials: { wood: 'wood-walnut' } },
  ],
  params: [{ id: 'tiers', label: 'Shelves', kind: 'count', default: 3, min: 2, max: 5, step: 1 }],
  build: ({ w, d, h }, p) => {
    const px = w / 2 - 0.014;
    const pz = d / 2 - 0.014;
    const parts: Part[] = [];
    for (const x of [-px, px]) for (const z of [-pz, pz]) parts.push(rod('metal', [x, 0, z], [x, h, z], R_POST, { segments: 10 }));
    for (const y of shelfLevels(h, p)) {
      parts.push(span('wood', [-w / 2, w / 2], [y - 0.02, y], [-d / 2, d / 2]));
      // A rail along the back under each shelf.
      parts.push(rodX('metal', -px, px, y - 0.035, -pz, 0.005, { plan: false }));
    }
    return parts;
  },
  planDetail: ({ w, d }) => [line([-w / 2, d / 2 - 0.02], [w / 2, d / 2 - 0.02])],
});

// ───────────────────────── Wicker basket with towels (or bottles) ─────────────────────────

/** Open wicker basket: base, four walls and a rim, its walls `bh` tall. */
function basket(w: number, d: number, bh: number): Part[] {
  const t = 0.008;
  return [
    span('basket', [-w / 2, w / 2], [0, t], [-d / 2, d / 2]),
    span('basket', [-w / 2, w / 2], [t, bh], [d / 2 - t, d / 2]),
    span('basket', [-w / 2, w / 2], [t, bh], [-d / 2, -d / 2 + t]),
    span('basket', [-w / 2, -w / 2 + t], [t, bh], [-d / 2 + t, d / 2 - t]),
    span('basket', [w / 2 - t, w / 2], [t, bh], [-d / 2 + t, d / 2 - t]),
  ];
}

function towelsIn({ w, d, h }: Size3): Part[] {
  const bh = h * 0.6;
  const n = Math.max(2, Math.round((w - 0.02) / 0.075));
  const r = Math.min((w - 0.02) / (2 * n), (h - 0.01) / 2.4);
  const cy = Math.min(h - r, bh + r * 0.2);
  const parts = basket(w, d, bh);
  range(n).forEach((i) => {
    const x = -w / 2 + 0.01 + r * (2 * i + 1);
    parts.push(rodZ('towel', x, cy, -d / 2 + 0.015, d / 2 - 0.015, r * 0.98, { segments: 16, plan: false }));
    // The rolled end: a slightly smaller disc showing the roll's face.
    parts.push(discZ('towel', [x, cy, d / 2 - 0.014], r * 0.7, 0.004, { plan: false }));
  });
  return parts;
}

function bottlesIn({ w, d, h }: Size3): Part[] {
  const bh = h * 0.45;
  const parts = basket(w, d, bh);
  const n = Math.max(2, Math.round((w - 0.02) / 0.08));
  const r = Math.min((w - 0.03) / (2 * n), (d - 0.03) / 2, 0.04);
  range(n).forEach((i) => {
    const x = -w / 2 + 0.015 + ((w - 0.03) * (2 * i + 1)) / (2 * n);
    const bt = (h - 0.03) * (i % 2 ? 0.85 : 1);
    parts.push(lathe('bottle', [x, 0.008, 0], [[0, 0], [r, 0], [r, bt * 0.7], [r * 0.45, bt * 0.85], [r * 0.35, bt * 0.88], [0, bt * 0.88]], { segments: 16 }));
    parts.push(cyl('cap', [x, 0.008 + bt * 0.88 + (h - 0.008 - bt * 0.88) / 2, 0], r * 0.38, Math.min(0.03, h - 0.008 - bt * 0.88), { plan: false }));
  });
  return parts;
}

const towelBasket = defineItem({
  id: 'wicker-towel-basket',
  name: 'Wicker basket with rolled towels',
  category: 'laundry',
  type: 'storage',
  group: 'Baskets & boxes',
  tags: ['wicker basket', 'towels', 'rolled towels', 'bottles', 'shelf basket', 'giỏ mây', 'khăn'],
  description: 'A low wicker basket of rolled white towels; the "With bottles" model holds bottles instead.',
  defaultSize: { w: 0.32, d: 0.24, h: 0.2 },
  minSize: { w: 0.18, d: 0.14, h: 0.1 },
  maxSize: { w: 0.6, d: 0.45, h: 0.4 },
  slots: [
    matSlot('basket', 'Basket', 'wicker-fine'),
    matSlot('towel', 'Towels', 'fabric-white-cotton'),
    matSlot('bottle', 'Bottles', 'plastic-white'),
    matSlot('cap', 'Caps', 'paint-sage-teal'),
  ],
  models: [{ id: 'bottles', name: 'With bottles', build: (size) => bottlesIn(size) }],
  build: (size) => towelsIn(size),
});

// ───────────────────────── Detergent bottles ─────────────────────────

const detergentBottles = defineItem({
  id: 'detergent-bottles',
  name: 'Laundry detergent bottles',
  category: 'laundry',
  type: 'decor',
  group: 'Ornaments',
  tags: ['detergent', 'fabric softener', 'laundry bottles', 'nước giặt', 'nước xả'],
  description: 'A tall detergent jug with a handle and a round softener bottle, labels and caps.',
  defaultSize: { w: 0.26, d: 0.12, h: 0.3 },
  minSize: { w: 0.16, d: 0.07, h: 0.18 },
  maxSize: { w: 0.4, d: 0.2, h: 0.45 },
  slots: [matSlot('bottle', 'Bottles', 'plastic-white'), matSlot('label', 'Labels', 'paint-sage-teal'), matSlot('cap', 'Caps', 'plastic-blue')],
  build: ({ w, d, h }) => {
    const jw = w * 0.55;
    const jx0 = -w / 2;
    const jx1 = jx0 + jw;
    const jh = h * 0.86;
    const r = Math.min((w - jw) / 2 - 0.004, d / 2);
    const bx = w / 2 - r;
    const bh = h * 0.78;
    return [
      span('bottle', [jx0, jx1], [0, jh], [-d / 2, d / 2], { bevel: Math.min(0.012, d / 5) }),
      span('label', [jx0 + 0.015, jx1 - 0.015], [jh * 0.25, jh * 0.7], [d / 2 - 0.001, d / 2 + 0.001], { plan: false }),
      cyl('cap', [jx0 + jw * 0.3, jh + (h - jh) / 2, 0], Math.min(0.022, d / 3), h - jh, { plan: false }),
      rod('bottle', [jx1 - jw * 0.15, jh * 0.55, 0], [jx1 - jw * 0.15, jh * 0.95, 0], Math.min(0.012, d / 6), { plan: false }),
      lathe('bottle', [bx, 0, 0], [[0, 0], [r, 0], [r, bh * 0.75], [r * 0.4, bh * 0.92], [r * 0.4, bh], [0, bh]], { segments: 18 }),
      cyl('label', [bx, bh * 0.4, 0], r + 0.001, bh * 0.35, { segments: 18, plan: false }),
      cyl('cap', [bx, bh + (h - bh) / 2, 0], r * 0.45, h - bh, { plan: false }),
    ];
  },
});

// ───────────────────────── Washer wall tap ─────────────────────────

const wallTap = defineItem({
  id: 'washer-wall-tap',
  name: 'Washing machine wall tap',
  category: 'laundry',
  type: 'plumbing',
  group: 'Bathroom accessories',
  tags: ['tap', 'faucet', 'washing machine tap', 'bib tap', 'vòi máy giặt'],
  description: 'A chrome wall tap with a lever handle and a hose outlet, for the washing machine.',
  mount: 'wall',
  defaultElevation: 1.0,
  defaultSize: { w: 0.06, d: 0.12, h: 0.1 },
  minSize: { w: 0.05, d: 0.09, h: 0.08 },
  maxSize: { w: 0.1, d: 0.16, h: 0.14 },
  slots: [matSlot('metal', 'Chrome', 'metal-chrome'), matSlot('handle', 'Lever', 'plastic-blue')],
  build: ({ w, d, h }) => {
    const zb = -d / 2;
    const cy = h * 0.55;
    const r = Math.min(w / 2, h * 0.45);
    return [
      discZ('metal', [0, cy, zb + 0.004], r, 0.008, { segments: 20 }),
      rodZ('metal', 0, cy, zb + 0.008, zb + d * 0.55, 0.011, { segments: 14 }),
      rod('metal', [0, cy, zb + d * 0.55], [0, cy - h * 0.4, zb + d * 0.75], 0.009, { segments: 12, plan: false }),
      cyl('metal', [0, cy - h * 0.45, zb + d * 0.78], 0.011, h * 0.1, { segments: 12, plan: false }),
      rodX('handle', -w / 2 + 0.005, w / 2 - 0.005, cy + 0.016, zb + d * 0.4, 0.006, { plan: false }),
    ];
  },
});

export default definePack({
  name: 'Laundry corner',
  version: '1.2.0',
  author: 'Neest team',
  description: 'A bamboo washer-dryer stacking frame, a white metal stacking rack, a wall-mounted folding drying rack, a bamboo-and-metal side shelf, a wicker basket of towels or bottles, detergent bottles and a washer wall tap.',
  license: 'CC0 (made for Neest)',
  items: [stackFrame, metalRack, foldingDryer, sideShelf, towelBasket, detergentBottles, wallTap],
});
