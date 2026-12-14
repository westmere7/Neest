import { describe, expect, it } from 'vitest';
import './loader';
import { ASSET_CATALOG, ASSETS_BY_ID } from '@/data/assets/catalog';
import { describeAssetChecks, worldBounds } from '@/data/assets/assetChecks';
import { MATERIAL_CATALOG, MATERIAL_CATALOG_BY_ID } from '@/data/materials/catalog';
import { patternInfo } from '@/data/materials/patterns';
import { photoEntry } from '@/features/materials/photoTextures';
import { applyPacks, installedPacks } from './runtime';
import { definePack, span, matSlot } from './kit';
import { packVersion } from './events';
import { RETIRED_MODEL_ITEMS, assetModels, withModel } from '@/data/assets/models';
import { assetPlan } from '@/data/assets/registry';
import { createEmptyProject } from '@/domain/model/defaults';
import { repairProject } from '@/storage/migrations';

const packItems = ASSET_CATALOG.filter((a) => a.pack);

describe('content packs', () => {
  it('loads every pack in /packs without errors', () => {
    const packs = installedPacks();
    expect(packs.length).toBeGreaterThan(0);
    for (const p of packs) expect(p.errors, p.id).toEqual([]);
  });

  it('adds the Halloween pack items, materials, pattern and bitmaps under its namespace', () => {
    const halloween = installedPacks().find((p) => p.id === 'halloween');
    expect(halloween).toMatchObject({ name: 'Halloween', textures: 2, patterns: 1 });
    expect(halloween!.items).toBeGreaterThanOrEqual(10);
    const lantern = ASSETS_BY_ID['halloween:jack-o-lantern'];
    expect(lantern.pack).toMatchObject({ id: 'halloween', name: 'Halloween' });
    expect(lantern.source.name).toContain('Halloween pack');
    // Local material ids are namespaced in the item's slots.
    expect(lantern.slots.find((s) => s.id === 'skin')?.defaultMaterial).toBe('halloween:pumpkin-orange');
    expect(MATERIAL_CATALOG_BY_ID['halloween:pumpkin-orange'].texture?.patternId).toBe('halloween:pumpkin-ribs');
    expect(patternInfo('halloween:pumpkin-ribs')?.name).toBe('Pumpkin ribs');
    const stone = MATERIAL_CATALOG_BY_ID['halloween:mossy-stone'];
    expect(stone.photo?.setId).toBe('halloween:mossy-stone');
    expect(photoEntry('halloween:mossy-stone')?.maps.color).toMatch(/^data:image\/png;base64,/);
  });

  it('replaces (never duplicates) pack content when packs reload, and notifies', () => {
    const before = ASSET_CATALOG.length;
    const v = packVersion();
    const extra = definePack({
      name: 'Test',
      items: [
        {
          id: 'crate',
          name: 'Test crate',
          category: 'storage',
          type: 'storage',
          group: 'Baskets & boxes',
          tags: ['crate'],
          defaultSize: { w: 0.5, d: 0.5, h: 0.5 },
          slots: [matSlot('wood', 'Wood', 'wood-pine')],
          build: ({ w, d, h }) => [span('wood', [-w / 2, w / 2], [0, h], [-d / 2, d / 2])],
        },
        {
          id: 'broken',
          name: 'Broken item',
          category: 'decor',
          type: 'decor',
          group: 'Ornaments',
          tags: ['oops'],
          defaultSize: { w: 0.3, d: 0.3, h: 0.3 },
          slots: [matSlot('body', 'Body', 'solid-red')],
          build: () => {
            throw new Error('boom');
          },
        },
      ],
    });
    const modules = { '/packs/test-pack.pack.ts': { default: extra } };
    applyPacks(modules);
    expect(packVersion()).toBe(v + 1);
    expect(ASSET_CATALOG.filter((a) => a.pack).map((a) => a.id).sort()).toEqual(['test-pack:broken', 'test-pack:crate']);
    // A throwing build falls back to a box instead of breaking the app.
    expect(ASSETS_BY_ID['test-pack:broken'].build({ w: 1, d: 1, h: 1 })).toHaveLength(1);
    expect(MATERIAL_CATALOG.some((m) => m.id.startsWith('halloween:'))).toBe(false);
    applyPacks(modules);
    expect(ASSET_CATALOG.filter((a) => a.pack)).toHaveLength(2);
    // Restore the real packs.
    applyPacks(Object.fromEntries(Object.entries(import.meta.glob(['/packs/*.pack.ts', '!/packs/_*'], { eager: true }))));
    expect(ASSET_CATALOG.length).toBe(before);
  });
});

describe('retired items', () => {
  it('point at items that exist, and are gone themselves', () => {
    for (const [id, r] of Object.entries(RETIRED_MODEL_ITEMS)) {
      expect(ASSETS_BY_ID[id], id).toBeUndefined();
      expect(ASSETS_BY_ID[r.assetId], `${id} → ${r.assetId}`).toBeDefined();
      if (r.model) expect(assetModels(ASSETS_BY_ID[r.assetId]).map((m) => m.id), id).toContain(r.model);
    }
  });
});

