import { create } from 'zustand';
import { FURNITURE_BY_ID } from '../data/furnitureCatalog';
import { DEFAULT_PRESET_ID, PRESET_ROOMS } from '../data/presetRooms';
import {
  AppMode,
  CameraMode,
  EarthquakeMagnitude,
  PlacedFurniture,
  PlayerPose,
  QuakePhase,
  RoomConfig,
  RoomShape,
  RotationDegrees,
  SimulationEvent,
  SimulationPlan,
} from '../types/simulation';
import {
  computeSimulationPlan,
  evaluateQuakeWave,
  SIMULATION_DURATION,
} from '../utils/earthquakePhysics';
import {
  clampPointToRoom,
  fitOpeningsToRoom,
  getRoomWalls,
  isPointInsideRoom,
  isRectInsideRoom,
} from '../utils/roomGeometry';
import { getOrientedSize, rectsOverlap, Rect2D } from '../utils/safetyAnalyzer';
import { soundEffects } from '../utils/soundEffects';

/** High-frequency mutable seismic state read inside 60 FPS useFrame & seismograph canvas */
export const liveQuakeState = {
  active: false,
  elapsed: 0,
  duration: SIMULATION_DURATION,
  phase: 'idle' as QuakePhase,
  intensity: 0,
  shakeX: 0,
  shakeY: 0,
  shakeZ: 0,
  seismographValue: 0,
};

export function resetLiveQuakeState() {
  liveQuakeState.active = false;
  liveQuakeState.elapsed = 0;
  liveQuakeState.phase = 'idle';
  liveQuakeState.intensity = 0;
  liveQuakeState.shakeX = 0;
  liveQuakeState.shakeY = 0;
  liveQuakeState.shakeZ = 0;
  liveQuakeState.seismographValue = 0;
}

export interface PlacementCheckResult {
  valid: boolean;
  snappedPosition: [number, number, number];
  snappedRotation: RotationDegrees;
  reason?: string;
}

function getDefaultPreset() {
  return PRESET_ROOMS.find((p) => p.id === DEFAULT_PRESET_ID) ?? PRESET_ROOMS[0];
}

function clonePresetFurniture(items: PlacedFurniture[]): PlacedFurniture[] {
  return items.map((item) => ({
    ...item,
    position: [...item.position] as [number, number, number],
  }));
}

function snapToStep(value: number, step = 0.25): number {
  return Math.round(value / step) * step;
}

