import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  DoorOpen,
  Info,
  Layers,
  Lock,
  Move,
  Palette,
  Plus,
  RotateCw,
  Ruler,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  FURNITURE_BY_ID,
  FURNITURE_CATALOG,
} from '../../data/furnitureCatalog';
import { useSimulationStore } from '../../store/useSimulationStore';
import { FurnitureCategory, RoomSafetyAnalysis, RoomShape } from '../../types/simulation';
import { getRoomArea, ROOM_SHAPE_LABELS } from '../../utils/roomGeometry';

const QUICK_ROOM_SIZES: { label: string; width: number; depth: number }[] = [
  { label: 'Küçük (4.5×4.5m)', width: 4.5, depth: 4.5 },
  { label: 'Standart (6×6m)', width: 6, depth: 6 },
  { label: 'Geniş (8×6m)', width: 8, depth: 6 },
  { label: 'Uzun (8.5×5m)', width: 8.5, depth: 5 },
];

const ROOM_THEMES: { name: string; floor: string; wall: string }[] = [
  { name: 'Doğal Meşe', floor: '#c8a97e', wall: '#f1f5f9' },
  { name: 'Sıcak Ceviz', floor: '#a67b5b', wall: '#f8fafc' },
  { name: 'Açık Akçaağaç', floor: '#d4b483', wall: '#f0f9ff' },
  { name: 'Modern Gri', floor: '#94a3b8', wall: '#e2e8f0' },
];

