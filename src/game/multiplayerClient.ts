import {
  OnlineGridSlot,
  OnlineLeaderboardResponse,
  OnlineRoomSettings,
  OnlineRoomState,
  OnlineRoomSummary,
  RemotePlayerTelemetry,
} from './racingTypes';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error';

export interface MultiplayerEvents {
  onStatus?: (status: ConnectionStatus) => void;
  onWelcome?: (playerId: string, rooms: OnlineRoomSummary[]) => void;
  onRoomsList?: (rooms: OnlineRoomSummary[]) => void;
  onRoomJoined?: (playerId: string, room: OnlineRoomState) => void;
  onRoomLeft?: () => void;
  onRoomState?: (room: OnlineRoomState, notice: string | null) => void;
  onReturnedLobby?: (room: OnlineRoomState) => void;
  onRaceStart?: (payload: {
    room: OnlineRoomState;
    grid: OnlineGridSlot[];
    matchId: string;
    startedAtMs: number;
  }) => void;
  onRemoteTelemetry?: (telemetry: RemotePlayerTelemetry) => void;
  onPlayerLeft?: (playerId: string, name: string) => void;
  onRaceResults?: (room: OnlineRoomState, finishedPlayer?: {
    playerId: string;
    name: string;
    finishTimeMs: number;
    bestLapMs: number | null;
  }) => void;
  onError?: (message: string) => void;
}

export interface PlayerIdentityPayload {
  name: string;
  carId: string;
  carName: string;
  color: string;
}

export interface LocalTelemetryPayload {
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

const NICKNAME_KEY = 'poligon_racing_nickname';
const SERVER_URL_KEY = 'poligon_racing_server_url';

export function loadSavedNickname(): string {
  try {
    const saved = localStorage.getItem(NICKNAME_KEY);
    if (saved && saved.trim()) return saved.trim().slice(0, 20);
  } catch {
    // ignore storage errors
  }
  return `Piloto${Math.floor(100 + Math.random() * 899)}`;
}

export function saveNickname(name: string): void {
  try {
    localStorage.setItem(NICKNAME_KEY, name.trim().slice(0, 20));
  } catch {
    // ignore storage errors
  }
}

export function loadSavedServerUrl(): string {
  try {
    const saved = localStorage.getItem(SERVER_URL_KEY);
    if (saved && saved.trim()) return saved.trim();
  } catch {
    // ignore storage errors
  }
  const envUrl = import.meta.env.VITE_MULTIPLAYER_URL;
  return typeof envUrl === 'string' ? envUrl.trim() : '';
}

export function saveServerUrl(url: string): void {
  try {
    const clean = url.trim().replace(/\/+$/, '');
    if (clean) localStorage.setItem(SERVER_URL_KEY, clean);
    else localStorage.removeItem(SERVER_URL_KEY);
  } catch {
    // ignore storage errors
  }
}

export function resolveHttpBaseUrl(): string {
  const custom = loadSavedServerUrl();
  if (custom) {
    if (custom.startsWith('ws://')) return `http://${custom.slice(5)}`.replace(/\/ws$/, '');
    if (custom.startsWith('wss://')) return `https://${custom.slice(6)}`.replace(/\/ws$/, '');
    return custom.replace(/\/ws$/, '').replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location.origin.startsWith('http')) {
    return window.location.origin;
  }
  return '';
}

export function resolveWsUrl(): string {
  const custom = loadSavedServerUrl();
  if (custom) {
    const clean = custom.replace(/\/+$/, '');
    if (clean.startsWith('ws://') || clean.startsWith('wss://')) {
      return clean.endsWith('/ws') ? clean : `${clean}/ws`;
    }
    if (clean.startsWith('http://')) {
      return `ws://${clean.slice(7).replace(/\/ws$/, '')}/ws`;
    }
    if (clean.startsWith('https://')) {
      return `wss://${clean.slice(8).replace(/\/ws$/, '')}/ws`;
    }
    return `wss://${clean.replace(/\/ws$/, '')}/ws`;
  }
  if (typeof window !== 'undefined' && window.location.host) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }
  return '';
}

