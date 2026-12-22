export type TransmissionMode = 'auto' | 'manual';

export type CameraMode = 'chase' | 'wide' | 'hood' | 'cockpit' | 'aerial';

export type RaceMode = 'race' | 'time_trial';

export type TimeOfDay = 'auto' | 'amanecer' | 'dia' | 'atardecer' | 'noche';

export type WeatherMode = 'despejado' | 'lluvia';

export type Drivetrain = 'RWD' | 'AWD' | 'FWD';

export type CarBodyShape =
  | 'sport'
  | 'hyper'
  | 'rally'
  | 'muscle'
  | 'sedan'
  | 'taxi'
  | 'police'
  | 'pickup'
  | 'suv'
  | 'formula'
  | 'moto'
  | 'truck'
  | 'humvee'
  | 'drift';

export type CarCategory =
  | 'Superdeportivo'
  | 'Fórmula'
  | 'Rally'
  | 'Muscle'
  | 'Turismo'
  | 'Off-Road'
  | 'Moto'
  | 'Especial'
  | 'Personalizado';

export interface CarDef {
  id: string;
  name: string;
  category: CarCategory;
  shape: CarBodyShape;
  defaultColor: string;
  accentColor: string;
  maxKmh: number;
  accel: number; // 1..100 rating
  handling: number; // 1..100 rating
  nitroPower: number; // 1..100 rating
  driftFactor: number; // 0.7..1.38
  mass: number;
  gears: 5 | 6;
  defaultTrans: TransmissionMode;
  price: number;
  engineTone: 'v8' | 'v10' | 'turbo' | 'moto' | 'diesel' | 'sedan';
  length: number; // meters
  width: number; // meters
  description: string;
  hp?: number;
  drivetrain?: Drivetrain;
  fuelBurnMul?: number;
  isReal?: boolean;
  isCustom?: boolean;
}

export type ChassisMaterial = 'steel' | 'aluminum' | 'carbon';
export type CustomEngineType =
  | 'i4_turbo'
  | 'rotary'
  | 'v6_biturbo'
  | 'v8_na'
  | 'v8_super'
  | 'v10'
  | 'v12'
  | 'ev_tri';
export type TireCompound = 'street' | 'semislick' | 'slick' | 'offroad';

export interface CustomCarBlueprint {
  id: string;
  name: string;
  chassisShape: Exclude<CarBodyShape, 'taxi' | 'police' | 'moto'>;
  chassisMaterial: ChassisMaterial;
  engineType: CustomEngineType;
  drivetrain: Drivetrain;
  gears: 5 | 6;
  defaultTrans: TransmissionMode;
  tireCompound: TireCompound;
  suspensionLevel: 0 | 1 | 2;
  brakesLevel: 0 | 1 | 2;
  nitroLevel: 0 | 1 | 2;
  spoiler: SpoilerStyle;
  bodyKit: BodyKitStyle;
  rims: RimStyle;
  exhaust: ExhaustStyle;
  color: string;
  accentColor: string;
}

export type TrackTheme =
  | 'sierra'
  | 'gp'
  | 'canyon'
  | 'neon'
  | 'oval'
  | 'city'
  | 'metropolis'
  | 'harbor';

export interface TrackPoint {
  x: number;
  y: number;
  z: number;
}

export interface TrackDef {
  id: string;
  name: string;
  location: string;
  theme: TrackTheme;
  routeType?: 'circuit' | 'sprint';
  difficulty: 'Fácil' | 'Media' | 'Alta';
  laps: number;
  roadWidth: number; // meters
  defaultTime: Exclude<TimeOfDay, 'auto'>;
  prizeFirst: number;
  prizeSecond: number;
  prizeThird: number;
  description: string;
  points: TrackPoint[];
  boostPositions: number[]; // normalized 0..1 spline fractions
}

export interface PaintSwatch {
  id: string;
  name: string;
  hex: string;
}

export interface RacerHudEntry {
  id: string;
  name: string;
  isPlayer: boolean;
  color: string;
  position: number;
  lap: number;
  progress: number; // 0..1 along spline
  finished: boolean;
  finishTimeMs: number;
  carName: string;
  isRemote?: boolean;
}