const RoomShapeThumb: React.FC<{ shape: RoomShape; active: boolean }> = ({ shape, active }) => {
  const fill = active ? '#38bdf8' : '#64748b';
  const stroke = active ? '#e0f2fe' : '#94a3b8';

  if (shape === 'l_shape') {
    return (
      <svg viewBox="0 0 40 40" className="w-8 h-8 shrink-0">
        <polygon points="6,6 22,6 22,20 34,20 34,34 6,34" fill={fill} fillOpacity="0.3" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
    );
  }
  if (shape === 't_shape') {
    return (
      <svg viewBox="0 0 40 40" className="w-8 h-8 shrink-0">
        <polygon points="14,6 26,6 26,18 34,18 34,34 6,34 6,18 14,18" fill={fill} fillOpacity="0.3" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" className="w-8 h-8 shrink-0">
      <rect x="6" y="6" width="28" height="28" rx="1.5" fill={fill} fillOpacity="0.3" stroke={stroke} strokeWidth="2.5" />
    </svg>
  );
};

interface FurnitureSidebarProps {
  safetyAnalysis: RoomSafetyAnalysis;
}

const DISPLAY_CATEGORIES: FurnitureCategory[] = [
  'heavy_furniture',
  'safe_furniture',
  'electronics_decor',
];

export const FurnitureSidebar: React.FC<FurnitureSidebarProps> = ({ safetyAnalysis }) => {
  const [activeTab, setActiveTab] = useState<'catalog' | 'room' | 'analysis'>('catalog');

  const roomConfig = useSimulationStore((s) => s.roomConfig);
  const furniture = useSimulationStore((s) => s.furniture);
  const placingCatalogId = useSimulationStore((s) => s.placingCatalogId);
  const selectedInstanceId = useSimulationStore((s) => s.selectedInstanceId);

  const startPlacingFurniture = useSimulationStore((s) => s.startPlacingFurniture);
  const cancelPlacementOrMove = useSimulationStore((s) => s.cancelPlacementOrMove);
  const selectFurniture = useSimulationStore((s) => s.selectFurniture);
  const toggleAnchor = useSimulationStore((s) => s.toggleAnchor);
  const anchorAllFurniture = useSimulationStore((s) => s.anchorAllFurniture);
  const setPlacingPlayerMode = useSimulationStore((s) => s.setPlacingPlayerMode);
  const updateRoomShape = useSimulationStore((s) => s.updateRoomShape);
  const updateRoomDimensions = useSimulationStore((s) => s.updateRoomDimensions);
  const updateRoomTheme = useSimulationStore((s) => s.updateRoomTheme);

  const roomArea = useMemo(() => getRoomArea(roomConfig), [roomConfig]);

  const groupedCatalog = useMemo(() => {
    return DISPLAY_CATEGORIES.map((cat) => ({
      category: cat,
      label: CATEGORY_LABELS[cat],
      items: FURNITURE_CATALOG.filter((i) => i.category === cat),
    }));
  }, []);

  const anchorableItems = useMemo(
    () =>
      furniture
        .map((item) => ({ item, catalog: FURNITURE_BY_ID[item.catalogId] }))
        .filter((entry) => entry.catalog?.canBeAnchored),
    [furniture]
  );

  return (
    <aside className="w-80 bg-slate-900/95 backdrop-blur-md border-r border-slate-800 flex flex-col z-10 shrink-0 h-full overflow-hidden">
      {/* Tabs */}
      <div className="p-2.5 border-b border-slate-800 grid grid-cols-3 gap-1">
        <button
          onClick={() => setActiveTab('catalog')}
          className={`py-2 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-all ${
            activeTab === 'catalog'
              ? 'bg-sky-500 text-white shadow-md shadow-sky-500/20'
              : 'bg-slate-800/80 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
        >
          <Layers className="w-3.5 h-3.5 shrink-0" />
          <span>Katalog</span>
        </button>
        <button
          onClick={() => setActiveTab('room')}
          className={`py-2 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-all ${
            activeTab === 'room'
              ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/20'
              : 'bg-slate-800/80 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
        >
          <Ruler className="w-3.5 h-3.5 shrink-0" />
          <span>Oda</span>
        </button>
        <button
          onClick={() => setActiveTab('analysis')}
          className={`py-2 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-all relative ${
            activeTab === 'analysis'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
              : 'bg-slate-800/80 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Analiz</span>
          {safetyAnalysis.warnings.length > 0 && activeTab !== 'analysis' && (
            <span className="w-4 h-4 rounded-full bg-amber-500 text-slate-950 text-[9px] font-extrabold flex items-center justify-center">
              {safetyAnalysis.warnings.length}
            </span>
          )}
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {activeTab === 'catalog' ? (
          <>
            <p className="text-[11px] text-slate-400 leading-relaxed bg-slate-800/60 border border-slate-700/60 rounded-lg p-2.5">
              Odaya yeni eşya eklemek için aşağıdan seçin ve 3D zemine tıklayın. Mevcut bir eşyayı
              sabitlemek veya düzenlemek için üzerine tıklayın.
            </p>

            {groupedCatalog.map((group) => (
              <div key={group.category} className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {group.label}
                  </h3>
                  <span className="text-[10px] text-slate-500 font-medium">
                    {group.items.length} öğe
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-1.5">
                  {group.items.map((item) => {
                    const isPlacingThis = placingCatalogId === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() =>
                          isPlacingThis
                            ? cancelPlacementOrMove()
                            : startPlacingFurniture(item.id)
                        }
                        className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center gap-2.5 group ${
                          isPlacingThis
                            ? 'bg-sky-500/20 border-sky-400 ring-1 ring-sky-400/60'
                            : 'bg-slate-800/70 hover:bg-slate-800 border-slate-700/70 hover:border-slate-600'
                        }`}
                      >
                        {/* Swatch icon */}
                        <div
                          className="w-9 h-9 rounded-lg shrink-0 flex items-center justify-center border border-white/15 shadow-inner relative"
                          style={{ backgroundColor: item.primaryColor }}
                        >
                          <Plus
                            className={`w-4 h-4 text-white drop-shadow transition-transform ${
                              isPlacingThis ? 'rotate-45' : 'group-hover:scale-110'
                            }`}
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-slate-100 truncate">
                              {item.shortName}
                            </span>
                            {item.safeZone.enabled ? (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                                Güvenli Alan
                              </span>
                            ) : item.canBeAnchored ? (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">
                                Sabitlenebilir
                              </span>
                            ) : (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/30 shrink-0">
                                Riskli
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5 flex items-center justify-between">
                            <span>
                              {item.dimensions[0].toFixed(1)}×{item.dimensions[2].toFixed(1)}m · H:
                              {item.dimensions[1].toFixed(1)}m
                            </span>
                            {item.mountType === 'wall' && (
                              <span className="text-sky-400 font-medium">Duvar</span>
                            )}
                            {item.mountType === 'ceiling' && (
                              <span className="text-amber-400 font-medium">Tavan</span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </>
        ) : activeTab === 'room' ? (
          /* ROOM SIZE, SHAPE & THEME CUSTOMIZER */
          <div className="space-y-4">
            <div className="rounded-xl bg-indigo-500/10 border border-indigo-400/30 p-3 flex items-center justify-between">
              <div>
                <div className="text-xs font-extrabold text-white">Oda Boyutu &amp; Şekli</div>
                <div className="text-[10px] text-slate-300 mt-0.5">
                  {ROOM_SHAPE_LABELS[roomConfig.shape].name} · {roomConfig.width}×{roomConfig.depth}m
                </div>
              </div>
              <div className="px-2.5 py-1 rounded-lg bg-indigo-500/25 border border-indigo-400/40 text-xs font-extrabold text-indigo-200">
                {roomArea} m²
              </div>
            </div>

            {/* Room Shape Selector */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Oda Şekli
              </h3>
              <div className="space-y-1.5">
                {(['rectangle', 'l_shape', 't_shape'] as RoomShape[]).map((shape) => {
                  const active = roomConfig.shape === shape;
                  const meta = ROOM_SHAPE_LABELS[shape];
                  return (
                    <button
                      key={shape}
                      onClick={() => updateRoomShape(shape)}
                      className={`w-full p-2.5 rounded-xl border flex items-center gap-3 text-left transition-all ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 ring-1 ring-sky-400/50'
                          : 'bg-slate-800/70 hover:bg-slate-800 border-slate-700/70'
                      }`}
                    >
                      <RoomShapeThumb shape={shape} active={active} />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white">{meta.name}</div>
                        <div className="text-[10px] text-slate-400">{meta.subtitle}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dimension Sliders */}
            <div className="space-y-3 rounded-xl bg-slate-800/60 border border-slate-700/70 p-3">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Ölçüler (Metre)
              </h3>

              {/* Width */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-semibold">Genişlik (X)</span>
                  <span className="font-mono font-bold text-sky-300">
                    {roomConfig.width.toFixed(1)} m
                  </span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={9}
                  step={0.5}
                  value={roomConfig.width}
                  onChange={(e) => updateRoomDimensions({ width: parseFloat(e.target.value) })}
                  className="w-full accent-sky-500 cursor-pointer"
                />
              </div>

              {/* Depth */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-semibold">Derinlik (Z)</span>
                  <span className="font-mono font-bold text-sky-300">
                    {roomConfig.depth.toFixed(1)} m
                  </span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={9}
                  step={0.5}
                  value={roomConfig.depth}
                  onChange={(e) => updateRoomDimensions({ depth: parseFloat(e.target.value) })}
                  className="w-full accent-sky-500 cursor-pointer"
                />
              </div>

              {/* Wall Height */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-semibold">Tavan Yüksekliği</span>
                  <span className="font-mono font-bold text-sky-300">
                    {roomConfig.wallHeight.toFixed(1)} m
                  </span>
                </div>
                <input
                  type="range"
                  min={2.4}
                  max={3.6}
                  step={0.1}
                  value={roomConfig.wallHeight}
                  onChange={(e) =>
                    updateRoomDimensions({ wallHeight: parseFloat(e.target.value) })
                  }
                  className="w-full accent-sky-500 cursor-pointer"
                />
              </div>
            </div>

            {/* Quick Dimension Presets */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Hızlı Boyutlar
              </h3>
              <div className="grid grid-cols-2 gap-1.5">
                {QUICK_ROOM_SIZES.map((preset) => {
                  const isMatch =
                    roomConfig.width === preset.width && roomConfig.depth === preset.depth;
                  return (
                    <button
                      key={preset.label}
                      onClick={() =>
                        updateRoomDimensions({ width: preset.width, depth: preset.depth })
                      }
                      className={`py-2 px-2 rounded-lg border text-[11px] font-bold transition-colors ${
                        isMatch
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                          : 'bg-slate-800/70 hover:bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Floor & Wall Palette */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5" />
                <span>Zemin &amp; Duvar Teması</span>
              </h3>
              <div className="grid grid-cols-2 gap-1.5">
                {ROOM_THEMES.map((theme) => {
                  const active =
                    roomConfig.floorColor === theme.floor && roomConfig.wallColor === theme.wall;
                  return (
                    <button
                      key={theme.name}
                      onClick={() => updateRoomTheme(theme.floor, theme.wall)}
                      className={`p-2 rounded-lg border flex items-center gap-2 text-left transition-all ${
                        active
                          ? 'bg-sky-500/15 border-sky-400 text-white'
                          : 'bg-slate-800/70 hover:bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                    >
                      <div className="flex -space-x-1 shrink-0">
                        <span
                          className="w-4 h-4 rounded-full border border-white/30"
                          style={{ backgroundColor: theme.floor }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-slate-500"
                          style={{ backgroundColor: theme.wall }}
                        />
                      </div>
                      <span className="text-[10px] font-bold truncate">{theme.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* PHASE 3: LIVE SAFETY ANALYSIS DASHBOARD */
          <div className="space-y-3.5">
            {/* Readiness Score Card */}
            <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-3.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-300">Oda Hazırlık Puanı</span>
                <span
                  className={`text-lg font-extrabold ${
                    safetyAnalysis.readinessScore >= 80
                      ? 'text-emerald-400'
                      : safetyAnalysis.readinessScore >= 50
                        ? 'text-amber-400'
                        : 'text-red-400'
                  }`}
                >
                  {safetyAnalysis.readinessScore}/100
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    safetyAnalysis.readinessScore >= 80
                      ? 'bg-emerald-500'
                      : safetyAnalysis.readinessScore >= 50
                        ? 'bg-amber-500'
                        : 'bg-red-500'
                  }`}
                  style={{ width: `${safetyAnalysis.readinessScore}%` }}
                />
              </div>
              <div className="grid grid-cols-3 gap-1.5 mt-3 text-center">
                <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-lg p-1.5">
                  <div className="text-xs font-extrabold text-emerald-400">
                    {safetyAnalysis.safeCellCount}
                  </div>
                  <div className="text-[9px] text-slate-400">Güvenli Kare</div>
                </div>
                <div className="bg-amber-500/10 border border-amber-500/25 rounded-lg p-1.5">
                  <div className="text-xs font-extrabold text-amber-400">
                    {safetyAnalysis.cautionCellCount}
                  </div>
                  <div className="text-[9px] text-slate-400">Orta Risk</div>
                </div>
                <div className="bg-red-500/10 border border-red-500/25 rounded-lg p-1.5">
                  <div className="text-xs font-extrabold text-red-400">
                    {safetyAnalysis.dangerCellCount}
                  </div>
                  <div className="text-[9px] text-slate-400">Tehlikeli Kare</div>
                </div>
              </div>
            </div>

            {/* Player Safe Spot Card */}
            <div
              className={`rounded-xl border p-3 space-y-2 ${
                safetyAnalysis.playerStatus.level === 'safe'
                  ? 'bg-emerald-500/10 border-emerald-500/35'
                  : safetyAnalysis.playerStatus.level === 'caution'
                    ? 'bg-amber-500/10 border-amber-500/35'
                    : 'bg-red-500/10 border-red-500/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                  {safetyAnalysis.playerStatus.level === 'safe' ? (
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
                  )}
                  <span>{safetyAnalysis.playerStatus.title}</span>
                </div>
              </div>
              <ul className="space-y-1">
                {safetyAnalysis.playerStatus.reasons.map((r, i) => (
                  <li key={i} className="text-[11px] text-slate-300 leading-snug">
                    • {r}
                  </li>
                ))}
              </ul>
              <button
                onClick={() => setPlacingPlayerMode(true)}
                className="w-full py-1.5 rounded-lg bg-slate-900/70 hover:bg-slate-900 border border-white/15 text-[11px] font-bold text-sky-300 transition-colors"
              >
                Karakterin Konumunu Değiştir
              </button>
            </div>

            {/* Exit Path Status */}
            <div
              className={`rounded-xl border p-3 flex items-start gap-2.5 ${
                safetyAnalysis.exitStatus.isBlocked
                  ? 'bg-red-500/10 border-red-500/40'
                  : 'bg-emerald-500/10 border-emerald-500/30'
              }`}
            >
              <DoorOpen
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  safetyAnalysis.exitStatus.isBlocked ? 'text-red-400' : 'text-emerald-400'
                }`}
              />
              <div className="text-[11px]">
                <div className="font-bold text-slate-100">
                  {safetyAnalysis.exitStatus.isBlocked
                    ? 'Tahliye Kapısı Kapanma Riski!'
                    : 'Tahliye Yolu Açık'}
                </div>
                <p className="text-slate-300 mt-0.5 leading-snug">
                  {safetyAnalysis.exitStatus.isBlocked
                    ? safetyAnalysis.exitStatus.blockingItems.join('; ')
                    : 'Kapı önünde devrilecek veya geçişi engelleyecek eşya yok.'}
                </p>
              </div>
            </div>

            {/* Anchorable Furniture Checklist */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Sabitleme Listesi ({safetyAnalysis.anchoredCount}/
                  {safetyAnalysis.totalAnchorableCount})
                </h4>
                {safetyAnalysis.unanchoredRiskCount > 0 && (
                  <button
                    onClick={anchorAllFurniture}
                    className="text-[10px] font-bold text-emerald-400 hover:text-emerald-300 underline"
                  >
                    Tümünü Sabitle
                  </button>
                )}
              </div>

              {anchorableItems.length === 0 ? (
                <p className="text-[11px] text-slate-500 italic">
                  Odada sabitlenmesi gereken yüksek eşya yok.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {anchorableItems.map(({ item, catalog }) => (
                    <div
                      key={item.instanceId}
                      onClick={() => selectFurniture(item.instanceId)}
                      className={`p-2 rounded-lg border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        selectedInstanceId === item.instanceId
                          ? 'bg-sky-500/15 border-sky-400'
                          : 'bg-slate-800/60 hover:bg-slate-800 border-slate-700/60'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {item.isAnchored ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                        )}
                        <span className="text-xs font-semibold text-slate-200 truncate">
                          {catalog.shortName}
                        </span>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleAnchor(item.instanceId);
                        }}
                        className={`px-2 py-1 rounded text-[10px] font-bold transition-colors shrink-0 ${
                          item.isAnchored
                            ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                            : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                        }`}
                      >
                        {item.isAnchored ? 'Sabit' : 'Sabitle'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer keyboard hints */}
      <div className="px-3 py-2 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-[10px] text-slate-400">
        <span>
          <kbd className="px-1 py-0.5 rounded bg-slate-800 text-slate-200 font-mono">R</kbd> Döndür
        </span>
        <span>
          <kbd className="px-1 py-0.5 rounded bg-slate-800 text-slate-200 font-mono">H</kbd> Isı Haritası
        </span>
        <span>
          <kbd className="px-1 py-0.5 rounded bg-slate-800 text-slate-200 font-mono">Del</kbd> Sil
        </span>
      </div>
    </aside>
  );
};

export const SelectedItemInspector: React.FC = () => {
  const selectedInstanceId = useSimulationStore((s) => s.selectedInstanceId);
  const furniture = useSimulationStore((s) => s.furniture);
  const selectFurniture = useSimulationStore((s) => s.selectFurniture);
  const toggleAnchor = useSimulationStore((s) => s.toggleAnchor);
  const rotateSelectedFurniture = useSimulationStore((s) => s.rotateSelectedFurniture);
  const startMovingFurniture = useSimulationStore((s) => s.startMovingFurniture);
  const deleteFurniture = useSimulationStore((s) => s.deleteFurniture);

  const selectedItem = useMemo(
    () => furniture.find((f) => f.instanceId === selectedInstanceId) ?? null,
    [furniture, selectedInstanceId]
  );

  if (!selectedItem) return null;

  const catalog = FURNITURE_BY_ID[selectedItem.catalogId];
  if (!catalog) return null;

  return (
    <div className="absolute top-4 right-4 w-80 bg-slate-900/95 backdrop-blur-md border border-slate-700 rounded-2xl shadow-2xl p-4 z-20 space-y-3.5">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className="w-9 h-9 rounded-xl border border-white/15 shrink-0 shadow-inner"
            style={{ backgroundColor: catalog.primaryColor }}
          />
          <div>
            <h3 className="text-sm font-extrabold text-white leading-tight">{catalog.name}</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {CATEGORY_LABELS[catalog.category]} · {catalog.dimensions[0]}×{catalog.dimensions[2]}m
            </p>
          </div>
        </div>
        <button
          onClick={() => selectFurniture(null)}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          title="Kapat (Esc)"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Action: Wall Anchor Toggle (L-Demiri) */}
      {catalog.canBeAnchored ? (
        <button
          onClick={() => toggleAnchor(selectedItem.instanceId)}
          className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md ${
            selectedItem.isAnchored
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
              : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/25'
          }`}
        >
          {selectedItem.isAnchored ? (
            <>
              <Lock className="w-4 h-4" />
              <span>Duvara Sabitlendi (L-Demiri Takılı)</span>
            </>
          ) : (
            <>
              <Unlock className="w-4 h-4" />
              <span>Duvara Sabitle (L-Demiri Tak)</span>
            </>
          )}
        </button>
      ) : catalog.safeZone.enabled ? (
        <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center gap-2 text-xs text-emerald-300 font-semibold">
          <Shield className="w-4 h-4 shrink-0" />
          <span>Güvenli Çök-Kapan-Tutun Bölgesi Oluşturur</span>
        </div>
      ) : (
        <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-500/35 flex items-center gap-2 text-xs text-red-300 font-semibold">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>Sabitlenemez Tavan Riski — Altında Beklemeyin</span>
        </div>
      )}

      {/* Transform Actions: Rotate / Move / Delete */}
      <div className="grid grid-cols-3 gap-2">
        <button
          onClick={rotateSelectedFurniture}
          disabled={catalog.mountType === 'wall'}
          className="py-2 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
        >
          <RotateCw className="w-3.5 h-3.5 text-sky-400" />
          <span>90°</span>
        </button>
        <button
          onClick={() => startMovingFurniture(selectedItem.instanceId)}
          className="py-2 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
        >
          <Move className="w-3.5 h-3.5 text-indigo-400" />
          <span>Taşı</span>
        </button>
        <button
          onClick={() => deleteFurniture(selectedItem.instanceId)}
          className="py-2 px-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-red-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Sil</span>
        </button>
      </div>

      {/* Risk / Safe Zone Explanation */}
      {catalog.dangerZone.type !== 'none' && !selectedItem.isAnchored && (
        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 leading-relaxed">
          <span className="font-bold text-amber-300">Tehlike Analizi: </span>
          {catalog.dangerZone.description}
        </div>
      )}

      {/* AFAD Educational Tip */}
      <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-start gap-2 text-[11px] text-slate-200 leading-relaxed">
        <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
        <span>{catalog.educationalTip}</span>
      </div>
    </div>
  );
};
