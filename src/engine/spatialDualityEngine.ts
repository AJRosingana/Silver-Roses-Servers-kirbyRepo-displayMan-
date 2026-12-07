import { DisplayBounds, DisplayBoundsCalculator, ViewportSize } from './displayEngine';

/**
 * Kirby Spatial Duality Protocol (REL-13: "Ducks-in-a-Row Dev Boxes vs. Null-Space Grabs")
 *
 * Protocol Directive:
 * 1. NULL / VOID (Void/Phantom Coordinates outside all mapped physical/dev displays):
 *    Presume zero breakage. Inhale/relocate origin directly onto active primary human-input display
 *    (`[KIRBY_NULL_UNBOUND_GRAB]`).
 * 2. DEV_BOX / OTHER DISPLAYS (Secondary monitors, headless dummy plugs, touchless staging displays):
 *    Presume developer organizational box keeping ducks in a row. Moving origin breaks OBS/scrapers/docks!
 *    Refuse unforced Snatch (`[SAFETY INTERCEPT]`), freeze origin coordinates intact, and cast an
 *    interactive live mirror onto the primary user-facing display (`[KIRBY_DEV_ORGANIZATIONAL_BOX_MIRROR]`).
 * 3. PRIMARY (Active human-input viewport):
 *    Already within active human reach (`[KIRBY_USER_FACING_NATIVE]`).
 */

export type KirbyDisplayRole = 'PRIMARY' | 'DEV_BOX' | 'NULL';

export type KirbyDualityDirective =
  | '[KIRBY_USER_FACING_NATIVE]'
  | '[KIRBY_NULL_UNBOUND_GRAB]'
  | '[KIRBY_DEV_ORGANIZATIONAL_BOX_MIRROR]';

export interface SpatialDisplayDescriptor {
  id: string;
  deviceName: string;
  bounds: DisplayBounds;
  hasHumanInputDriver: boolean;
  role: 'PRIMARY' | 'DEV_BOX';
}

export interface ProcessWindowTarget {
  handle: string;
  pid: number;
  processName: string;
  title: string;
  originBounds: DisplayBounds;
}

export interface SpatialAuditEntry {
  target: ProcessWindowTarget;
  classifiedRole: KirbyDisplayRole;
  matchedDisplayId: string | null;
  directive: KirbyDualityDirective;
  presumption: string;
}

export interface MirroredCastSession {
  mirrorTokenId: string;
  sourceHandle: string;
  title: string;
  frozenOriginBounds: DisplayBounds;
  projectedPrimaryBounds: DisplayBounds;
  interactiveForwarding: boolean;
}

export interface SnatchResolution {
  allowed: boolean;
  intercepted: boolean;
  directive: KirbyDualityDirective | '[SAFETY INTERCEPT]';
  originBoundsAfter: DisplayBounds;
  mirrorSession: MirroredCastSession | null;
  message: string;
}

export interface SpitSummary {
  restoredWindowCount: number;
  releasedMirrorCount: number;
}

function rectsOverlap(a: DisplayBounds, b: DisplayBounds): boolean {
  const overlapW = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const overlapH = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return overlapW >= 24 && overlapH >= 24;
}

export function createDefaultDisplayTopology(primaryViewport: ViewportSize): SpatialDisplayDescriptor[] {
  return [
    {
      id: 'DISPLAY2',
      deviceName: '\\\\.\\DISPLAY2',
      bounds: { x: 0, y: 0, width: primaryViewport.width, height: primaryViewport.height },
      hasHumanInputDriver: true,
      role: 'PRIMARY',
    },
    {
      id: 'DISPLAY1',
      deviceName: '\\\\.\\DISPLAY1',
      bounds: { x: -1920, y: 748, width: 1920, height: 1080 },
      hasHumanInputDriver: false,
      role: 'DEV_BOX',
    },
  ];
}

export function createSampleProcessTargets(): ProcessWindowTarget[] {
  return [
    {
      handle: '0x5A0194',
      pid: 16916,
      processName: 'chrome.exe',
      title: 'Google Antigravity Auth Success',
      originBounds: { x: -1928, y: 740, width: 420, height: 280 },
    },
    {
      handle: '0x110584',
      pid: 28144,
      processName: 'Taskmgr.exe',
      title: 'Task Manager (Telemetry)',
      originBounds: { x: -1373, y: 889, width: 380, height: 250 },
    },
    {
      handle: '0x9F0042',
      pid: 31020,
      processName: 'modal_host.exe',
      title: 'Orphaned Offscreen Prompt (VOID)',
      originBounds: { x: -4800, y: -2400, width: 320, height: 220 },
    },
  ];
}

