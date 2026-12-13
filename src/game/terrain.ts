import type {
  CoinItem,
  CrateItem,
  FuelItem,
  PlatformSegment,
  SecretArea,
  StageId,
  TunnelCeiling,
} from './types';
import { PIXELS_PER_METER } from './vehicles';

export interface WorldStageData {
  stageId: StageId;
  levelNumber: number;
  seed: number;
  maxDistanceM: number;
  isTestTrack?: boolean;
  secretAreas: SecretArea[];
  platforms: PlatformSegment[];
  tunnels: TunnelCeiling[];
  coins: CoinItem[];
  fuels: FuelItem[];
  crates: CrateItem[];
  sampleStep: number;
  heights: Float32Array;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRand(seed: number): () => number {
  let s = seed || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

interface RouteFeatureSpec {
  kind: 'bridge' | 'tunnel';
  startM: number;
  endM: number;
  outerStartM: number;
  outerEndM: number;
  material: 'wood' | 'steel';
  isSecretIndex: number; // 0..3 for the 4 tracked secrets, -1 for extra late-level route features
}

interface TerrainProfile {
  seedOffset: number;
  archetype: number; // 0..5 distinct macro road structure per level
  phaseA: number;
  phaseB: number;
  phaseC: number;
  mountainFlip: number;
  mountainFreq1: number;
  mountainFreq2: number;
  rollerScale1: number;
  rollerScale2: number;
  flatPeriod: number;
  kickerPeriod: number;
  earlyGradeShift: number;
  features: RouteFeatureSpec[];
}

function buildTerrainProfile(
  stageId: StageId,
  maxDistanceM: number,
  levelNumber: number,
  rand: () => number
): TerrainProfile {
  const baseSeed = hashSeed(stageId);
  const baseSeedOffset = (baseSeed % 1000) / 100;
  const archetype = ((Math.max(1, levelNumber) - 1) + (baseSeed % 3)) % 6;

  if (levelNumber <= 1) {
    return {
      seedOffset: baseSeedOffset,
      archetype: 0,
      phaseA: 0,
      phaseB: 0,
      phaseC: 0,
      mountainFlip: 1,
      mountainFreq1: 0.024,
      mountainFreq2: 0.054,
      rollerScale1: 1,
      rollerScale2: 1,
      flatPeriod: 175,
      kickerPeriod: 108,
      earlyGradeShift: 0,
      features: [
        { kind: 'bridge', startM: 146, endM: 204, outerStartM: 126, outerEndM: 210, material: 'wood', isSecretIndex: 0 },
        { kind: 'tunnel', startM: 315, endM: 375, outerStartM: 288, outerEndM: 408, material: 'wood', isSecretIndex: 1 },
        { kind: 'bridge', startM: 574, endM: 636, outerStartM: 552, outerEndM: 644, material: 'steel', isSecretIndex: 2 },
        { kind: 'tunnel', startM: 866, endM: 928, outerStartM: 838, outerEndM: 960, material: 'steel', isSecretIndex: 3 },
      ],
    };
  }

  // Distinct per-level road waveform + shuffled route architecture + different starting terrain
  const levelSeedOffset = baseSeedOffset + levelNumber * 3.17 + rand() * 4.2;
  const phaseA = ((levelNumber * 1.45 + rand() * 1.8) % (Math.PI * 2));
  const phaseB = ((levelNumber * 2.15 + rand() * 2.2) % (Math.PI * 2));
  const phaseC = ((levelNumber * 0.95 + rand() * 2.4) % (Math.PI * 2));
  const mountainFlip = archetype % 2 === 1 ? -1 : 1;
  const mountainFreq1 = 0.017 + rand() * 0.016;
  const mountainFreq2 = 0.039 + rand() * 0.028;
  const rollerScale1 = 0.72 + rand() * 0.56;
  const rollerScale2 = 0.72 + rand() * 0.56;
  const flatPeriod = 132 + Math.floor(rand() * 78);
  const kickerPeriod = 78 + Math.floor(rand() * 52);
  const earlyGradeShift = (archetype === 1 || archetype === 3 ? -1 : 1) * (28 + rand() * 32);

  // Build unique bridge & tunnel sequence across the entire level distance
  const features: RouteFeatureSpec[] = [];
  const startWithTunnel = archetype === 2 || archetype === 4 || (levelNumber % 2 === 0 && rand() > 0.35);
  let cursorM = 104 + Math.floor(rand() * 74);
  let idx = 0;

  while (cursorM < maxDistanceM - 150) {
    let kind: 'bridge' | 'tunnel';
    if (idx === 0) {
      kind = startWithTunnel ? 'tunnel' : 'bridge';
    } else if (idx < 4) {
      const usedBridges = features.filter((f) => f.kind === 'bridge').length;
      const usedTunnels = features.filter((f) => f.kind === 'tunnel').length;
      if (usedBridges >= 2) kind = 'tunnel';
      else if (usedTunnels >= 2) kind = 'bridge';
      else kind = rand() > 0.5 ? 'bridge' : 'tunnel';
    } else {
      kind = rand() > 0.5 ? 'bridge' : 'tunnel';
    }

    const spanM = kind === 'bridge' ? 52 + Math.floor(rand() * 18) : 54 + Math.floor(rand() * 18);
    const startM = cursorM;
    const endM = startM + spanM;
    const outerStartM = startM - (kind === 'bridge' ? 22 : 28);
    const outerEndM = endM + (kind === 'bridge' ? 8 : 32);
    const material: 'wood' | 'steel' =
      stageId === 'moonnight' || idx >= 2 ? 'steel' : rand() > 0.45 ? 'wood' : 'steel';

    features.push({
      kind,
      startM,
      endM,
      outerStartM,
      outerEndM,
      material,
      isSecretIndex: idx < 4 ? idx : -1,
    });

    cursorM = endM + 135 + Math.floor(rand() * 125);
    idx++;
  }

  return {
    seedOffset: levelSeedOffset,
    archetype,
    phaseA,
    phaseB,
    phaseC,
    mountainFlip,
    mountainFreq1,
    mountainFreq2,
    rollerScale1,
    rollerScale2,
    flatPeriod,
    kickerPeriod,
    earlyGradeShift,
    features,
  };
}

export function computeRawTerrainY(
  stageId: StageId,
  x: number,
  seedOffset: number,
  levelNumber = 1,
  profile?: TerrainProfile,
  isTestTrack = false
): number {
  const m = x / PIXELS_PER_METER;
  const baseY = 420;

  // Flat starting pad (-20m..12m) so vehicle spawns cleanly
  if (m <= 12) {
    return baseY + Math.sin((m + 12) * 0.06) * 4;
  }

  const startBlend = smoothstep(12, 26, m);
  const progress = Math.min(2.0, m / 650);
  const safeLvl = Math.max(1, levelNumber);
  // Noticeably steeper, punchier hill climb difficulty from Level 1 onward and escalating fast per level
  const levelScale = 0.85 + Math.min(1.98, (safeLvl - 1) * 0.105);
  const archetype = profile?.archetype ?? 0;
  const phaseA = profile?.phaseA ?? 0;
  const phaseB = profile?.phaseB ?? 0;
  const phaseC = profile?.phaseC ?? 0;
  const mountainFlip = profile?.mountainFlip ?? 1;
  const mFreq1 = profile?.mountainFreq1 ?? 0.024;
  const mFreq2 = profile?.mountainFreq2 ?? 0.054;
  const rScale1 = profile?.rollerScale1 ?? 1;
  const rScale2 = profile?.rollerScale2 ?? 1;
  const flatPeriod = profile?.flatPeriod ?? 175;
  const kickerPeriod = profile?.kickerPeriod ?? 108;

  // Periodic flat breather zones so the road varies cleanly between flat, bumps, climbs, and drops
  const cyclePos = m % flatPeriod;
  const flatZone =
    1 -
    smoothstep(flatPeriod - 31, flatPeriod - 24, cyclePos) *
      (1 - smoothstep(flatPeriod - 12, flatPeriod - 5, cyclePos)) *
      0.72;

  // 0. Macro route contour unique to each archetype (early summit, deep valley, twin ridges, etc.)
  let macroContour = 0;
  if (archetype === 1) {
    // Early Summit Climb & High Plateau
    macroContour = -Math.sin(m * 0.011 + 0.3) * 95 * levelScale - smoothstep(25, 140, m) * 55;
  } else if (archetype === 2) {
    // Deep Valley Plunge into Cavern Basin
    macroContour = Math.sin(m * 0.013 + 0.6) * 90 * levelScale + smoothstep(22, 110, m) * (1 - smoothstep(160, 260, m)) * 68;
  } else if (archetype === 3) {
    // Twin Switchback Ridges
    macroContour = -Math.cos(m * 0.016 + phaseA * 0.4) * 88 * levelScale;
  } else if (archetype === 4) {
    // Rhythm Launch Bowls
    macroContour = Math.sin(m * 0.018 + 1.4) * 76 * levelScale + (profile?.earlyGradeShift ?? 0) * smoothstep(20, 90, m);
  } else if (archetype === 5) {
    // Sweeping Canyon Asymmetric Steps
    macroContour = (Math.sin(m * 0.009 + phaseB * 0.5) - 0.35 * Math.cos(m * 0.029)) * 96 * levelScale;
  }

  // 1. Mountain climbs & descents (unique phase & rhythm per level)
  const mountainAmp =
    (124 + progress * 92) * levelScale * Math.min(1, Math.max(0.48, m / 72));
  const mountainWave =
    mountainFlip *
    (-Math.sin(m * mFreq1 + seedOffset * 0.4 + phaseA) * mountainAmp -
      Math.sin(m * mFreq2 + seedOffset * 0.9 + phaseB) * (mountainAmp * 0.47));

  // 2. Smooth rolling hills and punchier bounce crests
  let rollers = 0;
  if (stageId === 'countryside') {
    rollers += Math.sin(m * 0.128 * rScale1 + seedOffset + phaseA) * (40 + progress * 22) * levelScale;
    rollers += Math.sin(m * 0.275 * rScale2 + seedOffset * 1.6 + phaseB) * (20 + progress * 13) * levelScale;
    rollers += Math.cos(m * 0.48 + seedOffset * 0.7 + phaseC) * (9 + progress * 6) * Math.min(1.85, levelScale);
  } else if (stageId === 'moonnight') {
    rollers += Math.sin(m * 0.115 * rScale1 + seedOffset + phaseA) * (42 + progress * 22) * levelScale;
    rollers += Math.sin(m * 0.255 * rScale2 + seedOffset * 1.3 + phaseB) * (22 + progress * 13) * levelScale;
    rollers += Math.cos(m * 0.46 + seedOffset * 1.1 + phaseC) * (8 + progress * 5.5) * Math.min(1.85, levelScale);
  } else if (stageId === 'glacier') {
    rollers += Math.sin(m * 0.125 * rScale1 + seedOffset + phaseA) * (44 + progress * 24) * levelScale;
    rollers += Math.sin(m * 0.265 * rScale2 + seedOffset * 2.0 + phaseB) * (22 + progress * 14) * levelScale;
    rollers += Math.sin(m * 0.5 + seedOffset * 0.9 + phaseC) * (10 + progress * 6.5) * Math.min(1.85, levelScale);
  } else if (stageId === 'desert') {
    rollers += Math.sin(m * 0.11 * rScale1 + seedOffset + phaseA) * (46 + progress * 24) * levelScale;
    rollers += Math.sin(m * 0.225 * rScale2 + seedOffset * 1.8 + phaseB) * (23 + progress * 13) * levelScale;
    rollers += Math.cos(m * 0.42 + seedOffset * 0.6 + phaseC) * (8 + progress * 5.5) * Math.min(1.85, levelScale);
  } else if (stageId === 'volcano') {
    rollers += Math.sin(m * 0.16 * rScale1 + seedOffset + phaseA) * (50 + progress * 26) * levelScale;
    rollers += Math.sin(m * 0.325 * rScale2 + seedOffset * 1.7 + phaseB) * (26 + progress * 15) * levelScale;
    rollers += Math.cos(m * 0.54 + seedOffset * 2.3 + phaseC) * (11 + progress * 7.5) * Math.min(1.9, levelScale);
  } else {
    rollers += Math.sin(m * 0.145 * rScale1 + seedOffset + phaseA) * (47 + progress * 24) * levelScale;
    rollers += Math.sin(m * 0.305 * rScale2 + seedOffset * 1.4 + phaseB) * (24 + progress * 14) * levelScale;
    rollers += Math.cos(m * 0.52 + seedOffset * 2.1 + phaseC) * (10 + progress * 6.5) * Math.min(1.85, levelScale);
  }

  // Softly calm high-frequency rollers/kickers across this level's bridges & cave exits
  const features = profile?.features ?? [
    { kind: 'bridge', startM: 146, endM: 204, outerStartM: 126, outerEndM: 210, material: 'wood', isSecretIndex: 0 },
    { kind: 'tunnel', startM: 315, endM: 375, outerStartM: 288, outerEndM: 408, material: 'wood', isSecretIndex: 1 },
    { kind: 'bridge', startM: 574, endM: 636, outerStartM: 552, outerEndM: 644, material: 'steel', isSecretIndex: 2 },
    { kind: 'tunnel', startM: 866, endM: 928, outerStartM: 838, outerEndM: 960, material: 'steel', isSecretIndex: 3 },
  ];

  let easeFactor = 0;
  for (const feat of features) {
    if (m < feat.outerStartM - 10 || m > feat.outerEndM + 10) continue;
    const strength = feat.kind === 'tunnel' ? 0.72 : 0.55;
    const fMask =
      smoothstep(feat.outerStartM - 4, feat.outerStartM + 10, m) *
      (1 - smoothstep(feat.outerEndM - 8, feat.outerEndM + 6, m)) *
      strength;
    if (fMask > easeFactor) easeFactor = fMask;
  }
  const secretEase = 1 - easeFactor;

  // 3. Moderate hill crests after 75m with level-specific kicker spacing (more kickers in Rhythm archetype)
  const kickerSlot = m % kickerPeriod;
  let kicker = 0;
  if (m > 75) {
    const rStart = kickerPeriod - 34;
    const rPeak = kickerPeriod - 19;
    const rEnd = kickerPeriod - 12;
    const dEnd = kickerPeriod - 2;
    const rise = smoothstep(rStart, rPeak, kickerSlot) * (1 - smoothstep(rPeak, rEnd, kickerSlot));
    const cliffDrop = smoothstep(rPeak, rPeak + 5, kickerSlot) * (1 - smoothstep(rEnd + 2, dEnd, kickerSlot));
    const kickerBoost = archetype === 4 ? 1.24 : 1.0;
    kicker = (-rise * 46 + cliffDrop * 32) * kickerBoost * Math.min(1.85, levelScale);
  }

  let h = macroContour * secretEase + mountainWave + (rollers + kicker) * flatZone * secretEase;

  // Dual-route approach ramps (lip at startM - 3.6m): fast cars launch onto upper deck, slow cars roll smoothly into underpass
  for (const feat of features) {
    if (m <= feat.outerStartM - 2 || m >= feat.outerEndM + 2) continue;
    const lipM = feat.startM - 3.6;
    if (feat.kind === 'bridge') {
      const rampUp =
        smoothstep(feat.outerStartM, lipM, m) *
        (1 - smoothstep(lipM, feat.startM + 2.2, m));
      const underDip =
        smoothstep(lipM - 0.4, feat.startM + 8.5, m) *
        (1 - smoothstep(feat.endM - 6, feat.outerEndM + 1, m));
      h -= rampUp * 34;
      h += underDip * 135;
    } else {
      const rampUp =
        smoothstep(feat.outerStartM, lipM, m) *
        (1 - smoothstep(lipM, feat.startM + 2.2, m));
      const dip =
        smoothstep(lipM - 0.4, feat.startM + 9.5, m) *
        (1 - smoothstep(feat.endM - 8, feat.endM + 8, m));
      h -= rampUp * 32;
      h += dip * 155;
    }
  }

  // Test Track keeps 0..140m super smooth and consistent around features while preserving hills after 155m
  if (isTestTrack && m < 155) {
    h *= 0.45;
    // Re-apply gentle speed-split launch kicker & underpass dip cleanly on test track
    for (const feat of features) {
      if (m <= feat.outerStartM - 2 || m >= feat.outerEndM + 2) continue;
      const lipM = feat.startM - 3.6;
      const rampUp =
        smoothstep(feat.outerStartM, lipM, m) *
        (1 - smoothstep(lipM, feat.startM + 2.2, m));
      const underDip =
        smoothstep(lipM - 0.4, feat.startM + 8.5, m) *
        (1 - smoothstep(feat.endM - 6, feat.outerEndM + 1, m));
      h -= rampUp * 26;
      h += underDip * 120;
    }
  }

  return baseY + h * startBlend;
}

function buildWorldFromProfile(
  stageId: StageId,
  maxDistanceM: number,
  levelNumber: number,
  seed: number,
  rand: () => number,
  profile: TerrainProfile,
  isTestTrack = false
): WorldStageData {
  const sampleStep = 8; // px
  const minX = -300;
  const maxX = maxDistanceM * PIXELS_PER_METER;
  const count = Math.ceil((maxX - minX) / sampleStep) + 2;
  const heights = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const x = minX + i * sampleStep;
    heights[i] = computeRawTerrainY(
      stageId,
      x,
      profile.seedOffset,
      levelNumber,
      profile,
      isTestTrack
    );
  }

  // Clamp maximum climb/descent grade across all stages & levels so steeper hills stay challenging yet drivable
  const frictionBonus = stageId === 'glacier' ? -0.07 : stageId === 'volcano' ? -0.04 : 0;
  const maxStepDy =
    sampleStep * (0.61 + frictionBonus + Math.min(0.38, (Math.max(1, levelNumber) - 1) * 0.022));
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 1; i < count; i++) {
      const dy = heights[i] - heights[i - 1];
      if (dy < -maxStepDy) heights[i] = heights[i - 1] - maxStepDy;
      else if (dy > maxStepDy * 1.18) heights[i] = heights[i - 1] + maxStepDy * 1.18;
    }
    for (let i = count - 2; i >= 0; i--) {
      const dy = heights[i] - heights[i + 1];
      if (dy < -maxStepDy * 1.18) heights[i] = heights[i + 1] - maxStepDy * 1.18;
      else if (dy > maxStepDy) heights[i] = heights[i + 1] + maxStepDy;
    }
  }

  const getY = (x: number): number => {
    const idxFloat = (x - minX) / sampleStep;
    const i0 = Math.max(0, Math.min(count - 2, Math.floor(idxFloat)));
    const frac = Math.max(0, Math.min(1, idxFloat - i0));
    return heights[i0] * (1 - frac) + heights[i0 + 1] * frac;
  };

  const secretNames: Record<
    StageId,
    Array<{ name: string; hint: string; kind: SecretArea['kind'] }>
  > = {
    countryside: [
      {
        name: 'Timber Canopy Bridge',
        hint: 'Hit the forest crest at speed to catch the high timber bridge',
        kind: 'bridge',
      },
      {
        name: 'Mossy Mine Shaft',
        hint: 'Smash the wooden barricade to drop into the lantern tunnel',
        kind: 'tunnel',
      },
      {
        name: 'Cedar Skyway',
        hint: 'Launch off the steep forest kicker onto the canopy deck',
        kind: 'bridge',
      },
      {
        name: 'Woodland Vault',
        hint: 'Dive beneath the stone arch past the old mine crates',
        kind: 'vault',
      },
    ],
    glacier: [
      {
        name: 'Frozen Dune Bridge',
        hint: 'Launch off the frosted sand cornice onto the upper bridge',
        kind: 'bridge',
      },
      {
        name: 'Permafrost Ice Cavern',
        hint: 'Drop beneath the frozen dune arch through the barricade',
        kind: 'tunnel',
      },
      {
        name: 'Steppe Wind Catwalk',
        hint: 'Power up the steep cold-desert lip to reach the steel gantry',
        kind: 'bridge',
      },
      {
        name: 'Altai Frost Vault',
        hint: 'Follow the glowing lanterns beneath the frozen steppe ridge',
        kind: 'vault',
      },
    ],
    canyon: [
      {
        name: 'Mesa Trestle',
        hint: 'Launch off the sandstone lip onto the canyon trestle',
        kind: 'bridge',
      },
      {
        name: 'Copper Vein Tunnel',
        hint: 'Crash through the quarry crates into the lower shaft',
        kind: 'tunnel',
      },
      {
        name: 'Redrock Sky Span',
        hint: 'Clear the gap onto the suspended iron catwalk',
        kind: 'bridge',
      },
      {
        name: 'Outlaw Canyon Vault',
        hint: 'Descend under the sandstone arch for the buried stash',
        kind: 'vault',
      },
    ],
    moonnight: [
      {
        name: 'Expressway Overpass',
        hint: 'Hit the asphalt ramp at speed onto the elevated highway span',
        kind: 'bridge',
      },
      {
        name: 'Metro Service Tunnel',
        hint: 'Smash the barrier to dive into the lit underground city tunnel',
        kind: 'tunnel',
      },
      {
        name: 'Harbor Steel Viaduct',
        hint: 'Bounce off the city ramp onto the neon steel skyway',
        kind: 'bridge',
      },
      {
        name: 'Subway Depot Vault',
        hint: 'Duck below the concrete arch under the midnight overpass',
        kind: 'vault',
      },
    ],
    desert: [
      {
        name: 'Oasis Palm Bridge',
        hint: 'Launch over the dawn dune lip onto the timber oasis span',
        kind: 'bridge',
      },
      {
        name: 'Buried Pyramid Hall',
        hint: 'Crash the dune crate to enter the lantern tomb',
        kind: 'tunnel',
      },
      {
        name: 'Mirage Steel Gantry',
        hint: 'Catch big air off the sand ridge to reach the high gantry',
        kind: 'bridge',
      },
      {
        name: 'Sunstone Catacomb',
        hint: 'Drop beneath the sandstone ridge for hidden desert gold',
        kind: 'vault',
      },
    ],
    volcano: [
      {
        name: 'Basalt Sky Bridge',
        hint: 'Leap off the cinder crest onto the iron caldera span',
        kind: 'bridge',
      },
      {
        name: 'Magma Tube Shaft',
        hint: 'Break through the quarry crates into the glowing lava tube',
        kind: 'tunnel',
      },
      {
        name: 'Obsidian Catwalk',
        hint: 'Clear the steep volcanic ridge onto the steel catwalk',
        kind: 'bridge',
      },
      {
        name: 'Ember Core Vault',
        hint: 'Dive beneath the caldera arch for the ember hoard',
        kind: 'vault',
      },
    ],
  };

  const names = secretNames[stageId];
  const platforms: PlatformSegment[] = [];
  const tunnels: TunnelCeiling[] = [];
  const secretAreas: SecretArea[] = [];

  const ensureSpeedSplitDip = (
    lipX: number,
    lipY: number,
    spanX1: number,
    spanX2: number,
    deckY1: number,
    deckY2: number,
    minClearancePx: number
  ) => {
    const padStart = lipX - 5 * PIXELS_PER_METER;
    const settleEnd = spanX1 + 8 * PIXELS_PER_METER;
    const climbStart = spanX2 - 14 * PIXELS_PER_METER;
    const joinX = spanX2 + 10 * PIXELS_PER_METER;
    const blendOutEnd = spanX2 + 22 * PIXELS_PER_METER;

    // Gentle launch pad right before lipX so steep downhill hills never pitch vehicles nose-first into the gap
    const approachEntryY = getY(padStart);
    const padTargetEndY = Math.min(lipY, approachEntryY + 14);
    const actualJoinGroundY = getY(joinX);
    const joinTargetY = Math.max(deckY2 + 4, Math.min(deckY2 + 44, actualJoinGroundY));

    for (let i = 0; i < count; i++) {
      const x = minX + i * sampleStep;
      if (x < padStart || x > blendOutEnd) continue;

      if (x <= lipX) {
        const tPad = smoothstep(padStart, lipX, x);
        // Smooth blend from entry ground toward gentle flat/slightly-rising takeoff crest at lipX
        const guidedY = approachEntryY * (1 - tPad) + padTargetEndY * tPad - Math.sin(tPad * Math.PI) * 8;
        heights[i] = heights[i] * (1 - tPad * 0.88) + guidedY * (tPad * 0.88);
        continue;
      }

      const actualLipY = getY(lipX);
      const tDeck = Math.max(0, Math.min(1, (x - spanX1) / Math.max(1, spanX2 - spanX1)));
      const deckY = deckY1 + (deckY2 - deckY1) * tDeck;
      const floorDepthY = deckY + minClearancePx;

      let targetY: number;
      if (x <= spanX1) {
        const tDrop = smoothstep(lipX, spanX1, x);
        targetY = actualLipY + 54 * tDrop;
        if (heights[i] < targetY) heights[i] = targetY;
      } else if (x <= settleEnd) {
        const tSettle = smoothstep(spanX1, settleEnd, x);
        targetY = (actualLipY + 54) * (1 - tSettle) + floorDepthY * tSettle;
        if (heights[i] < targetY) heights[i] = targetY;
      } else if (x <= climbStart) {
        if (heights[i] < floorDepthY) heights[i] = floorDepthY;
      } else if (x <= joinX) {
        // Gentle ramp starting after tunnel roof / under-span clearance and rejoining main grade cleanly
        const tClimb = smoothstep(climbStart, joinX, x);
        const startFloor = Math.max(heights[i], deckY + minClearancePx);
        targetY = startFloor * (1 - tClimb) + joinTargetY * tClimb;
        heights[i] = targetY;
      } else {
        const tOut = smoothstep(joinX, blendOutEnd, x);
        heights[i] = joinTargetY * (1 - tOut) + heights[i] * tOut;
      }
    }
  };

  const bridgeNames = names.filter((n) => n.kind === 'bridge');
  const tunnelNames = names.filter((n) => n.kind !== 'bridge');
  let bridgeNameCursor = 0;
  let tunnelNameCursor = 0;

  profile.features.forEach((feat, fIdx) => {
    const id = `${stageId}_lvl${levelNumber}_feat_${fIdx + 1}`;
    const hasSecret = feat.isSecretIndex >= 0;
    const lipM = feat.startM - 3.6;
    const lipX = lipM * PIXELS_PER_METER;
    const x1 = feat.startM * PIXELS_PER_METER;
    const x2 = feat.endM * PIXELS_PER_METER;
    const lipY = getY(lipX);

    if (feat.kind === 'bridge') {
      const midX = (x1 + x2) / 2;
      const exitGroundY = getY(x2 + 10 * PIXELS_PER_METER);
      const yStart = lipY + 2;
      const yEnd = Math.max(yStart - 40, Math.min(yStart + 175, exitGroundY - 2));
      const midY = Math.min(yStart, yEnd) - 12;

      ensureSpeedSplitDip(lipX, lipY, x1, x2, yStart, yEnd, 200);

      platforms.push(
        {
          id: `${id}_p1`,
          x1,
          y1: yStart,
          x2: midX,
          y2: midY,
          material: feat.material,
          secretAreaId: hasSecret ? id : undefined,
        },
        {
          id: `${id}_p2`,
          x1: midX,
          y1: midY,
          x2,
          y2: yEnd,
          material: feat.material,
          secretAreaId: hasSecret ? id : undefined,
        }
      );

      if (hasSecret) {
        const meta = bridgeNames[bridgeNameCursor % bridgeNames.length];
        bridgeNameCursor++;
        secretAreas.push({
          id,
          name: meta.name,
          hint: meta.hint,
          kind: meta.kind,
          startX: x1 + 60,
          endX: x2 - 40,
          triggerYMin: midY - 175,
          triggerYMax: Math.max(yStart, yEnd) + 15,
          bonusCoins: 50 + fIdx * 20,
        });
      }
    } else {
      const exitGroundY = getY(x2 + 10 * PIXELS_PER_METER);
      const yStart = lipY + 2;
      const yEnd = Math.max(yStart - 40, Math.min(yStart + 175, exitGroundY - 2));

      ensureSpeedSplitDip(lipX, lipY, x1, x2, yStart, yEnd, 246);

      // Enclosed dark cavern covers the full-clearance interior; rock overpass deck spans full x1..x2
      const tunX1 = x1 + 8 * PIXELS_PER_METER;
      const tunX2 = Math.max(tunX1 + 12 * PIXELS_PER_METER, x2 - 15 * PIXELS_PER_METER);
      const span = Math.max(1, x2 - x1);
      const roofY = yStart + (yEnd - yStart) * ((tunX1 - x1) / span) + 26;
      const roofYEnd = yStart + (yEnd - yStart) * ((tunX2 - x1) / span) + 26;

      tunnels.push({
        id: `${id}_tun`,
        x1: tunX1,
        x2: tunX2,
        roofY,
        roofYEnd,
        floorDip: 224,
        secretAreaId: hasSecret ? id : '',
      });
      platforms.push({
        id: `${id}_upper_mid`,
        x1,
        y1: yStart,
        x2,
        y2: yEnd,
        material: 'rock',
      });

      if (hasSecret) {
        const meta = tunnelNames[tunnelNameCursor % tunnelNames.length];
        tunnelNameCursor++;
        secretAreas.push({
          id,
          name: meta.name,
          hint: meta.hint,
          kind: meta.kind,
          startX: tunX1 + 20,
          endX: tunX2 - 20,
          triggerYMin: Math.min(roofY, roofYEnd) + 12,
          triggerYMax: Math.max(roofY, roofYEnd) + 380,
          bonusCoins: 75 + fIdx * 15,
        });
      }
    }
  });

  // Re-verify gentle drivable slope after feature adjustments (preserving speed-split crest & exit bank re-join)
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 1; i < count; i++) {
      const x = minX + i * sampleStep;
      const mHere = x / PIXELS_PER_METER;
      const nearSplit = profile.features.some(
        (f) =>
          (mHere >= f.startM - 4.5 && mHere <= f.startM + 4) ||
          (mHere >= f.endM - 14 && mHere <= f.endM + 4)
      );
      const inTun = tunnels.some((t) => x >= t.x1 && x <= t.x2);
      if (inTun || nearSplit) continue;
      const dy = heights[i] - heights[i - 1];
      if (dy < -maxStepDy * 1.05) heights[i] = heights[i - 1] - maxStepDy * 1.05;
      else if (dy > maxStepDy * 1.2) heights[i] = heights[i - 1] + maxStepDy * 1.2;
    }
    for (let i = count - 2; i >= 0; i--) {
      const x = minX + i * sampleStep;
      const mHere = x / PIXELS_PER_METER;
      const nearSplit = profile.features.some(
        (f) =>
          (mHere >= f.startM - 4.5 && mHere <= f.startM + 4) ||
          (mHere >= f.endM - 14 && mHere <= f.endM + 4)
      );
      const inTun = tunnels.some((t) => x >= t.x1 && x <= t.x2);
      if (inTun || nearSplit) continue;
      const dy = heights[i] - heights[i + 1];
      if (dy < -maxStepDy * 1.2) heights[i] = heights[i + 1] - maxStepDy * 1.2;
      else if (dy > maxStepDy * 1.05) heights[i] = heights[i + 1] + maxStepDy * 1.05;
    }
  }

  // Modest 5-coin clusters spaced cleanly along hills & crests
  const coins: CoinItem[] = [];
  let coinId = 1;

  for (let m = 28; m < maxDistanceM - 30; m += 40 + Math.floor(rand() * 14)) {
    const clusterLen = 2 + Math.floor(rand() * 2);
    for (let k = 0; k < clusterLen; k++) {
      const cx = (m + k * 3.0) * PIXELS_PER_METER;
      const cy = getY(cx) - 36 - Math.sin((k / Math.max(1, clusterLen - 1)) * Math.PI) * 14;
      coins.push({
        id: coinId++,
        x: cx,
        y: cy,
        value: 5,
        collected: false,
      });
    }
  }

  // Modest secret area coin caches
  for (const plat of platforms) {
    if (!plat.secretAreaId) continue;
    const steps = 4;
    for (let i = 1; i <= steps; i++) {
      const t = i / (steps + 1);
      const cx = plat.x1 + (plat.x2 - plat.x1) * t;
      const cy = plat.y1 + (plat.y2 - plat.y1) * t - 36;
      coins.push({
        id: coinId++,
        x: cx,
        y: cy,
        value: i === steps ? 10 : 5,
        collected: false,
        secretAreaId: plat.secretAreaId,
      });
    }
  }

  for (const tun of tunnels) {
    const steps = 5;
    for (let i = 1; i <= steps; i++) {
      const t = i / (steps + 1);
      const cx = tun.x1 + (tun.x2 - tun.x1) * t;
      const cy = getY(cx) - 38;
      coins.push({
        id: coinId++,
        x: cx,
        y: cy,
        value: i === Math.ceil(steps / 2) ? 25 : 5,
        collected: false,
        secretAreaId: tun.secretAreaId || undefined,
      });
    }
  }

  // Tension-balanced fuel pacing (~225m..242m gaps) placed strictly on shared single-lane road (never hidden under/over splits)
  const findSafeFuelMeter = (targetM: number): number => {
    for (const feat of profile.features) {
      if (targetM >= feat.outerStartM - 4 && targetM <= feat.outerEndM + 4) {
        return Math.max(60, feat.outerStartM - 6);
      }
    }
    return targetM;
  };

  const fuels: FuelItem[] = [];
  let fuelId = 1;
  for (let m = 242; m < maxDistanceM - 40; ) {
    const safeM = findSafeFuelMeter(m);
    const fx = 80 + safeM * PIXELS_PER_METER;
    fuels.push({
      id: fuelId++,
      x: fx,
      y: getY(fx) - 26,
      collected: false,
    });
    m = safeM + 182 + Math.floor(rand() * 14);
  }

  // Breakable wooden crates
  const crates: CrateItem[] = [];
  let crateId = 1;
  for (const tun of tunnels) {
    const cx = tun.x1 - 18;
    crates.push({
      id: crateId++,
      x: cx,
      y: getY(cx) - 18,
      width: 34,
      height: 36,
      broken: false,
      bonusCoins: 15,
    });
  }
  const crateStart = levelNumber <= 1 ? 110 : 95 + Math.floor(rand() * 45);
  for (let m = crateStart; m < maxDistanceM - 80; m += 215 + Math.floor(rand() * 40)) {
    const cx = 80 + m * PIXELS_PER_METER;
    crates.push({
      id: crateId++,
      x: cx,
      y: getY(cx) - 18,
      width: 32,
      height: 34,
      broken: false,
      bonusCoins: 10,
    });
  }

  return {
    stageId,
    levelNumber,
    seed,
    maxDistanceM,
    isTestTrack,
    secretAreas,
    platforms,
    tunnels,
    coins,
    fuels,
    crates,
    sampleStep,
    heights,
  };
}

