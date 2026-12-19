import { describe, expect, it } from 'vitest';
import { produce } from 'immer';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { buildDemoProject } from '@/features/projects/demoProject';
import { addOption, listOptions } from '@/domain/commands/options';
import { addStyle, listStyles } from '@/domain/commands/styles';
import { useProjectStore } from '@/state/projectStore';
import { useLiveStore } from '@/sync/live';
import { useAuthStore } from '@/sync/auth';
import { peerStyle, peerWhere } from '@/sync/LiveUI';
import { StyleSwitcher } from './StyleSwitcher';

const me = { id: 'danh', name: 'Danh', color: '#e8590c' };
const peer = (id: string, name: string, color: string, view?: string, style?: string) => ({ id, name, color, p: view ? { view, style } : null });
const shown = () => {
  const { styles, activeId } = listStyles(useProjectStore.getState().project!);
  return styles.find((s) => s.id === activeId)!.name;
};

describe('style switcher', () => {
  it('is a compact icon until there are styles; adds, switches and names the option they belong to', () => {
    useProjectStore.getState().load(buildDemoProject());
    render(<StyleSwitcher />);
    const button = screen.getByTestId('style-switch');
    // One implicit look: no name on the button.
    expect(button.textContent).not.toContain('Style 1');
    fireEvent.click(button);
    const menu = screen.getByTestId('style-menu');
    expect(menu.textContent).toContain('Styles of Option A');
    fireEvent.click(within(menu).getByTestId('style-add'));
    expect(listStyles(useProjectStore.getState().project!).styles.map((s) => s.name)).toEqual(['Style 1', 'Style 2']);
    expect(shown()).toBe('Style 2');
    expect(screen.getByTestId('style-switch').textContent).toContain('Style 2');
    // Switching is not an undo step (adding was one).
    const steps = useProjectStore.getState().past.length;
    const pick = within(screen.getByTestId('style-menu'))
      .getAllByTestId('style-pick')
      .find((b) => b.textContent?.includes('Style 1'))!;
    fireEvent.click(pick);
    expect(shown()).toBe('Style 1');
    expect(useProjectStore.getState().past.length).toBe(steps);
  });

  it('shows who is on which style of the option shown, and where someone is in the live list', () => {
    let p = produce(buildDemoProject(), (d) => void addStyle(d, 'Warm'));
    p = produce(p, (d) => void addOption(d, 'duplicate', 'Option B'));
    const optB = listOptions(p).activeId;
    const optA = listOptions(p).options[0].id;
    const { styles } = listStyles(p);
    const warm = styles.find((s) => s.name === 'Warm')!.id;
    const first = styles[0].id;
    useProjectStore.getState().load(p);
    useAuthStore.setState({ ready: true, user: me, token: 't' });
    useLiveStore.setState({
      status: 'live',
      peers: {
        a: peer('a', 'Ngân', '#1c7ed6', optB, first),
        b: peer('b', 'Linh', '#2f9e44', optB, warm),
        c: peer('c', 'Huy', '#f59f00', optA, first),
      },
    });
    render(<StyleSwitcher />);
    fireEvent.click(screen.getByTestId('style-switch'));
    const rows = within(screen.getByTestId('style-menu')).getAllByRole('listitem');
    const label = (name: string) => within(rows.find((r) => r.textContent?.includes(name))!).queryByTestId('style-people')?.getAttribute('aria-label') ?? null;
    // Only people on this option count; Huy is on Option A.
    expect(label('Style 1')).toBe('Here: Ngân');
    expect(label('Warm')).toBe('Here: Linh');
    expect(peerStyle(p, peer('b', 'Linh', '#2f9e44', optB, warm))).toEqual({ name: 'Warm', same: true });
    expect(peerWhere(p, peer('a', 'Ngân', '#1c7ed6', optB, first))).toEqual({ label: 'Option B · Style 1', same: false });
    expect(peerWhere(p, peer('c', 'Huy', '#f59f00', optA, first))?.same).toBe(false);
    useLiveStore.setState({ status: 'off', peers: {} });
  });
});
