import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Copy, MoreHorizontal, Palette, Pencil } from 'lucide-react';
import { fromUi, toUi } from '@/components/uiScale';
import { useProjectStore } from '@/state/projectStore';
import { confirmAction } from '@/state/uiStores';
import { openContextMenu } from '@/components/ContextMenu';
import { useLiveStore } from '@/sync/live';
import { useAuthStore } from '@/sync/auth';
import { Avatar, peerName } from '@/sync/LiveUI';
import { listOptions } from '@/domain/commands/options';
import { addStyle, deleteStyle, listStyles, moveStyle, moveStyleToTop, renameStyle, switchStyle } from '@/domain/commands/styles';

/**
 * Styles of the option shown, next to the option switcher: several looks (every colour and material) for one
 * layout. The button shows the style shown; its popover switches, adds (a copy of the current look), renames,
 * reorders and deletes styles. See domain/commands/styles.ts. In a shared project each style shows who is looking
 * at it. Switching is per person, like options, and keeps the selection (styles share the layout).
 */
export function StyleSwitcher() {
  const project = useProjectStore((s) => s.project!);
  const { styles, activeId } = listStyles(project);
  const { options: allOptions, activeId: optionId } = listOptions(project);
  const optionName = allOptions.find((o) => o.id === optionId)?.name ?? 'this option';
  const active = styles.find((s) => s.id === activeId) ?? styles[0];
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const peers = useLiveStore((s) => s.peers);
  const me = useAuthStore((s) => s.user);
  /** People on this option by the style they are looking at. */
  const byStyle = new Map<string, { id: string; name: string; label: string; color: string }[]>();
  if (styles.length > 1)
    for (const p of Object.values(peers)) {
      const st = p.p?.style;
      if (!st || (p.p?.view && p.p.view !== optionId)) continue;
      byStyle.set(st, [...(byStyle.get(st) ?? []), { id: p.id, name: p.name, label: peerName(p, me), color: p.color }]);
    }
  const people = (id: string, max: number) => {
    const list = byStyle.get(id) ?? [];
    if (!list.length) return null;
    return (
      <span className="option-people" aria-label={`Here: ${list.map((p) => p.label).join(', ')}`} data-testid="style-people">
        {list.slice(0, max).map((p) => (
          <Avatar key={p.id} name={p.name} color={p.color} small title={`${p.label} is on this style`} />
        ))}
        {list.length > max && <span className="live-more">+{list.length - max}</span>}
      </span>
    );
  };
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = ref.current?.getBoundingClientRect();
      if (r) setPos({ left: toUi(Math.max(8, Math.min(r.left, window.innerWidth - fromUi(288)))), top: toUi(r.bottom + 10) });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target;
      if (t instanceof Element && (ref.current?.contains(t) || menuRef.current?.contains(t) || t.closest('.context-menu'))) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !editing) setOpen(false);
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, editing]);

  const run = (label: string, fn: Parameters<ReturnType<typeof useProjectStore.getState>['execute']>[1]) => {
    useProjectStore.getState().execute(label, fn);
  };
  const switchTo = (id: string, name: string) => {
    if (id !== activeId) run(`Switch to ${name}`, (d) => void switchStyle(d, id));
  };
  const remove = async (id: string, name: string) => {
    const ok = await confirmAction({
      title: `Delete ${name}?`,
      message: 'Its colours and materials are removed from this option. The layout stays. Undo brings it back.',
      confirmLabel: 'Delete style',
      danger: true,
    });
    if (ok) run(`Delete ${name}`, (d) => void deleteStyle(d, id));
  };
  const rowMenu = (e: React.MouseEvent, id: string, name: string, i: number) => {
    e.preventDefault();
    e.stopPropagation();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    openContextMenu(e.type === 'contextmenu' ? e.clientX : r.left, e.type === 'contextmenu' ? e.clientY : r.bottom + 4, [
      { label: 'Rename…', run: () => setEditing(id) },
      {
        label: 'Duplicate',
        run: () =>
          run(`Duplicate ${name}`, (d) => {
            switchStyle(d, id);
            addStyle(d, `${name} copy`);
          }),
      },
      { label: 'Move to top', disabled: i === 0, run: () => run(`Move ${name} to top`, (d) => moveStyleToTop(d, id)) },
      { label: 'Move up', disabled: i === 0, run: () => run(`Move ${name}`, (d) => moveStyle(d, id, -1)) },
      { label: 'Move down', disabled: i === styles.length - 1, run: () => run(`Move ${name}`, (d) => moveStyle(d, id, 1)) },
      { separator: true, label: '' },
      { label: 'Delete…', danger: true, disabled: styles.length < 2, run: () => void remove(id, name) },
    ]);
  };

  return (
    <div className="option-switcher style-switcher" ref={ref}>
      <button
        type="button"
        className={`option-switch${open ? ' open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        title={`Styles of ${optionName}: looks (colours and materials) for this layout`}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid="style-switch"
      >
        <span className="style-of" aria-hidden>
          ›
        </span>
        <Palette size={13} aria-hidden />
        {/* With a single (implicit) look the button stays a compact icon until styles exist. */}
        {styles.length > 1 && <span className="option-switch-name">{active.name}</span>}
        {people(active.id, 3)}
        {styles.length > 1 && <span className="option-count">{styles.length}</span>}
        <ChevronDown size={13} aria-hidden />
      </button>
      {open &&
        pos &&
        createPortal(
          <div className="option-menu" ref={menuRef} style={{ left: pos.left, top: pos.top }} role="dialog" aria-label={`Styles of ${optionName}`} data-testid="style-menu">
            <div className="option-menu-title">Styles of {optionName}</div>
            <ul className="option-list">
              {styles.map((s, i) => (
                <li key={s.id} className={`option-row${s.id === activeId ? ' active' : ''}`} onContextMenu={(e) => rowMenu(e, s.id, s.name, i)}>
                  {editing === s.id ? (
                    <StyleRename
                      name={s.name}
                      onDone={(v) => {
                        setEditing(null);
                        if (v && v !== s.name) run(`Rename ${s.name}`, (d) => renameStyle(d, s.id, v));
                      }}
                    />
                  ) : (
                    <button type="button" className="option-pick" onClick={() => switchTo(s.id, s.name)} onDoubleClick={() => setEditing(s.id)} data-testid="style-pick">
                      <span className="option-check">{s.id === activeId ? <Check size={14} /> : null}</span>
                      <span className="option-name">{s.name}</span>
                      {people(s.id, 4)}
                    </button>
                  )}
                  {editing !== s.id && (
                    <>
                      <button type="button" className="option-icon" title="Rename" aria-label={`Rename ${s.name}`} onClick={() => setEditing(s.id)}>
                        <Pencil size={13} />
                      </button>
                      <button type="button" className="option-icon" title="More" aria-label={`More for ${s.name}`} onClick={(e) => rowMenu(e, s.id, s.name, i)}>
                        <MoreHorizontal size={14} />
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ul>
            <div className="menu-sep" />
            <button type="button" className="menu-item option-add" onClick={() => run('New style', (d) => void addStyle(d))} data-testid="style-add">
              <span>
                <Copy size={13} aria-hidden /> New style from {active.name}
              </span>
            </button>
            <p className="option-hint">
              Each style is its own set of colours and materials for {optionName}’s walls, floors, ceilings, doors, windows and
              furniture; its layout is shared. Every option has its own styles. Editing a material changes the style shown
              only, unless you choose more styles.
            </p>
          </div>,
          document.body,
        )}
    </div>
  );
}

function StyleRename({ name, onDone }: { name: string; onDone(v: string): void }) {
  const [value, setValue] = useState(name);
  return (
    <input
      className="input option-rename"
      value={value}
      autoFocus
      maxLength={60}
      aria-label="Style name"
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => onDone(value.trim())}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') onDone(value.trim());
        if (e.key === 'Escape') onDone(name);
      }}
    />
  );
}
