import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';

type RaceMode = 'race' | 'time_trial';
type TimeOfDay = 'auto' | 'amanecer' | 'dia' | 'atardecer' | 'noche';
type WeatherMode = 'despejado' | 'lluvia';
type RoomPhase = 'lobby' | 'countdown' | 'racing' | 'finished';

interface RoomSettings {
  trackId: string;
  mode: RaceMode;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  fillWithAi: boolean;
}

interface RoomPlayer {
  id: string;
  name: string;
  carId: string;
  carName: string;
  color: string;
  ready: boolean;
  isHost: boolean;
  connected: boolean;
  finished: boolean;
  finishTimeMs: number;
  bestLapMs: number | null;
  slot: number;
  lastTelemetryAt: number;
  socket: WebSocket | null;
}

interface MatchResultEntry {
  playerId: string;
  name: string;
  carName: string;
  color: string;
  position: number;
  finished: boolean;
  finishTimeMs: number;
  bestLapMs: number | null;
}

interface RoomState {
  code: string;
  hostId: string;
  phase: RoomPhase;
  settings: RoomSettings;
  players: Map<string, RoomPlayer>;
  startedAtMs: number | null;
  matchId: string | null;
  matchRecorded: boolean;
  results: MatchResultEntry[];
  createdAtMs: number;
  lastActiveAtMs: number;
}

interface LeaderboardMatchRecord {
  matchId: string;
  roomCode: string;
  trackId: string;
  mode: RaceMode;
  playedAt: string;
  winnerName: string;
  winnerCarName: string;
  winnerTimeMs: number;
  participants: MatchResultEntry[];
}

interface LeaderboardStore {
  matches: LeaderboardMatchRecord[];
}

interface SocketMeta {
  playerId: string;
  roomCode: string | null;
  isAlive: boolean;
  lastActionAt: number;
}

const PORT = Number(process.env.PORT || 3000);
const MAX_PLAYERS_PER_ROOM = 6;
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_RE = /^[A-Z0-9]{4,8}$/;
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const VALID_TIMES: Set<string> = new Set(['auto', 'amanecer', 'dia', 'atardecer', 'noche']);
const VALID_WEATHERS: Set<string> = new Set(['despejado', 'lluvia']);
const VALID_MODES: Set<string> = new Set(['race', 'time_trial']);
const ALLOWED_TRACK_RE = /^[a-z0-9_]{2,40}$/;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const LEADERBOARD_FILE = path.join(DATA_DIR, 'leaderboard.json');

const rooms = new Map<string, RoomState>();
const socketMeta = new WeakMap<WebSocket, SocketMeta>();
const allSockets = new Set<WebSocket>();

function sanitizeText(raw: unknown, maxLen: number, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

function sanitizeColor(raw: unknown, fallback = '#f59e0b'): string {
  if (typeof raw === 'string' && HEX_COLOR_RE.test(raw.trim())) {
    return raw.trim();
  }
  return fallback;
}

function sanitizeTrackId(raw: unknown, fallback = 'ciudad_madera'): string {
  if (typeof raw === 'string' && ALLOWED_TRACK_RE.test(raw.trim())) {
    return raw.trim();
  }
  return fallback;
}

function sanitizeFiniteNumber(raw: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function loadLeaderboard(): LeaderboardStore {
  try {
    if (!fs.existsSync(LEADERBOARD_FILE)) {
      return { matches: [] };
    }
    const raw = fs.readFileSync(LEADERBOARD_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<LeaderboardStore>;
    if (!Array.isArray(parsed.matches)) return { matches: [] };
    return { matches: parsed.matches.slice(0, 500) };
  } catch {
    return { matches: [] };
  }
}

function saveLeaderboard(store: LeaderboardStore): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${LEADERBOARD_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ matches: store.matches.slice(0, 500) }, null, 2), 'utf-8');
    fs.renameSync(tmp, LEADERBOARD_FILE);
  } catch (err) {
    console.error('Failed to persist leaderboard:', err);
  }
}

const leaderboardStore = loadLeaderboard();

