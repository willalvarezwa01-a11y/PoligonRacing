import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  Fuel,
  Gamepad2,
  Maximize2,
  Minimize2,
  Move,
  Pause,
  Radio,
  RotateCcw,
  SlidersHorizontal,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import {
  computeHudViewportFactor,
  DEFAULT_HUD_LAYOUT,
  formatRaceTime,
  HUD_LAYOUT_PRESETS,
  HUD_WIDGET_LABELS,
  resolveResponsiveHudLayout,
} from '../game/racingCatalog';
import {
  CameraMode,
  HudLayout,
  HudWidgetId,
  RaceHudSnapshot,
  TransmissionMode,
} from '../game/racingTypes';
import { RaceTouchInput } from '../game/racingEngine3d';
import { SteeringWheelControl } from './SteeringWheelControl';
import { GearShifterControl, PedalsControl } from './VehicleDriveControls';
import { fastTapProps } from './fastTap';

interface RaceHudProps {
  hud: RaceHudSnapshot;
  maxGears: 5 | 6;
  radioLabel: string;
  showTouchControls: boolean;
  steerMode: 'wheel' | 'buttons';
  isFullscreen: boolean;
  hudLayout: HudLayout;
  editingLayout: boolean;
  onChangeEditingLayout: (editing: boolean) => void;
  onSaveHudLayout: (next: HudLayout) => void;
  onToggleTrans: () => void;
  onSetGear: (gear: number) => void;
  onShiftUp: () => void;
  onShiftDown: () => void;
  onCycleCamera: () => void;
  onCycleRadio: () => void;
  onToggleTouchControls: () => void;
  onToggleSteerMode: () => void;
  onToggleFullscreen: () => void;
  onOpenPause: () => void;
  onCallPitTow: () => void;
  onTouchInput: (partial: Partial<RaceTouchInput>) => void;
}

const CAMERA_LABELS: Record<CameraMode, string> = {
  chase: '3ra Pers.',
  wide: 'Lejana',
  hood: 'Cofre',
  cockpit: 'Cabina',
  aerial: 'Aérea',
};

const WIDGET_IDS: HudWidgetId[] = [
  'topLeft',
  'minimap',
  'topRight',
  'steering',
  'actions',
  'cluster',
  'shifter',
  'pedals',
];

function damageZoneColor(damagePct: number, punctured = false): string {
  if (punctured || damagePct >= 72) return '#ef4444';
  if (damagePct >= 42) return '#f97316';
  if (damagePct >= 16) return '#eab308';
  return '#22c55e';
}

function CarDamageDiagram({
  zoneDamage,
  bodyHealth,
  tires,
  puncturedTires,
}: {
  zoneDamage: RaceHudSnapshot['zoneDamage'];
  bodyHealth: number;
  tires: [number, number, number, number];
  puncturedTires: [boolean, boolean, boolean, boolean];
}) {
  const frontCol = damageZoneColor(zoneDamage.front);
  const rearCol = damageZoneColor(zoneDamage.rear);
  const leftCol = damageZoneColor(zoneDamage.left);
  const rightCol = damageZoneColor(zoneDamage.right);
  const coreCol = damageZoneColor(100 - bodyHealth);
  const wheelCols = [
    damageZoneColor(100 - tires[0], puncturedTires[0]),
    damageZoneColor(100 - tires[1], puncturedTires[1]),
    damageZoneColor(100 - tires[2], puncturedTires[2]),
    damageZoneColor(100 - tires[3], puncturedTires[3]),
  ];

  const hasDamage =
    bodyHealth < 85 ||
    puncturedTires.some(Boolean) ||
    zoneDamage.front >= 16 ||
    zoneDamage.rear >= 16 ||
    zoneDamage.left >= 16 ||
    zoneDamage.right >= 16;

  return (
    <div
      className="flex flex-col items-center justify-center shrink-0 pl-1.5 border-l border-white/10"
      title={`Carrocería ${bodyHealth}% | Frente ${Math.round(zoneDamage.front)}% · Izq ${Math.round(zoneDamage.left)}% · Der ${Math.round(zoneDamage.right)}% · Atrás ${Math.round(zoneDamage.rear)}%`}
    >
      <svg
        width={34}
        height={54}
        viewBox="0 0 40 66"
        className="drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]"
        aria-label="Estado visual del vehículo"
      >
        {/* Llantas: DI, DD, TI, TD */}
        <rect
          x="1.5"
          y="11"
          width="5.5"
          height="12"
          rx="1.5"
          fill={wheelCols[0]}
          stroke="#090d11"
          strokeWidth="1.2"
        />
        <rect
          x="33"
          y="11"
          width="5.5"
          height="12"
          rx="1.5"
          fill={wheelCols[1]}
          stroke="#090d11"
          strokeWidth="1.2"
        />
        <rect
          x="1.5"
          y="43"
          width="5.5"
          height="12"
          rx="1.5"
          fill={wheelCols[2]}
          stroke="#090d11"
          strokeWidth="1.2"
        />
        <rect
          x="33"
          y="43"
          width="5.5"
          height="12"
          rx="1.5"
          fill={wheelCols[3]}
          stroke="#090d11"
          strokeWidth="1.2"
        />

        {/* Frente / Cofre */}
        <path
          d="M8 8 Q20 2 32 8 L33 22 L7 22 Z"
          fill={frontCol}
          fillOpacity="0.92"
          stroke="#090d11"
          strokeWidth="1.2"
        />
        {/* Costado Izquierdo */}
        <path
          d="M7 22 L14.5 22 L14.5 47 L7 47 Z"
          fill={leftCol}
          fillOpacity="0.92"
          stroke="#090d11"
          strokeWidth="1.2"
        />
        {/* Costado Derecho */}
        <path
          d="M25.5 22 L33 22 L33 47 L25.5 47 Z"
          fill={rightCol}
          fillOpacity="0.92"
          stroke="#090d11"
          strokeWidth="1.2"
        />
        {/* Parte Trasera */}
        <path
          d="M7 47 L33 47 L31.5 59.5 Q20 63.5 8.5 59.5 Z"
          fill={rearCol}
          fillOpacity="0.92"
          stroke="#090d11"
          strokeWidth="1.2"
        />
        {/* Núcleo / Cabina y Motor */}
        <rect
          x="14.5"
          y="20"
          width="11"
          height="28"
          rx="2.5"
          fill={coreCol}
          fillOpacity="0.95"
          stroke="#090d11"
          strokeWidth="1.2"
        />
        {/* Parabrisas y medallón */}
        <path
          d="M11 21 L29 21 L26.5 27 L13.5 27 Z"
          fill="#0f172a"
          fillOpacity="0.82"
        />
        <path
          d="M13 43 L27 43 L28.5 48.5 L11.5 48.5 Z"
          fill="#0f172a"
          fillOpacity="0.82"
        />
      </svg>
      <span
        className={`text-[8px] font-mono font-bold leading-none mt-0.5 ${
          bodyHealth < 35 || puncturedTires.some(Boolean)
            ? 'text-[#f87171]'
            : hasDamage
              ? 'text-[#fbbf24]'
              : 'text-[#4ade80]'
        }`}
      >
        {puncturedTires.some(Boolean) ? 'LLANTA!' : `${bodyHealth}%`}
      </span>
    </div>
  );
}

