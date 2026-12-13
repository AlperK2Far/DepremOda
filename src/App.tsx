import React, { useEffect, useMemo } from 'react';
import { Box, RotateCw, Video, X } from 'lucide-react';
import { IsometricScene } from './components/canvas/IsometricScene';
import { FurnitureSidebar, SelectedItemInspector } from './components/ui/FurnitureSidebar';
import { GuideModal } from './components/ui/GuideModal';
import { ReportModal } from './components/ui/ReportModal';
import { SimulationHUD } from './components/ui/SimulationHUD';
import { TopBar } from './components/ui/TopBar';
import { FURNITURE_BY_ID } from './data/furnitureCatalog';
import { PRESET_ROOMS } from './data/presetRooms';
import { useSimulationStore } from './store/useSimulationStore';
import { analyzeRoomSafety } from './utils/safetyAnalyzer';

export function App() {
  const mode = useSimulationStore((s) => s.mode);
  const cameraMode = useSimulationStore((s) => s.cameraMode);
  const activePresetId = useSimulationStore((s) => s.activePresetId);
  const roomConfig = useSimulationStore((s) => s.roomConfig);
  const furniture = useSimulationStore((s) => s.furniture);
  const playerPosition = useSimulationStore((s) => s.playerPosition);
  const selectedInstanceId = useSimulationStore((s) => s.selectedInstanceId);
  const placingCatalogId = useSimulationStore((s) => s.placingCatalogId);
  const movingInstanceId = useSimulationStore((s) => s.movingInstanceId);
  const isPlacingPlayer = useSimulationStore((s) => s.isPlacingPlayer);
  const showHeatmap = useSimulationStore((s) => s.showHeatmap);
  const showGuideModal = useSimulationStore((s) => s.showGuideModal);
  const toastMessage = useSimulationStore((s) => s.toastMessage);

  const rotatePreview90 = useSimulationStore((s) => s.rotatePreview90);
  const rotateSelectedFurniture = useSimulationStore((s) => s.rotateSelectedFurniture);
  const deleteFurniture = useSimulationStore((s) => s.deleteFurniture);
  const cancelPlacementOrMove = useSimulationStore((s) => s.cancelPlacementOrMove);
  const selectFurniture = useSimulationStore((s) => s.selectFurniture);
  const toggleHeatmap = useSimulationStore((s) => s.toggleHeatmap);
  const toggleCameraMode = useSimulationStore((s) => s.toggleCameraMode);
  const setGuideModalOpen = useSimulationStore((s) => s.setGuideModalOpen);

  const safetyAnalysis = useMemo(
    () => analyzeRoomSafety(roomConfig, furniture, playerPosition),
    [roomConfig, furniture, playerPosition]
  );

  const activePreset = useMemo(
    () => PRESET_ROOMS.find((p) => p.id === activePresetId),
    [activePresetId]
  );

  const isDesign = mode === 'DESIGN';

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'v' && !showGuideModal && mode !== 'REPORT') {
        toggleCameraMode();
        return;
      }
      if (key === 'escape') {
        if (showGuideModal) {
          setGuideModalOpen(false);
          return;
        }
        if (placingCatalogId || movingInstanceId || isPlacingPlayer) {
          cancelPlacementOrMove();
        } else if (selectedInstanceId) {
          selectFurniture(null);
        }
        return;
      }

      if (!isDesign || showGuideModal) return;

      if (key === 'r') {
        if (placingCatalogId || movingInstanceId) {
          rotatePreview90();
        } else if (selectedInstanceId) {
          rotateSelectedFurniture();
        }
      } else if (key === 'h') {
        toggleHeatmap();
      } else if (key === 'delete' || key === 'backspace') {
        if (selectedInstanceId && !placingCatalogId && !movingInstanceId) {
          deleteFurniture(selectedInstanceId);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    mode,
    isDesign,
    showGuideModal,
    placingCatalogId,
    movingInstanceId,
    isPlacingPlayer,
    selectedInstanceId,
    rotatePreview90,
    rotateSelectedFurniture,
    toggleHeatmap,
    toggleCameraMode,
    cancelPlacementOrMove,
    selectFurniture,
    deleteFurniture,
    setGuideModalOpen,
  ]);

  const activeToolLabel = useMemo(() => {
    if (!isDesign) return null;
    if (isPlacingPlayer) {
      return 'Karakterin Çök-Kapan-Tutun yapacağı güvenli noktaya tıklayın';
    }
    if (placingCatalogId) {
      const cat = FURNITURE_BY_ID[placingCatalogId];
      return `${cat?.shortName ?? 'Eşya'} yerleştiriliyor — zemine tıklayın`;
    }
    if (movingInstanceId) {
      const item = furniture.find((f) => f.instanceId === movingInstanceId);
      const cat = item ? FURNITURE_BY_ID[item.catalogId] : null;
      return `${cat?.shortName ?? 'Eşya'} taşınıyor — yeni konuma tıklayın`;
    }
    return null;
  }, [isDesign, isPlacingPlayer, placingCatalogId, movingInstanceId, furniture]);

  return (
    <div className="w-screen h-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      {/* Top Navigation & Controls */}
      <TopBar safetyAnalysis={safetyAnalysis} />

      {/* Main Content Area */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* Left Sidebar: Catalog + Live Safety Analysis (Design Mode) */}
        {isDesign && <FurnitureSidebar safetyAnalysis={safetyAnalysis} />}

        {/* 3D Isometric Viewport */}
        <main className="flex-1 relative min-w-0 h-full">
          <IsometricScene safetyAnalysis={safetyAnalysis} />

          {/* Phase 4: Live Earthquake Seismograph HUD & Event Feed */}
          <SimulationHUD />

          {/* Floating Right Selected Furniture Inspector (Design Mode) */}
          {isDesign && <SelectedItemInspector />}

          {/* Design Mode 1st-Person POV Banner */}
          {isDesign && cameraMode === 'first_person' && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2.5 px-4 py-2 rounded-full bg-violet-700/95 text-white text-xs font-bold shadow-xl border border-violet-300/60 backdrop-blur-md whitespace-nowrap">
              <Video className="w-3.5 h-3.5 shrink-0" />
              <span>1. Şahıs Bakışı · Etrafa bakmak için fareyle sürükleyin veya yön tuşlarını kullanın</span>
              <button
                onClick={toggleCameraMode}
                className="px-2.5 py-0.5 rounded-full bg-white/20 hover:bg-white/30 flex items-center gap-1 transition-colors"
              >
                <Box className="w-3 h-3" />
                <span>İzometrik (V)</span>
              </button>
            </div>
          )}

          {/* Active Placement / Move Banner (Design Mode) */}
          {activeToolLabel && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-4 py-2 rounded-full bg-sky-600/95 text-white text-xs font-bold shadow-xl border border-sky-300/60 backdrop-blur-md">
              <span>{activeToolLabel}</span>
              {(placingCatalogId || movingInstanceId) && (
                <button
                  onClick={rotatePreview90}
                  className="px-2 py-0.5 rounded-full bg-white/20 hover:bg-white/30 flex items-center gap-1 transition-colors"
                >
                  <RotateCw className="w-3 h-3" />
                  <span>Döndür (R)</span>
                </button>
              )}
              <button
                onClick={cancelPlacementOrMove}
                className="p-1 rounded-full bg-white/15 hover:bg-white/30 transition-colors"
                title="İptal (Esc)"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Phase 3: Heatmap Legend Overlay (Design Mode) */}
          {isDesign && showHeatmap && (
            <div className="absolute bottom-4 left-4 z-10 bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-xl px-3.5 py-2.5 shadow-xl space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Güvenlik Isı Haritası
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-sm bg-emerald-500/80 border border-emerald-300" />
                  <span className="text-emerald-300">Güvenli (Çök-Kapan-Tutun)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-sm bg-amber-500/60 border border-amber-300" />
                  <span className="text-amber-300">Orta Risk (Açık Alan)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-sm bg-red-500/80 border border-red-300" />
                  <span className="text-red-300">Tehlikeli (Devrilme / Cam / Avize)</span>
                </div>
              </div>
            </div>
          )}

          {/* Active Scenario Mini Info (Design Mode) */}
          {isDesign && activePreset && !selectedInstanceId && (
            <div className="absolute bottom-4 right-4 z-10 max-w-xs bg-slate-900/85 backdrop-blur-md border border-slate-800 rounded-xl px-3.5 py-2.5 shadow-lg hidden lg:block">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-100">{activePreset.name}</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-sky-400 border border-slate-700">
                  {activePreset.difficulty}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                {activePreset.description}
              </p>
            </div>
          )}

          {/* Toast Feedback Banner */}
          {toastMessage && (
            <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-slate-900/95 border border-sky-500/50 text-sky-100 text-xs font-semibold shadow-2xl backdrop-blur-md whitespace-nowrap">
              {toastMessage}
            </div>
          )}
        </main>
      </div>

      {/* Phase 5: Post-Earthquake Safety Report Modal */}
      <ReportModal />

      {/* Phase 5: Interactive AFAD Earthquake Preparedness Guide Modal */}
      <GuideModal />
    </div>
  );
}

export default App;