export class KirbySpatialDualityArbiter {
  private displays: SpatialDisplayDescriptor[];
  private readonly calculator: DisplayBoundsCalculator;
  private windows = new Map<string, ProcessWindowTarget>();
  private preGrabOrigins = new Map<string, DisplayBounds>();
  private activeMirrors = new Map<string, MirroredCastSession>();
  private mirrorCounter = 1;

  constructor(
    displays: SpatialDisplayDescriptor[],
    targets: ProcessWindowTarget[] = [],
    calculator = new DisplayBoundsCalculator()
  ) {
    this.displays = displays.map((d) => ({ ...d, bounds: { ...d.bounds } }));
    this.calculator = calculator;
    for (const target of targets) {
      this.registerWindow(target);
    }
  }

  updatePrimaryViewport(viewport: ViewportSize): void {
    this.displays = this.displays.map((d) =>
      d.role === 'PRIMARY'
        ? { ...d, bounds: { x: 0, y: 0, width: viewport.width, height: viewport.height } }
        : d
    );
  }

  registerWindow(target: ProcessWindowTarget): void {
    this.windows.set(target.handle, {
      ...target,
      originBounds: { ...target.originBounds },
    });
  }

  getWindows(): ProcessWindowTarget[] {
    return Array.from(this.windows.values()).map((w) => ({
      ...w,
      originBounds: { ...w.originBounds },
    }));
  }

  getWindow(handle: string): ProcessWindowTarget | null {
    const found = this.windows.get(handle);
    return found ? { ...found, originBounds: { ...found.originBounds } } : null;
  }

  getActiveMirrors(): MirroredCastSession[] {
    return Array.from(this.activeMirrors.values()).map((m) => ({
      ...m,
      frozenOriginBounds: { ...m.frozenOriginBounds },
      projectedPrimaryBounds: { ...m.projectedPrimaryBounds },
    }));
  }

  classifyBounds(bounds: DisplayBounds): {
    role: KirbyDisplayRole;
    matchedDisplayId: string | null;
    directive: KirbyDualityDirective;
  } {
    const primary = this.displays.find((d) => d.role === 'PRIMARY' && rectsOverlap(bounds, d.bounds));
    if (primary) {
      return {
        role: 'PRIMARY',
        matchedDisplayId: primary.id,
        directive: '[KIRBY_USER_FACING_NATIVE]',
      };
    }

    const devBox = this.displays.find((d) => d.role === 'DEV_BOX' && rectsOverlap(bounds, d.bounds));
    if (devBox) {
      return {
        role: 'DEV_BOX',
        matchedDisplayId: devBox.id,
        directive: '[KIRBY_DEV_ORGANIZATIONAL_BOX_MIRROR]',
      };
    }

    return {
      role: 'NULL',
      matchedDisplayId: null,
      directive: '[KIRBY_NULL_UNBOUND_GRAB]',
    };
  }

  scanAll(): SpatialAuditEntry[] {
    return this.getWindows().map((target) => {
      const classified = this.classifyBounds(target.originBounds);
      const presumption =
        classified.role === 'NULL'
          ? 'Void/phantom coordinates: zero breakage risk -> direct relocation onto PRIMARY.'
          : classified.role === 'DEV_BOX'
            ? 'Developer organizational box: moving origin breaks pipeline -> freeze origin & cast mirror.'
            : 'Active human-input display: native interaction ready.';
      return {
        target,
        classifiedRole: classified.role,
        matchedDisplayId: classified.matchedDisplayId,
        directive: classified.directive,
        presumption,
      };
    });
  }

  /**
   * Rescues all windows trapped in NULL/VOID coordinates directly onto PRIMARY (`[KIRBY_NULL_UNBOUND_GRAB]`).
   * Leaves DEV_BOX windows completely untouched.
   */
  grabAllNullWindows(): ProcessWindowTarget[] {
    const primaryViewport = this.getPrimaryViewport();
    const rescued: ProcessWindowTarget[] = [];

    for (const [handle, win] of this.windows.entries()) {
      const { role } = this.classifyBounds(win.originBounds);
      if (role !== 'NULL') continue;

      if (!this.preGrabOrigins.has(handle)) {
        this.preGrabOrigins.set(handle, { ...win.originBounds });
      }
      const relocated = this.calculator.clampOnScreen(
        {
          x: Math.round((primaryViewport.width - win.originBounds.width) / 2),
          y: Math.round((primaryViewport.height - win.originBounds.height) / 2),
          width: win.originBounds.width,
          height: win.originBounds.height,
        },
        primaryViewport
      );
      const updated: ProcessWindowTarget = { ...win, originBounds: relocated };
      this.windows.set(handle, updated);
      rescued.push({ ...updated, originBounds: { ...updated.originBounds } });
    }

    return rescued;
  }