export function RaceHud({
  hud,
  maxGears,
  radioLabel,
  showTouchControls,
  steerMode,
  isFullscreen,
  hudLayout,
  editingLayout,
  onChangeEditingLayout,
  onSaveHudLayout,
  onToggleTrans,
  onSetGear,
  onShiftUp,
  onShiftDown,
  onCycleCamera,
  onCycleRadio,
  onToggleTouchControls,
  onToggleSteerMode,
  onToggleFullscreen,
  onOpenPause,
  onCallPitTow,
  onTouchInput,
}: RaceHudProps) {
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [draftLayout, setDraftLayout] = useState<HudLayout>(hudLayout);
  const [selectedWidget, setSelectedWidget] = useState<HudWidgetId>('steering');
  const [viewportSize, setViewportSize] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  const dragRef = useRef<{
    id: HudWidgetId;
    startX: number;
    startY: number;
    origXPct: number;
    origYPct: number;
  } | null>(null);

  useEffect(() => {
    if (editingLayout) {
      setDraftLayout(
        structuredClone(
          resolveResponsiveHudLayout(hudLayout, viewportSize.w, viewportSize.h)
        )
      );
    }
  }, [editingLayout, hudLayout, viewportSize.w, viewportSize.h]);

  // Responsive scale factor & orientation listener so portrait, landscape phones, tablets & desktops never clip
  useEffect(() => {
    const updateViewport = () => {
      const stage = stageRef.current;
      const w = stage?.clientWidth || window.innerWidth;
      const h = stage?.clientHeight || window.innerHeight;
      setViewportSize({ w, h });
    };
    updateViewport();
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
    };
  }, []);

  const isPortraitPhone = viewportSize.w < 640 && viewportSize.h >= viewportSize.w;
  const viewportFactor = computeHudViewportFactor(viewportSize.w, viewportSize.h);
  const activeLayout = editingLayout
    ? draftLayout
    : resolveResponsiveHudLayout(hudLayout, viewportSize.w, viewportSize.h);

  // Draw crisp 2D circuit minimap with live racer positions
  useEffect(() => {
    const canvas = mapCanvasRef.current;
    if (!canvas || hud.trackOutline.length < 3) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const pt of hud.trackOutline) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.z < minZ) minZ = pt.z;
      if (pt.z > maxZ) maxZ = pt.z;
    }

    const pad = 12;
    const spanX = Math.max(10, maxX - minX);
    const spanZ = Math.max(10, maxZ - minZ);
    const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
    const offX = (w - spanX * scale) * 0.5 - minX * scale;
    const offY = (h - spanZ * scale) * 0.5 - minZ * scale;

    ctx.beginPath();
    hud.trackOutline.forEach((pt, idx) => {
      const px = pt.x * scale + offX;
      const py = pt.z * scale + offY;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    if (hud.trackClosed) {
      ctx.closePath();
    }
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(226,232,240,0.65)';
    ctx.stroke();

    if (!hud.trackClosed && hud.trackOutline.length >= 2) {
      const startPt = hud.trackOutline[0];
      const endPt = hud.trackOutline[hud.trackOutline.length - 1];
      ctx.beginPath();
      ctx.arc(startPt.x * scale + offX, startPt.z * scale + offY, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#090d11';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(endPt.x * scale + offX, endPt.z * scale + offY, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ef4444';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    for (const rp of hud.minimapPoints) {
      if (rp.isPlayer) continue;
      const px = rp.x * scale + offX;
      const py = rp.z * scale + offY;
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = rp.color;
      ctx.fill();
      ctx.strokeStyle = '#090d11';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Gasolinera / Pit Stop indicator on minimap
    if (hud.pitLocation) {
      const gx = hud.pitLocation.x * scale + offX;
      const gy = hud.pitLocation.z * scale + offY;
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(gx - 5, gy - 5, 10, 10);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(gx - 5, gy - 5, 10, 10);
      ctx.fillStyle = '#090d11';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('P', gx, gy + 0.5);
    }

    const playerPt = hud.minimapPoints.find((m) => m.isPlayer);
    if (playerPt) {
      const px = playerPt.x * scale + offX;
      const py = playerPt.z * scale + offY;
      ctx.beginPath();
      ctx.arc(px, py, 4.8, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }, [hud.minimapPoints, hud.trackOutline, hud.pitLocation, hud.trackClosed]);

  const handleWidgetDragStart = (
    id: HudWidgetId,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (!editingLayout) return;
    e.stopPropagation();
    e.preventDefault();
    setSelectedWidget(id);
    dragRef.current = {
      id,
      startX: e.clientX,
      startY: e.clientY,
      origXPct: draftLayout[id].xPct,
      origYPct: draftLayout[id].yPct,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleWidgetDragMove = (
    id: HudWidgetId,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    const drag = dragRef.current;
    const stage = stageRef.current;
    if (!editingLayout || !drag || drag.id !== id || !stage) return;
    e.stopPropagation();
    const rect = stage.getBoundingClientRect();
    const dxPct = ((e.clientX - drag.startX) / Math.max(120, rect.width)) * 100;
    const dyPct = ((e.clientY - drag.startY) / Math.max(120, rect.height)) * 100;
    const nx = Math.round(Math.max(0, Math.min(100, drag.origXPct + dxPct)) * 10) / 10;
    const ny = Math.round(Math.max(0, Math.min(100, drag.origYPct + dyPct)) * 10) / 10;

    setDraftLayout((prev) => ({
      ...prev,
      [id]: { ...prev[id], xPct: nx, yPct: ny },
    }));
  };

  const handleWidgetDragEnd = (id: HudWidgetId) => {
    if (dragRef.current?.id === id) {
      dragRef.current = null;
    }
  };

  const widgetWrapperProps = (id: HudWidgetId, extraClass = '') => {
    const cfg = activeLayout[id];
    const effectiveScale = Math.min(1.5, Math.max(0.45, cfg.scale * viewportFactor));
    const isSel = editingLayout && selectedWidget === id;
    const clampedX = Math.max(0, Math.min(100, cfg.xPct));
    const clampedY = Math.max(0, Math.min(100, cfg.yPct));
    return {
      onPointerDown: (e: React.PointerEvent<HTMLDivElement>) =>
        handleWidgetDragStart(id, e),
      onPointerMove: (e: React.PointerEvent<HTMLDivElement>) =>
        handleWidgetDragMove(id, e),
      onPointerUp: () => handleWidgetDragEnd(id),
      onPointerCancel: () => handleWidgetDragEnd(id),
      style: {
        left: `${clampedX}%`,
        top: `${clampedY}%`,
        transform: `translate(-${clampedX}%, -${clampedY}%) scale(${effectiveScale})`,
        transformOrigin: `${clampedX}% ${clampedY}%`,
        maxWidth: 'calc(100% - 4px)',
      } as React.CSSProperties,
      className: `absolute ${
        editingLayout
          ? `pointer-events-auto cursor-move touch-none rounded-xl p-1 ${
              isSel
                ? 'ring-2 ring-[#f59e0b] bg-[#f59e0b]/12 z-40'
                : 'ring-1 ring-white/35 z-30 hover:ring-[#38bdf8]'
            } ${cfg.visible ? 'opacity-100' : 'opacity-40'}`
          : 'pointer-events-auto'
      } ${extraClass}`,
    };
  };

  const isTouchWidget = (id: HudWidgetId) =>
    id === 'steering' || id === 'actions' || id === 'shifter' || id === 'pedals';

  const shouldRenderWidget = (id: HudWidgetId) => {
    if (editingLayout) return true;
    const cfg = activeLayout[id];
    if (!cfg.visible) return false;
    if (isTouchWidget(id) && !showTouchControls) return false;
    return true;
  };

  const transLabel: TransmissionMode = hud.trans;
  const rpmSegments = 14;
  const filledSegs = Math.round(hud.rpmNorm * rpmSegments);
  const selectedCfg = draftLayout[selectedWidget];

  return (
    <div
      ref={stageRef}
      className={`fixed safe-stage z-20 select-none overflow-hidden ${
        editingLayout ? 'bg-[#090d11]/45 pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      {/* CENTER OVERLAY: Countdown only so driving view stays clear */}
      {!editingLayout && hud.phase === 'countdown' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 pointer-events-none px-4">
          <div className="flex flex-col items-center">
            <div
              className="font-display font-extrabold text-[#f59e0b] drop-shadow-[0_6px_24px_rgba(0,0,0,0.9)] tabular-nums"
              style={{ fontSize: 'clamp(3.6rem, 11vw, 6.8rem)' }}
            >
              {hud.countdownText}
            </div>
            <div className="text-[11px] sm:text-xs font-mono text-[#eef2f5]/85 bg-[#090d11]/82 px-3 py-1 rounded border border-white/15 text-center">
              {transLabel === 'manual'
                ? 'Modo Manual · Usa ▲/▼ o E/Q para cambiar marchas'
                : 'Modo Automático · Presiona T en cualquier momento para Manual'}
            </div>
          </div>
        </div>
      )}

      {/* TOP-CENTER COMPACT NOTIFICATIONS (never blocks the road or car) */}
      {!editingLayout && hud.phase !== 'countdown' && (
        <div className="absolute top-1.5 sm:top-2.5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1 pointer-events-none w-full max-w-[min(86vw,340px)] px-2">
          {hud.banner && (
            <div className="px-2.5 py-1 sm:px-3 sm:py-1 rounded-md bg-[#090d11]/82 border border-[#f59e0b]/45 text-[11px] sm:text-xs font-mono font-bold tracking-wide text-[#fde68a] shadow-lg animate-race-fade-up text-center leading-tight max-w-full">
              {hud.banner}
            </div>
          )}

          {hud.wrongWay && (
            <div className="px-3 py-1 rounded-md bg-[#450a0a]/90 border border-[#ef4444]/80 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-[#fecaca] shadow-lg text-center">
              ¡Sentido Contrario!
            </div>
          )}

          {hud.inPitZone && hud.pitProgress > 0 && hud.pitProgress < 1 && (
            <div className="w-[min(76vw,215px)] px-2.5 py-1.5 rounded-lg bg-[#064e3b]/90 border border-[#22c55e]/80 shadow-lg">
              <div className="flex items-center justify-between text-[10px] font-mono font-bold text-[#86efac] leading-none">
                <span className="flex items-center gap-1">
                  <Fuel className="w-3 h-3" />
                  PITS
                </span>
                <span>{Math.round(hud.pitProgress * 100)}%</span>
              </div>
              <div className="h-1.5 mt-1 rounded bg-[#090d11] overflow-hidden">
                <div
                  className="h-full bg-[#22c55e] transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.pitProgress * 100)}%` }}
                />
              </div>
            </div>
          )}

          {hud.needsPitAssist && (
            <button
              type="button"
              {...fastTapProps('hud-tow', onCallPitTow)}
              className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#7f1d1d]/92 hover:bg-[#991b1b] border border-[#f87171]/80 text-[10px] sm:text-[11px] font-mono font-bold text-white shadow-lg cursor-pointer leading-tight"
            >
              <Truck className="w-3.5 h-3.5 text-[#fbbf24] shrink-0" />
              <span>
                {hud.totaled
                  ? 'DESTRUIDO'
                  : hud.fuelPct <= 0
                    ? 'SIN GAS'
                    : hud.bodyHealth < 25
                      ? 'DAÑADO'
                      : 'PONCHADA'}{' '}
                · Grúa (+4s)
              </span>
            </button>
          )}
        </div>
      )}

      {/* 1. TOP-LEFT TELEMETRY (Position, Lap, Timers) */}
      {shouldRenderWidget('topLeft') && (
        <div {...widgetWrapperProps('topLeft')}>
          {editingLayout && (
            <div className="pointer-events-none flex items-center gap-1 px-1.5 py-0.5 mb-1 rounded bg-[#090d11]/90 text-[9px] font-mono font-bold text-[#f59e0b]">
              <Move className="w-2.5 h-2.5" />
              Posición / Tiempos
            </div>
          )}
          <div
            className={`bg-[#090d11]/86 border border-white/15 rounded-xl px-3 py-2 shadow-lg ${
              editingLayout ? 'pointer-events-none' : ''
            }`}
          >
            <div className="flex items-baseline gap-2.5">
              <div>
                <div className="text-[9px] font-semibold text-[#eef2f5]/60 uppercase">
                  Posición
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold leading-none text-[#f59e0b] tabular-nums">
                  {hud.position}°
                  <span className="text-sm text-[#eef2f5]/50 font-bold">
                    /{hud.totalRacers}
                  </span>
                </div>
              </div>

              <div className="h-7 w-px bg-white/15" />

              <div>
                <div className="text-[9px] font-semibold text-[#eef2f5]/60 uppercase">
                  {hud.trackClosed ? 'Vuelta' : 'Ruta'}
                </div>
                {hud.trackClosed ? (
                  <div className="font-display text-2xl sm:text-3xl font-extrabold leading-none text-[#eef2f5] tabular-nums">
                    {hud.lap}
                    <span className="text-sm text-[#eef2f5]/50 font-bold">
                      /{hud.totalLaps}
                    </span>
                  </div>
                ) : (
                  <div className="font-display text-xl sm:text-2xl font-extrabold leading-none text-[#38bdf8] tabular-nums">
                    A→B
                  </div>
                )}
              </div>
            </div>

            <div className="mt-1.5 pt-1.5 border-t border-white/10 grid grid-cols-2 gap-x-2.5 gap-y-0.5 text-[10px] font-mono tabular-nums">
              <span className="text-[#eef2f5]/60">Total</span>
              <span className="text-right font-bold text-[#eef2f5]">
                {formatRaceTime(hud.raceTimeMs)}
              </span>
              <span className="text-[#eef2f5]/60">
                {hud.trackClosed ? 'Vuelta' : 'Tramo'}
              </span>
              <span className="text-right text-[#38bdf8]">
                {formatRaceTime(hud.currentLapMs)}
              </span>
              <span className="text-[#eef2f5]/60">Mejor</span>
              <span className="text-right text-[#4ade80]">
                {formatRaceTime(hud.bestLapMs)}
              </span>
            </div>
            {hud.standings.some((s) => s.isRemote) && (
              <div className="mt-1 pt-1 border-t border-white/10 flex items-center justify-between text-[9px] font-mono font-bold text-[#38bdf8]">
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e] animate-pulse" />
                  EN LÍNEA
                </span>
                <span>
                  {hud.standings.filter((s) => s.isPlayer || s.isRemote).length} pilotos
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. MINIMAP */}
      {shouldRenderWidget('minimap') && (
        <div {...widgetWrapperProps('minimap')}>
          {editingLayout && (
            <div className="pointer-events-none flex items-center gap-1 px-1.5 py-0.5 mb-1 rounded bg-[#090d11]/90 text-[9px] font-mono font-bold text-[#f59e0b]">
              <Move className="w-2.5 h-2.5" />
              Minimapa
            </div>
          )}
          <div
            className={`bg-[#090d11]/82 border border-white/15 rounded-xl p-1.5 shadow-lg ${
              editingLayout ? 'pointer-events-none' : ''
            }`}
          >
            <canvas ref={mapCanvasRef} width={110} height={86} className="block" />
          </div>
        </div>
      )}

      {/* 3. TOP-RIGHT ACTION BUTTONS */}
      {shouldRenderWidget('topRight') && (
        <div {...widgetWrapperProps('topRight')}>
          {editingLayout && (
            <div className="pointer-events-none flex items-center gap-1 px-1.5 py-0.5 mb-1 rounded bg-[#090d11]/90 text-[9px] font-mono font-bold text-[#f59e0b]">
              <Move className="w-2.5 h-2.5" />
              Botones Superiores
            </div>
          )}
          <div
            className={`flex flex-wrap items-center justify-end gap-1 sm:gap-1.5 ${
              isPortraitPhone ? 'max-w-[148px]' : 'max-w-[60vw]'
            } ${editingLayout ? 'pointer-events-none' : ''}`}
          >
            <button
              type="button"
              {...fastTapProps('hud-trans', onToggleTrans)}
              title="Cambiar Automático / Manual (Tecla T)"
              className={`px-2.5 py-1.5 sm:py-2 rounded-lg border text-[11px] sm:text-xs font-mono font-bold transition-colors cursor-pointer whitespace-nowrap shadow ${
                transLabel === 'manual'
                  ? 'bg-[#f59e0b] border-[#fde68a] text-[#090d11]'
                  : 'bg-[#090d11]/86 border-[#38bdf8]/50 text-[#38bdf8]'
              }`}
            >
              {transLabel === 'manual' ? 'MANUAL' : 'AUTO'}
            </button>

            <button
              type="button"
              {...fastTapProps('hud-cam', onCycleCamera)}
              title="Cambiar cámara (Tecla C)"
              className="flex items-center gap-1 px-2 py-1.5 sm:py-2 rounded-lg bg-[#090d11]/86 hover:bg-[#16202a] border border-white/15 text-xs font-semibold text-[#eef2f5] cursor-pointer whitespace-nowrap shadow"
            >
              <Camera className="w-3.5 h-3.5 text-[#f59e0b]" />
              <span className="hidden md:inline">{CAMERA_LABELS[hud.cameraMode]}</span>
            </button>

            <button
              type="button"
              {...fastTapProps('hud-radio', onCycleRadio)}
              title="Cambiar música / radio"
              className="flex items-center gap-1 px-2 py-1.5 sm:py-2 rounded-lg bg-[#090d11]/86 hover:bg-[#16202a] border border-white/15 text-xs font-semibold text-[#eef2f5] cursor-pointer whitespace-nowrap shadow max-w-[140px]"
            >
              <Radio className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
              <span className="truncate hidden lg:inline">{radioLabel}</span>
            </button>

            <button
              type="button"
              {...fastTapProps('hud-touch', onToggleTouchControls)}
              title="Mostrar u ocultar pedales y volante"
              className={`flex items-center gap-1 px-2 py-1.5 sm:py-2 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap shadow ${
                showTouchControls
                  ? 'bg-[#16202a] border-[#f59e0b]/60 text-[#f59e0b]'
                  : 'bg-[#090d11]/86 border-white/15 text-[#eef2f5]/80'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              {...fastTapProps('hud-layout', () => onChangeEditingLayout(true))}
              title="Editar layout de la interfaz"
              className="flex items-center gap-1 px-2 py-1.5 sm:py-2 rounded-lg bg-[#090d11]/86 hover:bg-[#16202a] border border-[#38bdf8]/45 text-xs font-semibold text-[#38bdf8] cursor-pointer whitespace-nowrap shadow"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              {...fastTapProps('hud-fullscreen', onToggleFullscreen)}
              title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla grande'}
              aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
              className="flex items-center gap-1 px-2 py-1.5 sm:py-2 rounded-lg bg-[#090d11]/86 hover:bg-[#16202a] border border-white/15 text-xs font-semibold text-[#eef2f5] cursor-pointer whitespace-nowrap shadow"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5 text-[#f59e0b]" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 text-[#f59e0b]" />
              )}
            </button>

            <button
              type="button"
              {...fastTapProps('hud-pause', onOpenPause)}
              aria-label="Pausa"
              className="flex items-center gap-1 px-2.5 py-1.5 sm:py-2 rounded-lg bg-[#090d11]/86 hover:bg-[#16202a] border border-white/15 text-xs font-bold text-[#eef2f5] cursor-pointer whitespace-nowrap shadow"
            >
              <Pause className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Pausa</span>
            </button>
          </div>
        </div>
      )}

      {/* 4. STEERING WHEEL / ARROWS */}
      {shouldRenderWidget('steering') && (
        <div {...widgetWrapperProps('steering')}>
          {editingLayout && (
            <div className="pointer-events-none flex items-center gap-1 px-1.5 py-0.5 mb-1 rounded bg-[#090d11]/90 text-[9px] font-mono font-bold text-[#f59e0b]">
              <Move className="w-2.5 h-2.5" />
              Volante
            </div>
          )}
          <div
            className={`flex flex-col items-center gap-1 ${
              editingLayout ? 'pointer-events-none' : ''
            }`}
          >
            <button
              type="button"
              {...fastTapProps('steer-mode', onToggleSteerMode)}
              className="px-2 py-0.5 rounded bg-[#090d11]/85 border border-white/15 text-[10px] font-mono text-[#eef2f5]/75 cursor-pointer"
            >
              {steerMode === 'wheel' ? 'Volante' : 'Flechas'}
            </button>
            {steerMode === 'wheel' ? (
              <SteeringWheelControl onSteer={(val) => onTouchInput({ steer: val })} />
            ) : (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onTouchInput({ steer: -1 });
                  }}
                  onPointerUp={() => onTouchInput({ steer: 0 })}
                  onPointerCancel={() => onTouchInput({ steer: 0 })}
                  className="w-16 h-16 rounded-xl bg-[#090d11]/88 active:bg-[#f59e0b] active:text-[#090d11] border-2 border-white/25 flex items-center justify-center touch-none cursor-pointer"
                  aria-label="Girar izquierda"
                >
                  <ChevronLeft className="w-8 h-8" />
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onTouchInput({ steer: 1 });
                  }}
                  onPointerUp={() => onTouchInput({ steer: 0 })}
                  onPointerCancel={() => onTouchInput({ steer: 0 })}
                  className="w-16 h-16 rounded-xl bg-[#090d11]/88 active:bg-[#f59e0b] active:text-[#090d11] border-2 border-white/25 flex items-center justify-center touch-none cursor-pointer"
                  aria-label="Girar derecha"
                >
                  <ChevronRight className="w-8 h-8" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. NITRO & DRIFT ACTION BUTTONS */}
      {shouldRenderWidget('actions') && (
        <div {...widgetWrapperProps('actions')}>
          {editingLayout && (
            <div className="pointer-events-none flex items-center gap-1 px-1.5 py-0.5 mb-1 rounded bg-[#090d11]/90 text-[9px] font-mono font-bold text-[#f59e0b]">
              <Move className="w-2.5 h-2.5" />
              Nitro / Drift
            </div>
          )}
          <div
            className={`flex gap-1.5 sm:gap-2 ${
              isPortraitPhone ? 'flex-row' : 'flex-col'
            } ${editingLayout ? 'pointer-events-none' : ''}`}
          >
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onTouchInput({ nitro: true });
              }}
              onPointerUp={() => onTouchInput({ nitro: false })}
              onPointerCancel={() => onTouchInput({ nitro: false })}
              className={`px-3 py-2.5 rounded-xl border-2 font-mono text-xs font-black flex items-center gap-1 touch-none cursor-pointer shadow-lg ${
                hud.nitroActive
                  ? 'bg-[#06b6d4] border-[#cffafe] text-[#090d11]'
                  : 'bg-[#090d11]/88 border-[#06b6d4]/70 text-[#22d3ee]'
              }`}
            >
              <Zap className="w-4 h-4" />
              NITRO
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onTouchInput({ drift: true });
              }}
              onPointerUp={() => onTouchInput({ drift: false })}
              onPointerCancel={() => onTouchInput({ drift: false })}
              className={`px-3 py-2.5 rounded-xl border-2 font-mono text-xs font-black flex items-center gap-1 touch-none cursor-pointer shadow-lg ${
                hud.drifting
                  ? 'bg-[#f59e0b] border-[#fef08a] text-[#090d11]'
                  : 'bg-[#090d11]/88 border-[#f59e0b]/70 text-[#f59e0b]'
              }`}
            >
              <Flame className="w-4 h-4" />
              DRIFT
            </button>
          </div>
        </div>
      )}

      {/* 6. SPEEDOMETER & RPM CLUSTER */}
      {shouldRenderWidget('cluster') && (
        <div {...widgetWrapperProps('cluster')}>
          {editingLayout && (
            <div className="pointer-events-none flex items-center gap-1 px-1.5 py-0.5 mb-1 rounded bg-[#090d11]/90 text-[9px] font-mono font-bold text-[#f59e0b]">
              <Move className="w-2.5 h-2.5" />
              Velocímetro
            </div>
          )}
          <div
            className={`bg-[#090d11]/88 border border-white/15 rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 shadow-xl ${
              isPortraitPhone ? 'min-w-[168px]' : 'min-w-[186px] sm:min-w-[228px]'
            } ${editingLayout ? 'pointer-events-none' : ''}`}
          >
            <div className="flex items-center gap-2.5">
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-3xl sm:text-5xl font-extrabold leading-none text-[#eef2f5] tabular-nums">
                      {hud.speedKmh}
                    </div>
                    <div className="text-[9px] sm:text-[10px] font-mono text-[#eef2f5]/55 mt-0.5">
                      KM/H · {hud.trans === 'manual' ? 'MANUAL' : 'AUTO'}
                    </div>
                  </div>

                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-[#121a24] border border-white/15 flex flex-col items-center justify-center">
                    <span className="text-[8px] sm:text-[9px] font-mono text-[#eef2f5]/50 leading-none">
                      VEL
                    </span>
                    <span
                      className={`font-display text-xl sm:text-3xl font-extrabold leading-none mt-0.5 ${
                        hud.gear === 'R'
                          ? 'text-[#f87171]'
                          : hud.gear === 'N'
                            ? 'text-white'
                            : hud.rpmNorm > 0.85
                              ? 'text-[#f59e0b]'
                              : 'text-[#4ade80]'
                      }`}
                    >
                      {hud.gear}
                    </span>
                  </div>
                </div>

                <div className="mt-1.5 flex items-center gap-0.5">
                  {Array.from({ length: rpmSegments }).map((_, idx) => {
                    const lit = idx < filledSegs;
                    const segColor =
                      idx >= rpmSegments - 3
                        ? 'bg-[#ef4444]'
                        : idx >= rpmSegments - 6
                          ? 'bg-[#f59e0b]'
                          : 'bg-[#22c55e]';
                    return (
                      <span
                        key={idx}
                        className={`h-1.5 sm:h-2 flex-1 rounded-[2px] ${
                          lit ? segColor : 'bg-white/10'
                        }`}
                      />
                    );
                  })}
                </div>

                <div className="mt-1.5 flex items-center gap-1.5">
                  <span className="text-[9px] sm:text-[10px] font-mono font-bold text-[#22d3ee]">
                    N2O
                  </span>
                  <div className="flex-1 h-1.5 rounded bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#06b6d4] transition-[width] duration-75"
                      style={{ width: `${hud.nitro}%` }}
                    />
                  </div>
                  <span className="text-[9px] sm:text-[10px] font-mono text-[#eef2f5]/70 tabular-nums w-7 text-right">
                    {hud.nitro}%
                  </span>
                </div>

                {/* Fuel & Body Health */}
                <div className="mt-1 flex items-center gap-1.5">
                  <Fuel
                    className={`w-3 h-3 shrink-0 ${
                      hud.fuelPct < 20
                        ? 'text-[#ef4444]'
                        : hud.fuelPct < 45
                          ? 'text-[#f59e0b]'
                          : 'text-[#4ade80]'
                    }`}
                  />
                  <div className="flex-1 h-1.5 rounded bg-white/10 overflow-hidden">
                    <div
                      className={`h-full transition-[width] duration-75 ${
                        hud.fuelPct < 20
                          ? 'bg-[#ef4444]'
                          : hud.fuelPct < 45
                            ? 'bg-[#f59e0b]'
                            : 'bg-[#22c55e]'
                      }`}
                      style={{ width: `${hud.fuelPct}%` }}
                    />
                  </div>
                  <span className="text-[9px] sm:text-[10px] font-mono text-[#eef2f5]/80 tabular-nums w-7 text-right">
                    {hud.fuelPct}%
                  </span>
                </div>
              </div>

              <CarDamageDiagram
                zoneDamage={hud.zoneDamage}
                bodyHealth={hud.bodyHealth}
                tires={hud.tires}
                puncturedTires={hud.puncturedTires}
              />
            </div>

            <div className="mt-1.5 pt-1 border-t border-white/10 flex items-center justify-between gap-2 text-[9px] font-mono tabular-nums">
              <span className="text-[#f59e0b] font-bold">
                ODO {hud.odometerKm.toFixed(1)}km
              </span>
              <div className="flex items-center gap-1">
                {(['DI', 'DD', 'TI', 'TD'] as const).map((lbl, idx) => {
                  const punc = hud.puncturedTires[idx];
                  const val = hud.tires[idx];
                  return (
                    <span
                      key={lbl}
                      title={`${lbl}: ${punc ? 'Ponchada' : `${val}%`}`}
                      className={`px-1 py-0.5 rounded border text-[8px] font-bold leading-none ${
                        punc
                          ? 'bg-[#7f1d1d] border-[#ef4444] text-[#fca5a5]'
                          : val < 35
                            ? 'bg-[#451a03] border-[#f59e0b] text-[#fde047]'
                            : 'bg-[#052e16] border-[#22c55e]/60 text-[#86efac]'
                      }`}
                    >
                      {punc ? `${lbl}!` : `${val}`}
                    </span>
                  );
                })}
                {hud.puncturedTires.some(Boolean) && (
                  <AlertTriangle className="w-3 h-3 text-[#ef4444]" />
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7. GEAR SHIFTER */}
      {shouldRenderWidget('shifter') && (
        <div {...widgetWrapperProps('shifter')}>
          {editingLayout && (
            <div className="pointer-events-none flex items-center gap-1 px-1.5 py-0.5 mb-1 rounded bg-[#090d11]/90 text-[9px] font-mono font-bold text-[#f59e0b]">
              <Move className="w-2.5 h-2.5" />
              Cambios
            </div>
          )}
          <div className={editingLayout ? 'pointer-events-none' : ''}>
            <GearShifterControl
              gear={hud.gear}
              maxGears={maxGears}
              trans={hud.trans}
              onToggleTrans={onToggleTrans}
              onSetGear={onSetGear}
              onShiftUp={onShiftUp}
              onShiftDown={onShiftDown}
            />
          </div>
        </div>
      )}

      {/* 8. PEDALS */}
      {shouldRenderWidget('pedals') && (
        <div {...widgetWrapperProps('pedals')}>
          {editingLayout && (
            <div className="pointer-events-none flex items-center gap-1 px-1.5 py-0.5 mb-1 rounded bg-[#090d11]/90 text-[9px] font-mono font-bold text-[#f59e0b]">
              <Move className="w-2.5 h-2.5" />
              Pedales
            </div>
          )}
          <div className={editingLayout ? 'pointer-events-none' : ''}>
            <PedalsControl
              trans={hud.trans}
              onGas={(pressed) => onTouchInput({ gas: pressed })}
              onBrake={(pressed) => onTouchInput({ brake: pressed })}
            />
          </div>
        </div>
      )}

      {/* LIVE LAYOUT EDITOR INSPECTOR BAR */}
      {editingLayout && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[min(94vw,520px)] max-h-[82dvh] overflow-y-auto racing-scroll rounded-xl bg-[#0d131a]/96 border border-[#f59e0b]/60 shadow-2xl p-3 sm:p-4 space-y-2.5 pointer-events-auto"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#f59e0b]" />
              <span className="font-display text-lg font-extrabold uppercase">
                Personalizar Interfaz
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDraftLayout(structuredClone(DEFAULT_HUD_LAYOUT))}
                title="Restablecer diseño"
                className="p-1.5 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-[#f59e0b] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onChangeEditingLayout(false)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-xs font-bold cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveHudLayout(draftLayout);
                  onChangeEditingLayout(false);
                }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d11] text-xs font-extrabold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Guardar
              </button>
            </div>
          </div>

          <p className="text-[11px] text-[#eef2f5]/70">
            Arrastra cualquier botón, velocímetro, volante, caja o pedal por la pantalla. Selecciona uno abajo para cambiar su tamaño o visibilidad:
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedWidget}
              onChange={(e) => setSelectedWidget(e.target.value as HudWidgetId)}
              className="flex-1 min-w-[150px] bg-[#16202a] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#eef2f5] cursor-pointer"
            >
              {WIDGET_IDS.map((id) => (
                <option key={id} value={id}>
                  {HUD_WIDGET_LABELS[id]}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-[#eef2f5]/75">
                {Math.round(selectedCfg.scale * 100)}%
              </span>
              <input
                type="range"
                min={65}
                max={170}
                step={5}
                value={Math.round(selectedCfg.scale * 100)}
                onChange={(e) =>
                  setDraftLayout((prev) => ({
                    ...prev,
                    [selectedWidget]: {
                      ...prev[selectedWidget],
                      scale: Number(e.target.value) / 100,
                    },
                  }))
                }
                className="w-24 accent-[#f59e0b] cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                setDraftLayout((prev) => ({
                  ...prev,
                  [selectedWidget]: {
                    ...prev[selectedWidget],
                    visible: !prev[selectedWidget].visible,
                  },
                }))
              }
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                selectedCfg.visible
                  ? 'bg-[#22c55e]/15 border-[#22c55e] text-[#4ade80]'
                  : 'bg-[#ef4444]/15 border-[#ef4444] text-[#fca5a5]'
              }`}
            >
              {selectedCfg.visible ? (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  Visible
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  Oculto
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto racing-scroll pt-1">
            {Object.entries(HUD_LAYOUT_PRESETS).map(([key, preset]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDraftLayout(structuredClone(preset.layout))}
                className="px-2.5 py-1 rounded-md bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
