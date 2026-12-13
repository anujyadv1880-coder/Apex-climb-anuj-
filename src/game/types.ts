export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover' | 'level_complete';

export type GameMode = 'career' | 'test';

export type CarSoundMode = 'balanced' | 'sport' | 'heavy';

export type VehicleId =
  | 'jeep'
  | 'dirtbike'
  | 'monster'
  | 'scooter'
  | 'minibus'
  | 'sportcar'
  | 'superbike'
  | 'chopper'
  | 'rally'
  | 'rover'
  | 'megamonster'
  | 'tractor';

export type DriverId = 'bill' | 'maya' | 'vik' | 'zara' | 'kabir' | 'elena';

export type StageId =
  | 'countryside'
  | 'glacier'
  | 'canyon'
  | 'moonnight'
  | 'desert'
  | 'volcano';

export type RimStyle = 'steel' | 'alloy' | 'spoke' | 'beadlock';

export type UpgradeKey = 'engine' | 'gearbox' | 'suspension' | 'brakes' | 'tires' | 'fuel';

export interface UpgradeLevels {
  engine: number; // 1..20 (Top Speed)
  gearbox: number; // 1..20 (Climb Torque)
  suspension: number; // 1..20 (Spring Travel & Rebound)
  brakes: number; // 1..20 (Brake Bite & Downhill Control)
  tires: number; // 1..20 (Traction Grip)
  fuel: number; // 1..20 (Fuel Tank & Efficiency)
}

export interface VehicleCustomStyle {
  paintColor: string;
  accentColor: string;
  rimStyle: RimStyle;
  hasRoofRack: boolean;
  hasSpoiler: boolean;
}

export interface DriverSpec {
  id: DriverId;
  name: string;
  title: string;
  unlockCost: number;
  helmetColor: string;
  visorColor: string;
  suitColor: string;
  stripeColor: string;
}

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  category: 'Car' | 'Bike' | 'Scooter' | 'Bus' | 'Monster' | '4x4' | 'Tractor';
  tagline: string;
  unlockCost: number;
  chassisLength: number; // px (world units: 1m = 22px)
  chassisHeight: number;
  wheelBase: number;
  rearWheelOffsetX: number;
  frontWheelOffsetX: number;
  wheelRadius: number;
  suspensionRest: number;
  baseMass: number;
  baseInertia: number;
  baseEngineTorque: number;
  baseTopSpeed: number;
  baseBrakePower: number;
  baseSuspensionStiffness: number;
  baseSuspensionDamping: number;
  frontSpringStiffnessMult: number; // extra lively front spring bounce
  springPopBoost: number; // zero-G jump rebound multiplier
  baseGrip: number;
  baseFuelCapacity: number;
  fuelBurnRate: number;
  airTorque: number;
  awd: boolean;
  driverSeatX: number;
  driverSeatY: number;
  headOffsetY: number;
  headRadius: number;
  defaultStyle: VehicleCustomStyle;
}

export interface ComputedVehicleStats {
  engineTorque: number;
  topSpeed: number;
  brakePower: number;
  suspensionStiffness: number;
  suspensionDamping: number;
  frontSpringStiffnessMult: number;
  springPopBoost: number;
  suspensionTravel: number;
  tireGrip: number;
  fuelCapacity: number;
  fuelBurnRate: number;
  airTorque: number;
}

export interface StageConfig {
  id: StageId;
  name: string;
  country: string;
  region: string;
  biome: string;
  subRegions: [string, string, string];
  subtitle: string;
  timeOfDay: 'day' | 'dusk' | 'sunset' | 'night' | 'dawn';
  unlockCost: number;
  gravity: number;
  groundFriction: number;
  rollingResistance: number;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  sunColor: string;
  mountainFar: string;
  mountainNear: string;
  surfaceTop: string;
  surfaceEdge: string;
  soilTop: string;
  soilDeep: string;
  rockAccent: string;
  particleColor: string;
  ambientMist: string;
}