  /**
   * Casts a live interactive DWM/overlay mirror of a DEV_BOX window onto PRIMARY without moving its origin.
   */
  castDevBoxMirror(handle: string): MirroredCastSession {
    const win = this.windows.get(handle);
    if (!win) {
      throw new Error(`Unknown window handle: ${handle}`);
    }
    const existing = this.activeMirrors.get(handle);
    if (existing) {
      return {
        ...existing,
        frozenOriginBounds: { ...existing.frozenOriginBounds },
        projectedPrimaryBounds: { ...existing.projectedPrimaryBounds },
      };
    }

    const primaryViewport = this.getPrimaryViewport();
    const projected = this.calculator.clampOnScreen(
      {
        x: Math.round(primaryViewport.width - Math.min(win.originBounds.width, 360) - 24),
        y: 56,
        width: win.originBounds.width,
        height: win.originBounds.height,
      },
      primaryViewport
    );

    const token = `dwm-mirror-${String(this.mirrorCounter++).padStart(3, '0')}`;
    const session: MirroredCastSession = {
      mirrorTokenId: token,
      sourceHandle: win.handle,
      title: win.title,
      frozenOriginBounds: { ...win.originBounds },
      projectedPrimaryBounds: projected,
      interactiveForwarding: true,
    };
    this.activeMirrors.set(handle, session);
    return {
      ...session,
      frozenOriginBounds: { ...session.frozenOriginBounds },
      projectedPrimaryBounds: { ...session.projectedPrimaryBounds },
    };
  }

  /**
   * Attempts to relocate (`Snatch`) a window onto PRIMARY.
   * - NULL windows are inhaled immediately (`[KIRBY_NULL_UNBOUND_GRAB]`).
   * - DEV_BOX windows trigger `[SAFETY INTERCEPT]` unless `force == true`, keeping origin coordinates frozen.
   */
  snatchWindow(handle: string, force = false): SnatchResolution {
    const win = this.windows.get(handle);
    if (!win) {
      throw new Error(`Unknown window handle: ${handle}`);
    }
    const { role, directive } = this.classifyBounds(win.originBounds);

    if (role === 'DEV_BOX' && !force) {
      return {
        allowed: false,
        intercepted: true,
        directive: '[SAFETY INTERCEPT]',
        originBoundsAfter: { ...win.originBounds },
        mirrorSession: null,
        message: `[SAFETY INTERCEPT] Refused to relocate DEV_BOX window ${win.handle} (${win.title}); origin kept at (${win.originBounds.x}, ${win.originBounds.y}). Use Mirror instead or pass force=true.`,
      };
    }

    const primaryViewport = this.getPrimaryViewport();
    if (!this.preGrabOrigins.has(handle)) {
      this.preGrabOrigins.set(handle, { ...win.originBounds });
    }
    const relocated = this.calculator.clampOnScreen(
      {
        x: Math.round((primaryViewport.width - win.originBounds.width) / 2),
        y: Math.round((primaryViewport.height - win.originBounds.height) / 2),
        width: win.originBounds.width,
        height: win.originBounds.height,
      },
      primaryViewport
    );
    this.windows.set(handle, { ...win, originBounds: relocated });
    this.activeMirrors.delete(handle);

    return {
      allowed: true,
      intercepted: false,
      directive: role === 'NULL' ? '[KIRBY_NULL_UNBOUND_GRAB]' : directive,
      originBoundsAfter: { ...relocated },
      mirrorSession: null,
      message:
        role === 'NULL'
          ? `[KIRBY_NULL_UNBOUND_GRAB] Inhaled NULL-space window ${win.handle} onto PRIMARY.`
          : `Forced relocation of ${win.handle} onto PRIMARY.`,
    };
  }

  releaseMirror(handle: string): boolean {
    return this.activeMirrors.delete(handle);
  }

  /**
   * Reverts all snatched/grabbed windows back to their original coordinates and clears mirrors (`Spit`).
   */
  spitAll(): SpitSummary {
    let restoredWindowCount = 0;
    for (const [handle, originalBounds] of this.preGrabOrigins.entries()) {
      const current = this.windows.get(handle);
      if (current) {
        this.windows.set(handle, { ...current, originBounds: { ...originalBounds } });
        restoredWindowCount += 1;
      }
    }
    this.preGrabOrigins.clear();

    const releasedMirrorCount = this.activeMirrors.size;
    this.activeMirrors.clear();

    return { restoredWindowCount, releasedMirrorCount };
  }

  private getPrimaryViewport(): ViewportSize {
    const primary = this.displays.find((d) => d.role === 'PRIMARY');
    return primary
      ? { width: primary.bounds.width, height: primary.bounds.height }
      : { width: 1080, height: 1920 };
  }
}
