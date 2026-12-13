import { RoomConfig, RoomOpening, RoomShape, WallSide } from '../types/simulation';
import { Rect2D } from './safetyAnalyzer';

export interface RoomWallDef {
  id: string;
  side: WallSide;
  /** Primary wall for attaching windows/doors of this cardinal side */
  isPrimaryForSide: boolean;
  start: [number, number];
  end: [number, number];
  length: number;
  center: [number, number];
  inwardNormal: [number, number];
  rotationY: number;
}

export const ROOM_SHAPE_LABELS: Record<RoomShape, { name: string; subtitle: string }> = {
  rectangle: {
    name: 'Dikdörtgen / Kare',
    subtitle: 'Standart 4 duvarlı oda planı',
  },
  l_shape: {
    name: 'L-Tipi Oda',
    subtitle: 'Köşe girintili modern daire planı',
  },
  t_shape: {
    name: 'T-Tipi / Girintili',
    subtitle: 'Pencere nişli simetrik oda planı',
  },
};

function snapHalf(val: number): number {
  return Math.round(val * 2) / 2;
}

/** Returns rectangular corner cutouts removed from the outer width x depth bounding box */
export function getRoomCutouts(room: RoomConfig): Rect2D[] {
  const hw = room.width / 2;
  const hd = room.depth / 2;

  if (room.shape === 'l_shape') {
    const cutW = Math.min(room.width - 2.5, Math.max(1.5, snapHalf(room.width * 0.4)));
    const cutD = Math.min(room.depth - 2.5, Math.max(1.5, snapHalf(room.depth * 0.42)));
    return [
      {
        minX: hw - cutW,
        maxX: hw,
        minZ: -hd,
        maxZ: -hd + cutD,
      },
    ];
  }

  if (room.shape === 't_shape') {
    const maxEachCutW = Math.max(1.0, snapHalf((room.width - 2.0) / 2));
    const cutW = Math.min(maxEachCutW, Math.max(1.0, snapHalf(room.width * 0.24)));
    const cutD = Math.min(room.depth - 2.5, Math.max(1.5, snapHalf(room.depth * 0.36)));
    return [
      // North-West cutout
      {
        minX: -hw,
        maxX: -hw + cutW,
        minZ: -hd,
        maxZ: -hd + cutD,
      },
      // North-East cutout
      {
        minX: hw - cutW,
        maxX: hw,
        minZ: -hd,
        maxZ: -hd + cutD,
      },
    ];
  }

  return [];
}

/** Computes exact floor area in square meters */
export function getRoomArea(room: RoomConfig): number {
  const base = room.width * room.depth;
  const cutArea = getRoomCutouts(room).reduce(
    (sum, c) => sum + Math.max(0, c.maxX - c.minX) * Math.max(0, c.maxZ - c.minZ),
    0
  );
  return Math.max(1, Number((base - cutArea).toFixed(1)));
}

export function isPointInsideRoom(
  x: number,
  z: number,
  room: RoomConfig,
  margin = 0
): boolean {
  const hw = room.width / 2;
  const hd = room.depth / 2;
  if (x < -hw + margin || x > hw - margin || z < -hd + margin || z > hd - margin) {
    return false;
  }

  const cutouts = getRoomCutouts(room);
  for (const c of cutouts) {
    if (
      x > c.minX - margin &&
      x < c.maxX + margin &&
      z > c.minZ - margin &&
      z < c.maxZ + margin
    ) {
      return false;
    }
  }
  return true;
}

export function isRectInsideRoom(
  rect: Rect2D,
  room: RoomConfig,
  margin = 0.03
): boolean {
  const hw = room.width / 2;
  const hd = room.depth / 2;
  if (
    rect.minX < -hw + margin ||
    rect.maxX > hw - margin ||
    rect.minZ < -hd + margin ||
    rect.maxZ > hd - margin
  ) {
    return false;
  }

  const cutouts = getRoomCutouts(room);
  for (const c of cutouts) {
    const overlapsCutout =
      rect.minX < c.maxX + margin &&
      rect.maxX > c.minX - margin &&
      rect.minZ < c.maxZ + margin &&
      rect.maxZ > c.minZ - margin;
    if (overlapsCutout) {
      return false;
    }
  }
  return true;
}