function computeLeaderboardSummary(trackFilter?: string) {
  const matches =
    trackFilter && trackFilter !== 'all'
      ? leaderboardStore.matches.filter((m) => m.trackId === trackFilter)
      : leaderboardStore.matches;

  const statsMap = new Map<
    string,
    {
      name: string;
      wins: number;
      podiums: number;
      races: number;
      bestTimeMs: number | null;
      bestTrackId: string | null;
      lastCarName: string;
      lastColor: string;
      lastPlayedAt: string;
    }
  >();

  for (const match of matches) {
    for (const p of match.participants) {
      if (!p.name) continue;
      const key = p.name.toLowerCase();
      let entry = statsMap.get(key);
      if (!entry) {
        entry = {
          name: p.name,
          wins: 0,
          podiums: 0,
          races: 0,
          bestTimeMs: null,
          bestTrackId: null,
          lastCarName: p.carName,
          lastColor: p.color,
          lastPlayedAt: match.playedAt,
        };
        statsMap.set(key, entry);
      }
      entry.races += 1;
      if (p.finished && p.position === 1) entry.wins += 1;
      if (p.finished && p.position <= 3) entry.podiums += 1;
      if (
        p.finished &&
        p.finishTimeMs > 0 &&
        (entry.bestTimeMs === null || p.finishTimeMs < entry.bestTimeMs)
      ) {
        entry.bestTimeMs = p.finishTimeMs;
        entry.bestTrackId = match.trackId;
      }
      if (match.playedAt >= entry.lastPlayedAt) {
        entry.lastPlayedAt = match.playedAt;
        entry.lastCarName = p.carName;
        entry.lastColor = p.color;
        entry.name = p.name;
      }
    }
  }

  const players = Array.from(statsMap.values())
    .sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.podiums !== a.podiums) return b.podiums - a.podiums;
      if (b.races !== a.races) return b.races - a.races;
      const ta = a.bestTimeMs ?? Number.MAX_SAFE_INTEGER;
      const tb = b.bestTimeMs ?? Number.MAX_SAFE_INTEGER;
      return ta - tb;
    })
    .slice(0, 50);

  return {
    players,
    matches: matches.slice(0, 30),
    totalMatches: matches.length,
  };
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += ROOM_CODE_ALPHABET[crypto.randomInt(0, ROOM_CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function sendJson(ws: WebSocket | null, payload: unknown): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // ignore send error on closing socket
  }
}

function broadcastRoom(room: RoomState, payload: unknown, exceptPlayerId?: string): void {
  for (const player of room.players.values()) {
    if (exceptPlayerId && player.id === exceptPlayerId) continue;
    if (player.connected && player.socket) {
      sendJson(player.socket, payload);
    }
  }
}

function getRoomSummaries() {
  const list = [];
  for (const room of rooms.values()) {
    const activePlayers = Array.from(room.players.values()).filter((p) => p.connected);
    if (activePlayers.length === 0) continue;
    const host = room.players.get(room.hostId);
    list.push({
      code: room.code,
      hostName: host?.name ?? activePlayers[0].name,
      trackId: room.settings.trackId,
      mode: room.settings.mode,
      phase: room.phase,
      playerCount: activePlayers.length,
      maxPlayers: MAX_PLAYERS_PER_ROOM,
      fillWithAi: room.settings.fillWithAi,
    });
  }
  return list.sort((a, b) => b.playerCount - a.playerCount);
}

function broadcastRoomsList(): void {
  const msg = { type: 'rooms:list', rooms: getRoomSummaries() };
  for (const ws of allSockets) {
    const meta = socketMeta.get(ws);
    if (meta && !meta.roomCode) {
      sendJson(ws, msg);
    }
  }
}

function serializeRoomState(room: RoomState) {
  const players = Array.from(room.players.values())
    .sort((a, b) => a.slot - b.slot)
    .map((p) => ({
      id: p.id,
      name: p.name,
      carId: p.carId,
      carName: p.carName,
      color: p.color,
      ready: p.ready,
      isHost: p.id === room.hostId,
      connected: p.connected,
      finished: p.finished,
      finishTimeMs: p.finishTimeMs,
      bestLapMs: p.bestLapMs,
      slot: p.slot,
    }));

  return {
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    settings: room.settings,
    players,
    startedAtMs: room.startedAtMs,
    matchId: room.matchId,
    results: room.results,
    maxPlayers: MAX_PLAYERS_PER_ROOM,
  };
}

function broadcastRoomState(room: RoomState, notice?: string): void {
  room.lastActiveAtMs = Date.now();
  broadcastRoom(room, {
    type: 'room:state',
    room: serializeRoomState(room),
    notice: notice ?? null,
  });
}

function reassignSlots(room: RoomState): void {
  let idx = 0;
  for (const p of room.players.values()) {
    if (p.connected || room.phase !== 'lobby') {
      p.slot = idx++;
    }
  }
}

