import React, { useMemo } from 'react';
import { Html } from '@react-three/drei';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { CameraMode, ExitSafetyStatus, RoomConfig, RoomOpening } from '../../types/simulation';
import {
  getRoomPolygonVertices,
  getRoomWalls,
  isPointInsideRoom,
  RoomWallDef,
} from '../../utils/roomGeometry';

export type WallVisibilityMap = Record<string, boolean>;

interface RoomStructureProps {
  room: RoomConfig;
  cameraMode: CameraMode;
  wallVisibility: WallVisibilityMap;
  exitStatus: ExitSafetyStatus;
  interactiveFloor: boolean;
  windowsCracked?: boolean;
  windowsShattered?: boolean;
  isSimMode?: boolean;
  onFloorPointerMove?: (x: number, z: number) => void;
  onFloorClick?: (x: number, z: number) => void;
  onFloorPointerOut?: () => void;
}

const WALL_THICKNESS = 0.16;

interface WallSegment {
  center: number;
  width: number;
  bottom: number;
  height: number;
}

function buildWallSegments(
  wallLength: number,
  wallHeight: number,
  openings: RoomOpening[]
): WallSegment[] {
  if (openings.length === 0) {
    return [{ center: 0, width: wallLength, bottom: 0, height: wallHeight }];
  }

  const sorted = [...openings].sort((a, b) => a.offset - b.offset);
  const segments: WallSegment[] = [];
  let cursor = -wallLength / 2;

  for (const op of sorted) {
    const start = Math.max(-wallLength / 2, op.offset - op.width / 2);
    const end = Math.min(wallLength / 2, op.offset + op.width / 2);

    if (start - cursor > 0.02) {
      segments.push({
        center: (cursor + start) / 2,
        width: start - cursor,
        bottom: 0,
        height: wallHeight,
      });
    }

    if (op.sillHeight > 0.02) {
      segments.push({
        center: (start + end) / 2,
        width: end - start,
        bottom: 0,
        height: op.sillHeight,
      });
    }

    const topOfOpening = op.sillHeight + op.height;
    if (wallHeight - topOfOpening > 0.02) {
      segments.push({
        center: (start + end) / 2,
        width: end - start,
        bottom: topOfOpening,
        height: wallHeight - topOfOpening,
      });
    }

    cursor = end;
  }

  if (wallLength / 2 - cursor > 0.02) {
    segments.push({
      center: (cursor + wallLength / 2) / 2,
      width: wallLength / 2 - cursor,
      bottom: 0,
      height: wallHeight,
    });
  }

  return segments;
}

const ShatteredGlassShards: React.FC<{ width: number; sillHeight: number }> = ({
  width,
  sillHeight,
}) => {
  const shards = useMemo(() => {
    const items: { x: number; z: number; rotY: number; sx: number; sz: number }[] = [];
    const count = 18;
    for (let i = 0; i < count; i++) {
      const h1 = Math.sin((i + 1) * 12.9898) * 43758.5453;
      const r1 = h1 - Math.floor(h1);
      const h2 = Math.sin((i + 7) * 78.233) * 43758.5453;
      const r2 = h2 - Math.floor(h2);
      const h3 = Math.sin((i + 13) * 39.425) * 43758.5453;
      const r3 = h3 - Math.floor(h3);

      items.push({
        x: (r1 - 0.5) * (width + 0.35),
        z: 0.18 + r2 * 1.0,
        rotY: r3 * Math.PI * 2,
        sx: 0.06 + r1 * 0.09,
        sz: 0.05 + r2 * 0.08,
      });
    }
    return items;
  }, [width]);

  return (
    <group position={[0, -sillHeight, 0]}>
      {shards.map((s, idx) => (
        <mesh key={idx} position={[s.x, 0.018, s.z]} rotation={[0, s.rotY, 0]} castShadow>
          <boxGeometry args={[s.sx, 0.012, s.sz]} />
          <meshPhysicalMaterial
            color="#e0f2fe"
            emissive="#38bdf8"
            emissiveIntensity={0.35}
            transparent
            opacity={0.85}
            roughness={0.05}
            metalness={0.2}
          />
        </mesh>
      ))}
    </group>
  );
};