export function computeSnappedPlacement(
  catalogId: string,
  rawX: number,
  rawZ: number,
  rotation: RotationDegrees,
  room: RoomConfig,
  existingFurniture: PlacedFurniture[],
  ignoreInstanceId?: string | null
): PlacementCheckResult {
  const catalog = FURNITURE_BY_ID[catalogId];
  if (!catalog) {
    return {
      valid: false,
      snappedPosition: [rawX, 0, rawZ],
      snappedRotation: rotation,
      reason: 'Eşya bulunamadı.',
    };
  }

  const halfW = room.width / 2;
  const halfD = room.depth / 2;
  const wallMargin = 0.04;

  // Ceiling-mounted items (e.g. chandelier)
  if (catalog.mountType === 'ceiling') {
    const [sx, sz] = getOrientedSize(catalog.dimensions, rotation);
    const margin = Math.max(sx, sz) / 2 + 0.18;
    const [cx, cz] = clampPointToRoom(snapToStep(rawX, 0.25), snapToStep(rawZ, 0.25), room, margin);
    const valid = isPointInsideRoom(cx, cz, room, margin - 0.05);
    return {
      valid,
      snappedPosition: [cx, Math.max(1.85, room.wallHeight - 0.6), cz],
      snappedRotation: rotation,
      reason: valid ? undefined : 'Oda tavan sınırları dışında.',
    };
  }

  // Wall-mounted items (e.g. heavy frame) snap to closest valid wall segment
  if (catalog.mountType === 'wall') {
    const walls = getRoomWalls(room);
    const w = catalog.dimensions[0];
    const d = catalog.dimensions[2];
    const elev = Math.min(catalog.defaultElevation, room.wallHeight - 0.55);

    let bestWall = walls[0];
    let bestDist = Infinity;
    let bestPos: [number, number] = [rawX, rawZ];

    for (const wall of walls) {
      if (wall.length < w + 0.12) continue;
      const isHoriz = wall.inwardNormal[1] !== 0;
      if (isHoriz) {
        const minX = Math.min(wall.start[0], wall.end[0]) + w / 2 + 0.08;
        const maxX = Math.max(wall.start[0], wall.end[0]) - w / 2 - 0.08;
        const px = Math.max(minX, Math.min(maxX, snapToStep(rawX, 0.25)));
        const pz = wall.start[1] + wall.inwardNormal[1] * (d / 2 + 0.02);
        const dist = Math.hypot(rawX - px, rawZ - pz);
        if (dist < bestDist) {
          bestDist = dist;
          bestWall = wall;
          bestPos = [px, pz];
        }
      } else {
        const minZ = Math.min(wall.start[1], wall.end[1]) + w / 2 + 0.08;
        const maxZ = Math.max(wall.start[1], wall.end[1]) - w / 2 - 0.08;
        const pz = Math.max(minZ, Math.min(maxZ, snapToStep(rawZ, 0.25)));
        const px = wall.start[0] + wall.inwardNormal[0] * (d / 2 + 0.02);
        const dist = Math.hypot(rawX - px, rawZ - pz);
        if (dist < bestDist) {
          bestDist = dist;
          bestWall = wall;
          bestPos = [px, pz];
        }
      }
    }

    let snappedRot: RotationDegrees = 0;
    if (bestWall.inwardNormal[1] > 0) snappedRot = 0;
    else if (bestWall.inwardNormal[1] < 0) snappedRot = 180;
    else if (bestWall.inwardNormal[0] > 0) snappedRot = 90;
    else snappedRot = 270;

    return {
      valid: true,
      snappedPosition: [bestPos[0], elev, bestPos[1]],
      snappedRotation: snappedRot,
    };
  }

  // Floor-mounted items
  const [sx, sz] = getOrientedSize(catalog.dimensions, rotation);
  const minX = -halfW + sx / 2 + wallMargin;
  const maxX = halfW - sx / 2 - wallMargin;
  const minZ = -halfD + sz / 2 + wallMargin;
  const maxZ = halfD - sz / 2 - wallMargin;

  let sxPos = snapToStep(rawX, 0.25);
  let szPos = snapToStep(rawZ, 0.25);

  // Magnetic snap to outer walls if within 0.22m
  if (Math.abs(sxPos - minX) < 0.22) sxPos = minX;
  else if (Math.abs(sxPos - maxX) < 0.22) sxPos = maxX;
  if (Math.abs(szPos - minZ) < 0.22) szPos = minZ;
  else if (Math.abs(szPos - maxZ) < 0.22) szPos = maxZ;

  sxPos = Math.max(minX, Math.min(maxX, sxPos));
  szPos = Math.max(minZ, Math.min(maxZ, szPos));

  const candidateRect: Rect2D = {
    minX: sxPos - sx / 2,
    maxX: sxPos + sx / 2,
    minZ: szPos - sz / 2,
    maxZ: szPos + sz / 2,
  };

  if (!isRectInsideRoom(candidateRect, room, wallMargin - 0.01)) {
    return {
      valid: false,
      snappedPosition: [sxPos, 0, szPos],
      snappedRotation: rotation,
      reason: 'Oda sınırları dışında (köşe girintisine taşıyor).',
    };
  }

  for (const other of existingFurniture) {
    if (other.instanceId === ignoreInstanceId) continue;
    const otherCatalog = FURNITURE_BY_ID[other.catalogId];
    if (!otherCatalog || otherCatalog.mountType !== 'floor') continue;

    const [ox, oz] = getOrientedSize(otherCatalog.dimensions, other.rotation);
    const otherRect: Rect2D = {
      minX: other.position[0] - ox / 2,
      maxX: other.position[0] + ox / 2,
      minZ: other.position[2] - oz / 2,
      maxZ: other.position[2] + oz / 2,
    };

    if (rectsOverlap(candidateRect, otherRect, 0.04)) {
      return {
        valid: false,
        snappedPosition: [sxPos, 0, szPos],
        snappedRotation: rotation,
        reason: `${otherCatalog.shortName} ile çakışıyor.`,
      };
    }
  }

  return {
    valid: true,
    snappedPosition: [sxPos, 0, szPos],
    snappedRotation: rotation,
  };
}

