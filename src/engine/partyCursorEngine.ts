export interface Vec2 {
  x: number;
  y: number;
}

export type FollowerBehaviorState =
  | 'FOLLOWING'
  | 'PEELING_OFF'
  | 'RUNNING_ACTIVITY'
  | 'REJOINING';

export interface ActivityZone {
  id: string;
  label: string;
  center: Vec2;
  radius: number;
  activityTitle: string;
  activityDurationSec: number;
  maxConcurrentVisitors: number;
  accentHex: string;
  stationOffsets: Vec2[];
}

export interface PartyFollower {
  id: string;
  name: string;
  roleLabel: string;
  colorHex: string;
  formationIndex: number;
  position: Vec2;
  velocity: Vec2;
  state: FollowerBehaviorState;
  assignedZoneId: string | null;
  activityLabel: string | null;
  activityTarget: Vec2 | null;
  activityElapsedSec: number;
  activityDurationSec: number;
  cooldownSec: number;
  echoTrail: Vec2[];
}

export interface TrailingCursorConfig {
  spacingPx: number;
  damping: number;
  rejoinSpeedMultiplier: number;
  peelOffEnabled: boolean;
  windowsGhostEchoCount: number;
  maxPathHistoryPoints: number;
  rejoinCooldownSec: number;
}

export const DEFAULT_TRAILING_CONFIG: TrailingCursorConfig = {
  spacingPx: 42,
  damping: 10.5,
  rejoinSpeedMultiplier: 1.5,
  peelOffEnabled: true,
  windowsGhostEchoCount: 5,
  maxPathHistoryPoints: 260,
  rejoinCooldownSec: 3.5,
};

const PARTY_ROSTER = [
  { id: 'f-squire', name: 'Squire', roleLabel: 'Vanguard', colorHex: '#3B82F6' },
  { id: 'f-mage', name: 'Mage', roleLabel: 'Arcane', colorHex: '#8B5CF6' },
  { id: 'f-scout', name: 'Scout', roleLabel: 'Ranger', colorHex: '#10B981' },
  { id: 'f-bard', name: 'Bard', roleLabel: 'Support', colorHex: '#F59E0B' },
  { id: 'f-alch', name: 'Tinker', roleLabel: 'Crafter', colorHex: '#EC4899' },
];

export function createDefaultParty(count: number, origin: Vec2): PartyFollower[] {
  const safeCount = Math.max(1, Math.min(PARTY_ROSTER.length, count));
  return PARTY_ROSTER.slice(0, safeCount).map((member, index) => ({
    ...member,
    formationIndex: index,
    position: { x: origin.x - (index + 1) * 40, y: origin.y + index * 6 },
    velocity: { x: 0, y: 0 },
    state: 'FOLLOWING',
    assignedZoneId: null,
    activityLabel: null,
    activityTarget: null,
    activityElapsedSec: 0,
    activityDurationSec: 4.2,
    cooldownSec: 0,
    echoTrail: [],
  }));
}

export function createDefaultZones(width: number, height: number): ActivityZone[] {
  return [
    {
      id: 'market',
      label: 'Market Square',
      center: { x: Math.round(width * 0.2), y: Math.round(height * 0.28) },
      radius: 78,
      activityTitle: 'Browsing stalls',
      activityDurationSec: 4.0,
      maxConcurrentVisitors: 2,
      accentHex: '#38BDF8',
      stationOffsets: [
        { x: -30, y: -16 },
        { x: 28, y: 18 },
      ],
    },
    {
      id: 'forge',
      label: 'Craft Forge',
      center: { x: Math.round(width * 0.24), y: Math.round(height * 0.74) },
      radius: 78,
      activityTitle: 'Forging charm',
      activityDurationSec: 4.6,
      maxConcurrentVisitors: 2,
      accentHex: '#F59E0B',
      stationOffsets: [
        { x: -24, y: 18 },
        { x: 30, y: -14 },
      ],
    },
    {
      id: 'tavern',
      label: 'Guild Post',
      center: { x: Math.round(width * 0.56), y: Math.round(height * 0.24) },
      radius: 74,
      activityTitle: 'Checking quests',
      activityDurationSec: 3.8,
      maxConcurrentVisitors: 2,
      accentHex: '#10B981',
      stationOffsets: [
        { x: -26, y: -12 },
        { x: 26, y: 16 },
      ],
    },
  ];
}

function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function lerpVec(a: Vec2, b: Vec2, t: number): Vec2 {
  const c = Math.max(0, Math.min(1, t));
  return { x: a.x + (b.x - a.x) * c, y: a.y + (b.y - a.y) * c };
}

