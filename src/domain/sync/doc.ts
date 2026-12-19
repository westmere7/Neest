import type { LayoutOption, LayoutStyle, OptionPlan, Project, StyleLook } from '../model/schema';
import { listOptions, PLAN_KEYS } from '../commands/options';
import { emptyLook, LOOK_KINDS, optionStyles, pruneLook, readLookCached, withLookCached, type LookPlan } from '../commands/styles';
import { applyOps, diff, type Op } from './ops';

/**
 * The shared document of a project: what every collaborator edits, independent of which layout option each
 * person is looking at. The editor works on a *view* (the `Project` shape the app has always used: the viewed
 * option's plan in the project's own fields, the others in `options[i].plan`); this module converts between
 * the two so changes can be expressed per option:
 *
 *   plans.<optionId>.<walls|nodes|…>.<recordId>.<field>   one option's plan ("default" without options)
 *   optionMeta.<optionId>.name | createdAt                option names
 *   optionOrder                                           option ids in order ([] = the implicit single layout)
 *   styleOrder.<optionId>                                 the option's style ids in order (absent = one implicit look)
 *   styleMeta.<optionId>.<styleId>.name | createdAt       style names
 *   styleLooks.<optionId>.<styleId>.<kind>.<id>.<slot>    every style's material choices but the first one's
 *   <every other project field>                           shared by all options (settings, materials, …)
 *
 * An option's plan in the document always shows its FIRST style; the other styles' choices sit in `styleLooks`,
 * one property per element slot, so a material change in any style is a small property change and people looking
 * at different styles never overwrite each other. The style keys are left out while no option has styles (so a
 * shared document made before styles existed gets them as one new top-level key, which every room accepts).
 *
 * Which option, and which style of each option, is shown is per person and not part of the document.
 */
export interface ProjectDoc {
  plans: Record<string, Partial<OptionPlan>>;
  optionMeta: Record<string, { name: string; createdAt: number }>;
  optionOrder: string[];
  styleOrder?: Record<string, string[]>;
  styleMeta?: Record<string, Record<string, { name: string; createdAt: number }>>;
  styleLooks?: Record<string, Record<string, StyleLook>>;
  [shared: string]: unknown;
}

/** The style each option shows (`optionId → styleId`, only options with styles). */
export type StyleView = Record<string, string>;

/** The plan id of a project without explicit options. */
export const DEFAULT_PLAN = 'default';

const PLAN_KEY_SET = new Set<string>(PLAN_KEYS);
const DOC_KEYS = new Set(['plans', 'optionMeta', 'optionOrder', 'styleOrder', 'styleMeta', 'styleLooks']);
const VIEW_KEYS = new Set(['options', 'activeOptionId']);
/** Plan fields every plan has (the others are optional in older files). */
const CORE_PLAN_KEYS = ['nodes', 'walls', 'openings', 'rooms', 'objects', 'groups'] as const;

/** The option a view shows. */
export const viewedOption = (p: Project): string => listOptions(p).activeId;

function planFields(p: Project): Partial<OptionPlan> {
  const plan: Record<string, unknown> = {};
  for (const k of PLAN_KEYS) if (p[k] !== undefined) plan[k] = p[k];
  return plan as Partial<OptionPlan>;
}

/** The look-covered records of a (possibly partial) plan. */
const lookPlan = (plan: Partial<OptionPlan>): LookPlan => ({ walls: plan.walls ?? {}, openings: plan.openings ?? {}, rooms: plan.rooms ?? {}, objects: plan.objects ?? {} });

/** A partial plan with `look` applied to its look-covered records (the others untouched; missing ones stay missing). */
function planWithLook(plan: Partial<OptionPlan>, look: StyleLook): Partial<OptionPlan> {
  const base = lookPlan(plan);
  const out = withLookCached(base, look);
  const next: Partial<OptionPlan> = { ...plan };
  for (const k of LOOK_KINDS) if (plan[k] !== undefined || out[k] !== base[k]) (next as Record<string, unknown>)[k] = out[k];
  return next;
}