export function buildWorldStage(
  stageId: StageId,
  maxDistanceM = 1600,
  levelNumber = 1
): WorldStageData {
  const seed = hashSeed(`${stageId}_lvl_${levelNumber}`);
  const rand = seededRand(seed);
  const profile = buildTerrainProfile(stageId, maxDistanceM, levelNumber, rand);
  return buildWorldFromProfile(stageId, maxDistanceM, levelNumber, seed, rand, profile, false);
}

export function buildTestModeWorld(stageId: StageId): WorldStageData {
  const maxDistanceM = 1200;
  const seed = hashSeed(`test_proving_ground_${stageId}`);
  const rand = seededRand(seed);
  const baseSeed = hashSeed(stageId);
  const profile: TerrainProfile = {
    seedOffset: (baseSeed % 1000) / 100,
    archetype: 0,
    phaseA: 0.25,
    phaseB: 0.65,
    phaseC: 0.1,
    mountainFlip: 1,
    mountainFreq1: 0.02,
    mountainFreq2: 0.048,
    rollerScale1: 0.85,
    rollerScale2: 0.85,
    flatPeriod: 150,
    kickerPeriod: 110,
    earlyGradeShift: 0,
    features: [
      // Bridge & Underpass #1 right near spawn (74m..130m) for instant speed-split testing
      { kind: 'bridge', startM: 74, endM: 128, outerStartM: 54, outerEndM: 140, material: 'wood', isSecretIndex: 0 },
      // Overpass & Lantern Tunnel #2 (245m..305m)
      { kind: 'tunnel', startM: 245, endM: 305, outerStartM: 222, outerEndM: 332, material: 'steel', isSecretIndex: 1 },
      // Steel Bridge & Underpass #3 (475m..535m)
      { kind: 'bridge', startM: 475, endM: 535, outerStartM: 454, outerEndM: 548, material: 'steel', isSecretIndex: 2 },
      // Second Overpass Tunnel #4 (760m..825m)
      { kind: 'tunnel', startM: 760, endM: 825, outerStartM: 736, outerEndM: 854, material: 'steel', isSecretIndex: 3 },
    ],
  };
  return buildWorldFromProfile(stageId, maxDistanceM, 1, seed, rand, profile, true);
}