function rebuildResults(room: RoomState): MatchResultEntry[] {
  const list = Array.from(room.players.values());
  list.sort((a, b) => {
    if (a.finished && b.finished) return a.finishTimeMs - b.finishTimeMs;
    if (a.finished) return -1;
    if (b.finished) return 1;
    if (a.connected !== b.connected) return a.connected ? -1 : 1;
    return a.slot - b.slot;
  });

  return list.map((p, i) => ({
    playerId: p.id,
    name: p.name,
    carName: p.carName,
    color: p.color,
    position: i + 1,
    finished: p.finished,
    finishTimeMs: p.finishTimeMs,
    bestLapMs: p.bestLapMs,
  }));
}

function recordMatchIfWinnerExists(room: RoomState): void {
  const results = rebuildResults(room);
  room.results = results;

  const winner = results.find((r) => r.finished);
  if (!winner || !room.matchId) return;

  const existingIdx = leaderboardStore.matches.findIndex((m) => m.matchId === room.matchId);
  const record: LeaderboardMatchRecord = {
    matchId: room.matchId,
    roomCode: room.code,
    trackId: room.settings.trackId,
    mode: room.settings.mode,
    playedAt: new Date().toISOString(),
    winnerName: winner.name,
    winnerCarName: winner.carName,
    winnerTimeMs: winner.finishTimeMs,
    participants: results,
  };

  if (existingIdx >= 0) {
    leaderboardStore.matches[existingIdx] = record;
  } else {
    leaderboardStore.matches.unshift(record);
    if (leaderboardStore.matches.length > 500) {
      leaderboardStore.matches.length = 500;
    }
  }
  room.matchRecorded = true;
  saveLeaderboard(leaderboardStore);
}

function leaveCurrentRoom(ws: WebSocket, notifyDisconnect = false): void {
  const meta = socketMeta.get(ws);
  if (!meta || !meta.roomCode) return;

  const room = rooms.get(meta.roomCode);
  meta.roomCode = null;
  if (!room) return;

  const player = room.players.get(meta.playerId);
  if (!player) return;

  const playerName = player.name;
  player.connected = false;
  player.socket = null;

  if (room.phase === 'lobby') {
    room.players.delete(meta.playerId);
    reassignSlots(room);
  } else {
    broadcastRoom(room, {
      type: 'race:player_left',
      playerId: player.id,
      name: playerName,
    });
  }

  const remaining = Array.from(room.players.values()).filter((p) => p.connected);
  if (remaining.length === 0) {
    rooms.delete(room.code);
    broadcastRoomsList();
    return;
  }

  if (room.hostId === meta.playerId) {
    const nextHost = remaining[0];
    room.hostId = nextHost.id;
    nextHost.isHost = true;
    broadcastRoomState(
      room,
      `${playerName} salió de la sala. ${nextHost.name} ahora es el anfitrión.`
    );
  } else {
    broadcastRoomState(
      room,
      notifyDisconnect ? `${playerName} se desconectó.` : `${playerName} salió de la sala.`
    );
  }

  if (room.phase === 'racing' || room.phase === 'countdown') {
    const allDone = remaining.every((p) => p.finished);
    if (allDone && remaining.some((p) => p.finished)) {
      room.phase = 'finished';
      recordMatchIfWinnerExists(room);
      broadcastRoom(room, { type: 'race:results', room: serializeRoomState(room) });
    }
  }

  broadcastRoomsList();
}

