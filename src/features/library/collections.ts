import type { GroupSnapshot } from '@/domain/model/schema';
import {
  addToCollection,
  createCollection,
  deleteCollection,
  optionItemIds,
  removeFromCollection,
  updateCollection,
  usedItemIds,
} from '@/domain/commands/collections';
import { getAsset } from '@/data/assets/registry';
import type { MenuItem } from '@/components/ContextMenu';
import { useProjectStore } from '@/state/projectStore';
import { useEditorStore } from '@/state/editorStore';
import { confirmAction, toast, useDialogStore, usePrefsStore } from '@/state/uiStores';
import { SAVED_GROUP_PREFIX } from './savedGroupAssets';

/**
 * Library collection actions (the data and commands are in domain/commands/collections): open the
 * details dialog, add or remove an item or group, delete, and the card menu entries.
 */

const collections = () => useProjectStore.getState().project?.collections ?? [];

/** Shows a collection in the library's furniture tab. */
export function showCollection(id: string): void {
  useEditorStore.getState().set({ libraryOpen: true, libraryTab: 'furniture', libraryCollection: { id, nonce: Date.now() } });
}

/** Opens the dialog to create a collection (optionally starting with one library item). */
export function newCollection(itemId?: string): void {
  useDialogStore.getState().open('collection-details', itemId ? { itemId } : {});
}

/** Opens the dialog to create a collection pre-filled with a list of library item ids. */
export function newCollectionFromItems(itemIds: string[], defaultName?: string): void {
  useDialogStore.getState().open('collection-details', { itemIds, ...(defaultName ? { defaultName } : {}) });
}

/** Opens the dialog to rename or describe a collection. */
export function editCollection(id: string): void {
  useDialogStore.getState().open('collection-details', { id });
}

/** A copy of the user's own saved group behind a library id (ready-made groups need none). */
export function groupSnapshotsFor(itemId: string): GroupSnapshot[] {
  if (!itemId.startsWith(SAVED_GROUP_PREFIX)) return [];
  const g = usePrefsStore.getState().savedGroups.find((x) => `${SAVED_GROUP_PREFIX}${x.id}` === itemId);
  return g ? [g as GroupSnapshot] : [];
}

/** Creates a collection (from the dialog) and shows it. */
export function saveNewCollection(name: string, description: string, initialItems?: string | string[]): string | null {
  const items = Array.isArray(initialItems) ? initialItems : initialItems ? [initialItems] : [];
  const id = useProjectStore.getState().execute(`New collection “${name.trim()}”`, (d) => createCollection(d, name, description, items, items.flatMap(groupSnapshotsFor)));
  if (id) showCollection(id);
  return id ?? null;
}

export function saveCollectionDetails(id: string, name: string, description: string): void {
  useProjectStore.getState().execute('Edit collection', (d) => updateCollection(d, id, { name, description }));
}

export function addItemToCollection(id: string, itemId: string, itemName: string): void {
  const c = collections().find((x) => x.id === id);
  if (!c) return;
  useProjectStore.getState().execute(`Add ${itemName} to ${c.name}`, (d) => addToCollection(d, id, [itemId], groupSnapshotsFor(itemId)));
  toast.success(`Added to “${c.name}”`, itemName);
}

export function removeItemFromCollection(id: string, itemId: string, itemName: string): void {
  const c = collections().find((x) => x.id === id);
  if (!c) return;
  useProjectStore.getState().execute(`Remove ${itemName} from ${c.name}`, (d) => removeFromCollection(d, id, [itemId]));
}

/**
 * Adds every library item placed in this project (any layout option) to a collection, as it comes from the library
 * (without the placed copies' shape edits). Items no longer in the library are left out.
 */
