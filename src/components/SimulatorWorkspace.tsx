import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Copy,
  Eraser,
  PenTool,
  Play,
  RotateCcw,
  ShieldAlert,
  StickyNote,
  Trash2,
  Users,
} from 'lucide-react';
import {
  DisplaySnapshot,
  DockEdge,
  PostRideBehavior,
  SimulatedDisplayController,
} from '../engine/displayEngine';
import {
  ActivityZone,
  createDefaultParty,
  createDefaultZones,
  PartyFollower,
  TrailingCursorEngine,
  Vec2,
} from '../engine/partyCursorEngine';
import {
  createDefaultDisplayTopology,
  createSampleProcessTargets,
  KirbySpatialDualityArbiter,
  MirroredCastSession,
  SpatialAuditEntry,
} from '../engine/spatialDualityEngine';
import { KirbyCompanion } from './KirbyCompanion';
import { CanvasToolMode, SecondaryDisplayWindow } from './SecondaryDisplayWindow';

const INK_SWATCHES = [
  { label: 'Slate', hex: '#0F172A' },
  { label: 'Cobalt', hex: '#2563EB' },
  { label: 'Crimson', hex: '#DC2626' },
  { label: 'Emerald', hex: '#059669' },
];

export const SimulatorWorkspace: React.FC = () => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SimulatedDisplayController | null>(null);
  const partyEngineRef = useRef<TrailingCursorEngine | null>(null);
  const spatialArbiterRef = useRef<KirbySpatialDualityArbiter | null>(null);
  const rideInTimersRef = useRef<number[]>([]);

  const [viewport, setViewport] = useState({ width: 920, height: 610 });
  const [snapshot, setSnapshot] = useState<DisplaySnapshot | null>(null);
  const [zones, setZones] = useState<ActivityZone[]>(() => createDefaultZones(920, 610));
  const [followers, setFollowers] = useState<PartyFollower[]>([]);
  const [auditEntries, setAuditEntries] = useState<SpatialAuditEntry[]>([]);
  const [activeMirrors, setActiveMirrors] = useState<MirroredCastSession[]>([]);
  const [dualityNotice, setDualityNotice] = useState<string>(
    'Scan ready: 1 NULL orphan + 2 DEV_BOX pipelines detected'
  );

  // Kirby companion position on primary screen
  const [kirbyPos, setKirbyPos] = useState<Vec2>({ x: 340, y: 310 });
  const [kirbyTarget, setKirbyTarget] = useState<Vec2>({ x: 340, y: 310 });
  const kirbyPosRef = useRef<Vec2>({ x: 340, y: 310 });
  const kirbyTargetRef = useRef<Vec2>({ x: 340, y: 310 });
  const [kirbyFacingLeft, setKirbyFacingLeft] = useState(false);
  const [kirbyMoving, setKirbyMoving] = useState(false);

  // Controls state
  const [postRideBehavior, setPostRideBehavior] = useState<PostRideBehavior>('MODULATE_OFF_SCREEN');
  const [entryEdge, setEntryEdge] = useState<DockEdge>('RIGHT');
  const [activeTool, setActiveTool] = useState<CanvasToolMode>('PEN');
  const [inkColor, setInkColor] = useState<string>('#0F172A');
  const [noteDraft, setNoteDraft] = useState<string>('HUD checklist');
  const [clearSignal, setClearSignal] = useState(0);

  // Party engine parameters
  const [partyEnabled, setPartyEnabled] = useState(true);
  const [partySize, setPartySize] = useState(4);
  const [spacingPx, setSpacingPx] = useState(44);
  const [damping, setDamping] = useState(10);
  const [peelOffEnabled, setPeelOffEnabled] = useState(true);
  const [followPointer, setFollowPointer] = useState(true);

  // Real MainActivity uptime counter (proves non-superseding isolation)
  const [primaryUptimeSec, setPrimaryUptimeSec] = useState(0);
  const [lastLifecycleEvent, setLastLifecycleEvent] = useState(
    'Isolated secondary surface attached'
  );

  // Initialize controller & party engine once viewport is measured
  useEffect(() => {
    const el = stageRef.current;
    const width = el ? Math.max(520, el.clientWidth) : 920;
    const height = el ? Math.max(460, el.clientHeight) : 610;
    setViewport({ width, height });

    const initialZones = createDefaultZones(width, height);
    setZones(initialZones);

    const ctrl = new SimulatedDisplayController(
      { width, height },
      { width: 324, height: 256 },
      undefined,
      {
        onAttachSurface: (token) => {
          setLastLifecycleEvent(`Attached isolated surface ${token}`);
        },
        onDisposeSurface: (token) => {
          setLastLifecycleEvent(`Disposed ${token} (MainActivity untouched)`);
        },
      }
    );
    controllerRef.current = ctrl;
    setSnapshot(ctrl.getState());

    const startPos = { x: Math.round(width * 0.34), y: Math.round(height * 0.5) };
    kirbyPosRef.current = startPos;
    kirbyTargetRef.current = startPos;
    setKirbyPos(startPos);
    setKirbyTarget(startPos);

    const engine = new TrailingCursorEngine(
      startPos,
      createDefaultParty(4, startPos),
      { spacingPx: 44, damping: 10, peelOffEnabled: true },
      initialZones
    );
    partyEngineRef.current = engine;
    setFollowers([...engine.getFollowers()]);

    const arbiter = new KirbySpatialDualityArbiter(
      createDefaultDisplayTopology({ width, height }),
      createSampleProcessTargets()
    );
    spatialArbiterRef.current = arbiter;
    setAuditEntries(arbiter.scanAll());
    setActiveMirrors(arbiter.getActiveMirrors());

    return () => {
      rideInTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  // ResizeObserver for stage responsiveness
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width < 320 || rect.height < 300) return;
      const nextVp = { width: Math.round(rect.width), height: Math.round(rect.height) };
      setViewport(nextVp);
      const nextZones = createDefaultZones(nextVp.width, nextVp.height);
      setZones(nextZones);
      partyEngineRef.current?.setZones(nextZones);
      spatialArbiterRef.current?.updatePrimaryViewport(nextVp);
      if (controllerRef.current) {
        setSnapshot(controllerRef.current.updateViewport(nextVp));
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Keep engine config synced
  useEffect(() => {
    partyEngineRef.current?.updateConfig({
      spacingPx,
      damping,
      peelOffEnabled,
    });
  }, [spacingPx, damping, peelOffEnabled]);

  useEffect(() => {
    partyEngineRef.current?.setPartySize(partySize);
  }, [partySize]);

  // Real MainActivity uptime clock (never resets when secondary display is dismissed)
  useEffect(() => {
    const interval = window.setInterval(() => {
      setPrimaryUptimeSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Animation loop for Kirby smooth walk + TrailingCursorEngine 60fps physics
  useEffect(() => {
    let frameId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      const cur = kirbyPosRef.current;
      const tgt = kirbyTargetRef.current;
      const dx = tgt.x - cur.x;
      const dy = tgt.y - cur.y;
      const distance = Math.hypot(dx, dy);

      if (distance > 1.2) {
        const factor = 1 - Math.exp(-11 * dt);
        const next: Vec2 = { x: cur.x + dx * factor, y: cur.y + dy * factor };
        kirbyPosRef.current = next;
        setKirbyPos(next);
        if (Math.abs(dx) > 1.5) {
          setKirbyFacingLeft(dx < 0);
        }
        setKirbyMoving(distance > 4);
      } else {
        setKirbyMoving(false);
      }

      const engine = partyEngineRef.current;
      if (engine) {
        engine.setLeaderPosition(kirbyPosRef.current);
        const stepped = engine.step(dt);
        setFollowers([...stepped]);
      }

      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, []);

  const clearRideTimers = () => {
    rideInTimersRef.current.forEach((id) => window.clearTimeout(id));
    rideInTimersRef.current = [];
  };

  const handlePlayRideIn = () => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    clearRideTimers();

    // Stage 1: Park display off-screen with Kirby aboard
    setSnapshot(ctrl.beginRideInStage1Park(entryEdge));

    // Stage 2: Slide display smoothly onto the primary screen
    const t1 = window.setTimeout(() => {
      const arrived = ctrl.advanceRideInStage2Arrive();
      setSnapshot(arrived);
      // Sync Kirby's underlying position with display center while riding
      const center = {
        x: arrived.bounds.x + arrived.bounds.width / 2,
        y: arrived.bounds.y + arrived.bounds.height / 2,
      };
      kirbyPosRef.current = center;
      kirbyTargetRef.current = center;
      setKirbyPos(center);
      setKirbyTarget(center);
    }, 80);

    // Stage 3: Kirby steps out onto the primary screen
    const t2 = window.setTimeout(() => {
      const stepped = ctrl.advanceRideInStage3StepOff();
      setSnapshot(stepped);
      const stepTarget = {
        x: Math.max(90, Math.min(viewport.width - 120, stepped.bounds.x - 56)),
        y: Math.max(90, Math.min(viewport.height - 90, stepped.bounds.y + stepped.bounds.height * 0.55)),
      };
      kirbyTargetRef.current = stepTarget;
      setKirbyTarget(stepTarget);
    }, 760);

    // Stage 4: Display modulates off-screen, docks, or remains floating
    const t3 = window.setTimeout(() => {
      setSnapshot(ctrl.completeRideInStage4Settle(postRideBehavior));
    }, 1500);

    rideInTimersRef.current = [t1, t2, t3];
  };

  const handleSlideIn = () => {
    clearRideTimers();
    if (!controllerRef.current) return;
    setSnapshot(controllerRef.current.slideIn('DOCKED'));
  };

  const handleFloat = () => {
    clearRideTimers();
    if (!controllerRef.current) return;
    setSnapshot(controllerRef.current.slideIn('FLOATING'));
  };

  const handleSlideOut = () => {
    clearRideTimers();
    if (!controllerRef.current) return;
    setSnapshot(controllerRef.current.slideOut(entryEdge));
  };

  const handleDockEdge = (edge: DockEdge) => {
    clearRideTimers();
    setEntryEdge(edge);
    if (!controllerRef.current) return;
    setSnapshot(controllerRef.current.dockTo(edge));
  };

  const handleDismissIsolated = () => {
    clearRideTimers();
    if (!controllerRef.current) return;
    setSnapshot(controllerRef.current.dismissIsolatedDisplay());
  };

  const handleRestoreIsolated = () => {
    clearRideTimers();
    if (!controllerRef.current) return;
    setSnapshot(controllerRef.current.restoreIsolatedDisplay(true));
  };

  const handleDragDelta = useCallback((dx: number, dy: number) => {
    if (!controllerRef.current) return;
    setSnapshot(controllerRef.current.dragBy(dx, dy));
  }, []);

  const handleDragFinish = useCallback(() => {
    if (!controllerRef.current) return;
    setSnapshot(controllerRef.current.finishDrag(true));
  }, []);

  const handleResizeDelta = useCallback((dw: number, dh: number) => {
    if (!controllerRef.current) return;
    setSnapshot(controllerRef.current.resizeBy(dw, dh));
  }, []);

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!followPointer || snapshot?.companionRidingWindow) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(24, Math.min(rect.width - 24, e.clientX - rect.left));
    const y = Math.max(24, Math.min(rect.height - 24, e.clientY - rect.top));
    kirbyTargetRef.current = { x, y };
    setKirbyTarget({ x, y });
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (snapshot?.companionRidingWindow) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(24, Math.min(rect.width - 24, e.clientX - rect.left));
    const y = Math.max(24, Math.min(rect.height - 24, e.clientY - rect.top));
    kirbyTargetRef.current = { x, y };
    setKirbyTarget({ x, y });
  };

  const sendKirbyToZone = (zone: ActivityZone) => {
    if (snapshot?.companionRidingWindow) return;
    kirbyTargetRef.current = { ...zone.center };
    setKirbyTarget({ ...zone.center });
  };

  const activeQuestCount = followers.filter(
    (f) => f.state === 'PEELING_OFF' || f.state === 'RUNNING_ACTIVITY'
  ).length;

  const formatUptime = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0 bg-[#F8FAFC]">
      {/* Left Control Sidebar */}
      <aside className="w-full lg:w-[292px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 overflow-y-auto">
        <div className="p-5 space-y-6">
          {/* Section 1: Display Transitions & Ride-In */}
          <section className="space-y-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Secondary Display Controls
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Drive off-screen transitions, edge docking, and Kirby ride-in choreography.
              </p>
            </div>

            <button
              type="button"
              onClick={handlePlayRideIn}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Play Ride-In Sequence
            </button>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={handleSlideIn}
                className="px-2.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                Slide In
              </button>
              <button
                type="button"
                onClick={handleFloat}
                className="px-2.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                Float
              </button>
              <button
                type="button"
                onClick={handleSlideOut}
                className="px-2.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                Hide Off
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600">
                Dock & Entry Edge
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                {(['LEFT', 'RIGHT', 'BOTTOM'] as DockEdge[]).map((edge) => (
                  <button
                    key={edge}
                    type="button"
                    onClick={() => handleDockEdge(edge)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      entryEdge === edge
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {edge === 'LEFT' ? 'Left' : edge === 'RIGHT' ? 'Right' : 'Bottom'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600">
                After Kirby Steps Off
              </label>
              <select
                value={postRideBehavior}
                onChange={(e) => setPostRideBehavior(e.target.value as PostRideBehavior)}
                className="w-full px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              >
                <option value="MODULATE_OFF_SCREEN">Slide display off-screen</option>
                <option value="REMAIN_DOCKED">Remain docked on-screen</option>
                <option value="REMAIN_FLOATING">Remain floating centered</option>
              </select>
            </div>
          </section>

          <hr className="border-slate-200" />

          {/* Section 2: Interactive Surface Tools */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Display Canvas Tools
              </h2>
              <button
                type="button"
                onClick={() => setClearSignal((c) => c + 1)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setActiveTool('PEN')}
                className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTool === 'PEN'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                Draw
              </button>
              <button
                type="button"
                onClick={() => setActiveTool('NOTE')}
                className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTool === 'NOTE'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <StickyNote className="w-3.5 h-3.5" />
                Note
              </button>
              <button
                type="button"
                onClick={() => setActiveTool('ERASER')}
                className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTool === 'ERASER'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                Erase
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-600">Ink Color</span>
              <div className="flex items-center gap-2">
                {INK_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    aria-label={`Select ${swatch.label} ink`}
                    onClick={() => setInkColor(swatch.hex)}
                    style={{ backgroundColor: swatch.hex }}
                    className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                      inkColor === swatch.hex
                        ? 'ring-2 ring-offset-2 ring-blue-600 scale-105'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>

            {activeTool === 'NOTE' && (
              <div className="space-y-1">
                <label className="block text-xs text-slate-600">
                  Note text (click inside display to place)
                </label>
                <input
                  type="text"
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  maxLength={42}
                  placeholder="Write note text..."
                  className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
            )}
          </section>

          <hr className="border-slate-200" />

          {/* Section 3: Trailing Cursor Party & Zone Peel-Off */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Party Trail & City Zones
              </h2>
              <button
                type="button"
                onClick={() => partyEngineRef.current?.recallAllToFormation()}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Recall
              </button>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-700">
              <label htmlFor="toggle-party" className="cursor-pointer">
                Show trailing party cursors
              </label>
              <input
                id="toggle-party"
                type="checkbox"
                checked={partyEnabled}
                onChange={(e) => setPartyEnabled(e.target.checked)}
                className="w-4 h-4 accent-blue-600 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-700">
              <label htmlFor="toggle-peel" className="cursor-pointer">
                Autonomous city-zone peel-off
              </label>
              <input
                id="toggle-peel"
                type="checkbox"
                checked={peelOffEnabled}
                onChange={(e) => setPeelOffEnabled(e.target.checked)}
                className="w-4 h-4 accent-blue-600 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-700">
              <label htmlFor="toggle-pointer" className="cursor-pointer">
                Kirby follows pointer hover
              </label>
              <input
                id="toggle-pointer"
                type="checkbox"
                checked={followPointer}
                onChange={(e) => setFollowPointer(e.target.checked)}
                className="w-4 h-4 accent-blue-600 cursor-pointer"
              />
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">Party Size</span>
                <span className="font-mono text-slate-900 tabular-nums">{partySize}</span>
              </div>
              <input
                type="range"
                min={1}
                max={5}
                value={partySize}
                onChange={(e) => setPartySize(Number(e.target.value))}
                className="w-full accent-blue-600"
              />

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">Trail Spacing</span>
                <span className="font-mono text-slate-900 tabular-nums">{spacingPx}px</span>
              </div>
              <input
                type="range"
                min={26}
                max={74}
                value={spacingPx}
                onChange={(e) => setSpacingPx(Number(e.target.value))}
                className="w-full accent-blue-600"
              />

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">Follow Damping</span>
                <span className="font-mono text-slate-900 tabular-nums">{damping.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={4}
                max={18}
                step={0.5}
                value={damping}
                onChange={(e) => setDamping(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>
          </section>

          <hr className="border-slate-200" />

          {/* Section 4: Non-Superseding Lifecycle Isolation */}
          <section className="space-y-2.5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Lifecycle Isolation
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Dispose only the secondary display token without tearing down MainActivity.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDismissIsolated}
                disabled={snapshot?.mode === 'DISMISSED'}
                className="px-3 py-2 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
              >
                Dismiss Display
              </button>
              <button
                type="button"
                onClick={handleRestoreIsolated}
                disabled={snapshot?.surfaceActive === true}
                className="px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
              >
                Restore Display
              </button>
            </div>
          </section>

          <hr className="border-slate-200" />

          {/* Section 5: Kirby Spatial Duality Protocol (REL-13) */}
          <section className="space-y-2.5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Kirby Spatial Duality (REL-13)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Inhale NULL-space orphans directly; freeze DEV_BOX origins &amp; cast non-intrusive live mirrors.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const arbiter = spatialArbiterRef.current;
                  if (!arbiter) return;
                  const rescued = arbiter.grabAllNullWindows();
                  setAuditEntries(arbiter.scanAll());
                  setDualityNotice(
                    rescued.length > 0
                      ? `[KIRBY_NULL_UNBOUND_GRAB] Inhaled ${rescued[0].handle} onto PRIMARY`
                      : 'No NULL/VOID orphans remaining'
                  );
                }}
                className="px-2.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Grab NULL Orphan
              </button>
              <button
                type="button"
                onClick={() => {
                  const arbiter = spatialArbiterRef.current;
                  if (!arbiter) return;
                  const mirror = arbiter.castDevBoxMirror('0x5A0194');
                  setActiveMirrors(arbiter.getActiveMirrors());
                  setAuditEntries(arbiter.scanAll());
                  setDualityNotice(
                    `[KIRBY_DEV_ORGANIZATIONAL_BOX_MIRROR] Cast ${mirror.mirrorTokenId} (origin frozen at x=${mirror.frozenOriginBounds.x})`
                  );
                }}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Mirror DEV_BOX
              </button>
              <button
                type="button"
                onClick={() => {
                  const arbiter = spatialArbiterRef.current;
                  if (!arbiter) return;
                  const res = arbiter.snatchWindow('0x5A0194', false);
                  setAuditEntries(arbiter.scanAll());
                  setDualityNotice(res.message);
                }}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                Test Snatch Guard
              </button>
              <button
                type="button"
                onClick={() => {
                  const arbiter = spatialArbiterRef.current;
                  if (!arbiter) return;
                  const summary = arbiter.spitAll();
                  setActiveMirrors(arbiter.getActiveMirrors());
                  setAuditEntries(arbiter.scanAll());
                  setDualityNotice(
                    `Spit restored ${summary.restoredWindowCount} window(s) & released ${summary.releasedMirrorCount} mirror(s)`
                  );
                }}
                className="px-2.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Spit / Rollback
              </button>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-[11px]">
              <div className="font-mono text-slate-700 leading-snug break-words">
                {dualityNotice}
              </div>
              <div className="divide-y divide-slate-200/70 pt-1">
                {auditEntries.map((entry) => (
                  <div key={entry.target.handle} className="py-1 flex items-center justify-between gap-2">
                    <span className="truncate text-slate-700" title={entry.target.title}>
                      <span className="font-mono text-slate-500">{entry.target.handle}</span>{' '}
                      {entry.target.title}
                    </span>
                    <span className="font-mono text-[10px] shrink-0 text-slate-600">
                      {entry.classifiedRole}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      </aside>

      {/* Main Interactive Android Viewport */}
      <div className="flex-1 flex flex-col min-w-0 p-4 lg:p-6 gap-4">
        {/* Contextual Instruction & Zone Quick-Jump Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-base font-semibold text-slate-900">
              Primary Android Host Viewport
            </h1>
            <p className="text-xs text-slate-500">
              Move pointer or click a zone to walk Kirby and watch trailing cursors peel off for mini-activities. Drag, resize, or draw directly on the secondary display.
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-xs text-slate-500 mr-1 hidden sm:inline">Walk to:</span>
            {zones.map((z) => (
              <button
                key={z.id}
                type="button"
                onClick={() => sendKirbyToZone(z)}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                {z.label}
              </button>
            ))}
          </div>
        </div>

        {/* Simulated Android Screen Canvas */}
        <div
          ref={stageRef}
          onPointerMove={handleStagePointerMove}
          onClick={handleStageClick}
          className="relative flex-1 min-h-[480px] rounded-2xl bg-[#0F172A] border border-slate-800 overflow-hidden shadow-inner select-none"
          style={{
            backgroundImage:
              'radial-gradient(rgba(148, 163, 184, 0.16) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        >
          {/* Primary MainActivity Host Bar (proves primary stays alive on dismissal) */}
          <div className="absolute top-3.5 left-4 z-10 flex items-center gap-3 text-xs text-slate-300 pointer-events-none">
            <span className="font-medium text-white">MainActivity</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="font-mono tabular-nums text-emerald-400">
              Session {formatUptime(primaryUptimeSec)}
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-400 hidden sm:inline">{lastLifecycleEvent}</span>
          </div>

          {/* Autonomous City / Town Activity Zones */}
          {zones.map((zone) => {
            const visitors = followers.filter(
              (f) =>
                f.assignedZoneId === zone.id &&
                (f.state === 'PEELING_OFF' || f.state === 'RUNNING_ACTIVITY')
            );
            return (
              <div
                key={zone.id}
                style={{
                  left: `${zone.center.x - zone.radius}px`,
                  top: `${zone.center.y - zone.radius}px`,
                  width: `${zone.radius * 2}px`,
                  height: `${zone.radius * 2}px`,
                  borderColor: visitors.length > 0 ? zone.accentHex : 'rgba(148, 163, 184, 0.28)',
                  backgroundColor:
                    visitors.length > 0
                      ? 'rgba(30, 41, 59, 0.72)'
                      : 'rgba(15, 23, 42, 0.48)',
                }}
                className="absolute rounded-full border border-dashed transition-colors duration-200 flex flex-col items-center justify-start pt-3 pointer-events-none"
              >
                <span className="text-[11px] font-medium text-slate-200 tracking-tight">
                  {zone.label}
                </span>
                <span className="text-[10px] text-slate-400 mt-0.5">
                  {visitors.length > 0
                    ? `${visitors.length} on quest`
                    : zone.activityTitle}
                </span>
              </div>
            );
          })}

          {/* Trailing Party Cursors & Windows Ghost Echoes */}
          {partyEnabled && (
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none z-10"
              aria-hidden="true"
            >
              {/* Soft formation ribbon connecting leader to following party members */}
              {followers
                .filter((f) => f.state === 'FOLLOWING')
                .map((member, idx, arr) => {
                  const prev = idx === 0 ? kirbyPos : arr[idx - 1].position;
                  return (
                    <line
                      key={`link-${member.id}`}
                      x1={prev.x}
                      y1={prev.y}
                      x2={member.position.x}
                      y2={member.position.y}
                      stroke="rgba(148, 163, 184, 0.22)"
                      strokeWidth="1.5"
                      strokeDasharray="4 4"
                    />
                  );
                })}

              {followers.map((member) => {
                const progress =
                  member.activityDurationSec > 0
                    ? Math.min(1, member.activityElapsedSec / member.activityDurationSec)
                    : 0;
                const ringRadius = 15;
                const circumference = 2 * Math.PI * ringRadius;
                const isRunning = member.state === 'RUNNING_ACTIVITY';

                return (
                  <g key={member.id}>
                    {/* Windows-style cursor ghost echo trail */}
                    {member.echoTrail.map((echo, echoIdx) => (
                      <path
                        key={`${member.id}-echo-${echoIdx}`}
                        d="M0 0 L0 15 L4.5 11.5 L8.5 17.5 L11 16 L7 10 L12.5 10 Z"
                        transform={`translate(${echo.x - 5}, ${echo.y - 6}) scale(${
                          0.92 - echoIdx * 0.1
                        })`}
                        fill={member.colorHex}
                        opacity={Math.max(0.08, 0.36 - echoIdx * 0.07)}
                      />
                    ))}

                    {/* Activity progress ring when running autonomous mini-activity */}
                    {isRunning && (
                      <circle
                        cx={member.position.x}
                        cy={member.position.y}
                        r={ringRadius}
                        fill="none"
                        stroke={member.colorHex}
                        strokeWidth="2.5"
                        strokeDasharray={circumference}
                        strokeDashoffset={circumference * (1 - progress)}
                        transform={`rotate(-90 ${member.position.x} ${member.position.y})`}
                      />
                    )}

                    {/* Cursor / Party Avatar Token */}
                    <g transform={`translate(${member.position.x}, ${member.position.y})`}>
                      <circle
                        cx="0"
                        cy="0"
                        r="11"
                        fill={member.colorHex}
                        stroke="#F8FAFC"
                        strokeWidth="1.75"
                      />
                      <path
                        d="M-3 -5 L-3 5 L0.5 2.5 L3.2 6.5 L5 5.3 L2.2 1.5 L6 1.5 Z"
                        fill="#FFFFFF"
                      />
                    </g>

                    {/* Party member name / active quest label */}
                    <text
                      x={member.position.x}
                      y={member.position.y - 19}
                      textAnchor="middle"
                      fill="#F8FAFC"
                      fontSize="10.5"
                      fontWeight="500"
                    >
                      {member.state === 'RUNNING_ACTIVITY' || member.state === 'PEELING_OFF'
                        ? `${member.name}: ${member.activityLabel}`
                        : member.state === 'REJOINING'
                          ? `${member.name} (rejoining)`
                          : member.name}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}

          {/* Kirby Companion on Primary Screen (hidden while riding inside the display window) */}
          {!snapshot?.companionRidingWindow && (
            <div
              style={{
                transform: `translate3d(${kirbyPos.x - 21}px, ${kirbyPos.y - 21}px, 0)`,
              }}
              className="absolute top-0 left-0 z-15 pointer-events-none flex flex-col items-center"
            >
              <KirbyCompanion
                size={42}
                facingLeft={kirbyFacingLeft}
                isMoving={kirbyMoving}
              />
              <span className="mt-0.5 text-[10px] font-medium text-pink-200 tracking-tight">
                Kirby
              </span>
            </div>
          )}

          {/* Dismissed Secondary Display Non-Superseding Notice */}
          {snapshot?.mode === 'DISMISSED' && (
            <div className="absolute bottom-5 right-5 z-20 max-w-xs p-4 rounded-xl bg-slate-900/95 border border-slate-700 text-slate-200 shadow-lg">
              <div className="text-xs font-semibold text-white">
                Secondary Display Disposed
              </div>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Isolated display token was released cleanly. Primary MainActivity and trailing party remain active.
              </p>
              <button
                type="button"
                onClick={handleRestoreIsolated}
                className="mt-3 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors cursor-pointer"
              >
                Restore Secondary Display
              </button>
            </div>
          )}

          {/* Active DEV_BOX Interactive Mirror Casts (REL-13) */}
          {activeMirrors.map((mirror) => (
            <div
              key={mirror.mirrorTokenId}
              style={{
                left: `${Math.max(16, Math.min(viewport.width - 280, mirror.projectedPrimaryBounds.x))}px`,
                top: `${mirror.projectedPrimaryBounds.y}px`,
                width: '264px',
              }}
              onClick={(e) => e.stopPropagation()}
              className="absolute z-15 rounded-xl bg-slate-900/95 border border-cyan-400/60 text-slate-100 shadow-xl p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono text-cyan-300">
                  {mirror.mirrorTokenId} · DEV_BOX MIRROR
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const arbiter = spatialArbiterRef.current;
                    if (!arbiter) return;
                    arbiter.releaseMirror(mirror.sourceHandle);
                    setActiveMirrors(arbiter.getActiveMirrors());
                    setDualityNotice(`Released mirror ${mirror.mirrorTokenId}; DEV_BOX origin still intact`);
                  }}
                  className="text-[10px] font-mono text-slate-400 hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="text-xs font-semibold text-white truncate">{mirror.title}</div>
              <div className="text-[11px] font-mono text-slate-400">
                Origin frozen @ ({mirror.frozenOriginBounds.x}, {mirror.frozenOriginBounds.y})
              </div>
            </div>
          ))}

          {/* Simulated Secondary Display Surface */}
          {snapshot && (
            <SecondaryDisplayWindow
              snapshot={snapshot}
              activeTool={activeTool}
              inkColor={inkColor}
              noteDraft={noteDraft}
              clearSignal={clearSignal}
              onDragDelta={handleDragDelta}
              onDragFinish={handleDragFinish}
              onResizeDelta={handleResizeDelta}
              onDock={() => handleDockEdge(entryEdge)}
              onSlideOut={handleSlideOut}
              onSlideIn={handleSlideIn}
              onDismissIsolated={handleDismissIsolated}
            />
          )}
        </div>

        {/* Clean Live State Strip (Real Engine State, Tabular Numerals, Zero-Pill Discipline) */}
        {snapshot && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs">
            <div>
              <span className="block text-slate-500">Display State</span>
              <span className="font-mono font-medium text-slate-900 tabular-nums mt-0.5 block">
                {snapshot.mode} · {snapshot.dockEdge}
              </span>
            </div>
            <div>
              <span className="block text-slate-500">Display Bounds</span>
              <span className="font-mono font-medium text-slate-900 tabular-nums mt-0.5 block">
                ({Math.round(snapshot.bounds.x)}, {Math.round(snapshot.bounds.y)}) ·{' '}
                {Math.round(snapshot.bounds.width)}×{Math.round(snapshot.bounds.height)}
              </span>
            </div>
            <div>
              <span className="block text-slate-500">Party Formation</span>
              <span className="font-mono font-medium text-slate-900 tabular-nums mt-0.5 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                {followers.length - activeQuestCount} following · {activeQuestCount} on quest
              </span>
            </div>
            <div>
              <span className="block text-slate-500">Isolation Token</span>
              <span className="font-mono font-medium text-slate-900 tabular-nums mt-0.5 block">
                {snapshot.surfaceTokenId ?? 'Disposed'} · Host Alive
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