function createOrJoinRoom(
  ws: WebSocket,
  meta: SocketMeta,
  mode: 'create' | 'join' | 'quick',
  payload: Record<string, unknown>
): void {
  leaveCurrentRoom(ws);

  const name = sanitizeText(payload.name, 20, 'Piloto');
  const carId = sanitizeText(payload.carId, 40, 'apex_gtr');
  const carName = sanitizeText(payload.carName, 40, 'Apex GT-R');
  const color = sanitizeColor(payload.color, '#f59e0b');
  const rawSettings = (payload.settings ?? {}) as Record<string, unknown>;

  let room: RoomState | undefined;

  if (mode === 'join') {
    const code = sanitizeText(payload.roomCode, 8, '').toUpperCase();
    if (!ROOM_CODE_RE.test(code)) {
      sendJson(ws, { type: 'error', message: 'Código de sala inválido (4 a 8 caracteres).' });
      return;
    }
    room = rooms.get(code);
    if (!room) {
      sendJson(ws, { type: 'error', message: `No se encontró la sala "${code}".` });
      return;
    }
    if (room.phase !== 'lobby') {
      sendJson(ws, { type: 'error', message: 'Esa carrera ya comenzó. Espera a que termine o crea otra sala.' });
      return;
    }
    const activeCount = Array.from(room.players.values()).filter((p) => p.connected).length;
    if (activeCount >= MAX_PLAYERS_PER_ROOM) {
      sendJson(ws, { type: 'error', message: 'La sala está llena (6/6 jugadores).' });
      return;
    }
  } else if (mode === 'quick') {
    for (const candidate of rooms.values()) {
      const activeCount = Array.from(candidate.players.values()).filter((p) => p.connected).length;
      if (candidate.phase === 'lobby' && activeCount > 0 && activeCount < MAX_PLAYERS_PER_ROOM) {
        room = candidate;
        break;
      }
    }
  }

  let isCreating = false;
  if (!room) {
    isCreating = true;
    const code = generateRoomCode();
    const settings: RoomSettings = {
      trackId: sanitizeTrackId(rawSettings.trackId, 'ciudad_madera'),
      mode: VALID_MODES.has(String(rawSettings.mode)) ? (rawSettings.mode as RaceMode) : 'race',
      timeOfDay: VALID_TIMES.has(String(rawSettings.timeOfDay))
        ? (rawSettings.timeOfDay as TimeOfDay)
        : 'auto',
      weather: VALID_WEATHERS.has(String(rawSettings.weather))
        ? (rawSettings.weather as WeatherMode)
        : 'despejado',
      fillWithAi: rawSettings.fillWithAi !== false,
    };
    room = {
      code,
      hostId: meta.playerId,
      phase: 'lobby',
      settings,
      players: new Map(),
      startedAtMs: null,
      matchId: null,
      matchRecorded: false,
      results: [],
      createdAtMs: Date.now(),
      lastActiveAtMs: Date.now(),
    };
    rooms.set(code, room);
  }

  const player: RoomPlayer = {
    id: meta.playerId,
    name,
    carId,
    carName,
    color,
    ready: isCreating,
    isHost: room.hostId === meta.playerId,
    connected: true,
    finished: false,
    finishTimeMs: 0,
    bestLapMs: null,
    slot: room.players.size,
    lastTelemetryAt: 0,
    socket: ws,
  };

  room.players.set(meta.playerId, player);
  reassignSlots(room);
  meta.roomCode = room.code;

  sendJson(ws, {
    type: 'room:joined',
    playerId: meta.playerId,
    room: serializeRoomState(room),
  });

  broadcastRoomState(
    room,
    isCreating ? `${name} creó la sala ${room.code}.` : `${name} se unió a la sala.`
  );
  broadcastRoomsList();
}

