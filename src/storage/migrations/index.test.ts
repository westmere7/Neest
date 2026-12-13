import { describe, expect, it } from 'vitest';
import { createEmptyProject } from '@/domain/model/defaults';
import { migrateProject } from './index';

describe('migrateProject', () => {
  it('sanitizes out-of-range material texture/photo numbers saved by older packs instead of rejecting the project', () => {
    const project = createEmptyProject({ name: 'Test' });
    const raw = JSON.parse(JSON.stringify(project)) as Record<string, unknown>;
    (raw.materials as Record<string, unknown>)['shelving:walnut-veneer'] = {
      id: 'shelving:walnut-veneer',
      name: 'Walnut veneer',
      category: 'wood',
      color: '#6b4731',
      roughness: 0.5,
      metalness: 0,
      opacity: 1,
      emissive: null,
      emissiveIntensity: 0,
      texture: { patternId: 'shelving:veneer-grain', scale: 0.8, rotation: 0, contrast: 1.2 },
      photo: { setId: 'oak-veneer', scale: 1.2, rotation: 0, contrast: 1.4, enabled: true },
      overrideOf: null,
      catalogId: 'shelving:walnut-veneer',
    };

    const { project: migrated } = migrateProject(raw);
    expect(migrated.materials['shelving:walnut-veneer']?.texture?.contrast).toBe(1);
    expect(migrated.materials['shelving:walnut-veneer']?.photo?.contrast).toBe(1);
  });

  it('accepts thin floor mats and tile pads down to 1 mm height', () => {
    const project = createEmptyProject({ name: 'Thin mat' });
    const raw = JSON.parse(JSON.stringify(project)) as Record<string, unknown>;
    (raw.objects as Record<string, unknown>)['obj_mat'] = {
      id: 'obj_mat',
      assetId: 'mats:clear-pvc-chair-mat',
      name: 'Clear PVC chair mat',
      x: 0,
      y: 0,
      elevation: 0,
      rotation: 0,
      width: 1.2,
      depth: 0.9,
      height: 0.003,
      mirrored: false,
      materials: {},
      locked: false,
      hidden: false,
    };

    const { project: migrated } = migrateProject(raw);
    expect(migrated.objects['obj_mat']?.height).toBe(0.003);
  });
});
