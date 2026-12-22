import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  applyCarDent,
  BuiltCar3D,
  buildCar3D,
  repairCarDents,
  updateCarLiveDashboard,
} from './carBuilder3d';
import {
  computeTunedStats,
  DEFAULT_CAR_TUNING,
  PAINT_SWATCHES,
  RACING_CARS,
  RACING_TRACKS,
} from './racingCatalog';
import { RacingAudio } from './racingAudio';
import { LocalTelemetryPayload } from './multiplayerClient';
import {
  CameraMode,
  CarDef,
  DamageZone,
  RaceHudSnapshot,
  RaceSetup,
  RacerHudEntry,
  RemotePlayerTelemetry,
  TimeOfDay,
  TrackDef,
  TransmissionMode,
} from './racingTypes';
import { BuiltTrack3D, buildTrack3D } from './trackBuilder3d';

const _v3 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();

const AI_NAMES = [
  'Mateo V.',
  'Sofía R.',
  'Carlos M.',
  'Valeria G.',
  'Diego S.',
];

const GEAR_RATIOS_5 = [0.24, 0.44, 0.65, 0.84, 1.03];
const GEAR_TORQUE_5 = [1.65, 1.32, 1.12, 0.96, 0.84];
const GEAR_RATIOS_6 = [0.20, 0.36, 0.53, 0.70, 0.86, 1.04];
const GEAR_TORQUE_6 = [1.72, 1.42, 1.22, 1.06, 0.93, 0.82];

const TANK_LITERS = 55;

const TIME_PALETTES: Record<
  Exclude<TimeOfDay, 'auto'>,
  {
    sky: number;
    fog: number;
    sunColor: number;
    sunInt: number;
    sunPos: [number, number, number];
    hemiSky: number;
    hemiGround: number;
    hemiInt: number;
    exposure: number;
    night: boolean;
  }
> = {
  amanecer: {
    sky: 0xe69f78,
    fog: 0xdeab8f,
    sunColor: 0xffc48e,
    sunInt: 2.1,
    sunPos: [260, 85, 120],
    hemiSky: 0xffcfa8,
    hemiGround: 0x5c4338,
    hemiInt: 0.75,
    exposure: 1.08,
    night: false,
  },
  dia: {
    sky: 0x74b9eb,
    fog: 0x99cce8,
    sunColor: 0xfff6e3,
    sunInt: 2.75,
    sunPos: [180, 280, 140],
    hemiSky: 0xbae0ff,
    hemiGround: 0x4f5a40,
    hemiInt: 0.9,
    exposure: 1.08,
    night: false,
  },
  atardecer: {
    sky: 0xd9684e,
    fog: 0xc9735d,
    sunColor: 0xff934f,
    sunInt: 2.35,
    sunPos: [-260, 68, 120],
    hemiSky: 0xf28d6e,
    hemiGround: 0x38283a,
    hemiInt: 0.78,
    exposure: 1.12,
    night: false,
  },
  noche: {
    sky: 0x091122,
    fog: 0x0d172c,
    sunColor: 0x7ea2e0,
    sunInt: 0.82,
    sunPos: [-120, 210, -140],
    hemiSky: 0x263f70,
    hemiGround: 0x131722,
    hemiInt: 0.56,
    exposure: 1.24,
    night: true,
  },
};

type AiPersonality = 'aggressive' | 'clean' | 'technical';

interface RacerState {
  id: string;
  name: string;
  isPlayer: boolean;
  carDef: CarDef;
  tunedStats: ReturnType<typeof computeTunedStats>;
  color: string;
  built: BuiltCar3D;
  x: number;
  y: number;
  z: number;
  yaw: number; // forward = (+cos(yaw), +sin(yaw))
  speed: number; // m/s forward
  steerAngle: number;
  driftAngle: number;
  wheelRot: number;
  suspPitch: number;
  suspRoll: number;
  gear: number; // -1=R, 0=N, 1..gears
  rpmNorm: number; // 0..1
  nitro: number; // 0..100
  nitroActive: boolean;
  boostTimer: number;
  shiftBoostTimer: number;
  sampleIdx: number;
  lap: number; // 1..totalLaps
  checkpointQuarter: number; // 0..3 must pass sectors in order
  totalProgress: number; // lap + splineT
  finished: boolean;
  finishTimeMs: number;
  lapStartMs: number;
  bestLapMs: number | null;
  aiTargetLane: number;
  aiSkill: number;
  aiLaneTimer: number;
  aiPersonality: AiPersonality;
  aiNeedPit: boolean;
  // Realism: Odometer, Fuel, Tire Wear & Punctures, Structural Dents, Pit Service
  tripMeters: number;
  fuelPct: number; // 0..100
  tires: [number, number, number, number]; // FL, FR, RL, RR
  punctured: [boolean, boolean, boolean, boolean];
  bodyHealth: number; // 0..100
  zoneDamage: Record<DamageZone, number>;
  totaled: boolean;
  damageCooldown: number;
  aiTotaledTimer: number;
  inPitZone: boolean;
  pitProgress: number; // 0..1
  pitServicedThisPass: boolean;
  hazardCooldown: number;
  lowFuelAlerted: boolean;
  slipstream: boolean;
  isRemoteHuman?: boolean;
  remoteId?: string;
  remoteNameSprite?: THREE.Sprite;
  remoteTarget?: RemotePlayerTelemetry & { receivedAt: number };
}

interface TrafficCar {
  id: string;
  carDef: CarDef;
  built: BuiltCar3D;
  sampleIdx: number;
  subT: number; // fractional offset within sample spacing
  dir: 1 | -1; // 1 = with race direction, -1 = oncoming opposite lane
  laneLat: number;
  baseSpeed: number; // m/s
  speed: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  wheelRot: number;
  stunTimer: number;
  pushLat: number;
  pushYaw: number;
  color: string;
}

