import {
  BodyKitStyle,
  CarBodyShape,
  CarDef,
  CarTuning,
  CareerSave,
  ChassisMaterial,
  CustomCarBlueprint,
  CustomEngineType,
  Drivetrain,
  ExhaustStyle,
  HudLayout,
  HudWidgetId,
  LiveryStyle,
  NeonColor,
  PaintFinish,
  PaintSwatch,
  RimStyle,
  SpoilerStyle,
  TintStyle,
  TireCompound,
  TrackDef,
} from './racingTypes';

export const DEFAULT_CAR_TUNING: CarTuning = {
  finish: 'metallic',
  livery: 'stripes',
  spoiler: 'stock',
  rims: 'silver',
  bodyKit: 'stock',
  neon: 'none',
  tint: 'smoke',
  exhaust: 'stock',
  engineLevel: 0,
  transLevel: 0,
  suspensionLevel: 0,
  brakesLevel: 0,
  nitroLevel: 0,
};

export interface TuningChoice<T = string | number> {
  value: T;
  label: string;
  desc: string;
  price: number;
}

export const PAINT_FINISH_OPTIONS: TuningChoice<PaintFinish>[] = [
  { value: 'metallic', label: 'Metálico', desc: 'Brillo profundo de agencia', price: 0 },
  { value: 'matte', label: 'Mate', desc: 'Acabado satinado oscuro', price: 350 },
  { value: 'pearl', label: 'Perlado', desc: 'Reflejo laca de exhibición', price: 500 },
  { value: 'chrome', label: 'Cromo Espejo', desc: 'Carrocería ultra reflectante', price: 850 },
];

export const LIVERY_OPTIONS: TuningChoice<LiveryStyle>[] = [
  { value: 'none', label: 'Limpio', desc: 'Sin franjas', price: 0 },
  { value: 'stripes', label: 'Franja Racing', desc: 'Franja central deportiva', price: 200 },
  { value: 'side', label: 'Lateral GT', desc: 'Líneas laterales de competición', price: 300 },
  { value: 'twotone', label: 'Capó Negro', desc: 'Capó y techo contraste carbono', price: 420 },
];

export const SPOILER_OPTIONS: TuningChoice<SpoilerStyle>[] = [
  { value: 'stock', label: 'De Serie', desc: 'Aerodinámica original', price: 0 },
  { value: 'street', label: 'Lip Street', desc: 'Alerón bajo estilizado', price: 350 },
  { value: 'gt', label: 'Ala GT Carbono', desc: '+4 Manejo en alta velocidad', price: 650 },
  { value: 'dual', label: 'Doble Ala Pro', desc: '+7 Carga aerodinámica máxima', price: 950 },
];

export const RIM_OPTIONS: TuningChoice<RimStyle>[] = [
  { value: 'silver', label: 'Aleación Plata', desc: 'Rines clásicos', price: 0 },
  { value: 'black', label: 'Negro Mate', desc: 'Rines deportivos oscuros', price: 280 },
  { value: 'gold', label: 'Dorado Rally', desc: 'Estilo competición clásico', price: 380 },
  { value: 'bronze', label: 'Bronce Racing', desc: 'Aleación ligera forjada', price: 450 },
  { value: 'chrome', label: 'Cromo Pulido', desc: 'Acabado espejo brillante', price: 600 },
];

export const BODYKIT_OPTIONS: TuningChoice<BodyKitStyle>[] = [
  { value: 'stock', label: 'Estándar', desc: 'Carrocería de fábrica', price: 0 },
  { value: 'sport', label: 'Kit Sport', desc: 'Splitter frontal y faldones', price: 480 },
  { value: 'wide', label: 'Widebody Pro', desc: 'Ensanche agresivo +2 Manejo', price: 900 },
];

export const NEON_OPTIONS: TuningChoice<NeonColor>[] = [
  { value: 'none', label: 'Sin Neón', desc: 'Chasis limpio', price: 0 },
  { value: '#06b6d4', label: 'Neón Cian', desc: 'Luz inferior azul eléctrico', price: 450 },
  { value: '#f59e0b', label: 'Neón Ámbar', desc: 'Luz inferior oro racing', price: 450 },
  { value: '#ef4444', label: 'Neón Rojo', desc: 'Luz inferior rojo intenso', price: 450 },
  { value: '#22c55e', label: 'Neón Verde', desc: 'Luz inferior verde neón', price: 450 },
  { value: '#a855f7', label: 'Neón Púrpura', desc: 'Luz inferior violeta', price: 450 },
];

export const TINT_OPTIONS: TuningChoice<TintStyle>[] = [
  { value: 'clear', label: 'Claro', desc: 'Cabina visible', price: 0 },
  { value: 'smoke', label: 'Ahumado', desc: 'Polarizado medio', price: 180 },
  { value: 'limo', label: 'Limo Oscuro', desc: 'Polarizado total negro', price: 320 },
];

export const EXHAUST_OPTIONS: TuningChoice<ExhaustStyle>[] = [
  { value: 'stock', label: 'Original', desc: 'Escape estándar', price: 0 },
  { value: 'sport', label: 'Doble Inox', desc: '+4 km/h y sonido grave', price: 400 },
  { value: 'titanium', label: 'Titanio Azul', desc: '+8 km/h y llamas potentes', price: 780 },
];

export const ENGINE_LEVELS: TuningChoice<number>[] = [
  { value: 0, label: 'Motor Stock', desc: 'Potencia de fábrica', price: 0 },
  { value: 1, label: 'Filtro + Repro', desc: '+14 km/h · +5 Aceleración', price: 650 },
  { value: 2, label: 'Turbo Street', desc: '+28 km/h · +10 Aceleración', price: 1350 },
  { value: 3, label: 'Biturbo Racing', desc: '+44 km/h · +16 Aceleración', price: 2400 },
];

export const TRANS_LEVELS: TuningChoice<number>[] = [
  { value: 0, label: 'Caja Stock', desc: 'Relación estándar', price: 0 },
  { value: 1, label: 'Caja Corta Sport', desc: '+6 Aceleración · Cambios ágiles', price: 700 },
  { value: 2, label: 'Secuencial Pro', desc: '+12 Aceleración · Cambio perfecto+', price: 1500 },
];

export const SUSPENSION_LEVELS: TuningChoice<number>[] = [
  { value: 0, label: 'Suspensión Stock', desc: 'Altura normal', price: 0 },
  { value: 1, label: 'Muelles Sport', desc: '+5 Manejo · Rebaje -4 cm', price: 550 },
  { value: 2, label: 'Coilovers Pro', desc: '+10 Manejo · Rebaje -8 cm', price: 1200 },
];

export const BRAKES_LEVELS: TuningChoice<number>[] = [
  { value: 0, label: 'Frenos Stock', desc: 'Frenada estándar', price: 0 },
  { value: 1, label: 'Discos Ventilados', desc: '+22% fuerza de frenado', price: 450 },
  { value: 2, label: 'Carbocerámicos', desc: '+45% fuerza de frenado', price: 1050 },
];

export const NITRO_LEVELS: TuningChoice<number>[] = [
  { value: 0, label: 'Nitro Stock', desc: 'Botella estándar', price: 0 },
  { value: 1, label: 'Inyección Doble', desc: '+8 Nitro · Recarga rápida', price: 600 },
  { value: 2, label: 'Tanque Pro N2O', desc: '+15 Nitro · Potencia máxima', price: 1300 },
];

export function computeTunedStats(car: CarDef, tuning: CarTuning) {
  const engineBonusKmh = [0, 14, 28, 44][tuning.engineLevel] ?? 0;
  const exhaustBonusKmh = tuning.exhaust === 'titanium' ? 8 : tuning.exhaust === 'sport' ? 4 : 0;
  const engineAccel = [0, 5, 10, 16][tuning.engineLevel] ?? 0;
  const transAccel = [0, 6, 12][tuning.transLevel] ?? 0;
  const suspHandling = [0, 5, 10][tuning.suspensionLevel] ?? 0;
  const spoilerHandling = tuning.spoiler === 'dual' ? 7 : tuning.spoiler === 'gt' ? 4 : tuning.spoiler === 'street' ? 2 : 0;
  const kitHandling = tuning.bodyKit === 'wide' ? 3 : tuning.bodyKit === 'sport' ? 1 : 0;
  const nitroBonus = [0, 8, 15][tuning.nitroLevel] ?? 0;

  return {
    maxKmh: car.maxKmh + engineBonusKmh + exhaustBonusKmh,
    accel: Math.min(100, car.accel + engineAccel + transAccel),
    handling: Math.min(100, car.handling + suspHandling + spoilerHandling + kitHandling),
    nitroPower: Math.min(100, car.nitroPower + nitroBonus),
    brakeMul: [1.0, 1.22, 1.45][tuning.brakesLevel] ?? 1.0,
    nitroRechargeMul: [1.0, 1.35, 1.7][tuning.nitroLevel] ?? 1.0,
    shiftBoostMul: [1.0, 1.08, 1.18][tuning.transLevel] ?? 1.0,
  };
}

