import { FURNITURE_BY_ID } from '../data/furnitureCatalog';
import {
  ExitSafetyStatus,
  PlacedFurniture,
  PlayerSafetyStatus,
  RoomConfig,
  RoomOpening,
  RoomSafetyAnalysis,
  RotationDegrees,
  SafetyCell,
  SafetyLevel,
} from '../types/simulation';
import { isPointInsideRoom } from './roomGeometry';

export interface Rect2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function getOrientedSize(
  dimensions: [number, number, number],
  rotation: RotationDegrees
): [number, number] {
  const [w, , d] = dimensions;
  if (rotation === 90 || rotation === 270) {
    return [d, w];
  }
  return [w, d];
}

export function getForwardVector(rotation: RotationDegrees): [number, number] {
  switch (rotation) {
    case 0:
      return [0, 1]; // +Z
    case 90:
      return [1, 0]; // +X
    case 180:
      return [0, -1]; // -Z
    case 270:
      return [-1, 0]; // -X
  }
}

export function getFurnitureFootprint(item: PlacedFurniture): Rect2D {
  const catalog = FURNITURE_BY_ID[item.catalogId];
  if (!catalog) {
    return {
      minX: item.position[0] - 0.25,
      maxX: item.position[0] + 0.25,
      minZ: item.position[2] - 0.25,
      maxZ: item.position[2] + 0.25,
    };
  }
  const [sx, sz] = getOrientedSize(catalog.dimensions, item.rotation);
  return {
    minX: item.position[0] - sx / 2,
    maxX: item.position[0] + sx / 2,
    minZ: item.position[2] - sz / 2,
    maxZ: item.position[2] + sz / 2,
  };
}

export function rectsOverlap(a: Rect2D, b: Rect2D, epsilon = 0.02): boolean {
  return (
    a.minX < b.maxX - epsilon &&
    a.maxX > b.minX + epsilon &&
    a.minZ < b.maxZ - epsilon &&
    a.maxZ > b.minZ + epsilon
  );
}

export function pointInRect(x: number, z: number, rect: Rect2D): boolean {
  return x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ;
}

export function getOpeningZoneRect(
  opening: RoomOpening,
  room: RoomConfig,
  inwardDepth: number,
  sidePad = 0.15
): Rect2D {
  const halfW = room.width / 2;
  const halfD = room.depth / 2;
  const spanHalf = opening.width / 2 + sidePad;

  switch (opening.wall) {
    case 'north':
      return {
        minX: opening.offset - spanHalf,
        maxX: opening.offset + spanHalf,
        minZ: -halfD,
        maxZ: -halfD + inwardDepth,
      };
    case 'south':
      return {
        minX: opening.offset - spanHalf,
        maxX: opening.offset + spanHalf,
        minZ: halfD - inwardDepth,
        maxZ: halfD,
      };
    case 'west':
      return {
        minX: -halfW,
        maxX: -halfW + inwardDepth,
        minZ: opening.offset - spanHalf,
        maxZ: opening.offset + spanHalf,
      };
    case 'east':
      return {
        minX: halfW - inwardDepth,
        maxX: halfW,
        minZ: opening.offset - spanHalf,
        maxZ: opening.offset + spanHalf,
      };
  }
}

export function getToppleDangerRect(item: PlacedFurniture): Rect2D | null {
  const catalog = FURNITURE_BY_ID[item.catalogId];
  if (!catalog) return null;
  if (item.isAnchored && catalog.canBeAnchored) return null;

  const { type, reach, sidePadding = 0.1 } = catalog.dangerZone;
  if (type !== 'topple_forward' && type !== 'drop_below') return null;

  const fp = getFurnitureFootprint(item);
  const [fx, fz] = getForwardVector(item.rotation);

  if (fz > 0) {
    // Facing +Z
    return {
      minX: fp.minX - sidePadding,
      maxX: fp.maxX + sidePadding,
      minZ: fp.minZ,
      maxZ: fp.maxZ + reach,
    };
  }
  if (fz < 0) {
    // Facing -Z
    return {
      minX: fp.minX - sidePadding,
      maxX: fp.maxX + sidePadding,
      minZ: fp.minZ - reach,
      maxZ: fp.maxZ,
    };
  }
  if (fx > 0) {
    // Facing +X
    return {
      minX: fp.minX,
      maxX: fp.maxX + reach,
      minZ: fp.minZ - sidePadding,
      maxZ: fp.maxZ + sidePadding,
    };
  }
  // Facing -X
  return {
    minX: fp.minX - reach,
    maxX: fp.maxX,
    minZ: fp.minZ - sidePadding,
    maxZ: fp.maxZ + sidePadding,
  };
}