interface SmokeParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export interface RaceTouchInput {
  gas: boolean;
  brake: boolean;
  steer: number; // -1..1
  drift: boolean;
  nitro: boolean;
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class RacingEngine3D {
  private mountEl: HTMLElement;
  private setup: RaceSetup;
  private audio: RacingAudio;
  private onHud: (snap: RaceHudSnapshot) => void;
  private onContextLostCb?: () => void;
  private onLocalFinishCb?: (finishTimeMs: number, bestLapMs: number | null) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private sunLight: THREE.DirectionalLight;

  private trackDef: TrackDef;
  private builtTrack: BuiltTrack3D;
  private racers: RacerState[] = [];
  private trafficCars: TrafficCar[] = [];
  private playerRacer!: RacerState;

  private transMode: TransmissionMode;
  private cameraMode: CameraMode = 'chase';
  private paused = false;
  private pitStopOpen = false;
  private nightMode = false;
  private destroyed = false;
  private hornCooldown = 0;

  private phase: 'countdown' | 'racing' | 'finished' = 'countdown';
  private countdownTimer = 3.6;
  private lastCountdownStep = 4;
  private raceTimeMs = 0;
  private banner: string | null = null;
  private bannerTimer = 0;
  private hudEmitTimer = 0;
  private elapsed = 0;
  private wrongWayTimer = 0;

  private keysDown = new Set<string>();
  private touchInput: RaceTouchInput = {
    gas: false,
    brake: false,
    steer: 0,
    drift: false,
    nitro: false,
  };

  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camInitialized = false;

  private smokePool: SmokeParticle[] = [];
  private smokeSpawnTimer = 0;
  private rainPoints: THREE.Points | null = null;

  private clock = new THREE.Clock();
  private frameId = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    mountEl: HTMLElement,
    setup: RaceSetup,
    audio: RacingAudio,
    onHud: (snap: RaceHudSnapshot) => void,
    onContextLost?: () => void,
    onLocalFinish?: (finishTimeMs: number, bestLapMs: number | null) => void
  ) {
    this.mountEl = mountEl;
    this.setup = setup;
    this.audio = audio;
    this.onHud = onHud;
    this.onContextLostCb = onContextLost;
    this.onLocalFinishCb = onLocalFinish;
    this.transMode = setup.trans;

    this.trackDef = RACING_TRACKS.find((t) => t.id === setup.trackId) ?? RACING_TRACKS[0];
    const resolvedTime = setup.timeOfDay === 'auto' ? this.trackDef.defaultTime : setup.timeOfDay;
    const pal = TIME_PALETTES[resolvedTime];
    this.nightMode = pal.night;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = pal.exposure;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = Math.max(300, mountEl.clientWidth || window.innerWidth);
    const h = Math.max(200, mountEl.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    mountEl.innerHTML = '';
    mountEl.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(pal.sky);
    this.scene.fog = new THREE.Fog(pal.fog, 140, pal.night ? 460 : 660);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(64, w / h, 0.25, 1100);

    // 3-Point Outdoor Racing Lighting
    const hemi = new THREE.HemisphereLight(pal.hemiSky, pal.hemiGround, pal.hemiInt);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(pal.sunColor, pal.sunInt);
    this.sunLight.position.set(pal.sunPos[0], pal.sunPos[1], pal.sunPos[2]);
    this.sunLight.castShadow = !this.isSoftwareGl;
    if (this.sunLight.castShadow) {
      this.sunLight.shadow.mapSize.set(1024, 1024);
      const d = 90;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.near = 10;
      this.sunLight.shadow.camera.far = 550;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Build 3D Track (includes Gasolinera / Pit Stop & Road Hazards)
    this.builtTrack = buildTrack3D(this.trackDef, this.renderer, this.isSoftwareGl);
    this.scene.add(this.builtTrack.group);

    // Spawn Racers (Player + 5 smart AI in Race Mode, or Player solo in Time Trial)
    this.spawnGrid(pal.night);

    // Spawn Real Ambient Civilian Traffic on EVERY track & city street
    this.spawnTraffic(pal.night);

    if (setup.weather === 'lluvia') {
      this.initRain();
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.onResize);
      this.resizeObserver.observe(mountEl);
    }

    this.emitHud();
    this.clock.start();
    this.scheduleNextTick();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.onContextLostCb?.();
  };

  private createNameplateSprite(name: string, colorHex: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 256, 64);
      ctx.fillStyle = 'rgba(9, 13, 17, 0.84)';
      ctx.strokeStyle = colorHex || '#f59e0b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(12, 10, 232, 44, 12);
      } else {
        ctx.rect(12, 10, 232, 44);
      }
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#eef2f5';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name.slice(0, 16), 128, 33);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: true,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(3.2, 0.8, 1);
    return sprite;
  }

  private spawnGrid(nightMode: boolean) {
    const playerDef =
      this.setup.carDef ??
      RACING_CARS.find((c) => c.id === this.setup.carId) ??
      RACING_CARS[0];
    const online = this.setup.online;

    const N = this.builtTrack.samples.length;
    const isClosed = this.builtTrack.closed;
    const personalities: AiPersonality[] = ['aggressive', 'clean', 'technical'];

    const candidates = RACING_CARS.filter((c) => c.id !== playerDef.id);
    candidates.sort(
      (a, b) => Math.abs(a.maxKmh - playerDef.maxKmh) - Math.abs(b.maxKmh - playerDef.maxKmh)
    );
    const aiPool = candidates.slice(0, 10);

    type SpawnEntry = {
      id: string;
      name: string;
      isPlayer: boolean;
      isRemoteHuman: boolean;
      remoteId?: string;
      carDef: CarDef;
      color: string;
      slot: number;
    };

    const entries: SpawnEntry[] = [];

    if (online && online.grid.length > 0) {
      const sortedGrid = [...online.grid].sort((a, b) => a.slot - b.slot);
      for (const g of sortedGrid) {
        const isLocal = g.playerId === online.playerId;
        const resolvedDef = isLocal
          ? playerDef
          : RACING_CARS.find((c) => c.id === g.carId) ?? RACING_CARS[0];
        entries.push({
          id: isLocal ? 'player' : `remote_${g.playerId}`,
          name: g.name,
          isPlayer: isLocal,
          isRemoteHuman: !isLocal,
          remoteId: isLocal ? undefined : g.playerId,
          carDef: resolvedDef,
          color: isLocal ? this.setup.carColor : g.color,
          slot: g.slot,
        });
      }
      if (!entries.some((e) => e.isPlayer)) {
        entries.push({
          id: 'player',
          name: online.playerName || 'Tú',
          isPlayer: true,
          isRemoteHuman: false,
          carDef: playerDef,
          color: this.setup.carColor,
          slot: entries.length,
        });
      }
      if (online.fillWithAi && this.setup.mode === 'race') {
        let aiIdx = 0;
        while (entries.length < 6) {
          const slot = entries.length;
          entries.push({
            id: `ai_${slot}`,
            name: AI_NAMES[aiIdx % AI_NAMES.length],
            isPlayer: false,
            isRemoteHuman: false,
            carDef: aiPool[(aiIdx * 2) % aiPool.length],
            color: PAINT_SWATCHES[(slot * 2 + 1) % PAINT_SWATCHES.length].hex,
            slot,
          });
          aiIdx += 1;
        }
      }
    } else {
      const totalCount = this.setup.mode === 'race' ? 6 : 1;
      for (let slot = 0; slot < totalCount; slot++) {
        const isPlayer = slot === totalCount - 1;
        entries.push({
          id: isPlayer ? 'player' : `ai_${slot}`,
          name: isPlayer ? 'Tú' : AI_NAMES[slot % AI_NAMES.length],
          isPlayer,
          isRemoteHuman: false,
          carDef: isPlayer ? playerDef : aiPool[(slot * 2) % aiPool.length],
          color: isPlayer
            ? this.setup.carColor
            : PAINT_SWATCHES[(slot * 2 + 1) % PAINT_SWATCHES.length].hex,
          slot,
        });
      }
    }

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const slot = i;
      const { isPlayer, isRemoteHuman, carDef, color } = entry;

      const row = Math.floor(slot / 2);
      const col = slot % 2 === 0 ? -1 : 1;
      const sampleOffset = (row * 9 + (slot % 2) * 4 + 5) % N;
      const sIdx = isClosed
        ? (N - sampleOffset) % N
        : Math.max(5, 30 - (row * 8 + (slot % 2) * 4));
      const s = this.builtTrack.samples[sIdx];
      const lateral = col * Math.min(3.6, this.builtTrack.roadWidth * 0.22);

      const x = s.pos.x + s.right.x * lateral;
      const z = s.pos.z + s.right.z * lateral;
      const y = s.pos.y;
      const yaw = Math.atan2(s.tangent.z, s.tangent.x);

      const racerTuning = isPlayer ? (this.setup.tuning ?? DEFAULT_CAR_TUNING) : DEFAULT_CAR_TUNING;
      const built = buildCar3D(carDef, color, {
        isPlayer,
        isSoftwareGl: this.isSoftwareGl,
        nightMode,
        helmetColor: isPlayer ? '#f59e0b' : isRemoteHuman ? '#38bdf8' : '#e2e8f0',
        tuning: racerTuning,
      });
      built.group.position.set(x, y, z);
      built.group.rotation.y = -yaw;

      let remoteNameSprite: THREE.Sprite | undefined;
      if (isRemoteHuman) {
        remoteNameSprite = this.createNameplateSprite(entry.name, color);
        remoteNameSprite.position.set(0, carDef.shape === 'truck' ? 3.8 : 2.35, 0);
        built.group.add(remoteNameSprite);
      }

      this.scene.add(built.group);

      const racer: RacerState = {
        id: entry.id,
        name: entry.name,
        isPlayer,
        isRemoteHuman,
        remoteId: entry.remoteId,
        remoteNameSprite,
        carDef,
        tunedStats: computeTunedStats(carDef, racerTuning),
        color,
        built,
        x,
        y,
        z,
        yaw,
        speed: 0,
        steerAngle: 0,
        driftAngle: 0,
        wheelRot: 0,
        suspPitch: 0,
        suspRoll: 0,
        gear: 1,
        rpmNorm: 0.14,
        nitro: 100,
        nitroActive: false,
        boostTimer: 0,
        shiftBoostTimer: 0,
        sampleIdx: sIdx,
        lap: 1,
        checkpointQuarter: isClosed ? 3 : 0,
        totalProgress: isClosed ? 0 - sampleOffset / N : sIdx / N,
        finished: false,
        finishTimeMs: 0,
        lapStartMs: 0,
        bestLapMs: null,
        aiTargetLane: lateral,
        aiSkill: 0.92 + (slot % 4) * 0.028,
        aiLaneTimer: 1 + slot * 0.5,
        aiPersonality: personalities[slot % personalities.length],
        aiNeedPit: false,
        tripMeters: 0,
        // Give AI varied starting fuel so multiple rivals legitimately visit Pits mid-race!
        fuelPct: isPlayer || isRemoteHuman ? 100 : 72 + (slot % 3) * 9,
        tires: [100, 100, 100, 100],
        punctured: [false, false, false, false],
        bodyHealth: 100,
        zoneDamage: { front: 0, rear: 0, left: 0, right: 0 },
        totaled: false,
        damageCooldown: 0,
        aiTotaledTimer: 0,
        inPitZone: false,
        pitProgress: 0,
        pitServicedThisPass: false,
        hazardCooldown: 0,
        lowFuelAlerted: false,
        slipstream: false,
      };

      this.racers.push(racer);
      if (isPlayer) this.playerRacer = racer;
    }
  }

  private spawnTraffic(nightMode: boolean) {
    const N = this.builtTrack.samples.length;
    const isClosed = this.builtTrack.closed;
    const roadHalf = this.builtTrack.roadWidth * 0.5;
    const isTwoWay = this.trackDef.theme !== 'oval';
    const trafficCount = this.isSoftwareGl ? 10 : 16;

    const trafficModels = [
      'sedan_touring',
      'taxi_turbo',
      'suv_titan',
      'pickup_baja',
      'truck_rig',
      'interceptor_p7',
    ]
      .map((id) => RACING_CARS.find((c) => c.id === id))
      .filter((c): c is CarDef => Boolean(c));
    if (trafficModels.length === 0) return;

    const trafficColors = [
      '#cbd5e1',
      '#eab308',
      '#334155',
      '#94a3b8',
      '#0284c7',
      '#b91c1c',
      '#475569',
      '#e2e8f0',
    ];

    for (let i = 0; i < trafficCount; i++) {
      const carDef = trafficModels[i % trafficModels.length];
      const color =
        carDef.shape === 'taxi'
          ? '#eab308'
          : carDef.shape === 'police'
            ? '#1e3a8a'
            : trafficColors[(i * 3) % trafficColors.length];

      const dir: 1 | -1 = isTwoWay && i % 2 === 1 ? -1 : 1;
      // Keep traffic distributed along route, strictly outside start grid & pit bay
      const tStart = isClosed ? 0.1 + (i / trafficCount) * 0.76 : 0.14 + (i / trafficCount) * 0.82;
      const sampleIdx = Math.max(4, Math.min(N - 6, Math.floor(tStart * N)));
      const s = this.builtTrack.samples[sampleIdx];

      const laneSign = isTwoWay ? dir : i % 2 === 0 ? 1 : -1;
      const laneLat = laneSign * Math.max(3.2, roadHalf * 0.48);
      const baseSpeed =
        carDef.shape === 'truck'
          ? 12 + (i % 3) * 1.4
          : carDef.shape === 'police'
            ? 19 + (i % 3) * 1.8
            : 14 + (i % 4) * 1.9;

      const x = s.pos.x + s.right.x * laneLat;
      const z = s.pos.z + s.right.z * laneLat;
      const yaw = Math.atan2(s.tangent.z, s.tangent.x) + (dir === -1 ? Math.PI : 0);

      const built = buildCar3D(carDef, color, {
        isPlayer: false,
        isSoftwareGl: this.isSoftwareGl,
        nightMode,
        helmetColor: '#94a3b8',
      });
      built.group.position.set(x, s.pos.y, z);
      built.group.rotation.y = -yaw;
      built.beamGroup.visible = dir === -1 || nightMode;
      this.scene.add(built.group);

      this.trafficCars.push({
        id: `traffic_${i}`,
        carDef,
        built,
        sampleIdx,
        subT: 0,
        dir,
        laneLat,
        baseSpeed,
        speed: baseSpeed,
        x,
        y: s.pos.y,
        z,
        yaw,
        wheelRot: 0,
        stunTimer: 0,
        pushLat: 0,
        pushYaw: 0,
        color,
      });
    }
  }

  private updateTraffic(dt: number) {
    const N = this.builtTrack.samples.length;
    const isClosed = this.builtTrack.closed;
    const avgSampleDist = Math.max(1, this.builtTrack.totalLength / N);
    const p = this.playerRacer;

    for (const tc of this.trafficCars) {
      if (tc.stunTimer > 0) {
        tc.stunTimer -= dt;
        tc.speed = THREE.MathUtils.damp(tc.speed, tc.baseSpeed * 0.28, 3.5, dt);
        tc.built.brakeMat.emissiveIntensity = 2.2;
      } else {
        tc.speed = THREE.MathUtils.damp(tc.speed, tc.baseSpeed, 3, dt);
        tc.built.brakeMat.emissiveIntensity = 0.35;
      }
      tc.pushLat = THREE.MathUtils.damp(tc.pushLat, 0, 2.4, dt);
      tc.pushYaw = THREE.MathUtils.damp(tc.pushYaw, 0, 3.2, dt);

      const advanceSamples = (tc.speed * dt) / avgSampleDist;
      tc.subT += advanceSamples * tc.dir;
      while (tc.subT >= 1) {
        tc.subT -= 1;
        tc.sampleIdx += 1;
      }
      while (tc.subT < 0) {
        tc.subT += 1;
        tc.sampleIdx -= 1;
      }

      if (isClosed) {
        tc.sampleIdx = (tc.sampleIdx + N) % N;
      } else if (tc.sampleIdx >= N - 2 || tc.sampleIdx <= 1) {
        // Recycle smoothly on opposite end of open street only if away from camera view
        const distPlayer = p ? Math.hypot(tc.x - p.x, tc.z - p.z) : 999;
        if (distPlayer > 75) {
          tc.sampleIdx = tc.dir === 1 ? 4 : N - 5;
          tc.subT = 0;
          tc.pushLat = 0;
          tc.pushYaw = 0;
        } else {
          tc.sampleIdx = Math.max(2, Math.min(N - 3, tc.sampleIdx));
          tc.speed = 0;
        }
      }

      const idxA = tc.sampleIdx;
      const idxB = isClosed ? (idxA + 1) % N : Math.min(N - 1, idxA + 1);
      const sA = this.builtTrack.samples[idxA];
      const sB = this.builtTrack.samples[idxB];
      const frac = Math.max(0, Math.min(1, tc.subT));

      const cx = THREE.MathUtils.lerp(sA.pos.x, sB.pos.x, frac);
      const cy = THREE.MathUtils.lerp(sA.pos.y, sB.pos.y, frac);
      const cz = THREE.MathUtils.lerp(sA.pos.z, sB.pos.z, frac);
      const rx = THREE.MathUtils.lerp(sA.right.x, sB.right.x, frac);
      const rz = THREE.MathUtils.lerp(sA.right.z, sB.right.z, frac);
      const tx = THREE.MathUtils.lerp(sA.tangent.x, sB.tangent.x, frac);
      const tz = THREE.MathUtils.lerp(sA.tangent.z, sB.tangent.z, frac);

      const roadHalf = this.builtTrack.roadWidth * 0.5 - tc.carDef.width * 0.52;
      const lat = THREE.MathUtils.clamp(tc.laneLat + tc.pushLat, -roadHalf, roadHalf);

      tc.x = cx + rx * lat;
      tc.y = cy;
      tc.z = cz + rz * lat;
      tc.yaw = Math.atan2(tz, tx) + (tc.dir === -1 ? Math.PI : 0) + tc.pushYaw;

      tc.wheelRot += (tc.speed / tc.built.wheelRadius) * dt;
    }
  }

  private syncTrafficVisuals() {
    for (const tc of this.trafficCars) {
      tc.built.group.position.set(tc.x, tc.y, tc.z);
      tc.built.group.rotation.y = -tc.yaw;

      for (const w of tc.built.wheels) {
        w.rotation.z = -tc.wheelRot;
      }

      if (tc.built.sirenRedMat && tc.built.sirenBlueMat) {
        const flash = Math.floor(this.elapsed * 8) % 2 === 0;
        tc.built.sirenRedMat.emissiveIntensity = flash ? 2.1 : 0.2;
        tc.built.sirenBlueMat.emissiveIntensity = flash ? 0.2 : 2.1;
      }
    }
  }

  private initRain() {
    const count = 700;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = Math.random() * 35;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.24,
      transparent: true,
      opacity: 0.6,
    });
    this.rainPoints = new THREE.Points(geo, mat);
    this.scene.add(this.rainPoints);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.destroyed) return;
    const code = e.code;
    const wasDown = this.keysDown.has(code);
    this.keysDown.add(code);
    this.audio.unlock();

    if (wasDown) return;

    if (code === 'KeyT') {
      this.toggleTransmission();
    } else if (code === 'KeyC') {
      this.cycleCamera();
    } else if (code === 'KeyE' || code === 'ShiftRight') {
      this.shiftUp();
    } else if (code === 'KeyQ' || code === 'ControlRight') {
      this.shiftDown();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysDown.delete(e.code);
  };

  private onResize = () => {
    if (this.destroyed) return;
    const w = Math.max(300, this.mountEl.clientWidth || window.innerWidth);
    const h = Math.max(200, this.mountEl.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public setTouchInput(partial: Partial<RaceTouchInput>) {
    this.touchInput = { ...this.touchInput, ...partial };
  }

  public setPaused(p: boolean) {
    this.paused = p || this.pitStopOpen;
    if (this.paused) {
      this.audio.stopEngine();
    } else {
      this.clock.getDelta();
    }
  }

  public getPlayerTripKm(): number {
    return this.playerRacer ? this.playerRacer.tripMeters / 1000 : 0;
  }

  public callPitTow() {
    const p = this.playerRacer;
    if (!p || this.phase !== 'racing') return;
    const N = this.builtTrack.samples.length;
    const entryIdx = Math.floor(this.builtTrack.pitZone.centerT * N);
    const s = this.builtTrack.samples[entryIdx];
    const lat = this.builtTrack.roadWidth * 0.5 + 2.6;
    p.x = s.pos.x + s.right.x * lat;
    p.z = s.pos.z + s.right.z * lat;
    p.y = s.pos.y;
    p.yaw = Math.atan2(s.tangent.z, s.tangent.x);
    p.speed = 0;
    p.sampleIdx = entryIdx;
    p.inPitZone = true;
    p.pitServicedThisPass = false;
    p.pitProgress = 0;
    this.raceTimeMs += 4000;
    this.pitStopOpen = true;
    this.paused = true;
    this.audio.stopEngine();
    this.audio.playUi();
    this.showBanner('Grúa llegó a Pits (+4.0s)', 2.0);
    this.emitHud();
  }

  public pitPlayWrenchSound(tighten: boolean) {
    this.audio.playImpactWrench(tighten);
  }

  public pitPlayMountSound(mount: boolean) {
    this.audio.playWheelMount(mount);
  }

  public pitPlayRepairSound() {
    this.audio.playRepairHammer();
  }

  public pitPlayRefuelSound() {
    this.audio.playRefuelTick();
  }

  public pitReplaceTire(wheelIdx: number) {
    const p = this.playerRacer;
    if (!p || wheelIdx < 0 || wheelIdx > 3) return;
    p.tires[wheelIdx] = 100;
    p.punctured[wheelIdx] = false;
    this.emitHud();
  }

  public pitRefuel(targetPct: number) {
    const p = this.playerRacer;
    if (!p) return;
    p.fuelPct = Math.max(0, Math.min(100, targetPct));
    if (p.fuelPct >= 30) p.lowFuelAlerted = false;
    this.emitHud();
  }

  public pitRepairBody() {
    const p = this.playerRacer;
    if (!p) return;
    p.bodyHealth = 100;
    p.totaled = false;
    p.zoneDamage = { front: 0, rear: 0, left: 0, right: 0 };
    repairCarDents(p.built, this.nightMode);
    p.nitro = Math.max(p.nitro, 85);
    this.audio.playRepairHammer();
    this.emitHud();
  }

  public closePitStop(pitDurationMs = 0) {
    const p = this.playerRacer;
    if (!p) return;
    this.pitStopOpen = false;
    this.paused = false;
    p.pitServicedThisPass = true;
    p.inPitZone = false;
    p.speed = p.totaled ? 0 : 12;
    if (pitDurationMs > 0) {
      this.raceTimeMs += Math.min(16000, Math.round(pitDurationMs * 0.45));
    }
    this.clock.getDelta();
    this.audio.playPitComplete();
    this.showBanner('¡SALIENDO DE PITS!', 1.8);
    this.emitHud();
  }

  public getTransmission(): TransmissionMode {
    return this.transMode;
  }

  public setTransmission(mode: TransmissionMode) {
    this.transMode = mode;
    if (mode === 'auto' && this.playerRacer.gear === 0) {
      this.playerRacer.gear = 1;
    }
    this.showBanner(mode === 'manual' ? 'Caja Manual Activada' : 'Caja Automática Activada');
    this.audio.playUi();
    this.emitHud();
  }

  public toggleTransmission(): TransmissionMode {
    const next: TransmissionMode = this.transMode === 'auto' ? 'manual' : 'auto';
    this.setTransmission(next);
    return next;
  }

  public setGear(g: number) {
    const p = this.playerRacer;
    if (this.transMode !== 'manual') {
      this.setTransmission('manual');
    }
    const clamped = Math.max(-1, Math.min(p.carDef.gears, Math.round(g)));
    if (clamped !== p.gear) {
      const up = clamped > p.gear && p.gear >= 1;
      const perfect = up && p.rpmNorm >= 0.72 && p.rpmNorm <= 0.95 && p.speed > 10;
      p.gear = clamped;
      if (perfect) {
        p.shiftBoostTimer = 0.55;
        p.nitro = Math.min(100, p.nitro + 6);
        this.showBanner('¡Cambio Perfecto!');
      }
      this.audio.playShift(perfect);
      this.emitHud();
    }
  }

  public shiftUp() {
    this.setGear(this.playerRacer.gear + 1);
  }

  public shiftDown() {
    this.setGear(this.playerRacer.gear - 1);
  }

  public cycleCamera(): CameraMode {
    const order: CameraMode[] = ['chase', 'wide', 'hood', 'cockpit', 'aerial'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    this.audio.playUi();
    this.emitHud();
    return this.cameraMode;
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
    this.emitHud();
  }

  private showBanner(text: string, duration = 1.6) {
    this.banner = text;
    this.bannerTimer = duration;
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextTick() {
    if (this.destroyed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = () => {
    if (this.destroyed) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (!this.paused) {
      this.elapsed += dt;
      this.updateSimulation(dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  };

  private updateSimulation(dt: number) {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.banner = null;
    }

    this.audio.updateRadio(dt);

    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const step = Math.ceil(this.countdownTimer);
      if (step < this.lastCountdownStep && step >= 1 && step <= 3) {
        this.lastCountdownStep = step;
        this.audio.playCountdown(false);
        this.builtTrack.startLightMats.forEach((m, idx) => {
          const lit = idx < 4 - step + 1;
          m.emissiveIntensity = lit ? 2.4 : 0.1;
          m.color.setHex(lit ? 0xff3b3b : 0x3f1515);
        });
      }
      if (this.countdownTimer <= 0.45) {
        this.phase = 'racing';
        this.audio.playCountdown(true);
        this.showBanner('¡ARRANCA!', 1.2);
        this.builtTrack.startLightMats.forEach((m) => {
          m.emissive.setHex(0x22c55e);
          m.color.setHex(0x22c55e);
          m.emissiveIntensity = 2.6;
        });
      }
    } else if (this.phase === 'racing') {
      this.raceTimeMs += dt * 1000;
    }

    for (let i = 0; i < this.builtTrack.boostPads.length; i++) {
      const mat = this.builtTrack.boostPads[i].mesh.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 1.0 + Math.sin(this.elapsed * 6 + i) * 0.45;
    }

    if (this.hornCooldown > 0) this.hornCooldown -= dt;

    for (const r of this.racers) {
      if (r.hazardCooldown > 0) r.hazardCooldown -= dt;
      if (r.damageCooldown > 0) r.damageCooldown -= dt;
      if (r.isRemoteHuman) {
        this.updateRemoteHuman(r, dt);
      } else if (r.isPlayer && !r.finished) {
        this.updatePlayerPhysics(r, dt);
      } else {
        this.updateAiPhysics(r, dt);
      }
    }

    this.updateTraffic(dt);
    this.resolveCarCollisions();
    this.resolveCarCollisions();

    for (const r of this.racers) {
      if (!r.isRemoteHuman) {
        this.clampRacerInsideWalls(r);
        this.updateRacerProgress(r);
      }
      this.updateRacerVisuals(r, dt);
    }
    this.syncTrafficVisuals();

    this.updateSmoke(dt);
    this.updateRain(dt);
    this.updateCamera(dt);

    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.05;
      this.emitHud();
    }
  }

  private getGearTable(carDef: CarDef) {
    return carDef.gears === 6
      ? { ratios: GEAR_RATIOS_6, torques: GEAR_TORQUE_6 }
      : { ratios: GEAR_RATIOS_5, torques: GEAR_TORQUE_5 };
  }

  private applyStructuralDamage(
    r: RacerState,
    zone: DamageZone,
    rawPoints: number,
    _reason: string
  ) {
    if (this.phase !== 'racing' || rawPoints <= 1.6) return;
    const sh = r.carDef.shape;
    const armorMul =
      sh === 'humvee' || sh === 'truck' || sh === 'pickup'
        ? 0.55
        : sh === 'rally' || sh === 'suv'
          ? 0.72
          : sh === 'formula'
            ? 1.05
            : 0.85;

    // Cap single-impact damage at 15% so cars take multiple hard crashes before totaling
    const dmg = Math.min(15, rawPoints * armorMul);
    r.bodyHealth = Math.max(0, r.bodyHealth - dmg);
    r.zoneDamage[zone] = Math.min(100, r.zoneDamage[zone] + dmg * 1.25);

    applyCarDent(r.built, zone, dmg / 64, r.bodyHealth);

    // No oversized dent text banner — live color-coded car damage diagram in HUD shows all zone dents cleanly!
    if (r.bodyHealth <= 0 && !r.totaled) {
      r.totaled = true;
      r.aiNeedPit = true;
      if (r.isPlayer) {
        this.audio.playPuncture();
        this.showBanner('Auto destruido · Llama Grúa a Pits', 2.4);
      }
    }
  }

  private triggerTirePuncture(r: RacerState, wheelIdx: number, reason: string) {
    if (r.punctured[wheelIdx]) return;
    r.punctured[wheelIdx] = true;
    r.tires[wheelIdx] = 0;
    r.speed *= 0.78;
    if (r.isPlayer) {
      const names = ['Delantera Izq.', 'Delantera Der.', 'Trasera Izq.', 'Trasera Der.'];
      this.audio.playPuncture();
      this.showBanner(`¡LLANTA PONCHADA (${names[wheelIdx]})! ${reason}`, 2.4);
    }
  }

  private updateFuelAndTires(
    r: RacerState,
    dt: number,
    throttle: boolean,
    isDrifting: boolean,
    steerInput: number
  ) {
    if (this.phase !== 'racing' || r.finished) return;

    const absSpeed = Math.abs(r.speed);
    r.tripMeters += absSpeed * dt;

    // Fuel consumption: tuned so intense racing uses ~30-38% per lap, encouraging Pit/Gasolinera visits
    const engineMul = r.carDef.fuelBurnMul ?? 1.0;
    const rateScale = r.isPlayer ? 1.0 : 0.88;
    const baseIdleBurn = 0.08;
    const loadBurn = throttle
      ? 0.48 + r.rpmNorm * 0.78 + (r.nitroActive ? 0.92 : 0)
      : 0.05;
    r.fuelPct = Math.max(0, r.fuelPct - (baseIdleBurn + loadBurn) * engineMul * rateScale * dt);

    if (r.isPlayer) {
      if (r.fuelPct < 20 && !r.lowFuelAlerted) {
        r.lowFuelAlerted = true;
        this.audio.playLowFuelBeep();
        this.showBanner('GASOLINA BAJA · Entra a la Gasolinera / Pits', 2.4);
      } else if (r.fuelPct >= 30) {
        r.lowFuelAlerted = false;
      }
    }

    // Tire wear proportional to lateral Gs, drifting, speed, and rain/dry surface
    if (absSpeed > 6) {
      const baseWear = absSpeed * 0.0042 * (r.isPlayer ? 1.0 : 0.82);
      const driftWear = isDrifting ? 0.62 : 0;
      const steerLoad = Math.abs(steerInput) * (absSpeed / 42) * 0.2;
      const loadLeft = steerInput > 0 ? 1.3 : 0.85;
      const loadRight = steerInput < 0 ? 1.3 : 0.85;

      const wears = [
        (baseWear + steerLoad) * loadLeft + driftWear * 0.35,
        (baseWear + steerLoad) * loadRight + driftWear * 0.35,
        (baseWear + driftWear) * loadLeft,
        (baseWear + driftWear) * loadRight,
      ];

      for (let i = 0; i < 4; i++) {
        if (r.punctured[i]) continue;
        r.tires[i] = Math.max(0, r.tires[i] - wears[i] * dt);
        if (r.tires[i] <= 2 && Math.random() < 0.25 * dt * 10) {
          this.triggerTirePuncture(r, i, 'Desgaste Extremo');
        }
      }
    }
  }

  private handlePitService(r: RacerState, dt: number, lateralDist: number, tNow: number) {
    const pz = this.builtTrack.pitZone;
    const roadHalf = this.builtTrack.roadWidth * 0.5;
    const inBay =
      tNow >= pz.bayStart &&
      tNow <= pz.bayEnd &&
      lateralDist >= roadHalf - 0.6;

    r.inPitZone = inBay;
    if (!inBay) {
      if (tNow < pz.tStart || tNow > pz.tEnd) {
        r.pitServicedThisPass = false;
      }
      r.pitProgress = 0;
      return;
    }

    if (r.pitServicedThisPass) return;

    if (r.isPlayer) {
      // Open the interactive Pit Stop Workshop when player brakes inside Gasolinera / Pits!
      if (Math.abs(r.speed) < 16) {
        r.speed = 0;
        this.pitStopOpen = true;
        this.paused = true;
        this.audio.stopEngine();
        this.emitHud();
      } else if (r.pitProgress === 0) {
        this.showBanner('Frena aquí para entrar al Taller de Pits', 1.2);
      }
      return;
    }

    // AI Pit Service (automated crew — works for all rivals!)
    if (Math.abs(r.speed) < 20) {
      if (r.pitProgress === 0 && !this.banner) {
        this.showBanner(`${r.name} entró a Pits`, 1.3);
      }
      r.pitProgress = Math.min(1, r.pitProgress + dt / 1.9);
      r.fuelPct = Math.min(100, r.fuelPct + 54 * dt);
      r.bodyHealth = Math.min(100, r.bodyHealth + 54 * dt);
      for (let i = 0; i < 4; i++) {
        r.tires[i] = Math.min(100, r.tires[i] + 60 * dt);
      }

      if (r.pitProgress >= 1) {
        r.fuelPct = 100;
        r.tires = [100, 100, 100, 100];
        r.punctured = [false, false, false, false];
        r.bodyHealth = 100;
        r.totaled = false;
        r.zoneDamage = { front: 0, rear: 0, left: 0, right: 0 };
        repairCarDents(r.built, this.nightMode);
        r.nitro = Math.max(r.nitro, 85);
        r.pitServicedThisPass = true;
        r.aiNeedPit = false;
        r.lowFuelAlerted = false;
        r.speed = Math.max(r.speed, 18);
      }
    }
  }

  private updatePlayerPhysics(r: RacerState, dt: number) {
    const gas =
      this.phase !== 'countdown' &&
      (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp') || this.touchInput.gas);
    const brake =
      this.phase !== 'countdown' &&
      (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown') || this.touchInput.brake);
    const driftKey = this.keysDown.has('Space') || this.touchInput.drift;
    const nitroKey =
      this.keysDown.has('ShiftLeft') || this.keysDown.has('KeyN') || this.touchInput.nitro;

    let steerIn = this.touchInput.steer;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) steerIn -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) steerIn += 1;
    steerIn = Math.max(-1, Math.min(1, steerIn));

    if (this.phase === 'countdown') {
      const revGas = this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp') || this.touchInput.gas;
      r.rpmNorm = THREE.MathUtils.damp(r.rpmNorm, revGas ? 0.78 : 0.16, 10, dt);
      this.audio.updateEngine(true, r.rpmNorm, revGas, false, r.carDef.engineTone);
      return;
    }

    const outOfFuel = r.fuelPct <= 0.05;
    const punctureCount = r.punctured.filter(Boolean).length;
    const avgTireHealth = (r.tires[0] + r.tires[1] + r.tires[2] + r.tires[3]) / 400;
    const tireSpeedPenalty = punctureCount >= 2 ? 0.68 : punctureCount === 1 ? 0.82 : 0.9 + avgTireHealth * 0.1;
    const damageSpeedMul = r.totaled ? 0 : r.bodyHealth < 25 ? 0.82 : r.bodyHealth < 55 ? 0.94 : 1.0;
    const fuelLimpCap = outOfFuel ? 14.5 : Infinity; // ~52 km/h limp mode when tank empty

    const vMax = Math.min(
      fuelLimpCap,
      (r.tunedStats.maxKmh / 3.6) *
        (this.setup.weather === 'lluvia' ? 0.93 : 1.0) *
        tireSpeedPenalty *
        damageSpeedMul
    );
    const { ratios, torques } = this.getGearTable(r.carDef);

    // Slipstream check behind rivals
    let slipstream = false;
    for (const other of this.racers) {
      if (other === r) continue;
      const dx = other.x - r.x;
      const dz = other.z - r.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 4.5 && dist < 26) {
        const fwdDot = (dx * Math.cos(r.yaw) + dz * Math.sin(r.yaw)) / dist;
        if (fwdDot > 0.92 && other.speed > 18) {
          slipstream = true;
          break;
        }
      }
    }
    r.slipstream = slipstream;

    if (r.boostTimer > 0) r.boostTimer -= dt;
    if (r.shiftBoostTimer > 0) r.shiftBoostTimer -= dt;

    const wantNitro = nitroKey && !outOfFuel && !r.totaled && r.nitro > 3 && r.gear >= 1 && r.speed > 6;
    if (wantNitro && !r.nitroActive) {
      this.audio.playNitro();
    }
    r.nitroActive = wantNitro;
    if (r.nitroActive) {
      r.nitro = Math.max(0, r.nitro - 25 * dt);
    } else {
      r.nitro = Math.min(100, r.nitro + 3.4 * r.tunedStats.nitroRechargeMul * dt);
    }

    if (this.transMode === 'auto') {
      if (r.speed < 1.2 && brake && !gas) {
        r.gear = -1;
      } else if (gas && r.gear <= 0) {
        r.gear = 1;
      }
      if (r.gear >= 1) {
        const curGearTop = vMax * ratios[r.gear - 1];
        if (r.speed > curGearTop * 0.92 && r.gear < r.carDef.gears) {
          r.gear++;
          this.audio.playShift(false);
        } else if (r.gear > 1) {
          const prevGearTop = vMax * ratios[r.gear - 2];
          if (r.speed < prevGearTop * 0.72) {
            r.gear--;
          }
        }
      }
    }

    const baseAccel =
      (12 + (r.tunedStats.accel / 100) * 19) *
      (outOfFuel ? 0.42 : 1.0) *
      (r.totaled ? 0 : r.bodyHealth < 25 ? 0.78 : 1.0);
    const nitroMul = r.nitroActive ? 1.38 + (r.tunedStats.nitroPower / 100) * 0.18 : 1;
    const padMul = r.boostTimer > 0 ? 1.42 : 1;
    const shiftMul = r.shiftBoostTimer > 0 ? 1.15 * r.tunedStats.shiftBoostMul : 1;
    const slipMul = slipstream ? 1.07 : 1;

    const effectiveMaxSpeed =
      vMax * (r.nitroActive ? 1.14 : 1) * (r.boostTimer > 0 ? 1.18 : 1) * slipMul;

    let accelForce = 0;

    if (r.totaled) {
      accelForce = 0;
      r.rpmNorm = THREE.MathUtils.damp(r.rpmNorm, 0, 8, dt);
      if (brake && r.speed > 0.4) accelForce = -22;
    } else if (r.gear === -1) {
      if (gas || (this.transMode === 'auto' && brake)) {
        const revTop = -18;
        if (r.speed > revTop) accelForce = -18;
      } else if (brake && r.speed < 0) {
        accelForce = 32;
      }
      r.rpmNorm = THREE.MathUtils.clamp(0.16 + (Math.abs(r.speed) / 20) * 0.7, 0.14, 0.92);
    } else if (r.gear === 0) {
      const targetRpm = gas && !outOfFuel ? 0.85 : 0.15;
      r.rpmNorm = THREE.MathUtils.damp(r.rpmNorm, targetRpm, 9, dt);
    } else {
      const gIdx = Math.min(ratios.length - 1, r.gear - 1);
      const gearMax = effectiveMaxSpeed * ratios[gIdx];
      const gearPrev = gIdx > 0 ? effectiveMaxSpeed * ratios[gIdx - 1] * 0.55 : 0;
      const torque = torques[gIdx];

      if (gas) {
        // Sputter surge if empty tank or damaged engine
        const sputter = outOfFuel
          ? Math.sin(this.elapsed * 22) > 0
            ? 0.8
            : 0.15
          : r.bodyHealth < 25
            ? Math.sin(this.elapsed * 18) > -0.35
              ? 1.0
              : 0.4
            : 1.0;
        if (r.speed < gearMax) {
          const bog =
            this.transMode === 'manual' && gIdx >= 2 && r.speed < gearPrev * 0.65 ? 0.62 : 1.0;
          accelForce = baseAccel * torque * nitroMul * padMul * shiftMul * bog * sputter;
        } else {
          r.speed = THREE.MathUtils.damp(r.speed, gearMax, 5, dt);
        }
      }

      if (brake) {
        if (r.speed > 0.5) {
          accelForce = -38 * r.tunedStats.brakeMul * (punctureCount > 0 ? 0.8 : 1);
        } else {
          r.speed = 0;
        }
      }

      const normInGear = Math.max(0, r.speed) / Math.max(8, gearMax);
      const targetRpm = outOfFuel
        ? 0.16 + Math.abs(Math.sin(this.elapsed * 16)) * 0.18
        : THREE.MathUtils.clamp(0.14 + normInGear * 0.84, 0.14, 0.99);
      r.rpmNorm = THREE.MathUtils.damp(r.rpmNorm, targetRpm, 14, dt);
    }

    const drag = (0.0022 * r.speed * Math.abs(r.speed) + (r.totaled ? 1.45 : 0.18) * r.speed) * (gas && !r.totaled ? 0.55 : 1.35);
    r.speed += (accelForce - drag) * dt;
    if ((!gas || r.totaled) && !brake && Math.abs(r.speed) < 0.4) r.speed = 0;

    // Puncture side pull & steering stability degradation
    let puncturePull = 0;
    if (r.punctured[0] || r.punctured[2]) puncturePull -= 0.22;
    if (r.punctured[1] || r.punctured[3]) puncturePull += 0.22;
    const effectiveSteer = THREE.MathUtils.clamp(
      steerIn + puncturePull * THREE.MathUtils.clamp(Math.abs(r.speed) / 25, 0, 1),
      -1.15,
      1.15
    );

    const speedFactor = THREE.MathUtils.clamp(Math.abs(r.speed) / 14, 0, 1);
    const highSpeedStability = 1 - THREE.MathUtils.clamp(Math.abs(r.speed) / 110, 0, 0.42);
    const gripMul = punctureCount > 0 ? 0.72 : 0.88 + avgTireHealth * 0.12;
    const handlingRate = (1.35 + (r.tunedStats.handling / 100) * 1.15) * highSpeedStability * gripMul;
    const dirSign = r.speed >= -0.2 ? 1 : -1;

    const isDrifting = !r.totaled && driftKey && Math.abs(r.speed) > 13 && Math.abs(steerIn) > 0.15;
    const driftBoostTurn = isDrifting ? 1.35 * r.carDef.driftFactor : 1.0;

    r.steerAngle = THREE.MathUtils.damp(r.steerAngle, steerIn * 0.55, 14, dt);
    r.yaw += effectiveSteer * handlingRate * driftBoostTurn * speedFactor * dirSign * dt;

    const targetDrift = isDrifting ? steerIn * 0.36 * r.carDef.driftFactor : steerIn * 0.045 * speedFactor;
    r.driftAngle = THREE.MathUtils.damp(r.driftAngle, targetDrift, isDrifting ? 7 : 10, dt);

    if (isDrifting) {
      r.nitro = Math.min(100, r.nitro + 15 * r.tunedStats.nitroRechargeMul * dt);
      r.speed *= 1 - 0.12 * dt;
    }

    this.audio.updateScreech(isDrifting || (punctureCount > 0 && Math.abs(r.speed) > 16), Math.abs(r.driftAngle) + punctureCount * 0.25, dt);
    this.audio.updateEngine(!r.totaled, r.rpmNorm, gas && !outOfFuel && !r.totaled, r.nitroActive, r.carDef.engineTone);

    const moveYaw = r.yaw - r.driftAngle * 0.55;
    r.x += Math.cos(moveYaw) * r.speed * dt;
    r.z += Math.sin(moveYaw) * r.speed * dt;

    const targetPitch = accelForce > 5 ? -0.032 : brake ? 0.045 : 0;
    const targetRoll = -steerIn * speedFactor * (r.carDef.shape === 'moto' ? 0.38 : 0.075);
    r.suspPitch = THREE.MathUtils.damp(r.suspPitch, targetPitch, 10, dt);
    r.suspRoll = THREE.MathUtils.damp(r.suspRoll, targetRoll, 10, dt);

    r.built.brakeMat.emissiveIntensity = brake ? 2.4 : 0.32;

    this.updateFuelAndTires(r, dt, gas && !r.totaled, isDrifting, steerIn);
    this.constrainToTrack(r, true, dt);

    const s = this.builtTrack.samples[r.sampleIdx];
    const dotForward = Math.cos(r.yaw) * s.tangent.x + Math.sin(r.yaw) * s.tangent.z;
    if (dotForward < -0.35 && r.speed > 5) {
      this.wrongWayTimer += dt;
    } else {
      this.wrongWayTimer = 0;
    }

    if (
      isDrifting ||
      r.nitroActive ||
      r.totaled ||
      r.bodyHealth < 65 ||
      (punctureCount > 0 && Math.abs(r.speed) > 15)
    ) {
      this.smokeSpawnTimer -= dt;
      if (this.smokeSpawnTimer <= 0) {
        this.smokeSpawnTimer = r.totaled ? 0.07 : 0.045;
        if (r.totaled || r.bodyHealth < 65) {
          this.spawnHoodSmoke(r, r.totaled ? 0x111827 : r.bodyHealth < 35 ? 0x374151 : 0x94a3b8);
        }
        if (isDrifting || r.nitroActive || (punctureCount > 0 && Math.abs(r.speed) > 15)) {
          this.spawnTireSmoke(r, r.nitroActive ? 0x38bdf8 : punctureCount > 0 ? 0xf97316 : 0xd1d5db);
        }
      }
    }
  }

  private updateAiPhysics(r: RacerState, dt: number) {
    if (this.phase === 'countdown') return;

    const N = this.builtTrack.samples.length;
    const isClosed = this.builtTrack.closed;
    const tNow = r.sampleIdx / N;
    const roadHalf = this.builtTrack.roadWidth * 0.5;
    const halfSafe = roadHalf * 0.72;

    // AI Pit strategy: all AI rivals use Pits for fuel, tire change, or dent repair!
    if (
      (r.fuelPct < 58 ||
        r.bodyHealth < 74 ||
        r.tires.some((t) => t < 60) ||
        r.punctured.some(Boolean)) &&
      !r.finished
    ) {
      r.aiNeedPit = true;
    }

    if (r.totaled && !r.finished) {
      r.speed = Math.max(0, r.speed - 14 * dt);
      r.x += Math.cos(r.yaw) * r.speed * dt;
      r.z += Math.sin(r.yaw) * r.speed * dt;
      r.aiTotaledTimer += dt;
      if (Math.random() < 0.35) this.spawnHoodSmoke(r, 0x111827);
      if (r.aiTotaledTimer > 4.2) {
        // AI tow to pit bay & repair (works on both sprint mid-route pits and circuit pits)
        const pitIdx = Math.floor(this.builtTrack.pitZone.centerT * N);
        const ps = this.builtTrack.samples[pitIdx];
        const lat = roadHalf + 2.6;
        r.x = ps.pos.x + ps.right.x * lat;
        r.z = ps.pos.z + ps.right.z * lat;
        r.y = ps.pos.y;
        r.yaw = Math.atan2(ps.tangent.z, ps.tangent.x);
        r.sampleIdx = pitIdx;
        r.speed = 8;
        r.aiTotaledTimer = 0;
        r.pitServicedThisPass = false;
      }
      this.constrainToTrack(r, false, dt);
      return;
    }

    const pz = this.builtTrack.pitZone;
    const pitApproachStart = Math.max(0.04, pz.tStart - 0.14);
    const headingToPit =
      r.aiNeedPit && !r.pitServicedThisPass && tNow >= pitApproachStart && tNow <= pz.tEnd;

    // Multi-point curvature lookahead for smooth corner braking (clamped cleanly for open sprints)
    const sampleAt = (offset: number) => {
      const raw = r.sampleIdx + offset;
      const idx = isClosed ? (raw + N) % N : Math.min(N - 1, Math.max(0, raw));
      return this.builtTrack.samples[idx];
    };
    const lookAhead = 14 + Math.floor(Math.max(0, r.speed) * 0.34);
    const nearSample = sampleAt(Math.floor(lookAhead * 0.6));
    const targetSample = sampleAt(lookAhead);
    const farSample = sampleAt(lookAhead + 24);
    const veryFarSample = sampleAt(lookAhead + 42);

    const cornerDotNear = nearSample.tangent.dot(farSample.tangent);
    const cornerDotFar = targetSample.tangent.dot(veryFarSample.tangent);
    const cornerSharpness = Math.min(cornerDotNear, cornerDotFar);

    // Smart Overtaking, Side-by-side Spacing, Traffic Dodging & Hazard Avoidance
    r.aiLaneTimer -= dt;
    if (headingToPit) {
      r.aiTargetLane = roadHalf + 2.55;
    } else if (r.aiLaneTimer <= 0) {
      r.aiLaneTimer = 0.4 + Math.random() * 0.45;
      // Default racing apex bias based on upcoming curve
      const curSample = this.builtTrack.samples[r.sampleIdx];
      const curveCrossY =
        curSample.tangent.x * farSample.tangent.z - curSample.tangent.z * farSample.tangent.x;
      let desiredLane =
        cornerSharpness < 0.94
          ? Math.sign(curveCrossY) * halfSafe * 0.62
          : (r.aiPersonality === 'aggressive' ? 0.22 : 0.08) * halfSafe;

      // Avoid road hazards ahead
      for (const hz of this.builtTrack.hazardZones) {
        let dtHz = hz.t - tNow;
        if (isClosed && dtHz < 0) dtHz += 1;
        if (dtHz > 0 && dtHz < 0.08) {
          if (Math.abs(desiredLane - hz.lateral) < hz.radius + 1.9) {
            desiredLane = hz.lateral > 0 ? -halfSafe * 0.55 : halfSafe * 0.55;
          }
        }
      }

      const fwdX = Math.cos(r.yaw);
      const fwdZ = Math.sin(r.yaw);
      const rightX = -fwdZ;
      const rightZ = fwdX;

      // Check real traffic ahead to swerve/overtake cleanly!
      for (const tc of this.trafficCars) {
        const dx = tc.x - r.x;
        const dz = tc.z - r.z;
        const fwdDist = dx * fwdX + dz * fwdZ;
        const sideDist = dx * rightX + dz * rightZ;
        if (fwdDist > 2 && fwdDist < 34 && Math.abs(sideDist) < 3.5) {
          desiredLane = tc.laneLat > 0 ? -halfSafe * 0.65 : halfSafe * 0.65;
          break;
        }
      }

      // Check racer cars ahead for clean overtaking!
      for (const other of this.racers) {
        if (other === r) continue;
        const dx = other.x - r.x;
        const dz = other.z - r.z;
        const fwdDist = dx * fwdX + dz * fwdZ;
        const sideDist = dx * rightX + dz * rightZ;
        if (fwdDist > 2 && fwdDist < 24 && Math.abs(sideDist) < 3.1) {
          const otherLat =
            (other.x - nearSample.pos.x) * nearSample.right.x +
            (other.z - nearSample.pos.z) * nearSample.right.z;
          desiredLane = otherLat > 0 ? -halfSafe * 0.72 : halfSafe * 0.72;
          break;
        }
        if (Math.abs(fwdDist) <= 4.6 && Math.abs(sideDist) < 3.4) {
          desiredLane =
            sideDist > 0 ? Math.max(-halfSafe, desiredLane - 2.4) : Math.min(halfSafe, desiredLane + 2.4);
        }
      }

      r.aiTargetLane = THREE.MathUtils.clamp(desiredLane, -halfSafe, halfSafe);
    }

    const tx = targetSample.pos.x + targetSample.right.x * r.aiTargetLane;
    const tz = targetSample.pos.z + targetSample.right.z * r.aiTargetLane;
    const desiredYaw = Math.atan2(tz - r.z, tx - r.x);

    let diff = desiredYaw - r.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const steer = THREE.MathUtils.clamp(diff * 2.55, -1, 1);
    r.steerAngle = THREE.MathUtils.damp(r.steerAngle, steer * 0.45, 10, dt);
    r.yaw += steer * 2.65 * dt;

    // Corner speed & slipstream + Nitro logic
    let cornerFactor = THREE.MathUtils.clamp(0.46 + cornerSharpness * 0.54, 0.48, 1.0);
    if (headingToPit && tNow >= pz.tStart) {
      cornerFactor = Math.min(cornerFactor, 0.28);
    }

    let aiSlipstream = false;
    for (const other of this.racers) {
      if (other === r) continue;
      const dx = other.x - r.x;
      const dz = other.z - r.z;
      const d = Math.hypot(dx, dz);
      if (d > 5 && d < 24 && (dx * Math.cos(r.yaw) + dz * Math.sin(r.yaw)) / d > 0.92) {
        aiSlipstream = true;
        break;
      }
    }

    const wantAiNitro =
      !headingToPit &&
      r.fuelPct > 28 &&
      r.nitro > 35 &&
      cornerSharpness > 0.975 &&
      (r.aiPersonality === 'aggressive' || aiSlipstream);
    r.nitroActive = wantAiNitro;
    if (r.nitroActive) r.nitro = Math.max(0, r.nitro - 24 * dt);
    else r.nitro = Math.min(100, r.nitro + 3.2 * dt);

    // Balanced adaptive pace
    let paceAdjust = 1.0;
    if (this.playerRacer && !r.finished) {
      const gap = r.totalProgress - this.playerRacer.totalProgress;
      if (gap > 0.18) paceAdjust = 0.90;
      else if (gap < -0.15) paceAdjust = 1.08;
    }

    const outOfFuel = r.fuelPct <= 0.1;
    const puncCount = r.punctured.filter(Boolean).length;
    const conditionMul = outOfFuel ? 0.35 : puncCount > 0 ? 0.76 : 1.0;

    if (r.boostTimer > 0) r.boostTimer -= dt;
    let targetSpeed =
      (r.carDef.maxKmh / 3.6) *
      r.aiSkill *
      cornerFactor *
      paceAdjust *
      conditionMul *
      (r.boostTimer > 0 ? 1.15 : 1) *
      (r.nitroActive ? 1.12 : 1) *
      (aiSlipstream ? 1.05 : 1);

    if (r.inPitZone && !r.pitServicedThisPass) {
      targetSpeed = 10; // slow down cleanly inside Gasolinera pit bay!
    }

    const braking = r.speed > targetSpeed + 2.5;
    r.built.brakeMat.emissiveIntensity = braking ? 2.2 : 0.32;
    const accelRate = braking ? -26 : 12 + (r.carDef.accel / 100) * 16;
    r.speed = THREE.MathUtils.clamp(r.speed + accelRate * dt, 5, targetSpeed + 2);
    r.rpmNorm = THREE.MathUtils.clamp(0.2 + (r.speed / Math.max(25, r.carDef.maxKmh / 3.6)) * 0.75, 0.15, 0.96);

    r.x += Math.cos(r.yaw) * r.speed * dt;
    r.z += Math.sin(r.yaw) * r.speed * dt;

    r.suspRoll = THREE.MathUtils.damp(
      r.suspRoll,
      -steer * 0.06 * (r.carDef.shape === 'moto' ? 4 : 1),
      8,
      dt
    );

    this.updateFuelAndTires(r, dt, !braking, Math.abs(steer) > 0.75, steer);
    this.constrainToTrack(r, false, dt);
  }

  private clampRacerInsideWalls(r: RacerState) {
    const res = this.builtTrack.closestSample(r.x, r.z, r.sampleIdx);
    r.sampleIdx = res.idx;
    const s = res.sample;
    r.y = s.pos.y;

    const N = this.builtTrack.samples.length;
    const tNow = r.sampleIdx / N;
    const pz = this.builtTrack.pitZone;
    let pitExtra = 0;
    if (tNow >= pz.tStart && tNow <= pz.tEnd) {
      const u = (tNow - pz.tStart) / (pz.tEnd - pz.tStart);
      const factor = u < 0.18 ? u / 0.18 : u > 0.82 ? (1 - u) / 0.18 : 1;
      pitExtra = factor * (pz.extraWidth - 0.6);
    }

    const halfLeft = this.builtTrack.roadWidth * 0.5 - r.carDef.width * 0.42;
    const halfRight = halfLeft + pitExtra;
    if (res.lateralDist < -halfLeft || res.lateralDist > halfRight) {
      const clampedLat = res.lateralDist < -halfLeft ? -halfLeft : halfRight;
      r.x = s.pos.x + s.right.x * clampedLat;
      r.z = s.pos.z + s.right.z * clampedLat;
    }
  }

  private constrainToTrack(r: RacerState, isPlayer: boolean, dt: number) {
    const prevIdx = r.sampleIdx;
    const res = this.builtTrack.closestSample(r.x, r.z, prevIdx);
    r.sampleIdx = res.idx;
    const s = res.sample;
    r.y = s.pos.y;

    const N = this.builtTrack.samples.length;
    const tNow = r.sampleIdx / N;
    const pz = this.builtTrack.pitZone;

    // Expand right boundary cleanly around Gasolinera / Pit Bay
    let pitExtra = 0;
    if (tNow >= pz.tStart && tNow <= pz.tEnd) {
      const u = (tNow - pz.tStart) / (pz.tEnd - pz.tStart);
      const factor = u < 0.18 ? u / 0.18 : u > 0.82 ? (1 - u) / 0.18 : 1;
      pitExtra = factor * (pz.extraWidth - 0.6);
    }

    const halfLeft = this.builtTrack.roadWidth * 0.5 - r.carDef.width * 0.42;
    const halfRight = halfLeft + pitExtra;

    if (res.lateralDist < -halfLeft || res.lateralDist > halfRight) {
      const clampedLat = res.lateralDist < -halfLeft ? -halfLeft : halfRight;
      r.x = s.pos.x + s.right.x * clampedLat;
      r.z = s.pos.z + s.right.z * clampedLat;

      const wallYaw = Math.atan2(s.tangent.z, s.tangent.x);
      let dYaw = wallYaw - r.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      if (Math.abs(dYaw) < Math.PI * 0.65) {
        r.yaw += dYaw * 0.25;
      }

      if (Math.abs(r.speed) > 10 && isPlayer) {
        this.audio.playCrash(Math.min(1, Math.abs(r.speed) / 55));
      }
      // Structural dents & tire wear from hitting guardrails at speed
      if (Math.abs(r.speed) > 19) {
        const hitLeft = res.lateralDist < 0;
        if (r.damageCooldown <= 0) {
          r.damageCooldown = 0.75;
          const steepHit = Math.abs(dYaw) > 0.36;
          const zone: DamageZone =
            steepHit
              ? r.speed >= 0
                ? 'front'
                : 'rear'
              : hitLeft
                ? 'left'
                : 'right';
          const wallDmg = steepHit
            ? (Math.abs(r.speed) - 18) * 0.24
            : (Math.abs(r.speed) - 21) * 0.11;
          this.applyStructuralDamage(r, zone, wallDmg, 'Muro');

          if (Math.abs(r.speed) > 26) {
            const idxA = hitLeft ? 0 : 1;
            const idxB = hitLeft ? 2 : 3;
            r.tires[idxA] = Math.max(0, r.tires[idxA] - 2.2);
            r.tires[idxB] = Math.max(0, r.tires[idxB] - 1.2);
            if (Math.abs(r.speed) > 58 && r.tires[idxA] < 24 && Math.random() < 0.14) {
              this.triggerTirePuncture(r, idxA, 'Golpe en Muro');
            }
          }
        }
      }
      r.speed *= 0.95;
    }

    // Check Boost Pads
    for (const pad of this.builtTrack.boostPads) {
      let dtPad = Math.abs(tNow - pad.t);
      if (dtPad > 0.5) dtPad = 1 - dtPad;
      if (dtPad < 0.012 && Math.abs(res.lateralDist) < 3.8) {
        if (r.boostTimer <= 0.2) {
          r.boostTimer = 1.35;
          r.nitro = Math.min(100, r.nitro + 12);
          if (isPlayer) {
            this.audio.playBoostPad();
            this.showBanner('¡TURBO EN PISTA!', 1.0);
          }
        }
      }
    }

    // Check Road Hazard Patches (potholes / debris that wear & occasionally puncture worn tires)
    if (this.phase === 'racing' && r.hazardCooldown <= 0 && Math.abs(r.speed) > 14) {
      for (const hz of this.builtTrack.hazardZones) {
        const dx = r.x - hz.pos.x;
        const dz = r.z - hz.pos.z;
        if (dx * dx + dz * dz < (hz.radius + 0.4) * (hz.radius + 0.4)) {
          r.hazardCooldown = 1.8;
          const wheelIdx = hz.lateral < 0 ? (Math.random() < 0.65 ? 0 : 2) : (Math.random() < 0.65 ? 1 : 3);
          r.tires[wheelIdx] = Math.max(0, r.tires[wheelIdx] - 12);
          r.speed *= 0.94;
          this.applyStructuralDamage(r, 'front', 2.2, 'Bache');
          if (isPlayer) {
            this.audio.playCrash(0.45);
          }
          if (r.tires[wheelIdx] < 22 || (Math.abs(r.speed) > 58 && Math.random() < 0.22)) {
            this.triggerTirePuncture(r, wheelIdx, 'Bache en Pista');
          } else if (isPlayer) {
            this.showBanner('¡Cuidado! Bache golpeó la suspensión', 1.2);
          }
          break;
        }
      }
    }

    // Keep vehicles inside open-street end barriers
    if (!this.builtTrack.closed) {
      if ((r.sampleIdx <= 1 && r.speed < 0) || (r.sampleIdx >= N - 2 && r.speed > 0)) {
        r.speed = 0;
        r.x = s.pos.x + s.right.x * THREE.MathUtils.clamp(res.lateralDist, -halfLeft, halfRight);
        r.z = s.pos.z + s.right.z * THREE.MathUtils.clamp(res.lateralDist, -halfLeft, halfRight);
      }
    }

    // Check Gasolinera / Pit Service Bay
    this.handlePitService(r, dt, res.lateralDist, tNow);
  }

  private resolveCarZoneFromNormal(r: RacerState, nx: number, nz: number): DamageZone {
    const fx = Math.cos(r.yaw);
    const fz = Math.sin(r.yaw);
    const rx = -fz;
    const rz = fx;
    const fwdDot = nx * fx + nz * fz;
    const rightDot = nx * rx + nz * rz;
    if (Math.abs(fwdDot) >= Math.abs(rightDot)) {
      return fwdDot >= 0 ? 'front' : 'rear';
    }
    return rightDot >= 0 ? 'right' : 'left';
  }

  private testOBBOverlap(
    ax: number,
    az: number,
    aYaw: number,
    aLen: number,
    aWid: number,
    bx: number,
    bz: number,
    bYaw: number,
    bLen: number,
    bWid: number
  ): { nx: number; nz: number; overlap: number } | null {
    const dx = bx - ax;
    const dz = bz - az;
    const maxR = (aLen + bLen) * 0.55;
    if (dx * dx + dz * dz > maxR * maxR) return null;

    const afx = Math.cos(aYaw);
    const afz = Math.sin(aYaw);
    const arx = -afz;
    const arz = afx;

    const bfx = Math.cos(bYaw);
    const bfz = Math.sin(bYaw);
    const brx = -bfz;
    const brz = bfx;

    const ahl = aLen * 0.49;
    const ahw = aWid * 0.48;
    const bhl = bLen * 0.49;
    const bhw = bWid * 0.48;

    const axes: Array<[number, number]> = [
      [afx, afz],
      [arx, arz],
      [bfx, bfz],
      [brx, brz],
    ];

    let minOverlap = Infinity;
    let bestNx = 1;
    let bestNz = 0;

    for (const [ux, uz] of axes) {
      const projD = Math.abs(dx * ux + dz * uz);
      const rA = ahl * Math.abs(afx * ux + afz * uz) + ahw * Math.abs(arx * ux + arz * uz);
      const rB = bhl * Math.abs(bfx * ux + bfz * uz) + bhw * Math.abs(brx * ux + brz * uz);
      const overlap = rA + rB - projD;
      if (overlap <= 0) return null;
      if (overlap < minOverlap) {
        minOverlap = overlap;
        const sign = dx * ux + dz * uz >= 0 ? 1 : -1;
        bestNx = ux * sign;
        bestNz = uz * sign;
      }
    }

    return { nx: bestNx, nz: bestNz, overlap: minOverlap };
  }

  private resolveCarCollisions() {
    // 1. Racer vs Racer 2D OBB SAT collisions with real momentum impulse & yaw deflection
    for (let i = 0; i < this.racers.length; i++) {
      const a = this.racers[i];
      for (let j = i + 1; j < this.racers.length; j++) {
        const b = this.racers[j];
        // Allow multiple cars to service cleanly inside the Pit bay without slamming
        if (a.inPitZone && b.inPitZone) continue;

        const hit = this.testOBBOverlap(
          a.x,
          a.z,
          a.yaw,
          a.carDef.length,
          a.carDef.width,
          b.x,
          b.z,
          b.yaw,
          b.carDef.length,
          b.carDef.width
        );
        if (!hit) continue;

        const { nx, nz, overlap } = hit;
        const totalM = a.carDef.mass + b.carDef.mass;
        const sep = overlap + 0.025;
        const aRemote = Boolean(a.isRemoteHuman);
        const bRemote = Boolean(b.isRemoteHuman);
        const sepScaleA = aRemote ? 0 : bRemote ? 1 : b.carDef.mass / totalM;
        const sepScaleB = bRemote ? 0 : aRemote ? 1 : a.carDef.mass / totalM;
        a.x -= nx * sep * sepScaleA;
        a.z -= nz * sep * sepScaleA;
        b.x += nx * sep * sepScaleB;
        b.z += nz * sep * sepScaleB;

        const afx = Math.cos(a.yaw);
        const afz = Math.sin(a.yaw);
        const bfx = Math.cos(b.yaw);
        const bfz = Math.sin(b.yaw);

        const vax = afx * a.speed;
        const vaz = afz * a.speed;
        const vbx = bfx * b.speed;
        const vbz = bfz * b.speed;

        const relVn = (vax - vbx) * nx + (vaz - vbz) * nz;
        if (relVn > 0) {
          const restitution = 0.36;
          const jImp = ((1 + restitution) * relVn) / (1 / a.carDef.mass + 1 / b.carDef.mass);
          const dvax = -(jImp / a.carDef.mass) * nx;
          const dvaz = -(jImp / a.carDef.mass) * nz;
          const dvbx = (jImp / b.carDef.mass) * nx;
          const dvbz = (jImp / b.carDef.mass) * nz;

          if (!aRemote) {
            a.speed = (vax + dvax) * afx + (vaz + dvaz) * afz;
          }
          if (!bRemote) {
            b.speed = (vbx + dvbx) * bfx + (vbz + dvbz) * bfz;
          }

          // Realistic yaw nudge on side-swipes & corner PIT tags
          const sideA = dvax * -afz + dvaz * afx;
          const sideB = dvbx * -bfz + dvbz * bfx;
          if (!aRemote) {
            a.yaw += THREE.MathUtils.clamp(sideA * 0.0045, -0.14, 0.14);
          }
          if (!bRemote) {
            b.yaw += THREE.MathUtils.clamp(sideB * 0.0045, -0.14, 0.14);
          }
        }

        const relSpeed = Math.abs(relVn) + Math.abs(a.speed - b.speed) * 0.25;
        if (relSpeed > 9) {
          const impactPts = (relSpeed - 8) * 0.22;
          if (a.damageCooldown <= 0) {
            a.damageCooldown = 0.7;
            const zA = this.resolveCarZoneFromNormal(a, nx, nz);
            this.applyStructuralDamage(a, zA, impactPts, 'Choque');
          }
          if (b.damageCooldown <= 0) {
            b.damageCooldown = 0.7;
            const zB = this.resolveCarZoneFromNormal(b, -nx, -nz);
            this.applyStructuralDamage(b, zB, impactPts, 'Choque');
          }
        }

        if ((a.isPlayer || b.isPlayer) && relSpeed > 2.5) {
          this.audio.playCrash(Math.min(1, 0.25 + relSpeed / 42));
        }
      }
    }

    // 2. Racer vs Real Ambient Traffic 2D OBB SAT collisions with physical knockback
    for (const r of this.racers) {
      if (r.inPitZone) continue;
      for (const tc of this.trafficCars) {
        const hit = this.testOBBOverlap(
          r.x,
          r.z,
          r.yaw,
          r.carDef.length,
          r.carDef.width,
          tc.x,
          tc.z,
          tc.yaw,
          tc.carDef.length,
          tc.carDef.width
        );
        if (!hit) continue;

        const { nx, nz, overlap } = hit;
        const totalM = r.carDef.mass + tc.carDef.mass;
        const sep = overlap + 0.03;
        r.x -= nx * sep * (tc.carDef.mass / totalM);
        r.z -= nz * sep * (tc.carDef.mass / totalM);
        tc.x += nx * sep * (r.carDef.mass / totalM);
        tc.z += nz * sep * (r.carDef.mass / totalM);

        // Record lateral shove on traffic car so it visibly deflects on the road
        const tcRightX = -Math.sin(tc.yaw);
        const tcRightZ = Math.cos(tc.yaw);
        const latSign = (nx * tcRightX + nz * tcRightZ) * tc.dir;
        tc.pushLat = THREE.MathUtils.clamp(tc.pushLat + latSign * sep * 1.4, -3.2, 3.2);

        const rfx = Math.cos(r.yaw);
        const rfz = Math.sin(r.yaw);
        const tfx = Math.cos(tc.yaw);
        const tfz = Math.sin(tc.yaw);
        const vrx = rfx * r.speed;
        const vrz = rfz * r.speed;
        const vtx = tfx * tc.speed;
        const vtz = tfz * tc.speed;

        const relVn = (vrx - vtx) * nx + (vrz - vtz) * nz;
        if (relVn > 0) {
          const restitution = 0.34;
          const jImp = ((1 + restitution) * relVn) / (1 / r.carDef.mass + 1 / tc.carDef.mass);
          const dvrx = -(jImp / r.carDef.mass) * nx;
          const dvrz = -(jImp / r.carDef.mass) * nz;
          const dvtx = (jImp / tc.carDef.mass) * nx;
          const dvtz = (jImp / tc.carDef.mass) * nz;

          r.speed = (vrx + dvrx) * rfx + (vrz + dvrz) * rfz;
          tc.speed = Math.max(-12, (vtx + dvtx) * tfx + (vtz + dvtz) * tfz);

          const sideR = dvrx * -rfz + dvrz * rfx;
          const sideT = dvtx * -tfz + dvtz * tfx;
          r.yaw += THREE.MathUtils.clamp(sideR * 0.004, -0.14, 0.14);
          tc.pushYaw = THREE.MathUtils.clamp(tc.pushYaw + sideT * 0.012, -0.35, 0.35);
        }

        const relSpeed = Math.abs(relVn) + Math.abs(r.speed) * 0.18;
        if (relSpeed > 10 && r.damageCooldown <= 0) {
          r.damageCooldown = 0.8;
          const zone = this.resolveCarZoneFromNormal(r, nx, nz);
          this.applyStructuralDamage(r, zone, (relSpeed - 8) * 0.2, 'Tráfico');
        }

        tc.stunTimer = 1.8;
        if (r.isPlayer && relSpeed > 2.5) {
          this.audio.playCrash(Math.min(1, 0.3 + relSpeed / 38));
          if (this.hornCooldown <= 0) {
            this.hornCooldown = 0.9;
            this.audio.playHorn();
          }
        }
      }
    }
  }

  private updateRacerProgress(r: RacerState) {
    if (r.finished) return;
    const N = this.builtTrack.samples.length;
    const t = r.sampleIdx / N;

    if (!this.builtTrack.closed) {
      // Point-to-Point Urban Street Sprint (A -> B)
      r.totalProgress = t;
      if (t >= 0.978 && this.raceTimeMs > 4000) {
        r.finished = true;
        r.finishTimeMs = this.raceTimeMs;
        r.bestLapMs = this.raceTimeMs;
        r.totalProgress = 1.5 + Math.max(0, 1 - this.raceTimeMs / 1e7);
        if (r.isPlayer) {
          this.finishPlayerRace();
        }
      }
      return;
    }

    const sector = Math.min(3, Math.floor(t * 4));
    if (sector === 0 && r.checkpointQuarter === 3) {
      if (this.raceTimeMs > 5000) {
        const lapDur = this.raceTimeMs - r.lapStartMs;
        r.lapStartMs = this.raceTimeMs;
        if (r.bestLapMs === null || lapDur < r.bestLapMs) {
          r.bestLapMs = lapDur;
          if (r.isPlayer && r.lap > 1) {
            this.showBanner('¡Vuelta Más Rápida!', 1.8);
          }
        }

        if (r.lap >= this.trackDef.laps) {
          r.finished = true;
          r.finishTimeMs = this.raceTimeMs;
          r.totalProgress = this.trackDef.laps + 1;
          if (r.isPlayer) {
            this.finishPlayerRace();
          }
          return;
        } else {
          r.lap++;
          if (r.isPlayer) {
            const isFinal = r.lap === this.trackDef.laps;
            this.audio.playLap(isFinal);
            this.showBanner(isFinal ? '¡ÚLTIMA VUELTA!' : `Vuelta ${r.lap} / ${this.trackDef.laps}`, 1.7);
          }
        }
      }
      r.checkpointQuarter = 0;
    } else if (sector === r.checkpointQuarter + 1) {
      r.checkpointQuarter = sector;
    }

    r.totalProgress = (r.lap - 1) + t;
  }

  private updateRemoteHuman(r: RacerState, dt: number) {
    const t = r.remoteTarget;
    if (!t) return;

    const ageSec = Math.min(0.22, Math.max(0, (performance.now() - t.receivedAt) / 1000));
    const predX = t.x + Math.cos(t.yaw) * t.speed * ageSec * 0.72;
    const predZ = t.z + Math.sin(t.yaw) * t.speed * ageSec * 0.72;

    const dist = Math.hypot(predX - r.x, predZ - r.z);
    if (dist > 40) {
      // Snap on very large correction/respawn
      r.x = t.x;
      r.y = t.y;
      r.z = t.z;
      r.yaw = t.yaw;
    } else {
      const k = 1 - Math.exp(-12 * dt);
      r.x = THREE.MathUtils.lerp(r.x, predX, k);
      r.y = THREE.MathUtils.lerp(r.y, t.y, k);
      r.z = THREE.MathUtils.lerp(r.z, predZ, k);

      let dyaw = t.yaw - r.yaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      r.yaw += dyaw * k;
    }

    r.speed = THREE.MathUtils.lerp(r.speed, t.speed, Math.min(1, dt * 10));
    r.steerAngle = THREE.MathUtils.lerp(r.steerAngle, t.steerAngle, Math.min(1, dt * 12));
    r.driftAngle = THREE.MathUtils.lerp(r.driftAngle, t.driftAngle, Math.min(1, dt * 10));
    r.gear = t.gear;
    r.nitroActive = t.nitroActive;
    r.lap = t.lap;
    r.sampleIdx = t.sampleIdx;
    if (!r.finished) {
      r.totalProgress = t.totalProgress;
    }
    r.punctured = [...t.punctured] as [boolean, boolean, boolean, boolean];
    r.bodyHealth = t.bodyHealth;
    r.built.beamGroup.visible = t.lightsOn;
  }

  public getLocalTelemetry(): LocalTelemetryPayload {
    const p = this.playerRacer;
    return {
      x: Number(p.x.toFixed(2)),
      y: Number(p.y.toFixed(2)),
      z: Number(p.z.toFixed(2)),
      yaw: Number(p.yaw.toFixed(4)),
      speed: Number(p.speed.toFixed(2)),
      steerAngle: Number(p.steerAngle.toFixed(3)),
      driftAngle: Number(p.driftAngle.toFixed(3)),
      gear: p.gear,
      nitroActive: p.nitroActive || p.boostTimer > 0,
      lap: p.lap,
      sampleIdx: p.sampleIdx,
      totalProgress: Number(p.totalProgress.toFixed(4)),
      punctured: [...p.punctured] as [boolean, boolean, boolean, boolean],
      bodyHealth: Math.round(p.bodyHealth),
      lightsOn: p.built.beamGroup.visible,
      sirenOn: Boolean(p.built.sirenRedMat),
    };
  }

  public applyRemoteState(t: RemotePlayerTelemetry): void {
    const r = this.racers.find((x) => x.remoteId === t.playerId);
    if (!r) return;
    r.remoteTarget = { ...t, receivedAt: performance.now() };
  }

  public markRemoteFinished(
    playerId: string,
    finishTimeMs: number,
    bestLapMs: number | null
  ): void {
    const r = this.racers.find((x) => x.remoteId === playerId);
    if (!r) return;
    r.finished = true;
    r.finishTimeMs = finishTimeMs;
    if (bestLapMs !== null) r.bestLapMs = bestLapMs;
    r.totalProgress = this.builtTrack.closed
      ? this.trackDef.laps + 1
      : 1.5 + Math.max(0, 1 - finishTimeMs / 1e7);
    this.emitHud();
  }

  public removeRemotePlayer(playerId: string): void {
    const idx = this.racers.findIndex((x) => x.remoteId === playerId);
    if (idx < 0) return;
    const [removed] = this.racers.splice(idx, 1);
    this.scene.remove(removed.built.group);
    if (removed.remoteNameSprite) {
      const mat = removed.remoteNameSprite.material as THREE.SpriteMaterial;
      mat.map?.dispose();
      mat.dispose();
    }
    this.emitHud();
  }

  private finishPlayerRace() {
    this.phase = 'finished';
    const sorted = this.getSortedStandings();
    const pos = sorted.findIndex((s) => s.isPlayer) + 1;
    this.audio.playFinish(pos <= 3);
    this.showBanner(pos === 1 ? '¡1° LUGAR! ¡CAMPEÓN!' : `Meta · ${pos}° Lugar`, 4.0);
    this.onLocalFinishCb?.(Math.round(this.raceTimeMs), this.playerRacer.bestLapMs ? Math.round(this.playerRacer.bestLapMs) : null);
    this.emitHud();
  }

  private updateRacerVisuals(r: RacerState, dt: number) {
    const built = r.built;
    built.group.position.set(r.x, r.y, r.z);
    built.group.rotation.y = -(r.yaw - r.driftAngle * 0.45);

    const anyPunc = r.punctured.some(Boolean);
    const puncHop = anyPunc && Math.abs(r.speed) > 8 ? Math.sin(this.elapsed * 36) * 0.028 : 0;
    built.bodyTiltGroup.rotation.z = r.suspPitch + puncHop;
    built.bodyTiltGroup.rotation.x = r.suspRoll + (r.punctured[0] || r.punctured[2] ? -0.045 : r.punctured[1] || r.punctured[3] ? 0.045 : 0);

    r.wheelRot += (r.speed / built.wheelRadius) * dt;
    for (let wi = 0; wi < built.wheels.length; wi++) {
      const w = built.wheels[wi];
      w.rotation.z = -r.wheelRot;
      const isFlat = r.punctured[wi] ?? false;
      w.scale.set(isFlat ? 0.84 : 1, isFlat ? 0.84 : 1, 1);
    }
    for (const fw of built.frontWheels) {
      fw.rotation.y = -r.steerAngle;
    }
    if (built.steeringWheel) {
      built.steeringWheel.rotation.x = r.steerAngle * 2.1;
    }

    const showFlames = r.nitroActive || r.boostTimer > 0 || r.shiftBoostTimer > 0;
    for (const f of built.nitroFlames) {
      f.visible = showFlames;
      if (showFlames) {
        f.scale.set(0.85 + Math.random() * 0.45, 0.9 + Math.random() * 0.25, 0.9 + Math.random() * 0.25);
      }
    }

    if (built.sirenRedMat && built.sirenBlueMat) {
      const flash = Math.floor(this.elapsed * 9) % 2 === 0;
      built.sirenRedMat.emissiveIntensity = flash ? 2.4 : 0.2;
      built.sirenBlueMat.emissiveIntensity = flash ? 0.2 : 2.4;
    }

    // Live 3D dashboard with odometer, fuel & 4 tires when in cockpit camera!
    if (r.isPlayer && this.cameraMode === 'cockpit') {
      const tripKm = r.tripMeters / 1000;
      updateCarLiveDashboard(
        built,
        Math.abs(r.speed) * 3.6,
        r.rpmNorm,
        this.formatGearLabel(r.gear),
        r.nitro,
        {
          odometerKm: this.setup.initialOdometerKm + tripKm,
          tripKm,
          fuelPct: r.fuelPct,
          bodyHealthPct: r.bodyHealth,
          tires: r.tires,
          punctured: r.punctured,
          inPitZone: r.inPitZone,
        }
      );
    }
  }

  private spawnHoodSmoke(r: RacerState, colorHex: number) {
    if (this.smokePool.length > 52) return;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 6, 6),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.56 })
    );
    const hoodX = r.x + Math.cos(r.yaw) * (r.carDef.length * 0.34);
    const hoodZ = r.z + Math.sin(r.yaw) * (r.carDef.length * 0.34);
    mesh.position.set(hoodX + (Math.random() - 0.5) * 0.5, r.y + 0.95, hoodZ + (Math.random() - 0.5) * 0.5);
    this.scene.add(mesh);
    this.smokePool.push({
      mesh,
      vx: (Math.random() - 0.5) * 0.9,
      vy: 1.6 + Math.random() * 1.3,
      vz: (Math.random() - 0.5) * 0.9,
      life: 0.6,
      maxLife: 0.6,
    });
  }

  private spawnTireSmoke(r: RacerState, colorHex: number) {
    if (this.smokePool.length > 52) return;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 6, 6),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.48 })
    );
    const backX = r.x - Math.cos(r.yaw) * (r.carDef.length * 0.42);
    const backZ = r.z - Math.sin(r.yaw) * (r.carDef.length * 0.42);
    mesh.position.set(backX + (Math.random() - 0.5) * 0.9, r.y + 0.25, backZ + (Math.random() - 0.5) * 0.9);
    this.scene.add(mesh);
    this.smokePool.push({
      mesh,
      vx: (Math.random() - 0.5) * 1.4,
      vy: 1.2 + Math.random() * 1.1,
      vz: (Math.random() - 0.5) * 1.4,
      life: 0.45,
      maxLife: 0.45,
    });
  }

  private updateSmoke(dt: number) {
    for (let i = this.smokePool.length - 1; i >= 0; i--) {
      const p = this.smokePool[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.smokePool.splice(i, 1);
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const t = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(1 + t * 2.1);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.48 * (1 - t);
    }
  }

  private updateRain(dt: number) {
    if (!this.rainPoints) return;
    const p = this.playerRacer;
    this.rainPoints.position.set(p.x, p.y, p.z);
    const posAttr = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 1] -= 34 * dt;
      if (arr[i + 1] < 0) arr[i + 1] = 35;
    }
    posAttr.needsUpdate = true;
  }

  private updateCamera(dt: number) {
    const p = this.playerRacer;
    const fx = Math.cos(p.yaw);
    const fz = Math.sin(p.yaw);

    p.built.driverGroup.visible = this.cameraMode !== 'cockpit';

    this.sunLight.target.position.set(p.x, p.y, p.z);
    this.sunLight.target.updateMatrixWorld();

    if (this.cameraMode === 'cockpit') {
      p.built.group.updateMatrixWorld(true);
      _camTarget.copy(p.built.cockpitEyeLocal).applyMatrix4(p.built.group.matrixWorld);
      _camLook.set(p.x + fx * 28, p.y + 1.05, p.z + fz * 28);
      this.camera.position.copy(_camTarget);
      this.camera.lookAt(_camLook);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 72 + (p.nitroActive ? 8 : 0), 8, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    if (this.cameraMode === 'hood') {
      p.built.group.updateMatrixWorld(true);
      _camTarget.copy(p.built.hoodEyeLocal).applyMatrix4(p.built.group.matrixWorld);
      _camLook.set(p.x + fx * 30, p.y + 1.0, p.z + fz * 30);
      this.camera.position.copy(_camTarget);
      this.camera.lookAt(_camLook);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 70 + (p.nitroActive ? 9 : 0), 8, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    let dist = 8.4;
    let height = 3.2;
    let lookAhead = 10;
    let targetFov = 62 + THREE.MathUtils.clamp(Math.abs(p.speed) / 80, 0, 1) * 14 + (p.nitroActive ? 7 : 0);

    if (this.cameraMode === 'wide') {
      dist = 12.2;
      height = 4.6;
      lookAhead = 14;
    } else if (this.cameraMode === 'aerial') {
      dist = 18.5;
      height = 17.5;
      lookAhead = 12;
      targetFov = 58;
    }

    _camTarget.set(p.x - fx * dist, p.y + height, p.z - fz * dist);
    _camLook.set(p.x + fx * lookAhead, p.y + 1.2, p.z + fz * lookAhead);

    if (!this.camInitialized) {
      this.camPos.copy(_camTarget);
      this.camLook.copy(_camLook);
      this.camInitialized = true;
    } else {
      const k = this.cameraMode === 'aerial' ? 6 : 11;
      this.camPos.x = THREE.MathUtils.damp(this.camPos.x, _camTarget.x, k, dt);
      this.camPos.y = THREE.MathUtils.damp(this.camPos.y, _camTarget.y, k, dt);
      this.camPos.z = THREE.MathUtils.damp(this.camPos.z, _camTarget.z, k, dt);
      this.camLook.x = THREE.MathUtils.damp(this.camLook.x, _camLook.x, 14, dt);
      this.camLook.y = THREE.MathUtils.damp(this.camLook.y, _camLook.y, 14, dt);
      this.camLook.z = THREE.MathUtils.damp(this.camLook.z, _camLook.z, 14, dt);
    }

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();
  }

  private formatGearLabel(gear: number): string {
    if (gear === -1) return 'R';
    if (gear === 0) return 'N';
    return String(gear);
  }

  private getSortedStandings(): RacerHudEntry[] {
    const N = this.builtTrack.samples.length;
    const list = [...this.racers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTimeMs - b.finishTimeMs;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });

    return list.map((r, i) => ({
      id: r.id,
      name: r.name,
      isPlayer: r.isPlayer,
      isRemote: Boolean(r.isRemoteHuman),
      color: r.color,
      position: i + 1,
      lap: r.lap,
      progress: r.sampleIdx / N,
      finished: r.finished,
      finishTimeMs: r.finishTimeMs,
      carName: r.carDef.name,
    }));
  }

  private emitHud() {
    const p = this.playerRacer;
    const standings = this.getSortedStandings();
    const myEntry = standings.find((s) => s.isPlayer);
    const position = myEntry ? myEntry.position : 1;
    const tripKm = p.tripMeters / 1000;
    const outOfFuel = p.fuelPct <= 0.05;
    const anyPunc = p.punctured.some(Boolean);

    const countdownText =
      this.countdownTimer > 2.6
        ? '3'
        : this.countdownTimer > 1.6
          ? '2'
          : this.countdownTimer > 0.6
            ? '1'
            : '¡YA!';

    this.onHud({
      phase: this.phase,
      countdownText,
      position,
      totalRacers: this.racers.length,
      lap: p.lap,
      totalLaps: this.trackDef.laps,
      trackClosed: this.builtTrack.closed,
      trafficCount: this.trafficCars.length,
      raceTimeMs: this.raceTimeMs,
      currentLapMs: Math.max(0, this.raceTimeMs - p.lapStartMs),
      bestLapMs: p.bestLapMs,
      speedKmh: Math.round(Math.abs(p.speed) * 3.6),
      rpm: Math.round(1000 + p.rpmNorm * 7400),
      rpmNorm: p.rpmNorm,
      gear: this.formatGearLabel(p.gear),
      trans: this.transMode,
      nitro: Math.round(p.nitro),
      nitroActive: p.nitroActive || p.boostTimer > 0,
      drifting: Math.abs(p.driftAngle) > 0.16 && Math.abs(p.speed) > 13,
      slipstream: p.slipstream,
      wrongWay: this.wrongWayTimer > 0.9,
      cameraMode: this.cameraMode,
      banner: this.banner,
      standings,
      minimapPoints: this.racers.map((r) => ({
        x: r.x,
        z: r.z,
        isPlayer: r.isPlayer,
        color: r.color,
      })),
      trackOutline: this.builtTrack.outline2D,
      pitLocation: { x: this.builtTrack.pitZone.pos.x, z: this.builtTrack.pitZone.pos.z },
      lightsOn: p.built.beamGroup.visible,
      sirenOn: Boolean(p.built.sirenRedMat),
      odometerKm: this.setup.initialOdometerKm + tripKm,
      tripKm,
      fuelPct: Math.round(p.fuelPct),
      fuelLiters: Number(((p.fuelPct / 100) * TANK_LITERS).toFixed(1)),
      tires: [
        Math.round(p.tires[0]),
        Math.round(p.tires[1]),
        Math.round(p.tires[2]),
        Math.round(p.tires[3]),
      ],
      puncturedTires: [...p.punctured] as [boolean, boolean, boolean, boolean],
      bodyHealth: Math.round(p.bodyHealth),
      zoneDamage: {
        front: Math.round(p.zoneDamage.front),
        rear: Math.round(p.zoneDamage.rear),
        left: Math.round(p.zoneDamage.left),
        right: Math.round(p.zoneDamage.right),
      },
      totaled: p.totaled,
      inPitZone: p.inPitZone,
      pitProgress: p.pitProgress,
      pitStopOpen: this.pitStopOpen,
      engineSputter: outOfFuel || (!p.totaled && p.bodyHealth < 25),
      needsPitAssist:
        (outOfFuel || anyPunc || p.totaled || p.bodyHealth < 25) &&
        !p.inPitZone &&
        !this.pitStopOpen &&
        this.phase === 'racing',
    });
  }

  public dispose() {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.audio.stopEngine();

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    this.resizeObserver?.disconnect();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => {
          const sp = mat as THREE.SpriteMaterial;
          if (sp.isSpriteMaterial && sp.map) sp.map.dispose();
          mat.dispose();
        });
      }
    });

    this.envRT?.dispose();
    this.renderer.dispose();
  }
}
