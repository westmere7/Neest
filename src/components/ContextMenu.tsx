import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import './components.css';
import { fromUi, toUi } from './uiScale';

export interface MenuItem {
  label: string;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  separator?: boolean;
  /** Shown with a check mark (one choice of several). */
  checked?: boolean;
  run?: () => void;
  /** A submenu (hover, click or → opens it; ← or Esc closes it). */
  submenu?: MenuItem[];
}

interface MenuState {
  open: { x: number; y: number; items: MenuItem[] } | null;
}

const useMenuStore = create<MenuState>(() => ({ open: null }));

export function openContextMenu(x: number, y: number, items: MenuItem[]) {
  useMenuStore.setState({ open: { x, y, items } });
}

export function closeContextMenu() {
  useMenuStore.setState({ open: null });
}

/** Single global context menu, keyboard navigable, closed on outside click/Esc. Items may open a submenu. */
export function ContextMenuHost() {
  const open = useMenuStore((s) => s.open);
  const ref = useRef<HTMLDivElement>(null);
  /** Index of the item whose submenu is open. */
  const [sub, setSub] = useState<number | null>(null);
  const subRef = useRef<HTMLDivElement>(null);
  const subState = useRef<number | null>(null);
  subState.current = sub;

  useEffect(() => setSub(null), [open]);

  useEffect(() => {
    if (!open) return;
    const first = ref.current?.querySelector<HTMLButtonElement>(':scope > .menu-row > button:not([disabled])');
    first?.focus();
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) closeContextMenu();
    };
    const onKey = (e: KeyboardEvent) => {
      const inSub = !!subRef.current?.contains(document.activeElement);
      if (e.key === 'Escape' || (e.key === 'ArrowLeft' && inSub)) {
        e.stopPropagation();
        e.preventDefault();
        if (inSub || (e.key === 'Escape' && subState.current !== null)) {
          // Back to the item that opened it.
          const i = subState.current;
          setSub(null);
          ref.current?.querySelector<HTMLButtonElement>(`[data-menu-index="${i}"]`)?.focus();
          return;
        }
        closeContextMenu();
        return;
      }
      if (e.key === 'ArrowRight' && !inSub) {
        const idx = Number((document.activeElement as HTMLElement | null)?.dataset.menuIndex);
        if (Number.isFinite(idx) && open.items[idx]?.submenu?.length) {
          e.preventDefault();
          setSub(idx);
          requestAnimationFrame(() => subRef.current?.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus());
        }
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const scope = inSub ? subRef.current : ref.current;
        const sel = inSub ? 'button:not([disabled])' : ':scope > .menu-row > button:not([disabled])';
        const btns = [...(scope?.querySelectorAll<HTMLButtonElement>(sel) ?? [])];
        const idx = btns.indexOf(document.activeElement as HTMLButtonElement);
        const next = btns[(idx + (e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length];
        next?.focus();
      }
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  // Keep an open submenu on screen: beside the menu on the side with room, moved up if it runs off the bottom.
  useLayoutEffect(() => {
    const el = subRef.current;
    if (!el) return;
    el.classList.remove('flip');
    el.style.top = '';
    const r = el.getBoundingClientRect();
    if (r.right > window.innerWidth - 8) el.classList.add('flip');
    const over = r.bottom - (window.innerHeight - 8);
    if (over > 0) el.style.top = `${-6 - over / (r.height / el.offsetHeight || 1)}px`;
  }, [sub]);

  if (!open) return null;
  // Screen pixels; the menu is drawn at the interface scale (toUi).
  const maxX = window.innerWidth - fromUi(230);
  const maxY = window.innerHeight - fromUi(open.items.length * 32 + 16);
  const button = (item: MenuItem, key: number, opts?: { index?: number; hasChecks?: boolean }) => (
    <button
      key={key}
      role={item.checked === undefined ? 'menuitem' : 'menuitemradio'}
      aria-checked={item.checked}
      aria-haspopup={item.submenu ? 'menu' : undefined}
      aria-expanded={item.submenu ? sub === opts?.index : undefined}
      data-menu-index={opts?.index}
      className={`menu-item${item.danger ? ' danger' : ''}${item.checked ? ' checked' : ''}${item.submenu ? ' has-sub' : ''}${item.submenu && sub === opts?.index ? ' open' : ''}`}
      disabled={item.disabled}
      onClick={() => {
        if (item.submenu) {
          setSub(sub === opts?.index ? null : (opts?.index ?? null));
          return;
        }
        closeContextMenu();
        item.run?.();
      }}
    >
      {opts?.hasChecks && item.checked !== undefined && <span className="menu-check" aria-hidden>{item.checked ? '✓' : ''}</span>}
      <span className="menu-label" title={item.label.length > 40 ? item.label : undefined}>
        {item.label}
      </span>
      {item.shortcut && <kbd>{item.shortcut}</kbd>}
      {item.submenu && (
        <span className="menu-arrow" aria-hidden>
          ›
        </span>
      )}
    </button>
  );
  const hasChecks = open.items.some((it) => it.checked !== undefined);
  return (
    <div
      ref={ref}
      className={`context-menu${hasChecks ? ' has-checks' : ''}`}
      role="menu"
      style={{ left: toUi(Math.min(open.x, maxX)), top: toUi(Math.max(8, Math.min(open.y, maxY))) }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {open.items.map((item, i) =>
        item.separator ? (
          <div key={i} className="menu-sep" role="separator" />
        ) : (
          <div
            key={i}
            className="menu-row"
            // Hovering an item opens its submenu and closes any other.
            onPointerEnter={() => setSub(item.submenu && !item.disabled ? i : null)}
          >
            {button(item, i, { index: i, hasChecks })}
            {item.submenu && sub === i && (
              <div ref={subRef} className={`menu-sub${item.submenu.some((it) => it.checked !== undefined) ? ' has-checks' : ''}`} role="menu" aria-label={item.label}>
                {item.submenu.map((s, k) =>
                  s.separator ? <div key={k} className="menu-sep" role="separator" /> : button(s, k, { hasChecks: item.submenu!.some((it) => it.checked !== undefined) }),
                )}
              </div>
            )}
          </div>
        ),
      )}
    </div>
  );
}