describe('pack models', () => {
  it('turns the model-variants pack into models of the original items', () => {
    expect(ASSET_CATALOG.some((a) => a.id.startsWith('model-variants:'))).toBe(false);
    const bookcase = ASSETS_BY_ID.bookcase;
    expect(assetModels(bookcase).map((m) => [m.id, m.name])).toEqual([
      ['original', 'Filled'],
      ['empty', 'Empty'],
    ]);
    const size = bookcase.defaultSize;
    expect(withModel(bookcase, 'empty').build(size).some((p) => p.slot === 'books')).toBe(false);
    const sideboard = ASSETS_BY_ID.sideboard;
    const styled = withModel(sideboard, 'styled');
    const parts = styled.build(sideboard.defaultSize);
    // Props stand on the top, above the item's box, but the outline is the bare item's.
    expect(Math.max(...parts.map((p) => p.position[1]))).toBeGreaterThan(sideboard.defaultSize.h);
    expect(JSON.stringify(assetPlan(styled, sideboard.defaultSize).shapes)).toBe(JSON.stringify(assetPlan(sideboard, sideboard.defaultSize).shapes));
  });

  it('gives filled storage and vanities a Filled (default) and an Empty model', () => {
    for (const id of ['styled-storage:styled-display-cabinet', 'styled-storage:open-wardrobe-clothes', 'beauty:hollywood-vanity-set-up']) {
      const a = ASSETS_BY_ID[id];
      expect(assetModels(a).map((m) => m.id), id).toEqual(['filled', 'empty']);
      const full = withModel(a, 'filled').build(a.defaultSize).length;
      const bare = withModel(a, 'empty').build(a.defaultSize).length;
      expect(full, id).toBeGreaterThan(bare + 5);
      // Content slots only belong to the Filled model.
      expect(withModel(a, 'empty').slots.length, id).toBeLessThan(withModel(a, 'filled').slots.length);
    }
  });

  it('keeps indoor slippers fixed-size across widths and offers an open-door 3-tier shoe variant', () => {
    const cab = ASSETS_BY_ID['soft-curve-furniture:curved-shoe-towel-cubby-cabinet'];
    expect(assetModels(cab).map((m) => m.id)).toEqual(['with-towels', 'open-door', 'empty']);

    const defLook = withModel(cab, 'with-towels');
    const slippersAt = (w: number) =>
      defLook
        .build({ w, d: cab.defaultSize.d, h: cab.defaultSize.h })
        .filter((p) => p.slot === 'slippers1' || p.slot === 'slippers2');
    const sNarrow = slippersAt(0.55);
    const sDefault = slippersAt(0.8);
    const sWide = slippersAt(1.4);
    expect(sDefault.length).toBe(8);
    expect(sNarrow).toEqual(sDefault);
    expect(sWide).toEqual(sDefault);

    const openLook = withModel(cab, 'open-door');
    const openParts = openLook.build(cab.defaultSize);
    expect(openParts.some((p) => p.slot === 'shoes')).toBe(true);
    expect(openParts.some((p) => p.slot === 'soles')).toBe(true);
    expect(openParts.some((p) => p.slot === 'darkShoes')).toBe(true);
    expect(Math.max(...openParts.map((p) => worldBounds(p).max[2]))).toBeGreaterThan(cab.defaultSize.d / 2 + 0.25);
  });

  it('gives wardrobe-shelf-tower-niche a 40 cm oak tower and 35 cm side-entry pin-hook & 2-tier slipper column', () => {
    const wall = ASSETS_BY_ID['wardrobe-study:wardrobe-shelf-tower-niche'];
    expect(assetModels(wall).map((m) => m.id)).toEqual(['hanging-niche', 'side-rack-empty', 'open-niche']);

    // Check 40 cm tower (x0 + 0.4) and 35 cm right column (x1 - 0.35) in the 2D plan detail strokes.
    const size = { w: 1.92, d: 0.63, h: 2.21 };
    const strokes = wall.planDetail?.(size) ?? [];
    const verticalXs = strokes
      .filter((s): s is Extract<typeof s, { kind: 'line' }> => s.kind === 'line' && Math.abs(s.a[0] - s.b[0]) < 1e-6 && Math.abs(s.a[1] - s.b[1]) > 0.3)
      .map((s) => Number(s.a[0].toFixed(4)));
    expect(verticalXs).toContain(Number((-size.w / 2 + 0.4).toFixed(4)));
    expect(verticalXs).toContain(Number((size.w / 2 - 0.35).toFixed(4)));

    const sideLook = withModel(wall, 'hanging-niche');
    const parts = sideLook.build(size);
    expect(parts.filter((p) => p.slot === 'slippers1').length).toBe(4);
    expect(parts.filter((p) => p.slot === 'slippers2').length).toBe(4);
    expect(parts.some((p) => p.slot === 'clothes')).toBe(true);
    expect(parts.some((p) => p.slot === 'clothes2')).toBe(true);
  });

  it('adds a raised curved rim on the dining ledge of corner-portal-half-wall and supports editing the half-wall & ledge height (75 cm default)', () => {
    const portal = ASSETS_BY_ID['portal-frames:corner-portal-half-wall'];
    const size = portal.defaultSize;
    expect(portal.params?.find((p) => p.id === 'halfWall')?.default).toBe(0.75);
    const shelfMaxY = (modelId: string, params?: Record<string, number>) =>
      Math.max(
        ...withModel(portal, modelId)
          .build(size, params)
          .filter((p) => p.slot === 'shelf')
          .map((p) => worldBounds(p).max[1]),
      );
    // Default 75 cm (0.75 m) tabletop: dining ledge inside & outside rise ~9.5 cm above the 0.75 m tabletop; plain half-wall cap stays at 0.75 m.
    expect(shelfMaxY('ledge-inside')).toBeCloseTo(0.845, 3);
    expect(shelfMaxY('ledge-outside')).toBeCloseTo(0.845, 3);
    expect(shelfMaxY('half-wall')).toBeCloseTo(0.75, 3);

    // Editing halfWall to 1.0 m raises the half wall, cap, dining ledge and raised rim accordingly across all models.
    expect(shelfMaxY('ledge-inside', { halfWall: 1.0 })).toBeCloseTo(1.095, 3);
    expect(shelfMaxY('ledge-outside', { halfWall: 1.0 })).toBeCloseTo(1.095, 3);
    expect(shelfMaxY('half-wall', { halfWall: 1.0 })).toBeCloseTo(1.0, 3);
  });

  it('lets corner-portal-half-wall shrink below 2 m and resize both outer side walls freely', () => {
    const portal = ASSETS_BY_ID['portal-frames:corner-portal-half-wall'];
    expect(portal.minSize!.w).toBeLessThanOrEqual(1.5);
    expect(portal.minSize!.d).toBeLessThanOrEqual(1.5);

    const open = withModel(portal, 'open');
    const size = { w: 2.0, d: 1.9, h: 2.7 };
    const wallWidths = (legA: number, legB: number) => {
      const parts = open.build(size, { legA, legB });
      // Floor-standing vertical leg boxes (plan !== false, touching y = 0).
      const legs = parts.filter((p) => p.slot === 'frame' && p.plan !== false).map(worldBounds).filter((b) => b.min[1] < 0.01);
      // Run A leg sits at +w/2 (+1.0), Run B leg sits at +d/2 (+0.95); both runs match 10 cm internal wall thickness.
      const wallA = legs.find((b) => Math.abs(b.max[0] - size.w / 2) < 1e-4)!;
      const wallB = legs.find((b) => Math.abs(b.max[2] - size.d / 2) < 1e-4)!;
      expect(wallA.max[2] - wallA.min[2]).toBeCloseTo(0.1, 4);
      expect(wallB.max[0] - wallB.min[0]).toBeCloseTo(0.1, 4);
      return { a: wallA.max[0] - wallA.min[0], b: wallB.max[2] - wallB.min[2] };
    };

    expect(wallWidths(0.06, 0.06)).toEqual({ a: expect.closeTo(0.06, 4), b: expect.closeTo(0.06, 4) });
    // Exceeds both the former 40 % run cap (~0.65 m / ~0.61 m) and the former 0.8 m parameter ceiling.
    expect(wallWidths(1.2, 1.1)).toEqual({ a: expect.closeTo(1.2, 4), b: expect.closeTo(1.1, 4) });
  });

  it('gives modular-waterfall-cabinet-desk white drawers with 2 knobs and a width-invariant legged stool', () => {
    const desk = ASSETS_BY_ID['wardrobe-study:modular-waterfall-cabinet-desk'];
    expect(assetModels(desk).map((m) => m.id)).toEqual([
      'drawers',
      'pouf-stool',
      'oak-drawers',
      'no-stool',
      'plain',
      'slim',
    ]);
    expect(desk.slots.find((s) => s.id === 'front')?.defaultMaterial).toBe('laminate-white-matte');
    expect(desk.slots.find((s) => s.id === 'knob')?.defaultMaterial).toBe('metal-brass');

    const parts88 = desk.build({ w: 0.88, d: 0.4, h: 0.73 });
    expect(parts88.filter((p) => p.slot === 'front').length).toBe(2);
    // Each round knob builds 2 parts (stem rod + cap sphere) -> 4 knob parts for 2 drawers.
    expect(parts88.filter((p) => p.slot === 'knob').length).toBe(4);
    expect(parts88.some((p) => p.slot === 'stool')).toBe(true);

    // Stool diameter stays constant (~33.6 cm) even when scaling desk width from 0.88 m to 1.8 m.
    const stoolWidth = (w: number) => {
      const sp = desk.build({ w, d: 0.55, h: 0.75 }).find((p) => p.slot === 'stool')!;
      const b = worldBounds(sp);
      return b.max[0] - b.min[0];
    };
    expect(stoolWidth(0.88)).toBeCloseTo(stoolWidth(1.8), 4);
    expect(withModel(desk, 'no-stool').build(desk.defaultSize).some((p) => p.slot === 'stool')).toBe(false);
    expect(withModel(desk, 'plain').build(desk.defaultSize).some((p) => p.slot === 'front')).toBe(false);
  });

  it('builds balcony-window-double-curtains with sliding glass window and double curtains only (no balcony railing)', () => {
    const win = ASSETS_BY_ID['curtain-collection:balcony-window-double-curtains'];
    expect(assetModels(win).map((m) => m.id)).toEqual(['parted-open', 'closed-glass', 'sheer-drawn', 'all-drawn']);

    const defParts = win.build(win.defaultSize);
    expect(defParts.filter((p) => p.slot === 'sheer').length).toBe(2);
    expect(defParts.filter((p) => p.slot === 'blackout').length).toBe(2);
    expect(defParts.some((p) => p.slot === 'glass')).toBe(true);
    // Window frame sits flush to the back wall (-d/2 + 4 mm), with no exterior railing balusters.
    const closedParts = withModel(win, 'closed-glass').build(win.defaultSize);
    expect(defParts.length).toBe(closedParts.length);
    // Sheer-drawn merges the sheer into a single continuous wave sheet across the width.
    const sheerDrawnParts = withModel(win, 'sheer-drawn').build(win.defaultSize);
    expect(sheerDrawnParts.filter((p) => p.slot === 'sheer').length).toBe(1);
  });

  it('builds the horizontal sage watercolor hills wall painting with procedural art and 3 frame models', () => {
    const art = ASSETS_BY_ID['soft-curve-furniture:sage-watercolor-hills-painting'];
    expect(art).toBeDefined();
    expect(art.mount).toBe('wall');
    expect(art.defaultSize.w).toBeGreaterThan(art.defaultSize.h);
    expect(art.resizable).toEqual({ w: true, d: true, h: true });
    expect(MATERIAL_CATALOG_BY_ID['soft-curve-furniture:sage-hills-art']?.texture?.patternId).toBe(
      'soft-curve-furniture:sage-hills-watercolor',
    );
    expect(patternInfo('soft-curve-furniture:sage-hills-watercolor')?.colored).toBe(true);
    expect(assetModels(art).map((m) => m.id)).toEqual(['gallery-float', 'matted-frame', 'frameless-canvas']);

    const floatParts = art.build(art.defaultSize);
    expect(floatParts.some((p) => p.slot === 'frame')).toBe(true);
    expect(floatParts.some((p) => p.slot === 'art')).toBe(true);

    const mattedParts = withModel(art, 'matted-frame').build({ w: 1.8, d: 0.045, h: 0.9 });
    expect(mattedParts.filter((p) => p.slot === 'mat').length).toBeGreaterThanOrEqual(5);

    const canvasParts = withModel(art, 'frameless-canvas').build({ w: 1.5, d: 0.035, h: 0.8 });
    expect(canvasParts.some((p) => p.slot === 'frame')).toBe(false);
    expect(canvasParts.some((p) => p.slot === 'art')).toBe(true);
  });

  it('reports badly formed models and keeps the good ones', () => {
    const modules = {
      '/packs/test-models.pack.ts': {
        default: definePack({
          name: 'Test models',
          items: [
            {
              id: 'box',
              name: 'Box',
              category: 'storage',
              type: 'storage',
              group: 'Baskets & boxes',
              tags: ['box'],
              defaultSize: { w: 0.5, d: 0.5, h: 0.5 },
              slots: [matSlot('wood', 'Wood', 'wood-pine')],
              build: ({ w, d, h }) => [span('wood', [-w / 2, w / 2], [0, h], [-d / 2, d / 2])],
              models: [
                { id: 'a', name: 'A' },
                { id: 'a', name: 'Again' },
                { id: 'Bad Id', name: 'Bad' },
                { id: 'b', name: 'B' },
              ],
            },
          ],
          models: { bookcase: { original: 'Full', models: [{ id: 'bare', name: 'Bare', hide: ['books'] }] }, 'side-table': { original: '', models: [] } },
        }),
      },
    };
    try {
      applyPacks(modules);
      const p = installedPacks().find((x) => x.id === 'test-models')!;
      expect(p.errors.length).toBe(3);
      expect(assetModels(ASSETS_BY_ID['test-models:box']).map((m) => m.id)).toEqual(['a', 'b']);
      expect(assetModels(ASSETS_BY_ID.bookcase).map((m) => m.id)).toEqual(['original', 'bare']);
    } finally {
      applyPacks(Object.fromEntries(Object.entries(import.meta.glob(['/packs/*.pack.ts', '!/packs/_*'], { eager: true }))));
    }
    expect(assetModels(ASSETS_BY_ID.bookcase).map((m) => m.id)).toEqual(['original', 'empty']);
  });

  it('builds the over-washer open wood shelf in both left and right tall-bay layouts with top-load clearance and empty model', () => {
    const left = ASSETS_BY_ID['laundry-storage:over-washer-wood-shelf'];
    const right = ASSETS_BY_ID['laundry-storage:over-washer-wood-shelf-right'];
    expect(left.mount).toBe('wall');
    expect(left.defaultElevation).toBeGreaterThanOrEqual(1.42);
    expect(right.variantOf).toBe(left.id);
    expect(assetModels(left).map((m) => m.id)).toEqual(['filled', 'empty']);

    const leftParts = left.build(left.defaultSize);
    const rightParts = right.build(right.defaultSize);
    const avgX = (ps: typeof leftParts, slot: string) => {
      const hit = ps.filter((p) => p.slot === slot);
      return hit.reduce((s, p) => s + p.position[0], 0) / hit.length;
    };
    // Left item keeps basket + detergent bottle on the -x side; mirrored right item places them on +x.
    expect(avgX(leftParts, 'basket')).toBeLessThan(-0.05);
    expect(avgX(leftParts, 'bottle')).toBeLessThan(0.02);
    expect(avgX(rightParts, 'basket')).toBeGreaterThan(0.02);
    expect(avgX(rightParts, 'bottle')).toBeGreaterThan(0.1);

    const empty = withModel(left, 'empty').build(left.defaultSize);
    expect(empty.every((p) => p.slot === 'wood')).toBe(true);
    expect(empty.length).toBe(9);
  });

  it('resizes both arms of sage-shaker-kitchen:l-kitchen independently, uses 3 horizontal drawers under the hob in both options, and keeps only the 4 clean model variants on both versions', () => {
    const leftReturn = ASSETS_BY_ID['sage-shaker-kitchen:l-kitchen'];
    const rightReturn = ASSETS_BY_ID['sage-shaker-kitchen:l-kitchen-right'];
    expect(leftReturn).toBeDefined();
    expect(rightReturn).toBeDefined();
    expect(rightReturn.variantOf).toBe(leftReturn.id);
    expect(leftReturn.wallSnap).toBe(true);
    const expectedModels = ['clean', 'side-hob', 'no-uppers', 'side-hob-no-uppers'];
    expect(assetModels(leftReturn).map((m) => m.id)).toEqual(expectedModels);
    expect(assetModels(rightReturn).map((m) => m.id)).toEqual(expectedModels);

    const decorSlots = new Set(['copper', 'oak', 'ceramic', 'plant', 'kraft']);

    for (const [item, hand] of [
      [leftReturn, 'left'],
      [rightReturn, 'right'],
    ] as const) {
      const clean = withModel(item, 'clean');
      const sideHob = withModel(item, 'side-hob');
      const noUppers = withModel(item, 'no-uppers');
      const sideHobNoUppers = withModel(item, 'side-hob-no-uppers');

      const sz = item.defaultSize;
      const defClean = clean.build(sz);
      const defSideHob = sideHob.build(sz);
      const defNoUppers = noUppers.build(sz);
      const defSideHobNoUppers = sideHobNoUppers.build(sz);

      // Every model is strictly clean: no styling props (copper pot, oak boards/shelves, ceramic crock/dishes, plant, kraft bags).
      for (const ps of [defClean, defSideHob, defNoUppers, defSideHobNoUppers]) {
        expect(ps.some((p) => decorSlots.has(p.slot))).toBe(false);
        expect(ps.some((p) => p.slot === 'hob')).toBe(true);
      }

      // Upper-cabinet models include a single reachable upper cabinet row (h = 2.22 m, all upper knobs below 1.95 m, no high ceiling bridge tier), reeded glass & LED; no-uppers models omit uppers, glass & hood.
      expect(sz.h).toBe(2.22);
      expect(defClean.some((p) => p.slot === 'upper')).toBe(true);
      expect(defClean.some((p) => p.slot === 'glass' && p.shape === 'box')).toBe(true);
      expect(Math.max(...defClean.filter((p) => p.slot === 'brass').map((p) => worldBounds(p).max[1]))).toBeLessThan(1.95);
      expect(defSideHob.some((p) => p.slot === 'upper')).toBe(true);
      expect(defSideHob.some((p) => p.slot === 'glass' && p.shape === 'box')).toBe(true);
      expect(Math.max(...defSideHob.filter((p) => p.slot === 'brass').map((p) => worldBounds(p).max[1]))).toBeLessThan(1.95);
      expect(defNoUppers.some((p) => p.slot === 'upper' || p.slot === 'glass' || p.slot === 'glow')).toBe(false);
      expect(Math.max(...defNoUppers.map((p) => worldBounds(p).max[1]))).toBeLessThan(1.55);
      expect(defSideHobNoUppers.some((p) => p.slot === 'upper' || p.slot === 'glass' || p.slot === 'glow')).toBe(false);
      expect(Math.max(...defSideHobNoUppers.map((p) => worldBounds(p).max[1]))).toBeLessThan(1.55);

      // Option 1 (default main-arm hob): hob sits on the main back arm (z < -d/2 + 0.60) with 3 stacked horizontal drawer pulls directly below it.
      const mainHobBox = worldBounds(defClean.find((p) => p.slot === 'hob')!);
      expect(mainHobBox.max[2]).toBeLessThan(-sz.d / 2 + 0.6);
      const mainHobCenterX = (mainHobBox.min[0] + mainHobBox.max[0]) / 2;
      const mainDrawerPullYs = defClean
        .filter((p) => p.slot === 'pull' && Math.abs(p.position[0] - mainHobCenterX) < 0.08)
        .map((p) => Math.round(p.position[1] * 100));
      expect(new Set(mainDrawerPullYs).size).toBe(3);

      // Option 2 (side-arm hob): hob moves onto the L-return arm (z > -d/2 + 0.60, x on the return side) with 3 stacked horizontal drawer pulls below it.
      const sideHobBox = worldBounds(defSideHob.find((p) => p.slot === 'hob')!);
      expect(sideHobBox.min[2]).toBeGreaterThan(-sz.d / 2 + 0.6);
      if (hand === 'left') expect(sideHobBox.max[0]).toBeLessThan(-sz.w / 2 + 0.6);
      else expect(sideHobBox.min[0]).toBeGreaterThan(sz.w / 2 - 0.6);
      const sideHobCenterZ = (sideHobBox.min[2] + sideHobBox.max[2]) / 2;
      const sideDrawerPullYs = defSideHob
        .filter((p) => p.slot === 'pull' && Math.abs(p.position[2] - sideHobCenterZ) < 0.08)
        .map((p) => Math.round(p.position[1] * 100));
      expect(new Set(sideDrawerPullYs).size).toBe(3);

      // 2D plan strokes move the burner circles from the main arm onto the L-return arm too.
      const mainCircles = assetPlan(clean, sz).strokes.filter((s) => s.kind === 'circle' && s.r > 0.05);
      const sideCircles = assetPlan(sideHob, sz).strokes.filter((s) => s.kind === 'circle' && s.r > 0.05);
      expect(mainCircles).toHaveLength(2);
      expect(sideCircles).toHaveLength(2);
      for (const c of mainCircles) if (c.kind === 'circle') expect(c.c[1]).toBeLessThan(-sz.d / 2 + 0.6);
      for (const c of sideCircles) if (c.kind === 'circle') expect(c.c[1]).toBeGreaterThan(-sz.d / 2 + 0.6);

      // Both hob versions maintain a 20 cm margin from the hob to the outer counter edge and mount top-chamfered frosted glass splatter shields in white base shoes at BOTH open ends of the L-counter.
      for (const testSize of [sz, { w: 2.4, d: 1.2, h: 2.22 }]) {
        const checkBothEndShields = (ps: ReturnType<typeof clean.build>, planStrokes: ReturnType<typeof assetPlan>['strokes']) => {
          const shieldParts = ps.filter((p) => p.slot === 'shield');
          const shieldBounds = shieldParts.map(worldBounds);
          const tileTop = Math.max(...ps.filter((p) => p.slot === 'tile').map((p) => worldBounds(p).max[1]));
          const baseBounds = ps.filter((p) => p.slot === 'shieldBase').map(worldBounds);
          expect(shieldParts).toHaveLength(2);
          expect(baseBounds).toHaveLength(2);
          for (const sp of shieldParts) {
            expect(sp.shape).toBe('prism');
            if (sp.shape === 'prism') expect(sp.outline).toHaveLength(5);
          }
          // Both shields reach the full height of the splashback tiles / underside of the upper cabinets (~1.449 m at default).
          for (const sb of shieldBounds) {
            expect(sb.max[1]).toBeCloseTo(tileTop, 3);
          }
          // One shield sits at the open end of the return arm (+d/2), and the other at the open end of the main arm (±w/2).
          expect(shieldBounds.some((b) => testSize.d / 2 - b.max[2] < 0.02)).toBe(true);
          expect(baseBounds.some((b) => testSize.d / 2 - b.max[2] < 0.02 && b.min[1] > 0.88 && b.max[1] < 0.92)).toBe(true);
          if (hand === 'left') {
            expect(shieldBounds.some((b) => testSize.w / 2 - b.max[0] < 0.02)).toBe(true);
            expect(baseBounds.some((b) => testSize.w / 2 - b.max[0] < 0.02 && b.min[1] > 0.88 && b.max[1] < 0.92)).toBe(true);
          } else {
            expect(shieldBounds.some((b) => b.min[0] - -testSize.w / 2 < 0.02)).toBe(true);
            expect(baseBounds.some((b) => b.min[0] - -testSize.w / 2 < 0.02 && b.min[1] > 0.88 && b.max[1] < 0.92)).toBe(true);
          }
          expect(planStrokes.filter((s) => s.kind === 'line')).toHaveLength(2);
        };

        for (const m of [clean, noUppers]) {
          const ps = m.build(testSize);
          const hb = worldBounds(ps.find((p) => p.slot === 'hob')!);
          if (hand === 'left') {
            expect(testSize.w / 2 - hb.max[0]).toBeCloseTo(0.2, 4);
          } else {
            expect(hb.min[0] - -testSize.w / 2).toBeCloseTo(0.2, 4);
          }
          checkBothEndShields(ps, assetPlan(m, testSize).strokes);
        }
        for (const m of [sideHob, sideHobNoUppers]) {
          const ps = m.build(testSize);
          const hb = worldBounds(ps.find((p) => p.slot === 'hob')!);
          expect(testSize.d / 2 - hb.max[2]).toBeCloseTo(0.2, 4);
          checkBothEndShields(ps, assetPlan(m, testSize).strokes);
        }
      }
    }

    // Open interior floor space has no dining table/bar or standalone fridge.
    const clean = withModel(leftReturn, 'clean');
    const openCornerParts = clean.build(leftReturn.defaultSize).filter((p) => {
      const b = worldBounds(p);
      return b.min[0] > -leftReturn.defaultSize.w / 2 + 0.62 && b.min[2] > -leftReturn.defaultSize.d / 2 + 0.62;
    });
    expect(openCornerParts).toEqual([]);

    // Measure return-arm worktop Z span + X depth and main-arm upper cabinet X span + Z depth.
    const armMetrics = (w: number, d: number) => {
      const ps = clean.build({ w, d, h: 2.22 });
      const returnTop = ps.find(
        (p) => p.slot === 'worktop' && p.shape === 'box' && worldBounds(p).max[2] > -d / 2 + 0.65,
      )!;
      const rtb = worldBounds(returnTop);
      const uppers = ps.filter((p) => p.slot === 'upper');
      const upperXSpan =
        Math.max(...uppers.map((p) => worldBounds(p).max[0])) -
        Math.min(...uppers.map((p) => worldBounds(p).min[0]));
      const upperZDepth =
        Math.max(...uppers.map((p) => worldBounds(p).max[2])) -
        Math.min(...uppers.map((p) => worldBounds(p).min[2]));
      return {
        returnZSpan: rtb.max[2] - rtb.min[2],
        returnXDepth: rtb.max[0] - rtb.min[0],
        upperXSpan,
        upperZDepth,
        upperCount: uppers.length,
      };
    };

    // Editing Width (w: 2.1 -> 3.9) lengthens the main cooking/upper arm while keeping the return arm unchanged.
    const wShort = armMetrics(2.1, 1.75);
    const wLong = armMetrics(3.9, 1.75);
    expect(wLong.upperXSpan - wShort.upperXSpan).toBeCloseTo(1.8, 2);
    expect(wLong.upperCount).toBeGreaterThan(wShort.upperCount);
    expect(wLong.upperZDepth).toBeCloseTo(wShort.upperZDepth, 4);
    expect(wLong.returnZSpan).toBeCloseTo(wShort.returnZSpan, 4);
    expect(wLong.returnXDepth).toBeCloseTo(wShort.returnXDepth, 4);

    // Editing Depth (d: 1.35 -> 3.2) lengthens the left return arm while keeping the main upper arm unchanged.
    const dShort = armMetrics(2.85, 1.35);
    const dLong = armMetrics(2.85, 3.2);
    expect(dLong.returnZSpan - dShort.returnZSpan).toBeCloseTo(1.85, 2);
    expect(dLong.returnXDepth).toBeCloseTo(dShort.returnXDepth, 4);
    expect(dLong.upperXSpan).toBeCloseTo(dShort.upperXSpan, 4);
    expect(dLong.upperZDepth).toBeCloseTo(dShort.upperZDepth, 4);
  });

  it('builds wardrobe-study:waterfall-bar-shelf-table as a standalone curved-waterfall bar table with a 3-tier shelf hutch and styled/empty models', () => {
    const item = ASSETS_BY_ID['wardrobe-study:waterfall-bar-shelf-table'];
    expect(item).toBeDefined();
    expect(item.variantOf).toBeUndefined();
    expect(item.wallSnap).toBe(true);
    expect(assetModels(item).map((m) => m.id)).toEqual(['styled', 'white-drawers', 'white-drawers-styled', 'empty']);

    const sz = item.defaultSize;
    const styledParts = withModel(item, 'styled').build(sz);
    const drawerParts = withModel(item, 'white-drawers').build(sz);
    const drawerStyledParts = withModel(item, 'white-drawers-styled').build(sz);
    const emptyParts = withModel(item, 'empty').build(sz);

    // Empty has only the structural oak & back-panel joinery (zero decor slots).
    expect(emptyParts.every((p) => p.slot === 'oak' || p.slot === 'back')).toBe(true);

    // White-drawers adds under-table white drawer fronts and brass knobs below the 0.81 m tabletop.
    const drawerFronts = drawerParts.filter((p) => p.slot === 'front');
    expect(drawerFronts.length).toBeGreaterThanOrEqual(2);
    expect(drawerFronts.every((p) => worldBounds(p).max[1] < 0.81)).toBe(true);
    expect(drawerParts.some((p) => p.slot === 'knob')).toBe(true);
    expect(drawerStyledParts.some((p) => p.slot === 'front')).toBe(true);
    expect(drawerStyledParts.some((p) => p.slot === 'glass')).toBe(true);

    // Full-width oak slab legs touch the floor at BOTH ends: curved waterfall at +d/2 and straight square-cornered leg flush with -d/2 under the hutch.
    const floorLegs = emptyParts
      .filter((p) => p.slot === 'oak' && worldBounds(p).min[1] <= 0.005)
      .map(worldBounds);
    expect(floorLegs).toHaveLength(2);
    expect(floorLegs.some((b) => Math.abs(b.max[2] - sz.d / 2) < 0.005 && b.max[0] - b.min[0] > sz.w - 0.01)).toBe(true);
    expect(floorLegs.some((b) => Math.abs(b.min[2] - -sz.d / 2) < 0.005 && b.max[0] - b.min[0] > sz.w - 0.01)).toBe(true);
    // Only the front (+z) end uses a curved waterfall prism; the wall (-z) corner under the hutch stays square.
    const bends = emptyParts.filter((p) => p.shape === 'prism').map(worldBounds);
    expect(bends).toHaveLength(1);
    expect(bends[0].min[2]).toBeGreaterThan(0);

    // Two intermediate horizontal shelf boards between the tabletop (0.81 m) and top cap (1.75 m) create 3 compartments.
    const innerShelves = emptyParts.filter((p) => {
      const b = worldBounds(p);
      return p.slot === 'oak' && b.max[1] - b.min[1] < 0.03 && b.min[1] > 0.85 && b.max[1] < sz.h - 0.05;
    });
    expect(innerShelves).toHaveLength(2);
    const [shelf1, shelf2] = innerShelves.map(worldBounds).sort((a, b) => a.min[1] - b.min[1]);

    // Styled stocks dry-goods glass jars + grain/bean fills in the middle compartment (between shelf1 and shelf2).
    const midGlassJars = styledParts.filter((p) => {
      const b = worldBounds(p);
      return p.slot === 'glass' && b.min[1] > shelf1.max[1] && b.max[1] < shelf2.min[1];
    });
    expect(midGlassJars).toHaveLength(3);
    expect(
      styledParts.some((p) => {
        const b = worldBounds(p);
        return (p.slot === 'grain' || p.slot === 'bean') && b.min[1] > shelf1.max[1] && b.max[1] < shelf2.min[1];
      }),
    ).toBe(true);

    // Styled also includes top-bay rattan basket & tabletop centerpiece fruit.
    expect(styledParts.some((p) => p.slot === 'wicker' && worldBounds(p).min[1] > shelf2.max[1])).toBe(true);
    expect(styledParts.some((p) => p.slot === 'accent')).toBe(true);
  });

  it('gives mint-stack-tile a cool blue-undertone mint glaze and upgrades stale #d2e6c2 project copies', () => {
    const mint = MATERIAL_CATALOG_BY_ID['sage-shaker-kitchen:mint-stack-tile'];
    expect(mint).toBeDefined();
    const r = Number.parseInt(mint.color.slice(1, 3), 16);
    const g = Number.parseInt(mint.color.slice(3, 5), 16);
    const b = Number.parseInt(mint.color.slice(5, 7), 16);
    // Cool architectural mint: green is dominant and blue is substantially stronger than red (no yellowish cast).
    expect(g).toBeGreaterThan(b);
    expect(b - r).toBeGreaterThanOrEqual(24);

    const shield = MATERIAL_CATALOG_BY_ID['sage-shaker-kitchen:tempered-glass'];
    const shieldBase = MATERIAL_CATALOG_BY_ID['sage-shaker-kitchen:shield-base-white'];
    expect(shield).toBeDefined();
    expect(shield.opacity).toBeGreaterThanOrEqual(0.7);
    expect(shield.roughness).toBeGreaterThanOrEqual(0.35);
    expect(shieldBase).toBeDefined();
    expect(shieldBase.color.toLowerCase()).toBe('#f7f7f4');

    const p = createEmptyProject();
    p.materials[mint.id] = { ...mint, color: '#d2e6c2', roughness: 0.16 };
    p.materials[shield.id] = { ...shield, color: '#cfe4e2', roughness: 0.05, opacity: 0.36 };
    p.materials.mat_custom = { ...mint, id: 'mat_custom', catalogId: mint.id, color: '#a8d8cd', roughness: 0.2 };
    p.objects.obj_k1 = {
      id: 'obj_k1',
      assetId: 'sage-shaker-kitchen:l-kitchen',
      name: null,
      x: 0,
      y: 0,
      rotation: 0,
      width: 2.4,
      depth: 1.2,
      height: 2.6,
      elevation: 0,
      mirrored: false,
      locked: false,
      hidden: false,
      materials: {},
    };
    p.objects.obj_k2 = { ...p.objects.obj_k1, id: 'obj_k2', height: 2.4 };
    const repaired = repairProject(p).project;
    expect(repaired.materials[mint.id].color).toBe(mint.color);
    expect(repaired.materials[mint.id].roughness).toBe(mint.roughness);
    expect(repaired.materials[shield.id].color).toBe(shield.color);
    expect(repaired.materials[shield.id].opacity).toBe(shield.opacity);
    expect(repaired.materials[shield.id].roughness).toBe(shield.roughness);
    // User-customised colours and heights are preserved; unedited 2.6 m ceiling-tier kitchens drop to 2.22 m.
    expect(repaired.materials.mat_custom.color).toBe('#a8d8cd');
    expect(repaired.objects.obj_k1.height).toBe(2.22);
    expect(repaired.objects.obj_k2.height).toBe(2.4);
  });

  it('builds the tall vacuum niche shelf with a floorless vacuum bay and 1 upper white-basket cubby', () => {
    const shelf = ASSETS_BY_ID['laundry-storage:vacuum-niche-basket-shelf'];
    expect(shelf).toBeDefined();
    expect(shelf.slots.find((s) => s.id === 'basket')?.defaultMaterial).toBe('laundry-storage:white-basket-weave');

    const withBasket = withModel(shelf, 'with-basket');
    const empty = withModel(shelf, 'empty');
    const parts = withBasket.build(shelf.defaultSize);

    // Divider shelf sits >= 1.28 m above the floor at default height so both cordless stick vacuums (<= 1.26 m)
    // and robot vacuum stations (<= 0.43 m wide x 0.57 m tall) fit inside the open-bottom bay.
    const divider = parts[3];
    const divBounds = worldBounds(divider);
    expect(divBounds.min[1]).toBeGreaterThan(1.28);
    expect(shelf.defaultSize.w - 0.036).toBeGreaterThan(0.43);

    // No bottom floor board or front plinth obstructs the robot vacuum bay between the two side panels.
    const lowMiddleParts = parts.filter((p) => {
      const b = worldBounds(p);
      return b.min[1] < 0.5 && b.max[0] > -shelf.defaultSize.w / 2 + 0.025 && b.min[0] < shelf.defaultSize.w / 2 - 0.025;
    });
    expect(lowMiddleParts).toEqual([]);

    // Upper cubby contains 1 centred white basket in 'with-basket' and none in 'empty'.
    const basketParts = parts.filter((p) => p.slot === 'basket' || p.slot === 'trim');
    expect(basketParts.length).toBeGreaterThan(8);
    for (const bp of basketParts) {
      const b = worldBounds(bp);
      expect(b.min[1]).toBeGreaterThan(divBounds.max[1]);
      expect(b.max[1]).toBeLessThan(shelf.defaultSize.h - 0.018);
    }
    expect(empty.build(shelf.defaultSize).some((p) => p.slot === 'basket' || p.slot === 'trim')).toBe(false);

    // Resizing down to 1.36 m keeps the 32 cm upper basket cubby and leaves > 1.0 m clearance for robot docks.
    const compactParts = withBasket.build({ w: 0.45, d: 0.48, h: 1.36 });
    expect(worldBounds(compactParts[3]).min[1]).toBeGreaterThan(1.0);
  });

  it('independently resizes the left wall, right wall and top drop on arched-wall-portal without moving the opposite side', () => {
    const wall = ASSETS_BY_ID['portal-frames:arched-wall-portal'];
    expect(wall).toBeDefined();
    expect(wall.group).toBe('Portals & arches');
    expect(wall.params?.map((p) => p.id)).toEqual(['leftWall', 'rightWall', 'head', 'rL', 'rR']);

    const size = wall.defaultSize; // 3.0 x 0.12 x 2.7
    // Plan detail traces the clear opening from xl to xr across the front/back soffit edges.
    const openingSpan = (p?: Record<string, number>) => {
      const s = wall.planDetail!(size, p)[0];
      expect(s.kind).toBe('line');
      if (s.kind !== 'line') throw new Error('expected line');
      return [s.a[0], s.b[0]] as const;
    };

    const [xl0, xr0] = openingSpan();
    expect(xl0).toBeCloseTo(-1.5 + 0.22, 5);
    expect(xr0).toBeCloseTo(1.5 - 0.55, 5);

    // Widening the left wall past 30 % (to 1.4 m) moves xl right while keeping xr untouched.
    const [xlWideL, xrWideL] = openingSpan({ leftWall: 1.4 });
    expect(xlWideL).toBeCloseTo(-1.5 + 1.4, 5);
    expect(xrWideL).toBeCloseTo(xr0, 5);

    // Widening the right wall past 30 % (to 1.6 m) moves xr left while keeping xl untouched.
    const [xlWideR, xrWideR] = openingSpan({ rightWall: 1.6 });
    expect(xlWideR).toBeCloseTo(xl0, 5);
    expect(xrWideR).toBeCloseTo(1.5 - 1.6, 5);

    // Pushing both side walls to 4.0 m still preserves >= 0.28 m clear opening width.
    const [xlMax, xrMax] = openingSpan({ leftWall: 4.0, rightWall: 4.0 });
    expect(xrMax - xlMax).toBeCloseTo(0.28, 5);

    // Lowering the top wall drop (e.g. head = 1.4 m) pulls the arch crown down well below the 0.85 m default cap.
    const lowTopParts = wall.build(size, { head: 1.4, rL: 0, rR: 0 });
    const coreLeg = lowTopParts.find((p) => p.shape === 'box' && p.slot === 'frame' && Math.abs(p.position[2]) < 1e-4)!;
    expect(worldBounds(coreLeg).max[1]).toBeCloseTo(2.7 - 1.4, 5);

    // Flush and plain-flush models rebuild cleanly with edited side walls and top drop.
    for (const modelId of ['stepped', 'flush', 'plain-flush', 'sidelight']) {
      const m = withModel(wall, modelId);
      const built = m.build({ w: 1.6, d: 0.12, h: 2.5 }, { leftWall: 0.35, rightWall: 0.45, head: 0.7 });
      expect(built.length).toBeGreaterThan(0);
    }
  });

  it('builds sage-study:drawer-unit-desk with a 6-drawer unit on the right and two tubular legs on the left', () => {
    const desk = ASSETS_BY_ID['sage-study:drawer-unit-desk'];
    expect(desk).toBeDefined();
    const sz = desk.defaultSize;
    const parts = desk.build(sz);

    // All drawer pulls sit on the right half (+x); none on the left half (-x).
    const drawerPulls = parts.filter((p) => p.slot === 'pull' && p.shape === 'box');
    expect(drawerPulls).toHaveLength(6);
    for (const pull of drawerPulls) {
      expect(worldBounds(pull).min[0]).toBeGreaterThan(0);
    }

    // Left half (-x) has two cylindrical legs reaching down to the levelling feet at y = 0.
    const leftLegShafts = parts.filter(
      (p) => p.slot === 'body' && p.shape === 'cylinder' && p.position[0] < 0 && p.height > 0.5,
    );
    const leftFeet = parts.filter((p) => p.slot === 'pull' && p.shape === 'cylinder' && p.position[0] < 0);
    expect(leftLegShafts).toHaveLength(2);
    expect(leftFeet).toHaveLength(2);
    for (const foot of leftFeet) {
      expect(worldBounds(foot).min[1]).toBeCloseTo(0, 4);
    }
  });

  it('builds kitchen-counters:run-240-sink-hob in sage & cream shaker style with splashback tiles, upper cabinets, end splatter shields and an optional single-fridge surround', () => {
    const run = ASSETS_BY_ID['kitchen-counters:run-240-sink-hob'];
    expect(run).toBeDefined();
    expect(run.defaultSize).toEqual({ w: 2.8, d: 0.6, h: 2.22 });
    expect(run.slots.map((s) => [s.id, s.defaultMaterial])).toEqual([
      ['front', 'sage-shaker-kitchen:sage-lacquer'],
      ['upper', 'sage-shaker-kitchen:cream-lacquer'],
      ['worktop', 'sage-shaker-kitchen:terrazzo-white'],
      ['tile', 'sage-shaker-kitchen:mint-stack-tile'],
    ]);
    expect(assetModels(run).map((m) => m.id)).toEqual(['clean', 'fridge-surround', 'no-uppers']);

    const clean = withModel(run, 'clean');
    const parts = clean.build(run.defaultSize);
    expect(parts.some((p) => p.slot === 'tile')).toBe(true);
    expect(parts.some((p) => p.slot === 'upper')).toBe(true);
    expect(parts.some((p) => p.slot === 'glass')).toBe(true);

    const shields = parts.filter((p) => p.slot === 'shield');
    const shieldBases = parts.filter((p) => p.slot === 'shieldBase');
    expect(shields).toHaveLength(2);
    expect(shieldBases).toHaveLength(2);
    for (const s of shields) {
      expect(s.shape).toBe('prism');
      if (s.shape === 'prism') expect(s.outline).toHaveLength(5);
      expect(worldBounds(s).max[1]).toBeCloseTo(1.449, 3);
    }

    const noUppers = withModel(run, 'no-uppers').build(run.defaultSize);
    expect(noUppers.some((p) => p.slot === 'upper')).toBe(false);
    expect(noUppers.filter((p) => p.slot === 'shield')).toHaveLength(2);

    // Single-fridge surround model exposes fridgeWidth & fridgeHeight with 3D handles and keeps fridge niche width constant when resizing w.
    const fridgeModel = withModel(run, 'fridge-surround');
    expect(fridgeModel.params?.map((p) => p.id)).toEqual([
      'worktopHeight',
      'upperDrop',
      'endPier',
      'fridgeWidth',
      'fridgeHeight',
    ]);
    const measureFridgeAndCounter = (w: number, params?: Record<string, number>) => {
      const ps = fridgeModel.build({ w, d: 0.6, h: 2.22 }, params);
      const worktopBounds = ps.filter((p) => p.slot === 'worktop').map(worldBounds);
      const xRun0 = Math.min(...worktopBounds.map((b) => b.min[0]));
      const xRun1 = Math.max(...worktopBounds.map((b) => b.max[0]));
      const outerGable = ps
        .filter((p) => p.slot === 'upper')
        .map(worldBounds)
        .find((b) => b.min[1] < 0.01 && b.max[1] > 2.2)!;
      const bridgeCarcass = ps
        .filter((p) => p.slot === 'upper')
        .map(worldBounds)
        .find((b) => b.min[0] > outerGable.max[0] - 0.002 && b.max[0] < xRun0 + 0.002 && b.max[2] > 0.2)!;
      return {
        nicheWidth: xRun0 - outerGable.max[0],
        nicheHeight: bridgeCarcass.min[1],
        counterWidth: xRun1 - xRun0,
      };
    };

    const m28 = measureFridgeAndCounter(2.8);
    const m36 = measureFridgeAndCounter(3.6);
    expect(m28.nicheWidth).toBeCloseTo(0.64, 4);
    expect(m28.nicheHeight).toBeCloseTo(1.78, 4);
    // Stretching the kitchen width from 2.8 m to 3.6 m keeps the fridge niche width at 0.64 m and adds all 0.8 m to the inner counter.
    expect(m36.nicheWidth).toBeCloseTo(0.64, 4);
    expect(m36.counterWidth - m28.counterWidth).toBeCloseTo(0.8, 4);

    // Editing fridgeWidth and fridgeHeight resizes the fridge niche independently.
    const mCustomFridge = measureFridgeAndCounter(2.8, { fridgeWidth: 0.78, fridgeHeight: 1.86 });
    expect(mCustomFridge.nicheWidth).toBeCloseTo(0.78, 4);
    expect(mCustomFridge.nicheHeight).toBeCloseTo(1.86, 4);

    // Shape-editor handle at the fridge/counter boundary displays Counter length instead of Fridge niche width.
    const fridgeWidthParam = fridgeModel.params?.find((p) => p.id === 'fridgeWidth');
    const h28 = fridgeWidthParam?.handle?.({ w: 2.8, d: 0.6, h: 2.22 }, { fridgeWidth: 0.68 });
    expect(h28?.label).toBe('Counter length');
    expect(h28?.value).toBeCloseTo(2.8 - 0.024 - 0.68, 4);

    // At 1.8 m minimum counter length, the prep bay is >= 0.62 m (fits a 60 cm dishwasher/washer) and the hob sits close to the wall.
    const minParts = clean.build({ w: 1.8, d: 0.6, h: 2.22 });
    const hobGlass = minParts.find((p) => p.slot === 'hob')!;
    expect(worldBounds(hobGlass).max[0]).toBeCloseTo(0.9 - 0.06, 3);
    const underSinkCarcass = minParts
      .filter((p) => p.slot === 'front')
      .map(worldBounds)
      .find((b) => b.min[1] > 0.05 && b.max[1] < 0.72)!;
    const prepBayWidth = underSinkCarcass.min[0] - (-0.9 + 0.035);
    const sinkBayWidth = underSinkCarcass.max[0] - underSinkCarcass.min[0];
    expect(prepBayWidth).toBeGreaterThanOrEqual(0.62);
    expect(sinkBayWidth).toBeGreaterThanOrEqual(0.62);
  });

  it('builds compact-living:swivel-tv-stand as a white rolling TV cart with light oak shelf and 55-inch Netflix TV', () => {
    const stand = ASSETS_BY_ID['compact-living:swivel-tv-stand'];
    expect(stand).toBeDefined();
    expect(stand.defaultSize).toEqual({ w: 1.22, d: 0.5, h: 1.48 });
    expect(stand.slots.map((s) => [s.id, s.defaultMaterial])).toEqual([
      ['stand', 'metal-white-powder'],
      ['shelf', 'wood-oak-light'],
      ['tv', 'branded-tvs:tv-black'],
      ['screen', 'branded-tvs:screen-netflix-mat'],
    ]);
    expect(patternInfo('branded-tvs:screen-netflix')?.colored).toBe(true);

    const withTv = withModel(stand, 'with-tv').build(stand.defaultSize);
    expect(withTv.some((p) => p.slot === 'screen')).toBe(true);
    expect(withTv.some((p) => p.slot === 'shelf' && p.shape === 'prism')).toBe(true);
    expect(withTv.filter((p) => p.slot === 'wheel')).toHaveLength(8);

    const standOnly = withModel(stand, 'stand-only').build(stand.defaultSize);
    expect(standOnly.some((p) => p.slot === 'tv' || p.slot === 'screen')).toBe(false);
    expect(standOnly.filter((p) => p.slot === 'wheel')).toHaveLength(8);
  });

  it('builds wardrobe-study:l-corner-wardrobe-shelf-tower with open-corner LED shelf niche, 3-drawer tower and shape-editor params', () => {
    const w = ASSETS_BY_ID['wardrobe-study:l-corner-wardrobe-shelf-tower'];
    expect(w).toBeDefined();
    expect(w.defaultSize).toEqual({ w: 2.1, d: 1.65, h: 2.4 });
    expect(w.slots.map((s) => [s.id, s.defaultMaterial])).toEqual([
      ['oak', 'laminate-oak'],
      ['white', 'wardrobe-study:shaker-cream'],
      ['metal', 'metal-brass'],
      ['light', 'wardrobe-study:led-warm-strip'],
    ]);
    expect(w.params?.map((p) => p.id)).toEqual([
      'towerWidth',
      'backLeftBayWidth',
      'carcassDepth',
      'topBoxHeight',
      'bottomDrawerHeight',
      'drawerUnitHeight',
    ]);
    expect(assetModels(w).map((m) => m.id)).toEqual([
      'styled',
      'empty',
      'cream-shaker-styled',
      'cream-shaker-empty',
    ]);

    const styled = withModel(w, 'styled').build(w.defaultSize);
    expect(styled.filter((p) => p.slot === 'light')).toHaveLength(3);
    expect(styled.some((p) => p.slot === 'ceramic')).toBe(true);
    expect(styled.some((p) => p.slot === 'linen')).toBe(true);
    expect(styled.some((p) => p.slot === 'bottle')).toBe(true);

    const empty = withModel(w, 'empty').build(w.defaultSize);
    expect(empty.some((p) => p.slot === 'ceramic' || p.slot === 'linen' || p.slot === 'bottle')).toBe(false);

    const creamShaker = withModel(w, 'cream-shaker-empty').build(w.defaultSize);
    expect(creamShaker.length).toBeGreaterThan(empty.length);
  });

  it('builds soft-curve-furniture:l-shaped-bead-table with 4 turned bead legs, under-top drawers, 50 cm minimum width and independent L-arm dimensions', () => {
    const t = ASSETS_BY_ID['soft-curve-furniture:l-shaped-bead-table'];
    expect(t).toBeDefined();
    expect(t.minSize).toEqual({ w: 0.5, d: 0.5, h: 0.7 });
    expect(t.params?.map((p) => [p.id, p.min, p.default])).toEqual([
      ['mainArmDepth', 0.5, 0.6],
      ['returnArmWidth', 0.5, 0.6],
    ]);
    expect(assetModels(t).map((m) => m.id)).toEqual(['both-drawers', 'main-drawers', 'no-drawers']);

    const defaultParts = t.build(t.defaultSize);
    // 4 turned bead legs (lathe parts in 'base' slot) and 3 drawer knobs (2 on main arm + 1 on return arm).
    expect(defaultParts.filter((p) => p.slot === 'base' && p.shape === 'lathe')).toHaveLength(4);
    expect(defaultParts.filter((p) => p.slot === 'knob')).toHaveLength(3);

    // Editing mainArmDepth and returnArmWidth independently down to 50 cm (0.5 m).
    const p50Main = t.build(t.defaultSize, { mainArmDepth: 0.5, returnArmWidth: 0.75 });
    const mainDrawerKnobZ = Math.max(...p50Main.filter((p) => p.slot === 'knob' && p.position[2] < 0).map((p) => p.position[2]));
    const retDrawerKnobX = Math.max(...p50Main.filter((p) => p.slot === 'knob' && p.position[2] > 0).map((p) => p.position[0]));
    expect(mainDrawerKnobZ).toBeCloseTo(-t.defaultSize.d / 2 + 0.5 - 0.012, 3);
    expect(retDrawerKnobX).toBeCloseTo(-t.defaultSize.w / 2 + 0.75 - 0.012, 3);
  });

  it('builds soft-curve-furniture:l-shaped-wall-dining-ledge with white wall brackets, independent L-arm lengths & widths, and rim/no-rim variants', () => {
    const ledge = ASSETS_BY_ID['soft-curve-furniture:l-shaped-wall-dining-ledge'];
    expect(ledge).toBeDefined();
    expect(ledge.defaultSize).toEqual({ w: 1.5, d: 1.35, h: 0.75 });
    expect(ledge.slots.map((s) => [s.id, s.defaultMaterial])).toEqual([
      ['top', 'wood-oak-light'],
      ['bracket', 'metal-white-powder'],
    ]);
    expect(ledge.params?.map((p) => p.id)).toEqual([
      'backArmInset',
      'sideArmInset',
      'backArmDepth',
      'sideArmWidth',
      'backEndRadius',
      'innerRadius',
      'sideFrontRadius',
      'sideOuterRadius',
    ]);
    expect(assetModels(ledge).map((m) => m.id)).toEqual(['with-rim', 'no-rim', 'full-rim']);

    const withRim = withModel(ledge, 'with-rim').build(ledge.defaultSize);
    const noRim = withModel(ledge, 'no-rim').build(ledge.defaultSize);
    const fullRim = withModel(ledge, 'full-rim').build(ledge.defaultSize);
    expect(Math.max(...withRim.map((p) => worldBounds(p).max[1]))).toBeCloseTo(0.845, 3);
    expect(Math.max(...noRim.map((p) => worldBounds(p).max[1]))).toBeCloseTo(0.75, 3);
    expect(Math.max(...fullRim.map((p) => worldBounds(p).max[1]))).toBeCloseTo(0.845, 3);
    expect(noRim.some((p) => p.slot === 'bracket')).toBe(true);

    // 3D shape-editor handles at the tips of both L arms report their lengths (Back arm length, Side arm length).
    const backLenHandle = ledge.params?.find((p) => p.id === 'backArmInset')?.handle?.(ledge.defaultSize, { backArmInset: 0.25 });
    const sideLenHandle = ledge.params?.find((p) => p.id === 'sideArmInset')?.handle?.(ledge.defaultSize, { sideArmInset: 0.2 });
    expect(backLenHandle?.label).toBe('Back arm length');
    expect(backLenHandle?.value).toBeCloseTo(1.25, 4);
    expect(sideLenHandle?.label).toBe('Side arm length');
    expect(sideLenHandle?.value).toBeCloseTo(1.15, 4);
  });

  it('builds portal-frames:half-wall-pier at 10 cm internal-wall thickness with no overhead soffit and an oak cap stopping at the vertical pier', () => {
    const pier = ASSETS_BY_ID['portal-frames:half-wall-pier'];
    expect(pier).toBeDefined();
    expect(pier.defaultSize).toEqual({ w: 1.3, d: 0.1, h: 2.7 });
    expect(pier.params?.map((p) => p.id)).toEqual(['pierWidth', 'halfWall', 'halfWallExtend', 'cove']);
    expect(assetModels(pier).map((m) => m.id)).toEqual(['half-wall', 'ledge', 'ledge-flat', 'ledge-back']);

    const defaultParts = pier.build(pier.defaultSize);
    const shelfBounds = worldBounds(defaultParts.find((p) => p.slot === 'shelf')!);
    // Default pierWidth = 0.3 -> xPier0 = 1.3 / 2 - 0.3 = 0.35; oak cap stops right at xPier0 without penetrating into the vertical pier [0.35, 0.65].
    expect(shelfBounds.max[0]).toBeCloseTo(0.35, 4);
    expect(shelfBounds.max[1]).toBeCloseTo(0.75, 4);
    // No overhead soffit across the half-wall side (only the vertical pier [0.35, 0.65] reaches above y = 0.75).
    const highParts = defaultParts.map(worldBounds).filter((b) => b.max[1] > 1.0);
    expect(highParts.every((b) => b.min[0] >= 0.35 - 1e-4)).toBe(true);

    // Editing pierWidth, halfWall and halfWallExtend updates the pier and half wall independently (both extending outward and shrinking inward).
    const editedPartsList = pier.build(pier.defaultSize, { pierWidth: 0.4, halfWall: 0.9, halfWallExtend: 0.35 });
    const editedShelf = worldBounds(editedPartsList.find((p) => p.slot === 'shelf')!);
    expect(editedShelf.min[0]).toBeCloseTo(-1.3 / 2 - 0.35, 4);
    expect(editedShelf.max[0]).toBeCloseTo(1.3 / 2 - 0.4, 4);
    expect(editedShelf.max[1]).toBeCloseTo(0.9, 4);

    // Even on a narrow 0.5 m placement, both pierWidth and halfWallExtend can stretch far outward in Edit shape.
    const narrowStretched = pier.build({ w: 0.5, d: 0.1, h: 2.7 }, { pierWidth: 0.55, halfWallExtend: 0.6, cove: false });
    const upperBounds = worldBounds(narrowStretched[0]);
    const lowerShelfBounds = worldBounds(narrowStretched.find((p) => p.slot === 'shelf')!);
    expect(upperBounds.max[0] - upperBounds.min[0]).toBeCloseTo(0.55, 4);
    expect(lowerShelfBounds.min[0]).toBeCloseTo(0.25 - 1.1, 4);
  });

  it('builds bathroom-collection:floating-undermount-vanity-mirror with open under-clearance, 1 drawer, undermount basin, and round LED mirror', () => {
    const v = ASSETS_BY_ID['bathroom-collection:floating-undermount-vanity-mirror'];
    expect(v).toBeDefined();
    expect(v.defaultSize).toEqual({ w: 0.85, d: 0.5, h: 1.95 });
    expect(v.params?.map((p) => p.id)).toEqual(['counterHeight', 'cabinetHeight', 'mirrorSize']);
    expect(assetModels(v).map((m) => m.id)).toEqual(['styled', 'bare']);

    const styled = withModel(v, 'styled').build(v.defaultSize);
    // Open under-clearance ("gầm thoáng"): lowest cabinet part sits above y = 0.50 m.
    const minY = Math.min(...styled.map((p) => worldBounds(p).min[1]));
    expect(minY).toBeGreaterThan(0.5);
    expect(styled.some((p) => p.slot === 'top')).toBe(true);
    expect(styled.some((p) => p.slot === 'mirror')).toBe(true);
    expect(styled.some((p) => p.slot === 'decor')).toBe(true);

    const bare = withModel(v, 'bare').build(v.defaultSize);
    expect(bare.some((p) => p.slot === 'decor')).toBe(false);
  });

  it('builds bathroom-collection:floor-tile-zone and bathroom-collection:l-water-curb as standalone bathroom items with independent shape controls', () => {
    const zone = ASSETS_BY_ID['bathroom-collection:floor-tile-zone'];
    expect(zone).toBeDefined();
    expect(zone.category).toBe('bathroom');
    expect(zone.params?.map((p) => p.id)).toEqual([
      'zoneWidth',
      'zoneDepth',
      'backLeftRadius',
      'backRightRadius',
      'frontRightRadius',
      'frontLeftRadius',
    ]);
    const zoneParts = zone.build(zone.defaultSize, {
      zoneWidth: 1.4,
      zoneDepth: 1.6,
      backLeftRadius: 0,
      backRightRadius: 0.12,
      frontRightRadius: 0.25,
      frontLeftRadius: 0.18,
    });
    expect(zoneParts).toHaveLength(1);
    const zb = worldBounds(zoneParts[0]);
    expect(zb.max[0] - zb.min[0]).toBeCloseTo(1.4, 3);
    expect(zb.max[2] - zb.min[2]).toBeCloseTo(1.6, 3);

    const curb = ASSETS_BY_ID['bathroom-collection:l-water-curb'];
    expect(curb).toBeDefined();
    expect(curb.category).toBe('bathroom');
    expect(curb.params?.map((p) => p.id)).toEqual([
      'frontArmLength',
      'sideArmLength',
      'curbWidth',
      'cornerRadius',
    ]);
    // Both arms have min = 0 so setting either arm to 0 produces a straight water curb along the other axis.
    expect(curb.params?.find((p) => p.id === 'frontArmLength')?.min).toBe(0);
    expect(curb.params?.find((p) => p.id === 'sideArmLength')?.min).toBe(0);

    const straightZ = curb.build(curb.defaultSize, { frontArmLength: 0, sideArmLength: 1.2, curbWidth: 0.05 });
    const szBounds = worldBounds(straightZ[0]);
    expect(szBounds.max[0] - szBounds.min[0]).toBeCloseTo(0.05, 3);
    expect(szBounds.max[2] - szBounds.min[2]).toBeCloseTo(1.2, 3);

    const straightX = curb.build(curb.defaultSize, { frontArmLength: 1.0, sideArmLength: 0, curbWidth: 0.05 });
    const sxBounds = worldBounds(straightX[0]);
    expect(sxBounds.max[0] - sxBounds.min[0]).toBeCloseTo(1.0, 3);
    expect(sxBounds.max[2] - sxBounds.min[2]).toBeCloseTo(0.05, 3);

    const wcScreen = ASSETS_BY_ID['bathroom-collection:reeded-glass-wc-partition'];
    expect(wcScreen).toBeDefined();
    expect(wcScreen.category).toBe('bathroom');
    expect(wcScreen.params?.map((p) => p.id)).toEqual([
      'screenWidth',
      'screenHeight',
      'outerTopRadius',
      'wallTopRadius',
    ]);
    const screenParts = wcScreen.build(wcScreen.defaultSize, {
      screenWidth: 0.7,
      screenHeight: 2.05,
      outerTopRadius: 0.18,
      wallTopRadius: 0.01,
    });
    const screenXs = screenParts.flatMap((p) => [worldBounds(p).min[0], worldBounds(p).max[0]]);
    const screenYs = screenParts.flatMap((p) => [worldBounds(p).min[1], worldBounds(p).max[1]]);
    expect(Math.max(...screenXs) - Math.min(...screenXs)).toBeCloseTo(0.7, 3);
    expect(Math.max(...screenYs)).toBeCloseTo(2.05, 3);
  });

  it('builds portal-frames:rounded-glass-window with white & wood frame variants, open curtains model, independent width & height, and 4 corner radii that morph into oval and circular windows', () => {
    const win = ASSETS_BY_ID['portal-frames:rounded-glass-window'];
    expect(win).toBeDefined();
    expect(win.slots.map((s) => [s.id, s.defaultMaterial])).toEqual([
      ['frame', 'wood-walnut'],
      ['glass', 'glass-clear'],
      ['wall', 'plaster-white'],
    ]);
    expect(win.variants?.map((v) => v.id)).toContain('satin-white');
    expect(win.variants?.map((v) => v.id)).toContain('light-oak');
    expect(assetModels(win).map((m) => m.id)).toEqual(['clean', 'with-curtains', 'cross-mullions', 'vertical-mullion']);
    const withCurtains = withModel(win, 'with-curtains').build(win.defaultSize);
    expect(withCurtains.some((p) => p.slot === 'curtain')).toBe(true);
    expect(win.params?.map((p) => p.id)).toEqual([
      'windowWidth',
      'windowHeight',
      'frameWidth',
      'topLeftRadius',
      'topRightRadius',
      'bottomRightRadius',
      'bottomLeftRadius',
    ]);

    // Oval window (width 1.4 m x height 0.8 m with all 4 corner radii set to 0.9 m).
    const ovalParts = win.build(win.defaultSize, {
      windowWidth: 1.4,
      windowHeight: 0.8,
      topLeftRadius: 0.9,
      topRightRadius: 0.9,
      bottomRightRadius: 0.9,
      bottomLeftRadius: 0.9,
    });
    const xs = ovalParts.flatMap((p) => [worldBounds(p).min[0], worldBounds(p).max[0]]);
    const ys = ovalParts.flatMap((p) => [worldBounds(p).min[1], worldBounds(p).max[1]]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(1.4, 3);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(0.8, 3);

    // Circular window (width 0.9 m x height 0.9 m with all 4 corner radii set to 0.5 m).
    const circleParts = win.build(win.defaultSize, {
      windowWidth: 0.9,
      windowHeight: 0.9,
      topLeftRadius: 0.5,
      topRightRadius: 0.5,
      bottomRightRadius: 0.5,
      bottomLeftRadius: 0.5,
    });
    const cxs = circleParts.flatMap((p) => [worldBounds(p).min[0], worldBounds(p).max[0]]);
    const cys = circleParts.flatMap((p) => [worldBounds(p).min[1], worldBounds(p).max[1]]);
    expect(Math.max(...cxs) - Math.min(...cxs)).toBeCloseTo(0.9, 3);
    expect(Math.max(...cys) - Math.min(...cys)).toBeCloseTo(0.9, 3);
  });

  it('builds arch-shoe-cabinet:arch-groove-shoe-cabinet with 3 black/white/mint hanging outfits and open rounded-corner right coat niche', () => {
    const cab = ASSETS_BY_ID['arch-shoe-cabinet:arch-groove-shoe-cabinet'];
    expect(cab).toBeDefined();
    expect(assetModels(cab).map((m) => m.id)).toEqual(['standard', 'right-coat-niche', 'right-open-coat-niche', 'right-coat-niche-empty']);
    const sz = { w: 1.3, d: 0.38, h: 2.4 };
    const coatModel = withModel(cab, 'right-coat-niche');
    const openCoatModel = withModel(cab, 'right-open-coat-niche');
    const emptyCoatModel = withModel(cab, 'right-coat-niche-empty');
    const coatParts = coatModel.build(sz);
    const openCoatParts = openCoatModel.build(sz);
    const emptyCoatParts = emptyCoatModel.build(sz);

    // Three distinct black/white/mint outfits on hangers in right-coat-niche, omitted when empty.
    expect(coatParts.some((p) => p.slot === 'clothesBlack')).toBe(true);
    expect(coatParts.some((p) => p.slot === 'clothesWhite')).toBe(true);
    expect(coatParts.some((p) => p.slot === 'clothesMint')).toBe(true);
    expect(coatParts.filter((p) => p.shape === 'torus')).toHaveLength(3);

    // Open bench variant: lowered chair-height bench (~0.45 m with cushion), separate stretching seatPad,
    // wooden mushroom hooks, curved oak side screen, and hanging hat/coat/umbrella.
    expect(openCoatParts.some((p) => p.slot === 'seatPad')).toBe(true);
    expect(openCoatParts.some((p) => p.slot === 'clothesBlack')).toBe(true);
    expect(openCoatParts.some((p) => p.slot === 'clothesWhite')).toBe(true);
    expect(openCoatParts.some((p) => p.slot === 'clothesMint')).toBe(true);
    const padBounds = openCoatParts.filter((p) => p.slot === 'seatPad').map(worldBounds);
    const padTop = Math.max(...padBounds.map((b) => b.max[1]));
    const padWDefault = Math.max(...padBounds.map((b) => b.max[0])) - Math.min(...padBounds.map((b) => b.min[0]));
    expect(padTop).toBeCloseTo(0.45, 2);

    // Stretching the bench bay width stretches the separate cushion proportionally.
    const wideOpenParts = openCoatModel.build({ w: 1.6, d: 0.38, h: 2.4 }, { coatBayWidth: 0.78 });
    const widePadBounds = wideOpenParts.filter((p) => p.slot === 'seatPad').map(worldBounds);
    const padWWide = Math.max(...widePadBounds.map((b) => b.max[0])) - Math.min(...widePadBounds.map((b) => b.min[0]));
    expect(padWWide - padWDefault).toBeGreaterThan(0.38);

    // Wooden mushroom hooks (wood spheres in the coat niche) & curved wooden side screen on outer +x face.
    expect(openCoatParts.filter((p) => p.slot === 'wood' && p.shape === 'sphere').length).toBeGreaterThanOrEqual(5);
    const curvedSideScreens = openCoatParts.filter((p) => {
      const b = worldBounds(p);
      return p.slot === 'wood' && p.shape === 'prism' && b.min[0] > sz.w / 2 - 0.025 && b.max[1] - b.min[1] > 1.0;
    });
    expect(curvedSideScreens).toHaveLength(1);

    for (const parts of [coatParts, openCoatParts]) {
      // Two LED strips (left middle oak niche + right tall coat niche).
      expect(parts.filter((p) => p.slot === 'light')).toHaveLength(2);
      // Shoes sit in both the left and right bottom shoe bays.
      const shoeSoles = parts.filter((p) => p.slot === 'knob' && worldBounds(p).max[1] < 0.05);
      expect(shoeSoles.some((p) => worldBounds(p).min[0] < 0)).toBe(true);
      expect(shoeSoles.some((p) => worldBounds(p).max[0] > 0.3)).toBe(true);
    }
    expect(emptyCoatParts.some((p) => p.slot === 'clothesBlack' || p.slot === 'clothesWhite' || p.slot === 'clothesMint')).toBe(false);

    // Open rounded-corner variant has no tall closed outer-right side wall across the middle of the coat niche.
    const tallRightWalls = openCoatParts.filter((p) => {
      const b = worldBounds(p);
      return p.slot === 'body' && b.min[0] > sz.w / 2 - 0.03 && b.min[1] < 1.1 && b.max[1] > 1.7;
    });
    expect(tallRightWalls).toHaveLength(0);
  });

  it('builds workspace:desktop-screen-arm with articulated gas-spring arm, glowing display and with-webcam / no-webcam models', () => {
    const mon = ASSETS_BY_ID['workspace:desktop-screen-arm'];
    expect(mon).toBeDefined();
    expect(mon.category).toBe('office');
    expect(mon.type).toBe('electronics');
    expect(mon.group).toBe('Computers');
    expect(mon.defaultElevation).toBe(0.75);
    expect(assetModels(mon).map((m) => m.id)).toEqual(['with-webcam', 'no-webcam']);

    const withCam = withModel(mon, 'with-webcam').build(mon.defaultSize);
    const noCam = withModel(mon, 'no-webcam').build(mon.defaultSize);
    expect(withCam.length).toBeGreaterThan(noCam.length);
    expect(withCam.some((p) => p.slot === 'arm')).toBe(true);
    expect(withCam.some((p) => p.slot === 'screen')).toBe(true);
    // Clamp base rests on the desk (y = 0) while the monitor floats clearly above the desk surface.
    const armBottom = Math.min(...withCam.filter((p) => p.slot === 'arm').map((p) => worldBounds(p).min[1]));
    const screenBottom = Math.min(...withCam.filter((p) => p.slot === 'screen').map((p) => worldBounds(p).min[1]));
    expect(armBottom).toBeLessThan(0.01);
    expect(screenBottom).toBeGreaterThan(0.14);
  });

  it('builds l-desks:soft-curve-avocado-l-desk-left with 2 left legs + 5 white legs total, open right underside, and a single 40 cm left drawer that stays 40 cm when desk length changes', () => {
    const desk = ASSETS_BY_ID['l-desks:soft-curve-avocado-l-desk-left'];
    expect(desk).toBeDefined();
    expect(desk.slots.find((s) => s.id === 'legs')?.defaultMaterial).toBe('paint-warm-white');
    expect(desk.params?.map((p) => p.id)).toEqual(['mainLength', 'returnLength', 'mainDepth', 'returnWidth', 'drawerWidth']);

    const checkDesk = (parts: ReturnType<typeof desk.build>) => {
      // 5 floor-standing square white legs (2 aligned on left end, 1 back-left corner, 2 on right end).
      const legFeet = parts.filter((p) => p.slot === 'legs' && worldBounds(p).min[1] <= 0.001);
      expect(legFeet).toHaveLength(5);
      expect(legFeet.every((p) => p.shape === 'box')).toBe(true);
      // Only 1 under-desk drawer on the left return wing, exact 40 cm wide along Z, anchored flush beside the left-end square legs.
      const bodyParts = parts.filter((p) => p.slot === 'body');
      expect(bodyParts.length).toBeGreaterThan(0);
      expect(bodyParts.every((p) => worldBounds(p).max[0] < 0)).toBe(true);
      const drawerBottom = bodyParts.find((p) => p.shape === 'box' && worldBounds(p).max[1] - worldBounds(p).min[1] < 0.02)!;
      const b = worldBounds(drawerBottom);
      expect(b.max[2] - b.min[2]).toBeCloseTo(0.4, 3);
      // Drawer's front-most (+Z) edge stays within ~4 mm of the inner face of the two front-left square legs.
      const frontLeftLegMinZ = Math.max(...legFeet.map((p) => worldBounds(p).min[2]));
      expect(frontLeftLegMinZ - b.max[2]).toBeCloseTo(0.004, 3);
    };

    checkDesk(desk.build(desk.defaultSize));
    checkDesk(desk.build({ w: 1.6, d: 1.25, h: 0.75 }));
    checkDesk(desk.build(desk.defaultSize, { mainLength: 2.6, returnLength: 2.1 }));
    checkDesk(desk.build(desk.defaultSize, { mainLength: 1.4, returnLength: 1.25 }));
  });

  it('builds curved-builtins:arched-window-seat-left-shelf with rounded top corners, left outward-facing arched LED shelves, lower cabinets and 2 throw pillows', () => {
    const nook = ASSETS_BY_ID['curved-builtins:arched-window-seat-left-shelf'];
    expect(nook).toBeDefined();
    expect(nook.category).toBe('living');
    expect(nook.type).toBe('structure');
    expect(nook.group).toBe('Built-ins');
    expect(nook.params?.map((p) => p.id)).toEqual(['shelfWidth', 'seatHeight', 'soffitHeight', 'cornerRadius', 'drawers']);
    expect(assetModels(nook).map((m) => m.id)).toEqual(['styled', 'shade-only', 'clean']);

    const styledParts = nook.build(nook.defaultSize);
    const shadeOnlyParts = withModel(nook, 'shade-only').build(nook.defaultSize);
    const cleanParts = withModel(nook, 'clean').build(nook.defaultSize);

    // Exactly 2 angled throw pillows on the bench in every model (rotated fabric boxes above the seat cushion).
    const countPillows = (ps: typeof styledParts) =>
      ps.filter((p) => p.slot === 'fabric' && p.shape === 'box' && p.rotation && Math.abs(p.rotation[0]) > 0.1).length;
    expect(countPillows(styledParts)).toBe(2);
    expect(countPillows(shadeOnlyParts)).toBe(2);
    expect(countPillows(cleanParts)).toBe(2);

    // Left arched LED shelf niche sits entirely on the left side (x < 0) and opens toward +z.
    const glowParts = styledParts.filter((p) => p.slot === 'glow');
    expect(glowParts.length).toBeGreaterThanOrEqual(3);
    expect(glowParts.every((p) => worldBounds(p).max[0] < 0)).toBe(true);

    // Default 3 lower cabinet drawers under the bench (each split into 3 routed front pieces), configurable 2..4.
    const countDrawerPieces = (ps: typeof styledParts) =>
      ps.filter((p) => p.slot === 'cabinet' && p.shape === 'box' && p.bevel === 0.002).length;
    expect(countDrawerPieces(cleanParts)).toBe(3 * 3);
    expect(countDrawerPieces(withModel(nook, 'clean').build(nook.defaultSize, { drawers: 4 }))).toBe(4 * 3);
    expect(countDrawerPieces(withModel(nook, 'clean').build(nook.defaultSize, { drawers: 2 }))).toBe(2 * 3);

    // Styled model adds Roman shade + shelf ceramics; shade-only adds shade only; clean has neither.
    expect(styledParts.length).toBeGreaterThan(shadeOnlyParts.length);
    expect(shadeOnlyParts.length).toBeGreaterThan(cleanParts.length);
  });

  it('builds structures:window-seat-curtain-bookcases with independent window and left/right shelf widths, right-shelf-only variants, shelf decor, brass sconces and always-on sheer curtain', () => {
    const unit = ASSETS_BY_ID['structures:window-seat-curtain-bookcases'];
    expect(unit).toBeDefined();
    expect(unit.category).toBe('bedroom');
    expect(unit.type).toBe('structure');
    expect(unit.group).toBe('Built-ins');
    expect(assetModels(unit).map((m) => m.id)).toEqual(['styled', 'empty-shelves', 'right-shelf-only', 'right-shelf-empty']);
    expect(withModel(unit, 'styled').params?.map((p) => p.id)).toEqual([
      'drawers',
      'windowWidth',
      'leftShelfWidth',
      'rightShelfWidth',
      'seatHeight',
      'topCabinetHeight',
    ]);
    expect(withModel(unit, 'right-shelf-only').params?.map((p) => p.id)).toEqual([
      'drawers',
      'windowWidth',
      'rightShelfWidth',
      'seatHeight',
      'topCabinetHeight',
    ]);

    const styledParts = unit.build(unit.defaultSize);
    const emptyParts = withModel(unit, 'empty-shelves').build(unit.defaultSize);
    const rightOnly = withModel(unit, 'right-shelf-only');
    const rightOnlyParts = rightOnly.build(unit.defaultSize);
    const rightEmptyParts = withModel(unit, 'right-shelf-empty').build(unit.defaultSize);
    // Styled models include shelf decor while every model always keeps the full-height pleated sheer curtain prism.
    expect(styledParts.length).toBeGreaterThan(emptyParts.length);
    expect(rightOnlyParts.length).toBeGreaterThan(rightEmptyParts.length);
    const curtainPrism = (ps: typeof styledParts) => ps.find((p) => p.slot === 'fabric' && p.shape === 'prism');
    expect(curtainPrism(styledParts)).toBeDefined();
    expect(curtainPrism(emptyParts)).toBeDefined();
    expect(curtainPrism(rightOnlyParts)).toBeDefined();
    expect(curtainPrism(rightEmptyParts)).toBeDefined();

    // Right-shelf-only has LED shelf strips ONLY on the right side (x > 0), none on the left.
    const rightOnlyShelfLeds = rightOnlyParts.filter((p) => p.slot === 'glow' && p.shape === 'box');
    expect(rightOnlyShelfLeds.length).toBeGreaterThanOrEqual(3);
    expect(rightOnlyShelfLeds.every((p) => worldBounds(p).min[0] > 0)).toBe(true);

    // Independent editing of leftShelfWidth, windowWidth, and rightShelfWidth updates total width and each bay independently.
    const wideLeft = unit.build(unit.defaultSize, { leftShelfWidth: 1.0, windowWidth: 1.8, rightShelfWidth: 0.45 });
    const allBounds = wideLeft.map(worldBounds);
    const minX = Math.min(...allBounds.map((b) => b.min[0]));
    const maxX = Math.max(...allBounds.map((b) => b.max[0]));
    expect(maxX - minX).toBeCloseTo(1.0 + 1.8 + 0.45, 2);
    // Curtain still spans the exact 1.8 m window bay, shifted right because left shelf (1.0 m) is wider than right shelf (0.45 m).
    const curtBox = worldBounds(curtainPrism(wideLeft)!);
    expect(curtBox.max[0] - curtBox.min[0]).toBeCloseTo(1.8 - 0.044, 2);
    expect((curtBox.min[0] + curtBox.max[0]) / 2).toBeCloseTo((1.0 - 0.45) / 2, 2);

    // Independent editing on right-shelf-only updates windowWidth and rightShelfWidth independently.
    const customRight = rightOnly.build(unit.defaultSize, { windowWidth: 2.0, rightShelfWidth: 0.8 });
    const rb = customRight.map(worldBounds);
    expect(Math.max(...rb.map((b) => b.max[0])) - Math.min(...rb.map((b) => b.min[0]))).toBeCloseTo(0.04 + 2.0 + 0.8, 2);
  });

  it('builds shelving:tall-oak-decor-shelf-tower with lower greige cupboard, 4 oak tiers, warm LED, basket, books and cascading trailing plant', () => {
    const tower = ASSETS_BY_ID['shelving:tall-oak-decor-shelf-tower'];
    expect(tower).toBeDefined();
    expect(tower.category).toBe('living');
    expect(tower.type).toBe('storage');
    expect(tower.group).toBe('Bookcases & shelves');
    expect(tower.params?.map((p) => p.id)).toEqual(['cupboardHeight', 'shelves']);
    expect(assetModels(tower).map((m) => m.id)).toEqual(['styled', 'empty']);

    const styled = tower.build(tower.defaultSize);
    const empty = withModel(tower, 'empty').build(tower.defaultSize);
    expect(styled.length).toBeGreaterThan(empty.length);
    // Styled model has cascading foliage spanning from the top bay down below mid-height.
    const leaves = styled.filter((p) => p.slot === 'foliage');
    expect(leaves.length).toBeGreaterThan(25);
    expect(Math.max(...leaves.map((p) => worldBounds(p).max[1]))).toBeGreaterThan(2.0);
    expect(Math.min(...leaves.map((p) => worldBounds(p).min[1]))).toBeLessThan(1.3);
    // Empty model hides foliage while keeping warm LED lighting and lower door.
    expect(empty.some((p) => p.slot === 'foliage')).toBe(false);
    expect(empty.filter((p) => p.slot === 'glow')).toHaveLength(2);
  });

  it('builds sofas:one-arm-open-end-sofa with single left/right arm, extended open end, low feet, camel-terracotta default with 2 white pillows and reversed white-sofa variant', () => {
    const sofa = ASSETS_BY_ID['sofas:one-arm-open-end-sofa'];
    expect(sofa).toBeDefined();
    expect(sofa.category).toBe('living');
    expect(sofa.type).toBe('seating');
    expect(sofa.group).toBe('Sofas & loveseats');
    expect(sofa.slots.find((s) => s.id === 'upholstery')?.defaultMaterial).toBe('suede-camel');
    expect(sofa.slots.find((s) => s.id === 'pillows')?.defaultMaterial).toBe('fabric-white-cotton');
    expect(sofa.variants?.some((v) => v.id === 'white-terracotta')).toBe(true);
    expect(assetModels(sofa).map((m) => m.id)).toEqual(['arm-left', 'arm-right', 'both-arms', 'arm-left-no-pillows']);

    const leftParts = sofa.build(sofa.defaultSize);
    const rightParts = withModel(sofa, 'arm-right').build(sofa.defaultSize);
    const bothParts = withModel(sofa, 'both-arms').build(sofa.defaultSize);
    const bareParts = withModel(sofa, 'arm-left-no-pillows').build(sofa.defaultSize);

    // Paired karate-chopped white + green throw pillows placed in both left (x < 0) and right (x > 0) corners (2 sculpted parts per pillow).
    expect(sofa.slots.find((s) => s.id === 'pillowsGreen')?.defaultMaterial).toBe('fabric-velvet-sage');
    const leftWhite = leftParts.filter((p) => p.slot === 'pillows');
    const leftGreen = leftParts.filter((p) => p.slot === 'pillowsGreen');
    expect(leftWhite).toHaveLength(4);
    expect(leftGreen).toHaveLength(4);
    expect(leftWhite.some((p) => p.position[0] < 0)).toBe(true);
    expect(leftWhite.some((p) => p.position[0] > 0)).toBe(true);
    expect(leftGreen.some((p) => p.position[0] < 0)).toBe(true);
    expect(leftGreen.some((p) => p.position[0] > 0)).toBe(true);
    expect(rightParts.filter((p) => p.slot === 'pillows')).toHaveLength(4);
    expect(rightParts.filter((p) => p.slot === 'pillowsGreen')).toHaveLength(4);
    expect(bareParts.some((p) => p.slot === 'pillows' || p.slot === 'pillowsGreen')).toBe(false);
    // Both-arms variant has symmetric left & right armrests + 4 corner pillows.
    const bothArms = bothParts.filter((p) => p.slot === 'upholstery' && worldBounds(p).max[1] > 0.5 && worldBounds(p).max[1] < 0.7 && worldBounds(p).max[2] > 0.45);
    expect(bothArms).toHaveLength(2);
    expect(bothParts.filter((p) => p.slot === 'pillows')).toHaveLength(4);
    expect(bothParts.filter((p) => p.slot === 'pillowsGreen')).toHaveLength(4);
    // Backrest extends all the way to the open end (+w/2 on arm-left) by default.
    const backMaxX = Math.max(...leftParts.filter((p) => p.slot === 'upholstery' && worldBounds(p).max[1] > 0.7).map((p) => worldBounds(p).max[0]));
    expect(backMaxX).toBeCloseTo(sofa.defaultSize.w / 2, 2);
  });

  it('adds glass luxury bag showcase models on the L-return wing of wardrobes-fullheight:l-corner-wardrobe-full-height', () => {
    const corner = ASSETS_BY_ID['wardrobes-fullheight:l-corner-wardrobe-full-height'];
    expect(corner).toBeDefined();
    expect(assetModels(corner).map((m) => m.id)).toEqual(['standard', 'glass-bag-return', 'glass-bag-return-empty']);

    const closedParts = corner.build(corner.defaultSize);
    const bagShowcase = withModel(corner, 'glass-bag-return');
    const bagParts = bagShowcase.build(corner.defaultSize);
    const emptyParts = withModel(corner, 'glass-bag-return-empty').build(corner.defaultSize);

    // Clear transparent glass doors & warm LED shelf lighting on the L-return (x < 0), plus closed lower cupboard doors below.
    const glassParts = bagParts.filter((p) => p.slot === 'glass');
    expect(glassParts.length).toBeGreaterThanOrEqual(1);
    expect(glassParts.every((p) => worldBounds(p).max[0] < 0)).toBe(true);
    expect(bagParts.some((p) => p.slot === 'glow')).toBe(true);
    expect(bagParts.some((p) => p.slot === 'bagDark')).toBe(true);
    expect(bagParts.some((p) => p.slot === 'bagTan')).toBe(true);
    expect(bagParts.some((p) => p.slot === 'bagHardware')).toBe(true);
    // Lower closed doors on the L-return sit below the glass showcase.
    const returnClosedDoors = bagParts.filter((p) => p.slot === 'doors' && worldBounds(p).max[0] < 0);
    expect(returnClosedDoors.length).toBeGreaterThanOrEqual(1);
    expect(returnClosedDoors.every((p) => worldBounds(p).max[1] < 0.85)).toBe(true);
    // Closed standard model has no glass/bags; empty glass showcase has glass/LED without bags.
    expect(closedParts.some((p) => p.slot === 'glass')).toBe(false);
    expect(emptyParts.some((p) => p.slot === 'glass')).toBe(true);
    expect(emptyParts.some((p) => p.slot === 'bagDark')).toBe(false);
  });

  it('builds soft-curve-furniture:waterfall-desk-tv-console with continuous S-curve waterfall, fluted drawers, minimalist middle wood legs and independent desk/TV lengths', () => {
    const unit = ASSETS_BY_ID['soft-curve-furniture:waterfall-desk-tv-console'];
    expect(unit).toBeDefined();
    expect(unit.category).toBe('bedroom');
    expect(unit.type).toBe('surfaces');
    expect(unit.group).toBe('Desks');
    expect(unit.params?.map((p) => p.id)).toEqual(['deskLength', 'tvLength', 'tvHeight']);
    expect(assetModels(unit).map((m) => m.id)).toEqual(['sculpted-left-leg', 'minimal-wood-legs']);

    const defParts = unit.build(unit.defaultSize);
    const woodLegsParts = withModel(unit, 'minimal-wood-legs').build(unit.defaultSize);
    // Middle minimalist wood legs stand on floor (y = 0) right under the step-down junction.
    const midWoodLegs = defParts.filter((p) => p.slot === 'wood' && p.shape === 'cylinder' && worldBounds(p).min[1] <= 0.001);
    expect(midWoodLegs).toHaveLength(2);
    expect(woodLegsParts.filter((p) => p.slot === 'wood' && p.shape === 'cylinder' && worldBounds(p).min[1] <= 0.001)).toHaveLength(4);

    // Independent editing of deskLength and tvLength updates total width cleanly (desk + TV).
    const custom = unit.build(unit.defaultSize, { deskLength: 1.8, tvLength: 1.2 });
    const bounds = custom.map(worldBounds);
    expect(Math.max(...bounds.map((b) => b.max[0])) - Math.min(...bounds.map((b) => b.min[0]))).toBeCloseTo(3.0, 2);
  });

  it('builds beauty:marble-oval-vanity-set with oval marble top, stepped side chest, round LED mirror, blush petal chair and 4 models', () => {
    const vanity = ASSETS_BY_ID['beauty:marble-oval-vanity-set'];
    expect(vanity).toBeDefined();
    expect(vanity.category).toBe('bedroom');
    expect(vanity.type).toBe('surfaces');
    expect(vanity.group).toBe('Vanity & dressing tables');
    expect(vanity.params?.map((p) => p.id)).toEqual(['cabinetWidth', 'tableHeight']);
    expect(assetModels(vanity).map((m) => m.id)).toEqual(['side-left', 'side-right', 'side-left-clean', 'no-chair']);

    const leftParts = withModel(vanity, 'side-left').build(vanity.defaultSize);
    expect(leftParts.some((p) => p.slot === 'marble' && p.shape === 'prism')).toBe(true);
    expect(leftParts.some((p) => p.slot === 'light' && p.shape === 'torus')).toBe(true);
    expect(leftParts.some((p) => p.slot === 'chair')).toBe(true);
    expect(leftParts.some((p) => p.slot === 'props')).toBe(true);

    // Side-right mirrors the side chest across X; clean omits props; no-chair omits chair.
    const rightParts = withModel(vanity, 'side-right').build(vanity.defaultSize);
    const leftChest = leftParts.find((p) => p.slot === 'body' && p.shape === 'box' && p.plan !== false)!;
    const rightChest = rightParts.find((p) => p.slot === 'body' && p.shape === 'box' && p.plan !== false)!;
    expect(leftChest.position[0]).toBeLessThan(0);
    expect(rightChest.position[0]).toBeCloseTo(-leftChest.position[0], 3);

    const cleanParts = withModel(vanity, 'side-left-clean').build(vanity.defaultSize);
    expect(cleanParts.some((p) => p.slot === 'props')).toBe(false);
    expect(cleanParts.some((p) => p.slot === 'chair')).toBe(true);

    const noChairParts = withModel(vanity, 'no-chair').build(vanity.defaultSize);
    expect(noChairParts.some((p) => p.slot === 'chair')).toBe(false);
    expect(noChairParts.some((p) => p.slot === 'marble')).toBe(true);
  });

  it('builds soft-curve-furniture:earth-tone-geometric-painting with procedural earth-tone art and 3 frame models', () => {
    const art = ASSETS_BY_ID['soft-curve-furniture:earth-tone-geometric-painting'];
    expect(art).toBeDefined();
    expect(art.category).toBe('decor');
    expect(art.type).toBe('decor');
    expect(art.group).toBe('Abstract paintings');
    expect(art.mount).toBe('wall');
    expect(assetModels(art).map((m) => m.id)).toEqual(['matted-frame', 'gallery-float', 'frameless-canvas']);
    const matted = art.build(art.defaultSize);
    expect(matted.some((p) => p.slot === 'frame')).toBe(true);
    expect(matted.some((p) => p.slot === 'mat')).toBe(true);
    expect(matted.some((p) => p.slot === 'art')).toBe(true);
    const frameless = withModel(art, 'frameless-canvas').build(art.defaultSize);
    expect(frameless.some((p) => p.slot === 'frame')).toBe(false);
    expect(frameless.some((p) => p.slot === 'art')).toBe(true);
  });

  it('builds soft-curve-furniture:pill-floating-tv-console with recessed pill sage body, two woven-rattan drawers, black knobs and styled/clean models', () => {
    const tv = ASSETS_BY_ID['soft-curve-furniture:pill-floating-tv-console'];
    expect(tv).toBeDefined();
    expect(tv.category).toBe('living');
    expect(tv.type).toBe('storage');
    expect(tv.group).toBe('Media units');
    expect(tv.mount).toBe('wall');
    expect(tv.params?.map((p) => p.id)).toEqual(['rimThick']);
    expect(assetModels(tv).map((m) => m.id)).toEqual(['styled', 'clean']);

    const styled = withModel(tv, 'styled').build(tv.defaultSize);
    expect(styled.filter((p) => p.slot === 'cane' && p.shape === 'prism')).toHaveLength(2);
    expect(styled.some((p) => p.slot === 'vase' && p.shape === 'lathe')).toBe(true);
    expect(styled.some((p) => p.slot === 'foliage')).toBe(true);
    expect(styled.some((p) => p.slot === 'print')).toBe(true);

    const clean = withModel(tv, 'clean').build(tv.defaultSize);
    expect(clean.filter((p) => p.slot === 'cane' && p.shape === 'prism')).toHaveLength(2);
    expect(clean.some((p) => p.slot === 'vase')).toBe(false);
    expect(clean.some((p) => p.slot === 'foliage')).toBe(false);
  });

  it('builds soft-curve-furniture:sliding-pegboard-led-mirror with LED mirror, walnut pegboard, shelves and styled/clean models', () => {
    const mirror = ASSETS_BY_ID['soft-curve-furniture:sliding-pegboard-led-mirror'];
    expect(mirror).toBeDefined();
    expect(mirror.category).toBe('bedroom');
    expect(mirror.type).toBe('decor');
    expect(mirror.group).toBe('Mirrors');
    expect(mirror.mount).toBe('wall');
    expect(mirror.light).toBeDefined();
    expect(assetModels(mirror).map((m) => m.id)).toEqual(['open-right', 'open-left', 'open-clean']);

    const openRight = withModel(mirror, 'open-right').build(mirror.defaultSize);
    expect(openRight.some((p) => p.slot === 'light')).toBe(true);
    expect(openRight.some((p) => p.slot === 'pegboard')).toBe(true);
    expect(openRight.some((p) => p.slot === 'cream')).toBe(true);
    expect(openRight.some((p) => p.slot === 'plant')).toBe(true);

    const openLeft = withModel(mirror, 'open-left').build(mirror.defaultSize);
    const pegR = openRight.find((p) => p.slot === 'pegboard')!;
    const pegL = openLeft.find((p) => p.slot === 'pegboard')!;
    expect(pegR.position[0]).toBeGreaterThan(0);
    expect(pegL.position[0]).toBeCloseTo(-pegR.position[0], 3);

    const clean = withModel(mirror, 'open-clean').build(mirror.defaultSize);
    expect(clean.some((p) => p.slot === 'cream')).toBe(false);
    expect(clean.some((p) => p.slot === 'light')).toBe(true);
  });

  it('gives structures:storage-window-seat a left-two-drawers model with 2 left drawers and a flat wood right panel', () => {
    const seat = ASSETS_BY_ID['structures:storage-window-seat'];
    expect(seat).toBeDefined();
    expect(assetModels(seat).map((m) => m.id)).toEqual(['full-drawers', 'left-two-drawers']);

    const wide = { w: 2.0, d: 0.55, h: 0.88 };
    const full = withModel(seat, 'full-drawers').build(wide);
    const leftTwo = withModel(seat, 'left-two-drawers').build(wide);
    // barPull emits 3 parts per drawer handle (2 standoffs + 1 bar): 4 drawers = 12 parts, 2 left drawers = 6 parts.
    expect(full.filter((p) => p.slot === 'pulls')).toHaveLength(12);
    const leftTwoPulls = leftTwo.filter((p) => p.slot === 'pulls');
    expect(leftTwoPulls).toHaveLength(6);
    // Both drawer pulls sit strictly on the left half (x < 0), while the right half is a flat wood panel with no pulls.
    expect(leftTwoPulls.every((p) => worldBounds(p).max[0] < 0)).toBe(true);
  });

  it('builds soft-curve-furniture:tennis-pegboard-wall at 50x100 cm with Blade V9 racket, navy backpack + mint-jade bottle, 3 tennis balls basket and green cap', () => {
    const peg = ASSETS_BY_ID['soft-curve-furniture:tennis-pegboard-wall'];
    expect(peg).toBeDefined();
    expect(peg.defaultSize.w).toBeCloseTo(0.5, 3);
    expect(peg.defaultSize.h).toBeCloseTo(1.0, 3);
    expect(peg.mount).toBe('wall');
    expect(assetModels(peg).map((m) => m.id)).toEqual(['full-gear', 'entryway-essentials', 'empty-board']);

    const full = withModel(peg, 'full-gear').build(peg.defaultSize);
    expect(full.some((p) => p.slot === 'racket')).toBe(true);
    expect(full.some((p) => p.slot === 'strings')).toBe(true);
    expect(full.some((p) => p.slot === 'bag')).toBe(true);
    expect(full.some((p) => p.slot === 'cap')).toBe(true);
    // Mint-jade slot shared by both racket overgrip and water bottle (4+ parts).
    expect(full.filter((p) => p.slot === 'jade').length).toBeGreaterThanOrEqual(4);
    // 3 tennis balls in the basket + yellow ball pouch + mini ball charm.
    expect(full.filter((p) => p.slot === 'ball').length).toBeGreaterThanOrEqual(4);

    const entry = withModel(peg, 'entryway-essentials').build(peg.defaultSize);
    expect(entry.some((p) => p.slot === 'racket')).toBe(false);
    expect(entry.some((p) => p.slot === 'cap')).toBe(true);
    expect(entry.some((p) => p.slot === 'lanyard')).toBe(true);
    expect(entry.some((p) => p.slot === 'badge')).toBe(true);
    expect(entry.some((p) => p.slot === 'brass')).toBe(true);
    expect(entry.some((p) => p.slot === 'steel')).toBe(true);
    expect(entry.some((p) => p.slot === 'tote')).toBe(true);

    const empty = withModel(peg, 'empty-board').build(peg.defaultSize);
    expect(empty.some((p) => p.slot === 'racket')).toBe(false);
    expect(empty.some((p) => p.slot === 'board')).toBe(true);
  });

  it('builds soft-curve-furniture:two-tier-dumbbell-rack with 6 hex dumbbells (3 top + 3 bottom) and alternate models', () => {
    const rack = ASSETS_BY_ID['soft-curve-furniture:two-tier-dumbbell-rack'];
    expect(rack).toBeDefined();
    expect(rack.category).toBe('hobbies');
    expect(rack.type).toBe('activities');
    expect(rack.group).toBe('Fitness');
    expect(assetModels(rack).map((m) => m.id)).toEqual(['full-six', 'bottom-single', 'empty-rack']);

    const full = withModel(rack, 'full-six').build(rack.defaultSize);
    // 6 handles total (3 top tier + 3 bottom tier, all oriented along Z).
    expect(full.filter((p) => p.slot === 'handle')).toHaveLength(6);
    // 4 rubber feet + 12 hex dumbbell heads = 16 rubber parts.
    expect(full.filter((p) => p.slot === 'rubber')).toHaveLength(16);

    const single = withModel(rack, 'bottom-single').build(rack.defaultSize);
    expect(single.filter((p) => p.slot === 'handle')).toHaveLength(4);

    const empty = withModel(rack, 'empty-rack').build(rack.defaultSize);
    expect(empty.filter((p) => p.slot === 'handle')).toHaveLength(0);
    expect(empty.filter((p) => p.slot === 'rubber')).toHaveLength(4);
  });

  it('adds a no-mirror model to shelving:a-frame-rack-mirror and clears the top shelf of studio-living:black-wire-kitchen-rack', () => {
    const aFrame = ASSETS_BY_ID['shelving:a-frame-rack-mirror'];
    expect(assetModels(aFrame).map((m) => m.id)).toEqual(['mirror-right', 'mirror-left', 'mirror-right-no-boxes', 'no-mirror']);
    const noMirror = withModel(aFrame, 'no-mirror').build(aFrame.defaultSize);
    expect(noMirror.some((p) => p.slot === 'mirror')).toBe(false);
    expect(noMirror.some((p) => p.slot === 'boxes')).toBe(true);

    const wireRack = ASSETS_BY_ID['studio-living:black-wire-kitchen-rack'];
    expect(assetModels(wireRack).map((m) => m.id)).toEqual(['kitchen-baskets', 'empty-rack', 'milwaukee-workshop']);
    const parts = wireRack.build(wireRack.defaultSize);
    // Top wire tier sits near the top of the rack with no bowls, colander or jars standing above it.
    const topTierY = wireRack.defaultSize.h - 0.032;
    const aboveTop = parts.filter((p) => p.slot !== 'wire' && worldBounds(p).min[1] >= topTierY - 0.01);
    expect(aboveTop).toHaveLength(0);

    // Empty wire rack model contains only wire frame parts.
    const emptyRack = withModel(wireRack, 'empty-rack').build(wireRack.defaultSize);
    expect(emptyRack.every((p) => p.slot === 'wire')).toBe(true);

    // Milwaukee workshop model: white boxes on tier 1, red toolbox on tier 2, drills on tier 3, top tier clear.
    const workshop = withModel(wireRack, 'milwaukee-workshop').build(wireRack.defaultSize);
    expect(workshop.some((p) => p.slot === 'boxLid')).toBe(true);
    expect(workshop.some((p) => p.slot === 'toolRed')).toBe(true);
    expect(workshop.some((p) => p.slot === 'toolGrey')).toBe(true);
    expect(workshop.some((p) => p.slot === 'cooker')).toBe(false);
    expect(workshop.some((p) => p.slot === 'jars')).toBe(false);
    const toolboxMinY = Math.min(...workshop.filter((p) => p.slot === 'toolSteel').map((p) => worldBounds(p).min[1]));
    const drillsMinY = Math.min(...workshop.filter((p) => p.slot === 'toolGrey').map((p) => worldBounds(p).min[1]));
    expect(toolboxMinY).toBeGreaterThan(0.45);
    expect(toolboxMinY).toBeLessThan(0.65);
    expect(drillsMinY).toBeGreaterThan(0.85);
    expect(drillsMinY).toBeLessThan(1.2);
    expect(workshop.filter((p) => p.slot !== 'wire' && worldBounds(p).min[1] >= topTierY - 0.01)).toHaveLength(0);
  });

  it('builds soft-curve-furniture:power-tool-kit-box with red/black modular case, cordless drill & rotary hammer', () => {
    const kit = ASSETS_BY_ID['soft-curve-furniture:power-tool-kit-box'];
    expect(kit).toBeDefined();
    expect(kit.category).toBe('hobbies');
    expect(kit.type).toBe('activities');
    expect(kit.group).toBe('Creative');
    expect(assetModels(kit).map((m) => m.id)).toEqual(['with-tools', 'box-only']);

    const full = withModel(kit, 'with-tools').build(kit.defaultSize);
    expect(full.some((p) => p.slot === 'red')).toBe(true);
    expect(full.some((p) => p.slot === 'grey')).toBe(true);
    expect(full.some((p) => p.slot === 'metal')).toBe(true);
    const boxOnly = withModel(kit, 'box-only').build(kit.defaultSize);
    expect(boxOnly.some((p) => p.slot === 'grey')).toBe(false);
    expect(full.length).toBeGreaterThan(boxOnly.length + 15);
  });

  it('builds coastal-wave-impasto-painting in both portrait and landscape variants with procedural impasto art', () => {
    const portrait = ASSETS_BY_ID['soft-curve-furniture:coastal-wave-impasto-painting-portrait'];
    const landscape = ASSETS_BY_ID['soft-curve-furniture:coastal-wave-impasto-painting-landscape'];
    expect(portrait).toBeDefined();
    expect(landscape).toBeDefined();
    expect(portrait.defaultSize.h).toBeGreaterThan(portrait.defaultSize.w);
    expect(landscape.defaultSize.w).toBeGreaterThan(landscape.defaultSize.h);
    expect(landscape.variantOf).toBe('soft-curve-furniture:coastal-wave-impasto-painting-portrait');
    expect(portrait.group).toBe(landscape.group);
    expect(assetModels(portrait).map((m) => m.id)).toEqual(['gallery-float', 'matted-frame', 'frameless-canvas']);
    expect(assetModels(landscape).map((m) => m.id)).toEqual(['gallery-float', 'matted-frame', 'frameless-canvas']);
    expect(portrait.build(portrait.defaultSize).some((p) => p.slot === 'art')).toBe(true);
    expect(landscape.build(landscape.defaultSize).some((p) => p.slot === 'art')).toBe(true);
  });
});

describeAssetChecks(packItems);
// Built-in items that packs gave models: every model keeps the item's outline and size.
describe('built-in items with pack models', () => {
  describeAssetChecks(ASSET_CATALOG.filter((a) => !a.pack && assetModels(a).length));
});