const OpeningVisual: React.FC<{
  opening: RoomOpening;
  fullWall: boolean;
  exitBlocked: boolean;
  windowsCracked: boolean;
  windowsShattered: boolean;
  isSimMode: boolean;
  isFirstPerson: boolean;
}> = ({
  opening,
  fullWall,
  exitBlocked,
  windowsCracked,
  windowsShattered,
  isSimMode,
  isFirstPerson,
}) => {
  if (opening.type === 'window') {
    if (!fullWall) {
      return (
        <group position={[opening.offset, 0, 0]}>
          <mesh position={[0, 0.16, 0]}>
            <boxGeometry args={[opening.width, 0.08, WALL_THICKNESS + 0.04]} />
            <meshStandardMaterial
              color={windowsShattered ? '#ef4444' : '#38bdf8'}
              emissive={windowsShattered ? '#dc2626' : '#0284c7'}
              emissiveIntensity={0.3}
            />
          </mesh>
          {windowsShattered && <ShatteredGlassShards width={opening.width} sillHeight={0} />}
        </group>
      );
    }

    const frameT = 0.06;
    const centerY = opening.sillHeight + opening.height / 2;
    return (
      <group position={[opening.offset, centerY, 0]}>
        <mesh position={[0, opening.height / 2 - frameT / 2, 0]} castShadow>
          <boxGeometry args={[opening.width, frameT, WALL_THICKNESS + 0.04]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
        </mesh>
        <mesh position={[0, -opening.height / 2 + frameT / 2, 0]} castShadow>
          <boxGeometry args={[opening.width + 0.1, frameT + 0.02, WALL_THICKNESS + 0.1]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.35} />
        </mesh>
        <mesh position={[-opening.width / 2 + frameT / 2, 0, 0]} castShadow>
          <boxGeometry args={[frameT, opening.height, WALL_THICKNESS + 0.04]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
        </mesh>
        <mesh position={[opening.width / 2 - frameT / 2, 0, 0]} castShadow>
          <boxGeometry args={[frameT, opening.height, WALL_THICKNESS + 0.04]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[0.045, opening.height - frameT * 2, WALL_THICKNESS * 0.7]} />
          <meshStandardMaterial color="#e2e8f0" />
        </mesh>
        <mesh position={[0, 0.1, 0]}>
          <boxGeometry args={[opening.width - frameT * 2, 0.04, WALL_THICKNESS * 0.6]} />
          <meshStandardMaterial color="#e2e8f0" />
        </mesh>

        {!windowsShattered ? (
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[opening.width - frameT * 2, opening.height - frameT * 2, 0.025]} />
            <meshPhysicalMaterial
              color={windowsCracked ? '#f8fafc' : '#bae6fd'}
              transparent
              opacity={windowsCracked ? 0.62 : 0.45}
              roughness={windowsCracked ? 0.3 : 0.08}
              metalness={0.1}
            />
          </mesh>
        ) : (
          <>
            <mesh position={[-opening.width * 0.34, opening.height * 0.28, 0]} rotation={[0, 0, 0.4]}>
              <boxGeometry args={[0.25, 0.22, 0.02]} />
              <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.75} />
            </mesh>
            <mesh position={[opening.width * 0.32, -opening.height * 0.28, 0]} rotation={[0, 0, -0.35]}>
              <boxGeometry args={[0.28, 0.2, 0.02]} />
              <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.75} />
            </mesh>
          </>
        )}

        {(windowsCracked || windowsShattered) && (
          <group position={[0, 0, 0.02]}>
            <mesh rotation={[0, 0, 0.52]}>
              <boxGeometry args={[opening.width * 0.65, 0.018, 0.01]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh rotation={[0, 0, -0.68]}>
              <boxGeometry args={[opening.width * 0.55, 0.016, 0.01]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          </group>
        )}

        {windowsShattered && (
          <>
            <ShatteredGlassShards width={opening.width} sillHeight={centerY} />
            {!isFirstPerson && (
              <Html position={[0, 0.25, 0.2]} center zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
                <div className="px-2 py-0.5 rounded-full bg-red-600/95 text-white text-[10px] font-bold border border-red-300 shadow-lg whitespace-nowrap">
                  💥 Cam Kırıldı!
                </div>
              </Html>
            )}
          </>
        )}
      </group>
    );
  }

  // Door
  const frameT = 0.07;
  const centerY = opening.height / 2;
  const doorColor = exitBlocked ? '#ef4444' : '#22c55e';

  return (
    <group position={[opening.offset, 0, 0]}>
      <mesh position={[0, 0.025, 0]}>
        <boxGeometry args={[opening.width, 0.05, WALL_THICKNESS + 0.06]} />
        <meshStandardMaterial color={doorColor} emissive={doorColor} emissiveIntensity={0.35} />
      </mesh>

      <mesh position={[0, 0.012, 0.55]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[opening.width, 0.95]} />
        <meshBasicMaterial
          color={doorColor}
          transparent
          opacity={exitBlocked ? 0.28 : 0.16}
          depthWrite={false}
        />
      </mesh>

      {!isFirstPerson && (
        <Html
          position={[0, fullWall ? opening.height + 0.25 : 0.45, 0.22]}
          center
          zIndexRange={[8, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shadow-md border ${
              exitBlocked
                ? 'bg-red-600/95 text-white border-red-300 animate-pulse'
                : 'bg-emerald-600/90 text-white border-emerald-300'
            }`}
          >
            {exitBlocked
              ? isSimMode
                ? '⛔ ÇIKIŞ YOLU KAPANDI!'
                : '⚠ ÇIKIŞ RİSKLİ'
              : '🚪 ÇIKIŞ KAPISI'}
          </div>
        </Html>
      )}

      {fullWall && (
        <group position={[0, centerY, 0]}>
          <mesh position={[0, opening.height / 2 - frameT / 2, 0]} castShadow>
            <boxGeometry args={[opening.width + 0.08, frameT, WALL_THICKNESS + 0.05]} />
            <meshStandardMaterial color="#78350f" roughness={0.6} />
          </mesh>
          <mesh position={[-opening.width / 2 + frameT / 2, 0, 0]} castShadow>
            <boxGeometry args={[frameT, opening.height, WALL_THICKNESS + 0.05]} />
            <meshStandardMaterial color="#78350f" roughness={0.6} />
          </mesh>
          <mesh position={[opening.width / 2 - frameT / 2, 0, 0]} castShadow>
            <boxGeometry args={[frameT, opening.height, WALL_THICKNESS + 0.05]} />
            <meshStandardMaterial color="#78350f" roughness={0.6} />
          </mesh>
          <group position={[-opening.width / 2 + frameT, 0, 0.03]} rotation={[0, 0.22, 0]}>
            <mesh position={[(opening.width - frameT * 2) / 2, 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[opening.width - frameT * 2, opening.height - frameT, 0.05]} />
              <meshStandardMaterial color="#92400e" roughness={0.55} />
            </mesh>
            <mesh position={[opening.width - frameT * 2 - 0.1, -0.05, 0.045]}>
              <boxGeometry args={[0.11, 0.03, 0.05]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.75} roughness={0.25} />
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
};

interface WallSegmentMeshProps {
  wall: RoomWallDef;
  room: RoomConfig;
  fullWall: boolean;
  exitBlocked: boolean;
  windowsCracked: boolean;
  windowsShattered: boolean;
  isSimMode: boolean;
  isFirstPerson: boolean;
}

const WallSegmentMesh: React.FC<WallSegmentMeshProps> = ({
  wall,
  room,
  fullWall,
  exitBlocked,
  windowsCracked,
  windowsShattered,
  isSimMode,
  isFirstPerson,
}) => {
  const halfT = WALL_THICKNESS / 2;
  const pos: [number, number, number] = [
    wall.center[0] - wall.inwardNormal[0] * halfT,
    0,
    wall.center[1] - wall.inwardNormal[1] * halfT,
  ];

  const localOpenings = useMemo(() => {
    if (!wall.isPrimaryForSide) return [];
    const matching = room.openings.filter((o) => o.wall === wall.side);
    const isHoriz = wall.inwardNormal[1] !== 0;

    return matching.map((o) => {
      const deltaWorld = isHoriz ? o.offset - wall.center[0] : o.offset - wall.center[1];
      const sign = isHoriz
        ? wall.inwardNormal[1] > 0
          ? 1
          : -1
        : wall.inwardNormal[0] > 0
          ? -1
          : 1;
      return { ...o, offset: deltaWorld * sign };
    });
  }, [room.openings, wall]);

  const segments = useMemo(
    () => buildWallSegments(wall.length, room.wallHeight, localOpenings),
    [wall.length, room.wallHeight, localOpenings]
  );

  return (
    <group position={pos} rotation={[0, wall.rotationY, 0]}>
      {fullWall ? (
        <>
          {segments.map((seg, idx) => (
            <mesh
              key={idx}
              position={[seg.center, seg.bottom + seg.height / 2, 0]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[seg.width + 0.01, seg.height, WALL_THICKNESS]} />
              <meshStandardMaterial color={room.wallColor} roughness={0.85} />
            </mesh>
          ))}
          <mesh position={[0, 0.055, WALL_THICKNESS / 2 + 0.008]} receiveShadow>
            <boxGeometry args={[wall.length, 0.11, 0.016]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
          </mesh>
          <mesh position={[0, room.wallHeight + 0.015, 0]}>
            <boxGeometry args={[wall.length + WALL_THICKNESS * 2, 0.03, WALL_THICKNESS + 0.02]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.7} />
          </mesh>
        </>
      ) : (
        <mesh position={[0, 0.09, 0]} receiveShadow>
          <boxGeometry args={[wall.length + WALL_THICKNESS * 2, 0.18, WALL_THICKNESS]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.75} transparent opacity={0.85} />
        </mesh>
      )}

      {localOpenings.map((op) => (
        <OpeningVisual
          key={op.id}
          opening={op}
          fullWall={fullWall}
          exitBlocked={op.type === 'door' && exitBlocked}
          windowsCracked={windowsCracked}
          windowsShattered={windowsShattered}
          isSimMode={isSimMode}
          isFirstPerson={isFirstPerson}
        />
      ))}
    </group>
  );
};

export const RoomStructure: React.FC<RoomStructureProps> = ({
  room,
  cameraMode,
  wallVisibility,
  exitStatus,
  interactiveFloor,
  windowsCracked = false,
  windowsShattered = false,
  isSimMode = false,
  onFloorPointerMove,
  onFloorClick,
  onFloorPointerOut,
}) => {
  const isFirstPerson = cameraMode === 'first_person';

  const walls = useMemo(() => getRoomWalls(room), [room]);

  // Exact polygon floor, foundation slab, and ceiling slab geometries
  const { floorGeo, foundationGeo, ceilingGeo } = useMemo(() => {
    const verts = getRoomPolygonVertices(room);
    const shape = new THREE.Shape();
    verts.forEach(([x, z], idx) => {
      // Shape (x, y) rotated -PI/2 around X maps to world (x, 0, -y) -> use y = -z
      if (idx === 0) shape.moveTo(x, -z);
      else shape.lineTo(x, -z);
    });
    shape.closePath();

    const floor = new THREE.ShapeGeometry(shape);
    const foundation = new THREE.ExtrudeGeometry(shape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.16,
      bevelSegments: 1,
    });
    const ceiling = new THREE.ExtrudeGeometry(shape, {
      depth: 0.12,
      bevelEnabled: false,
    });

    return { floorGeo: floor, foundationGeo: foundation, ceilingGeo: ceiling };
  }, [room]);

  // Clipped floor grid lines matching exact room shape
  const gridGeometry = useMemo(() => {
    const points: THREE.Vector3[] = [];
    const halfW = room.width / 2;
    const halfD = room.depth / 2;
    const step = room.gridSize;
    const cols = Math.round(room.width / step);
    const rows = Math.round(room.depth / step);

    for (let ix = 0; ix < cols; ix++) {
      for (let iz = 0; iz < rows; iz++) {
        const x0 = -halfW + ix * step;
        const x1 = x0 + step;
        const z0 = -halfD + iz * step;
        const z1 = z0 + step;
        const cx = (x0 + x1) / 2;
        const cz = (z0 + z1) / 2;
        if (!isPointInsideRoom(cx, cz, room, 0.02)) continue;

        points.push(
          new THREE.Vector3(x0, 0.006, z0),
          new THREE.Vector3(x1, 0.006, z0),
          new THREE.Vector3(x1, 0.006, z0),
          new THREE.Vector3(x1, 0.006, z1),
          new THREE.Vector3(x1, 0.006, z1),
          new THREE.Vector3(x0, 0.006, z1),
          new THREE.Vector3(x0, 0.006, z1),
          new THREE.Vector3(x0, 0.006, z0)
        );
      }
    }

    return new THREE.BufferGeometry().setFromPoints(points);
  }, [room]);

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!interactiveFloor || !onFloorPointerMove) return;
    e.stopPropagation();
    onFloorPointerMove(e.point.x, e.point.z);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!onFloorClick) return;
    e.stopPropagation();
    onFloorClick(e.point.x, e.point.z);
  };

  return (
    <group>
      {/* Polygon architectural foundation slab (1.5cm below floor to avoid z-fighting) */}
      <mesh
        geometry={foundationGeo}
        position={[0, -0.315, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        castShadow
      >
        <meshStandardMaterial color="#334155" roughness={0.85} />
      </mesh>

      {/* Main wooden parquet polygon floor */}
      <mesh
        geometry={floorGeo}
        position={[0, 0, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onPointerMove={handlePointerMove}
        onClick={handleClick}
        onPointerOut={onFloorPointerOut}
      >
        <meshStandardMaterial color={room.floorColor} roughness={0.78} metalness={0.04} />
      </mesh>

      {/* Polygon-clipped floor grid */}
      <lineSegments geometry={gridGeometry}>
        <lineBasicMaterial color="#785a3a" transparent opacity={0.24} />
      </lineSegments>

      {/* Full Ceiling Slab (visible in 1st-Person POV so looking up feels like a real room!) */}
      {isFirstPerson && (
        <mesh
          geometry={ceilingGeo}
          position={[0, room.wallHeight, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <meshStandardMaterial color="#e2e8f0" roughness={0.9} />
        </mesh>
      )}

      {/* Dynamic Perimeter Wall Segments (4 for rectangle, 6 for L-shape, 8 for T-shape) */}
      {walls.map((wall) => (
        <WallSegmentMesh
          key={wall.id}
          wall={wall}
          room={room}
          fullWall={isFirstPerson || Boolean(wallVisibility[wall.id])}
          exitBlocked={exitStatus.isBlocked}
          windowsCracked={windowsCracked}
          windowsShattered={windowsShattered}
          isSimMode={isSimMode}
          isFirstPerson={isFirstPerson}
        />
      ))}
    </group>
  );
};
