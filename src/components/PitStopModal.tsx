import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Disc,
  Flag,
  Fuel,
  Hammer,
  Wrench,
} from 'lucide-react';
import { RaceHudSnapshot } from '../game/racingTypes';

interface PitStopModalProps {
  hud: RaceHudSnapshot;
  carName: string;
  onReplaceTire: (wheelIdx: number) => void;
  onRefuel: (targetPct: number) => void;
  onRepairBody: () => void;
  onPlayWrench: (tighten: boolean) => void;
  onPlayMount: (mount: boolean) => void;
  onPlayRefuel: () => void;
  onClosePit: (pitDurationMs: number) => void;
}

type WheelStage = 'mounted_old' | 'dismounted' | 'mounted_new';

interface WheelWorkState {
  stage: WheelStage;
  bolts: [boolean, boolean, boolean, boolean, boolean]; // true = bolted tight
  done: boolean;
}

const WHEEL_NAMES = [
  'Delantera Izq. (DI)',
  'Delantera Der. (DD)',
  'Trasera Izq. (TI)',
  'Trasera Der. (TD)',
];

const WHEEL_SHORT = ['DI', 'DD', 'TI', 'TD'];

// 5 lug nut positions around center (50, 50) in SVG / percentage coords
const LUG_ANGLES = [0, 1, 2, 3, 4].map((i) => -Math.PI / 2 + (i * Math.PI * 2) / 5);