export type DamageZone = 'front' | 'rear' | 'left' | 'right';

export interface RaceHudSnapshot {
  phase: 'countdown' | 'racing' | 'finished';
  countdownText: string; // '3' | '2' | '1' | '¡YA!'
  position: number;
  totalRacers: number;
  lap: number;
  totalLaps: number;
  trackClosed: boolean;
  trafficCount: number;
  raceTimeMs: number;
  currentLapMs: number;
  bestLapMs: number | null;
  speedKmh: number;
  rpm: number; // 1000..8400
  rpmNorm: number; // 0..1
  gear: string; // 'R' | 'N' | '1'..'6'
  trans: TransmissionMode;
  nitro: number; // 0..100
  nitroActive: boolean;
  drifting: boolean;
  slipstream: boolean;
  wrongWay: boolean;
  cameraMode: CameraMode;
  banner: string | null;
  standings: RacerHudEntry[];
  minimapPoints: { x: number; z: number; isPlayer: boolean; color: string }[];
  trackOutline: { x: number; z: number }[];
  pitLocation: { x: number; z: number };
  lightsOn: boolean;
  sirenOn: boolean;
  // Realistic telemetry: odometer, fuel, tires, damage & pit stop
  odometerKm: number;
  tripKm: number;
  fuelPct: number; // 0..100
  fuelLiters: number;
  tires: [number, number, number, number]; // FL, FR, RL, RR 0..100
  puncturedTires: [boolean, boolean, boolean, boolean];
  bodyHealth: number; // 0..100 (0 = totaled)
  zoneDamage: Record<DamageZone, number>; // 0..100 damage % per zone
  totaled: boolean;
  inPitZone: boolean;
  pitProgress: number; // 0..1
  pitStopOpen: boolean;
  engineSputter: boolean;
  needsPitAssist: boolean;
}

export type PaintFinish = 'metallic' | 'matte' | 'chrome' | 'pearl';
export type LiveryStyle = 'none' | 'stripes' | 'side' | 'twotone';
export type SpoilerStyle = 'stock' | 'street' | 'gt' | 'dual';
export type RimStyle = 'silver' | 'gold' | 'black' | 'bronze' | 'chrome';
export type BodyKitStyle = 'stock' | 'sport' | 'wide';
export type NeonColor = 'none' | '#06b6d4' | '#f59e0b' | '#ef4444' | '#22c55e' | '#a855f7';
export type TintStyle = 'clear' | 'smoke' | 'limo';
export type ExhaustStyle = 'stock' | 'sport' | 'titanium';

export interface CarTuning {
  // Estética
  finish: PaintFinish;
  livery: LiveryStyle;
  spoiler: SpoilerStyle;
  rims: RimStyle;
  bodyKit: BodyKitStyle;
  neon: NeonColor;
  tint: TintStyle;
  exhaust: ExhaustStyle;
  // Motor y Rendimiento (niveles 0..3 / 0..2)
  engineLevel: number; // 0: Stock, 1: Filtro Sport, 2: Turbo Street, 3: Biturbo Pro
  transLevel: number; // 0: Stock, 1: Caja Corta, 2: Secuencial Racing
  suspensionLevel: number; // 0: Stock, 1: Muelles Sport, 2: Coilovers Pro
  brakesLevel: number; // 0: Stock, 1: Ventilados, 2: Carbocerámicos
  nitroLevel: number; // 0: Stock, 1: Inyección Doble, 2: Tanque Pro N2O
}

export interface RaceSetup {
  carId: string;
  carDef?: CarDef;
  carColor: string;
  tuning: CarTuning;
  trans: TransmissionMode;
  trackId: string;
  mode: RaceMode;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  initialOdometerKm: number;
  online?: OnlineRaceSetup;
}

export interface OnlineRoomSettings {
  trackId: string;
  mode: RaceMode;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  fillWithAi: boolean;
}

