import { Car, Gauge, Maximize2, Minimize2, Play, RefreshCw, Trophy, Users } from 'lucide-react';
import { CarDef, CarTuning } from '../game/racingTypes';
import { PWAInstallButton } from './PWAInstallButton';
import { Showroom3DCanvas } from './Showroom3DCanvas';

interface TitleScreenProps {
  selectedCarId: string;
  carDef?: CarDef;
  selectedColor: string;
  tuning?: CarTuning;
  credits: number;
  totalWins: number;
  totalCars: number;
  totalTracks: number;
  isFullscreen: boolean;
  hasUpdate: boolean;
  onToggleFullscreen: () => void;
  onOpenUpdates: () => void;
  onEnterGarage: () => void;
  onQuickRace: () => void;
  onOpenOnline: () => void;
}

export function TitleScreen({
  selectedCarId,
  carDef,
  selectedColor,
  tuning,
  credits,
  totalWins,
  totalCars,
  totalTracks,
  isFullscreen,
  hasUpdate,
  onToggleFullscreen,
  onOpenUpdates,
  onEnterGarage,
  onQuickRace,
  onOpenOnline,
}: TitleScreenProps) {
  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090d11]">
      {/* Live 3D Showroom Backdrop */}
      <div className="absolute inset-0">
        <Showroom3DCanvas
          carId={selectedCarId}
          carDef={carDef}
          colorHex={selectedColor}
          tuning={tuning}
          interactive={false}
          cameraOffset={[4.6, 1.85, 5.2]}
        />
      </div>

      {/* Measured contrast scrim so foreground typography stays razor sharp */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#090d11]/95 via-[#090d11]/65 to-transparent pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#090d11]/90 via-transparent to-[#090d11]/70 pointer-events-none" />

      {/* Content overlay — scrollable on short landscape phones */}
      <div className="relative z-10 h-full flex flex-col justify-between safe-pad sm:px-10 sm:py-7 md:px-16 md:py-10 overflow-y-auto racing-scroll gap-3 sm:gap-4 [@media(max-height:460px)]:gap-2">
        {/* Quiet top bar */}
        <header className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 border-b border-white/10 pb-2.5 shrink-0">
          <div className="flex items-center gap-2 text-xs tracking-[0.2em] uppercase text-[#eef2f5]/90 font-semibold whitespace-nowrap">
            <img
              src="/pwa-192x192.png"
              alt="Poligon Racing"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-md border border-white/15 object-cover shadow"
            />
            <span>Poligon Racing</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-4 text-xs font-mono tabular-nums text-[#eef2f5]/80">
            <span className="flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-[#f59e0b]" />
              {totalWins} victorias
            </span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="text-[#f59e0b] font-bold">${credits.toLocaleString('es-MX')}</span>
            <button
              type="button"
              onClick={onOpenUpdates}
              title={hasUpdate ? 'Nueva actualización disponible' : 'Buscar actualizaciones'}
              aria-label="Actualizaciones"
              className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-sans font-semibold cursor-pointer ${
                hasUpdate
                  ? 'bg-[#f59e0b]/20 hover:bg-[#f59e0b]/30 border-[#f59e0b]/60 text-[#fde68a]'
                  : 'bg-[#16202a] hover:bg-[#1e2c3a] border-white/10 text-[#eef2f5]'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#f59e0b]" />
              <span className="hidden sm:inline">
                {hasUpdate ? 'Actualizar' : 'Versión'}
              </span>
              {hasUpdate && (
                <span className="w-2 h-2 rounded-full bg-[#f59e0b] animate-pulse" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla grande'}
              aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla grande'}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-xs font-sans font-semibold text-[#eef2f5] cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5 text-[#f59e0b]" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 text-[#f59e0b]" />
              )}
              <span className="hidden sm:inline">
                {isFullscreen ? 'Salir' : 'Pantalla Grande'}
              </span>
            </button>
          </div>
        </header>

        {/* Main Hero */}
        <div className="my-auto py-2 sm:py-4 max-w-xl animate-race-fade-up shrink-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs font-mono text-[#f59e0b] mb-2">
            <span>{totalCars} AUTOS 3D</span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span>{totalTracks} PISTAS Y CIUDADES</span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span>AUTO / MANUAL</span>
          </div>

          <h1
            className="font-display font-extrabold leading-[0.88] tracking-tight text-[#eef2f5] uppercase"
            style={{ fontSize: 'clamp(2rem, min(10vw, 13dvh), 6.2rem)' }}
          >
            Poligon
            <br />
            <span className="text-[#f59e0b]">Racing</span>
          </h1>

          <p className="mt-2.5 sm:mt-4 text-xs sm:text-base leading-relaxed text-[#eef2f5]/80 max-w-md">
            Compra y modifica {totalCars} vehículos en el taller, corre en ciudades, puertos y circuitos, y personaliza el layout de toda tu interfaz.
          </p>

          <div className="mt-4 sm:mt-6 flex flex-wrap items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onQuickRace}
              className="flex items-center gap-2 bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d11] font-extrabold text-xs sm:text-sm px-5 py-2.5 sm:px-6 sm:py-3 rounded-lg transition-colors cursor-pointer whitespace-nowrap shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              Carrera Rápida
            </button>

            <button
              type="button"
              onClick={onOpenOnline}
              className="flex items-center gap-2 bg-[#0b2a3c] hover:bg-[#113d57] text-[#e0f2fe] border border-[#38bdf8]/60 font-extrabold text-xs sm:text-sm px-4 py-2.5 sm:px-5 sm:py-3 rounded-lg transition-colors cursor-pointer whitespace-nowrap shadow-lg"
            >
              <Users className="w-4 h-4 text-[#38bdf8]" />
              Online y Marcadores
            </button>

            <button
              type="button"
              onClick={onEnterGarage}
              className="flex items-center gap-2 bg-[#16202a] hover:bg-[#1e2c3a] text-[#eef2f5] border border-white/15 font-bold text-xs sm:text-sm px-4 py-2.5 sm:px-5 sm:py-3 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Car className="w-4 h-4 text-[#f59e0b]" />
              Garaje, Tienda y Pistas
            </button>

            <PWAInstallButton variant="hero" />
          </div>
        </div>

        {/* Bottom quick controls guide */}
        <footer className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] sm:text-xs text-[#eef2f5]/65 border-t border-white/10 pt-2.5 shrink-0">
          <span className="flex items-center gap-1.5">
            <Gauge className="w-3.5 h-3.5 text-[#f59e0b]" />
            <strong className="font-mono text-[#eef2f5]">WASD / Flechas</strong> Conducir
          </span>
          <span><strong className="font-mono text-[#eef2f5]">T</strong> Auto / Manual</span>
          <span><strong className="font-mono text-[#eef2f5]">E / Q</strong> Marchas</span>
          <span><strong className="font-mono text-[#eef2f5]">Espacio</strong> Drift</span>
          <span><strong className="font-mono text-[#eef2f5]">Shift</strong> Nitro</span>
          <span><strong className="font-mono text-[#eef2f5]">C</strong> Cámara</span>
        </footer>
      </div>
    </div>
  );
}