/** Keeps all existing furniture cleanly inside the room whenever dimensions or shape change */
function reconcileFurnitureToRoom(
  items: PlacedFurniture[],
  nextRoom: RoomConfig
): PlacedFurniture[] {
  const placed: PlacedFurniture[] = [];

  for (const item of items) {
    const catalog = FURNITURE_BY_ID[item.catalogId];
    if (!catalog) continue;

    // 1. Try current position first
    const direct = computeSnappedPlacement(
      item.catalogId,
      item.position[0],
      item.position[2],
      item.rotation,
      nextRoom,
      placed
    );
    if (direct.valid) {
      placed.push({
        ...item,
        position: direct.snappedPosition,
        rotation: direct.snappedRotation,
      });
      continue;
    }

    // 2. Try clamped position toward interior
    const [sx, sz] = getOrientedSize(catalog.dimensions, item.rotation);
    const margin = Math.max(sx, sz) / 2 + 0.08;
    const [cx, cz] = clampPointToRoom(item.position[0], item.position[2], nextRoom, margin);
    const clampedTry = computeSnappedPlacement(
      item.catalogId,
      cx,
      cz,
      item.rotation,
      nextRoom,
      placed
    );
    if (clampedTry.valid) {
      placed.push({
        ...item,
        position: clampedTry.snappedPosition,
        rotation: clampedTry.snappedRotation,
      });
      continue;
    }

    // 3. Spiral search across room grid for nearest valid non-overlapping spot
    let found: PlacedFurniture | null = null;
    const hw = nextRoom.width / 2;
    const hd = nextRoom.depth / 2;
    for (let r = 0.5; r <= Math.max(nextRoom.width, nextRoom.depth) && !found; r += 0.5) {
      for (let gx = -hw + 0.5; gx <= hw - 0.5 && !found; gx += 0.5) {
        for (let gz = -hd + 0.5; gz <= hd - 0.5 && !found; gz += 0.5) {
          if (Math.hypot(gx - item.position[0], gz - item.position[2]) > r) continue;
          const attempt = computeSnappedPlacement(
            item.catalogId,
            gx,
            gz,
            item.rotation,
            nextRoom,
            placed
          );
          if (attempt.valid) {
            found = {
              ...item,
              position: attempt.snappedPosition,
              rotation: attempt.snappedRotation,
            };
          }
        }
      }
    }

    if (found) {
      placed.push(found);
    }
    // If an item truly cannot fit inside a tiny room anymore, drop it cleanly rather than floating outside
  }

  return placed;
}

interface SimulationState {
  mode: AppMode;
  cameraMode: CameraMode;
  activePresetId: string;
  roomConfig: RoomConfig;
  furniture: PlacedFurniture[];
  playerPosition: [number, number];
  playerPose: PlayerPose;

  // Design editor interaction state
  selectedInstanceId: string | null;
  placingCatalogId: string | null;
  movingInstanceId: string | null;
  previewRotation: RotationDegrees;
  isPlacingPlayer: boolean;

  // Visualization & Camera controls
  showHeatmap: boolean;
  showStatusBadges: boolean;
  cameraQuarter: 0 | 1 | 2 | 3;

  // Earthquake simulation state (Phase 4 & 5)
  earthquakeMagnitude: EarthquakeMagnitude;
  simulationPlan: SimulationPlan | null;
  simDisplayTime: number;
  simPhase: QuakePhase;
  simEvents: SimulationEvent[];
  windowsCrackedNow: boolean;
  windowsShatteredNow: boolean;
  playerHitNow: boolean;
  exitBlockedNow: boolean;
  isSoundMuted: boolean;
  showGuideModal: boolean;
  toastMessage: string | null;

