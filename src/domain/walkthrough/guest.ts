import type { CameraPreset, GuestSettings, Project, RenderSettings } from '@/domain/model/schema';
import { listOptions, projectWithOption } from '@/domain/commands/options';
import { optionStyles, projectWithStyle } from '@/domain/commands/styles';

/** Saved views offered to guests, in the chosen order (all of them, in project order, when none were chosen). */
export function guestViews(project: Pick<Project, 'cameras' | 'guest'>): CameraPreset[] {
  const ids = project.guest.viewIds;
  if (!ids) return project.cameras;
  const byId = new Map(project.cameras.map((c) => [c.id, c]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** The automatic views offered after the saved ones (none named like a saved view, so no duplicate buttons). */
export function guestAutoViews(project: Pick<Project, 'cameras' | 'guest'>): ('Overview' | 'Top')[] {
  if (!project.guest.overviewViews) return [];
  const taken = new Set(guestViews(project).map((c) => c.name.trim().toLowerCase()));
  return (['Overview', 'Top'] as const).filter((n) => !taken.has(n.toLowerCase()));
}

export const guestTitle = (p: Pick<Project, 'name' | 'guest'>): string => p.guest.title.trim() || p.name;
export const guestSubtitle = (p: Pick<Project, 'guest'>): string =>
  p.guest.subtitle.trim() || 'View-only 3D walkthrough';

/** The 3D render quality used for a guest quality setting. */
export const guestRenderQuality = (g: Pick<GuestSettings, 'quality'>): RenderSettings['quality'] =>
  g.quality === 'fast' ? 'draft' : g.quality;

/**
 * The project as guests first see it: the guest overrides (time of day, background, quality, shadows,
 * walkthrough FOV, ceilings, walls, room labels) applied to its render settings. Item layers keep
 * their visibility (hidden ones, when included, start hidden).
 */
export function guestSceneProject(project: Project): Project {
  const g = project.guest;
  const r = project.render;
  const render: RenderSettings = {
    ...r,
    timeOfDay: g.timeOfDay ?? r.timeOfDay,
    background: g.background ?? r.background,
    shadows: g.shadows,
    quality: guestRenderQuality(g),
    walkFov: g.walkFov ?? r.walkFov,
    showCeilings: g.ceilings,
    wallDisplay: g.wallDisplay,
    cutawayHeight: g.cutawayHeight,
    cutawayExternalOnly: g.cutawayExternalOnly,
    showRoomLabels: g.roomLabels,
  };
  return { ...project, render };
}

/**
 * The layout options in the guest file, each as the project with that option switched in, in the
 * switcher's order. Uses `guest.optionIds` when chosen, falling back to `guest.options` (`'all'` or
 * `'active'`). `start` is the index of `guest.defaultOptionId` (falling back to the active option, then 0).
 */
export function guestOptions(project: Project): { options: { id: string; name: string; project: Project }[]; start: number } {
  const { options, activeId } = listOptions(project);
  const g = project.guest;
  let shown = options;
  if (g.optionIds) {
    const chosen = new Set(g.optionIds);
    const picked = options.filter((o) => chosen.has(o.id));
    shown = picked.length > 0 ? picked : options.filter((o) => o.id === activeId);
  } else if (g.options === 'active') {
    shown = options.filter((o) => o.id === activeId);
  }
  const preferredId = g.defaultOptionId ?? activeId;
  let start = shown.findIndex((o) => o.id === preferredId);
  if (start < 0) start = shown.findIndex((o) => o.id === activeId);
  if (start < 0) start = 0;
  return {
    options: shown.map((o) => ({ id: o.id, name: o.name, project: projectWithOption(project, o.id) })),
    start,
  };
}

/** One look a guest can show: a layout option in one of its styles (`style` null when the option has one look). */
export interface GuestLook {
  optionId: string;
  /** The option's name. */
  name: string;
  /** The style's name, or null when the option has a single look. */
  style: string | null;
  /** Index of the option among the shown ones (looks of one option share it). */
  group: number;
  /** The option's own style (the one shown in the editor): what picking the option shows first. */
  main: boolean;
  project: Project;
}

/**
 * The looks in the guest file: every shown option (see `guestOptions`) in each of its styles, options in order and
 * styles in their order. `start` is the look of the start option in its shown style.
 */
export function guestLooks(project: Project): { looks: GuestLook[]; start: number } {
  const { options, start } = guestOptions(project);
  const all = listOptions(project).options;
  const looks: GuestLook[] = [];
  let startLook = 0;
  options.forEach((o, group) => {
    const entry = all.find((x) => x.id === o.id);
    const { styles, activeId } = entry ? optionStyles(entry) : { styles: [], activeId: '' };
    if (styles.length < 2) {
      if (group === start) startLook = looks.length;
      looks.push({ optionId: o.id, name: o.name, style: null, group, main: true, project: o.project });
      return;
    }
    for (const s of styles) {
      if (group === start && s.id === activeId) startLook = looks.length;
      looks.push({ optionId: o.id, name: o.name, style: s.name, group, main: s.id === activeId, project: projectWithStyle(o.project, s.id) });
    }
  });
  return { looks, start: startLook };
}

/** Item layers guests can toggle: id ('' = Unassigned), name, colour and whether it starts shown. */
export interface GuestLayer {
  id: string;
  name: string;
  color?: string;
  on: boolean;
}

/** The item layers offered to guests (those with items; hidden ones only when `hiddenItems` is on). */
export function guestLayers(
  project: Pick<Project, 'objects' | 'itemLayers' | 'layers' | 'guest'>,
): GuestLayer[] {
  const ids = new Set(project.itemLayers.map((l) => l.id));
  const used = new Set(
    Object.values(project.objects)
      .filter((o) => !o.hidden)
      .map((o) => (o.layerId && ids.has(o.layerId) ? o.layerId : '')),
  );
  const all: GuestLayer[] = [
    ...project.itemLayers.map((l) => ({ id: l.id, name: l.name, color: l.color, on: l.visible })),
    { id: '', name: 'Unassigned', on: project.layers.unassigned.visible },
  ];
  return all.filter((l) => used.has(l.id) && (l.on || project.guest.hiddenItems));
}

/** The guest layer id of an item ('' = Unassigned, which includes items of deleted layers). */
export function guestLayerId(project: Pick<Project, 'itemLayers'>, o: { layerId?: string }): string {
  return o.layerId && project.itemLayers.some((l) => l.id === o.layerId) ? o.layerId : '';
}

/** Time-of-day choices offered for guests (hours). */
export const GUEST_TIMES: { value: number; label: string }[] = [
  { value: 8, label: 'Morning (8:00)' },
  { value: 12, label: 'Midday (12:00)' },
  { value: 16, label: 'Afternoon (16:00)' },
  { value: 18.5, label: 'Golden hour (18:30)' },
  { value: 20.5, label: 'Evening (20:30)' },
];
