import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type { Measurement, Vec3 } from '@/domain/model/schema';
import { derivePlan } from '@/domain/geometry/derive';
import { snapPoint } from '@/domain/geometry/snapping';
import { findOppositeFace, wallFaceAt } from '@/domain/geometry/drafting';
import { formatLength } from '@/domain/model/units';
import { useProjectStore } from '@/state/projectStore';
import { useEditorStore } from '@/state/editorStore';
import { planKeyRouter } from '@/features/plan-2d/PlanCanvas';
import { addMeasure, deleteMeasure, measureText, useMeasures } from '@/features/measure/measures';
import { worldPerPixel } from './edit3d';

/**
 * The Measure tool in 3D: points are picked on the real surfaces (walls, items, floors, ceilings), so a
 * measurement can be horizontal, vertical or slanted. Snapping, nearest first: a corner or the middle of an
 * edge of the face under the pointer; then, once the first point is down, the vertical through it and the
 * two level axes (Shift forces the vertical and takes the height of what is under the pointer); then the
 * plan snaps on the floor; else the surface itself. The snap shows as a small ring with a dot on the exact
 * point and a chip naming it with its height. Saved measurements show while the tool is on, each with a ×.
 */

type SnapKind = 'vertex' | 'midpoint' | 'vertical' | 'axis-x' | 'axis-y' | 'plan' | 'surface' | 'floor';
interface Snap3 {
  /** three.js world point (y up). */
  p: THREE.Vector3;
  kind: SnapKind;
  label: string;
}

/** Screen distance (px) within which a corner, an edge middle or an axis takes the point. */
const SNAP_PX = 11;
const AXIS_COLOR: Record<string, string> = { vertical: '#12d14b', 'axis-x': '#ff2a1f', 'axis-y': '#1f74ff' };
const LINE = '#d0a650';
const HOT = '#2a8a78';
const SCENE_GROUPS = ['walls', 'openings', 'rooms', 'objects'];

/** World → plan point with height, to 0.1 mm (no float noise in saved files). */
const r4 = (v: number) => Math.round(v * 1e4) / 1e4;
const toVec3 = (p: THREE.Vector3): Vec3 => ({ x: r4(p.x), y: r4(p.z), z: r4(p.y) });
const toWorld = (p: Vec3) => new THREE.Vector3(p.x, p.z ?? 0, p.y);

function shown(o: THREE.Object3D | null): boolean {
  for (let c = o; c; c = c.parent) if (!c.visible) return false;
  return true;
}

/** What a hit is on, in words. */
function surfaceName(o: THREE.Object3D): string {
  for (let c: THREE.Object3D | null = o; c; c = c.parent) {
    if (c.userData?.kind === 'object') return 'Item';
    if (c.name === 'walls') return 'Wall';
    if (c.name === 'openings') return 'Door or window';
    if (c.name === 'rooms') return 'Floor or ceiling';
  }
  return 'Surface';
}

/** The hit face's corners in world space (instanced meshes included). */
function faceCorners(hit: THREE.Intersection): THREE.Vector3[] {
  const mesh = hit.object as THREE.Mesh;
  const pos = mesh.geometry?.getAttribute('position');
  if (!hit.face || !pos) return [];
  const m = new THREE.Matrix4();
  if ((mesh as THREE.InstancedMesh).isInstancedMesh && hit.instanceId !== undefined) {
    (mesh as THREE.InstancedMesh).getMatrixAt(hit.instanceId, m);
    m.premultiply(mesh.matrixWorld);
  } else m.copy(mesh.matrixWorld);
  return [hit.face.a, hit.face.b, hit.face.c].map((i) => new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m));
}

/** Closest point on the line `o + t·d` to a ray. */
function closestOnLine(ray: THREE.Ray, o: THREE.Vector3, d: THREE.Vector3): THREE.Vector3 {
  const w0 = ray.origin.clone().sub(o);
  const b = ray.direction.dot(d);
  const dd = ray.direction.dot(w0);
  const e = d.dot(w0);
  const den = 1 - b * b;
  const t = Math.abs(den) < 1e-9 ? e : (e - b * dd) / den;
  return o.clone().addScaledVector(d, t);
}