  // Actions
  loadPreset: (presetId: string) => void;
  resetCurrentPreset: () => void;
  updateRoomShape: (shape: RoomShape) => void;
  updateRoomDimensions: (dims: Partial<{ width: number; depth: number; wallHeight: number }>) => void;
  updateRoomTheme: (floorColor: string, wallColor: string) => void;
  setCameraMode: (cameraMode: CameraMode) => void;
  toggleCameraMode: () => void;
  selectFurniture: (instanceId: string | null) => void;
  startPlacingFurniture: (catalogId: string) => void;
  startMovingFurniture: (instanceId: string) => void;
  cancelPlacementOrMove: () => void;
  rotatePreview90: () => void;
  commitPlacementAt: (x: number, z: number) => boolean;
  rotateSelectedFurniture: () => void;
  toggleAnchor: (instanceId: string) => void;
  anchorAllFurniture: () => void;
  deleteFurniture: (instanceId: string) => void;
  setPlacingPlayerMode: (active: boolean) => void;
  setPlayerPosition: (x: number, z: number) => void;
  togglePlayerPose: () => void;
  toggleHeatmap: () => void;
  toggleStatusBadges: () => void;
  rotateCamera90: (direction: 1 | -1) => void;
  setMagnitude: (mag: EarthquakeMagnitude) => void;
  startSimulation: () => void;
  advanceSimulation: (delta: number) => void;
  finishSimulationEarly: () => void;
  returnToDesign: () => void;
  toggleMute: () => void;
  setGuideModalOpen: (open: boolean) => void;
  showToast: (msg: string) => void;
  clearToast: () => void;
}

const initialPreset = getDefaultPreset();
let toastTimeout: ReturnType<typeof setTimeout> | null = null;
let triggeredEventSet = new Set<string>();
let triggeredCrashSet = new Set<string>();
let triggeredStartSet: Set<string> = new Set();
let lastHudSyncTime = 0;

