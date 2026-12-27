import {
  DisplayBoundsCalculator,
  SimulatedDisplayController,
} from './displayEngine';
import {
  ActivityZone,
  createDefaultParty,
  TrailingCursorEngine,
} from './partyCursorEngine';
import {
  createDefaultDisplayTopology,
  createSampleProcessTargets,
  KirbySpatialDualityArbiter,
} from './spatialDualityEngine';

export interface TestCaseResult {
  id: string;
  suite: string;
  name: string;
  passed: boolean;
  durationMs: number;
  detail: string;
}

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

export function runBehavioralVerificationSuite(): TestCaseResult[] {
  const cases: Array<{
    id: string;
    suite: string;
    name: string;
    run: () => string;
  }> = [
    {
      id: 'bounds-min-max',
      suite: 'DisplayBoundsCalculatorTest',
      name: 'resize respects minimum and maximum viewport bounds',
      run: () => {
        const calc = new DisplayBoundsCalculator({
          minWidth: 260,
          minHeight: 200,
          maxWidthRatio: 0.85,
          maxHeightRatio: 0.78,
        });
        const vp = { width: 1000, height: 800 };
        const shrunk = calc.resize({ x: 100, y: 100, width: 320, height: 240 }, -500, -500, vp);
        assert(shrunk.width === 260 && shrunk.height === 200, 'Expected clamp to 260x200');
        const expanded = calc.resize({ x: 100, y: 100, width: 320, height: 240 }, 2000, 2000, vp);
        assert(expanded.width <= 850 && expanded.height <= 624, 'Expected clamp to ratio limit');
        return `Shrunk=${shrunk.width}x${shrunk.height}, Max=${expanded.width}x${expanded.height}`;
      },
    },
    {
      id: 'bounds-snap',
      suite: 'DisplayBoundsCalculatorTest',
      name: 'detectSnapEdge snaps near edges and ignores center',
      run: () => {
        const calc = new DisplayBoundsCalculator({ dockMarginPx: 16, edgeSnapThresholdPx: 40 });
        const vp = { width: 1000, height: 800 };
        const rightEdge = calc.detectSnapEdge({ x: 660, y: 200, width: 310, height: 240 }, vp);
        const center = calc.detectSnapEdge({ x: 340, y: 260, width: 300, height: 240 }, vp);
        assert(rightEdge === 'RIGHT', `Expected RIGHT, got ${rightEdge}`);
        assert(center === null, `Expected null, got ${center}`);
        return 'Right edge snapped to RIGHT; center returned null';
      },
    },
    {
      id: 'bounds-offscreen',
      suite: 'DisplayBoundsCalculatorTest',
      name: 'offScreenBounds leaves exact peek handle on left/right/bottom',
      run: () => {
        const calc = new DisplayBoundsCalculator({ offScreenPeekPx: 20 });
        const vp = { width: 1000, height: 800 };
        const cur = { x: 200, y: 200, width: 320, height: 240 };
        const right = calc.offScreenBounds(cur, 'RIGHT', vp);
        const left = calc.offScreenBounds(cur, 'LEFT', vp);
        const bottom = calc.offScreenBounds(cur, 'BOTTOM', vp);
        assert(right.x === 980, `Expected right.x=980, got ${right.x}`);
        assert(left.x === -300, `Expected left.x=-300, got ${left.x}`);
        assert(bottom.y === 780, `Expected bottom.y=780, got ${bottom.y}`);
        return 'Parked offsets verified: R=980px, L=-300px, B=780px';
      },
    },
    {
      id: 'controller-ride-in',
      suite: 'SimulatedDisplayControllerTest',
      name: 'ride-in sequence carries companion on-screen, steps off, and modulates off-screen',
      run: () => {
        const controller = new SimulatedDisplayController({ width: 1080, height: 720 });
        const s1 = controller.beginRideInStage1Park('RIGHT');
        assert(s1.mode === 'RIDING_IN' && s1.companionRidingWindow, 'Expected riding-in with companion');
        const s2 = controller.advanceRideInStage2Arrive();
        assert(s2.bounds.x < 1080 - s2.bounds.width, 'Expected centered arrival on primary screen');
        const s3 = controller.advanceRideInStage3StepOff();
        assert(
          s3.rideInPhase === 'COMPANION_STEPPING_ONTO_PRIMARY' && !s3.companionRidingWindow,
          'Expected companion stepped onto primary screen'
        );
        const s4 = controller.completeRideInStage4Settle('MODULATE_OFF_SCREEN');
        assert(s4.mode === 'OFF_SCREEN' && s4.rideInPhase === 'COMPLETED', 'Expected OFF_SCREEN settle');
        return '4-stage ride-in choreography settled cleanly to OFF_SCREEN';
      },
    },
    {
      id: 'controller-isolation',
      suite: 'SimulatedDisplayControllerTest',
      name: 'dismissIsolatedDisplay disposes secondary token while preserving primaryActivityAlive',
      run: () => {
        let disposedId: string | null = null;
        const controller = new SimulatedDisplayController(
          { width: 1080, height: 720 },
          undefined,
          undefined,
          {
            onAttachSurface: () => {},
            onDisposeSurface: (id) => {
              disposedId = id;
            },
          }
        );
        const originalToken = controller.getState().surfaceTokenId;
        assert(originalToken !== null, 'Initial surface token must exist');
        const dismissed = controller.dismissIsolatedDisplay();
        assert(disposedId === originalToken, 'Lifecycle hook must dispose exact token');
        assert(dismissed.mode === 'DISMISSED' && !dismissed.surfaceActive, 'Surface must be inactive');
        assert(dismissed.primaryActivityAlive === true, 'Primary Activity must remain alive');
        const restored = controller.restoreIsolatedDisplay(true);
        assert(
          restored.surfaceActive && restored.surfaceTokenId !== originalToken,
          'Restored display must allocate fresh isolated token'
        );
        return `Disposed ${originalToken}; restored fresh token ${restored.surfaceTokenId} with primary alive`;
      },
    },
    {
      id: 'party-spacing',
      suite: 'TrailingCursorEngineTest',
      name: 'party followers trail leader along path with configured arc-length spacing',
      run: () => {
        const party = createDefaultParty(2, { x: 0, y: 0 });
        const engine = new TrailingCursorEngine(
          { x: 0, y: 0 },
          party,
          { spacingPx: 40, damping: 18, peelOffEnabled: false }
        );
        for (let x = 10; x <= 200; x += 10) {
          engine.setLeaderPosition({ x, y: 0 });
          engine.step(0.05);
        }
        for (let i = 0; i < 40; i++) engine.step(0.05);
        const [f1, f2] = engine.getFollowers();
        assert(f1.position.x > f2.position.x, 'Follower 1 must lead Follower 2');
        assert(Math.abs(f1.position.x - 160) < 8, `Expected f1.x ~160, got ${f1.position.x.toFixed(1)}`);
        assert(Math.abs(f2.position.x - 120) < 8, `Expected f2.x ~120, got ${f2.position.x.toFixed(1)}`);
        return `Converged at f1.x=${f1.position.x.toFixed(1)}px, f2.x=${f2.position.x.toFixed(1)}px`;
      },
    },
    {
      id: 'party-peel-off',
      suite: 'TrailingCursorEngineTest',
      name: 'trailing cursor peels off in city zone, completes mini-activity, and rejoins formation',
      run: () => {
        const zone: ActivityZone = {
          id: 'market',
          label: 'Market Square',
          center: { x: 300, y: 300 },
          radius: 90,
          activityTitle: 'Browsing stalls',
          activityDurationSec: 1.0,
          maxConcurrentVisitors: 1,
          accentHex: '#38BDF8',
          stationOffsets: [{ x: -20, y: 0 }],
        };
        const engine = new TrailingCursorEngine(
          { x: 100, y: 300 },
          createDefaultParty(2, { x: 100, y: 300 }),
          { spacingPx: 40, damping: 16, peelOffEnabled: true },
          [zone]
        );
        engine.setLeaderPosition({ x: 300, y: 300 });
        engine.step(0.05);
        const scoutStart = engine.getFollowers()[1];
        assert(
          scoutStart.state === 'PEELING_OFF' && scoutStart.assignedZoneId === 'market',
          'Back follower should peel off into Market Square'
        );
        for (let i = 0; i < 70; i++) engine.step(0.05);
        const scoutEnd = engine.getFollowers()[1];
        assert(
          scoutEnd.state === 'FOLLOWING' && scoutEnd.assignedZoneId === null,
          `Expected follower to rejoin formation, state=${scoutEnd.state}`
        );
        return 'Back follower peeled off -> ran 1.0s activity -> rejoined formation';
      },
    },
    {
      id: 'duality-null-grab',
      suite: 'KirbySpatialDualityArbiterTest',
      name: '[KIRBY_NULL_UNBOUND_GRAB] inhales void/offscreen orphans onto PRIMARY without touching DEV_BOX',
      run: () => {
        const vp = { width: 1080, height: 720 };
        const arbiter = new KirbySpatialDualityArbiter(
          createDefaultDisplayTopology(vp),
          createSampleProcessTargets()
        );
        const devBefore = arbiter.getWindow('0x5A0194')!;
        const rescued = arbiter.grabAllNullWindows();
        assert(rescued.length === 1 && rescued[0].handle === '0x9F0042', 'Expected 1 NULL orphan rescued');
        const voidAfter = arbiter.getWindow('0x9F0042')!;
        const devAfter = arbiter.getWindow('0x5A0194')!;
        assert(
          arbiter.classifyBounds(voidAfter.originBounds).role === 'PRIMARY',
          'Rescued orphan must now reside on PRIMARY'
        );
        assert(
          devAfter.originBounds.x === devBefore.originBounds.x &&
            devAfter.originBounds.y === devBefore.originBounds.y,
          'DEV_BOX origin coordinates must remain untouched'
        );
        return `Rescued 0x9F0042 to (${voidAfter.originBounds.x}, ${voidAfter.originBounds.y}); DEV_BOX frozen at x=${devAfter.originBounds.x}`;
      },
    },
    {
      id: 'duality-devbox-mirror-intercept',
      suite: 'KirbySpatialDualityArbiterTest',
      name: '[KIRBY_DEV_ORGANIZATIONAL_BOX_MIRROR] blocks unforced Snatch & casts non-intrusive mirror',
      run: () => {
        const vp = { width: 1080, height: 720 };
        const arbiter = new KirbySpatialDualityArbiter(
          createDefaultDisplayTopology(vp),
          createSampleProcessTargets()
        );
        const blocked = arbiter.snatchWindow('0x5A0194', false);
        assert(
          !blocked.allowed && blocked.intercepted && blocked.directive === '[SAFETY INTERCEPT]',
          'Unforced Snatch on DEV_BOX must trigger [SAFETY INTERCEPT]'
        );
        assert(blocked.originBoundsAfter.x === -1928, 'DEV_BOX origin x must remain -1928');

        const mirror = arbiter.castDevBoxMirror('0x5A0194');
        assert(
          mirror.frozenOriginBounds.x === -1928 && mirror.interactiveForwarding,
          'Mirror session must preserve frozen origin bounds and enable interactive forwarding'
        );
        assert(
          arbiter.classifyBounds(mirror.projectedPrimaryBounds).role === 'PRIMARY',
          'Mirrored surface must project inside PRIMARY human-input viewport'
        );
        return `Intercepted unforced Snatch; cast ${mirror.mirrorTokenId} -> PRIMARY (${mirror.projectedPrimaryBounds.x}, ${mirror.projectedPrimaryBounds.y})`;
      },
    },
    {
      id: 'duality-spit-rollback',
      suite: 'KirbySpatialDualityArbiterTest',
      name: 'spitAll restores grabbed/force-snatched windows to original coordinates & releases mirrors',
      run: () => {
        const vp = { width: 1080, height: 720 };
        const arbiter = new KirbySpatialDualityArbiter(
          createDefaultDisplayTopology(vp),
          createSampleProcessTargets()
        );
        arbiter.grabAllNullWindows();
        arbiter.castDevBoxMirror('0x110584');
        const forced = arbiter.snatchWindow('0x5A0194', true);
        assert(forced.allowed && !forced.intercepted, 'Force snatch override must succeed');

        const summary = arbiter.spitAll();
        assert(summary.restoredWindowCount === 2, `Expected 2 restored windows, got ${summary.restoredWindowCount}`);
        assert(summary.releasedMirrorCount === 1, `Expected 1 released mirror, got ${summary.releasedMirrorCount}`);
        assert(arbiter.getWindow('0x9F0042')!.originBounds.x === -4800, 'Void orphan restored to -4800');
        assert(arbiter.getWindow('0x5A0194')!.originBounds.x === -1928, 'DEV_BOX window restored to -1928');
        return `Spit restored ${summary.restoredWindowCount} windows and released ${summary.releasedMirrorCount} mirror`;
      },
    },
  ];

  return cases.map((testCase) => {
    const start = performance.now();
    try {
      const detail = testCase.run();
      return {
        id: testCase.id,
        suite: testCase.suite,
        name: testCase.name,
        passed: true,
        durationMs: Number((performance.now() - start).toFixed(2)),
        detail,
      };
    } catch (err) {
      return {
        id: testCase.id,
        suite: testCase.suite,
        name: testCase.name,
        passed: false,
        durationMs: Number((performance.now() - start).toFixed(2)),
        detail: err instanceof Error ? err.message : String(err),
      };
    }
  });
}
