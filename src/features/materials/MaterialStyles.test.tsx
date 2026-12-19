import { describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createEmptyProject } from '@/domain/model/defaults';
import { addRectangleWalls } from '@/domain/commands/walls';
import { addStyle, listStyles } from '@/domain/commands/styles';
import { resolveMaterial } from '@/data/assets/registry';
import { useProjectStore } from '@/state/projectStore';
import type { Project } from '@/domain/model/schema';
import { MaterialEditor } from './MaterialUI';

/** A room in two styles (Style 2 shown) whose ceilings share one paint. */
function load(): string {
  useProjectStore.getState().load(createEmptyProject());
  useProjectStore.getState().execute('Add room', (d) => {
    addRectangleWalls(d, { x: 0, y: 0 }, { x: 4, y: 3 }, { thickness: 0.12, height: 2.7, role: 'interior' });
  });
  useProjectStore.getState().execute('New style', (d) => void addStyle(d));
  return Object.values(useProjectStore.getState().project!.rooms)[0].ceilingMaterialId;
}
const project = () => useProjectStore.getState().project!;
const ceilings = (p: Project) => [...new Set(Object.values(p.rooms).map((r) => r.ceilingMaterialId))];
/** Style 1's parked ceilings. */
const style1Ceilings = (p: Project) => {
  const s1 = listStyles(p).styles[0];
  return [...new Set(Object.values(s1.look!.rooms).map((r) => r.ceiling))];
};
const editor = (id: string) => render(<MaterialEditor material={resolveMaterial(project(), id)} />);

describe('editing a material shared by styles', () => {
  it('changes only the style shown (one undo step) unless other styles are picked', () => {
    const paint = load();
    const colour = resolveMaterial(project(), paint).color;
    editor(paint);
    const scope = screen.getByTestId('material-style-scope');
    expect(scope.textContent).toContain('Also used in Style 1. Edits change this style only.');

    // This style only: the paint is split off for Style 2 in the same step as the edit.
    const steps = useProjectStore.getState().past.length;
    fireEvent.click(screen.getByLabelText('Colour #8fa3b5'));
    const copy = ceilings(project())[0];
    expect(copy).not.toBe(paint);
    expect(project().materials[copy].color).toBe('#8fa3b5');
    expect(project().materials[copy].name).toContain('(Style 2)');
    expect(resolveMaterial(project(), paint).color).toBe(colour);
    expect(style1Ceilings(project())).toEqual([paint]);
    expect(useProjectStore.getState().past.length).toBe(steps + 1);
    // A second edit goes to the same copy, not a new one.
    fireEvent.click(screen.getByLabelText('Colour #c4775a'));
    expect(ceilings(project())).toEqual([copy]);
    expect(project().materials[copy].color).toBe('#c4775a');
    // Undo takes the edits and the copy back.
    useProjectStore.getState().undo();
    useProjectStore.getState().undo();
    expect(ceilings(project())).toEqual([paint]);
    expect(project().materials[copy]).toBeUndefined();
    cleanup();

    // Also apply to the other styles (all picked): the shared paint itself changes, for both styles.
    editor(paint);
    fireEvent.click(within(screen.getByTestId('material-style-scope')).getByRole('checkbox', { name: /also apply to other styles/i }));
    expect(screen.getByTestId('material-style-scope').textContent).toContain('Edits change this style and every other style using it.');
    fireEvent.click(screen.getByLabelText('Colour #d2a24c'));
    expect(ceilings(project())).toEqual([paint]);
    expect(resolveMaterial(project(), paint).color).toBe('#d2a24c');
    expect(style1Ceilings(project())).toEqual([paint]);
    useProjectStore.getState().undo();
    cleanup();

    // Toggle on but Style 1 unticked: same as this style only.
    editor(paint);
    const box = screen.getByTestId('material-style-scope');
    fireEvent.click(within(box).getByRole('checkbox', { name: /also apply to other styles/i }));
    fireEvent.click(within(box).getByRole('checkbox', { name: 'Style 1' }));
    fireEvent.click(screen.getByLabelText('Colour #3c3f42'));
    expect(ceilings(project())[0]).not.toBe(paint);
    expect(resolveMaterial(project(), paint).color).toBe(colour);
    cleanup();
  });

  it('shows no style choice for a material no other style uses', () => {
    load();
    const wall = Object.values(project().walls)[0].materials.left;
    // Give Style 2 its own wall paint first: then no other style shares it.
    useProjectStore.getState().execute('Paint', (d) => {
      for (const w of Object.values(d.walls)) w.materials.left = 'paint-sage';
    });
    editor('paint-sage');
    expect(screen.queryByTestId('material-style-scope')).toBeNull();
    expect(wall).not.toBe('paint-sage');
    cleanup();
  });
});