export const PAINT_SWATCHES: PaintSwatch[] = [
  { id: 'red', name: 'Rojo Corsa', hex: '#dc2626' },
  { id: 'amber', name: 'Amarillo GP', hex: '#eab308' },
  { id: 'blue', name: 'Azul Eléctrico', hex: '#2563eb' },
  { id: 'orange', name: 'Naranja Baja', hex: '#ea580c' },
  { id: 'emerald', name: 'Verde Esmeralda', hex: '#10b981' },
  { id: 'white', name: 'Blanco Perla', hex: '#f1f5f9' },
  { id: 'graphite', name: 'Negro Carbón', hex: '#1e293b' },
  { id: 'violet', name: 'Púrpura Neón', hex: '#7c3aed' },
];

export const RACING_CARS: CarDef[] = [
  {
    id: 'apex_gtr',
    name: 'Apex GT-R',
    category: 'Superdeportivo',
    shape: 'sport',
    defaultColor: '#dc2626',
    accentColor: '#f8fafc',
    maxKmh: 315,
    accel: 86,
    handling: 85,
    nitroPower: 84,
    driftFactor: 1.05,
    mass: 1.25,
    gears: 6,
    defaultTrans: 'manual',
    price: 0,
    engineTone: 'turbo',
    length: 4.5,
    width: 2.0,
    description: 'Coupé deportivo con alerón GT y gran agarre en curva.',
  },
  {
    id: 'sedan_touring',
    name: 'Sedán Touring',
    category: 'Turismo',
    shape: 'sedan',
    defaultColor: '#2563eb',
    accentColor: '#cbd5e1',
    maxKmh: 245,
    accel: 68,
    handling: 82,
    nitroPower: 74,
    driftFactor: 0.95,
    mass: 1.35,
    gears: 5,
    defaultTrans: 'auto',
    price: 0,
    engineTone: 'sedan',
    length: 4.4,
    width: 1.9,
    description: 'Sedán ágil y equilibrado con caja automática suave.',
  },
  {
    id: 'sierra_rally',
    name: 'Sierra Rally RS',
    category: 'Rally',
    shape: 'rally',
    defaultColor: '#1d4ed8',
    accentColor: '#facc15',
    maxKmh: 270,
    accel: 84,
    handling: 92,
    nitroPower: 80,
    driftFactor: 1.22,
    mass: 1.18,
    gears: 6,
    defaultTrans: 'manual',
    price: 0,
    engineTone: 'turbo',
    length: 4.2,
    width: 1.96,
    description: 'Tracción total preparada para derrapes precisos y salidas rápidas.',
  },
  {
    id: 'centenario_v8',
    name: 'Centenario Muscle',
    category: 'Muscle',
    shape: 'muscle',
    defaultColor: '#ea580c',
    accentColor: '#111827',
    maxKmh: 295,
    accel: 88,
    handling: 74,
    nitroPower: 88,
    driftFactor: 1.25,
    mass: 1.5,
    gears: 5,
    defaultTrans: 'manual',
    price: 0,
    engineTone: 'v8',
    length: 4.65,
    width: 2.05,
    description: 'V8 con sobrealimentador: empuje brutal en rectas y humo en curvas.',
  },
  {
    id: 'pickup_baja',
    name: 'Pickup Baja 4x4',
    category: 'Off-Road',
    shape: 'pickup',
    defaultColor: '#9a3412',
    accentColor: '#f59e0b',
    maxKmh: 252,
    accel: 76,
    handling: 76,
    nitroPower: 82,
    driftFactor: 1.1,
    mass: 1.75,
    gears: 5,
    defaultTrans: 'auto',
    price: 0,
    engineTone: 'v8',
    length: 4.95,
    width: 2.1,
    description: 'Troca deportiva con suspensión alta y barra LED.',
  },
  {
    id: 'moto_gpx',
    name: 'Moto GP-X',
    category: 'Moto',
    shape: 'moto',
    defaultColor: '#dc2626',
    accentColor: '#f8fafc',
    maxKmh: 312,
    accel: 94,
    handling: 90,
    nitroPower: 86,
    driftFactor: 0.9,
    mass: 0.6,
    gears: 6,
    defaultTrans: 'manual',
    price: 0,
    engineTone: 'moto',
    length: 2.6,
    width: 1.0,
    description: 'Superbike con inclinación real en curvas y aceleración relámpago.',
  },
  {
    id: 'taxi_turbo',
    name: 'Taxi Turbo',
    category: 'Turismo',
    shape: 'taxi',
    defaultColor: '#eab308',
    accentColor: '#111827',
    maxKmh: 255,
    accel: 78,
    handling: 84,
    nitroPower: 80,
    driftFactor: 1.12,
    mass: 1.32,
    gears: 5,
    defaultTrans: 'auto',
    price: 900,
    engineTone: 'turbo',
    length: 4.45,
    width: 1.92,
    description: 'Taxi urbano modificado con turbo y alerón trasero.',
  },
  {
    id: 'cyber_drift86',
    name: 'Drift 86 Coupe',
    category: 'Rally',
    shape: 'drift',
    defaultColor: '#f1f5f9',
    accentColor: '#0f172a',
    maxKmh: 282,
    accel: 82,
    handling: 94,
    nitroPower: 85,
    driftFactor: 1.34,
    mass: 1.12,
    gears: 5,
    defaultTrans: 'manual',
    price: 1400,
    engineTone: 'turbo',
    length: 4.35,
    width: 1.95,
    description: 'Coupé ligero pensado para enlazar derrapes y cargar nitro al instante.',
  },
  {
    id: 'suv_titan',
    name: 'SUV Titan V8',
    category: 'Off-Road',
    shape: 'suv',
    defaultColor: '#334155',
    accentColor: '#94a3b8',
    maxKmh: 262,
    accel: 79,
    handling: 79,
    nitroPower: 84,
    driftFactor: 1.0,
    mass: 1.85,
    gears: 6,
    defaultTrans: 'auto',
    price: 1600,
    engineTone: 'v8',
    length: 4.75,
    width: 2.08,
    description: 'SUV deportiva de lujo con chasis sólido y tracción firme.',
  },
  {
    id: 'interceptor_p7',
    name: 'Interceptor P7',
    category: 'Especial',
    shape: 'police',
    defaultColor: '#1e3a8a',
    accentColor: '#f8fafc',
    maxKmh: 298,
    accel: 87,
    handling: 86,
    nitroPower: 88,
    driftFactor: 1.08,
    mass: 1.48,
    gears: 6,
    defaultTrans: 'auto',
    price: 2100,
    engineTone: 'v8',
    length: 4.6,
    width: 2.0,
    description: 'Patrulla interceptora de persecución con barra de luces LED activa.',
  },
  {
    id: 'truck_rig',
    name: 'Camión Drift Rig',
    category: 'Especial',
    shape: 'truck',
    defaultColor: '#b45309',
    accentColor: '#e2e8f0',
    maxKmh: 238,
    accel: 72,
    handling: 72,
    nitroPower: 92,
    driftFactor: 1.04,
    mass: 2.7,
    gears: 6,
    defaultTrans: 'auto',
    price: 2400,
    engineTone: 'diesel',
    length: 5.5,
    width: 2.25,
    description: 'Camión de carreras imparable en los contactos laterales.',
  },
  {
    id: 'humvee_tactical',
    name: 'Tactical 4x4',
    category: 'Off-Road',
    shape: 'humvee',
    defaultColor: '#4d5d3b',
    accentColor: '#1f2937',
    maxKmh: 234,
    accel: 74,
    handling: 78,
    nitroPower: 90,
    driftFactor: 0.96,
    mass: 2.5,
    gears: 5,
    defaultTrans: 'auto',
    price: 2600,
    engineTone: 'diesel',
    length: 4.9,
    width: 2.2,
    description: 'Blindado todoterreno con par motor enorme y resistencia máxima.',
  },
  {
    id: 'vipera_v10',
    name: 'Vipera V10',
    category: 'Superdeportivo',
    shape: 'hyper',
    defaultColor: '#eab308',
    accentColor: '#0f172a',
    maxKmh: 344,
    accel: 93,
    handling: 90,
    nitroPower: 94,
    driftFactor: 1.12,
    mass: 1.22,
    gears: 6,
    defaultTrans: 'manual',
    price: 3800,
    engineTone: 'v10',
    length: 4.65,
    width: 2.08,
    description: 'Hypercar V10 atmosférico con difusor trasero y velocidad extrema.',
  },
  {
    id: 'formula_poligon',
    name: 'Fórmula Poligon',
    category: 'Fórmula',
    shape: 'formula',
    defaultColor: '#dc2626',
    accentColor: '#f8fafc',
    maxKmh: 365,
    accel: 98,
    handling: 98,
    nitroPower: 96,
    driftFactor: 0.88,
    mass: 0.85,
    gears: 6,
    defaultTrans: 'manual',
    price: 5200,
    engineTone: 'v10',
    length: 4.85,
    width: 2.05,
    description: 'Monoplaza de máxima carga aerodinámica y paso por curva imbatible.',
  },
  // --- Nuevos Autos de la Tienda / Concesionario ---
  {
    id: 'cobalt_coupe',
    name: 'Cobalt GT-R',
    category: 'Turismo',
    shape: 'sport',
    defaultColor: '#2563eb',
    accentColor: '#f8fafc',
    maxKmh: 268,
    accel: 81,
    handling: 86,
    nitroPower: 82,
    driftFactor: 1.15,
    mass: 1.28,
    gears: 5,
    defaultTrans: 'auto',
    price: 750,
    engineTone: 'turbo',
    length: 4.42,
    width: 1.94,
    description: 'Coupé turbo económico con gran equilibrio en curvas urbanas.',
  },
  {
    id: 'baja_buggy',
    name: 'Duna Rally RS',
    category: 'Rally',
    shape: 'rally',
    defaultColor: '#ea580c',
    accentColor: '#0f172a',
    maxKmh: 274,
    accel: 85,
    handling: 91,
    nitroPower: 85,
    driftFactor: 1.26,
    mass: 1.18,
    gears: 5,
    defaultTrans: 'manual',
    price: 1250,
    engineTone: 'turbo',
    length: 4.25,
    width: 1.98,
    description: 'Tracción total diseñada para enlazar curvas de tierra y asfalto.',
  },
  {
    id: 'v8_charger',
    name: 'Torino V8 Muscle',
    category: 'Muscle',
    shape: 'muscle',
    defaultColor: '#1e293b',
    accentColor: '#f59e0b',
    maxKmh: 296,
    accel: 89,
    handling: 79,
    nitroPower: 91,
    driftFactor: 1.28,
    mass: 1.54,
    gears: 5,
    defaultTrans: 'manual',
    price: 1550,
    engineTone: 'v8',
    length: 4.78,
    width: 2.04,
    description: 'Clásico americano con supercargador expuesto y empuje brutal.',
  },
  {
    id: 'zenith_s15',
    name: 'Zenith S15 Drift',
    category: 'Rally',
    shape: 'drift',
    defaultColor: '#7c3aed',
    accentColor: '#22d3ee',
    maxKmh: 292,
    accel: 86,
    handling: 95,
    nitroPower: 88,
    driftFactor: 1.38,
    mass: 1.15,
    gears: 6,
    defaultTrans: 'manual',
    price: 1950,
    engineTone: 'turbo',
    length: 4.4,
    width: 1.96,
    description: 'Coupé JDM de 6 marchas especializado en derrapes de alta velocidad.',
  },
  {
    id: 'moto_ninja_r',
    name: 'Superbike Ninja R',
    category: 'Moto',
    shape: 'moto',
    defaultColor: '#10b981',
    accentColor: '#090d11',
    maxKmh: 330,
    accel: 96,
    handling: 92,
    nitroPower: 90,
    driftFactor: 0.92,
    mass: 0.58,
    gears: 6,
    defaultTrans: 'manual',
    price: 2250,
    engineTone: 'moto',
    length: 2.55,
    width: 0.98,
    description: 'Motocicleta de circuito con 14,000 RPM y relación peso-potencia extrema.',
  },
  {
    id: 'ram_runner',
    name: 'Titan Baja Pickup',
    category: 'Off-Road',
    shape: 'pickup',
    defaultColor: '#dc2626',
    accentColor: '#f1f5f9',
    maxKmh: 266,
    accel: 83,
    handling: 82,
    nitroPower: 92,
    driftFactor: 1.12,
    mass: 1.92,
    gears: 6,
    defaultTrans: 'auto',
    price: 2500,
    engineTone: 'v8',
    length: 5.05,
    width: 2.14,
    description: 'Pickup preparada para embestir rivales y volar en rectas urbanas.',
  },
  {
    id: 'monza_gt3',
    name: 'Monza GT3 RS',
    category: 'Superdeportivo',
    shape: 'sport',
    defaultColor: '#eab308',
    accentColor: '#0f172a',
    maxKmh: 332,
    accel: 92,
    handling: 94,
    nitroPower: 90,
    driftFactor: 1.1,
    mass: 1.24,
    gears: 6,
    defaultTrans: 'auto',
    price: 3100,
    engineTone: 'v10',
    length: 4.55,
    width: 2.02,
    description: 'GT3 de resistencia con chasis afilado y cambios automáticos ultrarrápidos.',
  },
  {
    id: 'valkyrie_lm',
    name: 'Valkyrie LM Proto',
    category: 'Superdeportivo',
    shape: 'hyper',
    defaultColor: '#f1f5f9',
    accentColor: '#dc2626',
    maxKmh: 356,
    accel: 95,
    handling: 93,
    nitroPower: 95,
    driftFactor: 1.08,
    mass: 1.14,
    gears: 6,
    defaultTrans: 'manual',
    price: 4400,
    engineTone: 'v10',
    length: 4.72,
    width: 2.1,
    description: 'Prototipo Le Mans con aerodinámica activa y velocidad punta demoledora.',
  },
  {
    id: 'hyper_volt',
    name: 'Volturi Hyper-E',
    category: 'Superdeportivo',
    shape: 'hyper',
    defaultColor: '#06b6d4',
    accentColor: '#0f172a',
    maxKmh: 360,
    accel: 99,
    handling: 92,
    nitroPower: 97,
    driftFactor: 1.05,
    mass: 1.32,
    gears: 6,
    defaultTrans: 'auto',
    price: 4900,
    engineTone: 'turbo',
    length: 4.68,
    width: 2.08,
    description: 'Hiperdeportivo de aceleración instantánea y par eléctrico brutal.',
  },
  {
    id: 'formula_apex_f1',
    name: 'Apex GP-1 Carbon',
    category: 'Fórmula',
    shape: 'formula',
    defaultColor: '#1e293b',
    accentColor: '#f59e0b',
    maxKmh: 378,
    accel: 100,
    handling: 100,
    nitroPower: 98,
    driftFactor: 0.86,
    mass: 0.82,
    gears: 6,
    defaultTrans: 'manual',
    price: 6500,
    engineTone: 'v10',
    length: 4.9,
    width: 2.06,
    hp: 980,
    drivetrain: 'RWD',
    fuelBurnMul: 1.25,
    description: 'El monoplaza definitivo de Poligon Racing: agarre absoluto y 378 km/h de serie.',
  },
  // --- Autos Reales Icónicos ---
  {
    id: 'mazda_mx5',
    name: 'Mazda MX-5 Miata ND',
    category: 'Turismo',
    shape: 'sport',
    defaultColor: '#dc2626',
    accentColor: '#0f172a',
    maxKmh: 238,
    accel: 76,
    handling: 93,
    nitroPower: 78,
    driftFactor: 1.2,
    mass: 1.06,
    gears: 6,
    defaultTrans: 'manual',
    price: 1100,
    engineTone: 'sedan',
    length: 3.92,
    width: 1.74,
    hp: 181,
    drivetrain: 'RWD',
    fuelBurnMul: 0.78,
    isReal: true,
    description: 'Roadster japonés real de peso pluma: paso por curva quirúrgico y consumo bajo.',
  },
  {
    id: 'subaru_wrx_sti',
    name: 'Subaru Impreza WRX STI',
    category: 'Rally',
    shape: 'rally',
    defaultColor: '#1d4ed8',
    accentColor: '#facc15',
    maxKmh: 266,
    accel: 86,
    handling: 92,
    nitroPower: 83,
    driftFactor: 1.22,
    mass: 1.48,
    gears: 6,
    defaultTrans: 'manual',
    price: 1750,
    engineTone: 'turbo',
    length: 4.58,
    width: 1.8,
    hp: 310,
    drivetrain: 'AWD',
    fuelBurnMul: 0.98,
    isReal: true,
    description: 'Motor Boxer Turbo 2.5L y tracción integral Symmetrical AWD heredada del WRC.',
  },
  {
    id: 'mitsubishi_evo9',
    name: 'Mitsubishi Lancer Evo IX',
    category: 'Rally',
    shape: 'rally',
    defaultColor: '#dc2626',
    accentColor: '#f8fafc',
    maxKmh: 270,
    accel: 87,
    handling: 93,
    nitroPower: 84,
    driftFactor: 1.2,
    mass: 1.46,
    gears: 6,
    defaultTrans: 'manual',
    price: 1850,
    engineTone: 'turbo',
    length: 4.49,
    width: 1.77,
    hp: 286,
    drivetrain: 'AWD',
    fuelBurnMul: 0.98,
    isReal: true,
    description: 'Leyenda japonesa 4G63 Turbo con diferencial activo AYC para salir volando de cada curva.',
  },
  {
    id: 'nissan_s15_specr',
    name: 'Nissan Silvia S15 Spec-R',
    category: 'Rally',
    shape: 'drift',
    defaultColor: '#2563eb',
    accentColor: '#e2e8f0',
    maxKmh: 274,
    accel: 83,
    handling: 95,
    nitroPower: 86,
    driftFactor: 1.38,
    mass: 1.24,
    gears: 6,
    defaultTrans: 'manual',
    price: 1950,
    engineTone: 'turbo',
    length: 4.44,
    width: 1.7,
    hp: 250,
    drivetrain: 'RWD',
    fuelBurnMul: 0.92,
    isReal: true,
    description: 'Coupé SR20DET icónico del drifting mundial: control total de ángulo en cada curva.',
  },
  {
    id: 'bmw_m3_e46',
    name: 'BMW M3 E46 GTR',
    category: 'Turismo',
    shape: 'sport',
    defaultColor: '#f1f5f9',
    accentColor: '#2563eb',
    maxKmh: 294,
    accel: 87,
    handling: 91,
    nitroPower: 86,
    driftFactor: 1.15,
    mass: 1.36,
    gears: 6,
    defaultTrans: 'manual',
    price: 2350,
    engineTone: 'v8',
    length: 4.49,
    width: 1.82,
    hp: 343,
    drivetrain: 'RWD',
    fuelBurnMul: 1.02,
    isReal: true,
    description: 'Coupé alemán legendario con chasis equilibrado, tracción trasera y motor atmosférico.',
  },
  {
    id: 'mazda_rx7_fd',
    name: 'Mazda RX-7 FD3S',
    category: 'Superdeportivo',
    shape: 'drift',
    defaultColor: '#eab308',
    accentColor: '#0f172a',
    maxKmh: 288,
    accel: 86,
    handling: 94,
    nitroPower: 87,
    driftFactor: 1.32,
    mass: 1.26,
    gears: 5,
    defaultTrans: 'manual',
    price: 2450,
    engineTone: 'moto',
    length: 4.29,
    width: 1.76,
    hp: 280,
    drivetrain: 'RWD',
    fuelBurnMul: 1.08,
    isReal: true,
    description: 'Motor rotativo biturbo 13B-REW de 9,000 RPM con reparto de pesos perfecto 50:50.',
  },
  {
    id: 'toyota_supra_mk4',
    name: 'Toyota Supra MK4 (A80)',
    category: 'Superdeportivo',
    shape: 'sport',
    defaultColor: '#ea580c',
    accentColor: '#0f172a',
    maxKmh: 318,
    accel: 89,
    handling: 87,
    nitroPower: 93,
    driftFactor: 1.18,
    mass: 1.5,
    gears: 6,
    defaultTrans: 'manual',
    price: 2800,
    engineTone: 'turbo',
    length: 4.51,
    width: 1.81,
    hp: 320,
    drivetrain: 'RWD',
    fuelBurnMul: 1.06,
    isReal: true,
    description: 'Motor 2JZ-GTE biturbo en línea legendario, capaz de soportar presiones extremas de turbo.',
  },
  {
    id: 'nissan_gtr_r34',
    name: 'Nissan Skyline GT-R R34',
    category: 'Superdeportivo',
    shape: 'sport',
    defaultColor: '#2563eb',
    accentColor: '#f8fafc',
    maxKmh: 315,
    accel: 91,
    handling: 92,
    nitroPower: 90,
    driftFactor: 1.08,
    mass: 1.56,
    gears: 6,
    defaultTrans: 'manual',
    price: 3050,
    engineTone: 'turbo',
    length: 4.6,
    width: 1.79,
    hp: 330,
    drivetrain: 'AWD',
    fuelBurnMul: 1.05,
    isReal: true,
    description: 'Godzilla RB26DETT con tracción integral ATTESA E-TS y aceleración demoledora.',
  },
  {
    id: 'dodge_hellcat',
    name: 'Dodge Challenger Hellcat',
    category: 'Muscle',
    shape: 'muscle',
    defaultColor: '#1e293b',
    accentColor: '#dc2626',
    maxKmh: 326,
    accel: 92,
    handling: 78,
    nitroPower: 93,
    driftFactor: 1.3,
    mass: 1.98,
    gears: 6,
    defaultTrans: 'auto',
    price: 3250,
    engineTone: 'v8',
    length: 5.02,
    width: 1.92,
    hp: 717,
    drivetrain: 'RWD',
    fuelBurnMul: 1.28,
    isReal: true,
    description: 'V8 HEMI 6.2L sobrealimentado de 717 HP: bestia americana con consumo agresivo.',
  },
  {
    id: 'ford_gt500',
    name: 'Ford Mustang Shelby GT500',
    category: 'Muscle',
    shape: 'muscle',
    defaultColor: '#2563eb',
    accentColor: '#f8fafc',
    maxKmh: 330,
    accel: 93,
    handling: 83,
    nitroPower: 92,
    driftFactor: 1.24,
    mass: 1.88,
    gears: 6,
    defaultTrans: 'auto',
    price: 3500,
    engineTone: 'v8',
    length: 4.81,
    width: 1.94,
    hp: 760,
    drivetrain: 'RWD',
    fuelBurnMul: 1.24,
    isReal: true,
    description: 'V8 Predator 5.2L Supercharged con caja de doble embrague de 760 caballos.',
  },
  {
    id: 'porsche_gt3_rs',
    name: 'Porsche 911 GT3 RS (992)',
    category: 'Superdeportivo',
    shape: 'sport',
    defaultColor: '#f1f5f9',
    accentColor: '#dc2626',
    maxKmh: 326,
    accel: 94,
    handling: 98,
    nitroPower: 90,
    driftFactor: 1.0,
    mass: 1.45,
    gears: 6,
    defaultTrans: 'auto',
    price: 4550,
    engineTone: 'v10',
    length: 4.57,
    width: 1.9,
    hp: 525,
    drivetrain: 'RWD',
    fuelBurnMul: 1.04,
    isReal: true,
    description: 'Aerodinámica activa DRS y boxer atmosférico de 9,000 RPM para devorar circuitos.',
  },
  {
    id: 'ferrari_f40',
    name: 'Ferrari F40',
    category: 'Superdeportivo',
    shape: 'hyper',
    defaultColor: '#dc2626',
    accentColor: '#0f172a',
    maxKmh: 336,
    accel: 93,
    handling: 92,
    nitroPower: 91,
    driftFactor: 1.15,
    mass: 1.25,
    gears: 5,
    defaultTrans: 'manual',
    price: 5300,
    engineTone: 'v8',
    length: 4.36,
    width: 1.97,
    hp: 478,
    drivetrain: 'RWD',
    fuelBurnMul: 1.12,
    isReal: true,
    description: 'Superdeportivo clásico de Kevlar y carbono con V8 Biturbo puro sin filtros.',
  },
  {
    id: 'lamborghini_huracan_sto',
    name: 'Lamborghini Huracán STO',
    category: 'Superdeportivo',
    shape: 'hyper',
    defaultColor: '#06b6d4',
    accentColor: '#ea580c',
    maxKmh: 338,
    accel: 95,
    handling: 96,
    nitroPower: 94,
    driftFactor: 1.06,
    mass: 1.34,
    gears: 6,
    defaultTrans: 'auto',
    price: 5800,
    engineTone: 'v10',
    length: 4.54,
    width: 1.94,
    hp: 640,
    drivetrain: 'RWD',
    fuelBurnMul: 1.16,
    isReal: true,
    description: 'V10 atmosférico de 5.2L homologado de circuito GT3 con respuesta instantánea.',
  },
  {
    id: 'mclaren_720s',
    name: 'McLaren 720S',
    category: 'Superdeportivo',
    shape: 'hyper',
    defaultColor: '#ea580c',
    accentColor: '#0f172a',
    maxKmh: 348,
    accel: 96,
    handling: 95,
    nitroPower: 95,
    driftFactor: 1.05,
    mass: 1.42,
    gears: 6,
    defaultTrans: 'auto',
    price: 6200,
    engineTone: 'v8',
    length: 4.54,
    width: 1.93,
    hp: 720,
    drivetrain: 'RWD',
    fuelBurnMul: 1.14,
    isReal: true,
    description: 'Monocasco de fibra de carbono Monocage II y V8 biturbo de 720 CV.',
  },
  {
    id: 'bugatti_chiron',
    name: 'Bugatti Chiron Super Sport',
    category: 'Superdeportivo',
    shape: 'hyper',
    defaultColor: '#1e293b',
    accentColor: '#ea580c',
    maxKmh: 396,
    accel: 99,
    handling: 92,
    nitroPower: 98,
    driftFactor: 0.96,
    mass: 1.99,
    gears: 6,
    defaultTrans: 'auto',
    price: 8200,
    engineTone: 'v10',
    length: 4.54,
    width: 2.04,
    hp: 1600,
    drivetrain: 'AWD',
    fuelBurnMul: 1.42,
    isReal: true,
    description: 'W16 Quad-Turbo de 1,600 HP y tracción total: el hiperauto más rápido del planeta.',
  },
];

