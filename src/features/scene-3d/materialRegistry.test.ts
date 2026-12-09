import { describe, expect, it } from 'vitest';
import { produce } from 'immer';
import { createEmptyProject } from '@/domain/model/defaults';
import { MATERIAL_CATALOG_BY_ID } from '@/data/materials/catalog';
import { MaterialRegistry } from './materialRegistry';

const ID = 'wood-oak-natural';

/** A project with its own edited copy of a catalogue material (another colour, planks turned 90°). */
function projectWithOwnCopy() {
  return produce(createEmptyProject(), (d) => {
    const cat = structuredClone(MATERIAL_CATALOG_BY_ID[ID]);
    d.materials[ID] = { ...cat, color: '#123456', texture: cat.texture ? { ...cat.texture, rotation: 90 } : null, photo: cat.photo ? { ...cat.photo, rotation: 90 } : null };
  });
}

describe('material registry shared by the scene and library previews', () => {
  it("keeps the project's own copy of a material when a preview asks for the catalogue one", () => {
    const reg = new MaterialRegistry();
    reg.photos = false;
    const project = projectWithOwnCopy();
    const scene = reg.get(project, ID);
    expect(scene.color.getHexString()).toBe('123456');
    // A library thumbnail or preview resolves the same id without the project: the catalogue definition.
    const thumb = reg.get(null, ID);
    expect(thumb.color.getHexString()).toBe(MATERIAL_CATALOG_BY_ID[ID].color.slice(1).toLowerCase());
    // The scene's material is untouched (it used to be rebuilt with the catalogue colour and texture rotation).
    expect(scene.color.getHexString()).toBe('123456');
    expect(reg.get(project, ID)).toBe(scene);
  });

  it('shares one material when the project has no copy of its own', () => {
    const reg = new MaterialRegistry();
    reg.photos = false;
    const project = createEmptyProject();
    const other = 'laminate-sage';
    expect(project.materials[other]).toBeUndefined();
    expect(reg.get(project, other)).toBe(reg.get(null, other));
  });

  it('keeps the scene material when a thumbnail came first and another follows', () => {
    const reg = new MaterialRegistry();
    reg.photos = false;
    const project = projectWithOwnCopy();
    reg.get(null, ID);
    const scene = reg.get(project, ID);
    expect(scene.color.getHexString()).toBe('123456');
    reg.get(null, ID);
    expect(scene.color.getHexString()).toBe('123456');
  });

  it('still follows edits to the project copy (sync)', () => {
    const reg = new MaterialRegistry();
    reg.photos = false;
    const project = projectWithOwnCopy();
    const scene = reg.get(project, ID);
    reg.get(null, ID);
    const edited = produce(project, (d) => void (d.materials[ID].color = '#654321'));
    reg.sync(edited);
    expect(scene.color.getHexString()).toBe('654321');
  });
});
