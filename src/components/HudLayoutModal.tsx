import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  Flame,
  Move,
  RotateCcw,
  SlidersHorizontal,
  X,
  Zap,
} from 'lucide-react';
import {
  computeHudViewportFactor,
  DEFAULT_HUD_LAYOUT,
  HUD_LAYOUT_PRESETS,
  HUD_WIDGET_LABELS,
  resolveResponsiveHudLayout,
} from '../game/racingCatalog';
import { HudLayout, HudWidgetId } from '../game/racingTypes';

interface HudLayoutModalProps {
  layout: HudLayout;
  onSave: (next: HudLayout) => void;
  onClose: () => void;
}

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

export function HudLayoutModal({ layout, onSave, onClose }: HudLayoutModalProps) {
  const [stageSize, setStageSize] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));
  const [draft, setDraft] = useState<HudLayout>(() =>
    structuredClone(
      resolveResponsiveHudLayout(
        layout,
        typeof window !== 'undefined' ? window.innerWidth : 1280,
        typeof window !== 'undefined' ? window.innerHeight : 720
      )
    )
  );
  const [selectedId, setSelectedId] = useState<HudWidgetId>('steering');
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    id: HudWidgetId;
    startX: number;
    startY: number;
    origXPct: number;
    origYPct: number;
  } | null>(null);

  useEffect(() => {
    const updateSize = () => {
      const stage = stageRef.current;
      const w = stage?.clientWidth || window.innerWidth;
      const h = stage?.clientHeight || window.innerHeight;
      setStageSize({ w, h });
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    window.addEventListener('orientationchange', updateSize);
    return () => {
      window.removeEventListener('resize', updateSize);
      window.removeEventListener('orientationchange', updateSize);
    };
  }, []);

  const viewportFactor = computeHudViewportFactor(stageSize.w, stageSize.h);
  const selectedCfg = draft[selectedId];

  const handlePointerDownWidget = (
    id: HudWidgetId,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.stopPropagation();
    setSelectedId(id);
    dragRef.current = {
      id,
      startX: e.clientX,
      startY: e.clientY,
      origXPct: draft[id].xPct,
      origYPct: draft[id].yPct,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handlePointerMoveWidget = (
    id: HudWidgetId,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    const drag = dragRef.current;
    const stage = stageRef.current;
    if (!drag || drag.id !== id || !stage) return;
    e.stopPropagation();
    const rect = stage.getBoundingClientRect();
    const dxPct = ((e.clientX - drag.startX) / Math.max(120, rect.width)) * 100;
    const dyPct = ((e.clientY - drag.startY) / Math.max(120, rect.height)) * 100;

    const nx = Math.round(Math.max(0, Math.min(100, drag.origXPct + dxPct)) * 10) / 10;
    const ny = Math.round(Math.max(0, Math.min(100, drag.origYPct + dyPct)) * 10) / 10;

    setDraft((prev) => ({
      ...prev,
      [id]: { ...prev[id], xPct: nx, yPct: ny },
    }));
  };

  const handlePointerUpWidget = (id: HudWidgetId) => {
    if (dragRef.current?.id === id) {
      dragRef.current = null;
    }
  };

  const updateSelected = (patch: Partial<HudLayout[HudWidgetId]>) => {
    setDraft((prev) => ({
      ...prev,
      [selectedId]: { ...prev[selectedId], ...patch },
    }));
  };

  const renderPreviewContent = (id: HudWidgetId) => {
    switch (id) {
      case 'topLeft':
        return (
          <div className="bg-[#090d11]/92 border border-white/20 rounded-xl px-3 py-2 text-xs">
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-2xl font-extrabold text-[#f59e0b] leading-none">
                1°<span className="text-xs text-white/50">/6</span>
              </span>
              <span className="font-display text-2xl font-extrabold text-white leading-none">
                1<span className="text-xs text-white/50">/3</span>
              </span>
            </div>
            <div className="text-[10px] font-mono text-[#38bdf8] mt-1">00:42.18</div>
          </div>
        );
      case 'minimap':
        return (
          <div className="bg-[#090d11]/92 border border-white/20 rounded-xl p-2 w-[92px] h-[72px] flex items-center justify-center">
            <svg viewBox="0 0 80 60" className="w-full h-full">
              <path
                d="M14,44 C8,22 24,10 46,14 C68,18 72,38 56,48 C40,54 20,52 14,44 Z"
                fill="none"
                stroke="#cbd5e1"
                strokeWidth="4"
              />
              <circle cx="46" cy="14" r="4" fill="#f59e0b" />
            </svg>
          </div>
        );
      case 'topRight':
        return (
          <div className="flex items-center gap-1 bg-[#090d11]/92 border border-white/20 rounded-xl px-2 py-1.5 text-[10px] font-mono font-bold">
            <span className="px-1.5 py-0.5 rounded bg-[#f59e0b] text-[#090d11]">AUTO</span>
            <span className="px-1.5 py-0.5 rounded bg-white/10">CAM</span>
            <span className="px-1.5 py-0.5 rounded bg-white/10">PAUSA</span>
          </div>
        );
      case 'steering':
        return (
          <div className="w-26 h-26 rounded-full bg-[#16202a]/92 border-[6px] border-[#334155] flex items-center justify-center shadow-lg">
            <span className="text-[10px] font-mono font-bold text-[#f59e0b]">VOLANTE</span>
          </div>
        );
      case 'actions':
        return (
          <div className="flex flex-col gap-1.5">
            <div className="px-2.5 py-1.5 rounded-lg bg-[#090d11]/92 border border-[#06b6d4] text-[10px] font-mono font-black text-[#22d3ee] flex items-center gap-1">
              <Zap className="w-3 h-3" />
              NITRO
            </div>
            <div className="px-2.5 py-1.5 rounded-lg bg-[#090d11]/92 border border-[#f59e0b] text-[10px] font-mono font-black text-[#f59e0b] flex items-center gap-1">
              <Flame className="w-3 h-3" />
              DRIFT
            </div>
          </div>
        );
      case 'cluster':
        return (
          <div className="bg-[#090d11]/92 border border-white/20 rounded-xl px-3 py-2 min-w-[144px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-2xl font-extrabold leading-none">248</span>
              <span className="px-2 py-0.5 rounded bg-[#16202a] text-sm font-display font-bold text-[#4ade80]">
                5
              </span>
            </div>
            <div className="h-1.5 mt-1.5 rounded bg-[#22c55e]/80 w-4/5" />
            <div className="mt-1 flex items-center justify-between text-[9px] font-mono text-[#f59e0b]">
              <span>ODO 12.4</span>
              <span className="text-[#4ade80]">GAS 82%</span>
            </div>
          </div>
        );
      case 'shifter':
        return (
          <div className="bg-[#090d11]/92 border border-white/20 rounded-xl px-2 py-2 flex flex-col items-center gap-1">
            <span className="text-[9px] font-mono font-black text-[#f59e0b]">CAJA</span>
            <span className="w-7 h-14 rounded bg-[#16202a] border border-white/15 flex items-center justify-center text-xs font-mono font-bold text-[#4ade80]">
              M
            </span>
          </div>
        );
      case 'pedals':
        return (
          <div className="flex items-end gap-1.5">
            <div className="w-10 h-14 rounded-lg bg-[#1a1d22]/92 border-2 border-[#ef4444]/80 flex items-end justify-center pb-1 text-[8px] font-black text-[#f87171]">
              FRENO
            </div>
            <div className="w-10 h-20 rounded-lg bg-[#1a1d22]/92 border-2 border-[#22c55e]/80 flex items-end justify-center pb-1 text-[8px] font-black text-[#4ade80]">
              GAS
            </div>
          </div>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#090d11] text-[#eef2f5] overflow-hidden">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-2 safe-x safe-top pb-2 border-b border-white/10 bg-[#0d131a] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <SlidersHorizontal className="w-4 h-4 text-[#f59e0b] shrink-0" />
          <h2 className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-tight truncate">
            Editor de Layout HUD
          </h2>
          <span className="hidden md:inline text-xs text-[#eef2f5]/60">
            Arrastra cualquier control o botón adonde tú quieras
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setDraft(structuredClone(DEFAULT_HUD_LAYOUT))}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#f59e0b]" />
            <span className="hidden sm:inline">Restablecer</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-xs font-semibold cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onSave(draft)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d11] text-xs font-extrabold cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Guardar
          </button>
        </div>
      </header>

      {/* Interactive Drag Canvas Stage */}
      <div
        ref={stageRef}
        className="relative flex-1 min-h-0 overflow-hidden bg-[radial-gradient(circle_at_50%_40%,#172434_0%,#090d11_80%)] select-none touch-none"
      >
        {/* Horizon & road grid lines for spatial context */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.12) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />

        {WIDGET_IDS.map((id) => {
          const cfg = draft[id];
          const isSelected = selectedId === id;
          const clampedX = Math.max(0, Math.min(100, cfg.xPct));
          const clampedY = Math.max(0, Math.min(100, cfg.yPct));
          const effectiveScale = Math.min(1.5, Math.max(0.45, cfg.scale * viewportFactor));
          return (
            <div
              key={id}
              onPointerDown={(e) => handlePointerDownWidget(id, e)}
              onPointerMove={(e) => handlePointerMoveWidget(id, e)}
              onPointerUp={() => handlePointerUpWidget(id)}
              onPointerCancel={() => handlePointerUpWidget(id)}
              style={{
                left: `${clampedX}%`,
                top: `${clampedY}%`,
                transform: `translate(-${clampedX}%, -${clampedY}%) scale(${effectiveScale})`,
                transformOrigin: `${clampedX}% ${clampedY}%`,
              }}
              className={`absolute cursor-move touch-none rounded-xl p-1 transition-opacity ${
                isSelected
                  ? 'ring-2 ring-[#f59e0b] z-20 bg-[#f59e0b]/10'
                  : 'ring-1 ring-white/25 z-10 hover:ring-[#38bdf8]'
              } ${cfg.visible ? 'opacity-100' : 'opacity-35'}`}
            >
              <div className="pointer-events-none flex items-center gap-1 px-1.5 py-0.5 mb-1 rounded bg-[#090d11]/90 text-[9px] font-mono font-bold text-[#f59e0b]">
                <Move className="w-2.5 h-2.5" />
                <span className="truncate max-w-[110px]">
                  {HUD_WIDGET_LABELS[id].split(' ')[0]}
                </span>
                {!cfg.visible && <span className="text-[#ef4444]">(Oculto)</span>}
              </div>
              <div className="pointer-events-none">{renderPreviewContent(id)}</div>
            </div>
          );
        })}
      </div>

      {/* Bottom Inspector & Presets */}
      <footer className="border-t border-white/10 bg-[#0d131a] safe-x safe-bottom pt-2 shrink-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          {/* Selected Widget Controls */}
          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value as HudWidgetId)}
              className="bg-[#16202a] border border-white/15 rounded-lg px-2 py-1.5 text-xs font-bold text-[#eef2f5] cursor-pointer max-w-[170px]"
            >
              {WIDGET_IDS.map((id) => (
                <option key={id} value={id}>
                  {HUD_WIDGET_LABELS[id]}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-[#eef2f5]/70">
                Tamaño {Math.round(selectedCfg.scale * 100)}%
              </span>
              <input
                type="range"
                min={65}
                max={170}
                step={5}
                value={Math.round(selectedCfg.scale * 100)}
                onChange={(e) =>
                  updateSelected({ scale: Number(e.target.value) / 100 })
                }
                className="w-24 accent-[#f59e0b] cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={() => updateSelected({ visible: !selectedCfg.visible })}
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

          {/* Presets */}
          <div className="flex items-center gap-1.5 overflow-x-auto racing-scroll max-w-full pb-0.5">
            <span className="text-[11px] text-[#eef2f5]/60 mr-0.5 shrink-0">Diseños:</span>
            {Object.entries(HUD_LAYOUT_PRESETS).map(([key, preset]) => (
              <button
                key={key}
                type="button"
                onClick={() =>
                  setDraft(
                    structuredClone(
                      resolveResponsiveHudLayout(
                        preset.layout,
                        stageSize.w,
                        stageSize.h
                      )
                    )
                  )
                }
                className="px-2.5 py-1 rounded-md bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