// --- Constructor de Autos Personalizados (Chasis, Motor, Suspensión, Llantas) ---
export const CHASSIS_SHAPES: {
  id: CustomCarBlueprint['chassisShape'];
  label: string;
  desc: string;
  length: number;
  width: number;
  baseMass: number;
  aeroHandling: number;
  aeroMaxKmh: number;
  driftFactor: number;
  price: number;
}[] = [
  { id: 'sport', label: 'Chasis Coupé GT', desc: 'Equilibrio perfecto aerodinámica/peso', length: 4.48, width: 1.98, baseMass: 1.28, aeroHandling: 84, aeroMaxKmh: 24, driftFactor: 1.1, price: 450 },
  { id: 'drift', label: 'Chasis Drift JDM', desc: 'Batalla ágil y ángulo máximo de giro', length: 4.38, width: 1.95, baseMass: 1.18, aeroHandling: 88, aeroMaxKmh: 16, driftFactor: 1.35, price: 480 },
  { id: 'rally', label: 'Chasis Rally WRC', desc: 'Reforzado para golpes y baches', length: 4.3, width: 1.96, baseMass: 1.24, aeroHandling: 89, aeroMaxKmh: 12, driftFactor: 1.22, price: 500 },
  { id: 'muscle', label: 'Chasis Muscle V8', desc: 'Cofre largo para motores gigantes', length: 4.78, width: 2.05, baseMass: 1.54, aeroHandling: 74, aeroMaxKmh: 20, driftFactor: 1.26, price: 520 },
  { id: 'sedan', label: 'Chasis Sedán Sport', desc: '4 puertas estable para ciudad', length: 4.52, width: 1.92, baseMass: 1.38, aeroHandling: 80, aeroMaxKmh: 10, driftFactor: 1.0, price: 350 },
  { id: 'pickup', label: 'Chasis Pickup Baja', desc: 'Altura extra y resistencia en choques', length: 4.98, width: 2.12, baseMass: 1.8, aeroHandling: 74, aeroMaxKmh: 8, driftFactor: 1.12, price: 550 },
  { id: 'hyper', label: 'Monocasco Hypercar', desc: 'Carga aerodinámica y perfil ultrabajo', length: 4.65, width: 2.08, baseMass: 1.2, aeroHandling: 90, aeroMaxKmh: 36, driftFactor: 1.04, price: 950 },
  { id: 'formula', label: 'Chasis Monoplaza F1', desc: 'Carga aero extrema y mínimo arrastre', length: 4.86, width: 2.05, baseMass: 0.88, aeroHandling: 97, aeroMaxKmh: 40, driftFactor: 0.86, price: 1300 },
];

