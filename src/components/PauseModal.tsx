import {
  Car,
  Cog,
  Gamepad2,
  Maximize2,
  Minimize2,
  Play,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TransmissionMode } from '../game/racingTypes';

interface PauseModalProps {
  trackName: string;
  carName: string;
  trans: TransmissionMode;
  sfxEnabled: boolean;
  showTouchControls: boolean;
  isFullscreen: boolean;
  hasUpdate: boolean;
  onResume: () => void;
  onRestart: () => void;
  onToggleTrans: () => void;
  onToggleSound: () => void;
  onToggleTouch: () => void;
  onToggleFullscreen: () => void;
  onOpenLayoutEditor: () => void;
  onOpenUpdates: () => void;
  onExitToGarage: () => void;
}

export function PauseModal({
  trackName,
  carName,
  trans,
  sfxEnabled,
  showTouchControls,
  isFullscreen,
  hasUpdate,
  onResume,
  onRestart,
  onToggleTrans,
  onToggleSound,
  onToggleTouch,
  onToggleFullscreen,
  onOpenLayoutEditor,
  onOpenUpdates,
  onExitToGarage,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090d11]/82 safe-pad sm:p-4 overflow-y-auto racing-scroll">
      <div className="w-full max-w-md max-h-[calc(100dvh-1rem)] sm:max-h-[92dvh] flex flex-col rounded-xl bg-[#101720] border border-white/15 shadow-2xl overflow-hidden animate-race-fade-up">
        <div className="px-5 py-3.5 border-b border-white/10 bg-[#141d28] shrink-0">
          <div className="text-xs font-mono text-[#f59e0b] truncate">
            {trackName} · {carName}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight mt-0.5">
            Carrera en Pausa
          </h2>
        </div>

        <div className="p-4 sm:p-5 space-y-2.5 overflow-y-auto racing-scroll">
          <button
            type="button"
            onClick={onResume}
            className="w-full flex items-center justify-center gap-2 py-2.5 sm:py-3 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d11] font-extrabold text-sm cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Continuar Carrera
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-sm font-bold cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-[#f59e0b]" />
            Reiniciar Carrera
          </button>

          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              onClick={onToggleTrans}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#131b24] hover:bg-[#1a2532] border border-white/10 text-xs font-bold cursor-pointer"
            >
              <Cog className="w-4 h-4 text-[#f59e0b]" />
              Caja: {trans === 'manual' ? 'Manual' : 'Automática'}
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#131b24] hover:bg-[#1a2532] border border-white/10 text-xs font-bold cursor-pointer"
            >
              {sfxEnabled ? (
                <Volume2 className="w-4 h-4 text-[#4ade80]" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#ef4444]" />
              )}
              Audio: {sfxEnabled ? 'Activo' : 'Silencio'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleTouch}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#131b24] hover:bg-[#1a2532] border border-white/10 text-xs font-bold cursor-pointer"
            >
              <Gamepad2 className="w-4 h-4 text-[#38bdf8]" />
              Pedales: {showTouchControls ? 'Visibles' : 'Ocultos'}
            </button>

            <button
              type="button"
              onClick={onToggleFullscreen}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#131b24] hover:bg-[#1a2532] border border-white/10 text-xs font-bold cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4 text-[#f59e0b]" />
              ) : (
                <Maximize2 className="w-4 h-4 text-[#f59e0b]" />
              )}
              {isFullscreen ? 'Salir Pant. Grande' : 'Pantalla Grande'}
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenLayoutEditor}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-[#38bdf8]/40 text-[#38bdf8] text-xs font-bold cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Modificar Layout de la Interfaz
          </button>

          <button
            type="button"
            onClick={onOpenUpdates}
            className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border text-xs font-bold cursor-pointer ${
              hasUpdate
                ? 'bg-[#f59e0b]/20 hover:bg-[#f59e0b]/30 border-[#f59e0b]/60 text-[#fde68a]'
                : 'bg-[#16202a] hover:bg-[#1e2c3a] border-white/10 text-[#eef2f5]'
            }`}
          >
            <RefreshCw className="w-4 h-4 text-[#f59e0b]" />
            {hasUpdate ? 'Actualización disponible · Descargar' : 'Buscar actualización (GitHub)'}
          </button>

          <button
            type="button"
            onClick={onExitToGarage}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#1c1114] hover:bg-[#2a171c] border border-[#ef4444]/40 text-[#fca5a5] text-sm font-bold cursor-pointer mt-1"
          >
            <Car className="w-4 h-4" />
            Volver al Garaje
          </button>
        </div>
      </div>
    </div>
  );
}
