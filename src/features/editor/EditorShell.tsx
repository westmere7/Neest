import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toUi } from '@/components/uiScale';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRightToLine,
  Box,
  Check,
  Cloud,
  Columns2,
  DoorOpen,
  Download,
  Eye,
  EyeOff,
  Footprints,
  Grid2x2,
  Grid3x3,
  Hand,
  LayoutDashboard,
  Layers,
  LibraryBig,
  Loader2,
  Magnet,
  MessageSquareText,
  Maximize,
  Minus,
  MousePointer2,
  Plus,
  Redo2,
  Ruler,
  Save,
  Scissors,
  Settings2,
  SlidersHorizontal,
  Sofa,
  Spline,
  Square,
  Undo2,
  Waypoints,
  ChevronDown,
  Zap,
} from 'lucide-react';
import { ServicesPanel } from '@/features/services/ServicesPanel';
import { toggleServicesMode } from '@/features/services/actions';
import { NotesPanel } from '@/features/callouts/NotesPanel';
import { ShapeEditPanel } from '@/features/shape-edit/ShapeEditPanel';
import { exitShapeEdit } from '@/features/shape-edit/actions';
import { setNotesMode, toggleNotesMode } from '@/features/callouts/actions';
import { useProjectStore } from '@/state/projectStore';
import { ViewButtons } from '@/features/scene-3d/ViewsRail';
import { useEditorStore, type PlanMode, type ToolId, type Workspace } from '@/state/editorStore';
import { IsolationBanner } from './IsolationBanner';
import { toast, useDialogStore } from '@/state/uiStores';
import { derivePlan } from '@/domain/geometry/derive';
import { formatLength } from '@/domain/model/units';
import { Button, IconButton, Segmented, Toggle } from '@/components/ui';
import { HouseLightToggle } from '@/components/HouseLightToggle';
import { useIsMobile } from '@/components/hooks';
import { Logo } from '@/components/Logo';
import { navigate } from '@/app/App';
import { PlanCanvas } from '@/features/plan-2d/PlanCanvas';
import { LibraryPanel } from '@/features/library/LibraryPanel';
import { Inspector, projectPanelShown } from './Inspector';
import { MaterialPanel } from '@/features/materials/MaterialPanel';
import { LayersPanel } from './LayersPanel';
import { EditorDialogs } from './EditorDialogs';
import { OptionSwitcher } from './OptionSwitcher';
import { StyleSwitcher } from './StyleSwitcher';
import { useEditorShortcuts } from './useShortcuts';
import { useItemClipboard } from './clipboard';
import { useSaveStore } from '../projects/projectService';
import { saveWithFeedback, teamSaveState } from './save';
import { LiveButton } from '@/sync/LiveUI';
import { useLiveStore } from '@/sync/live';
import { preloadExport } from './EditorDialogs';
import { describeSelection } from './actions';
import { useDropAsset } from '@/features/library/useDropAsset';
import './editor.css';
import { SceneLoading } from '@/features/scene-3d/SceneLoading';

const Scene3DView = lazy(() => import('@/features/scene-3d/Scene3DView'));