export function getTerrainHeightAt(world: WorldStageData, x: number): number {
  const minX = -300;
  const idxFloat = (x - minX) / world.sampleStep;
  const maxIdx = world.heights.length - 2;
  const i0 = Math.max(0, Math.min(maxIdx, Math.floor(idxFloat)));
  const frac = Math.max(0, Math.min(1, idxFloat - i0));
  return world.heights[i0] * (1 - frac) + world.heights[i0 + 1] * frac;
}

export function getTerrainNormalAt(
  world: WorldStageData,
  x: number
): { nx: number; ny: number; slopeAngle: number } {
  const eps = 6;
  const yL = getTerrainHeightAt(world, x - eps);
  const yR = getTerrainHeightAt(world, x + eps);
  const dx = eps * 2;
  const dy = yR - yL;
  const len = Math.hypot(dx, dy) || 1;
  const nx = dy / len;
  const ny = -dx / len;
  const slopeAngle = Math.atan2(dy, dx);
  return { nx, ny, slopeAngle };
}

export interface SurfaceContactQuery {
  y: number;
  nx: number;
  ny: number;
  surfaceType: 'terrain' | 'bridge' | 'tunnel';
}

export function getTunnelRoofYAt(tun: TunnelCeiling, x: number): number {
  const endY = tun.roofYEnd ?? tun.roofY;
  const t = Math.max(0, Math.min(1, (x - tun.x1) / Math.max(1, tun.x2 - tun.x1)));
  return tun.roofY + (endY - tun.roofY) * t;
}