export class TrailingCursorEngine {
  private pathHistory: Vec2[] = [];
  private leaderPosition: Vec2;
  private followers: PartyFollower[];
  private config: TrailingCursorConfig;
  private zones: ActivityZone[];
  private elapsedClockSec = 0;

  constructor(
    initialLeaderPosition: Vec2,
    initialFollowers: PartyFollower[],
    config: Partial<TrailingCursorConfig> = {},
    zones: ActivityZone[] = []
  ) {
    this.leaderPosition = { ...initialLeaderPosition };
    this.followers = initialFollowers.map((f) => ({
      ...f,
      position: { ...f.position },
      velocity: { ...f.velocity },
      echoTrail: [...f.echoTrail],
    }));
    this.config = { ...DEFAULT_TRAILING_CONFIG, ...config };
    this.zones = zones;
    this.pathHistory.push({ ...initialLeaderPosition });
  }

  updateConfig(partial: Partial<TrailingCursorConfig>): void {
    this.config = { ...this.config, ...partial };
  }

  setZones(zones: ActivityZone[]): void {
    this.zones = zones;
  }

  setPartySize(count: number): void {
    const safeCount = Math.max(1, Math.min(PARTY_ROSTER.length, count));
    if (safeCount === this.followers.length) return;
    if (safeCount < this.followers.length) {
      this.followers = this.followers.slice(0, safeCount);
      return;
    }
    const existing = this.followers;
    for (let i = existing.length; i < safeCount; i++) {
      const template = PARTY_ROSTER[i];
      const spawn = this.samplePathAtDistance((i + 1) * this.config.spacingPx);
      existing.push({
        ...template,
        formationIndex: i,
        position: { ...spawn },
        velocity: { x: 0, y: 0 },
        state: 'FOLLOWING',
        assignedZoneId: null,
        activityLabel: null,
        activityTarget: null,
        activityElapsedSec: 0,
        activityDurationSec: 4.2,
        cooldownSec: 0,
        echoTrail: [],
      });
    }
  }

  setLeaderPosition(position: Vec2): void {
    this.leaderPosition = { ...position };
    const head = this.pathHistory[0];
    if (!head || dist(head, position) >= 2.2) {
      this.pathHistory.unshift({ ...position });
      if (this.pathHistory.length > this.config.maxPathHistoryPoints) {
        this.pathHistory.pop();
      }
    }
  }

  getLeaderPosition(): Vec2 {
    return { ...this.leaderPosition };
  }

  getFollowers(): PartyFollower[] {
    return this.followers;
  }

  recallAllToFormation(): void {
    this.followers = this.followers.map((f) =>
      f.state === 'PEELING_OFF' || f.state === 'RUNNING_ACTIVITY'
        ? { ...f, state: 'REJOINING', activityLabel: 'Rejoining' }
        : f
    );
  }

