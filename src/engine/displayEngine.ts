export interface DisplayBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export type DockEdge = 'LEFT' | 'RIGHT' | 'BOTTOM';

export type DisplayVisibilityMode =
  | 'OFF_SCREEN'
  | 'RIDING_IN'
  | 'FLOATING'
  | 'DOCKED'
  | 'DISMISSED';

export type RideInPhase =
  | 'IDLE'
  | 'SLIDING_IN_WITH_COMPANION'
  | 'COMPANION_STEPPING_ONTO_PRIMARY'
  | 'COMPLETED';

export type PostRideBehavior =
  | 'MODULATE_OFF_SCREEN'
  | 'REMAIN_DOCKED'
  | 'REMAIN_FLOATING';

export interface DisplayConstraints {
  minWidth: number;
  minHeight: number;
  maxWidthRatio: number;
  maxHeightRatio: number;
  dockMarginPx: number;
  offScreenPeekPx: number;
  edgeSnapThresholdPx: number;
}

export interface DisplaySnapshot {
  mode: DisplayVisibilityMode;
  bounds: DisplayBounds;
  dockEdge: DockEdge;
  rideInPhase: RideInPhase;
  companionRidingWindow: boolean;
  surfaceTokenId: string | null;
  surfaceActive: boolean;
  primaryActivityAlive: boolean;
  opacity: number;
  disposedTokenCount: number;
}

export interface SecondarySurfaceLifecycleHook {
  onAttachSurface: (tokenId: string, bounds: DisplayBounds) => void;
  onDisposeSurface: (tokenId: string) => void;
}