export interface SecretArea {
  id: string;
  name: string;
  hint: string;
  kind: 'bridge' | 'tunnel' | 'cliff' | 'vault';
  startX: number;
  endX: number;
  triggerYMin: number;
  triggerYMax: number;
  bonusCoins: number;
}

export interface PlatformSegment {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  material: 'wood' | 'steel' | 'rock';
  secretAreaId?: string;
}

export interface TunnelCeiling {
  id: string;
  x1: number;
  x2: number;
  roofY: number;
  roofYEnd?: number;
  floorDip: number;
  secretAreaId: string;
}

export interface CoinItem {
  id: number;
  x: number;
  y: number;
  value: 1 | 5 | 10 | 25 | 100;
  collected: boolean;
  secretAreaId?: string;
}

export interface FuelItem {
  id: number;
  x: number;
  y: number;
  collected: boolean;
}

export interface CrateItem {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  broken: boolean;
  bonusCoins: number;
}

export interface WheelState {
  offsetX: number;
  radius: number;
  worldX: number;
  worldY: number;
  compression: number;
  prevCompression: number;
  spinAngle: number;
  angularVel: number;
  onGround: boolean;
  groundNormalX: number;
  groundNormalY: number;
  surfaceType: 'terrain' | 'bridge' | 'tunnel';
}

export type DeathReason = 'head_impact' | 'out_of_fuel' | null;

export interface CarPhysicsState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angularVel: number;
  frontWheel: WheelState;
  rearWheel: WheelState;
  fuel: number;
  maxFuel: number;
  rpm: number;
  speedKmh: number;
  distanceM: number;
  maxDistanceM: number;
  coinsRun: number;
  alive: boolean;
  deathReason: DeathReason;
  deathTimer: number;
  outOfFuelTimer: number;
  headX: number;
  headY: number;
  headBobY: number;
  headBobVel: number;
  airTime: number;
  accumulatedFlipAngle: number;
  flipsCount: number;
  wheelieTime: number;
  invulnerableTimer: number;
  hitstopTimer: number;
  trauma: number;
  inSecretAreaId: string | null;
  levelCompleted: boolean;
}

export interface InputState {
  gas: boolean;
  brake: boolean;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'dust' | 'smoke' | 'spark' | 'wood' | 'coin';
}

export interface FloatingPopup {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface StuntCallout {
  id: number;
  title: string;
  subtitle: string;
  coins: number;
  color: string;
  timer: number;
}

export interface RunSummary {
  level: number;
  targetDistanceM: number;
  levelBonusCoins: number;
  distanceM: number;
  bestDistanceM: number;
  isNewRecord: boolean;
  coinsEarned: number;
  secretsFound: string[];
  flipsCount: number;
  deathReason: DeathReason;
}

export type AirSensitivity = 'smooth' | 'normal' | 'pro';

export interface DrivingSettings {
  musicVolume: number; // 0..1
  vehicleVolume: number; // 0..1
  carSoundMode: CarSoundMode;
  swapPedals: boolean;
  airControl: AirSensitivity;
  cameraShake: boolean;
  audioMixVersion?: number;
}

export interface SaveData {
  coins: number;
  selectedVehicle: VehicleId;
  selectedDriver: DriverId;
  selectedStage: StageId;
  unlockedVehicles: VehicleId[];
  unlockedDrivers: DriverId[];
  unlockedStages: StageId[];
  globalLevel: number; // unified level shared across all maps (1..N+)
  stageLevels: Record<StageId, number>; // kept synced with globalLevel for backwards compatibility
  upgrades: Record<VehicleId, UpgradeLevels>;
  styles: Record<VehicleId, VehicleCustomStyle>;
  bestDistances: Record<StageId, number>;
  discoveredSecrets: Record<StageId, string[]>;
  muted: boolean;
  settings: DrivingSettings;
}
