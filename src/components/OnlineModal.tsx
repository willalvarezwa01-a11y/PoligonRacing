import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Flag,
  LogIn,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Server,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  ConnectionStatus,
  fetchOnlineLeaderboard,
  loadSavedServerUrl,
  saveServerUrl,
} from '../game/multiplayerClient';
import { formatRaceTime, RACING_TRACKS } from '../game/racingCatalog';
import {
  CarDef,
  OnlineLeaderboardResponse,
  OnlineRoomSettings,
  OnlineRoomState,
  OnlineRoomSummary,
  RaceMode,
  TimeOfDay,
  WeatherMode,
} from '../game/racingTypes';

export type OnlineModalTab = 'rooms' | 'lobby' | 'leaderboard';

interface OnlineModalProps {
  initialTab?: OnlineModalTab;
  status: ConnectionStatus;
  error: string | null;
  notice: string | null;
  playerId: string | null;
  nickname: string;
  selectedCar: CarDef;
  selectedColor: string;
  selectedTrackId: string;
  rooms: OnlineRoomSummary[];
  room: OnlineRoomState | null;
  onChangeNickname: (name: string) => void;
  onClearError: () => void;
  onReconnect: () => void;
  onRefreshRooms: () => void;
  onCreateRoom: (settings: OnlineRoomSettings) => void;
  onQuickJoin: (settings: OnlineRoomSettings) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onToggleReady: (ready: boolean) => void;
  onUpdateSettings: (settings: Partial<OnlineRoomSettings>) => void;
  onStartRace: () => void;
  onClose: () => void;
}

const TIME_OPTIONS: { id: TimeOfDay; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'amanecer', label: 'Amanecer' },
  { id: 'dia', label: 'Día' },
  { id: 'atardecer', label: 'Atardecer' },
  { id: 'noche', label: 'Noche' },
];

