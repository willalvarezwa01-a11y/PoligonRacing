import { ArrowRight, Car, RotateCcw, Trophy, Users } from 'lucide-react';
import { formatRaceTime } from '../game/racingCatalog';
import {
  OnlineMatchResultEntry,
  RaceMode,
  RacerHudEntry,
} from '../game/racingTypes';

interface RaceFinishModalProps {
  trackName: string;
  mode: RaceMode;
  position: number;
  raceTimeMs: number;
  bestLapMs: number | null;
  isNewRecord: boolean;
  prizeEarned: number;
  standings: RacerHudEntry[];
  isOnline?: boolean;
  isHost?: boolean;
  localPlayerId?: string | null;
  onlineResults?: OnlineMatchResultEntry[];
  onReturnToLobby?: () => void;
  onOpenLeaderboard?: () => void;
  onRetry: () => void;
  onNextTrack: () => void;
  onBackToGarage: () => void;
}

export function RaceFinishModal({
  trackName,
  mode,
  position,
  raceTimeMs,
  bestLapMs,
  isNewRecord,
  prizeEarned,
  standings,
  isOnline = false,
  isHost = false,
  localPlayerId = null,
  onlineResults,
  onReturnToLobby,
  onOpenLeaderboard,
  onRetry,
  onNextTrack,
  onBackToGarage,
}: RaceFinishModalProps) {
  const onlineWinner =
    isOnline && onlineResults ? onlineResults.find((r) => r.finished && r.position === 1) : null;
  const effectivePos =
    isOnline && onlineResults && localPlayerId
      ? onlineResults.find((r) => r.playerId === localPlayerId && r.finished)?.position ?? position
      : position;
  const isPodium = effectivePos <= 3;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090d11]/86 safe-pad sm:p-4 overflow-y-auto racing-scroll">
      <div className="w-full max-w-lg max-h-[calc(100dvh-1rem)] sm:max-h-[92dvh] flex flex-col rounded-xl bg-[#101720] border border-white/15 shadow-2xl overflow-hidden animate-race-fade-up">
        <div className="px-5 py-4 border-b border-white/10 bg-[#141d28] flex items-center justify-between gap-4 shrink-0">
          <div>
            <div className="text-xs font-mono text-[#f59e0b]">
              {trackName} · {isOnline ? 'Carrera Online' : mode === 'race' ? 'Carrera' : 'Contrarreloj'}
            </div>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold uppercase tracking-tight mt-0.5">
              {onlineWinner
                ? `¡Ganó ${onlineWinner.name}!`
                : mode === 'time_trial'
                  ? 'Contrarreloj Completado'
                  : effectivePos === 1
                    ? '¡Victoria en Meta!'
                    : `${effectivePos}° Lugar Final`}
            </h2>
          </div>

          <div
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl flex items-center justify-center border shrink-0 ${
              isPodium
                ? 'bg-[#f59e0b]/15 border-[#f59e0b] text-[#f59e0b]'
                : 'bg-white/5 border-white/15 text-[#eef2f5]/70'
            }`}
          >
            <Trophy className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
        </div>

        <div className="p-3 sm:p-6 space-y-3 sm:space-y-4 overflow-y-auto racing-scroll">
          {/* Summary Stats */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-3 text-center">
            <div className="p-2 sm:p-3 rounded-lg bg-[#0b1016] border border-white/10 min-w-0">
              <div className="text-[10px] sm:text-[11px] text-[#eef2f5]/60 truncate">Tiempo Total</div>
              <div className="font-mono text-xs sm:text-base font-bold text-[#eef2f5] tabular-nums mt-0.5 truncate">
                {formatRaceTime(raceTimeMs)}
              </div>
            </div>

            <div className="p-2 sm:p-3 rounded-lg bg-[#0b1016] border border-white/10 min-w-0">
              <div className="text-[10px] sm:text-[11px] text-[#eef2f5]/60 truncate">
                Mejor {isNewRecord ? '· Récord' : 'Vuelta'}
              </div>
              <div className="font-mono text-xs sm:text-base font-bold text-[#4ade80] tabular-nums mt-0.5 truncate">
                {formatRaceTime(bestLapMs)}
              </div>
            </div>

            <div className="p-2 sm:p-3 rounded-lg bg-[#0b1016] border border-white/10 min-w-0">
              <div className="text-[10px] sm:text-[11px] text-[#eef2f5]/60 truncate">Premio</div>
              <div className="font-mono text-xs sm:text-base font-bold text-[#f59e0b] tabular-nums mt-0.5 truncate">
                +${prizeEarned.toLocaleString('es-MX')}
              </div>
            </div>
          </div>

          {/* Online Server-Synced Winner Scoreboard */}
          {isOnline && onlineResults && onlineResults.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#38bdf8]">
                <span className="flex items-center gap-1.5 font-bold uppercase">
                  <Users className="w-3.5 h-3.5" />
                  Marcador Online en Vivo
                </span>
                <span className="text-[#eef2f5]/60">
                  {onlineResults.filter((r) => r.finished).length}/{onlineResults.length} en meta
                </span>
              </div>
              <div className="rounded-lg bg-[#0b1016] border border-[#38bdf8]/40 divide-y divide-white/10">
                {onlineResults.map((row) => (
                  <div
                    key={row.playerId}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2 text-xs ${
                      row.finished && row.position === 1
                        ? 'bg-[#f59e0b]/15 font-extrabold text-[#eef2f5]'
                        : 'text-[#eef2f5]/85'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono font-bold w-5 text-[#f59e0b] tabular-nums">
                        {row.position}°
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: row.color }}
                      />
                      <span className="truncate">{row.name}</span>
                      <span className="text-[#eef2f5]/50 truncate hidden sm:inline">
                        · {row.carName}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums shrink-0 text-[#4ade80]">
                      {row.finished ? formatRaceTime(row.finishTimeMs) : (
                        <span className="text-[#eef2f5]/50">En carrera...</span>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Standings Table (Full Track Grid) */}
          {mode === 'race' && (!isOnline || standings.length > (onlineResults?.length ?? 0)) && (
            <div className="rounded-lg bg-[#0b1016] border border-white/10 divide-y divide-white/10">
              {standings.map((row) => (
                <div
                  key={row.id}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2 text-xs ${
                    row.isPlayer ? 'bg-[#f59e0b]/12 font-bold text-[#eef2f5]' : 'text-[#eef2f5]/80'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono font-bold w-5 text-[#f59e0b] tabular-nums">
                      {row.position}°
                    </span>
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: row.color }}
                    />
                    <span className="truncate">
                      {row.name}
                      {row.isRemote ? ' (ONLINE)' : ''}
                    </span>
                    <span className="text-[#eef2f5]/50 truncate hidden sm:inline">
                      · {row.carName}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums shrink-0 text-[#eef2f5]/75">
                    {row.finished ? formatRaceTime(row.finishTimeMs) : `Vuelta ${row.lap}`}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <button
              type="button"
              onClick={onBackToGarage}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-xs font-bold cursor-pointer"
            >
              <Car className="w-4 h-4 text-[#f59e0b]" />
              Garaje
            </button>

            <div className="flex flex-wrap items-center justify-end gap-2 ml-auto">
              {isOnline ? (
                <>
                  {onOpenLeaderboard && (
                    <button
                      type="button"
                      onClick={onOpenLeaderboard}
                      className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-[#22c55e]/50 text-xs font-bold text-[#86efac] cursor-pointer"
                    >
                      <Trophy className="w-3.5 h-3.5" />
                      Ranking Global
                    </button>
                  )}
                  {onReturnToLobby && (
                    <button
                      type="button"
                      onClick={onReturnToLobby}
                      className="flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#090d11] text-xs font-extrabold cursor-pointer"
                    >
                      <Users className="w-4 h-4" />
                      {isHost ? 'Volver a la Sala' : 'Sala Online'}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onRetry}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/15 text-xs font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Repetir
                  </button>
                  <button
                    type="button"
                    onClick={onNextTrack}
                    className="flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d11] text-xs font-extrabold cursor-pointer"
                  >
                    Siguiente Pista
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

