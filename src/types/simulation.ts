export type AppMode = 'DESIGN' | 'SIMULATION' | 'REPORT';

export type CameraMode = 'isometric' | 'first_person';

export type RoomShape = 'rectangle' | 'l_shape' | 't_shape';

export type EarthquakeMagnitude = 4.5 | 6.0 | 7.4;

export type QuakePhase = 'idle' | 'p_wave' | 's_wave' | 'damping' | 'finished';

export type FurnitureCategory =
  | 'heavy_furniture'
  | 'safe_furniture'
  | 'electronics_decor'
  | 'structural';

export type WallSide = 'north' | 'south' | 'east' | 'west';

export type RotationDegrees = 0 | 90 | 180 | 270;

export type MountType = 'floor' | 'wall' | 'ceiling';

export type DangerZoneType = 'topple_forward' | 'drop_below' | 'glass_shatter' | 'sway_drop' | 'none';

export interface DangerZoneSpec {
  type: DangerZoneType;
  /** Forward or radial reach in meters when unanchored / triggered */
  reach: number;
  /** Extra width padding on sides in meters */
  sidePadding?: number;
  /** Description of the hazard */
  description: string;
}

export interface SafeZoneSpec {
  enabled: boolean;
  /** Where the safe Drop-Cover-Hold zone is relative to the item */
  placement: 'under' | 'beside' | 'under_and_beside';
  /** Reach outward from item edges in meters for 'beside' */
  margin: number;
  description: string;
}

export interface FurnitureCatalogItem {
  id: string;
  name: string;
  shortName: string;
  category: FurnitureCategory;
  mountType: MountType;
  /** [width (X), height (Y), depth (Z)] in meters at rotation 0 */
  dimensions: [number, number, number];
  /** Default vertical center/base height for wall or ceiling mounted items */
  defaultElevation: number;
  canBeAnchored: boolean;
  /** Magnitude threshold (Mw) at which unanchored item begins toppling/falling */
  toppleThreshold: number;
  dangerZone: DangerZoneSpec;
  safeZone: SafeZoneSpec;
  educationalTip: string;
  primaryColor: string;
  accentColor: string;
}

export interface PlacedFurniture {
  instanceId: string;
  catalogId: string;
  /** Center position [x, y, z] in meters */
  position: [number, number, number];
  rotation: RotationDegrees;
  isAnchored: boolean;
}

export interface RoomOpening {
  id: string;
  type: 'window' | 'door';
  wall: WallSide;
  /** Offset along the wall from center in meters */
  offset: number;
  width: number;
  height: number;
  /** Elevation from floor in meters (0 for door, ~0.9 for window) */
  sillHeight: number;
}

export interface RoomConfig {
  shape: RoomShape;
  width: number;
  depth: number;
  wallHeight: number;
  gridSize: number;
  floorColor: string;
  wallColor: string;
  openings: RoomOpening[];
}

export interface PresetRoom {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  difficulty: 'Kolay' | 'Orta' | 'Zor';
  roomConfig: RoomConfig;
  furniture: PlacedFurniture[];
  playerPosition: [number, number];
}

export type SafetyLevel = 'safe' | 'caution' | 'danger';

export interface SafetyCell {
  x: number;
  z: number;
  size: number;
  level: SafetyLevel;
  reasons: string[];
}

export interface PlayerSafetyStatus {
  level: SafetyLevel;
  title: string;
  reasons: string[];
  nearSafeFurnitureName?: string;
}

export interface ExitSafetyStatus {
  isBlocked: boolean;
  blockingItems: string[];
}

export interface RoomSafetyAnalysis {
  cells: SafetyCell[];
  playerStatus: PlayerSafetyStatus;
  exitStatus: ExitSafetyStatus;
  anchoredCount: number;
  unanchoredRiskCount: number;
  totalAnchorableCount: number;
  safeCellCount: number;
  dangerCellCount: number;
  cautionCellCount: number;
  readinessScore: number;
  warnings: string[];
  positives: string[];
}

export type PlayerPose = 'idle' | 'drop_cover_hold';

export interface SimulationEvent {
  id: string;
  time: number;
  severity: 'danger' | 'warning' | 'success' | 'info';
  message: string;
}

export interface FurnitureSimOutcome {
  instanceId: string;
  catalogId: string;
  name: string;
  shortName: string;
  didTopple: boolean;
  wasAnchored: boolean;
  wasSavedByAnchor: boolean;
  /** Timestamp in seconds when toppling/falling begins (null if it does not topple) */
  toppleStartTime: number | null;
  hasGlass: boolean;
  educationalTip: string;
  dangerDescription: string;
}

export type BadgeTier = 'gold' | 'silver' | 'bronze' | 'risk';

export interface SimulationReport {
  magnitude: EarthquakeMagnitude;
  presetName: string;
  totalScore: number;
  badgeTitle: string;
  badgeSubtitle: string;
  badgeTier: BadgeTier;
  toppledItems: FurnitureSimOutcome[];
  savedByAnchorItems: FurnitureSimOutcome[];
  untoppledUnanchoredCount: number;
  playerInjured: boolean;
  playerInSafeZone: boolean;
  playerNearSafeFurniture?: string;
  playerSummary: string;
  playerInjuryReasons: string[];
  exitBlocked: boolean;
  exitBlockingItems: string[];
  windowsCracked: boolean;
  windowsShattered: boolean;
  recommendations: string[];
}

export interface SimulationPlan {
  duration: number;
  magnitude: EarthquakeMagnitude;
  outcomesById: Record<string, FurnitureSimOutcome>;
  windowCrackTime: number | null;
  windowShatterTime: number | null;
  playerHitTime: number | null;
  exitBlockTime: number | null;
  scheduledEvents: SimulationEvent[];
  report: SimulationReport;
}
