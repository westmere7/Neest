/**
 * Branded household items: small home goods from named makers at their published sizes, in the
 * colours they are sold in.
 */
import {
  cyl,
  defineItem,
  definePack,
  line,
  matSlot,
  prism,
  rectPoly,
  rod,
  roundRectPoints,
  span,
  sphere,
  type AssetBrand,
  type PackPattern,
  type Part,
  type PlanStroke,
  type Size3,
} from '@/packs/kit';

const o = { plan: false };

function fixed(w: number, d: number, h: number) {
  const s: Size3 = { w, d, h };
  return { defaultSize: s, minSize: s, maxSize: s, resizable: { w: false, d: false, h: false } };
}

const brand = (name: string, model: string, line: string, url: string, specs: [string, string][]): AssetBrand => ({ name, model, line, url, specs });

/** Rounded slab lying flat. */
const slab = (slot: string, w: number, d: number, r: number, y0: number, h: number, plan = true): Part =>
  prism(slot, roundRectPoints(0, 0, w, d, r, 6), y0, h, plan ? undefined : o);

// ---------------------------------------------------------------------------
// UFORU 16L slim rolling trash can (DB1513)
// ---------------------------------------------------------------------------

/**
 * A slim 16 L bin on four splayed legs with swivel casters: a rounded-rectangle body with a press-seal
 * lid, a short tapered collar under it where the legs meet, and black casters. 360 × 235 × 675 mm
 * overall (legs and wheels included), as the maker lists it.
 */
function uforuRollingBin({ w, d, h }: Size3): Part[] {
  const bodyW = 0.3;
  const bodyD = 0.2;
  const yCollar = 0.3;
  const yBody = 0.335;
  const yLid = h - 0.045;
  const wheelR = 0.022;
  const cx = w / 2 - 0.03;
  const cz = d / 2 - 0.03;
  const parts: Part[] = [
    // Tapered collar where the legs meet the body.
    slab('body', bodyW - 0.03, bodyD - 0.03, 0.03, yCollar, 0.02),
    slab('body', bodyW - 0.012, bodyD - 0.012, 0.037, yCollar + 0.02, yBody - yCollar - 0.02),
    // Body, with a thin seam just under the lid.
    slab('body', bodyW, bodyD, 0.04, yBody, yLid - yBody - 0.004),
    slab('lid', bodyW - 0.004, bodyD - 0.004, 0.038, yLid - 0.004, 0.004, false),
    // Press-seal lid: a rim and a slightly smaller domed top.
    slab('lid', bodyW + 0.004, bodyD + 0.004, 0.042, yLid, 0.026, false),
    slab('lid', bodyW - 0.012, bodyD - 0.012, 0.034, yLid + 0.026, h - yLid - 0.026, false),
  ];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const fx = sx * cx;
      const fz = sz * cz;
      // Leg: from the collar corner out to the caster.
      parts.push(rod('body', [fx, 2 * wheelR + 0.012, fz], [sx * (bodyW / 2 - 0.045), yCollar + 0.01, sz * (bodyD / 2 - 0.04)], 0.011, { segments: 10, plan: false }));
      // Swivel caster: a short stem, the fork and a wheel lying across.
      parts.push(
        cyl('casters', [fx, 2 * wheelR + 0.006, fz], 0.012, 0.012, o),
        cyl('casters', [fx, wheelR, fz], wheelR, 0.016, { rotation: [Math.PI / 2, 0, 0], segments: 16, plan: false }),
      );
    }
  }
  return parts;
}