export function addUsedItemsToCollection(id: string): void {
  const project = useProjectStore.getState().project;
  const c = collections().find((x) => x.id === id);
  if (!project || !c) return;
  const ids = usedItemIds(project).filter((a) => !!getAsset(project, a));
  const fresh = ids.filter((a) => !c.items.includes(a));
  if (!fresh.length) {
    toast.info(`“${c.name}” already has every item used here`, `${ids.length} items`);
    return;
  }
  const room = 500 - c.items.length;
  useProjectStore.getState().execute(`Add the items used here to “${c.name}”`, (d) => addToCollection(d, id, fresh));
  toast.success(
    `Added ${Math.min(room, fresh.length)} item${fresh.length === 1 ? '' : 's'} to “${c.name}”`,
    fresh.length > room ? `A collection holds 500 items: ${fresh.length - room} did not fit.` : 'As they come from the library, without shape edits.',
  );
}

/** Library item ids placed anywhere in a layout option (across all rooms/layers, still in the library). */
export function optionLibraryItemIds(optionId: string): string[] {
  const project = useProjectStore.getState().project;
  if (!project) return [];
  return optionItemIds(project, optionId).filter((a) => !!getAsset(project, a));
}

/**
 * Adds every library item placed in one layout option (across the whole room/plan, regardless of
 * layer or visibility) to a specific collection.
 */
export function addOptionItemsToCollection(collectionId: string, optionId: string, optionName: string): void {
  const project = useProjectStore.getState().project;
  const c = collections().find((x) => x.id === collectionId);
  if (!project || !c) return;
  const ids = optionLibraryItemIds(optionId);
  if (!ids.length) {
    toast.info(`No furniture in “${optionName}”`);
    return;
  }
  const fresh = ids.filter((a) => !c.items.includes(a));
  if (!fresh.length) {
    toast.info(`“${c.name}” already has every item in “${optionName}”`, `${ids.length} items`);
    return;
  }
  const room = 500 - c.items.length;
  useProjectStore
    .getState()
    .execute(`Add items from “${optionName}” to “${c.name}”`, (d) => addToCollection(d, collectionId, fresh));
  toast.success(
    `Added ${Math.min(room, fresh.length)} item${fresh.length === 1 ? '' : 's'} to “${c.name}”`,
    fresh.length > room
      ? `A collection holds 500 items: ${fresh.length - room} did not fit.`
      : `From “${optionName}” (${ids.length} unique items).`,
  );
}

/** Marks every library item placed in one layout option (across all rooms/layers) as a favourite. */
export function favouriteOptionItems(optionId: string, optionName: string): void {
  const ids = optionLibraryItemIds(optionId);
  if (!ids.length) {
    toast.info(`No furniture in “${optionName}”`);
    return;
  }
  const added = usePrefsStore.getState().addFavouriteAssets(ids);
  if (added === 0) {
    toast.info(`All ${ids.length} items in “${optionName}” are already favourites`);
    return;
  }
  const already = ids.length - added;
  toast.success(
    `Favourited ${added} item${added === 1 ? '' : 's'} from “${optionName}”`,
    already > 0 ? `${already} already in Favourites.` : undefined,
  );
}

export async function removeCollection(id: string): Promise<boolean> {
  const c = collections().find((x) => x.id === id);
  if (!c) return false;
  const ok = await confirmAction({
    title: `Delete “${c.name}”?`,
    message: `The collection and its list of ${c.items.length} item${c.items.length === 1 ? '' : 's'} are removed from this project (in every option). The items stay in the library and placed items stay.`,
    confirmLabel: 'Delete',
    danger: true,
  });
  if (ok) useProjectStore.getState().execute(`Delete collection “${c.name}”`, (d) => deleteCollection(d, id));
  return ok;
}

/** Card menu entries: add to or remove from each collection, and a new collection with the item. */
export function collectionMenuItems(itemId: string, itemName: string): MenuItem[] {
  const list = collections();
  return [
    { separator: true, label: '' },
    ...list.map((c) =>
      c.items.includes(itemId)
        ? { label: `Remove from “${c.name}”`, run: () => removeItemFromCollection(c.id, itemId, itemName) }
        : { label: `Add to “${c.name}”`, run: () => addItemToCollection(c.id, itemId, itemName) },
    ),
    { label: list.length ? 'New collection with this…' : 'Add to a new collection…', run: () => newCollection(itemId) },
  ];
}
