import type { Vec2 } from '@/domain/model/schema';
import { splitWallAt } from '@/domain/commands/walls';
import { projectOnPath } from '@/domain/geometry/wallPath';
import { derivePlan } from '@/domain/geometry/derive';
import type { MenuItem } from '@/components/ContextMenu';
import { useProjectStore } from '@/state/projectStore';
import { useEditorStore, type SelItem } from '@/state/editorStore';
import { useDialogStore } from '@/state/uiStores';
import {
  deleteSelection,
  duplicateSelection,
  flipOpening,
  mirrorSelection,
  reverseWall,
  rotateSelection,
  selectAll,
  toggleLockSelection,
} from '@/features/editor/actions';
import { groupSelection, groupState, saveSelectionToLibrary, ungroupSelection } from '@/features/editor/groups';
import { createCalloutAt, spotOnItem } from './tools/calloutTool';
import { isObjectLocked, itemLayerOf } from '@/domain/commands/itemLayers';
import { listOptions } from '@/domain/commands/options';
import { moveSelectionToLayer, newLayerFromSelection } from '@/features/editor/itemLayerActions';
import { canEditItem, enterShapeEdit } from '@/features/shape-edit/actions';
import { copySelection, copySelectionToOption, hasClipboardPayload, pasteFromClipboard } from '@/features/editor/clipboard';
import { enterIsolation, exitIsolation, groupExists } from '@/features/editor/isolation';
import { getAsset } from '@/data/assets/registry';
import { primaryItemCategoryOf } from '@/data/assets/furnitureCategories';

/** Opens the library on an item's shelf and flashes its card (leaves Connections, which shares the panel's place). */
export function showInLibrary(assetId: string): void {
  const proj = useProjectStore.getState().project;
  const asset = proj ? getAsset(proj, assetId) : null;
  const libraryTab = asset && primaryItemCategoryOf(asset) === 'item:structure' ? 'structure' : 'furniture';
  useEditorStore.getState().set({ servicesMode: false, libraryOpen: true, libraryTab, libraryReveal: { assetId, nonce: Date.now() } });
}

/** Phones and small tablets (the editor's mobile layout): no shape editor there. */
const isMobileLayout = () => window.matchMedia?.('(max-width: 820px), (pointer: coarse) and (max-width: 1024px)').matches ?? false;

/** Layers listed by name in the right-click menu; with more, the menu opens the Layers panel. */
const MENU_LAYERS = 6;

/** Menu entries that change nothing: all a view-only project offers. */
const VIEW_ONLY_MENU = new Set(['Copy', 'Select all', 'Fit plan to view']);

export function planContextMenuItems(hit: SelItem | null, world: Vec2): MenuItem[] {
  const items = allPlanContextMenuItems(hit, world);
  if (!useProjectStore.getState().readOnly) return items;
  return items.filter((i) => !i.separator && VIEW_ONLY_MENU.has(i.label));
}