const uforuBin = defineItem({
  id: 'uforu-16l-slim-rolling-trash-can',
  name: 'UFORU 16L slim rolling trash can',
  category: 'kitchen',
  type: 'storage',
  group: 'Baskets & boxes',
  tags: ['branded', 'uforu', 'trash can', 'thùng rác', 'thùng rác có bánh xe', 'slim', 'gap bin', 'rolling', 'lockable wheels', 'kitchen'],
  description:
    'A slim 16 L polypropylene bin on four splayed legs with swivel casters (the front two lock): rounded body with a press-seal lid and silicone rim, an inner bucket inside, made for gaps beside counters, vanities and desks.',
  ...fixed(0.36, 0.235, 0.675),
  mount: 'floor',
  defaultElevation: 0,
  slots: [matSlot('body', 'Body & legs', 'pp-cream'), matSlot('lid', 'Lid', 'pp-cream'), matSlot('casters', 'Casters', 'plastic-black')],
  variants: [
    { id: 'cream-white', name: 'Cream White (DB1513-1)', materials: { body: 'pp-cream', lid: 'pp-cream' } },
    { id: 'green', name: 'Green (DB1513-2)', materials: { body: 'pp-olive', lid: 'pp-olive' } },
    { id: 'red', name: 'Red (DB1513-3)', materials: { body: 'pp-red', lid: 'pp-red' } },
    { id: 'brown-white', name: 'Brown/White (DB1513-9)', materials: { body: 'pp-cream', lid: 'pp-brown' } },
  ],
  // No Vietnamese listed price could be read (Shopee VN); estimated from the Korean Coupang listing
  // (25,700 KRW). The maker's US store lists 74.99 USD (59.98 USD on sale).
  price: { vnd: 480_000, estimate: true },
  brand: brand('UFORU', 'DB1513', '16L Slim Rolling Trash Can with Lockable Wheels', 'https://uforuhome.com/products/16l-rolling-trash-can-lockable-wheels-slim', [
    ['Capacity', '16 L (about 4.2 gal)'],
    ['Size (W × D × H)', '14.17 × 9.25 × 26.57 in (360 × 235 × 675 mm, with wheels)'],
    ['Material', 'Heavy-duty polypropylene & ABS (waterproof, rustproof)'],
    ['Lid', 'Airtight pressure-sealing lid with silicone perimeter'],
    ['Wheels', '360° swivel casters, front wheels lock'],
    ['Inside', 'Removable inner bucket ("binocular design"), hidden bag fixing ring'],
    ['Colours', 'Cream White (DB1513-1), Green (DB1513-2), Red (DB1513-3), Brown/White (DB1513-9)'],
  ]),
  build: uforuRollingBin,
});

// ---------------------------------------------------------------------------
// IKEA LENNART 3-tier mesh drawer unit (30 × 34 × 56 cm)
// ---------------------------------------------------------------------------