export const CHASSIS_MATERIALS: {
  id: ChassisMaterial;
  label: string;
  desc: string;
  massMul: number;
  handlingBonus: number;
  price: number;
}[] = [
  { id: 'steel', label: 'Acero Tubular', desc: 'Resistente y económico', massMul: 1.06, handlingBonus: 0, price: 0 },
  { id: 'aluminum', label: 'Aluminio Forjado', desc: '-12% peso · +4 Manejo', massMul: 0.88, handlingBonus: 4, price: 420 },
  { id: 'carbon', label: 'Fibra de Carbono', desc: '-24% peso · +8 Manejo', massMul: 0.76, handlingBonus: 8, price: 980 },
];

export const CUSTOM_ENGINES: {
  id: CustomEngineType;
  label: string;
  desc: string;
  hp: number;
  maxKmhBase: number;
  accelBase: number;
  tone: CarDef['engineTone'];
  fuelBurnMul: number;
  price: number;
}[] = [
  { id: 'i4_turbo', label: '2.0L 4 Cil. Turbo', desc: '285 HP · Ligero y muy rendidor', hp: 285, maxKmhBase: 248, accelBase: 76, tone: 'turbo', fuelBurnMul: 0.82, price: 320 },
  { id: 'rotary', label: '13B Rotativo Biturbo', desc: '360 HP · 9,200 RPM corte agudo', hp: 360, maxKmhBase: 266, accelBase: 82, tone: 'moto', fuelBurnMul: 1.02, price: 540 },
  { id: 'v6_biturbo', label: '3.8L V6 Biturbo', desc: '560 HP · Gran par desde bajas RPM', hp: 560, maxKmhBase: 294, accelBase: 88, tone: 'turbo', fuelBurnMul: 1.05, price: 820 },
  { id: 'v8_na', label: '5.0L V8 Atmosférico', desc: '490 HP · Respuesta lineal clásica', hp: 490, maxKmhBase: 282, accelBase: 84, tone: 'v8', fuelBurnMul: 1.12, price: 700 },
  { id: 'v8_super', label: '6.2L V8 Supercargado', desc: '760 HP · Torque brutal instantáneo', hp: 760, maxKmhBase: 308, accelBase: 92, tone: 'v8', fuelBurnMul: 1.28, price: 1150 },
  { id: 'v10', label: '5.2L V10 Racing', desc: '680 HP · Sonido F1 y alta velocidad', hp: 680, maxKmhBase: 318, accelBase: 91, tone: 'v10', fuelBurnMul: 1.18, price: 1350 },
  { id: 'v12', label: '6.5L V12 Hypercar', desc: '920 HP · Velocidad punta extrema', hp: 920, maxKmhBase: 336, accelBase: 95, tone: 'v10', fuelBurnMul: 1.35, price: 1750 },
  { id: 'ev_tri', label: 'Tri-Motor Eléctrico + Turbo', desc: '1,180 HP · Salida 0-100 relámpago', hp: 1180, maxKmhBase: 330, accelBase: 99, tone: 'turbo', fuelBurnMul: 0.9, price: 1950 },
];

