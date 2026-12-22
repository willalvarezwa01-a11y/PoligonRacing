import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { AppUpdateModal } from './components/AppUpdateModal';
import { GarageScreen } from './components/GarageScreen';
import { HudLayoutModal } from './components/HudLayoutModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PauseModal } from './components/PauseModal';
import { PitStopModal } from './components/PitStopModal';
import { RaceFinishModal } from './components/RaceFinishModal';
import { RaceHud } from './components/RaceHud';
import { TitleScreen } from './components/TitleScreen';
import {
  checkForAppUpdate,
  getActiveGithubRepo,
  UpdateReleaseInfo,
} from './game/appUpdater';
import { RacingAudio } from './game/racingAudio';
import {
  DEFAULT_CAR_TUNING,
  getAllCars,
  loadCareerSave,
  RACING_TRACKS,
  saveCareerSave,
} from './game/racingCatalog';
import { RacingEngine3D } from './game/racingEngine3d';
import {
  CareerSave,
  HudLayout,
  RaceHudSnapshot,
  RaceSetup,
} from './game/racingTypes';

type AppScreen = 'title' | 'garage' | 'race';

export default function App() {
  const [save, setSave] = useState<CareerSave>(() => loadCareerSave());
  const [screen, setScreen] = useState<AppScreen>('title');
  const [raceSetup, setRaceSetup] = useState<RaceSetup | null>(null);
  const [raceSessionKey, setRaceSessionKey] = useState(0);
  const [hud, setHud] = useState<RaceHudSnapshot | null>(null);
  const [paused, setPaused] = useState(false);
  const [garageLayoutOpen, setGarageLayoutOpen] = useState(false);
  const [editingRaceLayout, setEditingRaceLayout] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [radioLabel, setRadioLabel] = useState('Radio Apagada');
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [availableUpdate, setAvailableUpdate] = useState<UpdateReleaseInfo | null>(null);
  const [finishInfo, setFinishInfo] = useState<{
    prizeEarned: number;
    isNewRecord: boolean;
  } | null>(null);

  const raceMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RacingEngine3D | null>(null);
  const audioRef = useRef<RacingAudio | null>(null);
  const rewardClaimedRef = useRef(false);
  const committedTripKmRef = useRef(0);

  if (!audioRef.current) {
    audioRef.current = new RacingAudio();
  }

  useEffect(() => {
    setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0);
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Silent startup check for newer GitHub APK release (never interrupts offline play)
  useEffect(() => {
    const repo = getActiveGithubRepo();
    if (!repo || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      checkForAppUpdate(repo)
        .then((info) => {
          if (!cancelled && info.hasUpdate) {
            setAvailableUpdate(info);
          }
        })
        .catch(() => undefined);
    }, 1800);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        const el = document.documentElement as HTMLElement & {
          webkitRequestFullscreen?: () => Promise<void>;
        };
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      } else {
        const doc = document as Document & {
          webkitExitFullscreen?: () => Promise<void>;
        };
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      }
    } catch {
      // Ignore if iframe/browser restricts fullscreen API
    }
  }, []);

  const updateSave = useCallback((updater: (prev: CareerSave) => CareerSave) => {
    setSave((prev) => {
      const next = updater(prev);
      saveCareerSave(next);
      return next;
    });
  }, []);

  // Sync audio configuration
  useEffect(() => {
    audioRef.current?.configure({
      sfxEnabled: save.sfxEnabled,
      musicEnabled: save.musicEnabled,
      volume: save.volume,
    });
  }, [save.sfxEnabled, save.musicEnabled, save.volume]);

  useEffect(() => {
    return () => {
      audioRef.current?.dispose();
    };
  }, []);

  const allCars = useMemo(() => getAllCars(save.customCars), [save.customCars]);

  const selectedCar = useMemo(
    () => allCars.find((c) => c.id === save.selectedCarId) ?? allCars[0],
    [allCars, save.selectedCarId]
  );

  const selectedColor =
    save.selectedColors[selectedCar.id] ?? selectedCar.defaultColor;
  const selectedTuning =
    save.tuningByCar[selectedCar.id] ?? DEFAULT_CAR_TUNING;

  const commitOdometer = useCallback((): number => {
    const trip = engineRef.current?.getPlayerTripKm() ?? 0;
    const delta = trip - committedTripKmRef.current;
    if (delta > 0.005 && raceSetup) {
      committedTripKmRef.current = trip;
      const carId = raceSetup.carId;
      updateSave((prev) => ({
        ...prev,
        odometerKmByCar: {
          ...prev.odometerKmByCar,
          [carId]: Number(((prev.odometerKmByCar[carId] ?? 0) + delta).toFixed(2)),
        },
      }));
      return delta;
    }
    return 0;
  }, [raceSetup, updateSave]);

  const startRace = useCallback(
    (setup: RaceSetup) => {
      const committedDelta = commitOdometer();
      const sameCarContinuation = raceSetup && setup.carId === raceSetup.carId;
      const nextSetup: RaceSetup = sameCarContinuation
        ? {
            ...setup,
            initialOdometerKm: Number(
              (
                (save.odometerKmByCar[setup.carId] ??
                  setup.initialOdometerKm ??
                  0) + committedDelta
              ).toFixed(2)
            ),
          }
        : setup;

      audioRef.current?.unlock();
      committedTripKmRef.current = 0;
      setRaceSetup(nextSetup);
      setPaused(false);
      setEditingRaceLayout(false);
      setGarageLayoutOpen(false);
      setContextLost(false);
      setFinishInfo(null);
      rewardClaimedRef.current = false;
      setRaceSessionKey((k) => k + 1);
      setScreen('race');
    },
    [commitOdometer, raceSetup, save.odometerKmByCar]
  );

  const handleQuickRace = useCallback(() => {
    const car = allCars.find((c) => c.id === save.selectedCarId) ?? allCars[0];
    const color = save.selectedColors[car.id] ?? car.defaultColor;
    const tuning = save.tuningByCar[car.id] ?? DEFAULT_CAR_TUNING;
    const trans = save.preferredTransByCar[car.id] ?? car.defaultTrans;
    const track =
      RACING_TRACKS.find((t) => t.id === save.selectedTrackId) ?? RACING_TRACKS[0];

    startRace({
      carId: car.id,
      carDef: car,
      carColor: color,
      tuning,
      trans,
      trackId: track.id,
      mode: 'race',
      timeOfDay: 'auto',
      weather: 'despejado',
      initialOdometerKm: save.odometerKmByCar[car.id] ?? 0,
    });
  }, [allCars, save, startRace]);

  // Mount and run 3D Race Engine when in 'race' screen
  useEffect(() => {
    if (screen !== 'race' || !raceSetup) return;
    const el = raceMountRef.current;
    const audio = audioRef.current;
    if (!el || !audio) return;

    const engine = new RacingEngine3D(
      el,
      raceSetup,
      audio,
      (snap) => setHud(snap),
      () => setContextLost(true)
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      setHud(null);
    };
  }, [screen, raceSetup, raceSessionKey]);

  // Award credits & save best lap when race finishes
  useEffect(() => {
    if (!hud || hud.phase !== 'finished' || !raceSetup || rewardClaimedRef.current) {
      return;
    }
    rewardClaimedRef.current = true;
    const track =
      RACING_TRACKS.find((t) => t.id === raceSetup.trackId) ?? RACING_TRACKS[0];

    let prize = 350;
    if (raceSetup.mode === 'race') {
      if (hud.position === 1) prize = track.prizeFirst;
      else if (hud.position === 2) prize = track.prizeSecond;
      else if (hud.position === 3) prize = track.prizeThird;
      else prize = 350;
    } else {
      prize = 650;
    }

    const prevBest = save.bestLaps[track.id];
    const isNewRecord =
      hud.bestLapMs !== null &&
      (prevBest === undefined || hud.bestLapMs < prevBest);

    const trip = engineRef.current?.getPlayerTripKm() ?? 0;
    const tripDelta = Math.max(0, trip - committedTripKmRef.current);
    committedTripKmRef.current = trip;

    updateSave((prev) => {
      const nextBest = { ...prev.bestLaps };
      if (
        hud.bestLapMs !== null &&
        (nextBest[track.id] === undefined || hud.bestLapMs < nextBest[track.id])
      ) {
        nextBest[track.id] = hud.bestLapMs;
      }
      const nextWins = { ...prev.wins };
      const won = raceSetup.mode === 'race' && hud.position === 1;
      if (won) {
        nextWins[track.id] = (nextWins[track.id] ?? 0) + 1;
      }
      return {
        ...prev,
        credits: prev.credits + prize,
        bestLaps: nextBest,
        wins: nextWins,
        totalRaces: prev.totalRaces + 1,
        totalWins: prev.totalWins + (won ? 1 : 0),
        odometerKmByCar:
          tripDelta > 0.005
            ? {
                ...prev.odometerKmByCar,
                [raceSetup.carId]: Number(
                  ((prev.odometerKmByCar[raceSetup.carId] ?? 0) + tripDelta).toFixed(2)
                ),
              }
            : prev.odometerKmByCar,
      };
    });

    setFinishInfo({ prizeEarned: prize, isNewRecord });
  }, [hud, raceSetup, save.bestLaps, updateSave]);

  // Escape key toggles Pause during race (or exits HUD layout editor)
  useEffect(() => {
    if (screen !== 'race') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && hud?.phase !== 'finished' && !hud?.pitStopOpen) {
        if (editingRaceLayout) {
          setEditingRaceLayout(false);
          setPaused(false);
          engineRef.current?.setPaused(false);
          return;
        }
        setPaused((prev) => {
          const next = !prev;
          engineRef.current?.setPaused(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, hud?.phase, hud?.pitStopOpen, editingRaceLayout]);

  const showTouchControls =
    save.showTouchControls === 'always' ||
    (save.showTouchControls === 'auto' && isTouchDevice);

  const handleToggleTransInRace = () => {
    const next = engineRef.current?.toggleTransmission();
    if (next && raceSetup) {
      updateSave((prev) => ({
        ...prev,
        preferredTransByCar: {
          ...prev.preferredTransByCar,
          [raceSetup.carId]: next,
        },
      }));
    }
  };

  const handleCycleRadio = () => {
    const audio = audioRef.current;
    if (!audio) return;
    const name = audio.cycleStation();
    setRadioLabel(name);
  };

  const handleToggleTouch = () => {
    updateSave((prev) => ({
      ...prev,
      showTouchControls: showTouchControls ? 'off' : 'always',
    }));
  };

  const handleToggleSteerMode = () => {
    updateSave((prev) => ({
      ...prev,
      steerMode: prev.steerMode === 'wheel' ? 'buttons' : 'wheel',
    }));
  };

  const handleSaveHudLayout = useCallback(
    (nextLayout: HudLayout) => {
      updateSave((prev) => ({
        ...prev,
        hudLayout: nextLayout,
      }));
    },
    [updateSave]
  );

  const handleNextTrack = () => {
    if (!raceSetup) return;
    const curIdx = RACING_TRACKS.findIndex((t) => t.id === raceSetup.trackId);
    const nextTrack = RACING_TRACKS[(curIdx + 1) % RACING_TRACKS.length];
    updateSave((prev) => ({ ...prev, selectedTrackId: nextTrack.id }));
    startRace({ ...raceSetup, trackId: nextTrack.id });
  };

  const activeRaceCar = raceSetup
    ? raceSetup.carDef ??
      allCars.find((c) => c.id === raceSetup.carId) ??
      selectedCar
    : selectedCar;

  const activeRaceTrack = raceSetup
    ? RACING_TRACKS.find((t) => t.id === raceSetup.trackId) ?? RACING_TRACKS[0]
    : RACING_TRACKS[0];

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090d11]">
      {screen === 'title' && (
        <TitleScreen
          selectedCarId={selectedCar.id}
          carDef={selectedCar}
          selectedColor={selectedColor}
          tuning={selectedTuning}
          credits={save.credits}
          totalWins={save.totalWins}
          totalCars={allCars.length}
          totalTracks={RACING_TRACKS.length}
          isFullscreen={isFullscreen}
          hasUpdate={Boolean(availableUpdate)}
          onToggleFullscreen={toggleFullscreen}
          onOpenUpdates={() => setUpdateModalOpen(true)}
          onEnterGarage={() => setScreen('garage')}
          onQuickRace={handleQuickRace}
        />
      )}

      {screen === 'garage' && (
        <>
          <GarageScreen
            save={save}
            isFullscreen={isFullscreen}
            onToggleFullscreen={toggleFullscreen}
            onOpenLayoutEditor={() => setGarageLayoutOpen(true)}
            onUpdateSave={updateSave}
            onBack={() => setScreen('title')}
            onStartRace={(opts) =>
              startRace({
                carId: opts.carId,
                carDef: opts.carDef,
                carColor: opts.color,
                tuning: opts.tuning,
                trans: opts.trans,
                trackId: opts.trackId,
                mode: opts.mode,
                timeOfDay: opts.timeOfDay,
                weather: opts.weather,
                initialOdometerKm: save.odometerKmByCar[opts.carId] ?? 0,
              })
            }
          />
          {garageLayoutOpen && (
            <HudLayoutModal
              layout={save.hudLayout}
              onSave={(next) => {
                handleSaveHudLayout(next);
                setGarageLayoutOpen(false);
              }}
              onClose={() => setGarageLayoutOpen(false)}
            />
          )}
        </>
      )}

      {screen === 'race' && raceSetup && (
        <>
          <div ref={raceMountRef} className="w-full h-full" />

          {hud && (
            <RaceHud
              hud={hud}
              maxGears={activeRaceCar.gears}
              radioLabel={radioLabel}
              showTouchControls={showTouchControls}
              steerMode={save.steerMode}
              isFullscreen={isFullscreen}
              hudLayout={save.hudLayout}
              editingLayout={editingRaceLayout}
              onChangeEditingLayout={(editing) => {
                setEditingRaceLayout(editing);
                setPaused(editing);
                engineRef.current?.setPaused(editing);
              }}
              onSaveHudLayout={handleSaveHudLayout}
              onToggleTrans={handleToggleTransInRace}
              onSetGear={(g) => engineRef.current?.setGear(g)}
              onShiftUp={() => engineRef.current?.shiftUp()}
              onShiftDown={() => engineRef.current?.shiftDown()}
              onCycleCamera={() => engineRef.current?.cycleCamera()}
              onCycleRadio={handleCycleRadio}
              onToggleTouchControls={handleToggleTouch}
              onToggleSteerMode={handleToggleSteerMode}
              onToggleFullscreen={toggleFullscreen}
              onCallPitTow={() => engineRef.current?.callPitTow()}
              onOpenPause={() => {
                setEditingRaceLayout(false);
                setPaused(true);
                engineRef.current?.setPaused(true);
              }}
              onTouchInput={(partial) => engineRef.current?.setTouchInput(partial)}
            />
          )}

          {hud?.pitStopOpen && hud.phase === 'racing' && (
            <PitStopModal
              hud={hud}
              carName={activeRaceCar.name}
              onReplaceTire={(idx) => engineRef.current?.pitReplaceTire(idx)}
              onRefuel={(pct) => engineRef.current?.pitRefuel(pct)}
              onRepairBody={() => engineRef.current?.pitRepairBody()}
              onPlayWrench={(tighten) => engineRef.current?.pitPlayWrenchSound(tighten)}
              onPlayMount={(mount) => engineRef.current?.pitPlayMountSound(mount)}
              onPlayRefuel={() => engineRef.current?.pitPlayRefuelSound()}
              onClosePit={(durMs) => engineRef.current?.closePitStop(durMs)}
            />
          )}

          {paused && !editingRaceLayout && !hud?.pitStopOpen && hud?.phase !== 'finished' && (
            <PauseModal
              trackName={activeRaceTrack.name}
              carName={activeRaceCar.name}
              trans={hud?.trans ?? raceSetup.trans}
              sfxEnabled={save.sfxEnabled}
              showTouchControls={showTouchControls}
              isFullscreen={isFullscreen}
              hasUpdate={Boolean(availableUpdate)}
              onResume={() => {
                setPaused(false);
                engineRef.current?.setPaused(false);
              }}
              onRestart={() => startRace(raceSetup)}
              onToggleTrans={handleToggleTransInRace}
              onToggleSound={() =>
                updateSave((prev) => ({
                  ...prev,
                  sfxEnabled: !prev.sfxEnabled,
                  musicEnabled: !prev.sfxEnabled,
                }))
              }
              onToggleTouch={handleToggleTouch}
              onToggleFullscreen={toggleFullscreen}
              onOpenLayoutEditor={() => {
                setPaused(true);
                setEditingRaceLayout(true);
                engineRef.current?.setPaused(true);
              }}
              onOpenUpdates={() => setUpdateModalOpen(true)}
              onExitToGarage={() => {
                commitOdometer();
                setPaused(false);
                setEditingRaceLayout(false);
                setScreen('garage');
              }}
            />
          )}

          {hud?.phase === 'finished' && finishInfo && (
            <RaceFinishModal
              trackName={activeRaceTrack.name}
              mode={raceSetup.mode}
              position={hud.position}
              raceTimeMs={hud.raceTimeMs}
              bestLapMs={hud.bestLapMs}
              isNewRecord={finishInfo.isNewRecord}
              prizeEarned={finishInfo.prizeEarned}
              standings={hud.standings}
              onRetry={() => startRace(raceSetup)}
              onNextTrack={handleNextTrack}
              onBackToGarage={() => {
                commitOdometer();
                setEditingRaceLayout(false);
                setScreen('garage');
              }}
            />
          )}

          {contextLost && (
            <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#090d11]/95 p-6 text-center">
              <h2 className="font-display text-3xl font-extrabold uppercase text-[#f59e0b]">
                Contexto 3D Interrumpido
              </h2>
              <p className="text-sm text-[#eef2f5]/75 mt-2 max-w-sm">
                El navegador liberó temporalmente la memoria gráfica WebGL.
              </p>
              <button
                type="button"
                onClick={() => startRace(raceSetup)}
                className="mt-5 flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#f59e0b] text-[#090d11] font-bold text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Reanudar Carrera
              </button>
            </div>
          )}
        </>
      )}

      {updateModalOpen && (
        <AppUpdateModal
          initialRelease={availableUpdate}
          onReleaseFound={setAvailableUpdate}
          onClose={() => setUpdateModalOpen(false)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