export function PitStopModal({
  hud,
  carName,
  onReplaceTire,
  onRefuel,
  onRepairBody,
  onPlayWrench,
  onPlayMount,
  onPlayRefuel,
  onClosePit,
}: PitStopModalProps) {
  const [pitElapsedMs, setPitElapsedMs] = useState(0);
  const startTimeRef = useRef(performance.now());
  const refuelIntervalRef = useRef<number | null>(null);
  const fuelRef = useRef(hud.fuelPct);
  fuelRef.current = hud.fuelPct;

  // Pick worst damaged wheel initially
  const initialWheel = useMemo(() => {
    let worstIdx = 0;
    let worstScore = 999;
    for (let i = 0; i < 4; i++) {
      const score = hud.puncturedTires[i] ? -1 : hud.tires[i];
      if (score < worstScore) {
        worstScore = score;
        worstIdx = i;
      }
    }
    return worstIdx;
  }, [hud.puncturedTires, hud.tires]);

  const [selectedWheel, setSelectedWheel] = useState<number>(initialWheel);
  const [wheels, setWheels] = useState<WheelWorkState[]>(() =>
    [0, 1, 2, 3].map((i) => ({
      stage: 'mounted_old',
      bolts: [true, true, true, true, true],
      done: !hud.puncturedTires[i] && hud.tires[i] >= 98,
    }))
  );

  // Live Pit Stopwatch
  useEffect(() => {
    startTimeRef.current = performance.now();
    const id = window.setInterval(() => {
      setPitElapsedMs(performance.now() - startTimeRef.current);
    }, 80);
    return () => {
      window.clearInterval(id);
      if (refuelIntervalRef.current !== null) {
        window.clearInterval(refuelIntervalRef.current);
      }
    };
  }, []);

  const currentWheel = wheels[selectedWheel];
  const curTireHealth = hud.tires[selectedWheel];
  const curPunctured = hud.puncturedTires[selectedWheel];

  const boltsTightCount = currentWheel.bolts.filter(Boolean).length;
  const boltsRemovedCount = 5 - boltsTightCount;

  const toggleLugNut = (boltIdx: number) => {
    setWheels((prev) => {
      const copy = [...prev];
      const w = { ...copy[selectedWheel], bolts: [...copy[selectedWheel].bolts] as WheelWorkState['bolts'] };

      if (w.stage === 'mounted_old') {
        if (!w.bolts[boltIdx]) return prev; // already removed
        w.bolts[boltIdx] = false;
        onPlayWrench(false);
        copy[selectedWheel] = w;
        return copy;
      }

      if (w.stage === 'mounted_new') {
        if (w.bolts[boltIdx]) return prev; // already torqued tight
        w.bolts[boltIdx] = true;
        onPlayWrench(true);
        const allTight = w.bolts.every(Boolean);
        if (allTight) {
          w.done = true;
          onReplaceTire(selectedWheel);
        }
        copy[selectedWheel] = w;
        return copy;
      }

      return prev;
    });
  };

  const handleDismount = () => {
    if (currentWheel.stage !== 'mounted_old' || boltsTightCount > 0) return;
    onPlayMount(false);
    setWheels((prev) => {
      const copy = [...prev];
      copy[selectedWheel] = { ...copy[selectedWheel], stage: 'dismounted' };
      return copy;
    });
  };

  const handleMountNew = () => {
    if (currentWheel.stage !== 'dismounted') return;
    onPlayMount(true);
    setWheels((prev) => {
      const copy = [...prev];
      copy[selectedWheel] = {
        stage: 'mounted_new',
        bolts: [false, false, false, false, false],
        done: false,
      };
      return copy;
    });
  };

  const handleCrewQuickSwap = () => {
    onPlayWrench(true);
    onPlayMount(true);
    setWheels((prev) => {
      const copy = [...prev];
      copy[selectedWheel] = {
        stage: 'mounted_new',
        bolts: [true, true, true, true, true],
        done: true,
      };
      return copy;
    });
    onReplaceTire(selectedWheel);
  };

  const startHoldRefuel = () => {
    if (refuelIntervalRef.current !== null) return;
    const step = () => {
      if (fuelRef.current >= 100) {
        stopHoldRefuel();
        return;
      }
      const next = Math.min(100, fuelRef.current + 6);
      onRefuel(next);
      onPlayRefuel();
    };
    step();
    refuelIntervalRef.current = window.setInterval(step, 130);
  };

  const stopHoldRefuel = () => {
    if (refuelIntervalRef.current !== null) {
      window.clearInterval(refuelIntervalRef.current);
      refuelIntervalRef.current = null;
    }
  };

  // Validate car is safe to leave pit bay (no wheel dismounted or loose lug nuts, and not totaled)
  const looseOrMissingWheelIdx = wheels.findIndex(
    (w) =>
      w.stage === 'dismounted' ||
      (w.stage === 'mounted_new' && !w.bolts.every(Boolean)) ||
      (w.stage === 'mounted_old' && w.bolts.some((b) => !b))
  );
  const canExit = looseOrMissingWheelIdx === -1 && !hud.totaled;

  const stepPrompt =
    currentWheel.stage === 'mounted_old'
      ? boltsTightCount > 0
        ? `Paso 1/4: Toca cada birlo para quitarlo (${boltsRemovedCount}/5 quitados)`
        : 'Paso 2/4: ¡Sin birlos! Presiona Desmontar Llanta'
      : currentWheel.stage === 'dismounted'
        ? 'Paso 3/4: Cubo libre. Presiona Montar Llanta Nueva'
        : boltsTightCount < 5
          ? `Paso 4/4: Toca cada birlo para apretar (${boltsTightCount}/5 apretados)`
          : '¡Llanta 100% instalada y apretada!';

  const damagedWheelsRemaining = [0, 1, 2, 3].filter(
    (i) => hud.puncturedTires[i] || hud.tires[i] < 65
  ).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090d11]/92 safe-pad sm:p-4 text-[#eef2f5]">
      <div className="w-full max-w-4xl max-h-[calc(100dvh-1rem)] sm:max-h-[95dvh] flex flex-col rounded-2xl bg-[#0e151d] border border-[#f59e0b]/45 shadow-2xl overflow-hidden">
        {/* Top Pit Header */}
        <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#121c26] border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Wrench className="w-5 h-5 text-[#f59e0b] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-2xl font-extrabold uppercase leading-none truncate">
                Boxes · Taller de Pits
              </h2>
              <p className="text-[11px] text-[#eef2f5]/65 truncate mt-0.5">
                {carName} · Tiempo en pits:{' '}
                <span className="font-mono font-bold text-[#f59e0b] tabular-nums">
                  {(pitElapsedMs / 1000).toFixed(1)}s
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!canExit && (
              <span className="hidden sm:inline text-[11px] font-mono text-[#fca5a5]">
                {hud.totaled
                  ? 'Repara el motor destruido para salir'
                  : `Termina la llanta ${WHEEL_SHORT[looseOrMissingWheelIdx]}`}
              </span>
            )}
            <button
              type="button"
              disabled={!canExit}
              onClick={() => onClosePit(pitElapsedMs)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap ${
                canExit
                  ? 'bg-[#22c55e] hover:bg-[#4ade80] text-[#052e16] cursor-pointer shadow-lg'
                  : 'bg-[#1e293b] text-[#eef2f5]/35 cursor-not-allowed'
              }`}
            >
              <Flag className="w-4 h-4" />
              Salir a Pista
            </button>
          </div>
        </header>

        {/* Scrollable Workshop Content */}
        <div className="flex-1 min-h-0 overflow-y-auto racing-scroll p-3 sm:p-4 grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4">
          {/* LEFT: Wheel Selector + Interactive Hub/Lug Nuts */}
          <section className="md:col-span-7 rounded-xl bg-[#0a0f15] border border-white/10 p-3 sm:p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base sm:text-lg font-extrabold uppercase text-[#f59e0b]">
                  Cambio de Llantas
                </h3>
                <p className="text-[11px] text-[#eef2f5]/65">
                  Quita los 5 birlos, desmonta la llanta, monta la nueva y aprieta los birlos.
                </p>
              </div>
              {damagedWheelsRemaining > 0 && (
                <span className="text-[11px] font-mono font-bold text-[#fca5a5]">
                  {damagedWheelsRemaining} dañada(s)
                </span>
              )}
            </div>

            {/* 4 Wheel Tabs */}
            <div className="grid grid-cols-4 gap-1.5">
              {[0, 1, 2, 3].map((idx) => {
                const isSel = selectedWheel === idx;
                const punc = hud.puncturedTires[idx];
                const hp = hud.tires[idx];
                const wState = wheels[idx];
                const inWork =
                  wState.stage === 'dismounted' ||
                  wState.bolts.some((b) => !b);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedWheel(idx)}
                    className={`p-2 rounded-lg border text-center cursor-pointer transition-colors ${
                      isSel
                        ? 'bg-[#172330] border-[#f59e0b] text-[#eef2f5]'
                        : 'bg-[#0e151d] border-white/10 hover:border-white/25 text-[#eef2f5]/80'
                    }`}
                  >
                    <div className="text-[11px] font-mono font-extrabold">
                      {WHEEL_SHORT[idx]}
                    </div>
                    <div
                      className={`text-xs font-mono font-bold tabular-nums mt-0.5 ${
                        inWork
                          ? 'text-[#38bdf8]'
                          : punc
                            ? 'text-[#ef4444]'
                            : hp < 45
                              ? 'text-[#f59e0b]'
                              : 'text-[#4ade80]'
                      }`}
                    >
                      {wState.stage === 'dismounted'
                        ? 'SIN R'
                        : punc
                          ? 'PONCH!'
                          : `${hp}%`}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Interactive Tire & 5 Lug Nuts Workspace */}
            <div className="rounded-xl bg-[#111922] border border-white/10 p-3 flex flex-col sm:flex-row items-center gap-4">
              {/* Interactive Wheel / Brake Rotor + 5 Lug Nuts */}
              <div className="relative w-40 h-40 sm:w-52 sm:h-52 shrink-0 flex items-center justify-center select-none">
                {currentWheel.stage === 'dismounted' ? (
                  /* Exposed Brake Rotor, Caliper & 5 Naked Studs */
                  <button
                    type="button"
                    onClick={handleMountNew}
                    className="relative w-36 h-36 sm:w-40 sm:h-40 rounded-full bg-[#1e293b] border-4 border-dashed border-[#38bdf8] flex items-center justify-center cursor-pointer hover:bg-[#243447] transition-colors"
                    title="Clic para montar llanta nueva"
                  >
                    {/* Brake Caliper */}
                    <div className="absolute -right-2 top-1/2 -translate-y-1/2 w-7 h-16 rounded-r-lg bg-[#dc2626] border border-[#fca5a5]/40 shadow" />
                    {/* Hub */}
                    <div className="w-18 h-18 rounded-full bg-[#334155] border-2 border-[#64748b] flex items-center justify-center">
                      <Disc className="w-6 h-6 text-[#94a3b8]" />
                    </div>
                    {/* 5 bare studs */}
                    {LUG_ANGLES.map((ang, bi) => {
                      const rx = 50 + Math.cos(ang) * 20;
                      const ry = 50 + Math.sin(ang) * 20;
                      return (
                        <span
                          key={bi}
                          style={{ left: `${rx}%`, top: `${ry}%` }}
                          className="absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#94a3b8] border border-black"
                        />
                      );
                    })}
                  </button>
                ) : (
                  /* Mounted Tire + Rim + 5 Interactive Lug Nuts */
                  <div
                    className={`relative w-38 h-38 sm:w-46 sm:h-46 rounded-full flex items-center justify-center shadow-2xl ${
                      currentWheel.stage === 'mounted_old' && curPunctured
                        ? 'bg-[#1a1515] ring-4 ring-[#ef4444]/60'
                        : currentWheel.stage === 'mounted_new'
                          ? 'bg-[#111317] ring-4 ring-[#22c55e]/60'
                          : 'bg-[#14171c] ring-2 ring-white/15'
                    }`}
                  >
                    {/* Rubber Tread outer ring */}
                    <div className="w-30 h-30 sm:w-34 sm:h-34 rounded-full bg-[#1e293b] border-[9px] sm:border-[10px] border-[#0b0e12] flex items-center justify-center relative">
                      {/* Spokes */}
                      <div className="absolute inset-2 rounded-full border-2 border-[#475569]/70 pointer-events-none" />
                      <div className="w-20 h-20 rounded-full bg-[#0f172a] border border-[#64748b]/60 flex items-center justify-center">
                        <span className="text-[10px] font-mono font-bold text-[#f59e0b]">
                          {currentWheel.stage === 'mounted_new' ? 'NUEVA' : `${curTireHealth}%`}
                        </span>
                      </div>

                      {/* 5 Interactive Lug Nuts (Birlos) */}
                      {LUG_ANGLES.map((ang, bi) => {
                        const isTight = currentWheel.bolts[bi];
                        const rx = 50 + Math.cos(ang) * 28;
                        const ry = 50 + Math.sin(ang) * 28;
                        const canTap =
                          (currentWheel.stage === 'mounted_old' && isTight) ||
                          (currentWheel.stage === 'mounted_new' && !isTight);
                        return (
                          <button
                            key={bi}
                            type="button"
                            onClick={() => toggleLugNut(bi)}
                            disabled={!canTap}
                            style={{ left: `${rx}%`, top: `${ry}%` }}
                            aria-label={`Birlo ${bi + 1}`}
                            className={`absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center font-mono text-[10px] font-black transition-transform ${
                              canTap
                                ? 'cursor-pointer hover:scale-110 active:scale-90'
                                : 'cursor-default'
                            } ${
                              currentWheel.stage === 'mounted_old'
                                ? isTight
                                  ? 'bg-[#f59e0b] text-[#090d11] border-2 border-[#fef08a] shadow-md'
                                  : 'bg-[#090d11]/70 text-[#94a3b8]/45 border border-dashed border-white/25'
                                : isTight
                                  ? 'bg-[#22c55e] text-[#052e16] border-2 border-[#bbf7d0] shadow-md'
                                  : 'bg-[#38bdf8] text-[#082f49] border-2 border-[#bae6fd] animate-pulse shadow-md'
                            }`}
                          >
                            {isTight ? '⬢' : '○'}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column inside Wheel Area: Instructions + Action Buttons */}
              <div className="flex-1 w-full space-y-2.5 text-center sm:text-left">
                <div className="text-xs font-mono font-bold text-[#eef2f5]">
                  {WHEEL_NAMES[selectedWheel]}
                </div>
                <div className="text-xs font-semibold text-[#38bdf8] bg-[#0c141d] border border-[#38bdf8]/30 rounded-lg px-3 py-2">
                  {stepPrompt}
                </div>

                {/* Progress dots 1..4 */}
                <div className="grid grid-cols-4 gap-1 text-[10px] font-mono">
                  <div className={`py-1 px-1.5 rounded text-center ${boltsRemovedCount === 5 || currentWheel.stage !== 'mounted_old' ? 'bg-[#22c55e]/20 text-[#4ade80]' : 'bg-[#f59e0b]/20 text-[#f59e0b]'}`}>
                    1. Quitar
                  </div>
                  <div className={`py-1 px-1.5 rounded text-center ${currentWheel.stage !== 'mounted_old' ? 'bg-[#22c55e]/20 text-[#4ade80]' : 'bg-white/5 text-[#eef2f5]/50'}`}>
                    2. Sacar
                  </div>
                  <div className={`py-1 px-1.5 rounded text-center ${currentWheel.stage === 'mounted_new' ? 'bg-[#22c55e]/20 text-[#4ade80]' : 'bg-white/5 text-[#eef2f5]/50'}`}>
                    3. Montar
                  </div>
                  <div className={`py-1 px-1.5 rounded text-center ${currentWheel.stage === 'mounted_new' && boltsTightCount === 5 ? 'bg-[#22c55e]/20 text-[#4ade80]' : 'bg-white/5 text-[#eef2f5]/50'}`}>
                    4. Apretar
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1 justify-center sm:justify-start">
                  {currentWheel.stage === 'mounted_old' && (
                    <button
                      type="button"
                      disabled={boltsTightCount > 0}
                      onClick={handleDismount}
                      className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-colors ${
                        boltsTightCount === 0
                          ? 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d11] cursor-pointer shadow'
                          : 'bg-[#1e293b] text-[#eef2f5]/35 cursor-not-allowed'
                      }`}
                    >
                      Desmontar Llanta ({boltsRemovedCount}/5 birlos)
                    </button>
                  )}

                  {currentWheel.stage === 'dismounted' && (
                    <button
                      type="button"
                      onClick={handleMountNew}
                      className="px-4 py-2.5 rounded-lg bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#082f49] text-xs font-extrabold cursor-pointer shadow"
                    >
                      Montar Llanta Nueva (100%)
                    </button>
                  )}

                  {currentWheel.stage === 'mounted_new' && boltsTightCount === 5 && (
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#4ade80]">
                      <CheckCircle2 className="w-4 h-4" />
                      Llanta cambiada con éxito
                    </div>
                  )}

                  {!(currentWheel.stage === 'mounted_new' && boltsTightCount === 5) && (
                    <button
                      type="button"
                      onClick={handleCrewQuickSwap}
                      className="px-3 py-2 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/15 text-[11px] font-semibold text-[#eef2f5]/85 cursor-pointer"
                    >
                      Asistencia Mecánico
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* RIGHT: Fuel Pump & Chassis Dent Repair */}
          <section className="md:col-span-5 flex flex-col gap-3">
            {/* Fuel Station */}
            <div className="rounded-xl bg-[#0a0f15] border border-white/10 p-3 sm:p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base sm:text-lg font-extrabold uppercase text-[#22c55e] flex items-center gap-1.5">
                  <Fuel className="w-4 h-4" />
                  Bomba de Gasolina
                </h3>
                <span className="font-mono text-xs font-bold tabular-nums text-[#eef2f5]">
                  {hud.fuelLiters} L · {hud.fuelPct}%
                </span>
              </div>

              <div className="h-3 rounded-full bg-[#16202a] overflow-hidden border border-white/10">
                <div
                  className={`h-full transition-[width] duration-75 ${
                    hud.fuelPct < 20
                      ? 'bg-[#ef4444]'
                      : hud.fuelPct < 50
                        ? 'bg-[#f59e0b]'
                        : 'bg-[#22c55e]'
                  }`}
                  style={{ width: `${hud.fuelPct}%` }}
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={hud.fuelPct >= 100}
                  onPointerDown={startHoldRefuel}
                  onPointerUp={stopHoldRefuel}
                  onPointerLeave={stopHoldRefuel}
                  onPointerCancel={stopHoldRefuel}
                  className={`flex-1 py-2.5 px-3 rounded-lg text-xs font-extrabold touch-none ${
                    hud.fuelPct >= 100
                      ? 'bg-[#052e16] text-[#86efac] cursor-default'
                      : 'bg-[#22c55e] hover:bg-[#4ade80] text-[#052e16] cursor-pointer active:scale-[0.98]'
                  }`}
                >
                  {hud.fuelPct >= 100 ? 'Tanque Lleno (100%)' : 'Mantener para Cargar'}
                </button>
                {hud.fuelPct < 100 && (
                  <button
                    type="button"
                    onClick={() => {
                      onPlayRefuel();
                      onRefuel(100);
                    }}
                    className="px-3 py-2.5 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/15 text-xs font-bold cursor-pointer"
                  >
                    Llenar
                  </button>
                )}
              </div>
            </div>

            {/* Chassis & Dent Repair Station */}
            <div className="rounded-xl bg-[#0a0f15] border border-white/10 p-3 sm:p-4 space-y-2.5 flex-1">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base sm:text-lg font-extrabold uppercase text-[#f59e0b] flex items-center gap-1.5">
                  <Hammer className="w-4 h-4" />
                  Abolladuras y Motor
                </h3>
                <span
                  className={`font-mono text-xs font-bold tabular-nums ${
                    hud.bodyHealth <= 0
                      ? 'text-[#ef4444]'
                      : hud.bodyHealth < 60
                        ? 'text-[#f59e0b]'
                        : 'text-[#4ade80]'
                  }`}
                >
                  Chasis {hud.bodyHealth}%
                </span>
              </div>

              {hud.totaled && (
                <div className="flex items-center gap-2 p-2 rounded-lg bg-[#7f1d1d]/80 border border-[#ef4444] text-xs font-bold text-[#fecaca]">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Auto destruido: repara el chasis y motor para volver a pista.</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono tabular-nums">
                {(
                  [
                    ['Frontal', hud.zoneDamage.front],
                    ['Trasero', hud.zoneDamage.rear],
                    ['Izquierdo', hud.zoneDamage.left],
                    ['Derecho', hud.zoneDamage.right],
                  ] as const
                ).map(([label, dmg]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#111922] border border-white/10"
                  >
                    <span className="text-[#eef2f5]/70">{label}</span>
                    <span
                      className={
                        dmg > 55
                          ? 'text-[#ef4444] font-bold'
                          : dmg > 20
                            ? 'text-[#f59e0b] font-bold'
                            : 'text-[#4ade80]'
                      }
                    >
                      {dmg > 0 ? `-${dmg}%` : 'OK'}
                    </span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={hud.bodyHealth >= 100}
                onClick={onRepairBody}
                className={`w-full py-2.5 px-3 rounded-lg text-xs font-extrabold transition-colors ${
                  hud.bodyHealth >= 100
                    ? 'bg-[#052e16] text-[#86efac] cursor-default'
                    : 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d11] cursor-pointer shadow'
                }`}
              >
                {hud.bodyHealth >= 100
                  ? 'Carrocería y Motor al 100%'
                  : 'Enderezar Abolladuras y Reparar Motor'}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