export function OnlineModal({
  initialTab = 'rooms',
  status,
  error,
  notice,
  playerId,
  nickname,
  selectedCar,
  selectedColor,
  selectedTrackId,
  rooms,
  room,
  onChangeNickname,
  onClearError,
  onReconnect,
  onRefreshRooms,
  onCreateRoom,
  onQuickJoin,
  onJoinRoom,
  onLeaveRoom,
  onToggleReady,
  onUpdateSettings,
  onStartRace,
  onClose,
}: OnlineModalProps) {
  const [tab, setTab] = useState<OnlineModalTab>(room ? 'lobby' : initialTab);
  const [joinCode, setJoinCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrlDraft, setServerUrlDraft] = useState(() => loadSavedServerUrl());
  const [createTrackId, setCreateTrackId] = useState(selectedTrackId);
  const [fillWithAi, setFillWithAi] = useState(true);

  const [lbTrack, setLbTrack] = useState('all');
  const [lbLoading, setLbLoading] = useState(false);
  const [lbError, setLbError] = useState<string | null>(null);
  const [lbData, setLbData] = useState<OnlineLeaderboardResponse | null>(null);

  useEffect(() => {
    if (room && tab === 'rooms') {
      setTab('lobby');
    } else if (!room && tab === 'lobby') {
      setTab('rooms');
    }
  }, [room, tab]);

  const loadLeaderboard = useCallback(async (trackFilter: string) => {
    setLbLoading(true);
    setLbError(null);
    try {
      const data = await fetchOnlineLeaderboard(trackFilter);
      setLbData(data);
    } catch {
      setLbError('No se pudo cargar el marcador del servidor.');
    } finally {
      setLbLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'leaderboard') {
      loadLeaderboard(lbTrack);
    }
  }, [tab, lbTrack, loadLeaderboard]);

  const myPlayer = room?.players.find((p) => p.id === playerId) ?? null;
  const isHost = Boolean(room && playerId && room.hostId === playerId);
  const activeCount = room ? room.players.filter((p) => p.connected).length : 0;
  const allReady = room
    ? room.players.filter((p) => p.connected).every((p) => p.ready || p.isHost)
    : false;

  const trackLabel = (id: string) =>
    RACING_TRACKS.find((t) => t.id === id)?.name ?? id;

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSaveServerUrl = () => {
    saveServerUrl(serverUrlDraft);
    onReconnect();
    if (tab === 'leaderboard') loadLeaderboard(lbTrack);
    setShowServerConfig(false);
  };

  const buildDefaultSettings = (): OnlineRoomSettings => ({
    trackId: createTrackId,
    mode: 'race',
    timeOfDay: 'auto',
    weather: 'despejado',
    fillWithAi,
  });

  const statusChip =
    status === 'connected' ? (
      <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#052e16] border border-[#22c55e]/50 text-[10px] font-mono font-bold text-[#86efac]">
        <Wifi className="w-3 h-3" />
        EN LÍNEA
      </span>
    ) : status === 'connecting' ? (
      <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#451a03] border border-[#f59e0b]/50 text-[10px] font-mono font-bold text-[#fde68a]">
        <RefreshCw className="w-3 h-3 animate-spin" />
        CONECTANDO
      </span>
    ) : (
      <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#450a0a] border border-[#ef4444]/50 text-[10px] font-mono font-bold text-[#fca5a5]">
        <WifiOff className="w-3 h-3" />
        SIN CONEXIÓN
      </span>
    );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090d11]/88 safe-pad sm:p-4 overflow-y-auto racing-scroll">
      <div className="w-full max-w-3xl max-h-[calc(100dvh-1rem)] sm:max-h-[90dvh] flex flex-col rounded-xl bg-[#101720] border border-white/15 shadow-2xl overflow-hidden animate-race-fade-up">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-white/10 bg-[#141d28] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Users className="w-5 h-5 text-[#f59e0b] shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-tight leading-none truncate">
                  Multijugador Online
                </h2>
                {statusChip}
              </div>
              <div className="text-[11px] font-mono text-[#eef2f5]/60 truncate mt-0.5">
                Auto activo: {selectedCar.name}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar online"
            className="p-2 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-[#eef2f5] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-3 sm:px-5 py-2 border-b border-white/10 bg-[#0d131a] flex items-center gap-1.5 overflow-x-auto racing-scroll shrink-0">
          <button
            type="button"
            onClick={() => setTab('rooms')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
              tab === 'rooms'
                ? 'bg-[#f59e0b] text-[#090d11]'
                : 'bg-[#16202a] text-[#eef2f5]/80 hover:text-white'
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            Salas en Vivo ({rooms.length})
          </button>

          <button
            type="button"
            disabled={!room}
            onClick={() => room && setTab('lobby')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
              tab === 'lobby'
                ? 'bg-[#38bdf8] text-[#090d11] cursor-pointer'
                : room
                  ? 'bg-[#16202a] text-[#eef2f5]/80 hover:text-white cursor-pointer'
                  : 'bg-[#111820] text-[#eef2f5]/30 cursor-not-allowed'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Sala {room ? `${room.code} (${activeCount}/${room.maxPlayers})` : ''}
          </button>

          <button
            type="button"
            onClick={() => setTab('leaderboard')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
              tab === 'leaderboard'
                ? 'bg-[#22c55e] text-[#090d11]'
                : 'bg-[#16202a] text-[#eef2f5]/80 hover:text-white'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            Marcadores
          </button>

          <button
            type="button"
            onClick={() => setShowServerConfig((v) => !v)}
            title="Configurar URL del servidor para APK"
            className="ml-auto flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-[11px] font-mono text-[#eef2f5]/75 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Server className="w-3.5 h-3.5 text-[#f59e0b]" />
            <span className="hidden sm:inline">Servidor</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto racing-scroll p-3 sm:p-5 space-y-4">
          {error && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#450a0a]/90 border border-[#ef4444]/70 text-xs text-[#fecaca]">
              <span>{error}</span>
              <button
                type="button"
                onClick={onClearError}
                className="text-[#fca5a5] hover:text-white cursor-pointer"
                aria-label="Ocultar error"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {showServerConfig && (
            <div className="p-3 rounded-lg bg-[#0b1016] border border-[#f59e0b]/40 space-y-2">
              <div className="text-xs font-bold text-[#f59e0b]">
                URL del Servidor Multijugador (Opcional para APK Android)
              </div>
              <p className="text-[11px] text-[#eef2f5]/65">
                Déjalo vacío para usar el mismo servidor donde está abierto el juego. En APK puedes poner por ejemplo <span className="font-mono text-[#38bdf8]">https://tu-servidor.com</span>.
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={serverUrlDraft}
                  onChange={(e) => setServerUrlDraft(e.target.value)}
                  placeholder="https://tu-servidor.com (o vacío = automático)"
                  className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-[#16202a] border border-white/15 text-xs font-mono text-[#eef2f5] focus:outline-none focus:border-[#f59e0b]"
                />
                <button
                  type="button"
                  onClick={handleSaveServerUrl}
                  className="px-3.5 py-1.5 rounded-lg bg-[#f59e0b] text-[#090d11] text-xs font-extrabold cursor-pointer"
                >
                  Guardar y Conectar
                </button>
              </div>
            </div>
          )}

          {/* TAB 1: ROOMS LIST */}
          {tab === 'rooms' && (
            <div className="space-y-4">
              {/* Nickname + Quick Actions */}
              <div className="p-3.5 rounded-xl bg-[#0b1016] border border-white/10 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#eef2f5]/70 mb-1">
                      Tu nombre de piloto
                    </label>
                    <input
                      type="text"
                      maxLength={20}
                      value={nickname}
                      onChange={(e) => onChangeNickname(e.target.value)}
                      placeholder="Tu apodo"
                      className="w-full px-3 py-2 rounded-lg bg-[#16202a] border border-white/15 text-sm font-bold text-[#eef2f5] focus:outline-none focus:border-[#f59e0b]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#eef2f5]/70 mb-1">
                      Pista inicial (si creas sala)
                    </label>
                    <select
                      value={createTrackId}
                      onChange={(e) => setCreateTrackId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#16202a] border border-white/15 text-sm font-semibold text-[#eef2f5] focus:outline-none focus:border-[#f59e0b] cursor-pointer"
                    >
                      {RACING_TRACKS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="flex items-center gap-2 text-xs text-[#eef2f5]/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={fillWithAi}
                      onChange={(e) => setFillWithAi(e.target.checked)}
                      className="accent-[#f59e0b] w-4 h-4 cursor-pointer"
                    />
                    Completar parrilla con IA hasta 6 autos
                  </label>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onQuickJoin(buildDefaultSettings())}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#22c55e] hover:bg-[#4ade80] text-[#090d11] text-xs font-extrabold cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      Partida Rápida
                    </button>
                    <button
                      type="button"
                      onClick={() => onCreateRoom(buildDefaultSettings())}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d11] text-xs font-extrabold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Crear Sala
                    </button>
                  </div>
                </div>
              </div>

              {/* Join by code */}
              <div className="p-3 rounded-xl bg-[#0b1016] border border-white/10 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  maxLength={8}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="CÓDIGO DE SALA (EJ: A7K9P)"
                  className="flex-1 min-w-[160px] px-3 py-2 rounded-lg bg-[#16202a] border border-white/15 text-xs font-mono font-bold tracking-widest uppercase text-[#eef2f5] focus:outline-none focus:border-[#38bdf8]"
                />
                <button
                  type="button"
                  disabled={joinCode.trim().length < 4}
                  onClick={() => onJoinRoom(joinCode.trim())}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold ${
                    joinCode.trim().length >= 4
                      ? 'bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#090d11] cursor-pointer'
                      : 'bg-[#1a222d] text-[#64748b] cursor-not-allowed'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Unirse
                </button>
              </div>

              {/* Active Rooms List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#f59e0b]">
                    Salas Abiertas
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onReconnect();
                      onRefreshRooms();
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-[11px] font-semibold cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Actualizar
                  </button>
                </div>

                {rooms.length === 0 ? (
                  <div className="p-5 rounded-xl bg-[#0b1016] border border-dashed border-white/15 text-center text-xs text-[#eef2f5]/60">
                    No hay salas activas ahora mismo. Crea una sala o pulsa <strong className="text-[#4ade80]">Partida Rápida</strong> para esperar a otros pilotos.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {rooms.map((rm) => {
                      const canJoin = rm.phase === 'lobby' && rm.playerCount < rm.maxPlayers;
                      return (
                        <div
                          key={rm.code}
                          className="p-3 rounded-xl bg-[#0b1016] border border-white/10 flex flex-col justify-between gap-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-sm font-extrabold text-[#f59e0b] tracking-wider">
                                  #{rm.code}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold ${
                                    rm.phase === 'lobby'
                                      ? 'bg-[#052e16] text-[#86efac]'
                                      : 'bg-[#451a03] text-[#fde68a]'
                                  }`}
                                >
                                  {rm.phase === 'lobby' ? 'ESPERANDO' : 'EN CARRERA'}
                                </span>
                              </div>
                              <div className="text-xs font-bold text-[#eef2f5] truncate mt-0.5">
                                {trackLabel(rm.trackId)}
                              </div>
                              <div className="text-[11px] text-[#eef2f5]/60 truncate">
                                Host: {rm.hostName} · {rm.playerCount}/{rm.maxPlayers} jugadores
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!canJoin}
                            onClick={() => onJoinRoom(rm.code)}
                            className={`w-full py-1.5 rounded-lg text-xs font-extrabold ${
                              canJoin
                                ? 'bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#090d11] cursor-pointer'
                                : 'bg-[#1a222d] text-[#64748b] cursor-not-allowed'
                            }`}
                          >
                            {canJoin ? 'Entrar a la Sala' : rm.phase === 'lobby' ? 'Sala Llena' : 'Carrera en Curso'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: PRE-RACE WAITING ROOM (shows who joined!) */}
          {tab === 'lobby' && room && (
            <div className="space-y-4">
              {/* Room Code Banner */}
              <div className="p-3.5 rounded-xl bg-[#0b1016] border border-[#38bdf8]/40 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#38bdf8]">
                    Código para invitar amigos
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-mono text-2xl sm:text-3xl font-extrabold tracking-[0.2em] text-[#f59e0b]">
                      {room.code}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-xs font-bold cursor-pointer"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#4ade80]" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#f59e0b]" />
                          Copiar
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onLeaveRoom}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1c1114] hover:bg-[#2b171b] border border-[#ef4444]/40 text-xs font-bold text-[#fca5a5] cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Salir
                  </button>
                </div>
              </div>

              {notice && (
                <div className="px-3 py-2 rounded-lg bg-[#16202a] border border-white/10 text-xs font-mono text-[#38bdf8]">
                  {notice}
                </div>
              )}

              {/* Joined Players List (always visible before start!) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#f59e0b]">
                    Pilotos Unidos ({activeCount}/{room.maxPlayers})
                  </span>
                  <span className="text-[11px] font-mono text-[#eef2f5]/60">
                    {allReady ? 'Todos listos para arrancar' : 'Esperando que todos confirmen...'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {room.players
                    .filter((p) => p.connected)
                    .map((p, idx) => {
                      const isMe = p.id === playerId;
                      return (
                        <div
                          key={p.id}
                          className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                            isMe
                              ? 'bg-[#172230] border-[#f59e0b]/70'
                              : 'bg-[#0b1016] border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-4 h-4 rounded-full border border-white/30 shrink-0"
                              style={{ backgroundColor: p.color }}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-xs sm:text-sm font-extrabold text-[#eef2f5] truncate">
                                  #{idx + 1} {p.name}
                                </span>
                                {isMe && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#f59e0b]/20 text-[#f59e0b] text-[9px] font-mono font-bold shrink-0">
                                    TÚ
                                  </span>
                                )}
                                {p.isHost && (
                                  <span
                                    title="Anfitrión"
                                    className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#38bdf8]/20 text-[#38bdf8] text-[9px] font-mono font-bold shrink-0"
                                  >
                                    <Crown className="w-2.5 h-2.5" />
                                    HOST
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#eef2f5]/60 truncate">
                                {p.carName}
                              </div>
                            </div>
                          </div>

                          <span
                            className={`px-2 py-1 rounded text-[10px] font-mono font-bold shrink-0 ${
                              p.ready || p.isHost
                                ? 'bg-[#052e16] border border-[#22c55e]/60 text-[#86efac]'
                                : 'bg-[#1e293b] border border-white/10 text-[#94a3b8]'
                            }`}
                          >
                            {p.isHost ? 'LISTO' : p.ready ? 'LISTO' : 'ESPERANDO'}
                          </span>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Race Settings (host editable, others read-only) */}
              <div className="p-3.5 rounded-xl bg-[#0b1016] border border-white/10 space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#eef2f5]/80">
                  Configuración de Carrera {isHost ? '(Tú controlas la sala)' : '(Controla el Host)'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-[#eef2f5]/60 mb-1">Pista</label>
                    <select
                      disabled={!isHost}
                      value={room.settings.trackId}
                      onChange={(e) => onUpdateSettings({ trackId: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#16202a] border border-white/15 text-xs font-semibold text-[#eef2f5] disabled:opacity-60 cursor-pointer"
                    >
                      {RACING_TRACKS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#eef2f5]/60 mb-1">Modo</label>
                    <select
                      disabled={!isHost}
                      value={room.settings.mode}
                      onChange={(e) =>
                        onUpdateSettings({ mode: e.target.value as RaceMode })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#16202a] border border-white/15 text-xs font-semibold text-[#eef2f5] disabled:opacity-60 cursor-pointer"
                    >
                      <option value="race">Carrera</option>
                      <option value="time_trial">Contrarreloj</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#eef2f5]/60 mb-1">Horario</label>
                    <select
                      disabled={!isHost}
                      value={room.settings.timeOfDay}
                      onChange={(e) =>
                        onUpdateSettings({ timeOfDay: e.target.value as TimeOfDay })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#16202a] border border-white/15 text-xs font-semibold text-[#eef2f5] disabled:opacity-60 cursor-pointer"
                    >
                      {TIME_OPTIONS.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#eef2f5]/60 mb-1">Clima</label>
                    <select
                      disabled={!isHost}
                      value={room.settings.weather}
                      onChange={(e) =>
                        onUpdateSettings({ weather: e.target.value as WeatherMode })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#16202a] border border-white/15 text-xs font-semibold text-[#eef2f5] disabled:opacity-60 cursor-pointer"
                    >
                      <option value="despejado">Despejado</option>
                      <option value="lluvia">Lluvia</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="flex items-center gap-2 text-xs text-[#eef2f5]/80 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={room.settings.fillWithAi}
                      onChange={(e) => onUpdateSettings({ fillWithAi: e.target.checked })}
                      className="accent-[#f59e0b] w-4 h-4 disabled:opacity-60"
                    />
                    Rellenar con autos IA hasta 6
                  </label>

                  <div className="flex flex-wrap items-center gap-2">
                    {!isHost && (
                      <button
                        type="button"
                        onClick={() => onToggleReady(!(myPlayer?.ready ?? false))}
                        className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
                          myPlayer?.ready
                            ? 'bg-[#22c55e] text-[#090d11]'
                            : 'bg-[#16202a] hover:bg-[#1e2c3a] border border-white/15 text-[#eef2f5]'
                        }`}
                      >
                        <Check className="w-4 h-4" />
                        {myPlayer?.ready ? 'Estoy Listo' : 'Marcar Listo'}
                      </button>
                    )}

                    {isHost && (
                      <button
                        type="button"
                        onClick={onStartRace}
                        className="flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d11] text-xs font-extrabold cursor-pointer shadow-lg"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        Iniciar Carrera ({activeCount})
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: GLOBAL WINNER SCOREBOARDS */}
          {tab === 'leaderboard' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#f59e0b]" />
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#f59e0b]">
                    Marcadores Globales de Ganadores
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={lbTrack}
                    onChange={(e) => setLbTrack(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#16202a] border border-white/15 text-xs font-semibold text-[#eef2f5] cursor-pointer"
                  >
                    <option value="all">Todas las Pistas</option>
                    {RACING_TRACKS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => loadLeaderboard(lbTrack)}
                    className="p-1.5 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 cursor-pointer"
                    aria-label="Actualizar marcadores"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${lbLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {lbError && (
                <div className="px-3 py-2 rounded-lg bg-[#450a0a]/80 border border-[#ef4444]/60 text-xs text-[#fecaca]">
                  {lbError}
                </div>
              )}

              {lbLoading && !lbData ? (
                <div className="p-6 text-center text-xs text-[#eef2f5]/60">
                  Cargando marcadores...
                </div>
              ) : !lbData || lbData.players.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#0b1016] border border-dashed border-white/15 text-center text-xs text-[#eef2f5]/60">
                  Aún no hay carreras registradas en este marcador. ¡Crea una sala online y sé el primer campeón!
                </div>
              ) : (
                <>
                  {/* Players Ranking Table */}
                  <div className="rounded-xl bg-[#0b1016] border border-white/10 overflow-x-auto racing-scroll">
                    <table className="w-full text-xs text-left min-w-[440px]">
                      <thead className="bg-[#141d28] text-[10px] font-mono uppercase text-[#eef2f5]/65 border-b border-white/10">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">Piloto</th>
                          <th className="px-3 py-2 text-center">Victorias</th>
                          <th className="px-3 py-2 text-center">Podios</th>
                          <th className="px-3 py-2 text-center">Carreras</th>
                          <th className="px-3 py-2 text-right">Mejor Tiempo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {lbData.players.map((p, idx) => (
                          <tr
                            key={`${p.name}-${idx}`}
                            className={idx === 0 ? 'bg-[#f59e0b]/10' : ''}
                          >
                            <td className="px-3 py-2 font-mono font-bold text-[#f59e0b]">
                              {idx + 1}°
                            </td>
                            <td className="px-3 py-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: p.lastColor }}
                                />
                                <div className="min-w-0">
                                  <div className="font-bold text-[#eef2f5] truncate">
                                    {p.name}
                                  </div>
                                  <div className="text-[10px] text-[#eef2f5]/50 truncate">
                                    {p.lastCarName}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-2 text-center font-mono font-extrabold text-[#4ade80]">
                              {p.wins}
                            </td>
                            <td className="px-3 py-2 text-center font-mono text-[#eef2f5]/80">
                              {p.podiums}
                            </td>
                            <td className="px-3 py-2 text-center font-mono text-[#eef2f5]/70">
                              {p.races}
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums text-[#38bdf8]">
                              {formatRaceTime(p.bestTimeMs)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Recent Match History */}
                  <div className="space-y-2">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#eef2f5]/75">
                      Últimas Carreras ({lbData.totalMatches})
                    </div>
                    <div className="space-y-2">
                      {lbData.matches.slice(0, 10).map((m) => (
                        <div
                          key={m.matchId}
                          className="p-3 rounded-xl bg-[#0b1016] border border-white/10 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <Trophy className="w-3.5 h-3.5 text-[#f59e0b] shrink-0" />
                              <span className="text-xs font-extrabold text-[#eef2f5] truncate">
                                Ganador: {m.winnerName}
                              </span>
                              <span className="text-[10px] text-[#eef2f5]/55 truncate hidden sm:inline">
                                · {m.winnerCarName}
                              </span>
                            </div>
                            <span className="font-mono text-xs font-bold text-[#4ade80] tabular-nums">
                              {formatRaceTime(m.winnerTimeMs)}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-mono text-[#eef2f5]/60">
                            <span>{trackLabel(m.trackId)}</span>
                            <span>Sala #{m.roomCode}</span>
                            <span>
                              {new Date(m.playedAt).toLocaleString('es-MX', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })}
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {m.participants.map((pt) => (
                              <span
                                key={`${m.matchId}-${pt.playerId}`}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono border ${
                                  pt.position === 1 && pt.finished
                                    ? 'bg-[#f59e0b]/15 border-[#f59e0b]/50 text-[#fde68a]'
                                    : 'bg-[#16202a] border-white/10 text-[#eef2f5]/80'
                                }`}
                              >
                                <span
                                  className="w-2 h-2 rounded-full"
                                  style={{ backgroundColor: pt.color }}
                                />
                                {pt.position}° {pt.name}
                                {pt.finished ? ` (${formatRaceTime(pt.finishTimeMs)})` : ' (DNF)'}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer reminder */}
        <div className="px-4 py-2 border-t border-white/10 bg-[#0d131a] flex items-center justify-between text-[10px] font-mono text-[#eef2f5]/50 shrink-0">
          <span>Color actual:</span>
          <span className="flex items-center gap-1.5 text-[#eef2f5]/80">
            <span
              className="w-3 h-3 rounded-full border border-white/30"
              style={{ backgroundColor: selectedColor }}
            />
            {selectedCar.name}
          </span>
        </div>
      </div>
    </div>
  );
}