export function MeasureTool3D({ enabled }: { enabled: boolean }) {
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const tool = useEditorStore((s) => s.tool);
  const active = enabled && tool === 'measure';
  const measures = useMeasures();
  const hoverId = useEditorStore((s) => s.measureHover);
  const settings = useProjectStore((s) => s.project!.settings);
  const [a, setA] = useState<THREE.Vector3 | null>(null);
  const [cursor, setCursor] = useState<Snap3 | null>(null);
  const aRef = useRef<THREE.Vector3 | null>(null);
  const cursorRef = useRef<Snap3 | null>(null);
  aRef.current = a;
  cursorRef.current = cursor;

  useEffect(() => {
    if (!active) {
      setA(null);
      setCursor(null);
      return;
    }
    const el = gl.domElement;
    const raycaster = new THREE.Raycaster();
    const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const up = new THREE.Vector3(0, 1, 0);
    const f = (v: number) => {
      const s = useProjectStore.getState().project!.settings;
      return formatLength(v, s.units, s.precision);
    };

    const pick = (e: PointerEvent): Snap3 | null => {
      const rect = el.getBoundingClientRect();
      const mouse = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const ndc = new THREE.Vector2((mouse.x / rect.width) * 2 - 1, -(mouse.y / rect.height) * 2 + 1);
      const { camera, scene, size } = get();
      raycaster.setFromCamera(ndc, camera);
      const toScreen = (p: THREE.Vector3) => {
        const v = p.clone().project(camera);
        return { x: ((v.x + 1) / 2) * rect.width, y: ((1 - v.y) / 2) * rect.height, behind: v.z > 1 };
      };
      const px = (p: THREE.Vector3) => {
        const s = toScreen(p);
        return s.behind ? Infinity : Math.hypot(s.x - mouse.x, s.y - mouse.y);
      };
      const groups = SCENE_GROUPS.map((n) => scene.getObjectByName(n)).filter((x): x is THREE.Object3D => !!x);
      const hit = raycaster.intersectObjects(groups, true).find((h) => shown(h.object) && (h.object as THREE.Mesh).isMesh);
      const floorHit = new THREE.Vector3();
      const onFloor = raycaster.ray.intersectPlane(floor, floorHit);
      const hitPoint = hit?.point ?? (onFloor ? floorHit : null);
      const A = aRef.current;

      // Shift with a first point: straight up or down from it, at the height of what is under the pointer.
      if (A && e.shiftKey) {
        const p = hitPoint ? new THREE.Vector3(A.x, hitPoint.y, A.z) : closestOnLine(raycaster.ray, A, up);
        if (hit) {
          for (const c of faceCorners(hit)) if (px(c) <= SNAP_PX) p.y = c.y;
        }
        p.y = Math.max(0, p.y);
        return { p, kind: 'vertical', label: 'Vertical' };
      }

      // Corners and edge middles of the face under the pointer.
      if (hit) {
        const corners = faceCorners(hit);
        const mids = corners.map((c, i) => c.clone().add(corners[(i + 1) % corners.length]).multiplyScalar(0.5));
        let best: Snap3 | null = null;
        let bestD = SNAP_PX;
        for (const c of corners) {
          const d = px(c);
          if (d <= bestD) {
            bestD = d;
            best = { p: c, kind: 'vertex', label: 'Corner' };
          }
        }
        if (!best)
          for (const m of mids) {
            const d = px(m);
            if (d <= bestD) {
              bestD = d;
              best = { p: m, kind: 'midpoint', label: 'Midpoint' };
            }
          }
        if (best) {
          if (A && Math.hypot(best.p.x - A.x, best.p.z - A.z) < 0.005) best.label += ' · plumb';
          return best;
        }
      }

      // From the first point: its vertical and its two level axes.
      if (A) {
        const axes: [SnapKind, THREE.Vector3, string][] = [
          ['vertical', up, 'Vertical'],
          ['axis-x', new THREE.Vector3(1, 0, 0), 'Level, along X'],
          ['axis-y', new THREE.Vector3(0, 0, 1), 'Level, along Y'],
        ];
        for (const [kind, dir, label] of axes) {
          const p = closestOnLine(raycaster.ray, A, dir);
          if (px(p) > SNAP_PX) continue;
          // Never below the floor: the vertical stops there.
          if (p.y < 0) {
            if (kind !== 'vertical') continue;
            p.y = 0;
          }
          if (p.distanceTo(A) > 0.01) return { p, kind, label: kind === 'vertical' && p.y === 0 ? 'Vertical, to the floor' : label };
        }
      }

      if (!hitPoint) return null;
      // On the floor: the plan snaps (wall corners and faces, items, grid).
      if (hitPoint.y < 0.02) {
        const proj = useProjectStore.getState().project!;
        const ed = useEditorStore.getState();
        const wpp = worldPerPixel(camera, hitPoint, size.height);
        const r = snapPoint({ x: hitPoint.x, y: hitPoint.z }, { project: proj, network: derivePlan(proj).network, tol: wpp * 13, settings: ed.snap, gridSize: proj.settings.gridSize, edges: true });
        if (r.kind !== 'none') return { p: new THREE.Vector3(r.point.x, 0, r.point.y), kind: 'plan', label: r.label || 'Floor' };
        return { p: hitPoint.clone().setY(0), kind: 'floor', label: 'Floor' };
      }
      return { p: hitPoint.clone(), kind: 'surface', label: hit ? surfaceName(hit.object) : 'Surface' };
    };

    const onMove = (e: PointerEvent) => {
      const s = pick(e);
      setCursor(s);
      useEditorStore.getState().set({ cursor: s ? { x: s.p.x, y: s.p.z } : null, snapLabel: s ? `${s.label} · h ${f(s.p.y)}` : null });
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const s = pick(e);
      if (!s) return;
      const A = aRef.current;
      if (!A) {
        setA(s.p.clone());
        useEditorStore.getState().set({ hint: 'Click the second point. Move up or down a wall for a height (Shift keeps it vertical). Esc cancels.' });
        return;
      }
      if (A.distanceTo(s.p) > 1e-4) addMeasure(toVec3(A), toVec3(s.p));
      setA(null);
      useEditorStore.getState().set({ hint: HINT_3D });
    };
    const onLeave = () => {
      setCursor(null);
      useEditorStore.getState().set({ cursor: null });
    };

    const keys = (e: KeyboardEvent): boolean => {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      if ((e.key === 'Delete' || e.key === 'Backspace') && !aRef.current) {
        const id = useEditorStore.getState().measureHover;
        if (!id) return false;
        deleteMeasure(id);
        return true;
      }
      if (e.key.toLowerCase() !== 'f') return false;
      // F: clear distance from the wall face under the pointer to the opposite face, at this height.
      const c = cursorRef.current;
      if (!c) return false;
      const proj = useProjectStore.getState().project!;
      const network = derivePlan(proj).network;
      const r = snapPoint({ x: c.p.x, y: c.p.z }, { project: proj, network, tol: 0.06, settings: { grid: false, geometry: true, angle: false, guides: false }, gridSize: proj.settings.gridSize, edges: true });
      const face = r.kind === 'edge' && r.refId ? wallFaceAt(network, r.refId, r.point, 0.005) : null;
      if (!face) return false;
      const hit = findOppositeFace(network, face.point, face.normal);
      if (!hit) {
        useEditorStore.getState().set({ hint: 'No parallel wall face directly opposite this point.' });
        return true;
      }
      const h = r4(Math.max(0, c.p.y));
      addMeasure({ x: r4(face.point.x), y: r4(face.point.y), z: h }, { x: r4(hit.point.x), y: r4(hit.point.y), z: h });
      setA(null);
      useEditorStore.getState().set({ hint: `Clear distance: ${f(hit.distance)}. ${HINT_3D}` });
      return true;
    };
    const cancel = (): boolean => {
      if (aRef.current) {
        setA(null);
        useEditorStore.getState().set({ hint: HINT_3D });
        return true;
      }
      return false;
    };

    el.style.cursor = 'crosshair';
    useEditorStore.getState().set({ hint: HINT_3D });
    planKeyRouter.current = keys;
    planKeyRouter.cancel = cancel;
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerleave', onLeave);
      if (planKeyRouter.current === keys) planKeyRouter.current = null;
      if (planKeyRouter.cancel === cancel) planKeyRouter.cancel = null;
      el.style.cursor = '';
      useEditorStore.getState().set({ snapLabel: null, measureHover: null });
    };
  }, [active, gl, get]);

  if (!active) return null;
  const preview = a && cursor && a.distanceTo(cursor.p) > 1e-4 ? { a: toVec3(a), b: toVec3(cursor.p) } : null;
  const lockColor = cursor && AXIS_COLOR[cursor.kind];
  return (
    <group name="measure-3d">
      {measures.map((m) => (
        <SavedMeasure key={m.id} m={m} hot={m.id === hoverId} text={measureText(m, settings.units, settings.precision)} />
      ))}
      {a && <Html position={a} center zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}><div className="measure3d-dot start" /></Html>}
      {preview && (
        <>
          <Line3 a={a!} b={cursor!.p} color={lockColor || HOT} />
          <Html position={a!.clone().lerp(cursor!.p, 0.5)} center zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
            <div className="label3d accent">{measureText(preview, settings.units, settings.precision)}</div>
          </Html>
        </>
      )}
      {cursor && (
        <Html position={cursor.p} zIndexRange={[31, 0]} style={{ pointerEvents: 'none' }}>
          <div className={`measure3d-snap kind-${cursor.kind}`} style={lockColor ? ({ '--snap-color': lockColor } as React.CSSProperties) : undefined}>
            <span className="ring" />
            <span className="chip">
              {cursor.label} · h {formatLength(Math.max(0, cursor.p.y), settings.units, settings.precision)}
            </span>
          </div>
        </Html>
      )}
    </group>
  );
}