export function getSafeZoneRect(item: PlacedFurniture): Rect2D | null {
  const catalog = FURNITURE_BY_ID[item.catalogId];
  if (!catalog || !catalog.safeZone.enabled) return null;

  const fp = getFurnitureFootprint(item);
  const m = catalog.safeZone.margin;
  return {
    minX: fp.minX - m,
    maxX: fp.maxX + m,
    minZ: fp.minZ - m,
    maxZ: fp.maxZ + m,
  };
}

interface DangerZoneEntry {
  kind: 'rect' | 'circle';
  rect?: Rect2D;
  cx?: number;
  cz?: number;
  radius?: number;
  reason: string;
  sourceName: string;
}

interface SafeZoneEntry {
  rect: Rect2D;
  sourceName: string;
  description: string;
}

export function analyzeRoomSafety(
  room: RoomConfig,
  furniture: PlacedFurniture[],
  playerPosition: [number, number]
): RoomSafetyAnalysis {
  const dangerZones: DangerZoneEntry[] = [];
  const safeZones: SafeZoneEntry[] = [];
  const warnings: string[] = [];
  const positives: string[] = [];

  // 1. Window glass shatter danger zones
  const windows = room.openings.filter((o) => o.type === 'window');
  for (const win of windows) {
    dangerZones.push({
      kind: 'rect',
      rect: getOpeningZoneRect(win, room, 1.15, 0.2),
      reason: 'Pencere önü cam kırılma tehlike bölgesi',
      sourceName: 'Pencere Camı',
    });
  }

  // 2. Furniture danger & safe zones
  let anchoredCount = 0;
  let unanchoredRiskCount = 0;
  let totalAnchorableCount = 0;

  for (const item of furniture) {
    const catalog = FURNITURE_BY_ID[item.catalogId];
    if (!catalog) continue;

    if (catalog.canBeAnchored) {
      totalAnchorableCount++;
      if (item.isAnchored) {
        anchoredCount++;
      } else {
        unanchoredRiskCount++;
      }
    }

    if (catalog.dangerZone.type === 'sway_drop') {
      dangerZones.push({
        kind: 'circle',
        cx: item.position[0],
        cz: item.position[2],
        radius: catalog.dangerZone.reach,
        reason: `${catalog.shortName} altı sallanma ve düşme tehlikesi`,
        sourceName: catalog.shortName,
      });
    } else {
      const dangerRect = getToppleDangerRect(item);
      if (dangerRect) {
        dangerZones.push({
          kind: 'rect',
          rect: dangerRect,
          reason: `Sabitlenmemiş ${catalog.shortName} devrilme/düşme alanı`,
          sourceName: catalog.shortName,
        });
      }
    }

    const safeRect = getSafeZoneRect(item);
    if (safeRect) {
      safeZones.push({
        rect: safeRect,
        sourceName: catalog.shortName,
        description: catalog.safeZone.description,
      });
    }
  }

  // 3. Door exit path clearance check
  const doors = room.openings.filter((o) => o.type === 'door');
  const blockingItemsSet = new Set<string>();

  for (const door of doors) {
    const doorClearance = getOpeningZoneRect(door, room, 1.25, 0.15);
    for (const item of furniture) {
      const catalog = FURNITURE_BY_ID[item.catalogId];
      if (!catalog || catalog.mountType !== 'floor') continue;

      const fp = getFurnitureFootprint(item);
      if (rectsOverlap(fp, doorClearance, 0.05)) {
        blockingItemsSet.add(`${catalog.shortName} (kapı önünde konumlanmış)`);
      }

      const dangerRect = getToppleDangerRect(item);
      if (dangerRect && rectsOverlap(dangerRect, doorClearance, 0.05)) {
        blockingItemsSet.add(`Sabitlenmemiş ${catalog.shortName} (devrildiğinde kapıyı kapatır)`);
      }
    }
  }

  const exitStatus: ExitSafetyStatus = {
    isBlocked: blockingItemsSet.size > 0,
    blockingItems: Array.from(blockingItemsSet),
  };

  if (exitStatus.isBlocked) {
    warnings.push(`Tahliye kapısı risk altında: ${exitStatus.blockingItems.join(', ')}.`);
  } else {
    positives.push('Tahliye kapısı önü açık ve güvenli.');
  }

  if (unanchoredRiskCount > 0) {
    warnings.push(`${unanchoredRiskCount} adet devrilebilir eşya henüz duvara sabitlenmedi.`);
  } else if (totalAnchorableCount > 0) {
    positives.push(`Tüm devrilebilir eşyalar (${anchoredCount}/${totalAnchorableCount}) duvara sabitlendi.`);
  }

  // Helper to evaluate a point (x, z)
  const evaluatePoint = (
    x: number,
    z: number
  ): { level: SafetyLevel; reasons: string[]; safeSource?: string } => {
    const dangerReasons: string[] = [];

    for (const dz of dangerZones) {
      if (dz.kind === 'rect' && dz.rect && pointInRect(x, z, dz.rect)) {
        if (!dangerReasons.includes(dz.reason)) {
          dangerReasons.push(dz.reason);
        }
      } else if (dz.kind === 'circle' && dz.cx !== undefined && dz.cz !== undefined && dz.radius !== undefined) {
        const dist = Math.hypot(x - dz.cx, z - dz.cz);
        if (dist <= dz.radius) {
          if (!dangerReasons.includes(dz.reason)) {
            dangerReasons.push(dz.reason);
          }
        }
      }
    }

    if (dangerReasons.length > 0) {
      return { level: 'danger', reasons: dangerReasons };
    }

    // Check safe zones
    for (const sz of safeZones) {
      if (pointInRect(x, z, sz.rect)) {
        return {
          level: 'safe',
          reasons: [sz.description],
          safeSource: sz.sourceName,
        };
      }
    }

    return {
      level: 'caution',
      reasons: ['Açık alan: Baş ve boynu koruyacak sağlam bir mobilya (masa, baza, kanepe) yanında değilsiniz.'],
    };
  };

  // 4. Build heatmap cells across the room floor
  const cellSize = room.gridSize; // 0.5m
  const cols = Math.round(room.width / cellSize);
  const rows = Math.round(room.depth / cellSize);
  const startX = -room.width / 2 + cellSize / 2;
  const startZ = -room.depth / 2 + cellSize / 2;

  const cells: SafetyCell[] = [];
  let safeCellCount = 0;
  let dangerCellCount = 0;
  let cautionCellCount = 0;

  for (let ix = 0; ix < cols; ix++) {
    for (let iz = 0; iz < rows; iz++) {
      const cx = startX + ix * cellSize;
      const cz = startZ + iz * cellSize;
      if (!isPointInsideRoom(cx, cz, room, 0.04)) continue;
      const evalResult = evaluatePoint(cx, cz);

      if (evalResult.level === 'safe') safeCellCount++;
      else if (evalResult.level === 'danger') dangerCellCount++;
      else cautionCellCount++;

      cells.push({
        x: cx,
        z: cz,
        size: cellSize,
        level: evalResult.level,
        reasons: evalResult.reasons,
      });
    }
  }

  // 5. Evaluate player character position
  const playerEval = evaluatePoint(playerPosition[0], playerPosition[1]);
  let playerTitle = 'Güvenli Çök-Kapan-Tutun Noktası';
  if (playerEval.level === 'danger') {
    playerTitle = 'Yüksek Riskli Konum!';
    warnings.push(`Karakter tehlikeli bölgede: ${playerEval.reasons[0]}.`);
  } else if (playerEval.level === 'caution') {
    playerTitle = 'Orta Riskli (Korunaksız) Konum';
    warnings.push('Karakteri sağlam bir masa, baza veya kanepe yanına yerleştirmeniz önerilir.');
  } else {
    positives.push(
      `Karakter ${playerEval.safeSource ?? 'sağlam mobilya'} yanında güvenli Çök-Kapan-Tutun noktasında.`
    );
  }

  const playerStatus: PlayerSafetyStatus = {
    level: playerEval.level,
    title: playerTitle,
    reasons: playerEval.reasons,
    nearSafeFurnitureName: playerEval.safeSource,
  };

  // 6. Readiness Score (0 - 100)
  const anchorScore =
    totalAnchorableCount === 0 ? 50 : Math.round((anchoredCount / totalAnchorableCount) * 50);
  const playerScore = playerEval.level === 'safe' ? 30 : playerEval.level === 'caution' ? 15 : 0;
  const exitScore = exitStatus.isBlocked ? 0 : 20;
  const readinessScore = Math.max(0, Math.min(100, anchorScore + playerScore + exitScore));

  return {
    cells,
    playerStatus,
    exitStatus,
    anchoredCount,
    unanchoredRiskCount,
    totalAnchorableCount,
    safeCellCount,
    dangerCellCount,
    cautionCellCount,
    readinessScore,
    warnings,
    positives,
  };
}