function handleMessage(ws: WebSocket, raw: string): void {
  const meta = socketMeta.get(ws);
  if (!meta) return;

  let msg: Record<string, unknown>;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return;
    msg = parsed as Record<string, unknown>;
  } catch {
    return;
  }

  const type = typeof msg.type === 'string' ? msg.type : '';
  const now = Date.now();

  if (type === 'rooms:request') {
    sendJson(ws, { type: 'rooms:list', rooms: getRoomSummaries() });
    return;
  }

  if (type === 'room:create') {
    createOrJoinRoom(ws, meta, 'create', msg);
    return;
  }

  if (type === 'room:join') {
    createOrJoinRoom(ws, meta, 'join', msg);
    return;
  }

  if (type === 'room:quick') {
    createOrJoinRoom(ws, meta, 'quick', msg);
    return;
  }

  if (type === 'room:leave') {
    leaveCurrentRoom(ws, false);
    sendJson(ws, { type: 'room:left' });
    sendJson(ws, { type: 'rooms:list', rooms: getRoomSummaries() });
    return;
  }

  const room = meta.roomCode ? rooms.get(meta.roomCode) : undefined;
  const player = room ? room.players.get(meta.playerId) : undefined;
  if (!room || !player) return;

  if (type === 'room:update_player') {
    if (now - meta.lastActionAt < 80) return;
    meta.lastActionAt = now;
    if (typeof msg.name === 'string') player.name = sanitizeText(msg.name, 20, player.name);
    if (typeof msg.carId === 'string') player.carId = sanitizeText(msg.carId, 40, player.carId);
    if (typeof msg.carName === 'string') player.carName = sanitizeText(msg.carName, 40, player.carName);
    if (typeof msg.color === 'string') player.color = sanitizeColor(msg.color, player.color);
    broadcastRoomState(room);
    broadcastRoomsList();
    return;
  }

  if (type === 'room:ready') {
    if (room.phase !== 'lobby') return;
    player.ready = Boolean(msg.ready);
    broadcastRoomState(
      room,
      player.ready ? `${player.name} está listo.` : `${player.name} canceló listo.`
    );
    return;
  }

  if (type === 'room:update_settings') {
    if (room.hostId !== player.id || room.phase !== 'lobby') return;
    const rawSettings = (msg.settings ?? {}) as Record<string, unknown>;
    if (rawSettings.trackId !== undefined) {
      room.settings.trackId = sanitizeTrackId(rawSettings.trackId, room.settings.trackId);
    }
    if (VALID_MODES.has(String(rawSettings.mode))) {
      room.settings.mode = rawSettings.mode as RaceMode;
    }
    if (VALID_TIMES.has(String(rawSettings.timeOfDay))) {
      room.settings.timeOfDay = rawSettings.timeOfDay as TimeOfDay;
    }
    if (VALID_WEATHERS.has(String(rawSettings.weather))) {
      room.settings.weather = rawSettings.weather as WeatherMode;
    }
    if (typeof rawSettings.fillWithAi === 'boolean') {
      room.settings.fillWithAi = rawSettings.fillWithAi;
    }
    broadcastRoomState(room);
    broadcastRoomsList();
    return;
  }

  if (type === 'room:start') {
    if (room.hostId !== player.id || room.phase !== 'lobby') return;
    const activePlayers = Array.from(room.players.values())
      .filter((p) => p.connected)
      .sort((a, b) => a.slot - b.slot);
    if (activePlayers.length === 0) return;

    // Reset previous match flags
    for (const p of room.players.values()) {
      p.finished = false;
      p.finishTimeMs = 0;
      p.bestLapMs = null;
    }
    room.matchId = `${room.code}-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
    room.matchRecorded = false;
    room.results = [];
    room.startedAtMs = Date.now();
    room.phase = 'racing';

    const grid = activePlayers.map((p, idx) => {
      p.slot = idx;
      return {
        playerId: p.id,
        name: p.name,
        carId: p.carId,
        carName: p.carName,
        color: p.color,
        slot: idx,
        isHost: p.id === room.hostId,
      };
    });

    broadcastRoom(room, {
      type: 'race:start',
      room: serializeRoomState(room),
      grid,
      matchId: room.matchId,
      startedAtMs: room.startedAtMs,
    });
    broadcastRoomsList();
    return;
  }

  if (type === 'room:reset_lobby') {
    if (room.hostId !== player.id) return;
    room.phase = 'lobby';
    room.startedAtMs = null;
    room.matchId = null;
    room.matchRecorded = false;
    room.results = [];
    // Drop disconnected ghosts before returning to lobby
    for (const [pid, p] of room.players.entries()) {
      if (!p.connected) {
        room.players.delete(pid);
      } else {
        p.finished = false;
        p.finishTimeMs = 0;
        p.bestLapMs = null;
        p.ready = p.id === room.hostId;
      }
    }
    reassignSlots(room);
    broadcastRoom(room, {
      type: 'room:returned_lobby',
      room: serializeRoomState(room),
    });
    broadcastRoomsList();
    return;
  }

  if (type === 'race:telemetry') {
    if (room.phase !== 'racing' && room.phase !== 'countdown') return;
    // Server-side rate limit (~25 msg/s max)
    if (now - player.lastTelemetryAt < 38) return;
    player.lastTelemetryAt = now;

    const puncArr = Array.isArray(msg.punctured) ? msg.punctured : [];
    const telemetry = {
      playerId: player.id,
      x: sanitizeFiniteNumber(msg.x, -25000, 25000, 0),
      y: sanitizeFiniteNumber(msg.y, -500, 500, 0),
      z: sanitizeFiniteNumber(msg.z, -25000, 25000, 0),
      yaw: sanitizeFiniteNumber(msg.yaw, -100, 100, 0),
      speed: sanitizeFiniteNumber(msg.speed, -120, 200, 0),
      steerAngle: sanitizeFiniteNumber(msg.steerAngle, -2, 2, 0),
      driftAngle: sanitizeFiniteNumber(msg.driftAngle, -3, 3, 0),
      gear: Math.round(sanitizeFiniteNumber(msg.gear, -1, 6, 1)),
      nitroActive: Boolean(msg.nitroActive),
      lap: Math.round(sanitizeFiniteNumber(msg.lap, 1, 20, 1)),
      sampleIdx: Math.round(sanitizeFiniteNumber(msg.sampleIdx, 0, 50000, 0)),
      totalProgress: sanitizeFiniteNumber(msg.totalProgress, -5, 50, 0),
      punctured: [
        Boolean(puncArr[0]),
        Boolean(puncArr[1]),
        Boolean(puncArr[2]),
        Boolean(puncArr[3]),
      ],
      bodyHealth: Math.round(sanitizeFiniteNumber(msg.bodyHealth, 0, 100, 100)),
      lightsOn: Boolean(msg.lightsOn),
      sirenOn: Boolean(msg.sirenOn),
    };

    broadcastRoom(room, { type: 'race:player_state', telemetry }, player.id);
    return;
  }

  if (type === 'race:finish') {
    if (room.phase !== 'racing' && room.phase !== 'finished') return;
    if (player.finished) return;

    const serverElapsed = room.startedAtMs ? Math.max(4000, Date.now() - room.startedAtMs) : 0;
    const clientMs = sanitizeFiniteNumber(msg.finishTimeMs, 4000, 3600000, serverElapsed);
    const finishMs =
      serverElapsed > 0
        ? Math.round(Math.max(4000, Math.min(clientMs, serverElapsed + 15000)))
        : Math.round(clientMs);
    const bestLapRaw = msg.bestLapMs;
    const bestLapMs =
      typeof bestLapRaw === 'number' && Number.isFinite(bestLapRaw) && bestLapRaw > 2000
        ? Math.round(bestLapRaw)
        : null;

    player.finished = true;
    player.finishTimeMs = finishMs;
    player.bestLapMs = bestLapMs;

    recordMatchIfWinnerExists(room);

    const activePlayers = Array.from(room.players.values()).filter((p) => p.connected);
    const allFinished = activePlayers.length > 0 && activePlayers.every((p) => p.finished);
    if (allFinished) {
      room.phase = 'finished';
    }

    broadcastRoom(room, {
      type: 'race:results',
      room: serializeRoomState(room),
      finishedPlayer: {
        playerId: player.id,
        name: player.name,
        finishTimeMs: finishMs,
        bestLapMs,
      },
    });
    broadcastRoomsList();
    return;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  // Public CORS headers so installed Android APK clients can query /api/leaderboard
  app.use('/api', (_req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, playersOnline: allSockets.size });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: getRoomSummaries() });
  });

  app.get('/api/leaderboard', (req, res) => {
    const rawTrack = typeof req.query.trackId === 'string' ? req.query.trackId.trim() : 'all';
    const trackFilter =
      rawTrack === 'all' || ALLOWED_TRACK_RE.test(rawTrack) ? rawTrack : 'all';
    res.json(computeLeaderboardSummary(trackFilter));
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 8192,
  });

  wss.on('connection', (ws) => {
    const playerId = crypto.randomUUID();
    const meta: SocketMeta = {
      playerId,
      roomCode: null,
      isAlive: true,
      lastActionAt: 0,
    };
    socketMeta.set(ws, meta);
    allSockets.add(ws);

    sendJson(ws, {
      type: 'welcome',
      playerId,
      rooms: getRoomSummaries(),
    });

    ws.on('pong', () => {
      const m = socketMeta.get(ws);
      if (m) m.isAlive = true;
    });

    ws.on('message', (data) => {
      handleMessage(ws, data.toString());
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws, true);
      allSockets.delete(ws);
    });

    ws.on('error', () => {
      leaveCurrentRoom(ws, true);
      allSockets.delete(ws);
    });
  });

  // Clean up dead connections & stale empty rooms every 25s
  const heartbeat = setInterval(() => {
    for (const ws of allSockets) {
      const meta = socketMeta.get(ws);
      if (!meta || !meta.isAlive) {
        leaveCurrentRoom(ws, true);
        allSockets.delete(ws);
        try {
          ws.terminate();
        } catch {
          // ignore
        }
        continue;
      }
      meta.isAlive = false;
      try {
        ws.ping();
      } catch {
        // ignore
      }
    }

    const cutoff = Date.now() - 1000 * 60 * 30;
    for (const [code, room] of rooms.entries()) {
      const active = Array.from(room.players.values()).some((p) => p.connected);
      if (!active || room.lastActiveAtMs < cutoff) {
        rooms.delete(code);
      }
    }
  }, 25000);

  wss.on('close', () => clearInterval(heartbeat));

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd && fs.existsSync(path.resolve(process.cwd(), 'vite.config.ts'))) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api|\/ws).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Poligon Racing server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