const HINT_3D =
  'Click two points on walls, items, floors or ceilings. Corners and edge middles snap; from the first point it locks to the vertical and level lines (Shift keeps it vertical). F on a wall: clear distance to the opposite wall at that height. Hover a measure and press Delete, or click its ×. Alt-drag to orbit.';

/** A straight line drawn over the scene. */
function Line3({ a, b, color }: { a: THREE.Vector3; b: THREE.Vector3; color: string }) {
  const line = useMemo(() => {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true }));
    l.renderOrder = 11;
    l.raycast = () => undefined;
    return l;
  }, [a, b, color]);
  useEffect(
    () => () => {
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
    },
    [line],
  );
  return <primitive object={line} />;
}

/** A saved measurement: its line, end dots and label with a × (hovering the label marks it for Delete). */
function SavedMeasure({ m, hot, text }: { m: Measurement; hot: boolean; text: string }) {
  const a = useMemo(() => toWorld(m.a), [m.a]);
  const b = useMemo(() => toWorld(m.b), [m.b]);
  const mid = useMemo(() => a.clone().lerp(b, 0.5), [a, b]);
  return (
    <group>
      <Line3 a={a} b={b} color={hot ? HOT : LINE} />
      {[a, b].map((p, i) => (
        <Html key={i} position={p} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className={`measure3d-dot${hot ? ' hot' : ''}`} />
        </Html>
      ))}
      <Html position={mid} center zIndexRange={[25, 0]}>
        <div
          className={`label3d measure3d-label${hot ? ' hot' : ''}`}
          data-testid="measure3d-label"
          onPointerEnter={() => useEditorStore.getState().set({ measureHover: m.id })}
          onPointerLeave={() => {
            if (useEditorStore.getState().measureHover === m.id) useEditorStore.getState().set({ measureHover: null });
          }}
        >
          {text}
          <button
            type="button"
            className="measure3d-del"
            aria-label={`Delete measurement ${text}`}
            title="Delete this measurement"
            data-testid="measure3d-delete"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              deleteMeasure(m.id);
            }}
          >
            ×
          </button>
        </div>
      </Html>
    </group>
  );
}