/** Ordered perimeter polygon vertices [x, z] (clockwise in XZ where +X right, +Z down) */
export function getRoomPolygonVertices(room: RoomConfig): [number, number][] {
  const hw = room.width / 2;
  const hd = room.depth / 2;

  if (room.shape === 'l_shape') {
    const [ne] = getRoomCutouts(room);
    return [
      [-hw, -hd],
      [ne.minX, -hd],
      [ne.minX, ne.maxZ],
      [hw, ne.maxZ],
      [hw, hd],
      [-hw, hd],
    ];
  }

  if (room.shape === 't_shape') {
    const [nw, ne] = getRoomCutouts(room);
    return [
      [nw.maxX, -hd],
      [ne.minX, -hd],
      [ne.minX, ne.maxZ],
      [hw, ne.maxZ],
      [hw, hd],
      [-hw, hd],
      [-hw, nw.maxZ],
      [nw.maxX, nw.maxZ],
    ];
  }

  return [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ];
}

function makeWall(
  id: string,
  side: WallSide,
  isPrimaryForSide: boolean,
  start: [number, number],
  end: [number, number],
  inwardNormal: [number, number]
): RoomWallDef {
  const dx = end[0] - start[0];
  const dz = end[1] - start[1];
  const length = Math.hypot(dx, dz);
  return {
    id,
    side,
    isPrimaryForSide,
    start,
    end,
    length,
    center: [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2],
    inwardNormal,
    rotationY: Math.atan2(inwardNormal[0], inwardNormal[1]),
  };
}

/** Exact list of all perimeter wall segments for the room shape */
export function getRoomWalls(room: RoomConfig): RoomWallDef[] {
  const hw = room.width / 2;
  const hd = room.depth / 2;

  if (room.shape === 'l_shape') {
    const [ne] = getRoomCutouts(room);
    return [
      makeWall('north-main', 'north', true, [-hw, -hd], [ne.minX, -hd], [0, 1]),
      makeWall('east-inner', 'east', false, [ne.minX, -hd], [ne.minX, ne.maxZ], [-1, 0]),
      makeWall('north-step', 'north', false, [ne.minX, ne.maxZ], [hw, ne.maxZ], [0, 1]),
      makeWall('east-main', 'east', true, [hw, ne.maxZ], [hw, hd], [-1, 0]),
      makeWall('south-main', 'south', true, [hw, hd], [-hw, hd], [0, -1]),
      makeWall('west-main', 'west', true, [-hw, hd], [-hw, -hd], [1, 0]),
    ];
  }

  if (room.shape === 't_shape') {
    const [nw, ne] = getRoomCutouts(room);
    return [
      makeWall('north-main', 'north', true, [nw.maxX, -hd], [ne.minX, -hd], [0, 1]),
      makeWall('east-inner', 'east', false, [ne.minX, -hd], [ne.minX, ne.maxZ], [-1, 0]),
      makeWall('north-east-step', 'north', false, [ne.minX, ne.maxZ], [hw, ne.maxZ], [0, 1]),
      makeWall('east-main', 'east', true, [hw, ne.maxZ], [hw, hd], [-1, 0]),
      makeWall('south-main', 'south', true, [hw, hd], [-hw, hd], [0, -1]),
      makeWall('west-main', 'west', true, [-hw, hd], [-hw, nw.maxZ], [1, 0]),
      makeWall('north-west-step', 'north', false, [-hw, nw.maxZ], [nw.maxX, nw.maxZ], [0, 1]),
      makeWall('west-inner', 'west', false, [nw.maxX, nw.maxZ], [nw.maxX, -hd], [1, 0]),
    ];
  }

  return [
    makeWall('north-main', 'north', true, [-hw, -hd], [hw, -hd], [0, 1]),
    makeWall('east-main', 'east', true, [hw, -hd], [hw, hd], [-1, 0]),
    makeWall('south-main', 'south', true, [hw, hd], [-hw, hd], [0, -1]),
    makeWall('west-main', 'west', true, [-hw, hd], [-hw, -hd], [1, 0]),
  ];
}