export const DEFAULT_DISPLAY_CONSTRAINTS: DisplayConstraints = {
  minWidth: 250,
  minHeight: 190,
  maxWidthRatio: 0.78,
  maxHeightRatio: 0.78,
  dockMarginPx: 16,
  offScreenPeekPx: 26,
  edgeSnapThresholdPx: 38,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export class DisplayBoundsCalculator {
  private readonly constraints: DisplayConstraints;

  constructor(constraints: Partial<DisplayConstraints> = {}) {
    this.constraints = { ...DEFAULT_DISPLAY_CONSTRAINTS, ...constraints };
  }

  clampOnScreen(bounds: DisplayBounds, viewport: ViewportSize): DisplayBounds {
    const maxW = Math.max(this.constraints.minWidth, viewport.width * this.constraints.maxWidthRatio);
    const maxH = Math.max(this.constraints.minHeight, viewport.height * this.constraints.maxHeightRatio);
    const width = clamp(bounds.width, this.constraints.minWidth, maxW);
    const height = clamp(bounds.height, this.constraints.minHeight, maxH);

    const margin = this.constraints.dockMarginPx;
    const maxX = Math.max(margin, viewport.width - width - margin);
    const maxY = Math.max(margin, viewport.height - height - margin);

    return {
      x: clamp(bounds.x, margin, maxX),
      y: clamp(bounds.y, margin, maxY),
      width,
      height,
    };
  }

  resize(
    current: DisplayBounds,
    deltaWidth: number,
    deltaHeight: number,
    viewport: ViewportSize
  ): DisplayBounds {
    return this.clampOnScreen(
      {
        ...current,
        width: current.width + deltaWidth,
        height: current.height + deltaHeight,
      },
      viewport
    );
  }

  dockBounds(
    current: DisplayBounds,
    edge: DockEdge,
    viewport: ViewportSize
  ): DisplayBounds {
    const clamped = this.clampOnScreen(current, viewport);
    const m = this.constraints.dockMarginPx;
    switch (edge) {
      case 'LEFT':
        return {
          ...clamped,
          x: m,
          y: Math.max(m, (viewport.height - clamped.height) / 2),
        };
      case 'RIGHT':
        return {
          ...clamped,
          x: Math.max(m, viewport.width - clamped.width - m),
          y: Math.max(m, (viewport.height - clamped.height) / 2),
        };
      case 'BOTTOM':
        return {
          ...clamped,
          x: Math.max(m, (viewport.width - clamped.width) / 2),
          y: Math.max(m, viewport.height - clamped.height - m),
        };
    }
  }

  offScreenBounds(
    current: DisplayBounds,
    edge: DockEdge,
    viewport: ViewportSize
  ): DisplayBounds {
    const peek = this.constraints.offScreenPeekPx;
    switch (edge) {
      case 'LEFT':
        return { ...current, x: -current.width + peek };
      case 'RIGHT':
        return { ...current, x: viewport.width - peek };
      case 'BOTTOM':
        return { ...current, y: viewport.height - peek };
    }
  }

  detectSnapEdge(bounds: DisplayBounds, viewport: ViewportSize): DockEdge | null {
    const threshold = this.constraints.edgeSnapThresholdPx;
    const distLeft = Math.abs(bounds.x - this.constraints.dockMarginPx);
    const distRight = Math.abs(
      viewport.width - this.constraints.dockMarginPx - (bounds.x + bounds.width)
    );
    const distBottom = Math.abs(
      viewport.height - this.constraints.dockMarginPx - (bounds.y + bounds.height)
    );

    const minDist = Math.min(distLeft, distRight, distBottom);
    if (minDist > threshold) return null;

    if (minDist === distLeft) return 'LEFT';
    if (minDist === distRight) return 'RIGHT';
    return 'BOTTOM';
  }
}

export class SimulatedDisplayController {
  private viewport: ViewportSize;
  private readonly calculator: DisplayBoundsCalculator;
  private readonly lifecycleHook?: SecondarySurfaceLifecycleHook;
  private tokenCounter = 1;
  private snapshot: DisplaySnapshot;

  constructor(
    viewport: ViewportSize,
    initialBounds?: Partial<DisplayBounds>,
    constraints?: Partial<DisplayConstraints>,
    lifecycleHook?: SecondarySurfaceLifecycleHook
  ) {
    this.viewport = viewport;
    this.calculator = new DisplayBoundsCalculator(constraints);
    this.lifecycleHook = lifecycleHook;

    const width = initialBounds?.width ?? 330;
    const height = initialBounds?.height ?? 255;
    const baseBounds: DisplayBounds = {
      x: initialBounds?.x ?? viewport.width - width - 16,
      y: initialBounds?.y ?? Math.max(16, (viewport.height - height) / 2),
      width,
      height,
    };

    const tokenId = this.createToken();
    const docked = this.calculator.dockBounds(baseBounds, 'RIGHT', viewport);

    this.snapshot = {
      mode: 'DOCKED',
      bounds: docked,
      dockEdge: 'RIGHT',
      rideInPhase: 'IDLE',
      companionRidingWindow: false,
      surfaceTokenId: tokenId,
      surfaceActive: true,
      primaryActivityAlive: true,
      opacity: 1,
      disposedTokenCount: 0,
    };

    this.lifecycleHook?.onAttachSurface(tokenId, docked);
  }

  getState(): DisplaySnapshot {
    return { ...this.snapshot, bounds: { ...this.snapshot.bounds } };
  }

  updateViewport(newViewport: ViewportSize): DisplaySnapshot {
    this.viewport = newViewport;
    let nextBounds = this.snapshot.bounds;
    if (this.snapshot.mode === 'OFF_SCREEN') {
      nextBounds = this.calculator.offScreenBounds(nextBounds, this.snapshot.dockEdge, newViewport);
    } else if (this.snapshot.mode === 'DOCKED') {
      nextBounds = this.calculator.dockBounds(nextBounds, this.snapshot.dockEdge, newViewport);
    } else if (this.snapshot.mode === 'FLOATING' || this.snapshot.mode === 'RIDING_IN') {
      nextBounds = this.calculator.clampOnScreen(nextBounds, newViewport);
    }
    this.snapshot = { ...this.snapshot, bounds: nextBounds };
    return this.getState();
  }

  slideIn(targetMode: 'DOCKED' | 'FLOATING' = 'DOCKED'): DisplaySnapshot {
    this.ensureSurfaceAttached();
    const nextBounds =
      targetMode === 'DOCKED'
        ? this.calculator.dockBounds(this.snapshot.bounds, this.snapshot.dockEdge, this.viewport)
        : this.calculator.clampOnScreen(
            {
              ...this.snapshot.bounds,
              x: (this.viewport.width - this.snapshot.bounds.width) / 2,
              y: (this.viewport.height - this.snapshot.bounds.height) / 2,
            },
            this.viewport
          );
    this.snapshot = {
      ...this.snapshot,
      mode: targetMode,
      bounds: nextBounds,
      rideInPhase: 'IDLE',
      companionRidingWindow: false,
      opacity: 1,
    };
    return this.getState();
  }

  slideOut(edge: DockEdge = this.snapshot.dockEdge): DisplaySnapshot {
    if (!this.snapshot.surfaceActive) return this.getState();
    this.snapshot = {
      ...this.snapshot,
      mode: 'OFF_SCREEN',
      dockEdge: edge,
      bounds: this.calculator.offScreenBounds(this.snapshot.bounds, edge, this.viewport),
      rideInPhase: 'IDLE',
      companionRidingWindow: false,
    };
    return this.getState();
  }

  beginRideInStage1Park(entryEdge: DockEdge): DisplaySnapshot {
    this.ensureSurfaceAttached();
    const centeredY = Math.max(16, (this.viewport.height - this.snapshot.bounds.height) / 2);
    const parked = this.calculator.offScreenBounds(
      { ...this.snapshot.bounds, y: centeredY },
      entryEdge,
      this.viewport
    );
    this.snapshot = {
      ...this.snapshot,
      mode: 'RIDING_IN',
      dockEdge: entryEdge,
      bounds: parked,
      rideInPhase: 'SLIDING_IN_WITH_COMPANION',
      companionRidingWindow: true,
      opacity: 1,
    };
    return this.getState();
  }

  advanceRideInStage2Arrive(): DisplaySnapshot {
    const stageBounds = this.calculator.clampOnScreen(
      {
        ...this.snapshot.bounds,
        x: (this.viewport.width - this.snapshot.bounds.width) / 2,
        y: (this.viewport.height - this.snapshot.bounds.height) / 2,
      },
      this.viewport
    );
    this.snapshot = {
      ...this.snapshot,
      mode: 'RIDING_IN',
      bounds: stageBounds,
      rideInPhase: 'SLIDING_IN_WITH_COMPANION',
      companionRidingWindow: true,
    };
    return this.getState();
  }

  advanceRideInStage3StepOff(): DisplaySnapshot {
    this.snapshot = {
      ...this.snapshot,
      rideInPhase: 'COMPANION_STEPPING_ONTO_PRIMARY',
      companionRidingWindow: false,
    };
    return this.getState();
  }

  completeRideInStage4Settle(behavior: PostRideBehavior): DisplaySnapshot {
    const edge = this.snapshot.dockEdge;
    if (behavior === 'MODULATE_OFF_SCREEN') {
      this.snapshot = {
        ...this.snapshot,
        mode: 'OFF_SCREEN',
        bounds: this.calculator.offScreenBounds(this.snapshot.bounds, edge, this.viewport),
        rideInPhase: 'COMPLETED',
        companionRidingWindow: false,
      };
    } else if (behavior === 'REMAIN_DOCKED') {
      this.snapshot = {
        ...this.snapshot,
        mode: 'DOCKED',
        bounds: this.calculator.dockBounds(this.snapshot.bounds, edge, this.viewport),
        rideInPhase: 'COMPLETED',
        companionRidingWindow: false,
      };
    } else {
      this.snapshot = {
        ...this.snapshot,
        mode: 'FLOATING',
        bounds: this.calculator.clampOnScreen(this.snapshot.bounds, this.viewport),
        rideInPhase: 'COMPLETED',
        companionRidingWindow: false,
      };
    }
    return this.getState();
  }

  dragBy(deltaX: number, deltaY: number): DisplaySnapshot {
    if (!this.snapshot.surfaceActive) return this.getState();
    const clamped = this.calculator.clampOnScreen(
      {
        ...this.snapshot.bounds,
        x: this.snapshot.bounds.x + deltaX,
        y: this.snapshot.bounds.y + deltaY,
      },
      this.viewport
    );
    this.snapshot = {
      ...this.snapshot,
      mode: 'FLOATING',
      bounds: clamped,
    };
    return this.getState();
  }

  finishDrag(autoSnapToEdge = true): DisplaySnapshot {
    if (!this.snapshot.surfaceActive) return this.getState();
    const snap = autoSnapToEdge
      ? this.calculator.detectSnapEdge(this.snapshot.bounds, this.viewport)
      : null;
    if (snap) {
      this.snapshot = {
        ...this.snapshot,
        mode: 'DOCKED',
        dockEdge: snap,
        bounds: this.calculator.dockBounds(this.snapshot.bounds, snap, this.viewport),
      };
    }
    return this.getState();
  }

  resizeBy(deltaWidth: number, deltaHeight: number): DisplaySnapshot {
    if (!this.snapshot.surfaceActive) return this.getState();
    this.snapshot = {
      ...this.snapshot,
      bounds: this.calculator.resize(
        this.snapshot.bounds,
        deltaWidth,
        deltaHeight,
        this.viewport
      ),
    };
    return this.getState();
  }

  dockTo(edge: DockEdge): DisplaySnapshot {
    this.ensureSurfaceAttached();
    this.snapshot = {
      ...this.snapshot,
      mode: 'DOCKED',
      dockEdge: edge,
      bounds: this.calculator.dockBounds(this.snapshot.bounds, edge, this.viewport),
      rideInPhase: 'IDLE',
      companionRidingWindow: false,
      opacity: 1,
    };
    return this.getState();
  }

  dismissIsolatedDisplay(): DisplaySnapshot {
    const activeToken = this.snapshot.surfaceTokenId;
    if (activeToken) {
      this.lifecycleHook?.onDisposeSurface(activeToken);
    }
    this.snapshot = {
      ...this.snapshot,
      mode: 'DISMISSED',
      rideInPhase: 'IDLE',
      companionRidingWindow: false,
      surfaceTokenId: null,
      surfaceActive: false,
      primaryActivityAlive: true,
      opacity: 0,
      disposedTokenCount: activeToken
        ? this.snapshot.disposedTokenCount + 1
        : this.snapshot.disposedTokenCount,
    };
    return this.getState();
  }

  restoreIsolatedDisplay(slideOnScreen = true): DisplaySnapshot {
    this.ensureSurfaceAttached();
    return slideOnScreen ? this.slideIn('DOCKED') : this.slideOut(this.snapshot.dockEdge);
  }

  private ensureSurfaceAttached(): void {
    if (this.snapshot.surfaceActive && this.snapshot.surfaceTokenId) return;
    const token = this.createToken();
    this.snapshot = {
      ...this.snapshot,
      surfaceTokenId: token,
      surfaceActive: true,
      opacity: 1,
    };
    this.lifecycleHook?.onAttachSurface(token, this.snapshot.bounds);
  }

  private createToken(): string {
    const id = `vd-tok-${String(this.tokenCounter).padStart(3, '0')}`;
    this.tokenCounter += 1;
    return id;
  }
}