/** View → document. Cheap: records are shared by reference, only a few small wrapper objects are new. */
export function toDoc(p: Project): ProjectDoc {
  const doc: Record<string, unknown> = {};
  for (const k of Object.keys(p)) {
    if (PLAN_KEY_SET.has(k) || VIEW_KEYS.has(k)) continue;
    doc[k] = (p as unknown as Record<string, unknown>)[k];
  }
  const { options, activeId } = listOptions(p);
  const explicit = !!p.options?.length;
  const plans: ProjectDoc['plans'] = {};
  const optionMeta: ProjectDoc['optionMeta'] = {};
  const styleOrder: NonNullable<ProjectDoc['styleOrder']> = {};
  const styleMeta: NonNullable<ProjectDoc['styleMeta']> = {};
  const styleLooks: NonNullable<ProjectDoc['styleLooks']> = {};
  for (const o of options) {
    const plan = o.id === activeId ? planFields(p) : (o.plan ?? {});
    if (explicit) optionMeta[o.id] = { name: o.name, createdAt: o.createdAt };
    if (!o.styles?.length) {
      plans[o.id] = plan;
      continue;
    }
    // Normalise to the first style: the plan shows it, the others (the one this view shows included) are looks.
    const { styles, activeId: shown } = optionStyles(o);
    const first = styles[0];
    const have = lookPlan(plan);
    const looks: Record<string, StyleLook> = {};
    for (const st of styles.slice(1)) looks[st.id] = st.id === shown ? readLookCached(have) : pruneLook(st.look ?? emptyLook(), have);
    plans[o.id] = shown === first.id ? plan : planWithLook(plan, first.look ?? emptyLook());
    styleOrder[o.id] = styles.map((st) => st.id);
    styleMeta[o.id] = Object.fromEntries(styles.map((st) => [st.id, { name: st.name, createdAt: st.createdAt }]));
    styleLooks[o.id] = looks;
  }
  const styled = Object.keys(styleOrder).length ? { styleOrder, styleMeta, styleLooks } : {};
  return { ...doc, plans, optionMeta, optionOrder: explicit ? options.map((o) => o.id) : [], ...styled };
}

/** Deep equality of two small JSON records (a wall, a room, an item). */
const sameRecord = (a: unknown, b: unknown): boolean => a === b || (!!a && !!b && JSON.stringify(a) === JSON.stringify(b));

/**
 * Keeps `prev`'s record objects where a plan with a look applied has equal ones (applying a look makes new objects
 * every time; reusing the previous view's keeps React memos and later diffs cheap).
 */
function reuseRecords(next: Partial<OptionPlan>, docPlan: Partial<OptionPlan>, prev: Partial<OptionPlan> | undefined): Partial<OptionPlan> {
  if (!prev) return next;
  const out: Record<string, unknown> = { ...next };
  for (const k of LOOK_KINDS) {
    const n = next[k] as Record<string, unknown> | undefined;
    const d = docPlan[k] as Record<string, unknown> | undefined;
    const q = prev[k] as Record<string, unknown> | undefined;
    if (!n || n === d || !q) continue;
    let all = Object.keys(n).length === Object.keys(q).length;
    const merged: Record<string, unknown> = {};
    for (const [id, rec] of Object.entries(n)) {
      const use = rec !== d?.[id] && sameRecord(rec, q[id]) ? q[id] : rec;
      merged[id] = use;
      if (use !== q[id]) all = false;
    }
    out[k] = all ? q : merged;
  }
  return out as Partial<OptionPlan>;
}

/** A plan as stored in a view's `options[i].plan` (every key present). */
function fullPlan(plan: Partial<OptionPlan> | undefined): OptionPlan {
  return {
    nodes: {},
    walls: {},
    openings: {},
    rooms: {},
    objects: {},
    groups: {},
    callouts: {},
    servicePoints: {},
    serviceRuns: {},
    measurements: {},
    ...plan,
  } as OptionPlan;
}

/**
 * Document → view showing option `show` (or, when it no longer exists, the first option). Field order and
 * unchanged objects are taken from `prev` so saved files do not reshuffle and React keeps its memoised parts.
 */