export function EditorShell() {
  const workspace = useEditorStore((s) => s.workspace);
  const chromeHidden = useEditorStore((s) => s.chromeHidden);
  const libraryOpen = useEditorStore((s) => s.libraryOpen);
  const libraryWidth = useEditorStore((s) => s.libraryWidth);
  const layersOpen = useEditorStore((s) => s.layersPanelOpen);
  const readOnly = useProjectStore((s) => s.readOnly);
  const servicesMode = useEditorStore((s) => s.servicesMode);
  const notesMode = useEditorStore((s) => s.notesMode);
  const shaping = useEditorStore((s) => !!s.shapeEdit);
  const isMobile = useIsMobile();
  useEditorShortcuts(isMobile);
  // Ctrl+C / Ctrl+X / Ctrl+V of items, through the system clipboard (other tabs and projects too).
  useItemClipboard();
  // The shape editor is a desktop tool.
  useEffect(() => {
    if (isMobile && shaping) exitShapeEdit();
  }, [isMobile, shaping]);
  useDropAsset();

  // Split view and drafting tools are desktop-only.
  useEffect(() => {
    if (isMobile) {
      const ed = useEditorStore.getState();
      if (ed.workspace === 'split') ed.set({ workspace: 'plan' });
      if (!['select', 'pan', 'place'].includes(ed.tool)) ed.setTool('select');
      ed.set({ libraryOpen: false });
    }
    // Mobile pickers open inline under their slot row; desktop uses the side panel.
    useEditorStore.getState().set({ materialPicker: null });
  }, [isMobile]);

  // Warm the export code in the background so the Export panel opens fully populated.
  useEffect(() => {
    const t = setTimeout(preloadExport, 2500);
    return () => clearTimeout(t);
  }, []);

  const showPlan = workspace === 'plan' || workspace === 'split';
  const show3d = workspace === '3d' || workspace === 'split' || workspace === 'walk';
  // Once opened, the 3D view stays mounted (hidden and paused) on desktop, so coming back is instant
  // instead of rebuilding the scene and re-uploading every texture to a new WebGL context. Phones
  // drop it to free GPU memory.
  const [kept3d, setKept3d] = useState(false);
  useEffect(() => {
    if (show3d) setKept3d(true);
  }, [show3d]);
  const mount3d = show3d || (kept3d && !isMobile);

  return (
    <div
      className={`editor ws-${workspace}${chromeHidden ? ' chrome-hidden' : ''}${isMobile ? ' is-mobile' : ''}${servicesMode ? ' services-on' : ''}${notesMode ? ' notes-on' : ''}${shaping ? ' shape-on' : ''}`}
      style={
        {
          '--lib-offset': !isMobile && workspace === '3d' && !notesMode && !shaping && (servicesMode || libraryOpen) ? `${servicesMode ? 308 : libraryWidth + 8}px` : '0px',
          '--rail-offset': !isMobile && workspace === '3d' ? 'calc(var(--rail-w) + 18px)' : '0px',
        } as React.CSSProperties
      }
    >
      <div className="workspace">
        {showPlan && (
          <div className="pane pane-plan">
            <PlanCanvas />
          </div>
        )}
        {mount3d && (
          <div className={`pane pane-3d${show3d ? '' : ' pane-hidden'}`} aria-hidden={show3d ? undefined : true}>
            <Suspense fallback={<SceneLoading stage="code" />}>
              <Scene3DView mode={workspace === 'walk' ? 'walk' : 'orbit'} active={show3d} />
            </Suspense>
          </div>
        )}
      </div>
      {!chromeHidden && (
        <>
          <TopBar isMobile={isMobile} />
          {!isMobile && !shaping && (showPlan || workspace === '3d') && <ToolRail in3d={workspace === '3d'} />}
          {!notesMode && !shaping && (servicesMode && !isMobile && workspace !== 'walk' ? <ServicesPanel /> : libraryOpen && workspace !== 'walk' && <LibraryPanel isMobile={isMobile} />)}
          {/* In Comments mode, NotesPanel replaces the right-side Inspector & panels; in the shape editor, its panel does. */}
          {shaping && !isMobile ? (
            <ShapeEditPanel />
          ) : notesMode && !isMobile && workspace !== 'walk' ? (
            <NotesPanel />
          ) : (
            <>
              <Inspector isMobile={isMobile} />
              {/* View only: these panels show everything, their fields and buttons are off. */}
              <fieldset className="view-only-lock" disabled={readOnly}>
                {workspace !== 'walk' && !isMobile && <MaterialPanel />}
                {layersOpen && !isMobile && <LayersPanel />}
              </fieldset>
            </>
          )}
          {/* Bottom right: zoom, grid and snapping in the plan; views and snapping in the 3D view (desktop). */}
          {!shaping && (showPlan || (workspace === '3d' && !isMobile)) && <CanvasControls in3d={workspace === '3d'} />}
          {!shaping && <IsolationBanner />}
          {!isMobile && <StatusBar />}
          {isMobile && <MobileBar />}
        </>
      )}
      {chromeHidden && (
        <button
          type="button"
          className="restore-ui"
          onClick={() => useEditorStore.getState().set({ chromeHidden: false })}
        >
          Show interface <kbd>Tab</kbd>
        </button>
      )}
      <EditorDialogs />
    </div>
  );
}

function SaveIndicator() {
  const shared = useLiveStore((s) => !!s.room);
  return shared ? <TeamSaveIndicator /> : <FileSaveIndicator />;
}

/** A shared project: saved on the team server as it is edited. */
function TeamSaveIndicator() {
  const status = useLiveStore((s) => s.status);
  const pending = useLiveStore((s) => s.pending);
  const error = useLiveStore((s) => s.error);
  const team = teamSaveState({ status, pending, error });
  return (
    <span
      className={`save-indicator state-${team.ok ? 'saved' : 'error'}`}
      role="status"
      aria-live="polite"
      title={team.detail ? `${team.label} · ${team.detail}` : team.label}
      data-testid="save-indicator"
    >
      {pending > 0 && status === 'live' ? <Loader2 size={13} className="spin" /> : team.ok ? <Check size={13} /> : <AlertTriangle size={13} />}
      {/* Icon only on screen; the words are in the tooltip and read out by screen readers. */}
      <span className="save-label sr-only">{team.label}</span>
    </span>
  );
}

