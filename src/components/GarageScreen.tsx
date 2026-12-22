import { useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Car,
  Check,
  CloudRain,
  Clock,
  Cog,
  Flag,
  Flame,
  Hammer,
  Lock,
  Maximize2,
  Minimize2,
  Paintbrush,
  Play,
  Plus,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  Unlock,
  Users,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import {
  BODYKIT_OPTIONS,
  BRAKES_LEVELS,
  buildCustomCarDef,
  buildDefaultTuningFromBlueprint,
  CHASSIS_MATERIALS,
  CHASSIS_SHAPES,
  computeCustomCarCost,
  computeTunedStats,
  CUSTOM_ENGINES,
  DEFAULT_CAR_TUNING,
  DRIVETRAIN_OPTIONS,
  ENGINE_LEVELS,
  EXHAUST_OPTIONS,
  formatRaceTime,
  getAllCars,
  LIVERY_OPTIONS,
  NEON_OPTIONS,
  NITRO_LEVELS,
  PAINT_FINISH_OPTIONS,
  PAINT_SWATCHES,
  RACING_CARS,
  RACING_TRACKS,
  RIM_OPTIONS,
  SPOILER_OPTIONS,
  SUSPENSION_LEVELS,
  TINT_OPTIONS,
  TIRE_COMPOUNDS,
  TRANS_LEVELS,
  TuningChoice,
} from '../game/racingCatalog';
import {
  CarDef,
  CareerSave,
  CarTuning,
  CustomCarBlueprint,
  RaceMode,
  TimeOfDay,
  TransmissionMode,
  WeatherMode,
} from '../game/racingTypes';
import { Showroom3DCanvas } from './Showroom3DCanvas';

interface GarageScreenProps {
  save: CareerSave;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenLayoutEditor: () => void;
  onOpenOnline: () => void;
  onUpdateSave: (updater: (prev: CareerSave) => CareerSave) => void;
  onBack: () => void;
  onStartRace: (opts: {
    carId: string;
    carDef: CarDef;
    color: string;
    tuning: CarTuning;
    trans: TransmissionMode;
    trackId: string;
    mode: RaceMode;
    timeOfDay: TimeOfDay;
    weather: WeatherMode;
  }) => void;
}

type CarFilter = 'all' | 'auto' | 'manual' | 'sport' | 'offroad';
type StoreFilter = 'all' | 'real' | 'unowned' | 'sport' | 'offroad' | 'special';
type TrackFilter = 'all' | 'sprints' | 'cities' | 'circuits';
type RightTab = 'cars' | 'store' | 'tuning' | 'builder' | 'tracks';
type TuningSubTab = 'aesthetics' | 'performance';

const INITIAL_BLUEPRINT: CustomCarBlueprint = {
  id: 'custom_preview',
  name: 'Proyecto Apex GT',
  chassisShape: 'sport',
  chassisMaterial: 'aluminum',
  engineType: 'v6_biturbo',
  drivetrain: 'RWD',
  gears: 6,
  defaultTrans: 'manual',
  tireCompound: 'semislick',
  suspensionLevel: 1,
  brakesLevel: 1,
  nitroLevel: 1,
  spoiler: 'gt',
  bodyKit: 'sport',
  rims: 'bronze',
  exhaust: 'sport',
  color: '#dc2626',
  accentColor: '#f8fafc',
};

const TIME_OPTIONS: { id: TimeOfDay; label: string }[] = [
  { id: 'auto', label: 'Auto Pista' },
  { id: 'amanecer', label: 'Amanecer' },
  { id: 'dia', label: 'Día' },
  { id: 'atardecer', label: 'Atardecer' },
  { id: 'noche', label: 'Noche' },
];

export function GarageScreen({
  save,
  isFullscreen,
  onToggleFullscreen,
  onOpenLayoutEditor,
  onOpenOnline,
  onUpdateSave,
  onBack,
  onStartRace,
}: GarageScreenProps) {
  const [rightTab, setRightTab] = useState<RightTab>('cars');
  const [tuningSubTab, setTuningSubTab] = useState<TuningSubTab>('aesthetics');
  const [carFilter, setCarFilter] = useState<CarFilter>('all');
  const [storeFilter, setStoreFilter] = useState<StoreFilter>('all');
  const [trackFilter, setTrackFilter] = useState<TrackFilter>('all');
  const [raceMode, setRaceMode] = useState<RaceMode>('race');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('auto');
  const [weather, setWeather] = useState<WeatherMode>('despejado');
  const [builderDraft, setBuilderDraft] = useState<CustomCarBlueprint>(INITIAL_BLUEPRINT);

  const allCars = getAllCars(save.customCars);
  const selectedCar =
    allCars.find((c) => c.id === save.selectedCarId) ?? allCars[0];
  const selectedTrack =
    RACING_TRACKS.find((t) => t.id === save.selectedTrackId) ?? RACING_TRACKS[0];

  const activeColor =
    save.selectedColors[selectedCar.id] ?? selectedCar.defaultColor;
  const activeTrans: TransmissionMode =
    save.preferredTransByCar[selectedCar.id] ?? selectedCar.defaultTrans;
  const activeTuning: CarTuning =
    save.tuningByCar[selectedCar.id] ?? DEFAULT_CAR_TUNING;
  const unlockedParts = save.unlockedPartsByCar[selectedCar.id] ?? [];

  const isBuilderMode = rightTab === 'builder';
  const builderCarDef = buildCustomCarDef(builderDraft);
  const builderTuning = buildDefaultTuningFromBlueprint(builderDraft);
  const builderCost = save.unlockAllSandbox ? 0 : computeCustomCarCost(builderDraft);

  const showroomCar = isBuilderMode ? builderCarDef : selectedCar;
  const showroomColor = isBuilderMode ? builderDraft.color : activeColor;
  const showroomTuning = isBuilderMode ? builderTuning : activeTuning;

  const tunedStats = computeTunedStats(showroomCar, showroomTuning);

  const isCarUnlocked =
    save.unlockAllSandbox ||
    Boolean(selectedCar.isCustom) ||
    save.unlockedCars.includes(selectedCar.id);

  const ownedCars = allCars.filter(
    (c) => save.unlockAllSandbox || c.isCustom || save.unlockedCars.includes(c.id)
  );

  const filteredOwnedCars = ownedCars.filter((car) => {
    if (carFilter === 'auto') return car.defaultTrans === 'auto';
    if (carFilter === 'manual') return car.defaultTrans === 'manual';
    if (carFilter === 'sport') {
      return (
        car.category === 'Superdeportivo' ||
        car.category === 'Fórmula' ||
        car.category === 'Muscle' ||
        car.category === 'Moto' ||
        car.category === 'Personalizado'
      );
    }
    if (carFilter === 'offroad') {
      return (
        car.category === 'Off-Road' ||
        car.category === 'Rally' ||
        car.category === 'Especial'
      );
    }
    return true;
  });

  const filteredStoreCars = RACING_CARS.filter((car) => {
    const owned = save.unlockedCars.includes(car.id);
    if (storeFilter === 'real') return Boolean(car.isReal);
    if (storeFilter === 'unowned') return !owned;
    if (storeFilter === 'sport') {
      return car.category === 'Superdeportivo' || car.category === 'Fórmula' || car.category === 'Turismo';
    }
    if (storeFilter === 'offroad') {
      return car.category === 'Off-Road' || car.category === 'Rally' || car.category === 'Muscle';
    }
    if (storeFilter === 'special') {
      return car.category === 'Moto' || car.category === 'Especial';
    }
    return true;
  });

  const filteredTracks = RACING_TRACKS.filter((tr) => {
    const isCity =
      tr.theme === 'city' ||
      tr.theme === 'metropolis' ||
      tr.theme === 'harbor' ||
      tr.theme === 'neon';
    const isSprint = tr.routeType === 'sprint';
    if (trackFilter === 'sprints') return isSprint;
    if (trackFilter === 'cities') return isCity;
    if (trackFilter === 'circuits') return !isSprint;
    return true;
  });

  const handleSelectCar = (carId: string) => {
    onUpdateSave((prev) => ({ ...prev, selectedCarId: carId }));
  };

  const handleSetColor = (hex: string) => {
    onUpdateSave((prev) => ({
      ...prev,
      selectedColors: { ...prev.selectedColors, [selectedCar.id]: hex },
    }));
  };

  const handleSetTrans = (trans: TransmissionMode) => {
    onUpdateSave((prev) => ({
      ...prev,
      preferredTransByCar: {
        ...prev.preferredTransByCar,
        [selectedCar.id]: trans,
      },
    }));
  };

  const handleBuyCar = (carId = selectedCar.id, price = selectedCar.price) => {
    const already = save.unlockAllSandbox || save.unlockedCars.includes(carId);
    if (already || save.credits < price) return;
    onUpdateSave((prev) => ({
      ...prev,
      credits: prev.credits - price,
      selectedCarId: carId,
      unlockedCars: Array.from(new Set([...prev.unlockedCars, carId])),
    }));
  };

  const handleToggleSandbox = () => {
    onUpdateSave((prev) => ({
      ...prev,
      unlockAllSandbox: !prev.unlockAllSandbox,
    }));
  };

  const handleToggleSound = () => {
    onUpdateSave((prev) => ({
      ...prev,
      sfxEnabled: !prev.sfxEnabled,
      musicEnabled: !prev.sfxEnabled,
    }));
  };

  const isPartUnlocked = (partKey: string, price: number) =>
    price === 0 || save.unlockAllSandbox || unlockedParts.includes(partKey);

  const handleSelectTuningOption = <T extends string | number>(
    categoryKey: string,
    choice: TuningChoice<T>,
    applyPatch: (curr: CarTuning, val: T) => CarTuning
  ) => {
    const partKey = `${categoryKey}:${String(choice.value)}`;
    const alreadyOwned = isPartUnlocked(partKey, choice.price);
    if (!alreadyOwned && save.credits < choice.price) return;

    onUpdateSave((prev) => {
      const prevTuning = prev.tuningByCar[selectedCar.id] ?? DEFAULT_CAR_TUNING;
      const prevUnlocked = prev.unlockedPartsByCar[selectedCar.id] ?? [];
      const paidNow = !alreadyOwned ? choice.price : 0;
      return {
        ...prev,
        credits: prev.credits - paidNow,
        tuningByCar: {
          ...prev.tuningByCar,
          [selectedCar.id]: applyPatch(prevTuning, choice.value),
        },
        unlockedPartsByCar: {
          ...prev.unlockedPartsByCar,
          [selectedCar.id]: alreadyOwned
            ? prevUnlocked
            : Array.from(new Set([...prevUnlocked, partKey])),
        },
      };
    });
  };

  const handleResetTuning = () => {
    onUpdateSave((prev) => ({
      ...prev,
      tuningByCar: {
        ...prev.tuningByCar,
        [selectedCar.id]: DEFAULT_CAR_TUNING,
      },
    }));
  };

  const handleLaunch = () => {
    if (!isCarUnlocked) {
      if (save.credits >= selectedCar.price) handleBuyCar();
      return;
    }
    onStartRace({
      carId: selectedCar.id,
      carDef: selectedCar,
      color: activeColor,
      tuning: activeTuning,
      trans: activeTrans,
      trackId: selectedTrack.id,
      mode: raceMode,
      timeOfDay,
      weather,
    });
  };

  const handleBuildAndSaveCustomCar = () => {
    if (save.credits < builderCost) return;
    const newId = `custom_${Date.now().toString(36)}`;
    const bp: CustomCarBlueprint = {
      ...builderDraft,
      id: newId,
      name: builderDraft.name.trim() || `Custom #${save.customCars.length + 1}`,
    };
    const tuningInit = buildDefaultTuningFromBlueprint(bp);
    onUpdateSave((prev) => ({
      ...prev,
      credits: prev.credits - builderCost,
      customCars: [bp, ...prev.customCars],
      unlockedCars: Array.from(new Set([...prev.unlockedCars, newId])),
      selectedCarId: newId,
      selectedColors: { ...prev.selectedColors, [newId]: bp.color },
      tuningByCar: { ...prev.tuningByCar, [newId]: tuningInit },
      preferredTransByCar: { ...prev.preferredTransByCar, [newId]: bp.defaultTrans },
    }));
    setRightTab('cars');
  };

  const handleDeleteCustomCar = (carId: string) => {
    onUpdateSave((prev) => {
      const nextCustom = prev.customCars.filter((c) => c.id !== carId);
      const nextSelected = prev.selectedCarId === carId ? 'apex_gtr' : prev.selectedCarId;
      return {
        ...prev,
        customCars: nextCustom,
        unlockedCars: prev.unlockedCars.filter((id) => id !== carId),
        selectedCarId: nextSelected,
      };
    });
  };

  const renderTuningGroup = <T extends string | number>(
    title: string,
    categoryKey: string,
    options: TuningChoice<T>[],
    currentValue: T,
    applyPatch: (curr: CarTuning, val: T) => CarTuning,
    isSwatchNeon = false
  ) => (
    <div className="p-3.5 rounded-lg bg-[#101720] border border-white/10 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wider text-[#f59e0b]">
          {title}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {options.map((opt) => {
          const active = opt.value === currentValue;
          const partKey = `${categoryKey}:${String(opt.value)}`;
          const unlocked = isPartUnlocked(partKey, opt.price);
          const canAfford = save.credits >= opt.price;

          return (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => handleSelectTuningOption(categoryKey, opt, applyPatch)}
              disabled={!unlocked && !canAfford}
              className={`text-left p-2.5 rounded-lg border transition-colors ${
                active
                  ? 'bg-[#172230] border-[#f59e0b] cursor-pointer'
                  : unlocked || canAfford
                    ? 'bg-[#0b1016] border-white/10 hover:border-white/25 cursor-pointer'
                    : 'bg-[#090d11]/60 border-white/5 opacity-55 cursor-not-allowed'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {isSwatchNeon && (
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
                      style={{
                        backgroundColor:
                          opt.value === 'none' ? '#1e293b' : String(opt.value),
                      }}
                    />
                  )}
                  <span className="text-xs font-bold text-[#eef2f5] truncate">
                    {opt.label}
                  </span>
                </div>
                <span className="text-[11px] font-mono font-bold shrink-0 tabular-nums">
                  {active ? (
                    <span className="text-[#f59e0b] flex items-center gap-1">
                      <Check className="w-3 h-3" />
                      Equipado
                    </span>
                  ) : unlocked ? (
                    <span className="text-[#4ade80]">Disponible</span>
                  ) : (
                    <span className={canAfford ? 'text-[#f59e0b]' : 'text-[#ef4444]'}>
                      ${opt.price.toLocaleString('es-MX')}
                    </span>
                  )}
                </span>
              </div>
              <div className="text-[11px] text-[#eef2f5]/60 mt-1 leading-tight">
                {opt.desc}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  const bonusKmh = tunedStats.maxKmh - showroomCar.maxKmh;
  const bonusAccel = tunedStats.accel - showroomCar.accel;
  const bonusHandling = tunedStats.handling - showroomCar.handling;
  const bonusNitro = tunedStats.nitroPower - showroomCar.nitroPower;
  const showroomOdoKm = save.odometerKmByCar[showroomCar.id] ?? 0;

  return (
    <div className="w-full h-full flex flex-col bg-[#090d11] text-[#eef2f5] overflow-hidden">
      {/* Header Bar */}
      <header className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 safe-x safe-top pb-2 border-b border-white/10 bg-[#0d131a] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Inicio</span>
          </button>
          <span className="font-display text-base sm:text-2xl font-extrabold tracking-tight uppercase truncate">
            Garaje y Tienda
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenOnline}
            title="Jugar online con otras personas y ver marcadores"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0b2a3c] hover:bg-[#113d57] border border-[#38bdf8]/60 text-xs font-extrabold text-[#e0f2fe] cursor-pointer whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5 text-[#38bdf8]" />
            <span className="hidden sm:inline">Online</span>
          </button>

          <button
            type="button"
            onClick={onOpenLayoutEditor}
            title="Modificar posición y tamaño de botones, pedales y HUD"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-[#38bdf8]/40 text-xs font-semibold text-[#38bdf8] cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Layout HUD</span>
          </button>

          <button
            type="button"
            onClick={handleToggleSandbox}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              save.unlockAllSandbox
                ? 'bg-[#f59e0b]/15 border-[#f59e0b] text-[#f59e0b]'
                : 'bg-[#16202a] border-white/10 text-[#eef2f5]/80 hover:text-white'
            }`}
            title="Activa para desbloquear gratis todos los autos y piezas"
          >
            {save.unlockAllSandbox ? (
              <Unlock className="w-3.5 h-3.5" />
            ) : (
              <Lock className="w-3.5 h-3.5" />
            )}
            <span className="hidden md:inline">
              {save.unlockAllSandbox ? 'Modo Libre' : 'Todo Gratis'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla grande'}
            aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla grande'}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-xs font-semibold text-[#eef2f5]/90 cursor-pointer whitespace-nowrap"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 text-[#f59e0b]" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-[#f59e0b]" />
            )}
            <span className="hidden lg:inline">
              {isFullscreen ? 'Salir' : 'Pantalla Grande'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleToggleSound}
            aria-label="Activar o silenciar audio"
            className="p-2 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-[#eef2f5]/80 cursor-pointer"
          >
            {save.sfxEnabled ? (
              <Volume2 className="w-4 h-4 text-[#f59e0b]" />
            ) : (
              <VolumeX className="w-4 h-4 text-[#ef4444]" />
            )}
          </button>

          <div className="px-2.5 py-1.5 rounded-lg bg-[#131b24] border border-white/10 font-mono text-xs sm:text-sm font-bold text-[#f59e0b] tabular-nums whitespace-nowrap">
            ${save.credits.toLocaleString('es-MX')}
          </div>
        </div>
      </header>

      {/* Main Content Split: column on phone portrait, side-by-side on desktop AND landscape phones */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row [@media(max-height:540px)_and_(min-width:540px)]:flex-row overflow-hidden">
        {/* Left: 3D Showroom + Selected Car Details & Transmission Config */}
        <section className="lg:w-[44%] [@media(max-height:540px)_and_(min-width:540px)]:w-[40%] flex flex-col border-b lg:border-b-0 lg:border-r [@media(max-height:540px)_and_(min-width:540px)]:border-b-0 [@media(max-height:540px)_and_(min-width:540px)]:border-r border-white/10 shrink-0 lg:shrink bg-[#090d11] max-h-[41dvh] lg:max-h-none [@media(max-height:540px)_and_(min-width:540px)]:max-h-none overflow-y-auto racing-scroll">
          {/* 3D Viewport */}
          <div className="relative h-[132px] sm:h-[200px] lg:flex-1 lg:min-h-[210px] [@media(max-height:540px)_and_(min-width:540px)]:flex-1 [@media(max-height:540px)_and_(min-width:540px)]:min-h-[120px] shrink-0">
            <Showroom3DCanvas
              carId={showroomCar.id}
              carDef={showroomCar}
              colorHex={showroomColor}
              tuning={showroomTuning}
              interactive
              cameraOffset={[4.7, 1.95, 4.7]}
            />
            <div className="pointer-events-none absolute top-2.5 left-3.5 right-3.5 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-[#f59e0b]">
                  <span>
                    {showroomCar.category} · {showroomCar.gears} vel. · {showroomCar.drivetrain ?? 'RWD'}
                  </span>
                  {showroomCar.hp && (
                    <span className="text-[#38bdf8] font-bold">{showroomCar.hp} HP</span>
                  )}
                  {showroomCar.isReal && (
                    <span className="px-1.5 py-0.5 rounded bg-[#22c55e]/20 text-[#4ade80] text-[9px] font-bold">
                      AUTO REAL
                    </span>
                  )}
                </div>
                <h2 className="font-display text-xl sm:text-3xl font-extrabold uppercase tracking-tight leading-none mt-0.5 truncate">
                  {showroomCar.name}
                </h2>
              </div>
              <div className="text-right font-mono text-[10px] sm:text-xs text-[#eef2f5]/75 shrink-0">
                {!isBuilderMode && (
                  <div className="text-[#f59e0b] font-bold">
                    ODO {showroomOdoKm.toFixed(1)} km
                  </div>
                )}
                <span>Gira 3D</span>
              </div>
            </div>
          </div>

          {/* Car Specs + Paint + Transmission Switch */}
          <div className="p-3 sm:p-4 bg-[#0e141c] border-t border-white/10 space-y-2.5 shrink-0">
            <p className="text-[11px] sm:text-xs text-[#eef2f5]/75 leading-snug hidden sm:block">
              {showroomCar.description}
            </p>

            {/* Tuned Stat Bars */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1.5 sm:gap-3 text-xs">
              <div>
                <div className="flex justify-between text-[10px] sm:text-[11px] text-[#eef2f5]/65 mb-0.5">
                  <span>Vel. Máx</span>
                  <span className="font-mono font-bold text-[#eef2f5] tabular-nums">
                    {tunedStats.maxKmh}
                    {bonusKmh > 0 && <span className="text-[#4ade80] ml-0.5">+{bonusKmh}</span>}
                  </span>
                </div>
                <div className="h-1.5 rounded bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#f59e0b]"
                    style={{ width: `${Math.min(100, (tunedStats.maxKmh / 415) * 100)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[10px] sm:text-[11px] text-[#eef2f5]/65 mb-0.5">
                  <span>Aceler.</span>
                  <span className="font-mono font-bold text-[#eef2f5] tabular-nums">
                    {tunedStats.accel}
                    {bonusAccel > 0 && <span className="text-[#4ade80] ml-0.5">+{bonusAccel}</span>}
                  </span>
                </div>
                <div className="h-1.5 rounded bg-white/10 overflow-hidden">
                  <div className="h-full bg-[#22c55e]" style={{ width: `${tunedStats.accel}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[10px] sm:text-[11px] text-[#eef2f5]/65 mb-0.5">
                  <span>Manejo</span>
                  <span className="font-mono font-bold text-[#eef2f5] tabular-nums">
                    {tunedStats.handling}
                    {bonusHandling > 0 && (
                      <span className="text-[#4ade80] ml-0.5">+{bonusHandling}</span>
                    )}
                  </span>
                </div>
                <div className="h-1.5 rounded bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#38bdf8]"
                    style={{ width: `${tunedStats.handling}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[10px] sm:text-[11px] text-[#eef2f5]/65 mb-0.5">
                  <span>Nitro</span>
                  <span className="font-mono font-bold text-[#eef2f5] tabular-nums">
                    {tunedStats.nitroPower}
                    {bonusNitro > 0 && <span className="text-[#4ade80] ml-0.5">+{bonusNitro}</span>}
                  </span>
                </div>
                <div className="h-1.5 rounded bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#06b6d4]"
                    style={{ width: `${tunedStats.nitroPower}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Paint Swatches + Transmission Selector */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-1.5 overflow-x-auto racing-scroll py-0.5">
                <span className="text-[11px] text-[#eef2f5]/65 mr-0.5">Color:</span>
                {PAINT_SWATCHES.map((sw) => {
                  const active = activeColor.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() => handleSetColor(sw.hex)}
                      title={sw.name}
                      aria-label={`Color ${sw.name}`}
                      className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full border-2 transition-transform cursor-pointer shrink-0 ${
                        active ? 'border-[#f59e0b] scale-110' : 'border-white/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                <Cog className="w-3.5 h-3.5 text-[#f59e0b]" />
                <div className="flex items-center p-0.5 rounded-lg bg-[#090d11] border border-white/15">
                  <button
                    type="button"
                    onClick={() => handleSetTrans('auto')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      activeTrans === 'auto'
                        ? 'bg-[#38bdf8] text-[#090d11]'
                        : 'text-[#eef2f5]/70 hover:text-white'
                    }`}
                  >
                    Automático
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetTrans('manual')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      activeTrans === 'manual'
                        ? 'bg-[#f59e0b] text-[#090d11]'
                        : 'text-[#eef2f5]/70 hover:text-white'
                    }`}
                  >
                    Manual
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right: Garage / Store / Tuning / Cities & Tracks */}
        <section className="flex-1 flex flex-col min-h-0 bg-[#0b1016]">
          {/* Top Segmented Tabs + Sub-Filters (horizontally scrollable on narrow screens) */}
          <div className="flex flex-col gap-2 px-3 sm:px-5 py-2.5 border-b border-white/10 shrink-0">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#131b24] border border-white/10 overflow-x-auto racing-scroll">
              <button
                type="button"
                onClick={() => setRightTab('cars')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  rightTab === 'cars'
                    ? 'bg-[#f59e0b] text-[#090d11]'
                    : 'text-[#eef2f5]/75 hover:text-white'
                }`}
              >
                <Car className="w-3.5 h-3.5" />
                Mi Garaje ({ownedCars.length})
              </button>
              <button
                type="button"
                onClick={() => setRightTab('store')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  rightTab === 'store'
                    ? 'bg-[#22c55e] text-[#090d11]'
                    : 'text-[#eef2f5]/75 hover:text-white'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                Tienda ({RACING_CARS.length})
              </button>
              <button
                type="button"
                onClick={() => setRightTab('tuning')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  rightTab === 'tuning'
                    ? 'bg-[#f59e0b] text-[#090d11]'
                    : 'text-[#eef2f5]/75 hover:text-white'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                Taller
              </button>
              <button
                type="button"
                onClick={() => setRightTab('builder')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  rightTab === 'builder'
                    ? 'bg-[#38bdf8] text-[#090d11]'
                    : 'text-[#eef2f5]/75 hover:text-white'
                }`}
              >
                <Hammer className="w-3.5 h-3.5" />
                Crear Auto
              </button>
              <button
                type="button"
                onClick={() => setRightTab('tracks')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  rightTab === 'tracks'
                    ? 'bg-[#f59e0b] text-[#090d11]'
                    : 'text-[#eef2f5]/75 hover:text-white'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                Ciudades ({RACING_TRACKS.length})
              </button>
            </div>

            {rightTab === 'cars' && (
              <div className="flex items-center gap-1 overflow-x-auto racing-scroll">
                {(
                  [
                    ['all', 'Todos'],
                    ['auto', 'Automáticos'],
                    ['manual', 'Manuales'],
                    ['sport', 'Deportivos'],
                    ['offroad', 'Rally / 4x4'],
                  ] as const
                ).map(([fid, label]) => (
                  <button
                    key={fid}
                    type="button"
                    onClick={() => setCarFilter(fid)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      carFilter === fid
                        ? 'bg-white/15 text-white'
                        : 'text-[#eef2f5]/60 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {rightTab === 'store' && (
              <div className="flex items-center gap-1 overflow-x-auto racing-scroll">
                {(
                  [
                    ['all', 'Todo el Catálogo'],
                    ['real', 'Autos Reales (15)'],
                    ['unowned', 'Por Comprar'],
                    ['sport', 'Superdeportivos / GT'],
                    ['offroad', 'Rally / Muscle / 4x4'],
                    ['special', 'Motos / Especiales'],
                  ] as const
                ).map(([fid, label]) => (
                  <button
                    key={fid}
                    type="button"
                    onClick={() => setStoreFilter(fid)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      storeFilter === fid
                        ? 'bg-[#22c55e]/20 text-[#4ade80]'
                        : 'text-[#eef2f5]/60 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {rightTab === 'builder' && (
              <div className="flex items-center justify-between gap-2 text-xs text-[#38bdf8]">
                <span className="font-semibold">
                  Diseña chasis, motor, tracción, llantas y carrocería desde cero
                </span>
                <span className="font-mono font-bold text-[#f59e0b] whitespace-nowrap">
                  Costo: ${builderCost.toLocaleString('es-MX')}
                </span>
              </div>
            )}

            {rightTab === 'tracks' && (
              <div className="flex items-center gap-1 overflow-x-auto racing-scroll">
                {(
                  [
                    ['all', `Todas (${RACING_TRACKS.length})`],
                    [
                      'sprints',
                      `Calles A→B (${RACING_TRACKS.filter((t) => t.routeType === 'sprint').length})`,
                    ],
                    [
                      'cities',
                      `Ciudades (${
                        RACING_TRACKS.filter(
                          (t) =>
                            t.theme === 'city' ||
                            t.theme === 'metropolis' ||
                            t.theme === 'harbor' ||
                            t.theme === 'neon'
                        ).length
                      })`,
                    ],
                    [
                      'circuits',
                      `Circuitos (${RACING_TRACKS.filter((t) => t.routeType !== 'sprint').length})`,
                    ],
                  ] as const
                ).map(([fid, label]) => (
                  <button
                    key={fid}
                    type="button"
                    onClick={() => setTrackFilter(fid)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      trackFilter === fid
                        ? 'bg-white/15 text-white'
                        : 'text-[#eef2f5]/60 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {rightTab === 'tuning' && (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center p-0.5 rounded-lg bg-[#131b24] border border-white/10">
                  <button
                    type="button"
                    onClick={() => setTuningSubTab('aesthetics')}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap ${
                      tuningSubTab === 'aesthetics'
                        ? 'bg-[#38bdf8] text-[#090d11]'
                        : 'text-[#eef2f5]/70 hover:text-white'
                    }`}
                  >
                    <Paintbrush className="w-3 h-3" />
                    Estética 3D
                  </button>
                  <button
                    type="button"
                    onClick={() => setTuningSubTab('performance')}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap ${
                      tuningSubTab === 'performance'
                        ? 'bg-[#22c55e] text-[#090d11]'
                        : 'text-[#eef2f5]/70 hover:text-white'
                    }`}
                  >
                    <Flame className="w-3 h-3" />
                    Motor y Mecánica
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleResetTuning}
                  title="Restaurar configuración de fábrica"
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-xs text-[#eef2f5]/75 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">De Serie</span>
                </button>
              </div>
            )}
          </div>

          {/* Scrollable List */}
          <div className="flex-1 min-h-0 overflow-y-auto racing-scroll p-3 sm:p-5">
            {rightTab === 'cars' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredOwnedCars.map((car) => {
                    const selected = car.id === selectedCar.id;
                    const carTrans =
                      save.preferredTransByCar[car.id] ?? car.defaultTrans;
                    const odoKm = save.odometerKmByCar[car.id] ?? 0;

                    return (
                      <div
                        key={car.id}
                        onClick={() => handleSelectCar(car.id)}
                        className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#172230] border-[#f59e0b]'
                            : 'bg-[#101720] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#eef2f5]/60">
                              <span>
                                {car.category} · {car.gears}v ·{' '}
                                {carTrans === 'manual' ? 'Manual' : 'Auto'}
                              </span>
                              {car.isReal && (
                                <span className="px-1 py-0.5 rounded bg-[#22c55e]/15 text-[#4ade80] text-[9px] font-bold">
                                  REAL
                                </span>
                              )}
                              {car.isCustom && (
                                <span className="px-1 py-0.5 rounded bg-[#38bdf8]/15 text-[#38bdf8] text-[9px] font-bold">
                                  CUSTOM
                                </span>
                              )}
                            </div>
                            <div className="font-display text-xl font-bold uppercase tracking-tight text-[#eef2f5] truncate mt-0.5">
                              {car.name}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {car.isCustom && (
                              <button
                                type="button"
                                title="Eliminar auto personalizado"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteCustomCar(car.id);
                                }}
                                className="p-1 rounded bg-[#1c1114] hover:bg-[#2a171c] text-[#fca5a5] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <span
                              className={`font-mono text-xs font-bold flex items-center gap-1 ${
                                selected ? 'text-[#f59e0b]' : 'text-[#4ade80]'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                              {selected ? 'Listo' : 'Tuyo'}
                            </span>
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between text-xs font-mono text-[#eef2f5]/75 tabular-nums">
                          <span>{car.maxKmh} km/h</span>
                          <span>{car.hp ? `${car.hp} HP` : `Acel ${car.accel}`}</span>
                          <span className="text-[#f59e0b]">ODO {odoKm.toFixed(1)}km</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {ownedCars.length < RACING_CARS.length && (
                  <button
                    type="button"
                    onClick={() => setRightTab('store')}
                    className="w-full py-3 rounded-lg bg-[#101720] hover:bg-[#16202a] border border-dashed border-[#22c55e]/50 text-[#4ade80] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    Visitar Tienda de Autos ({RACING_CARS.length - ownedCars.length} más disponibles)
                  </button>
                )}
              </div>
            )}

            {rightTab === 'store' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredStoreCars.map((car) => {
                  const selected = car.id === selectedCar.id;
                  const unlocked =
                    save.unlockAllSandbox || save.unlockedCars.includes(car.id);
                  const canAfford = save.credits >= car.price;

                  return (
                    <div
                      key={car.id}
                      onClick={() => handleSelectCar(car.id)}
                      className={`p-3.5 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                        selected
                          ? 'bg-[#172230] border-[#22c55e]'
                          : 'bg-[#101720] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#eef2f5]/60">
                              <span>
                                {car.category} · {car.gears}v · {car.drivetrain ?? 'RWD'}
                              </span>
                              {car.isReal && (
                                <span className="px-1 py-0.5 rounded bg-[#22c55e]/15 text-[#4ade80] text-[9px] font-bold">
                                  REAL
                                </span>
                              )}
                            </div>
                            <div className="font-display text-xl font-bold uppercase tracking-tight text-[#eef2f5] truncate mt-0.5">
                              {car.name}
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-xs font-bold tabular-nums">
                            {unlocked ? (
                              <span className="text-[#4ade80] flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" />
                                En Garaje
                              </span>
                            ) : (
                              <span className="text-[#f59e0b]">
                                ${car.price.toLocaleString('es-MX')}
                              </span>
                            )}
                          </span>
                        </div>

                        <p className="mt-1.5 text-[11px] text-[#eef2f5]/65 leading-snug">
                          {car.description}
                        </p>

                        <div className="mt-2 flex items-center justify-between text-xs font-mono text-[#eef2f5]/80 tabular-nums">
                          <span>{car.maxKmh} km/h</span>
                          <span>{car.hp ? `${car.hp} HP` : `Acel ${car.accel}`}</span>
                          <span>Manejo {car.handling}</span>
                        </div>
                      </div>

                      {!unlocked ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleBuyCar(car.id, car.price);
                          }}
                          disabled={!canAfford}
                          className={`w-full py-2 rounded-md text-xs font-extrabold flex items-center justify-center gap-1.5 ${
                            canAfford
                              ? 'bg-[#22c55e] hover:bg-[#4ade80] text-[#090d11] cursor-pointer'
                              : 'bg-[#1a222d] text-[#94a3b8] cursor-not-allowed'
                          }`}
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          {canAfford
                            ? `Comprar por $${car.price.toLocaleString('es-MX')}`
                            : `Faltan $${(car.price - save.credits).toLocaleString('es-MX')}`}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectCar(car.id);
                            setRightTab('tuning');
                          }}
                          className="w-full py-1.5 rounded-md bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-xs font-bold text-[#eef2f5] cursor-pointer"
                        >
                          Personalizar en Taller
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {rightTab === 'tuning' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#121a24] border border-white/10 text-xs text-[#eef2f5]/80">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#f59e0b]" />
                    Modificando <strong className="text-white">{selectedCar.name}</strong> en vivo
                  </span>
                  <span className="font-mono text-[11px] text-[#38bdf8]">
                    {tuningSubTab === 'aesthetics' ? '8 Visuales' : '5 Mecánicos'}
                  </span>
                </div>

                {tuningSubTab === 'aesthetics' ? (
                  <div className="space-y-3">
                    {renderTuningGroup(
                      'Acabado de Pintura',
                      'finish',
                      PAINT_FINISH_OPTIONS,
                      activeTuning.finish,
                      (c, v) => ({ ...c, finish: v })
                    )}
                    {renderTuningGroup(
                      'Vinilos y Franjas',
                      'livery',
                      LIVERY_OPTIONS,
                      activeTuning.livery,
                      (c, v) => ({ ...c, livery: v })
                    )}
                    {renderTuningGroup(
                      'Kit de Carrocería y Ensanche',
                      'bodyKit',
                      BODYKIT_OPTIONS,
                      activeTuning.bodyKit,
                      (c, v) => ({ ...c, bodyKit: v })
                    )}
                    {renderTuningGroup(
                      'Alerón Trasero',
                      'spoiler',
                      SPOILER_OPTIONS,
                      activeTuning.spoiler,
                      (c, v) => ({ ...c, spoiler: v })
                    )}
                    {renderTuningGroup(
                      'Rines y Aleación',
                      'rims',
                      RIM_OPTIONS,
                      activeTuning.rims,
                      (c, v) => ({ ...c, rims: v })
                    )}
                    {renderTuningGroup(
                      'Luz Neón Inferior (Underglow)',
                      'neon',
                      NEON_OPTIONS,
                      activeTuning.neon,
                      (c, v) => ({ ...c, neon: v }),
                      true
                    )}
                    {renderTuningGroup(
                      'Polarizado de Cristales',
                      'tint',
                      TINT_OPTIONS,
                      activeTuning.tint,
                      (c, v) => ({ ...c, tint: v })
                    )}
                    {renderTuningGroup(
                      'Sistema de Escape',
                      'exhaust',
                      EXHAUST_OPTIONS,
                      activeTuning.exhaust,
                      (c, v) => ({ ...c, exhaust: v })
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {renderTuningGroup(
                      'Motor y Turbo / Intercooler',
                      'engine',
                      ENGINE_LEVELS,
                      activeTuning.engineLevel,
                      (c, v) => ({ ...c, engineLevel: v })
                    )}
                    {renderTuningGroup(
                      'Transmisión y Embrague',
                      'trans',
                      TRANS_LEVELS,
                      activeTuning.transLevel,
                      (c, v) => ({ ...c, transLevel: v })
                    )}
                    {renderTuningGroup(
                      'Suspensión y Altura del Chasis',
                      'suspension',
                      SUSPENSION_LEVELS,
                      activeTuning.suspensionLevel,
                      (c, v) => ({ ...c, suspensionLevel: v })
                    )}
                    {renderTuningGroup(
                      'Frenos y Pinzas Racing',
                      'brakes',
                      BRAKES_LEVELS,
                      activeTuning.brakesLevel,
                      (c, v) => ({ ...c, brakesLevel: v })
                    )}
                    {renderTuningGroup(
                      'Sistema Nitro N2O',
                      'nitro',
                      NITRO_LEVELS,
                      activeTuning.nitroLevel,
                      (c, v) => ({ ...c, nitroLevel: v })
                    )}
                  </div>
                )}
              </div>
            )}

            {rightTab === 'builder' && (
              <div className="space-y-3.5">
                {/* Nombre del Auto & Resumen */}
                <div className="p-3.5 rounded-lg bg-[#101720] border border-[#38bdf8]/40 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#38bdf8]">
                      1. Identidad del Proyecto
                    </span>
                    <span className="font-mono text-xs text-[#eef2f5]/75">
                      Peso: {(builderCarDef.mass * 1000).toFixed(0)} kg · {builderCarDef.hp} HP
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={28}
                    value={builderDraft.name}
                    onChange={(e) =>
                      setBuilderDraft((d) => ({ ...d, name: e.target.value }))
                    }
                    placeholder="Nombre de tu auto..."
                    className="w-full px-3 py-2 rounded-lg bg-[#090d11] border border-white/15 text-sm font-bold text-[#eef2f5] focus:outline-none focus:border-[#38bdf8]"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5 overflow-x-auto racing-scroll">
                      <span className="text-[11px] text-[#eef2f5]/70">Pintura:</span>
                      {PAINT_SWATCHES.map((sw) => (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() =>
                            setBuilderDraft((d) => ({ ...d, color: sw.hex }))
                          }
                          className={`w-6 h-6 rounded-full border-2 cursor-pointer shrink-0 ${
                            builderDraft.color === sw.hex
                              ? 'border-[#f59e0b] scale-110'
                              : 'border-white/25'
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setBuilderDraft((d) => ({
                            ...d,
                            defaultTrans: d.defaultTrans === 'manual' ? 'auto' : 'manual',
                          }))
                        }
                        className="px-2.5 py-1 rounded bg-[#16202a] border border-white/15 text-xs font-bold text-[#f59e0b] cursor-pointer"
                      >
                        Caja: {builderDraft.defaultTrans === 'manual' ? 'Manual' : 'Auto'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setBuilderDraft((d) => ({
                            ...d,
                            gears: d.gears === 6 ? 5 : 6,
                          }))
                        }
                        className="px-2.5 py-1 rounded bg-[#16202a] border border-white/15 text-xs font-bold text-[#38bdf8] cursor-pointer"
                      >
                        {builderDraft.gears} Vel.
                      </button>
                    </div>
                  </div>
                </div>

                {/* Chasis */}
                <div className="p-3.5 rounded-lg bg-[#101720] border border-white/10 space-y-2.5">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#f59e0b]">
                    2. Chasis y Carrocería
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {CHASSIS_SHAPES.map((ch) => {
                      const active = builderDraft.chassisShape === ch.id;
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() =>
                            setBuilderDraft((d) => ({ ...d, chassisShape: ch.id }))
                          }
                          className={`text-left p-2.5 rounded-lg border cursor-pointer ${
                            active
                              ? 'bg-[#172230] border-[#f59e0b]'
                              : 'bg-[#0b1016] border-white/10 hover:border-white/25'
                          }`}
                        >
                          <div className="flex justify-between gap-2 text-xs font-bold">
                            <span>{ch.label}</span>
                            <span className="font-mono text-[#f59e0b]">${ch.price}</span>
                          </div>
                          <div className="text-[11px] text-[#eef2f5]/60 mt-0.5">{ch.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Material del Chasis */}
                <div className="p-3.5 rounded-lg bg-[#101720] border border-white/10 space-y-2.5">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#f59e0b]">
                    3. Material del Chasis
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {CHASSIS_MATERIALS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          setBuilderDraft((d) => ({ ...d, chassisMaterial: m.id }))
                        }
                        className={`text-left p-2.5 rounded-lg border cursor-pointer ${
                          builderDraft.chassisMaterial === m.id
                            ? 'bg-[#172230] border-[#f59e0b]'
                            : 'bg-[#0b1016] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex justify-between text-xs font-bold">
                          <span>{m.label}</span>
                          <span className="font-mono text-[#f59e0b]">
                            {m.price === 0 ? 'Base' : `$${m.price}`}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#eef2f5]/60 mt-0.5">{m.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Motor */}
                <div className="p-3.5 rounded-lg bg-[#101720] border border-white/10 space-y-2.5">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#f59e0b]">
                    4. Bloque de Motor
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {CUSTOM_ENGINES.map((eng) => (
                      <button
                        key={eng.id}
                        type="button"
                        onClick={() =>
                          setBuilderDraft((d) => ({ ...d, engineType: eng.id }))
                        }
                        className={`text-left p-2.5 rounded-lg border cursor-pointer ${
                          builderDraft.engineType === eng.id
                            ? 'bg-[#172230] border-[#f59e0b]'
                            : 'bg-[#0b1016] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex justify-between gap-2 text-xs font-bold">
                          <span>{eng.label}</span>
                          <span className="font-mono text-[#f59e0b]">${eng.price}</span>
                        </div>
                        <div className="text-[11px] text-[#eef2f5]/60 mt-0.5">{eng.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tracción y Llantas */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-lg bg-[#101720] border border-white/10 space-y-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#f59e0b]">
                      5. Tracción
                    </span>
                    {DRIVETRAIN_OPTIONS.map((dr) => (
                      <button
                        key={dr.id}
                        type="button"
                        onClick={() =>
                          setBuilderDraft((d) => ({ ...d, drivetrain: dr.id }))
                        }
                        className={`w-full text-left p-2 rounded-lg border cursor-pointer ${
                          builderDraft.drivetrain === dr.id
                            ? 'bg-[#172230] border-[#f59e0b]'
                            : 'bg-[#0b1016] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex justify-between text-xs font-bold">
                          <span>{dr.label}</span>
                          <span className="font-mono text-[#f59e0b]">
                            {dr.price === 0 ? 'Base' : `$${dr.price}`}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#eef2f5]/60">{dr.desc}</div>
                      </button>
                    ))}
                  </div>

                  <div className="p-3.5 rounded-lg bg-[#101720] border border-white/10 space-y-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#f59e0b]">
                      6. Compuesto de Llantas
                    </span>
                    {TIRE_COMPOUNDS.map((tr) => (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() =>
                          setBuilderDraft((d) => ({ ...d, tireCompound: tr.id }))
                        }
                        className={`w-full text-left p-2 rounded-lg border cursor-pointer ${
                          builderDraft.tireCompound === tr.id
                            ? 'bg-[#172230] border-[#f59e0b]'
                            : 'bg-[#0b1016] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex justify-between text-xs font-bold">
                          <span>{tr.label}</span>
                          <span className="font-mono text-[#f59e0b]">
                            {tr.price === 0 ? 'Base' : `$${tr.price}`}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#eef2f5]/60">{tr.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Aerodinámica, Suspensión, Frenos & Rines */}
                <div className="p-3.5 rounded-lg bg-[#101720] border border-white/10 space-y-2.5">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#f59e0b]">
                    7. Suspensión, Frenos y Aerodinámica
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <label className="space-y-1">
                      <span className="text-[#eef2f5]/70 block">Suspensión</span>
                      <select
                        value={builderDraft.suspensionLevel}
                        onChange={(e) =>
                          setBuilderDraft((d) => ({
                            ...d,
                            suspensionLevel: Number(e.target.value) as 0 | 1 | 2,
                          }))
                        }
                        className="w-full bg-[#090d11] border border-white/15 rounded-lg px-2.5 py-2 font-semibold"
                      >
                        {SUSPENSION_LEVELS.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#eef2f5]/70 block">Frenos</span>
                      <select
                        value={builderDraft.brakesLevel}
                        onChange={(e) =>
                          setBuilderDraft((d) => ({
                            ...d,
                            brakesLevel: Number(e.target.value) as 0 | 1 | 2,
                          }))
                        }
                        className="w-full bg-[#090d11] border border-white/15 rounded-lg px-2.5 py-2 font-semibold"
                      >
                        {BRAKES_LEVELS.map((b) => (
                          <option key={b.value} value={b.value}>
                            {b.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#eef2f5]/70 block">Alerón</span>
                      <select
                        value={builderDraft.spoiler}
                        onChange={(e) =>
                          setBuilderDraft((d) => ({
                            ...d,
                            spoiler: e.target.value as CustomCarBlueprint['spoiler'],
                          }))
                        }
                        className="w-full bg-[#090d11] border border-white/15 rounded-lg px-2.5 py-2 font-semibold"
                      >
                        {SPOILER_OPTIONS.map((sp) => (
                          <option key={sp.value} value={sp.value}>
                            {sp.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#eef2f5]/70 block">Body Kit & Rines</span>
                      <div className="flex gap-1.5">
                        <select
                          value={builderDraft.bodyKit}
                          onChange={(e) =>
                            setBuilderDraft((d) => ({
                              ...d,
                              bodyKit: e.target.value as CustomCarBlueprint['bodyKit'],
                            }))
                          }
                          className="w-1/2 bg-[#090d11] border border-white/15 rounded-lg px-2 py-2 font-semibold"
                        >
                          {BODYKIT_OPTIONS.map((bk) => (
                            <option key={bk.value} value={bk.value}>
                              {bk.label}
                            </option>
                          ))}
                        </select>
                        <select
                          value={builderDraft.rims}
                          onChange={(e) =>
                            setBuilderDraft((d) => ({
                              ...d,
                              rims: e.target.value as CustomCarBlueprint['rims'],
                            }))
                          }
                          className="w-1/2 bg-[#090d11] border border-white/15 rounded-lg px-2 py-2 font-semibold"
                        >
                          {RIM_OPTIONS.map((rm) => (
                            <option key={rm.value} value={rm.value}>
                              {rm.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Build & Save Button */}
                <button
                  type="button"
                  onClick={handleBuildAndSaveCustomCar}
                  disabled={save.credits < builderCost}
                  className={`w-full py-3 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg ${
                    save.credits >= builderCost
                      ? 'bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#090d11] cursor-pointer'
                      : 'bg-[#1e293b] text-[#94a3b8] cursor-not-allowed'
                  }`}
                >
                  <Plus className="w-4 h-4" />
                  {builderCost === 0
                    ? 'Construir y Guardar Gratis en Mi Garaje'
                    : save.credits >= builderCost
                      ? `Construir y Guardar en Mi Garaje ($${builderCost.toLocaleString('es-MX')})`
                      : `Faltan $${(builderCost - save.credits).toLocaleString('es-MX')}`}
                </button>
              </div>
            )}

            {rightTab === 'tracks' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3">
                  {filteredTracks.map((tr) => {
                    const active = tr.id === selectedTrack.id;
                    const bestLap = save.bestLaps[tr.id];
                    const wins = save.wins[tr.id] ?? 0;
                    const isCity =
                      tr.theme === 'city' ||
                      tr.theme === 'metropolis' ||
                      tr.theme === 'harbor' ||
                      tr.theme === 'neon';

                    const isSprint = tr.routeType === 'sprint';

                    return (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() =>
                          onUpdateSave((prev) => ({ ...prev, selectedTrackId: tr.id }))
                        }
                        className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#172230] border-[#f59e0b]'
                            : 'bg-[#101720] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#f59e0b]">
                              {isCity && <Building2 className="w-3.5 h-3.5" />}
                              <span>
                                {tr.location} ·{' '}
                                {isSprint ? 'Ruta A→B' : `${tr.laps} vueltas`} · Dificultad{' '}
                                {tr.difficulty}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                                  isSprint
                                    ? 'bg-[#38bdf8]/20 text-[#38bdf8] border border-[#38bdf8]/40'
                                    : 'bg-white/10 text-[#eef2f5]/80 border border-white/15'
                                }`}
                              >
                                {isSprint ? 'Calle A→B' : 'Circuito'}
                              </span>
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-[#22c55e]/15 text-[#4ade80] border border-[#22c55e]/35">
                                Tráfico Real
                              </span>
                            </div>
                            <h3 className="font-display text-xl font-bold uppercase tracking-tight mt-0.5">
                              {tr.name}
                            </h3>
                          </div>
                          <div className="text-right font-mono text-xs tabular-nums">
                            <div className="text-[#f59e0b] font-bold">
                              1° Premio ${tr.prizeFirst.toLocaleString('es-MX')}
                            </div>
                            <div className="text-[#eef2f5]/60">
                              {isSprint ? 'Mejor tramo' : 'Mejor vuelta'}:{' '}
                              {formatRaceTime(bestLap)}
                            </div>
                          </div>
                        </div>
                        <p className="mt-1.5 text-xs text-[#eef2f5]/70">
                          {tr.description}
                        </p>
                        {wins > 0 && (
                          <div className="mt-2 flex items-center gap-1.5 text-xs text-[#4ade80] font-mono">
                            <Trophy className="w-3.5 h-3.5" />
                            <span>
                              {wins} victoria{wins > 1 ? 's' : ''} en este trazado
                            </span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Mode, Time & Weather Controls */}
                <div className="p-4 rounded-lg bg-[#101720] border border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-[#eef2f5]/80">
                      Modo de Juego
                    </span>
                    <div className="flex items-center p-0.5 rounded-lg bg-[#090d11] border border-white/15">
                      <button
                        type="button"
                        onClick={() => setRaceMode('race')}
                        className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                          raceMode === 'race'
                            ? 'bg-[#f59e0b] text-[#090d11]'
                            : 'text-[#eef2f5]/70 hover:text-white'
                        }`}
                      >
                        Carrera (6 Autos)
                      </button>
                      <button
                        type="button"
                        onClick={() => setRaceMode('time_trial')}
                        className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                          raceMode === 'time_trial'
                            ? 'bg-[#38bdf8] text-[#090d11]'
                            : 'text-[#eef2f5]/70 hover:text-white'
                        }`}
                      >
                        Contrarreloj
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-[#eef2f5]/80 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#f59e0b]" />
                      Horario
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      {TIME_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setTimeOfDay(opt.id)}
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                            timeOfDay === opt.id
                              ? 'bg-[#f59e0b] text-[#090d11]'
                              : 'bg-[#090d11] text-[#eef2f5]/70 hover:text-white border border-white/10'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-[#eef2f5]/80 flex items-center gap-1.5">
                      <Sun className="w-3.5 h-3.5 text-[#f59e0b]" />
                      Clima
                    </span>
                    <div className="flex items-center p-0.5 rounded-lg bg-[#090d11] border border-white/15">
                      <button
                        type="button"
                        onClick={() => setWeather('despejado')}
                        className={`flex items-center gap-1 px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                          weather === 'despejado'
                            ? 'bg-[#f59e0b] text-[#090d11]'
                            : 'text-[#eef2f5]/70 hover:text-white'
                        }`}
                      >
                        <Sun className="w-3.5 h-3.5" />
                        Despejado
                      </button>
                      <button
                        type="button"
                        onClick={() => setWeather('lluvia')}
                        className={`flex items-center gap-1 px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                          weather === 'lluvia'
                            ? 'bg-[#38bdf8] text-[#090d11]'
                            : 'text-[#eef2f5]/70 hover:text-white'
                        }`}
                      >
                        <CloudRain className="w-3.5 h-3.5" />
                        Lluvia
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sticky Bottom Race Launch Bar */}
          <div className="safe-x safe-bottom pt-2 border-t border-white/10 bg-[#0d131a] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="text-xs text-[#eef2f5]/75 min-w-0 flex-1 basis-[140px]">
              <div className="font-semibold text-[#eef2f5] truncate">
                {selectedCar.name} ·{' '}
                <span className="text-[#f59e0b]">
                  {activeTrans === 'manual' ? 'Manual' : 'Automático'}
                </span>
              </div>
              <div className="text-[11px] text-[#eef2f5]/60 truncate">
                {selectedTrack.name} ·{' '}
                {raceMode === 'race' ? 'Carrera 6 Autos' : 'Contrarreloj'}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 shrink-0 ml-auto">
              {rightTab !== 'tracks' && (
                <button
                  type="button"
                  onClick={() => setRightTab('tracks')}
                  className="px-3 py-2 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/15 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  Ciudades / Pistas
                </button>
              )}

              {isCarUnlocked ? (
                <button
                  type="button"
                  onClick={handleLaunch}
                  className="flex items-center gap-2 px-5 py-2 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d11] font-extrabold text-sm cursor-pointer whitespace-nowrap shadow-lg"
                >
                  <Play className="w-4 h-4 fill-current" />
                  ¡A Correr!
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleBuyCar()}
                  disabled={save.credits < selectedCar.price}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm whitespace-nowrap ${
                    save.credits >= selectedCar.price
                      ? 'bg-[#22c55e] hover:bg-[#4ade80] text-[#090d11] cursor-pointer'
                      : 'bg-[#1e293b] text-[#94a3b8] cursor-not-allowed'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4" />
                  {save.credits >= selectedCar.price
                    ? `Comprar $${selectedCar.price.toLocaleString('es-MX')}`
                    : `Faltan $${(selectedCar.price - save.credits).toLocaleString('es-MX')}`}
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