export const DRIVETRAIN_OPTIONS: {
  id: Drivetrain;
  label: string;
  desc: string;
  accelBonus: number;
  handlingBonus: number;
  driftBonus: number;
  price: number;
}[] = [
  { id: 'FWD', label: 'Delantera (FWD)', desc: 'Estable en lluvia y fácil de corregir', accelBonus: 0, handlingBonus: 2, driftBonus: -0.1, price: 0 },
  { id: 'RWD', label: 'Trasera (RWD)', desc: 'Agilidad pura y derrapes largos', accelBonus: 2, handlingBonus: 3, driftBonus: 0.14, price: 220 },
  { id: 'AWD', label: 'Integral 4x4 (AWD)', desc: 'Máxima tracción al salir de curvas', accelBonus: 6, handlingBonus: 6, driftBonus: 0.02, price: 460 },
];

export const TIRE_COMPOUNDS: {
  id: TireCompound;
  label: string;
  desc: string;
  handlingBonus: number;
  wearResistance: number; // higher = lasts longer
  punctureShield: number; // 0..0.75
  price: number;
}[] = [
  { id: 'street', label: 'Calle Sport', desc: 'Buena duración y agarre medio', handlingBonus: 0, wearResistance: 1.15, punctureShield: 0.2, price: 0 },
  { id: 'semislick', label: 'Semi-Slick R', desc: '+5 Manejo · Agarre deportivo', handlingBonus: 5, wearResistance: 0.95, punctureShield: 0.35, price: 320 },
  { id: 'slick', label: 'Slick Competición', desc: '+9 Manejo · Desgaste más rápido', handlingBonus: 9, wearResistance: 0.78, punctureShield: 0.15, price: 580 },
  { id: 'offroad', label: 'Reforzada Kevlar', desc: 'Anti-ponchaduras y resiste pianos', handlingBonus: 3, wearResistance: 1.4, punctureShield: 0.72, price: 450 },
];