export function queryBestWheelSurface(
  world: WorldStageData,
  wheelX: number,
  wheelCenterY: number,
  wheelRadius: number
): SurfaceContactQuery {
  const groundY = getTerrainHeightAt(world, wheelX);
  const groundNorm = getTerrainNormalAt(world, wheelX);

  let best: SurfaceContactQuery = {
    y: groundY,
    nx: groundNorm.nx,
    ny: groundNorm.ny,
    surfaceType: 'terrain',
  };

  for (const tun of world.tunnels) {
    if (wheelX >= tun.x1 && wheelX <= tun.x2 && wheelCenterY > getTunnelRoofYAt(tun, wheelX) + 8) {
      best.surfaceType = 'tunnel';
    }
  }

  for (const plat of world.platforms) {
    if (wheelX >= plat.x1 && wheelX <= plat.x2) {
      const t = (wheelX - plat.x1) / Math.max(1, plat.x2 - plat.x1);
      const platY = plat.y1 + (plat.y2 - plat.y1) * t;
      if (wheelCenterY <= platY + Math.min(10, wheelRadius * 0.4) && platY < best.y) {
        const dx = plat.x2 - plat.x1;
        const dy = plat.y2 - plat.y1;
        const len = Math.hypot(dx, dy) || 1;
        best = {
          y: platY,
          nx: dy / len,
          ny: -dx / len,
          surfaceType: 'bridge',
        };
      }
    }
  }

  return best;
}