function allPlanContextMenuItems(hit: SelItem | null, world: Vec2): MenuItem[] {
  const project = useProjectStore.getState().project;
  if (!project) return [];
  const ed = useEditorStore.getState();
  // A new note's label opens a fixed distance away on screen.
  const px = 1 / Math.max(1, ed.planCamera.zoom);
  // Inside an isolated group: leave it from the menu too.
  const isolated = ed.isolatedGroupId;
  const leaveGroup: MenuItem[] = isolated ? [{ label: 'Leave group', shortcut: 'Esc', run: () => exitIsolation() }, { separator: true, label: '' }] : [];
  const hasPaste = hasClipboardPayload();
  const pasteMenu: MenuItem[] = hasPaste
    ? [
        { label: 'Paste', shortcut: 'Ctrl+V', run: () => void pasteFromClipboard() },
        { label: 'Paste here', run: () => void pasteFromClipboard({ x: world.x, y: world.y }) },
      ]
    : [];
  const { options, activeId } = listOptions(project);
  const otherOptions = options.filter((opt) => opt.id !== activeId);
  if (!hit) {
    return [
      ...leaveGroup,
      { label: 'Add note here', shortcut: 'K', run: () => void createCalloutAt({ kind: 'point', x: world.x, y: world.y, z: 0 }, px) },
      { separator: true, label: '' },
      ...(hasPaste ? [{ label: 'Paste', shortcut: 'Ctrl+V', run: () => void pasteFromClipboard() }] : []),
      { label: 'Paste here', shortcut: hasPaste ? undefined : 'Ctrl+V', run: () => void pasteFromClipboard({ x: world.x, y: world.y }) },
      { label: 'Select all', shortcut: 'Ctrl+A', run: selectAll },
      { label: 'Fit plan to view', shortcut: 'F', run: () => ed.requestFit() },
      { separator: true, label: '' },
      { label: 'Draw walls', shortcut: 'W', run: () => ed.setTool('wall') },
      { label: 'Draw room', shortcut: 'R', run: () => ed.setTool('room') },
    ];
  }
  const items: MenuItem[] = [];
  if (hit.kind === 'object') {
    const o = project.objects[hit.id];
    const g = groupState(project);
    const gid = o?.groupId;
    items.push(
      ...(g.canGroup ? [{ label: `Group ${g.count} items`, shortcut: 'Ctrl+G', run: groupSelection }] : []),
      ...(g.canUngroup ? [{ label: g.groupName ? `Ungroup “${g.groupName}”` : 'Ungroup', shortcut: 'Ctrl+Shift+G', run: ungroupSelection }] : []),
      ...leaveGroup,
      ...(gid && !isolated && groupExists(project, gid)
        ? [{ label: 'Edit inside group', shortcut: 'Double-click', run: () => enterIsolation(gid, hit.id) }]
        : []),
      ...(gid
        ? [
            {
              label: 'Group name & description…',
              run: () => useDialogStore.getState().open('group-details', { kind: 'placed', id: gid }),
            },
          ]
        : []),
      ...(g.count >= 1 ? [{ label: g.count > 1 || gid ? 'Save to library as a group' : 'Save to library', run: () => void saveSelectionToLibrary() }] : []),
      ...(g.canGroup || g.canUngroup || g.count >= 1 ? [{ separator: true, label: '' }] : []),
      // A spot on the item: furniture moves and gets swapped a lot, the note stays put (the editor can attach it).
      { label: 'Add note', run: () => void createCalloutAt(spotOnItem(project, hit.id), px) },
      ...(o && g.count <= 1 && ed.workspace === '3d' && canEditItem(project, hit.id) && !isMobileLayout()
        ? [{ label: 'Edit shape…', run: () => enterShapeEdit(hit.id), disabled: isObjectLocked(project, o) || project.layers.furniture.locked }]
        : []),
      ...(o && !project.customAssets[o.assetId] ? [{ label: 'Show in library', run: () => showInLibrary(o.assetId) }] : []),
      { label: 'Copy', shortcut: 'Ctrl+C', run: () => void copySelection() },
      {
        label: 'Cut',
        shortcut: 'Ctrl+X',
        run: () => void copySelection(true),
        disabled: Boolean(o && (isObjectLocked(project, o) || project.layers.furniture.locked)),
      },
      ...pasteMenu,
      { label: 'Duplicate', shortcut: 'Ctrl+D', run: duplicateSelection },
      // Other layout options in a submenu: a project can have many.
      ...(otherOptions.length
        ? [
            {
              label: 'Copy to option',
              submenu: otherOptions.map((opt) => ({ label: opt.name, run: () => void copySelectionToOption(opt.id) })),
            },
          ]
        : []),
      { label: 'Rotate 90°', shortcut: 'Q', run: () => rotateSelection(Math.PI / 2), disabled: Boolean(o && (isObjectLocked(project, o) || project.layers.furniture.locked)) },
      { label: 'Rotate 180°', run: () => rotateSelection(Math.PI), disabled: Boolean(o && (isObjectLocked(project, o) || project.layers.furniture.locked)) },
      { label: 'Flip (mirror)', run: mirrorSelection, disabled: Boolean(o && (isObjectLocked(project, o) || project.layers.furniture.locked)) },
      { label: o?.locked ? 'Unlock' : 'Lock', shortcut: 'Ctrl+L', run: toggleLockSelection },
      { separator: true, label: '' },
      ...layerMenuItems(o ? (itemLayerOf(project, o)?.id ?? null) : null),
      { separator: true, label: '' },
      { label: 'Delete', shortcut: 'Del', danger: true, run: () => void deleteSelection(), disabled: !!o && isObjectLocked(project, o) },
    );
  } else if (hit.kind === 'wall') {
    const w = project.walls[hit.id];
    items.push(
      ...(hasPaste ? [...pasteMenu, { separator: true, label: '' }] : []),
      {
        label: 'Split wall here',
        disabled: w?.locked,
        run: () => {
          const g = derivePlan(project).network.walls.get(hit.id);
          if (!g) return;
          const s = projectOnPath(g.path, world).s;
          useProjectStore.getState().execute('Split wall', (d) => {
            splitWallAt(d, hit.id, s);
          });
        },
      },
      { label: 'Add door here', disabled: w?.locked, run: () => ed.set({ tool: 'opening', openingKind: 'door-single' }) },
      { label: 'Swap wall sides', run: () => reverseWall(hit.id) },
      { label: w?.locked ? 'Unlock wall' : 'Lock wall', shortcut: 'Ctrl+L', run: toggleLockSelection },
      { separator: true, label: '' },
      { label: 'Delete wall', shortcut: 'Del', danger: true, run: () => void deleteSelection(), disabled: w?.locked },
    );
  } else if (hit.kind === 'opening') {
    const o = project.openings[hit.id];
    const isDoor = o && !o.kind.startsWith('window');
    items.push(
      { label: 'Duplicate', shortcut: 'Ctrl+D', run: duplicateSelection },
      { label: isDoor ? 'Flip swing side' : 'Flip inside/outside', run: () => flipOpening(hit.id, 'side') },
      ...(isDoor ? [{ label: 'Flip hinge side', run: () => flipOpening(hit.id, 'hinge') }] : []),
      { separator: true, label: '' },
      { label: 'Delete', shortcut: 'Del', danger: true, run: () => void deleteSelection() },
    );
  } else if (hit.kind === 'room') {
    items.push(
      ...(hasPaste ? [...pasteMenu, { separator: true, label: '' }] : []),
      { label: 'Rename room', run: () => window.dispatchEvent(new CustomEvent('neest:focus-name')) },
      { label: 'Add note to room', run: () => void createCalloutAt({ kind: 'room', roomId: hit.id }, px) },
      { label: 'Fit plan to view', shortcut: 'F', run: () => ed.requestFit() },
      { separator: true, label: '' },
      { label: 'Delete room walls…', danger: true, run: () => void deleteSelection() },
    );
  }
  return items;
}

/** "Move to layer" entries for the selected items: the layers by name (current one checked) and a new layer. */
function layerMenuItems(current: string | null): MenuItem[] {
  const layers = useProjectStore.getState().project?.itemLayers ?? [];
  const openPanel = () => useEditorStore.getState().set({ layersPanelOpen: true });
  if (layers.length > MENU_LAYERS) return [{ label: 'Move to layer…', shortcut: 'Shift+L', run: openPanel }];
  return [
    ...(layers.length
      ? [
          { label: 'Move to Unassigned', checked: current === null, run: () => moveSelectionToLayer(null) },
          ...layers.map((l) => ({ label: `Move to “${l.name}”`, checked: current === l.id, run: () => moveSelectionToLayer(l.id) })),
        ]
      : []),
    {
      label: 'Move to new layer',
      run: () => {
        newLayerFromSelection();
        openPanel();
      },
    },
  ];
}