export function computeCustomCarCost(bp: CustomCarBlueprint): number {
  const ch = CHASSIS_SHAPES.find((c) => c.id === bp.chassisShape) ?? CHASSIS_SHAPES[0];
  const mat = CHASSIS_MATERIALS.find((m) => m.id === bp.chassisMaterial) ?? CHASSIS_MATERIALS[0];
  const eng = CUSTOM_ENGINES.find((e) => e.id === bp.engineType) ?? CUSTOM_ENGINES[0];
  const drv = DRIVETRAIN_OPTIONS.find((d) => d.id === bp.drivetrain) ?? DRIVETRAIN_OPTIONS[0];
  const tire = TIRE_COMPOUNDS.find((t) => t.id === bp.tireCompound) ?? TIRE_COMPOUNDS[0];
  const suspCost = SUSPENSION_LEVELS[bp.suspensionLevel]?.price ?? 0;
  const brkCost = BRAKES_LEVELS[bp.brakesLevel]?.price ?? 0;
  const n2oCost = NITRO_LEVELS[bp.nitroLevel]?.price ?? 0;
  const spCost = SPOILER_OPTIONS.find((s) => s.value === bp.spoiler)?.price ?? 0;
  const kitCost = BODYKIT_OPTIONS.find((k) => k.value === bp.bodyKit)?.price ?? 0;
  const exCost = EXHAUST_OPTIONS.find((e) => e.value === bp.exhaust)?.price ?? 0;
  return (
    ch.price +
    mat.price +
    eng.price +
    drv.price +
    tire.price +
    Math.round((suspCost + brkCost + n2oCost + spCost + kitCost + exCost) * 0.5)
  );
}

export function buildCustomCarDef(bp: CustomCarBlueprint): CarDef {
  const ch = CHASSIS_SHAPES.find((c) => c.id === bp.chassisShape) ?? CHASSIS_SHAPES[0];
  const mat = CHASSIS_MATERIALS.find((m) => m.id === bp.chassisMaterial) ?? CHASSIS_MATERIALS[0];
  const eng = CUSTOM_ENGINES.find((e) => e.id === bp.engineType) ?? CUSTOM_ENGINES[0];
  const drv = DRIVETRAIN_OPTIONS.find((d) => d.id === bp.drivetrain) ?? DRIVETRAIN_OPTIONS[0];
  const tire = TIRE_COMPOUNDS.find((t) => t.id === bp.tireCompound) ?? TIRE_COMPOUNDS[0];

  const mass = Number((ch.baseMass * mat.massMul).toFixed(2));
  const lightWeightBonus = Math.max(-4, Math.min(8, Math.round((1.3 - mass) * 14)));
  const maxKmh = Math.min(410, eng.maxKmhBase + ch.aeroMaxKmh + Math.max(0, lightWeightBonus));
  const accel = Math.min(100, eng.accelBase + drv.accelBonus + Math.max(0, lightWeightBonus));
  const handling = Math.min(
    100,
    ch.aeroHandling + mat.handlingBonus + drv.handlingBonus + tire.handlingBonus
  );

  return {
    id: bp.id,
    name: bp.name.trim() || 'Prototipo Custom',
    category: 'Personalizado',
    shape: bp.chassisShape as CarBodyShape,
    defaultColor: bp.color,
    accentColor: bp.accentColor,
    maxKmh,
    accel,
    handling,
    nitroPower: 84 + bp.nitroLevel * 6,
    driftFactor: Number(Math.max(0.78, Math.min(1.38, ch.driftFactor + drv.driftBonus)).toFixed(2)),
    mass,
    gears: bp.gears,
    defaultTrans: bp.defaultTrans,
    price: computeCustomCarCost(bp),
    engineTone: eng.tone,
    length: ch.length,
    width: ch.width,
    hp: eng.hp,
    drivetrain: bp.drivetrain,
    fuelBurnMul: eng.fuelBurnMul,
    isCustom: true,
    description: `${ch.label} (${mat.label}) · ${eng.label} (${eng.hp} HP) · ${bp.drivetrain} · ${tire.label}`,
  };
}

export function buildDefaultTuningFromBlueprint(bp: CustomCarBlueprint): CarTuning {
  return {
    ...DEFAULT_CAR_TUNING,
    spoiler: bp.spoiler,
    bodyKit: bp.bodyKit,
    rims: bp.rims,
    exhaust: bp.exhaust,
    suspensionLevel: bp.suspensionLevel,
    brakesLevel: bp.brakesLevel,
    nitroLevel: bp.nitroLevel,
    engineLevel: bp.engineType === 'v12' || bp.engineType === 'v8_super' ? 2 : 1,
  };
}

export function getAllCars(customCars: CustomCarBlueprint[] = []): CarDef[] {
  return [...customCars.map(buildCustomCarDef), ...RACING_CARS];
}