function FileSaveIndicator() {
  const { state, lastSavedAt, error, repo } = useSaveStore();
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, []);
  const time = lastSavedAt
    ? new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;
  const label =
    state === 'saving' || state === 'pending'
      ? 'Saving…'
      : state === 'error'
        ? 'Save failed'
        : time
          ? `Saved locally ${time}`
          : 'Saved locally';
  const repoLabel =
    repo === 'saved'
      ? ' · saved to file'
      : repo === 'unsaved'
        ? ' · not saved to file'
        : repo === 'saving'
          ? ' · saving file'
          : repo === 'error'
            ? ' · file save failed'
            : '';
  return (
    <span
      className={`save-indicator state-${state}`}
      role="status"
      aria-live="polite"
      title={`${label}${repoLabel}. ${
        state === 'error'
          ? `Changes could not be saved: ${error}. Export a .neest file to keep a copy.`
          : repo === 'off'
            ? 'Projects are stored in this browser.'
            : repo === 'saved'
              ? 'Kept in this browser as you work; the project file in the repo folder holds this version.'
              : 'Kept in this browser as you work; press Save (Ctrl+S) to write the project file in the repo folder.'
      }`}
      data-testid="save-indicator"
    >
      {state === 'saving' || state === 'pending' ? (
        <Loader2 size={13} className="spin" />
      ) : state === 'error' ? (
        <AlertTriangle size={13} />
      ) : (
        <Check size={13} />
      )}
      <span className="save-label sr-only">
        {label}
        {repoLabel}
      </span>
    </span>
  );
}

/**
 * View only (how projects open; new ones open for editing): a badge with Edit, which reopens the project for editing; a note when
 * something tries to change it.
 */
function ViewOnlyBadge() {
  const readOnly = useProjectStore((s) => s.readOnly);
  const refusedAt = useProjectStore((s) => s.refusedAt);
  const id = useProjectStore((s) => s.project?.id);
  useEffect(() => {
    if (refusedAt) toast.info('View only', 'This project is open view-only. Press Edit at the top to change it.');
  }, [refusedAt]);
  if (!readOnly || !id) return null;
  return (
    <span className="view-only-badge" data-testid="view-only" title="Opened view-only: nothing can be changed until you press Edit">
      <Eye size={13} aria-label="View only" /> <span className="view-only-label">View only</span>
      <Button size="sm" onClick={() => navigate(`/p/${id}`)} data-testid="view-only-edit">
        Edit
      </Button>
    </span>
  );
}

/** Save: writes the project file (work is kept in this browser as you go). A dot marks unsaved changes. */
function SaveButton() {
  const repo = useSaveStore((s) => s.repo);
  const shared = useLiveStore((s) => !!s.room);
  const unsaved = !shared && (repo === 'unsaved' || repo === 'error');
  return (
    <IconButton
      label={
        shared
          ? 'Shared with the team: saved as you edit'
          : repo === 'off'
            ? 'Save in this browser'
            : unsaved
              ? 'Save to the project file'
              : 'Saved to the project file'
      }
      shortcut="Ctrl+S"
      className={`save-btn${unsaved ? ' unsaved' : ''}`}
      disabled={repo === 'saving'}
      onClick={() => void saveWithFeedback()}
      data-testid="save"
    >
      <Save size={17} />
    </IconButton>
  );
}

function ProjectName() {
  const name = useProjectStore((s) => s.project!.name);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  useEffect(() => setValue(name), [name]);
  const commit = () => {
    setEditing(false);
    const v = value.trim();
    if (v && v !== name)
      useProjectStore.getState().execute('Rename project', (d) => {
        d.name = v;
      });
    else setValue(name);
  };
  return editing ? (
    <input
      className="input project-name-input"
      value={value}
      autoFocus
      maxLength={120}
      aria-label="Project name"
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') {
          setValue(name);
          setEditing(false);
        }
      }}
    />
  ) : (
    <button type="button" className="project-name" onClick={() => setEditing(true)} title="Rename project">
      {name}
    </button>
  );
}

const VIEW_OPTIONS: { value: string; label: string; title: string; mobile: boolean }[] = [
  { value: 'plan:draft', label: 'Outline', title: 'Technical outline plan (1)', mobile: true },
  { value: 'plan:furnished', label: '2D', title: '2D colour plan (2)', mobile: true },
  { value: '3d', label: '3D', title: '3D view (4)', mobile: true },
  { value: 'split', label: 'Split', title: '2D + 3D side by side (5)', mobile: false },
  { value: 'walk', label: 'Walk', title: 'First-person walkthrough', mobile: true },
];