export function fromDoc(doc: ProjectDoc, show: string, prev?: Project, styleView?: StyleView): Project {
  const explicit = doc.optionOrder.length > 0;
  const ids = explicit ? doc.optionOrder : [DEFAULT_PLAN];
  const active = ids.includes(show) ? show : ids[0];

  // Each option's plan as this view shows it: its document plan (the first style) with the style shown applied.
  const prevActive = prev ? listOptions(prev).activeId : undefined;
  const prevOption = (id: string) => prev?.options?.find((o) => o.id === id);
  const prevPlan = (id: string): Partial<OptionPlan> | undefined => (!prev ? undefined : id === prevActive ? prev : (prevOption(id)?.plan ?? undefined));
  const shownPlan = new Map<string, Partial<OptionPlan> | undefined>();
  const shownStyles = new Map<string, { styles: LayoutStyle[]; activeStyleId: string }>();
  for (const id of ids) {
    const docPlan = doc.plans[id];
    const order = doc.styleOrder?.[id];
    if (!order?.length || !docPlan) {
      shownPlan.set(id, docPlan);
      continue;
    }
    const was = prevOption(id);
    const want = styleView?.[id] ?? (was?.styles?.length ? optionStyles(was).activeId : undefined);
    const st = want && order.includes(want) ? want : order[0];
    const looks = doc.styleLooks?.[id] ?? {};
    const meta = doc.styleMeta?.[id] ?? {};
    const plan = st === order[0] ? docPlan : reuseRecords(planWithLook(docPlan, looks[st] ?? emptyLook()), docPlan, prevPlan(id));
    shownPlan.set(id, plan);
    const styles: LayoutStyle[] = order.map((sid, i) => ({
      id: sid,
      name: meta[sid]?.name ?? `Style ${i + 1}`,
      createdAt: meta[sid]?.createdAt ?? 0,
      // The first style's choices are the document plan's; the shown one's are the plan's own fields.
      look: sid === st ? null : i === 0 ? readLookCached(lookPlan(docPlan)) : (looks[sid] ?? emptyLook()),
    }));
    // Keep the previous view's style list when nothing in it changed.
    const old = was?.styles;
    const same =
      old?.length === styles.length &&
      was?.activeStyleId === st &&
      styles.every((x, i) => old[i].id === x.id && old[i].name === x.name && old[i].createdAt === x.createdAt && (x.look === null ? old[i].look === null : old[i].look === x.look));
    shownStyles.set(id, { styles: same ? old : styles, activeStyleId: st });
  }
  const plan = shownPlan.get(active) ?? {};

  let options: LayoutOption[] | undefined;
  if (explicit) {
    const built = ids.map((id) => {
      const meta = doc.optionMeta[id] ?? { name: 'Option', createdAt: 0 };
      const sty = shownStyles.get(id);
      return {
        id,
        name: meta.name,
        createdAt: meta.createdAt,
        plan: id === active ? null : (shownPlan.get(id) as OptionPlan | undefined),
        ...(sty ? { styles: sty.styles, activeStyleId: sty.activeStyleId } : {}),
      };
    });
    const old = prev?.options;
    const same =
      old?.length === built.length &&
      built.every((o, i) => {
        const q = old[i];
        return (
          q.id === o.id &&
          q.name === o.name &&
          q.createdAt === o.createdAt &&
          (o.plan === null ? q.plan === null : q.plan === o.plan) &&
          q.styles === o.styles &&
          (q.activeStyleId ?? undefined) === (o.activeStyleId ?? undefined)
        );
      });
    options = same ? old : built.map((o) => ({ ...o, plan: o.plan === null ? null : o.plan === undefined ? fullPlan(undefined) : o.plan }));
  }

  const value = (k: string): unknown => {
    if (PLAN_KEY_SET.has(k)) {
      const v = (plan as Record<string, unknown>)[k];
      return v === undefined && (CORE_PLAN_KEYS as readonly string[]).includes(k) ? {} : v;
    }
    if (k === 'options') return options;
    if (k === 'activeOptionId') return explicit ? active : (prev?.activeOptionId ?? undefined);
    return doc[k];
  };
  const keys = [...(prev ? Object.keys(prev) : [])];
  for (const k of [...Object.keys(doc), ...CORE_PLAN_KEYS, ...PLAN_KEYS, 'options', 'activeOptionId']) {
    if (DOC_KEYS.has(k) || keys.includes(k)) continue;
    keys.push(k);
  }
  const out: Record<string, unknown> = {};
  for (const k of keys) {
    const v = value(k);
    if (v !== undefined) out[k] = v;
  }
  return out as unknown as Project;
}