export const RACING_TRACKS: TrackDef[] = [
  {
    id: 'ciudad_madera',
    name: 'Avenida Madera · Ruta A→B',
    location: 'Ciudad · Calles Centro (Tráfico Real)',
    theme: 'city',
    routeType: 'sprint',
    difficulty: 'Fácil',
    laps: 1,
    roadWidth: 20,
    defaultTime: 'dia',
    prizeFirst: 2200,
    prizeSecond: 1300,
    prizeThird: 850,
    description: 'Carrera callejera punto a punto por avenidas, cruces con semáforos y tráfico en doble sentido.',
    boostPositions: [0.14, 0.44, 0.76],
    points: [
      { x: 0, y: 0, z: 0 },
      { x: 160, y: 0, z: 0 },
      { x: 310, y: 0, z: -15 },
      { x: 350, y: 0, z: -145 },
      { x: 255, y: 0, z: -245 },
      { x: 110, y: 0, z: -255 },
      { x: 65, y: 0, z: -395 },
      { x: 185, y: 0, z: -510 },
      { x: 170, y: 0, z: -685 },
      { x: 10, y: 0, z: -745 },
      { x: -135, y: 0, z: -835 },
      { x: -150, y: 0, z: -1010 },
    ],
  },
  {
    id: 'metropolis_sur',
    name: 'Autopista Metrópolis · A→B',
    location: 'Ciudad · Distrito Financiero (Tráfico)',
    theme: 'metropolis',
    routeType: 'sprint',
    difficulty: 'Alta',
    laps: 1,
    roadWidth: 19.5,
    defaultTime: 'noche',
    prizeFirst: 3400,
    prizeSecond: 2000,
    prizeThird: 1300,
    description: 'Viaje nocturno punto a punto entre rascacielos, puentes elevados y tráfico urbano continuo.',
    boostPositions: [0.12, 0.38, 0.68, 0.89],
    points: [
      { x: 0, y: 0, z: 0 },
      { x: 180, y: 0, z: 0 },
      { x: 340, y: 4.5, z: -40 },
      { x: 430, y: 7.0, z: -180 },
      { x: 330, y: 3.5, z: -320 },
      { x: 165, y: 0, z: -355 },
      { x: 120, y: 2.0, z: -520 },
      { x: 250, y: 5.5, z: -670 },
      { x: 410, y: 4.0, z: -760 },
      { x: 455, y: 1.5, z: -935 },
      { x: 325, y: 0, z: -1060 },
      { x: 260, y: 0, z: -1190 },
    ],
  },
  {
    id: 'neon_city',
    name: 'Bulevar Neon Nocturno · A→B',
    location: 'Ciudad · Zona Neón (Tráfico Real)',
    theme: 'neon',
    routeType: 'sprint',
    difficulty: 'Alta',
    laps: 1,
    roadWidth: 18.5,
    defaultTime: 'noche',
    prizeFirst: 2900,
    prizeSecond: 1700,
    prizeThird: 1100,
    description: 'Sprint callejero abierto con giros urbanos de 90°, cruces iluminados y tráfico en ambos carriles.',
    boostPositions: [0.15, 0.41, 0.69, 0.90],
    points: [
      { x: 0, y: 0, z: 0 },
      { x: 175, y: 0, z: 0 },
      { x: 270, y: 0, z: -25 },
      { x: 280, y: 2.0, z: -185 },
      { x: 145, y: 3.5, z: -225 },
      { x: 125, y: 1.5, z: -385 },
      { x: -35, y: 0, z: -415 },
      { x: -75, y: 0, z: -575 },
      { x: -235, y: 2.0, z: -600 },
      { x: -275, y: 1.0, z: -775 },
      { x: -365, y: 0, z: -925 },
    ],
  },
  {
    id: 'periferico_norte',
    name: 'Periférico Urbano · Ruta A→B',
    location: 'Ciudad · Anillo Vial (Tráfico Denso)',
    theme: 'city',
    routeType: 'sprint',
    difficulty: 'Media',
    laps: 1,
    roadWidth: 21.5,
    defaultTime: 'atardecer',
    prizeFirst: 2800,
    prizeSecond: 1650,
    prizeThird: 1050,
    description: 'Bulevar urbano de 4 carriles punto a punto ideal para rebasar entre tráfico al atardecer.',
    boostPositions: [0.11, 0.34, 0.64, 0.87],
    points: [
      { x: 0, y: 0, z: 0 },
      { x: 195, y: 0, z: 0 },
      { x: 390, y: 1.5, z: -45 },
      { x: 540, y: 3.5, z: -165 },
      { x: 575, y: 2.0, z: -345 },
      { x: 455, y: 0, z: -495 },
      { x: 285, y: 0, z: -565 },
      { x: 245, y: 2.5, z: -735 },
      { x: 375, y: 3.5, z: -895 },
      { x: 545, y: 1.5, z: -985 },
      { x: 640, y: 0, z: -1125 },
    ],
  },
  {
    id: 'puerto_dorado',
    name: 'Puerto Dorado Urbano',
    location: 'Ciudad · Malecón y Puerto',
    theme: 'harbor',
    routeType: 'circuit',
    difficulty: 'Media',
    laps: 3,
    roadWidth: 19,
    defaultTime: 'atardecer',
    prizeFirst: 2700,
    prizeSecond: 1600,
    prizeThird: 1050,
    description: 'Bulevar costero con hoteles, palmeras, grúas de carga y tráfico real frente al mar.',
    boostPositions: [0.14, 0.5, 0.84],
    points: [
      { x: 0, y: 0, z: 0 },
      { x: 145, y: 0, z: 0 },
      { x: 270, y: 0.5, z: -18 },
      { x: 320, y: 1.5, z: -105 },
      { x: 260, y: 1.0, z: -210 },
      { x: 140, y: 0, z: -230 },
      { x: 55, y: 1.0, z: -295 },
      { x: -75, y: 2.0, z: -280 },
      { x: -185, y: 1.5, z: -190 },
      { x: -200, y: 0.5, z: -75 },
      { x: -120, y: 0, z: -5 },
    ],
  },
  {
    id: 'sierra_madre',
    name: 'Circuito Sierra Madre',
    location: 'Montañas de Pino',
    theme: 'sierra',
    routeType: 'circuit',
    difficulty: 'Fácil',
    laps: 3,
    roadWidth: 18.5,
    defaultTime: 'dia',
    prizeFirst: 1600,
    prizeSecond: 950,
    prizeThird: 600,
    description: 'Carretera de montaña entre bosques de pino con tráfico de visitantes y rectas rápidas.',
    boostPositions: [0.12, 0.56, 0.84],
    points: [
      { x: 0, y: 0, z: 0 },
      { x: 110, y: 0, z: 0 },
      { x: 220, y: 2.5, z: -25 },
      { x: 290, y: 5.0, z: -110 },
      { x: 260, y: 4.0, z: -225 },
      { x: 155, y: 1.5, z: -275 },
      { x: 55, y: 0.5, z: -220 },
      { x: -35, y: 2.0, z: -260 },
      { x: -155, y: 4.5, z: -230 },
      { x: -205, y: 3.0, z: -120 },
      { x: -155, y: 0.8, z: -25 },
      { x: -80, y: 0, z: 0 },
    ],
  },
  {
    id: 'poligon_gp',
    name: 'Autódromo Poligon GP',
    location: 'Circuito Internacional',
    theme: 'gp',
    routeType: 'circuit',
    difficulty: 'Media',
    laps: 3,
    roadWidth: 18,
    defaultTime: 'atardecer',
    prizeFirst: 2100,
    prizeSecond: 1250,
    prizeThird: 780,
    description: 'Autódromo técnico con chicana rápida, tráfico Trackday y recta de meta.',
    boostPositions: [0.08, 0.42, 0.77],
    points: [
      { x: 0, y: 0, z: 0 },
      { x: 135, y: 0, z: 0 },
      { x: 245, y: 0, z: -10 },
      { x: 280, y: 1.5, z: -85 },
      { x: 205, y: 3.0, z: -135 },
      { x: 265, y: 2.5, z: -225 },
      { x: 190, y: 0.5, z: -310 },
      { x: 65, y: 0, z: -285 },
      { x: 15, y: 2.0, z: -195 },
      { x: -85, y: 3.5, z: -245 },
      { x: -185, y: 2.0, z: -185 },
      { x: -175, y: 0.5, z: -70 },
      { x: -100, y: 0, z: -5 },
    ],
  },
  {
    id: 'canon_desierto',
    name: 'Cañón del Desierto',
    location: 'Ruta Roja',
    theme: 'canyon',
    routeType: 'circuit',
    difficulty: 'Media',
    laps: 3,
    roadWidth: 18.5,
    defaultTime: 'amanecer',
    prizeFirst: 2400,
    prizeSecond: 1400,
    prizeThird: 900,
    description: 'Carretera del cañón entre rocas rojizas con tráfico de ruta y curvas de alta velocidad.',
    boostPositions: [0.16, 0.48, 0.88],
    points: [
      { x: 0, y: 0, z: 0 },
      { x: 120, y: 0, z: 0 },
      { x: 235, y: 3.5, z: 45 },
      { x: 325, y: 6.5, z: -35 },
      { x: 315, y: 4.5, z: -165 },
      { x: 200, y: 1.5, z: -210 },
      { x: 135, y: 0, z: -310 },
      { x: 10, y: 2.5, z: -335 },
      { x: -95, y: 5.5, z: -245 },
      { x: -195, y: 4.0, z: -255 },
      { x: -245, y: 2.0, z: -140 },
      { x: -175, y: 0, z: -25 },
      { x: -85, y: 0, z: 0 },
    ],
  },
  {
    id: 'ovalo_turbo',
    name: 'Óvalo Turbo Speedway',
    location: 'Superestadio',
    theme: 'oval',
    routeType: 'circuit',
    difficulty: 'Alta',
    laps: 4,
    roadWidth: 22.5,
    defaultTime: 'dia',
    prizeFirst: 3200,
    prizeSecond: 1900,
    prizeThird: 1200,
    description: 'Óvalo de velocidad máxima con tráfico veloz en carriles exteriores y rebufos constantes.',
    boostPositions: [0.15, 0.45, 0.65, 0.92],
    points: [
      { x: 0, y: 0, z: 0 },
      { x: 140, y: 0, z: 0 },
      { x: 260, y: 1.5, z: -35 },
      { x: 300, y: 2.5, z: -125 },
      { x: 255, y: 1.5, z: -215 },
      { x: 135, y: 0, z: -250 },
      { x: -45, y: 0, z: -250 },
      { x: -165, y: 1.5, z: -215 },
      { x: -210, y: 2.5, z: -125 },
      { x: -165, y: 1.5, z: -35 },
      { x: -80, y: 0, z: 0 },
    ],
  },
];

export const HUD_WIDGET_LABELS: Record<HudWidgetId, string> = {
  topLeft: 'Posición, Vuelta y Tiempos',
  minimap: 'Minimapa del Circuito',
  topRight: 'Botones Rápidos (Caja / Cámara / Pausa)',
  steering: 'Volante / Flechas',
  actions: 'Botones Nitro y Drift',
  cluster: 'Velocímetro y RPM',
  shifter: 'Caja de Cambios',
  pedals: 'Pedales (Freno / Gas)',
};

export const DEFAULT_HUD_LAYOUT: HudLayout = {
  topLeft: { xPct: 2, yPct: 3, scale: 1, visible: true },
  minimap: { xPct: 24, yPct: 3, scale: 1, visible: true },
  topRight: { xPct: 98, yPct: 3, scale: 1, visible: true },
  steering: { xPct: 2, yPct: 97, scale: 1.05, visible: true },
  actions: { xPct: 26, yPct: 96, scale: 1, visible: true },
  cluster: { xPct: 66, yPct: 97, scale: 1, visible: true },
  shifter: { xPct: 83, yPct: 96, scale: 1, visible: true },
  pedals: { xPct: 98, yPct: 97, scale: 1, visible: true },
};