function TopBar({ isMobile }: { isMobile: boolean }) {
  const canUndo = useProjectStore((s) => s.past.length > 0);
  const canRedo = useProjectStore((s) => s.future.length > 0);
  const undoLabel = useProjectStore((s) => s.past[s.past.length - 1]?.label);
  const redoLabel = useProjectStore((s) => s.future[0]?.label);
  const workspace = useEditorStore((s) => s.workspace);
  const planMode = useEditorStore((s) => s.planMode);
  const projectId = useProjectStore((s) => s.project!.id);
  const projectShown = useEditorStore(projectPanelShown);
  const layersOpen = useEditorStore((s) => s.layersPanelOpen);
  const notesMode = useEditorStore((s) => s.notesMode);
  const shaping = useEditorStore((s) => !!s.shapeEdit);
  const houseLighting = useEditorStore((s) => s.houseLighting);
  const show3d = workspace === '3d' || workspace === 'split' || workspace === 'walk';
  const open = useDialogStore((s) => s.open);
  const current = workspace === 'plan' ? `plan:${planMode}` : workspace;
  const setView = (v: string) => {
    const ed = useEditorStore.getState();
    if (v.startsWith('plan:')) ed.set({ workspace: 'plan', planMode: v.slice(5) as PlanMode });
    else ed.set({ workspace: v as Workspace });
  };
  return (
    <header className="topbar" data-testid="topbar">
      <div className="topbar-left">
        <div className="topbar-island floating">
          <IconButton label="All projects" onClick={() => navigate('/')} tooltipSide="bottom">
            <ArrowLeft size={17} />
          </IconButton>
          {!isMobile && <Logo size={22} />}
          <ProjectName />
          <ViewOnlyBadge />
          {!shaping && (
            // The style belongs to the option: one joined control, option › style.
            <div className="option-style-group" data-testid="option-style-group">
              <OptionSwitcher />
              <StyleSwitcher />
            </div>
          )}
          <SaveIndicator />
        </div>
      </div>
      <div className="topbar-center">
        {shaping ? (
          <div className="topbar-island floating shape-banner" data-testid="shape-banner">
            <span>Editing shape · other tools are off</span>
            <Button size="sm" variant="primary" onClick={exitShapeEdit}>
              Done
            </Button>
          </div>
        ) : (
        <div className="topbar-island floating">
          <Segmented
            label="View"
            value={current}
            onChange={setView}
            size="sm"
            options={VIEW_OPTIONS.filter((o) => !isMobile || o.mobile).map((o) => ({
              value: o.value,
              label: o.label,
              title: o.title,
              testId: `view-${o.value.replace(':', '-')}`,
            }))}
          />
        </div>
        )}
      </div>
      <div className="topbar-right">
        <div className="topbar-island floating">
          <LiveButton />
          <SaveButton />
          <IconButton
            label={undoLabel ? `Undo ${undoLabel.toLowerCase()}` : 'Undo'}
            shortcut="Ctrl+Z"
            disabled={!canUndo}
            onClick={() => useProjectStore.getState().undo()}
            data-testid="undo"
          >
            <Undo2 size={17} />
          </IconButton>
          <IconButton
            label={redoLabel ? `Redo ${redoLabel.toLowerCase()}` : 'Redo'}
            shortcut="Ctrl+Shift+Z"
            disabled={!canRedo}
            onClick={() => useProjectStore.getState().redo()}
            data-testid="redo"
          >
            <Redo2 size={17} />
          </IconButton>
        </div>
        {!shaping && (
        <div className="topbar-island floating">
          {!isMobile && (
            <IconButton
              label="Project overview"
              active={projectShown && !notesMode}
              onClick={() => {
                if (notesMode) setNotesMode(false);
                const ed = useEditorStore.getState();
                if (projectShown && !notesMode) return ed.set({ projectPanelOpen: false });
                // Bring it up even when a selection or a drawing tool's options hold its place.
                ed.set({ projectPanelOpen: true, selection: [] });
                if (ed.workspace !== 'walk' && !projectPanelShown(useEditorStore.getState()))
                  ed.setTool('select');
              }}
              data-testid="toggle-project-panel"
            >
              <LayoutDashboard size={17} />
            </IconButton>
          )}
          {!isMobile && (
            <IconButton
              label="Item layers"
              shortcut="Shift+L"
              active={layersOpen && !notesMode}
              onClick={() => {
                if (notesMode) setNotesMode(false);
                useEditorStore.getState().set({ layersPanelOpen: !layersOpen || notesMode });
              }}
              data-testid="toggle-layers-panel"
            >
              <Layers size={17} />
            </IconButton>
          )}
          {!isMobile && (
            <IconButton
              label="Comments & notes"
              shortcut="K"
              active={notesMode}
              onClick={toggleNotesMode}
              data-testid="toggle-notes-mode"
            >
              <MessageSquareText size={17} />
            </IconButton>
          )}
          {!isMobile && (
            <IconButton label="Project settings" onClick={() => open('settings')}>
              <Settings2 size={17} />
            </IconButton>
          )}
          <IconButton
            label="Export"
            shortcut="Ctrl+E"
            onClick={() => open('export')}
            onPointerEnter={preloadExport}
            onFocus={preloadExport}
            data-testid="open-export"
          >
            <Download size={17} />
          </IconButton>
          <IconButton label="Guest view" onClick={() => navigate(`/guest/${projectId}`)}>
            <Footprints size={17} />
          </IconButton>
          {!isMobile && (
            <IconButton
              label="Hide interface"
              shortcut="Tab"
              onClick={() => useEditorStore.getState().set({ chromeHidden: true })}
            >
              <EyeOff size={17} />
            </IconButton>
          )}
        </div>
        )}
        {show3d && (
          <div className="topbar-island floating">
            <HouseLightToggle
              mode={houseLighting}
              onChange={(next) => useEditorStore.getState().set({ houseLighting: next })}
            />
          </div>
        )}
      </div>
    </header>
  );
}