/**
 * Plan collections a shared document lacks, as `optionId/key`: a document shared before a plan key existed (such
 * as `measurements`) has none for it. A room applies an op only where its parent exists, so an op inside a
 * missing collection would be dropped; `liftMissingPlanKeys` turns such ops into one that creates the collection.
 */
export function missingPlanKeys(doc: ProjectDoc): string[] {
  const out: string[] = [];
  for (const [id, plan] of Object.entries(doc.plans ?? {}))
    for (const k of PLAN_KEYS) if ((plan as Record<string, unknown> | undefined)?.[k] === undefined) out.push(`${id}/${k}`);
  return out;
}

/**
 * Ops to send to a room whose document lacks the collections in `missing`: every op inside one of them becomes a
 * single op setting the whole collection to its value in `current` (the document after the change). Lifted
 * collections leave `missing` (they exist from then on).
 */
export function liftMissingPlanKeys(ops: Op[], missing: Set<string>, current: ProjectDoc): Op[] {
  if (!missing.size) return ops;
  const out: Op[] = [];
  const lifted = new Set<string>();
  for (const op of ops) {
    const p = op.path;
    const key = p[0] === 'plans' && p.length >= 4 ? `${p[1]}/${p[2]}` : null;
    if (!key || (!missing.has(key) && !lifted.has(key))) {
      out.push(op);
      continue;
    }
    if (lifted.has(key)) continue;
    lifted.add(key);
    missing.delete(key);
    const value = (current.plans?.[p[1]] as Record<string, unknown> | undefined)?.[p[2]];
    out.push({ path: p.slice(0, 3), value: value ?? {} });
  }
  return out;
}

/** Notes plan collections that ops (someone else's, or the room's echo) create, so they are no longer missing. */
export function notePlanKeys(ops: { path: string[]; value?: unknown }[], missing: Set<string>): void {
  if (!missing.size) return;
  for (const op of ops) {
    const p = op.path;
    if (p[0] !== 'plans' || op.value === undefined) continue;
    if (p.length === 3) missing.delete(`${p[1]}/${p[2]}`);
    else if (p.length === 2 && op.value && typeof op.value === 'object')
      for (const k of Object.keys(op.value as object)) missing.delete(`${p[1]}/${k}`);
  }
}

/** The document changes between two views (which option each shows does not count). */
export const diffProjects = (a: Project, b: Project): Op[] => diff(toDoc(a), toDoc(b));

/** True when the ops change any option's plan, the option list or a style (not only shared fields). */
export const touchesPlans = (ops: Op[]): boolean =>
  ops.some((o) => o.path[0] === 'plans' || o.path[0] === 'optionOrder' || o.path[0] === 'styleLooks' || o.path[0] === 'styleOrder');

/** Document fields a file edit never carries over (bookkeeping, not content). */
const MERGE_SKIP = new Set(['updatedAt']);

/**
 * Three-way merge of an edited copy (a project file someone changed) into the current version: only what changed
 * from `base` (the version that copy started from) to `edited` is applied, so newer changes in `current` that the
 * copy never saw stay. The edit wins where both changed the same property. Null when the copy changed nothing.
 */
export function mergeEdits(base: Project, edited: Project, current: Project): Project | null {
  const ops = diffProjects(base, edited).filter((o) => !MERGE_SKIP.has(o.path[0]));
  if (!ops.length) return null;
  const { doc } = applyOps(toDoc(current), ops, 'force');
  return fromDoc(doc, viewedOption(current), current);
}