export async function fetchOnlineLeaderboard(
  trackId = 'all'
): Promise<OnlineLeaderboardResponse> {
  const base = resolveHttpBaseUrl();
  if (!base) {
    return { players: [], matches: [], totalMatches: 0 };
  }
  const qs = encodeURIComponent(trackId || 'all');
  const res = await fetch(`${base}/api/leaderboard?trackId=${qs}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as OnlineLeaderboardResponse;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private events: MultiplayerEvents = {};
  private status: ConnectionStatus = 'idle';
  private playerId: string | null = null;
  private intentionalClose = false;
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;
  private pendingMessages: string[] = [];

  public setEvents(events: MultiplayerEvents): void {
    this.events = events;
  }

  public getStatus(): ConnectionStatus {
    return this.status;
  }

  public getPlayerId(): string | null {
    return this.playerId;
  }

  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  private setStatus(next: ConnectionStatus): void {
    if (this.status === next) return;
    this.status = next;
    this.events.onStatus?.(next);
  }

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const url = resolveWsUrl();
    if (!url) {
      this.setStatus('error');
      this.events.onError?.('Configura la URL del servidor multijugador para conectar.');
      return;
    }

    this.intentionalClose = false;
    this.clearReconnectTimer();
    this.setStatus('connecting');

    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch {
      this.setStatus('error');
      this.events.onError?.('No se pudo abrir la conexión WebSocket con el servidor.');
      return;
    }

    this.ws = socket;

    socket.onopen = () => {
      if (this.ws !== socket) return;
      this.reconnectAttempts = 0;
      this.setStatus('connected');
      while (this.pendingMessages.length > 0 && socket.readyState === WebSocket.OPEN) {
        const msg = this.pendingMessages.shift();
        if (msg) socket.send(msg);
      }
    };

    socket.onmessage = (evt) => {
      if (this.ws !== socket) return;
      this.handleMessage(typeof evt.data === 'string' ? evt.data : '');
    };

    socket.onerror = () => {
      if (this.ws !== socket) return;
      this.events.onError?.('No hay conexión con el servidor online. Verifica tu red o URL.');
    };

    socket.onclose = () => {
      if (this.ws !== socket) return;
      this.ws = null;
      if (this.intentionalClose) {
        this.setStatus('disconnected');
        return;
      }
      this.setStatus('disconnected');
      this.scheduleReconnect();
    };
  }

  public reconnectNow(): void {
    this.disconnect();
    this.reconnectAttempts = 0;
    this.connect();
  }

  public disconnect(): void {
    this.intentionalClose = true;
    this.clearReconnectTimer();
    this.pendingMessages = [];
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.setStatus('disconnected');
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.intentionalClose || this.reconnectAttempts >= 6) return;
    const delay = Math.min(8000, 900 * Math.pow(1.6, this.reconnectAttempts));
    this.reconnectAttempts += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.connect();
    }, delay);
  }

  private send(payload: Record<string, unknown>, queueIfConnecting = true): void {
    const raw = JSON.stringify(payload);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(raw);
      } catch {
        // ignore send errors
      }
      return;
    }
    if (queueIfConnecting && this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      if (this.pendingMessages.length < 16) {
        this.pendingMessages.push(raw);
      }
    }
  }

  private handleMessage(raw: string): void {
    if (!raw) return;
    let msg: Record<string, unknown>;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      msg = parsed as Record<string, unknown>;
    } catch {
      return;
    }

    const type = typeof msg.type === 'string' ? msg.type : '';
    switch (type) {
      case 'welcome':
        if (typeof msg.playerId === 'string') {
          this.playerId = msg.playerId;
        }
        this.events.onWelcome?.(
          this.playerId ?? '',
          Array.isArray(msg.rooms) ? (msg.rooms as OnlineRoomSummary[]) : []
        );
        break;
      case 'rooms:list':
        this.events.onRoomsList?.(
          Array.isArray(msg.rooms) ? (msg.rooms as OnlineRoomSummary[]) : []
        );
        break;
      case 'room:joined':
        if (typeof msg.playerId === 'string') {
          this.playerId = msg.playerId;
        }
        if (msg.room) {
          this.events.onRoomJoined?.(this.playerId ?? '', msg.room as OnlineRoomState);
        }
        break;
      case 'room:left':
        this.events.onRoomLeft?.();
        break;
      case 'room:state':
        if (msg.room) {
          this.events.onRoomState?.(
            msg.room as OnlineRoomState,
            typeof msg.notice === 'string' ? msg.notice : null
          );
        }
        break;
      case 'room:returned_lobby':
        if (msg.room) {
          this.events.onReturnedLobby?.(msg.room as OnlineRoomState);
        }
        break;
      case 'race:start':
        if (msg.room && Array.isArray(msg.grid)) {
          this.events.onRaceStart?.({
            room: msg.room as OnlineRoomState,
            grid: msg.grid as OnlineGridSlot[],
            matchId: typeof msg.matchId === 'string' ? msg.matchId : '',
            startedAtMs: typeof msg.startedAtMs === 'number' ? msg.startedAtMs : Date.now(),
          });
        }
        break;
      case 'race:player_state':
        if (msg.telemetry) {
          this.events.onRemoteTelemetry?.(msg.telemetry as RemotePlayerTelemetry);
        }
        break;
      case 'race:player_left':
        if (typeof msg.playerId === 'string') {
          this.events.onPlayerLeft?.(
            msg.playerId,
            typeof msg.name === 'string' ? msg.name : 'Piloto'
          );
        }
        break;
      case 'race:results':
        if (msg.room) {
          this.events.onRaceResults?.(
            msg.room as OnlineRoomState,
            msg.finishedPlayer as
              | {
                  playerId: string;
                  name: string;
                  finishTimeMs: number;
                  bestLapMs: number | null;
                }
              | undefined
          );
        }
        break;
      case 'error':
        if (typeof msg.message === 'string') {
          this.events.onError?.(msg.message);
        }
        break;
      default:
        break;
    }
  }

  public requestRooms(): void {
    this.send({ type: 'rooms:request' });
  }

  public createRoom(player: PlayerIdentityPayload, settings: OnlineRoomSettings): void {
    this.connect();
    this.send({ type: 'room:create', ...player, settings });
  }

  public joinRoom(roomCode: string, player: PlayerIdentityPayload): void {
    this.connect();
    this.send({ type: 'room:join', roomCode: roomCode.trim().toUpperCase(), ...player });
  }

  public quickJoin(player: PlayerIdentityPayload, settings: OnlineRoomSettings): void {
    this.connect();
    this.send({ type: 'room:quick', ...player, settings });
  }

  public leaveRoom(): void {
    this.send({ type: 'room:leave' }, false);
  }

  public updatePlayer(player: Partial<PlayerIdentityPayload>): void {
    this.send({ type: 'room:update_player', ...player }, false);
  }

  public setReady(ready: boolean): void {
    this.send({ type: 'room:ready', ready }, false);
  }

  public updateSettings(settings: Partial<OnlineRoomSettings>): void {
    this.send({ type: 'room:update_settings', settings }, false);
  }

  public startRace(): void {
    this.send({ type: 'room:start' }, false);
  }

  public resetLobby(): void {
    this.send({ type: 'room:reset_lobby' }, false);
  }

  public sendTelemetry(telemetry: LocalTelemetryPayload): void {
    this.send({ type: 'race:telemetry', ...telemetry }, false);
  }

  public sendFinish(finishTimeMs: number, bestLapMs: number | null): void {
    this.send({ type: 'race:finish', finishTimeMs, bestLapMs }, true);
  }
}