const NAV_TOOLS: { id: ToolId; label: string; key: string; icon: React.ReactNode }[] = [
  { id: 'select', label: 'Select & move', key: 'V', icon: <MousePointer2 size={18} /> },
  { id: 'pan', label: 'Pan', key: 'H', icon: <Hand size={18} /> },
];

const ACTION_TOOLS: { id: ToolId; label: string; key: string; icon: React.ReactNode }[] = [
  { id: 'wall', label: 'Wall', key: 'W', icon: <Waypoints size={18} /> },
  { id: 'curve', label: 'Curved wall', key: 'C', icon: <Spline size={18} /> },
  { id: 'room', label: 'Room (rectangle)', key: 'R', icon: <Square size={18} /> },
  { id: 'opening', label: 'Door & window', key: 'D', icon: <DoorOpen size={18} /> },
  { id: 'split', label: 'Split wall', key: 'S', icon: <Scissors size={18} /> },
  { id: 'extend', label: 'Extend / trim / join', key: 'E', icon: <ArrowRightToLine size={18} /> },
  { id: 'measure', label: 'Measure', key: 'M', icon: <Ruler size={18} /> },
  { id: 'callout', label: 'Note', key: 'K', icon: <MessageSquareText size={18} /> },
];

const TOOLS = [...NAV_TOOLS, ...ACTION_TOOLS];

function ToolRail({ in3d }: { in3d: boolean }) {
  const readOnly = useProjectStore((s) => s.readOnly);
  const tool = useEditorStore((s) => s.tool);
  const setTool = useEditorStore((s) => s.setTool);
  const libraryOpen = useEditorStore((s) => s.libraryOpen);
  const libraryTab = useEditorStore((s) => s.libraryTab);
  const buildGroup = useEditorStore((s) => s.buildGroup);
  const openingKind = useEditorStore((s) => s.openingKind);
  const viewPanelOpen = useEditorStore((s) => s.viewPanelOpen);
  const servicesMode = useEditorStore((s) => s.servicesMode);
  const notesMode = useEditorStore((s) => s.notesMode);
  const set = useEditorStore((s) => s.set);

  const inFurnitureLib = !notesMode && libraryOpen && (libraryTab === 'furniture' || libraryTab === 'structure' || libraryTab === 'materials');
  const inBuildGroup = (g: 'walls' | 'doors' | 'windows') =>
    !notesMode && libraryOpen && libraryTab === 'build' && buildGroup === g;

  return (
    <nav className="tool-rail" aria-label="Tools" data-testid="tool-rail">
      {/* Top hero: Library (Furniture & Materials); not in view-only (it places items) */}
      {!readOnly && (
      <div className="tool-rail-group floating tool-rail-hero" role="group" aria-label="Library">
        <IconButton
          label="Library"
          active={inFurnitureLib}
          tooltipSide="right"
          className="library-hero-btn"
          onClick={() => {
            // Opening the library leaves Comments & notes mode (it hides the library while on).
            if (notesMode) setNotesMode(false);
            // The Connections panel takes the library's place: the library leaves Connections.
            if (servicesMode) set({ servicesMode: false, libraryOpen: true, libraryTab: 'furniture' });
            else if (inFurnitureLib) set({ libraryOpen: false });
            else set({ libraryOpen: true, libraryTab: 'furniture' });
          }}
        >
          <Sofa size={19} />
        </IconButton>
      </div>
      )}

      {/* Group 2: Select & Pan */}
      <div className="tool-rail-group floating" role="group" aria-label="Selection and navigation">
        {NAV_TOOLS.map((t) => (
          <IconButton
            key={t.id}
            label={t.label}
            shortcut={t.key}
            active={tool === t.id}
            tooltipSide="right"
            onClick={() => {
              // Select is the normal editor again: it leaves Comments & notes mode (Pan keeps it).
              if (notesMode && t.id === 'select') setNotesMode(false);
              setTool(t.id);
            }}
            data-testid={`tool-${t.id}`}
          >
            {t.icon}
          </IconButton>
        ))}
      </div>

      {/* View only: of the action tools, only Measure */}
      {readOnly && (
        <div className="tool-rail-group floating" role="group" aria-label="Measure">
          <IconButton
            label="Measure"
            shortcut="M"
            active={tool === 'measure'}
            tooltipSide="right"
            className="rail-labeled-btn"
            onClick={() => setTool('measure')}
            data-testid="tool-measure"
          >
            <Ruler size={18} />
            <span className="rail-btn-label">Measure</span>
          </IconButton>
        </div>
      )}

      {/* Group 3: Build groups & Action tools */}
      {!readOnly && (
      <div className="tool-rail-group floating" role="group" aria-label="Build and action tools">
        <IconButton
          label="Walls"
          shortcut="W"
          active={inBuildGroup('walls') || tool === 'wall' || tool === 'curve' || tool === 'room'}
          tooltipSide="right"
          className="rail-labeled-btn"
          onClick={() => {
            const nextTool = tool === 'wall' || tool === 'curve' || tool === 'room' ? tool : 'wall';
            setTool(nextTool);
            set({
              libraryOpen: !inBuildGroup('walls'),
              libraryTab: 'build',
              buildGroup: 'walls',
            });
          }}
          data-testid="tool-wall"
        >
          <Waypoints size={18} />
          <span className="rail-btn-label">Walls</span>
        </IconButton>
        <IconButton
          label="Doors"
          shortcut="D"
          active={inBuildGroup('doors') || (tool === 'opening' && !openingKind.startsWith('window'))}
          tooltipSide="right"
          className="rail-labeled-btn"
          onClick={() => {
            setTool('opening');
            set({
              openingKind: openingKind.startsWith('window') ? 'door-single' : openingKind,
              libraryOpen: !inBuildGroup('doors'),
              libraryTab: 'build',
              buildGroup: 'doors',
            });
          }}
          data-testid="tool-opening"
        >
          <DoorOpen size={18} />
          <span className="rail-btn-label">Doors</span>
        </IconButton>
        <IconButton
          label="Windows"
          active={inBuildGroup('windows') || (tool === 'opening' && openingKind.startsWith('window'))}
          tooltipSide="right"
          className="rail-labeled-btn"
          onClick={() => {
            setTool('opening');
            set({
              openingKind: openingKind.startsWith('window') ? openingKind : 'window-single',
              libraryOpen: !inBuildGroup('windows'),
              libraryTab: 'build',
              buildGroup: 'windows',
            });
          }}
          data-testid="tool-windows"
        >
          <Grid2x2 size={18} />
          <span className="rail-btn-label">Windows</span>
        </IconButton>
        <span className="rail-sep" />
        <IconButton
          label="Split wall"
          shortcut="S"
          active={tool === 'split'}
          tooltipSide="right"
          className="rail-labeled-btn"
          onClick={() => setTool('split')}
          data-testid="tool-split"
        >
          <Scissors size={18} />
          <span className="rail-btn-label">Split</span>
        </IconButton>
        <IconButton
          label="Extend / trim / join walls"
          shortcut="E"
          active={tool === 'extend'}
          tooltipSide="right"
          className="rail-labeled-btn"
          onClick={() => setTool('extend')}
          data-testid="tool-extend"
        >
          <ArrowRightToLine size={18} />
          <span className="rail-btn-label">Extend</span>
        </IconButton>
        <IconButton
          label="Measure"
          shortcut="M"
          active={tool === 'measure'}
          tooltipSide="right"
          className="rail-labeled-btn"
          onClick={() => setTool('measure')}
          data-testid="tool-measure"
        >
          <Ruler size={18} />
          <span className="rail-btn-label">Measure</span>
        </IconButton>
        <IconButton
          label="Comments & notes"
          shortcut="K"
          active={notesMode || tool === 'callout'}
          tooltipSide="right"
          className="rail-labeled-btn"
          onClick={toggleNotesMode}
          data-testid="tool-callout"
        >
          <MessageSquareText size={18} />
          <span className="rail-btn-label">Notes</span>
        </IconButton>
      </div>
      )}

      {/* Connections: power & plumbing reference in an X-ray view ("services" in code and data) */}
      {!readOnly && (
      <div className="tool-rail-group floating" role="group" aria-label="Connections">
        <IconButton
          label="Connections (power & plumbing)"
          shortcut="U"
          active={servicesMode}
          tooltipSide="right"
          className="rail-labeled-btn rail-services-btn"
          onClick={toggleServicesMode}
          data-testid="tool-services"
        >
          <Zap size={18} />
          <span className="rail-btn-label">Connect</span>
        </IconButton>
      </div>
      )}

      {/* 3D only: shows or stashes the 3D view settings panel */}
      {in3d && (
        <div className="tool-rail-group floating" role="group" aria-label="3D view">
          <ViewRailButton open={viewPanelOpen} onToggle={() => set({ viewPanelOpen: !viewPanelOpen })} />
        </div>
      )}
    </nav>
  );
}