export interface OnlinePlayerInfo {
  id: string;
  name: string;
  carId: string;
  carName: string;
  color: string;
  ready: boolean;
  isHost: boolean;
  connected: boolean;
  finished: boolean;
  finishTimeMs: number;
  bestLapMs: number | null;
  slot: number;
}

export interface OnlineRoomSummary {
  code: string;
  hostName: string;
  trackId: string;
  mode: RaceMode;
  phase: 'lobby' | 'countdown' | 'racing' | 'finished';
  playerCount: number;
  maxPlayers: number;
  fillWithAi: boolean;
}

export interface OnlineRoomState {
  code: string;
  hostId: string;
  phase: 'lobby' | 'countdown' | 'racing' | 'finished';
  settings: OnlineRoomSettings;
  players: OnlinePlayerInfo[];
  startedAtMs: number | null;
  matchId: string | null;
  results: OnlineMatchResultEntry[];
  maxPlayers: number;
}

export interface OnlineGridSlot {
  playerId: string;
  name: string;
  carId: string;
  carName: string;
  color: string;
  slot: number;
  isHost: boolean;
}

export interface OnlineRaceSetup {
  roomCode: string;
  matchId: string;
  playerId: string;
  playerName: string;
  grid: OnlineGridSlot[];
  fillWithAi: boolean;
}

export interface RemotePlayerTelemetry {
  playerId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  steerAngle: number;
  driftAngle: number;
  gear: number;
  nitroActive: boolean;
  lap: number;
  sampleIdx: number;
  totalProgress: number;
  punctured: [boolean, boolean, boolean, boolean];
  bodyHealth: number;
  lightsOn: boolean;
  sirenOn: boolean;
}

export interface OnlineMatchResultEntry {
  playerId: string;
  name: string;
  carName: string;
  color: string;
  position: number;
  finished: boolean;
  finishTimeMs: number;
  bestLapMs: number | null;
}

export interface OnlineLeaderboardPlayer {
  name: string;
  wins: number;
  podiums: number;
  races: number;
  bestTimeMs: number | null;
  bestTrackId: string | null;
  lastCarName: string;
  lastColor: string;
  lastPlayedAt: string;
}

export interface OnlineLeaderboardMatch {
  matchId: string;
  roomCode: string;
  trackId: string;
  mode: RaceMode;
  playedAt: string;
  winnerName: string;
  winnerCarName: string;
  winnerTimeMs: number;
  participants: OnlineMatchResultEntry[];
}

export interface OnlineLeaderboardResponse {
  players: OnlineLeaderboardPlayer[];
  matches: OnlineLeaderboardMatch[];
  totalMatches: number;
}

export type HudWidgetId =
  | 'topLeft'
  | 'minimap'
  | 'topRight'
  | 'steering'
  | 'actions'
  | 'cluster'
  | 'shifter'
  | 'pedals';

export interface HudWidgetConfig {
  xPct: number; // 0..100 viewport center X percentage
  yPct: number; // 0..100 viewport center Y percentage
  scale: number; // 0.65..1.5
  visible: boolean;
}

export type HudLayout = Record<HudWidgetId, HudWidgetConfig>;

export interface CareerSave {
  credits: number;
  unlockedCars: string[];
  customCars: CustomCarBlueprint[];
  unlockAllSandbox: boolean;
  bestLaps: Record<string, number>; // trackId -> ms
  wins: Record<string, number>; // trackId -> count
  odometerKmByCar: Record<string, number>; // carId -> total km driven
  totalRaces: number;
  totalWins: number;
  selectedCarId: string;
  selectedColors: Record<string, string>;
  tuningByCar: Record<string, CarTuning>;
  unlockedPartsByCar: Record<string, string[]>; // e.g. 'engine:2', 'spoiler:gt'
  preferredTransByCar: Record<string, TransmissionMode>;
  selectedTrackId: string;
  radioStation: number;
  sfxEnabled: boolean;
  musicEnabled: boolean;
  volume: number;
  showTouchControls: 'auto' | 'always' | 'off';
  steerMode: 'wheel' | 'buttons';
  hudLayout: HudLayout;
}