export const useSimulationStore = create<SimulationState>((set, get) => ({
  mode: 'DESIGN',
  cameraMode: 'isometric',
  activePresetId: initialPreset.id,
  roomConfig: initialPreset.roomConfig,
  furniture: clonePresetFurniture(initialPreset.furniture),
  playerPosition: [...initialPreset.playerPosition] as [number, number],
  playerPose: 'drop_cover_hold',

  selectedInstanceId: null,
  placingCatalogId: null,
  movingInstanceId: null,
  previewRotation: 0,
  isPlacingPlayer: false,

  showHeatmap: true,
  showStatusBadges: true,
  cameraQuarter: 0,

  earthquakeMagnitude: 6.0,
  simulationPlan: null,
  simDisplayTime: 0,
  simPhase: 'idle',
  simEvents: [],
  windowsCrackedNow: false,
  windowsShatteredNow: false,
  playerHitNow: false,
  exitBlockedNow: false,
  isSoundMuted: false,
  showGuideModal: false,
  toastMessage: null,

  showToast: (msg: string) => {
    if (toastTimeout) clearTimeout(toastTimeout);
    set({ toastMessage: msg });
    toastTimeout = setTimeout(() => {
      set({ toastMessage: null });
    }, 3200);
  },

  clearToast: () => set({ toastMessage: null }),

  loadPreset: (presetId: string) => {
    const preset = PRESET_ROOMS.find((p) => p.id === presetId);
    if (!preset) return;
    soundEffects.stopEarthquakeRumble();
    resetLiveQuakeState();
    triggeredEventSet = new Set();
    triggeredCrashSet = new Set();
    triggeredStartSet = new Set();
    set({
      mode: 'DESIGN',
      activePresetId: preset.id,
      roomConfig: preset.roomConfig,
      furniture: clonePresetFurniture(preset.furniture),
      playerPosition: [...preset.playerPosition] as [number, number],
      selectedInstanceId: null,
      placingCatalogId: null,
      movingInstanceId: null,
      isPlacingPlayer: false,
      simulationPlan: null,
      simDisplayTime: 0,
      simPhase: 'idle',
      simEvents: [],
      windowsCrackedNow: false,
      windowsShatteredNow: false,
      playerHitNow: false,
      exitBlockedNow: false,
    });
    get().showToast(`"${preset.name}" yüklendi.`);
  },

  resetCurrentPreset: () => {
    const currentId = get().activePresetId;
    get().loadPreset(currentId);
  },

  selectFurniture: (instanceId: string | null) => {
    set({
      selectedInstanceId: instanceId,
      placingCatalogId: null,
      movingInstanceId: null,
      isPlacingPlayer: false,
    });
  },

  startPlacingFurniture: (catalogId: string) => {
    const catalog = FURNITURE_BY_ID[catalogId];
    if (!catalog) return;
    set({
      placingCatalogId: catalogId,
      movingInstanceId: null,
      selectedInstanceId: null,
      isPlacingPlayer: false,
      previewRotation: 0,
    });
    get().showToast(`${catalog.shortName} yerleştirmek için zemine tıklayın (R ile döndürün).`);
  },

  startMovingFurniture: (instanceId: string) => {
    const item = get().furniture.find((f) => f.instanceId === instanceId);
    if (!item) return;
    const catalog = FURNITURE_BY_ID[item.catalogId];
    set({
      movingInstanceId: instanceId,
      placingCatalogId: null,
      isPlacingPlayer: false,
      previewRotation: item.rotation,
    });
    get().showToast(`${catalog?.shortName ?? 'Eşya'} yeni konumuna tıklayın (R ile döndürün).`);
  },

  cancelPlacementOrMove: () => {
    set({
      placingCatalogId: null,
      movingInstanceId: null,
      isPlacingPlayer: false,
    });
  },

  rotatePreview90: () => {
    set((state) => ({
      previewRotation: (((state.previewRotation + 90) % 360) as RotationDegrees),
    }));
  },

  commitPlacementAt: (x: number, z: number) => {
    const state = get();

    // Moving existing item
    if (state.movingInstanceId) {
      const existing = state.furniture.find((f) => f.instanceId === state.movingInstanceId);
      if (!existing) return false;

      const check = computeSnappedPlacement(
        existing.catalogId,
        x,
        z,
        state.previewRotation,
        state.roomConfig,
        state.furniture,
        existing.instanceId
      );

      if (!check.valid) {
        state.showToast(check.reason ?? 'Bu alana yerleştirilemez.');
        return false;
      }

      set({
        furniture: state.furniture.map((f) =>
          f.instanceId === existing.instanceId
            ? {
                ...f,
                position: check.snappedPosition,
                rotation: check.snappedRotation,
              }
            : f
        ),
        movingInstanceId: null,
        selectedInstanceId: existing.instanceId,
      });
      state.showToast('Eşya yeni konumuna taşındı.');
      return true;
    }

    // Placing new item from catalog
    if (state.placingCatalogId) {
      const check = computeSnappedPlacement(
        state.placingCatalogId,
        x,
        z,
        state.previewRotation,
        state.roomConfig,
        state.furniture
      );

      if (!check.valid) {
        state.showToast(check.reason ?? 'Bu alana yerleştirilemez.');
        return false;
      }

      const newId = `item-${state.placingCatalogId}-${Date.now()}`;
      const newItem: PlacedFurniture = {
        instanceId: newId,
        catalogId: state.placingCatalogId,
        position: check.snappedPosition,
        rotation: check.snappedRotation,
        isAnchored: false,
      };

      const catalog = FURNITURE_BY_ID[state.placingCatalogId];
      set({
        furniture: [...state.furniture, newItem],
        placingCatalogId: null,
        selectedInstanceId: newId,
      });
      state.showToast(`${catalog?.shortName ?? 'Eşya'} odaya eklendi.`);
      return true;
    }

    return false;
  },

  rotateSelectedFurniture: () => {
    const state = get();
    if (!state.selectedInstanceId) return;
    const item = state.furniture.find((f) => f.instanceId === state.selectedInstanceId);
    if (!item) return;

    const nextRot = (((item.rotation + 90) % 360) as RotationDegrees);
    const check = computeSnappedPlacement(
      item.catalogId,
      item.position[0],
      item.position[2],
      nextRot,
      state.roomConfig,
      state.furniture,
      item.instanceId
    );

    if (!check.valid) {
      state.showToast('Döndürmek için yeterli boş alan yok — önce eşyayı biraz kaydırın.');
      return;
    }

    set({
      furniture: state.furniture.map((f) =>
        f.instanceId === item.instanceId
          ? {
              ...f,
              position: check.snappedPosition,
              rotation: check.snappedRotation,
            }
          : f
      ),
    });
  },

  toggleAnchor: (instanceId: string) => {
    const state = get();
    const item = state.furniture.find((f) => f.instanceId === instanceId);
    if (!item) return;
    const catalog = FURNITURE_BY_ID[item.catalogId];
    if (!catalog?.canBeAnchored) return;

    const nextAnchored = !item.isAnchored;
    soundEffects.playAnchorClick(nextAnchored);
    set({
      furniture: state.furniture.map((f) =>
        f.instanceId === instanceId ? { ...f, isAnchored: nextAnchored } : f
      ),
    });
    state.showToast(
      nextAnchored
        ? `${catalog.shortName} L-demiri ile duvara sabitlendi!`
        : `${catalog.shortName} sabitlemesi kaldırıldı.`
    );
  },

  anchorAllFurniture: () => {
    const state = get();
    soundEffects.playAnchorClick(true);
    set({
      furniture: state.furniture.map((f) => {
        const catalog = FURNITURE_BY_ID[f.catalogId];
        return catalog?.canBeAnchored ? { ...f, isAnchored: true } : f;
      }),
    });
    state.showToast('Tüm devrilebilir eşyalar L-demiri ile duvara sabitlendi!');
  },

  deleteFurniture: (instanceId: string) => {
    const state = get();
    const item = state.furniture.find((f) => f.instanceId === instanceId);
    const catalog = item ? FURNITURE_BY_ID[item.catalogId] : null;
    set({
      furniture: state.furniture.filter((f) => f.instanceId !== instanceId),
      selectedInstanceId: state.selectedInstanceId === instanceId ? null : state.selectedInstanceId,
      movingInstanceId: state.movingInstanceId === instanceId ? null : state.movingInstanceId,
    });
    if (catalog) {
      state.showToast(`${catalog.shortName} odadan kaldırıldı.`);
    }
  },

  setPlacingPlayerMode: (active: boolean) => {
    set({
      isPlacingPlayer: active,
      placingCatalogId: null,
      movingInstanceId: null,
      selectedInstanceId: null,
    });
    if (active) {
      get().showToast('Karakterin Çök-Kapan-Tutun yapacağı güvenli noktaya tıklayın.');
    }
  },

  setPlayerPosition: (x: number, z: number) => {
    const { roomConfig } = get();
    const [clampedX, clampedZ] = clampPointToRoom(snapToStep(x, 0.25), snapToStep(z, 0.25), roomConfig, 0.35);
    set({
      playerPosition: [clampedX, clampedZ],
      isPlacingPlayer: false,
    });
    get().showToast('Karakterin güvenli noktası güncellendi.');
  },

  updateRoomShape: (shape: RoomShape) => {
    const state = get();
    if (state.mode !== 'DESIGN') return;
    const candidateRoom: RoomConfig = { ...state.roomConfig, shape };
    const fittedRoom: RoomConfig = {
      ...candidateRoom,
      openings: fitOpeningsToRoom(candidateRoom),
    };
    const nextFurniture = reconcileFurnitureToRoom(state.furniture, fittedRoom);
    const nextPlayer = clampPointToRoom(state.playerPosition[0], state.playerPosition[1], fittedRoom, 0.35);

    set({
      roomConfig: fittedRoom,
      furniture: nextFurniture,
      playerPosition: nextPlayer,
      selectedInstanceId: null,
      placingCatalogId: null,
      movingInstanceId: null,
    });
    const label = shape === 'rectangle' ? 'Dikdörtgen' : shape === 'l_shape' ? 'L-Tipi' : 'T-Tipi';
    state.showToast(`Oda şekli "${label}" olarak güncellendi.`);
  },

  updateRoomDimensions: (dims) => {
    const state = get();
    if (state.mode !== 'DESIGN') return;
    const width = Math.max(4, Math.min(9, dims.width ?? state.roomConfig.width));
    const depth = Math.max(4, Math.min(9, dims.depth ?? state.roomConfig.depth));
    const wallHeight = Math.max(2.4, Math.min(3.6, Number((dims.wallHeight ?? state.roomConfig.wallHeight).toFixed(1))));

    const candidateRoom: RoomConfig = {
      ...state.roomConfig,
      width,
      depth,
      wallHeight,
    };
    const fittedRoom: RoomConfig = {
      ...candidateRoom,
      openings: fitOpeningsToRoom(candidateRoom),
    };
    const nextFurniture = reconcileFurnitureToRoom(state.furniture, fittedRoom);
    const nextPlayer = clampPointToRoom(state.playerPosition[0], state.playerPosition[1], fittedRoom, 0.35);

    set({
      roomConfig: fittedRoom,
      furniture: nextFurniture,
      playerPosition: nextPlayer,
    });
  },

  updateRoomTheme: (floorColor: string, wallColor: string) => {
    set((state) => ({
      roomConfig: { ...state.roomConfig, floorColor, wallColor },
    }));
  },

  setCameraMode: (cameraMode: CameraMode) => {
    set({
      cameraMode,
      placingCatalogId: null,
      movingInstanceId: null,
      isPlacingPlayer: false,
    });
    get().showToast(
      cameraMode === 'first_person'
        ? '1. Şahıs Bakış Açısı aktif — çevrenize bakmak için fareyle sürükleyin.'
        : 'İzometrik 3D Kamera aktif.'
    );
  },

  toggleCameraMode: () => {
    const next: CameraMode = get().cameraMode === 'isometric' ? 'first_person' : 'isometric';
    get().setCameraMode(next);
  },

  togglePlayerPose: () => {
    set((state) => ({
      playerPose: state.playerPose === 'drop_cover_hold' ? 'idle' : 'drop_cover_hold',
    }));
  },

  toggleHeatmap: () => set((state) => ({ showHeatmap: !state.showHeatmap })),

  toggleStatusBadges: () => set((state) => ({ showStatusBadges: !state.showStatusBadges })),

  rotateCamera90: (direction: 1 | -1) => {
    set((state) => ({
      cameraQuarter: (((state.cameraQuarter + direction + 4) % 4) as 0 | 1 | 2 | 3),
    }));
  },

  setMagnitude: (mag: EarthquakeMagnitude) => set({ earthquakeMagnitude: mag }),

  startSimulation: () => {
    const state = get();
    const activePreset = PRESET_ROOMS.find((p) => p.id === state.activePresetId);
    const plan = computeSimulationPlan(
      state.roomConfig,
      state.furniture,
      state.playerPosition,
      state.earthquakeMagnitude,
      activePreset?.name ?? 'Özel Oda'
    );

    resetLiveQuakeState();
    liveQuakeState.active = true;
    liveQuakeState.duration = plan.duration;
    liveQuakeState.phase = 'p_wave';

    triggeredEventSet = new Set();
    triggeredCrashSet = new Set();
    triggeredStartSet = new Set();
    lastHudSyncTime = 0;

    soundEffects.startEarthquakeRumble();

    set({
      mode: 'SIMULATION',
      playerPose: 'drop_cover_hold',
      selectedInstanceId: null,
      placingCatalogId: null,
      movingInstanceId: null,
      isPlacingPlayer: false,
      simulationPlan: plan,
      simDisplayTime: 0,
      simPhase: 'p_wave',
      simEvents: [],
      windowsCrackedNow: false,
      windowsShatteredNow: false,
      playerHitNow: false,
      exitBlockedNow: false,
    });
  },

  advanceSimulation: (delta: number) => {
    const state = get();
    if (state.mode !== 'SIMULATION' || !state.simulationPlan) return;

    const plan = state.simulationPlan;
    const clampedDelta = Math.min(delta, 0.05);
    const nextElapsed = Math.min(plan.duration, liveQuakeState.elapsed + clampedDelta);

    const wave = evaluateQuakeWave(nextElapsed, plan.magnitude);
    liveQuakeState.elapsed = nextElapsed;
    liveQuakeState.phase = wave.phase;
    liveQuakeState.intensity = wave.intensity;
    liveQuakeState.shakeX = wave.shakeX;
    liveQuakeState.shakeY = wave.shakeY;
    liveQuakeState.shakeZ = wave.shakeZ;
    liveQuakeState.seismographValue = wave.seismographValue;

    soundEffects.updateEarthquakeRumble(wave.intensity, wave.phase);

    // Fire audio crashes when each toppling item hits the floor
    for (const outcome of plan.report.toppledItems) {
      if (
        outcome.toppleStartTime !== null &&
        nextElapsed >= outcome.toppleStartTime &&
        !triggeredStartSet.has(outcome.instanceId)
      ) {
        triggeredStartSet.add(outcome.instanceId);
        soundEffects.playToppleStart();
      }
      if (
        outcome.toppleStartTime !== null &&
        nextElapsed >= outcome.toppleStartTime + 0.68 &&
        !triggeredCrashSet.has(outcome.instanceId)
      ) {
        triggeredCrashSet.add(outcome.instanceId);
        soundEffects.playToppleCrash(outcome.hasGlass);
      }
    }

    // Fire window shatter sound
    const newlyCracked =
      plan.windowCrackTime !== null && nextElapsed >= plan.windowCrackTime && !state.windowsCrackedNow;
    const newlyShattered =
      plan.windowShatterTime !== null &&
      nextElapsed >= plan.windowShatterTime &&
      !state.windowsShatteredNow;

    if (newlyShattered) {
      soundEffects.playGlassShatter();
    }

    const newlyPlayerHit =
      plan.playerHitTime !== null && nextElapsed >= plan.playerHitTime && !state.playerHitNow;
    const newlyExitBlocked =
      plan.exitBlockTime !== null && nextElapsed >= plan.exitBlockTime && !state.exitBlockedNow;

    // Collect newly triggered HUD events
    const newEvents: SimulationEvent[] = [];
    for (const evt of plan.scheduledEvents) {
      if (nextElapsed >= evt.time && !triggeredEventSet.has(evt.id)) {
        triggeredEventSet.add(evt.id);
        newEvents.push(evt);
      }
    }

    // Finish simulation and open Report Modal
    if (nextElapsed >= plan.duration) {
      liveQuakeState.active = false;
      liveQuakeState.intensity = 0;
      liveQuakeState.shakeX = 0;
      liveQuakeState.shakeY = 0;
      liveQuakeState.shakeZ = 0;
      liveQuakeState.phase = 'finished';

      soundEffects.stopEarthquakeRumble();
      soundEffects.playReportChime(plan.report.totalScore >= 75);

      set({
        mode: 'REPORT',
        simDisplayTime: plan.duration,
        simPhase: 'finished',
        simEvents: newEvents.length > 0 ? [...newEvents.reverse(), ...state.simEvents] : state.simEvents,
        windowsCrackedNow: plan.windowCrackTime !== null,
        windowsShatteredNow: plan.windowShatterTime !== null,
        playerHitNow: plan.playerHitTime !== null,
        exitBlockedNow: plan.exitBlockTime !== null,
      });
      return;
    }

    // Sync discrete UI state periodically (~10 Hz) or immediately on new events/flags
    const shouldSyncHud =
      nextElapsed - lastHudSyncTime >= 0.1 ||
      newEvents.length > 0 ||
      newlyCracked ||
      newlyShattered ||
      newlyPlayerHit ||
      newlyExitBlocked ||
      wave.phase !== state.simPhase;

    if (shouldSyncHud) {
      lastHudSyncTime = nextElapsed;
      set({
        simDisplayTime: nextElapsed,
        simPhase: wave.phase,
        simEvents:
          newEvents.length > 0 ? [...newEvents.reverse(), ...state.simEvents] : state.simEvents,
        windowsCrackedNow: state.windowsCrackedNow || newlyCracked,
        windowsShatteredNow: state.windowsShatteredNow || newlyShattered,
        playerHitNow: state.playerHitNow || newlyPlayerHit,
        exitBlockedNow: state.exitBlockedNow || newlyExitBlocked,
      });
    }
  },

  finishSimulationEarly: () => {
    const state = get();
    if (!state.simulationPlan) return;
    const plan = state.simulationPlan;

    liveQuakeState.active = false;
    liveQuakeState.elapsed = plan.duration;
    liveQuakeState.intensity = 0;
    liveQuakeState.shakeX = 0;
    liveQuakeState.shakeY = 0;
    liveQuakeState.shakeZ = 0;
    liveQuakeState.phase = 'finished';

    soundEffects.stopEarthquakeRumble();
    soundEffects.playReportChime(plan.report.totalScore >= 75);

    set({
      mode: 'REPORT',
      simDisplayTime: plan.duration,
      simPhase: 'finished',
      simEvents: [...plan.scheduledEvents].reverse(),
      windowsCrackedNow: plan.windowCrackTime !== null,
      windowsShatteredNow: plan.windowShatterTime !== null,
      playerHitNow: plan.playerHitTime !== null,
      exitBlockedNow: plan.exitBlockTime !== null,
    });
  },

  returnToDesign: () => {
    soundEffects.stopEarthquakeRumble();
    resetLiveQuakeState();
    triggeredEventSet = new Set();
    triggeredCrashSet = new Set();
    triggeredStartSet = new Set();

    set({
      mode: 'DESIGN',
      simulationPlan: null,
      simDisplayTime: 0,
      simPhase: 'idle',
      simEvents: [],
      windowsCrackedNow: false,
      windowsShatteredNow: false,
      playerHitNow: false,
      exitBlockedNow: false,
    });
  },

  toggleMute: () => {
    const nextMuted = !get().isSoundMuted;
    soundEffects.setMuted(nextMuted);
    set({ isSoundMuted: nextMuted });
  },

  setGuideModalOpen: (open: boolean) => set({ showGuideModal: open }),
}));