const QUALITIES = [
  ['draft', 'Draft'],
  ['balanced', 'Balanced'],
  ['high', 'High'],
  ['ultra', 'Ultra'],
] as const;

/** The 3D View button; the small chevron under it opens a quick quality switch beside it. */
function ViewRailButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const quality = useProjectStore((s) => s.project?.render.quality);
  const [menu, setMenu] = useState<{ left: number; top: number } | null>(null);
  const chevron = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  // Closes on a press anywhere else or Esc.
  useEffect(() => {
    if (!menu) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!pop.current?.contains(t) && !chevron.current?.contains(t)) setMenu(null);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(null);
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', esc);
    };
  }, [menu]);
  const toggleMenu = () => {
    if (menu) return setMenu(null);
    const r = chevron.current?.getBoundingClientRect();
    if (r) setMenu({ left: toUi(r.right + 10), top: toUi(r.top - 8) });
  };
  return (
    <div className="rail-view-quick">
      <IconButton
        label="3D view panel"
        shortcut="P"
        active={open}
        tooltipSide="right"
        className="rail-labeled-btn"
        onClick={onToggle}
        data-testid="toggle-view-panel"
      >
        <SlidersHorizontal size={18} />
        <span className="rail-btn-label">View</span>
      </IconButton>
      <button
        ref={chevron}
        type="button"
        className={`view-quick-toggle${menu ? ' open' : ''}`}
        aria-label="Render quality"
        aria-expanded={!!menu}
        title="Render quality"
        onClick={toggleMenu}
        data-testid="quality-toggle"
      >
        <ChevronDown size={12} strokeWidth={2.4} />
      </button>
      {menu &&
        quality &&
        createPortal(
          // In a portal, so it shows above the library and other panels.
          <div ref={pop} className="view-quick-pop floating" role="menu" aria-label="Render quality" data-testid="quality-quick" style={{ left: menu.left, top: menu.top }}>
            <span className="view-quick-title">Quality</span>
            {QUALITIES.map(([q, label]) => (
              <button
                key={q}
                type="button"
                role="menuitemradio"
                className={q === quality ? 'active' : ''}
                aria-checked={q === quality}
                onClick={() => {
                  useProjectStore.getState().execute('Change quality', (d) => void (d.render.quality = q));
                  setMenu(null);
                }}
              >
                {label}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}

/**
 * The canvas controls group at the bottom right. Plan: zoom, fit, grid and snapping. 3D view: the views
 * (Top and the saved views) and snapping (it applies to 3D drags and tools; the grid toggle is plan-only).
 */
function CanvasControls({ in3d = false }: { in3d?: boolean }) {
  const zoom = useEditorStore((s) => s.planCamera.zoom);
  const gridVisible = useEditorStore((s) => s.gridVisible);
  const snap = useEditorStore((s) => s.snap);
  const [snapOpen, setSnapOpen] = useState(false);
  const setZoom = (factor: number) => {
    const cam = useEditorStore.getState().planCamera;
    useEditorStore
      .getState()
      .set({ planCamera: { ...cam, zoom: Math.min(3000, Math.max(4, cam.zoom * factor)) } });
  };
  const anySnap = snap.grid || snap.geometry || snap.angle || snap.guides;
  return (
    <div className={`canvas-controls floating${in3d ? ' in3d' : ''}`} role="toolbar" aria-label="Canvas controls">
      {in3d ? (
        <ViewButtons />
      ) : (
        <>
      <IconButton label="Zoom out" onClick={() => setZoom(1 / 1.25)} tooltipSide="top">
        <Minus size={16} />
      </IconButton>
      <span className="zoom-readout num" title="Screen pixels per metre">
        {Math.round(zoom)}px/m
      </span>
      <IconButton label="Zoom in" onClick={() => setZoom(1.25)} tooltipSide="top">
        <Plus size={16} />
      </IconButton>
      <IconButton
        label="Fit plan"
        shortcut="F"
        onClick={() => useEditorStore.getState().requestFit()}
        tooltipSide="top"
      >
        <Maximize size={16} />
      </IconButton>
        </>
      )}
      <span className="tb-sep" />
      {!in3d && (
        <IconButton
          label="Grid"
          shortcut="G"
          active={gridVisible}
          onClick={() => useEditorStore.getState().set({ gridVisible: !gridVisible })}
          tooltipSide="top"
        >
          <Grid3x3 size={16} />
        </IconButton>
      )}
      <div className="popover-anchor">
        <IconButton
          label="Snapping"
          active={anySnap}
          onClick={() => setSnapOpen(!snapOpen)}
          tooltipSide="top"
          aria-expanded={snapOpen}
        >
          <Magnet size={16} />
        </IconButton>
        {snapOpen && (
          <div className="popover snap-popover" role="dialog" aria-label="Snapping options">
            {(
              [
                ['grid', 'Grid', 'Snap to grid spacing'],
                ['geometry', 'Endpoints & walls', 'Nodes, midpoints, wall lines'],
                ['angle', 'Angles', '0°, 45°, 90° while drawing'],
                ['guides', 'Alignment guides', 'Line up with existing corners'],
              ] as const
            ).map(([k, label, hint]) => (
              <Toggle
                key={k}
                label={label}
                hint={hint}
                checked={snap[k]}
                onChange={(v) => useEditorStore.getState().set({ snap: { ...snap, [k]: v } })}
              />
            ))}
            <GridSizeControl />
          </div>
        )}
      </div>
    </div>
  );
}

function GridSizeControl() {
  const settings = useProjectStore((s) => s.project!.settings);
  const options =
    settings.units === 'ft' || settings.units === 'in'
      ? [0.0254, 0.0508, 0.1524, 0.3048]
      : [0.01, 0.05, 0.1, 0.25, 0.5];
  return (
    <div className="field">
      <span className="field-label">Grid spacing</span>
      <Segmented
        label="Grid spacing"
        size="sm"
        value={String(settings.gridSize)}
        onChange={(v) =>
          useProjectStore.getState().execute('Change grid', (d) => {
            d.settings.gridSize = parseFloat(v);
          })
        }
        options={options.map((o) => ({
          value: String(o),
          label: formatLength(o, settings.units, 0).replace(' ', ''),
        }))}
      />
    </div>
  );
}

function StatusBar() {
  const tool = useEditorStore((s) => s.tool);
  const hint = useEditorStore((s) => s.hint);
  const snapLabel = useEditorStore((s) => s.snapLabel);
  const cursor = useEditorStore((s) => s.cursor);
  const selection = useEditorStore((s) => s.selection);
  const workspace = useEditorStore((s) => s.workspace);
  const shaping = useEditorStore((s) => !!s.shapeEdit);
  const project = useProjectStore((s) => s.project!);
  const derived = useMemo(() => derivePlan(project), [project]);
  const diagnostics = derived.diagnostics;
  const [showDiag, setShowDiag] = useState(false);
  const u = project.settings;
  const toolLabel = TOOLS.find((t) => t.id === tool)?.label ?? (tool === 'place' ? 'Place object' : tool);
  return (
    <footer className="status-bar floating" data-testid="status-bar">
      <span className="status-tool">
        {shaping
          ? '3D · Edit shape'
          : workspace === 'walk'
          ? 'Walkthrough'
          : workspace === '3d'
            ? tool === 'select'
              ? '3D · Select & move'
              : `3D · ${toolLabel}`
            : toolLabel}
      </span>
      <span className="status-hint">
        {shaping ? 'Click a part to pick it · arrows move it, cubes pull a side (Alt: free) · H hides it · Esc drops it, then leaves' : hint}
      </span>
      <span className="status-spacer" />
      {snapLabel && <span className="status-snap">⌖ {snapLabel}</span>}
      {cursor && workspace !== 'walk' && (
        <span className="status-coords num">
          x {formatLength(cursor.x, u.units, u.precision)} · y {formatLength(cursor.y, u.units, u.precision)}
        </span>
      )}
      <span className="status-sel">{describeSelection(project, selection)}</span>
      <div className="popover-anchor">
        <button
          type="button"
          className={`status-diag${diagnostics.length ? ' has' : ''}`}
          onClick={() => setShowDiag(!showDiag)}
          aria-expanded={showDiag}
          title="Geometry checks"
        >
          {diagnostics.length ? <AlertTriangle size={12} /> : <Check size={12} />}
          {diagnostics.length ? `${diagnostics.length} issue${diagnostics.length > 1 ? 's' : ''}` : 'Plan OK'}
        </button>
        {showDiag && (
          <div className="popover diag-popover" role="dialog" aria-label="Geometry issues">
            {diagnostics.length === 0 && <p className="field-hint">No geometry issues detected.</p>}
            {diagnostics.map((d) => (
              <button
                key={d.id}
                type="button"
                className="diag-item"
                onClick={() => {
                  const p = useProjectStore.getState().project!;
                  useEditorStore
                    .getState()
                    .setSelection(
                      d.entityIds
                        .map((id) =>
                          p.walls[id]
                            ? { kind: 'wall' as const, id }
                            : p.openings[id]
                              ? { kind: 'opening' as const, id }
                              : null,
                        )
                        .filter((x): x is { kind: 'wall' | 'opening'; id: string } => !!x),
                    );
                }}
              >
                <strong>{d.message}</strong>
                {d.hint && <span>{d.hint}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
      <span className="status-units">{u.units === 'ft' ? 'ft-in' : u.units}</span>
      <span className="status-local" title="No account needed — everything is stored in this browser">
        <Cloud size={12} /> Local
      </span>
    </footer>
  );
}

function MobileBar() {
  const readOnly = useProjectStore((s) => s.readOnly);
  const workspace = useEditorStore((s) => s.workspace);
  const tool = useEditorStore((s) => s.tool);
  const set = useEditorStore((s) => s.set);
  return (
    <nav className="mobile-bar floating" aria-label="Mobile tools">
      <button
        type="button"
        className={tool === 'select' && workspace !== 'walk' ? 'on' : ''}
        onClick={() => set({ tool: 'select', workspace: workspace === 'walk' ? '3d' : workspace })}
      >
        <MousePointer2 size={18} />
        <span>Select</span>
      </button>
      <button
        type="button"
        className={workspace === '3d' ? 'on' : ''}
        onClick={() => set({ workspace: workspace === '3d' ? 'plan' : '3d' })}
      >
        <Box size={18} />
        <span>{workspace === '3d' ? '2D' : '3D'}</span>
      </button>
      <button
        type="button"
        className={workspace === 'walk' ? 'on' : ''}
        onClick={() => set({ workspace: 'walk' })}
      >
        <Footprints size={18} />
        <span>Walk</span>
      </button>
      {!readOnly && (
      <button
        type="button"
        onClick={() =>
          set({
            libraryOpen: true,
            libraryTab: 'furniture',
            workspace: workspace === 'walk' ? 'plan' : workspace,
          })
        }
      >
        <LibraryBig size={18} />
        <span>Add</span>
      </button>
      )}
      <button type="button" onClick={() => useDialogStore.getState().open('mobile-info')}>
        <Columns2 size={18} />
        <span>Drafting</span>
      </button>
    </nav>
  );
}
