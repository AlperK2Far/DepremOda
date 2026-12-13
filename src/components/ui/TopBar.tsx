import React from 'react';
import {
  Activity,
  BookOpen,
  Box,
  Eye,
  EyeOff,
  Flame,
  Home,
  PersonStanding,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  Square,
  Tag,
  UserCheck,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PRESET_ROOMS } from '../../data/presetRooms';
import { useSimulationStore } from '../../store/useSimulationStore';
import { EarthquakeMagnitude, RoomSafetyAnalysis } from '../../types/simulation';

interface TopBarProps {
  safetyAnalysis: RoomSafetyAnalysis;
}

const MAGNITUDES: { value: EarthquakeMagnitude; label: string; tag: string }[] = [
  { value: 4.5, label: '4.5', tag: 'Hafif' },
  { value: 6.0, label: '6.0', tag: 'Orta' },
  { value: 7.4, label: '7.4', tag: 'Şiddetli' },
];

export const TopBar: React.FC<TopBarProps> = ({ safetyAnalysis }) => {
  const mode = useSimulationStore((s) => s.mode);
  const cameraMode = useSimulationStore((s) => s.cameraMode);
  const activePresetId = useSimulationStore((s) => s.activePresetId);
  const showHeatmap = useSimulationStore((s) => s.showHeatmap);
  const showStatusBadges = useSimulationStore((s) => s.showStatusBadges);
  const isPlacingPlayer = useSimulationStore((s) => s.isPlacingPlayer);
  const playerPose = useSimulationStore((s) => s.playerPose);
  const earthquakeMagnitude = useSimulationStore((s) => s.earthquakeMagnitude);
  const isSoundMuted = useSimulationStore((s) => s.isSoundMuted);

  const loadPreset = useSimulationStore((s) => s.loadPreset);
  const resetCurrentPreset = useSimulationStore((s) => s.resetCurrentPreset);
  const toggleCameraMode = useSimulationStore((s) => s.toggleCameraMode);
  const toggleHeatmap = useSimulationStore((s) => s.toggleHeatmap);
  const toggleStatusBadges = useSimulationStore((s) => s.toggleStatusBadges);
  const setPlacingPlayerMode = useSimulationStore((s) => s.setPlacingPlayerMode);
  const togglePlayerPose = useSimulationStore((s) => s.togglePlayerPose);
  const rotateCamera90 = useSimulationStore((s) => s.rotateCamera90);
  const setMagnitude = useSimulationStore((s) => s.setMagnitude);
  const startSimulation = useSimulationStore((s) => s.startSimulation);
  const returnToDesign = useSimulationStore((s) => s.returnToDesign);
  const toggleMute = useSimulationStore((s) => s.toggleMute);
  const setGuideModalOpen = useSimulationStore((s) => s.setGuideModalOpen);

  const isDesign = mode === 'DESIGN';

  const scoreColor =
    safetyAnalysis.readinessScore >= 80
      ? 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10'
      : safetyAnalysis.readinessScore >= 50
        ? 'text-amber-400 border-amber-500/40 bg-amber-500/10'
        : 'text-red-400 border-red-500/40 bg-red-500/10';

  return (
    <header className="h-16 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-3.5 flex items-center justify-between gap-2.5 z-20 shrink-0">
      {/* Brand + Preset Room Selector */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/20">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div className="leading-tight hidden 2xl:block">
            <h1 className="text-sm font-extrabold text-white tracking-tight">
              Deprem Güvenli Oda 3D
            </h1>
            <p className="text-[11px] text-slate-400 font-medium">
              AFAD Eğitim Simülasyonu
            </p>
          </div>
        </div>

        <div className="h-7 w-px bg-slate-800 hidden 2xl:block" />

        {/* Preset Dropdown + Reset */}
        <div className="flex items-center gap-1 shrink-0">
          <div className="relative flex items-center">
            <Home className="w-3.5 h-3.5 text-sky-400 absolute left-2.5 pointer-events-none" />
            <select
              value={activePresetId}
              disabled={!isDesign}
              onChange={(e) => loadPreset(e.target.value)}
              aria-label="Hazır Oda Senaryosu Seç"
              className="w-36 xl:w-44 pl-7 pr-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 disabled:opacity-50 border border-slate-700 text-xs font-semibold text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer truncate"
            >
              {PRESET_ROOMS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={resetCurrentPreset}
            disabled={!isDesign}
            title="Odayı Başlangıç Haline Sıfırla"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-slate-300 hover:text-white transition-colors shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Center Tools: Camera Mode, Rotate, Heatmap, Player Spot */}
      <div className="flex items-center gap-1.5 min-w-0">
        {/* Isometric <-> 1st-Person POV Toggle */}
        <button
          onClick={toggleCameraMode}
          title="Bakış Açısını Değiştir: İzometrik / 1. Şahıs (V)"
          className={`px-2 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
            cameraMode === 'first_person'
              ? 'bg-violet-600 border-violet-300 text-white shadow-md shadow-violet-600/30'
              : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
          }`}
        >
          {cameraMode === 'first_person' ? (
            <>
              <Video className="w-3.5 h-3.5 shrink-0" />
              <span>1. Şahıs</span>
            </>
          ) : (
            <>
              <Box className="w-3.5 h-3.5 shrink-0 text-sky-400" />
              <span className="hidden xl:inline">İzometrik</span>
            </>
          )}
        </button>

        {/* 90-deg Camera Rotate (Isometric only) */}
        {cameraMode === 'isometric' && (
          <div className="flex items-center rounded-lg bg-slate-800 border border-slate-700 p-0.5 shrink-0">
            <button
              onClick={() => rotateCamera90(-1)}
              title="Kamerayı 90° Sola Döndür"
              className="px-1.5 py-1 rounded-md hover:bg-slate-700 text-slate-300 hover:text-white transition-colors flex items-center text-xs font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-semibold text-slate-400 px-0.5 select-none">90°</span>
            <button
              onClick={() => rotateCamera90(1)}
              title="Kamerayı 90° Sağa Döndür"
              className="px-1.5 py-1 rounded-md hover:bg-slate-700 text-slate-300 hover:text-white transition-colors flex items-center text-xs font-medium"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {isDesign && (
          <>
            {/* Heatmap Toggle */}
            <button
              onClick={toggleHeatmap}
              title="Güvenlik Isı Haritasını Aç/Kapat (H)"
              className={`px-2 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-all ${
                showHeatmap
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 shadow-sm'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Flame className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">Isı Haritası</span>
            </button>

            {/* Status Badges Toggle */}
            <button
              onClick={toggleStatusBadges}
              title="3D Durum Etiketlerini Göster/Gizle"
              className={`p-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-all ${
                showStatusBadges
                  ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                  : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'
              }`}
            >
              {showStatusBadges ? (
                <Eye className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <EyeOff className="w-3.5 h-3.5 shrink-0" />
              )}
              <Tag className="w-3 h-3 hidden 2xl:inline shrink-0" />
            </button>

            {/* Character Safe Spot Placement */}
            <button
              onClick={() => setPlacingPlayerMode(!isPlacingPlayer)}
              title="Karakterin Çök-Kapan-Tutun Noktasını Seç"
              className={`px-2 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-all ${
                isPlacingPlayer
                  ? 'bg-indigo-500 border-indigo-300 text-white shadow-md shadow-indigo-500/30'
                  : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">Güvenli Nokta</span>
            </button>

            {/* Toggle Pose Preview */}
            <button
              onClick={togglePlayerPose}
              title="Karakter Pozunu Değiştir (Çök-Kapan-Tutun / Ayakta)"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white text-xs font-medium flex items-center gap-1 shrink-0 transition-colors"
            >
              <PersonStanding className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden 2xl:inline">
                {playerPose === 'drop_cover_hold' ? 'Çök-Kapan-Tutun' : 'Ayakta'}
              </span>
            </button>
          </>
        )}

        {/* Sound Mute Toggle */}
        <button
          onClick={toggleMute}
          title={isSoundMuted ? 'Ses Efektlerini Aç' : 'Ses Efektlerini Kapat'}
          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white shrink-0 transition-colors"
        >
          {isSoundMuted ? (
            <VolumeX className="w-3.5 h-3.5 text-red-400" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-sky-400" />
          )}
        </button>

        {/* AFAD Guide Modal Button */}
        <button
          onClick={() => setGuideModalOpen(true)}
          title="AFAD Deprem Bilinci Rehberi"
          className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 hover:text-sky-200 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden 2xl:inline">AFAD Rehberi</span>
        </button>
      </div>

      {/* Right: Readiness Meter + Magnitude + Start/Stop Simulation */}
      <div className="flex items-center gap-2 shrink-0">
        {isDesign && (
          <div
            className={`px-2 py-1 rounded-lg border flex items-center gap-1 text-xs font-bold whitespace-nowrap ${scoreColor}`}
            title="Anlık Oda Güvenlik Hazırlık Puanı"
          >
            <span className="text-[10px] uppercase tracking-wider opacity-80 hidden lg:inline">
              Hazırlık
            </span>
            <span className="text-sm font-extrabold">{safetyAnalysis.readinessScore}</span>
            <span className="text-[10px] opacity-75">/100</span>
          </div>
        )}

        {/* Magnitude Selector */}
        <div className="hidden md:flex items-center rounded-lg bg-slate-800 border border-slate-700 p-0.5">
          {MAGNITUDES.map((m) => (
            <button
              key={m.value}
              disabled={!isDesign}
              onClick={() => setMagnitude(m.value)}
              title={`${m.tag} Deprem (${m.label} Mw)`}
              className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors disabled:opacity-60 ${
                earthquakeMagnitude === m.value
                  ? 'bg-orange-500 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Start or Stop Simulation */}
        {isDesign ? (
          <button
            onClick={startSimulation}
            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-400 hover:to-red-500 text-white text-xs font-bold shadow-md shadow-red-600/25 flex items-center gap-1.5 whitespace-nowrap transition-all"
          >
            <Activity className="w-3.5 h-3.5 shrink-0" />
            <span>Depremi Başlat</span>
          </button>
        ) : (
          <button
            onClick={returnToDesign}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-all"
          >
            <Square className="w-3 h-3 shrink-0" />
            <span>Tasarıma Dön</span>
          </button>
        )}
      </div>
    </header>
  );
};