/** Clamps and fits existing openings cleanly onto primary walls after a size/shape change */
export function fitOpeningsToRoom(room: RoomConfig): RoomOpening[] {
  const walls = getRoomWalls(room);
  const bySide = new Map<WallSide, RoomOpening[]>();

  for (const op of room.openings) {
    const arr = bySide.get(op.wall) ?? [];
    arr.push(op);
    bySide.set(op.wall, arr);
  }

  const result: RoomOpening[] = [];
  for (const [side, ops] of bySide.entries()) {
    const hostWall = walls.find((w) => w.side === side && w.isPrimaryForSide);
    if (!hostWall) continue;

    const isHoriz = hostWall.inwardNormal[1] !== 0;
    const minCoord = isHoriz
      ? Math.min(hostWall.start[0], hostWall.end[0])
      : Math.min(hostWall.start[1], hostWall.end[1]);
    const maxCoord = isHoriz
      ? Math.max(hostWall.start[0], hostWall.end[0])
      : Math.max(hostWall.start[1], hostWall.end[1]);
    const margin = 0.25;
    const usableSpan = Math.max(0.8, maxCoord - minCoord - margin * 2);

    // If multiple openings on the same wall exceed span (e.g. kids room 2 windows on smaller L/T bay), keep 1 centered or scale down
    const totalW = ops.reduce((s, o) => s + o.width, 0);
    const neededWithGap = totalW + (ops.length - 1) * 0.25;

    if (ops.length > 1 && neededWithGap > usableSpan) {
      // Collapse to first opening sized to fit cleanly
      const first = ops[0];
      const fittedWidth = Math.min(first.width, usableSpan);
      result.push({
        ...first,
        width: Number(fittedWidth.toFixed(2)),
        offset: Number(((minCoord + maxCoord) / 2).toFixed(2)),
      });
    } else {
      for (const op of ops) {
        const fittedWidth = Math.min(op.width, usableSpan);
        const minCenter = minCoord + margin + fittedWidth / 2;
        const maxCenter = maxCoord - margin - fittedWidth / 2;
        const clampedOffset = Math.max(minCenter, Math.min(maxCenter, op.offset));
        const maxH = room.wallHeight - 0.2;
        const clampedH = Math.min(op.height, Math.max(0.8, maxH - op.sillHeight));
        result.push({
          ...op,
          width: Number(fittedWidth.toFixed(2)),
          height: Number(clampedH.toFixed(2)),
          offset: Number(clampedOffset.toFixed(2)),
        });
      }
    }
  }

  return result;
}

/** Finds nearest valid point inside the room polygon for nudging player/furniture on resize */
export function clampPointToRoom(
  x: number,
  z: number,
  room: RoomConfig,
  margin = 0.35
): [number, number] {
  const hw = room.width / 2;
  const hd = room.depth / 2;
  let cx = Math.max(-hw + margin, Math.min(hw - margin, x));
  let cz = Math.max(-hd + margin, Math.min(hd - margin, z));

  if (isPointInsideRoom(cx, cz, room, margin)) {
    return [cx, cz];
  }

  // Push out of any cutout along shortest axis
  const cutouts = getRoomCutouts(room);
  for (const c of cutouts) {
    if (
      cx > c.minX - margin &&
      cx < c.maxX + margin &&
      cz > c.minZ - margin &&
      cz < c.maxZ + margin
    ) {
      const pushLeft = Math.abs(cx - (c.minX - margin));
      const pushRight = Math.abs(cx - (c.maxX + margin));
      const pushDown = Math.abs(cz - (c.maxZ + margin));

      const candidates: [number, number, number][] = [
        [c.minX - margin, cz, pushLeft],
        [c.maxX + margin, cz, pushRight],
        [cx, c.maxZ + margin, pushDown],
      ].filter(([tx, tz]) => isPointInsideRoom(tx, tz, room, margin)) as [number, number, number][];

      if (candidates.length > 0) {
        candidates.sort((a, b) => a[2] - b[2]);
        cx = candidates[0][0];
        cz = candidates[0][1];
      } else {
        cx = 0;
        cz = hd * 0.35;
      }
    }
  }

  return [cx, cz];
}