  step(deltaSeconds: number): PartyFollower[] {
    const dt = Math.max(0.001, Math.min(0.1, deltaSeconds));
    this.elapsedClockSec += dt;

    const activeZone = this.config.peelOffEnabled
      ? this.zones.find((z) => dist(this.leaderPosition, z.center) <= z.radius) ?? null
      : null;

    if (activeZone) {
      this.assignAutonomousPeelOffs(activeZone);
    }

    const smoothing = 1 - Math.exp(-this.config.damping * dt);
    const rejoinSmoothing =
      1 - Math.exp(-this.config.damping * this.config.rejoinSpeedMultiplier * dt);

    this.followers = this.followers.map((follower, idx) => {
      const updatedCooldown = Math.max(0, follower.cooldownSec - dt);
      const formationSlot = this.samplePathAtDistance((idx + 1) * this.config.spacingPx);

      if (follower.state === 'FOLLOWING') {
        const nextPos = lerpVec(follower.position, formationSlot, smoothing);
        return {
          ...follower,
          position: nextPos,
          velocity: {
            x: (nextPos.x - follower.position.x) / dt,
            y: (nextPos.y - follower.position.y) / dt,
          },
          cooldownSec: updatedCooldown,
          echoTrail: this.updateEchoTrail(follower.echoTrail, nextPos),
        };
      }

      if (follower.state === 'PEELING_OFF') {
        const target = follower.activityTarget ?? formationSlot;
        const nextPos = lerpVec(follower.position, target, smoothing * 0.85);
        const arrived = dist(nextPos, target) < 8;
        return {
          ...follower,
          position: nextPos,
          velocity: {
            x: (nextPos.x - follower.position.x) / dt,
            y: (nextPos.y - follower.position.y) / dt,
          },
          state: arrived ? 'RUNNING_ACTIVITY' : 'PEELING_OFF',
          cooldownSec: updatedCooldown,
          echoTrail: this.updateEchoTrail(follower.echoTrail, nextPos),
        };
      }

      if (follower.state === 'RUNNING_ACTIVITY') {
        const baseTarget = follower.activityTarget ?? follower.position;
        const phase = this.elapsedClockSec * 3.1 + follower.formationIndex * 1.5;
        const bobTarget: Vec2 = {
          x: baseTarget.x + Math.cos(phase) * 7,
          y: baseTarget.y + Math.sin(phase * 1.35) * 5,
        };
        const nextPos = lerpVec(follower.position, bobTarget, smoothing);
        const nextElapsed = follower.activityElapsedSec + dt;
        const finished = nextElapsed >= follower.activityDurationSec;
        return {
          ...follower,
          position: nextPos,
          velocity: {
            x: (nextPos.x - follower.position.x) / dt,
            y: (nextPos.y - follower.position.y) / dt,
          },
          activityElapsedSec: nextElapsed,
          state: finished ? 'REJOINING' : 'RUNNING_ACTIVITY',
          activityLabel: finished ? 'Rejoining' : follower.activityLabel,
          echoTrail: this.updateEchoTrail(follower.echoTrail, nextPos),
        };
      }

      // REJOINING
      const nextPos = lerpVec(follower.position, formationSlot, rejoinSmoothing);
      const rejoined = dist(nextPos, formationSlot) < 12;
      return {
        ...follower,
        position: nextPos,
        velocity: {
          x: (nextPos.x - follower.position.x) / dt,
          y: (nextPos.y - follower.position.y) / dt,
        },
        state: rejoined ? 'FOLLOWING' : 'REJOINING',
        assignedZoneId: rejoined ? null : follower.assignedZoneId,
        activityLabel: rejoined ? null : 'Rejoining',
        activityTarget: rejoined ? null : follower.activityTarget,
        activityElapsedSec: rejoined ? 0 : follower.activityElapsedSec,
        cooldownSec: rejoined ? this.config.rejoinCooldownSec : updatedCooldown,
        echoTrail: this.updateEchoTrail(follower.echoTrail, nextPos),
      };
    });

    return this.followers;
  }

  samplePathAtDistance(targetDistance: number): Vec2 {
    if (this.pathHistory.length === 0) return { ...this.leaderPosition };
    if (this.pathHistory.length === 1 || targetDistance <= 0) return { ...this.pathHistory[0] };

    let accumulated = 0;
    let prev = this.pathHistory[0];
    for (let i = 1; i < this.pathHistory.length; i++) {
      const curr = this.pathHistory[i];
      const segLen = dist(prev, curr);
      if (accumulated + segLen >= targetDistance && segLen > 0.0001) {
        const t = (targetDistance - accumulated) / segLen;
        return lerpVec(prev, curr, t);
      }
      accumulated += segLen;
      prev = curr;
    }
    return { ...this.pathHistory[this.pathHistory.length - 1] };
  }

  private assignAutonomousPeelOffs(zone: ActivityZone): void {
    const activeVisitors = this.followers.filter(
      (f) =>
        f.assignedZoneId === zone.id &&
        (f.state === 'PEELING_OFF' || f.state === 'RUNNING_ACTIVITY')
    ).length;

    let remainingSlots = Math.max(0, zone.maxConcurrentVisitors - activeVisitors);
    if (remainingSlots === 0) return;

    // Peel off from the back of the party trail first
    for (let idx = this.followers.length - 1; idx >= 0 && remainingSlots > 0; idx--) {
      const member = this.followers[idx];
      if (member.state === 'FOLLOWING' && member.cooldownSec <= 0) {
        const stationIdx =
          (activeVisitors + (zone.maxConcurrentVisitors - remainingSlots)) %
          zone.stationOffsets.length;
        const offset = zone.stationOffsets[stationIdx];
        this.followers[idx] = {
          ...member,
          state: 'PEELING_OFF',
          assignedZoneId: zone.id,
          activityLabel: zone.activityTitle,
          activityTarget: {
            x: zone.center.x + offset.x,
            y: zone.center.y + offset.y,
          },
          activityElapsedSec: 0,
          activityDurationSec: zone.activityDurationSec,
        };
        remainingSlots -= 1;
      }
    }
  }

  private updateEchoTrail(current: Vec2[], nextPos: Vec2): Vec2[] {
    if (this.config.windowsGhostEchoCount <= 0) return [];
    const last = current[0];
    if (last && dist(last, nextPos) < 1.5) return current;
    return [nextPos, ...current].slice(0, this.config.windowsGhostEchoCount);
  }
}