/** Fine staggered perforated steel mesh pattern for IKEA LENNART drawers and top shelf. */
const MESH_PATTERN: PackPattern = {
  id: 'lennart-perforated-mesh',
  name: 'Perforated steel mesh',
  normalStrength: 0.75,
  draw(ctx, size) {
    const img = ctx.createImageData(size, size);
    const cells = 16;
    const step = size / cells;
    const hr = step * 0.34;
    for (let y = 0; y < size; y++) {
      const row = Math.floor(y / step);
      const dy = (y % step) - step / 2;
      const xShift = (row % 2) * (step / 2);
      for (let x = 0; x < size; x++) {
        const sx = (x + xShift) % step;
        const dx = sx - step / 2;
        const dist = Math.hypot(dx, dy);
        // Dark punched holes against bright powder-coated steel webbing.
        let v = 242;
        if (dist < hr) v = 68;
        else if (dist < hr + step * 0.08) v = 165;
        const i = (y * size + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  },
};

/**
 * IKEA LENNART 3-drawer rolling steel mesh unit (300 × 340 × 560 mm):
 * - Slim 14 mm square powder-coated steel tubular frame
 * - Front two legs down to the floor with a front floor bar; rear two legs on black castors
 * - Perforated steel mesh top tray + rear X-brace wire
 * - Three slide-out perforated mesh basket drawers suspended on side runner rails
 */
function buildIkeaLennart({ w, d, h }: Size3, topDrawerPull = 0): Part[] {
  const t = 0.014; // 14 mm square tubular steel posts & rails
  const x0 = -w / 2;
  const x1 = w / 2;
  const z0 = -d / 2; // back (-z)
  const z1 = d / 2; // front (+z)
  const wheelR = 0.015;
  const yBackBot = wheelR * 2 + 0.008; // 3.8 cm rear castor clearance
  const yTopBot = h - t;

  const parts: Part[] = [
    // Four vertical corner posts (front pair to floor y=0, rear pair onto castors at yBackBot).
    span('frame', [x0, x0 + t], [0, h], [z1 - t, z1]),
    span('frame', [x1 - t, x1], [0, h], [z1 - t, z1]),
    span('frame', [x0, x0 + t], [yBackBot, h], [z0, z0 + t]),
    span('frame', [x1 - t, x1], [yBackBot, h], [z0, z0 + t]),

    // Bottom horizontal rails: front floor bar, rear cross-bar, and left/right side bottom bars.
    span('frame', [x0 + t, x1 - t], [0, t], [z1 - t, z1], o),
    span('frame', [x0 + t, x1 - t], [yBackBot, yBackBot + t], [z0, z0 + t], o),
    span('frame', [x0, x0 + t], [yBackBot, yBackBot + t], [z0 + t, z1 - t], o),
    span('frame', [x1 - t, x1], [yBackBot, yBackBot + t], [z0 + t, z1 - t], o),

    // Top perimeter frame bars.
    span('frame', [x0 + t, x1 - t], [yTopBot, h], [z1 - t, z1], o),
    span('frame', [x0 + t, x1 - t], [yTopBot, h], [z0, z0 + t], o),
    span('frame', [x0, x0 + t], [yTopBot, h], [z0 + t, z1 - t], o),
    span('frame', [x1 - t, x1], [yTopBot, h], [z0 + t, z1 - t], o),

    // Perforated steel mesh top shelf inset cleanly inside the top perimeter frame.
    span('mesh', [x0 + t + 0.002, x1 - t - 0.002], [yTopBot + 0.004, yTopBot + 0.007], [z0 + t + 0.002, z1 - t - 0.002], o),

    // Rear diagonal X-brace wires stabilizing the tubular frame.
    rod('frame', [x0 + t, yBackBot + t, z0 + t / 2], [x1 - t, yTopBot, z0 + t / 2], 0.0026, o),
    rod('frame', [x1 - t, yBackBot + t, z0 + t / 2], [x0 + t, yTopBot, z0 + t / 2], 0.0026, o),
  ];

  // Two rear black swivel castors under the back posts (matches IKEA LENNART's 2-wheel + 2-foot design).
  for (const cx of [x0 + t / 2, x1 - t / 2]) {
    const cz = z0 + t / 2;
    parts.push(
      cyl('casters', [cx, yBackBot - 0.005, cz], 0.007, 0.01, o),
      cyl('casters', [cx, wheelR, cz], wheelR, 0.013, { rotation: [0, 0, Math.PI / 2], segments: 16, plan: false }),
    );
  }

  // Visible chrome assembly screw heads at the four upper outer corners.
  for (const sx of [x0 + t / 2, x1 - t / 2]) {
    parts.push(
      sphere('hardware', [sx, yTopBot + t / 2, z1 + 0.001], 0.0042, o),
      sphere('hardware', [sx, yTopBot + t / 2, z0 - 0.001], 0.0042, o),
    );
  }

  // Three horizontal side runner pairs + three perforated steel mesh basket drawers.
  const runnerYs = [0.2, 0.355, 0.51];
  const drawerH = 0.132;
  const runT = 0.008;
  const dx0 = x0 + t + 0.004;
  const dx1 = x1 - t - 0.004;
  const dz0Base = z0 + t + 0.004;
  const dz1Base = z1 - 0.004;
  const rimH = 0.014;
  const rimT = 0.007;
  const cornerW = 0.012;
  const meshT = 0.003;

  runnerYs.forEach((yRun, idx) => {
    // Left and right horizontal runner rails welded between front and back posts.
    parts.push(
      span('frame', [x0 + 0.002, x0 + t], [yRun - runT, yRun], [z0 + t, z1 - t], o),
      span('frame', [x1 - t, x1 - 0.002], [yRun - runT, yRun], [z0 + t, z1 - t], o),
    );

    const pull = idx === 2 ? topDrawerPull : 0;
    const dz0 = dz0Base + pull;
    const dz1 = dz1Base + pull;
    const yBot = yRun - drawerH;
    const yRim0 = yRun - rimH;

    // Folded solid-steel top rim (all 4 sides) & vertical corner edge strips of the basket drawer.
    parts.push(
      span('frame', [dx0, dx1], [yRim0, yRun], [dz1 - rimT, dz1], o),
      span('frame', [dx0, dx1], [yRim0, yRun], [dz0, dz0 + rimT], o),
      span('frame', [dx0, dx0 + rimT], [yRim0, yRun], [dz0 + rimT, dz1 - rimT], o),
      span('frame', [dx1 - rimT, dx1], [yRim0, yRun], [dz0 + rimT, dz1 - rimT], o),
      // Four crisp folded vertical corner angle posts + bottom edge lips.
      span('frame', [dx0, dx0 + cornerW], [yBot, yRim0], [dz1 - rimT, dz1], o),
      span('frame', [dx1 - cornerW, dx1], [yBot, yRim0], [dz1 - rimT, dz1], o),
      span('frame', [dx0, dx0 + cornerW], [yBot, yRim0], [dz0, dz0 + rimT], o),
      span('frame', [dx1 - cornerW, dx1], [yBot, yRim0], [dz0, dz0 + rimT], o),
      // Perforated steel mesh walls (front, back, left, right) & mesh bottom inset cleanly inside the frame lips.
      span('mesh', [dx0 + cornerW + 0.001, dx1 - cornerW - 0.001], [yBot + 0.005, yRim0 - 0.001], [dz1 - rimT + 0.002, dz1 - rimT + 0.002 + meshT], o),
      span('mesh', [dx0 + cornerW + 0.001, dx1 - cornerW - 0.001], [yBot + 0.005, yRim0 - 0.001], [dz0 + 0.002, dz0 + 0.002 + meshT], o),
      span('mesh', [dx0 + 0.002, dx0 + 0.002 + meshT], [yBot + 0.005, yRim0 - 0.001], [dz0 + rimT + 0.001, dz1 - rimT - 0.001], o),
      span('mesh', [dx1 - rimT + 0.002, dx1 - rimT + 0.002 + meshT], [yBot + 0.005, yRim0 - 0.001], [dz0 + rimT + 0.001, dz1 - rimT - 0.001], o),
      span('mesh', [dx0 + rimT + 0.001, dx1 - rimT - 0.001], [yBot + 0.001, yBot + 0.001 + meshT], [dz0 + rimT + 0.001, dz1 - rimT - 0.001], o),
    );
  });

  return parts;
}

function ikeaLennartPlan({ w, d }: Size3): PlanStroke[] {
  return [
    rectPoly(-w / 2 + 0.014, -d / 2 + 0.014, w / 2 - 0.014, d / 2 - 0.014),
    line([-w / 2, d / 2 - 0.014], [w / 2, d / 2 - 0.014]),
  ];
}

const ikeaLennart = defineItem({
  id: 'ikea-lennart-drawer-unit',
  name: 'IKEA LENNART 3-tier mesh drawer unit',
  category: 'office',
  type: 'storage',
  group: 'Office storage',
  tags: [
    'branded',
    'ikea',
    'lennart',
    'drawer unit',
    'mesh trolley',
    'rolling cart',
    '3 tier',
    'kệ ikea',
    'kệ 3 tầng',
    'kệ lưới',
    'kệ đa năng',
    'kệ mỹ phẩm',
    'kệ spa',
    'xe đẩy',
  ],
  description:
    'IKEA LENNART 3-tier rolling steel mesh drawer unit (30 × 34 × 56 cm): slim powder-coated steel tubular frame with rear swivel castors, a perforated mesh top tray, rear X-brace wire and three slide-out perforated mesh basket drawers sized for A4 papers, cosmetics, kitchen or spa supplies.',
  ...fixed(0.3, 0.34, 0.56),
  mount: 'floor',
  defaultElevation: 0,
  slots: [
    matSlot('frame', 'Steel frame & drawer rims', 'metal-white-powder'),
    matSlot('mesh', 'Perforated steel mesh', 'lennart-mesh-white'),
    matSlot('casters', 'Rear castors', 'plastic-black'),
    matSlot('hardware', 'Corner bolts', 'metal-chrome'),
  ],
  variants: [
    { id: 'white', name: 'White (103.261.78)', materials: { frame: 'metal-white-powder', mesh: 'lennart-mesh-white' } },
    { id: 'dark-grey', name: 'Dark grey (503.261.81)', materials: { frame: 'lennart-frame-grey', mesh: 'lennart-mesh-grey' } },
    { id: 'black', name: 'Matte black', materials: { frame: 'metal-black-matte', mesh: 'lennart-mesh-black' } },
  ],
  // Listed price in Vietnam on Hotelmart.vn / Bubashouse.vn (559,000 VND).
  price: {
    vnd: 559_000,
    estimate: false,
    source: 'https://hotelmart.vn/san-pham/ke-dung-do-da-nang-ikea-3-tang-co-banh-xe-chac-chan-ke-dung-my-pham-de-do-nha-bep-de-sach-ke-spa-17519',
  },
  brand: brand(
    'IKEA',
    'LENNART (103.261.78)',
    'LENNART Drawer Unit',
    'https://hotelmart.vn/san-pham/ke-dung-do-da-nang-ikea-3-tang-co-banh-xe-chac-chan-ke-dung-my-pham-de-do-nha-bep-de-sach-ke-spa-17519',
    [
      ['Size (W × D × H)', '30 × 34 × 56 cm (internal drawer depth 33 cm)'],
      ['Max load / drawer', '5 kg (fits A4 and letter-size papers)'],
      ['Material', 'Epoxy/polyester powder-coated steel frame & perforated mesh'],
      ['Mobility', '2 rear swivel castors (polyamide plastic) + 2 front floor feet'],
      ['Colours', 'White (103.261.78), Dark grey (503.261.81)'],
    ],
  ),
  build: (size) => buildIkeaLennart(size, 0),
  planDetail: ikeaLennartPlan,
  models: [
    {
      id: 'closed',
      name: 'Drawers closed',
    },
    {
      id: 'top-open',
      name: 'Top drawer pulled open',
      reach: { front: 0.19 },
      build: (size) => buildIkeaLennart(size, 0.175),
    },
  ],
});

export default definePack({
  name: 'Branded household',
  version: '1.1.0',
  author: 'Neest team',
  description:
    'Small household goods from named makers at their published sizes and in the colours they are sold in: the UFORU 16L slim rolling trash can and the IKEA LENNART 3-tier mesh drawer unit.',
  license: 'CC0 (made for Neest); brand names belong to their owners',
  patterns: [MESH_PATTERN],
  materials: [
    { id: 'pp-cream', name: 'Cream white polypropylene', category: 'solid', color: '#ebe3d1', roughness: 0.55 },
    { id: 'pp-olive', name: 'Olive green polypropylene', category: 'solid', color: '#94a067', roughness: 0.55 },
    { id: 'pp-red', name: 'Red polypropylene', category: 'solid', color: '#b8302e', roughness: 0.5 },
    { id: 'pp-brown', name: 'Brown polypropylene', category: 'solid', color: '#8a5434', roughness: 0.55 },
    { id: 'lennart-frame-grey', name: 'Dark grey powder-coated steel', category: 'metal', color: '#4d5056', roughness: 0.46, metalness: 0.25 },
    {
      id: 'lennart-mesh-white',
      name: 'White perforated steel mesh',
      category: 'metal',
      color: '#f3f3f1',
      roughness: 0.42,
      metalness: 0.25,
      opacity: 0.72,
      pattern: { id: 'lennart-perforated-mesh', scale: 0.14, contrast: 0.9 },
    },
    {
      id: 'lennart-mesh-grey',
      name: 'Dark grey perforated steel mesh',
      category: 'metal',
      color: '#52555a',
      roughness: 0.45,
      metalness: 0.3,
      opacity: 0.74,
      pattern: { id: 'lennart-perforated-mesh', scale: 0.14, contrast: 0.9 },
    },
    {
      id: 'lennart-mesh-black',
      name: 'Black perforated steel mesh',
      category: 'metal',
      color: '#2b2c30',
      roughness: 0.45,
      metalness: 0.3,
      opacity: 0.76,
      pattern: { id: 'lennart-perforated-mesh', scale: 0.14, contrast: 0.9 },
    },
  ],
  items: [uforuBin, ikeaLennart],
});