export const PORTRAIT_HUD_LAYOUT: HudLayout = {
  topLeft: { xPct: 2, yPct: 2, scale: 0.92, visible: true },
  minimap: { xPct: 48, yPct: 2, scale: 0.88, visible: true },
  topRight: { xPct: 98, yPct: 2, scale: 0.92, visible: true },
  actions: { xPct: 3, yPct: 73, scale: 0.92, visible: true },
  cluster: { xPct: 97, yPct: 73, scale: 0.88, visible: true },
  steering: { xPct: 2, yPct: 98, scale: 0.96, visible: true },
  shifter: { xPct: 58, yPct: 98, scale: 0.9, visible: true },
  pedals: { xPct: 98, yPct: 98, scale: 0.94, visible: true },
};

export const COMPACT_LANDSCAPE_HUD_LAYOUT: HudLayout = {
  topLeft: { xPct: 1.5, yPct: 2.5, scale: 0.92, visible: true },
  minimap: { xPct: 23, yPct: 2.5, scale: 0.86, visible: true },
  topRight: { xPct: 98.5, yPct: 2.5, scale: 0.92, visible: true },
  steering: { xPct: 1.5, yPct: 97.5, scale: 0.98, visible: true },
  actions: { xPct: 23, yPct: 96.5, scale: 0.92, visible: true },
  cluster: { xPct: 57, yPct: 97.5, scale: 0.9, visible: true },
  shifter: { xPct: 81.5, yPct: 97, scale: 0.92, visible: true },
  pedals: { xPct: 98.5, yPct: 97.5, scale: 0.96, visible: true },
};

export function computeHudViewportFactor(width: number, height: number): number {
  const isPortrait = width < 640 && height >= width;
  if (isPortrait) {
    return Math.max(0.68, Math.min(0.95, width / 430));
  }
  if (height < 430) {
    return Math.max(0.62, Math.min(0.78, Math.min(width / 900, height / 460)));
  }
  if (height < 540 || width < 960) {
    return Math.max(0.72, Math.min(0.9, Math.min(width / 1040, height / 560)));
  }
  if (width < 1180) return 0.92;
  return 1;
}

function isSameAsStandardLayout(layout: HudLayout): boolean {
  const keys = Object.keys(DEFAULT_HUD_LAYOUT) as HudWidgetId[];
  return keys.every((k) => {
    const a = layout[k];
    const b = DEFAULT_HUD_LAYOUT[k];
    return (
      Math.abs(a.xPct - b.xPct) < 0.2 &&
      Math.abs(a.yPct - b.yPct) < 0.2 &&
      Math.abs(a.scale - b.scale) < 0.02 &&
      a.visible === b.visible
    );
  });
}

export function resolveResponsiveHudLayout(
  saved: HudLayout,
  width: number,
  height: number
): HudLayout {
  if (!isSameAsStandardLayout(saved)) {
    return saved;
  }
  if (width < 640 && height >= width) {
    return PORTRAIT_HUD_LAYOUT;
  }
  if (height < 540 || width < 960) {
    return COMPACT_LANDSCAPE_HUD_LAYOUT;
  }
  return DEFAULT_HUD_LAYOUT;
}

export const HUD_LAYOUT_PRESETS: Record<
  'estandar' | 'compacto' | 'zurdo' | 'limpio',
  { label: string; layout: HudLayout }
> = {
  estandar: {
    label: 'Estándar',
    layout: DEFAULT_HUD_LAYOUT,
  },
  compacto: {
    label: 'Compacto',
    layout: {
      topLeft: { xPct: 2, yPct: 3, scale: 0.85, visible: true },
      minimap: { xPct: 22, yPct: 3, scale: 0.85, visible: true },
      topRight: { xPct: 98, yPct: 3, scale: 0.88, visible: true },
      steering: { xPct: 2, yPct: 97, scale: 0.88, visible: true },
      actions: { xPct: 22, yPct: 96, scale: 0.86, visible: true },
      cluster: { xPct: 69, yPct: 97, scale: 0.85, visible: true },
      shifter: { xPct: 85, yPct: 96, scale: 0.85, visible: true },
      pedals: { xPct: 98, yPct: 97, scale: 0.85, visible: true },
    },
  },
  zurdo: {
    label: 'Volante Derecha',
    layout: {
      topLeft: { xPct: 2, yPct: 3, scale: 1, visible: true },
      minimap: { xPct: 24, yPct: 3, scale: 1, visible: true },
      topRight: { xPct: 98, yPct: 3, scale: 1, visible: true },
      pedals: { xPct: 2, yPct: 97, scale: 1, visible: true },
      shifter: { xPct: 18, yPct: 96, scale: 1, visible: true },
      cluster: { xPct: 36, yPct: 97, scale: 0.92, visible: true },
      actions: { xPct: 75, yPct: 96, scale: 1, visible: true },
      steering: { xPct: 98, yPct: 97, scale: 1.05, visible: true },
    },
  },
  limpio: {
    label: 'Solo Telemetría',
    layout: {
      topLeft: { xPct: 2, yPct: 3, scale: 1, visible: true },
      minimap: { xPct: 24, yPct: 3, scale: 1, visible: true },
      topRight: { xPct: 98, yPct: 3, scale: 1, visible: true },
      steering: { xPct: 2, yPct: 97, scale: 1, visible: false },
      actions: { xPct: 20, yPct: 96, scale: 1, visible: false },
      cluster: { xPct: 98, yPct: 97, scale: 1.05, visible: true },
      shifter: { xPct: 80, yPct: 96, scale: 1, visible: false },
      pedals: { xPct: 98, yPct: 97, scale: 1, visible: false },
    },
  },
};

const SAVE_KEY = 'poligon_racing_save_v1';

export function getDefaultCareerSave(): CareerSave {
  return {
    credits: 4500,
    unlockedCars: RACING_CARS.filter((c) => c.price === 0).map((c) => c.id),
    customCars: [],
    unlockAllSandbox: false,
    bestLaps: {},
    wins: {},
    odometerKmByCar: {},
    totalRaces: 0,
    totalWins: 0,
    selectedCarId: 'apex_gtr',
    selectedColors: {},
    tuningByCar: {},
    unlockedPartsByCar: {},
    preferredTransByCar: {},
    selectedTrackId: 'ciudad_madera',
    radioStation: 0,
    sfxEnabled: true,
    musicEnabled: true,
    volume: 0.75,
    showTouchControls: 'always',
    steerMode: 'wheel',
    hudLayout: DEFAULT_HUD_LAYOUT,
  };
}

export function loadCareerSave(): CareerSave {
  const base = getDefaultCareerSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<CareerSave>;
    const customCars = Array.isArray(parsed.customCars) ? parsed.customCars : [];
    const unlockedSet = new Set([
      ...base.unlockedCars,
      ...(Array.isArray(parsed.unlockedCars) ? parsed.unlockedCars : []),
      ...customCars.map((c) => c.id),
    ]);
    const mergedLayout: HudLayout = { ...DEFAULT_HUD_LAYOUT };
    if (parsed.hudLayout) {
      (Object.keys(DEFAULT_HUD_LAYOUT) as HudWidgetId[]).forEach((k) => {
        if (parsed.hudLayout?.[k]) {
          mergedLayout[k] = {
            ...DEFAULT_HUD_LAYOUT[k],
            ...parsed.hudLayout[k],
          };
        }
      });
    }
    return {
      ...base,
      ...parsed,
      customCars,
      unlockedCars: Array.from(unlockedSet),
      bestLaps: parsed.bestLaps ?? {},
      wins: parsed.wins ?? {},
      odometerKmByCar: parsed.odometerKmByCar ?? {},
      selectedColors: parsed.selectedColors ?? {},
      tuningByCar: parsed.tuningByCar ?? {},
      unlockedPartsByCar: parsed.unlockedPartsByCar ?? {},
      preferredTransByCar: parsed.preferredTransByCar ?? {},
      showTouchControls: parsed.showTouchControls ?? 'always',
      hudLayout: mergedLayout,
    };
  } catch {
    return base;
  }
}

export function saveCareerSave(save: CareerSave): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage quota errors
  }
}

export function formatRaceTime(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms <= 0) {
    return '--:--.--';
  }
  const totalCs = Math.floor(ms / 10);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}
