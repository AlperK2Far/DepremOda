import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ContactShadows,
  OrbitControls,
  OrthographicCamera,
  PerspectiveCamera,
} from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  computeSnappedPlacement,
  liveQuakeState,
  useSimulationStore,
} from '../../store/useSimulationStore';
import { AppMode, PlayerPose, RoomConfig, RoomSafetyAnalysis } from '../../types/simulation';
import { getRoomWalls } from '../../utils/roomGeometry';
import { analyzeRoomSafety } from '../../utils/safetyAnalyzer';
import { FurnitureItem3D, GhostFurniture3D } from './FurnitureItem3D';
import { PlayerCharacter3D } from './PlayerCharacter3D';
import { RoomStructure, WallVisibilityMap } from './RoomStructure';
import { SafetyHeatmap3D } from './SafetyHeatmap3D';

const QUARTER_POSITIONS: Record<0 | 1 | 2 | 3, [number, number, number]> = {
  0: [10, 9.2, 10],
  1: [-10, 9.2, 10],
  2: [-10, 9.2, -10],
  3: [10, 9.2, -10],
};

function computeWallVisibility(camX: number, camZ: number, room: RoomConfig): WallVisibilityMap {
  const walls = getRoomWalls(room);
  const vis: WallVisibilityMap = {};
  for (const w of walls) {
    const dot = camX * w.inwardNormal[0] + camZ * w.inwardNormal[1];
    vis[w.id] = dot >= -0.4;
  }
  return vis;
}

const IsometricCameraRig: React.FC<{
  room: RoomConfig;
  cameraQuarter: 0 | 1 | 2 | 3;
  onWallVisibilityChange: (vis: WallVisibilityMap) => void;
}> = ({ room, cameraQuarter, onWallVisibilityChange }) => {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const animatingRef = useRef(false);
  const targetPosRef = useRef(new THREE.Vector3(...QUARTER_POSITIONS[cameraQuarter]));
  const lastQuarterRef = useRef<number>(cameraQuarter);
  const lastVisKeyRef = useRef<string>('');

  const initialZoom = useMemo(() => {
    const maxDim = Math.max(room.width, room.depth);
    return Math.round(Math.max(44, Math.min(72, 410 / maxDim)));
  }, [room.width, room.depth]);

  useEffect(() => {
    if (lastQuarterRef.current !== cameraQuarter) {
      lastQuarterRef.current = cameraQuarter;
      targetPosRef.current.set(...QUARTER_POSITIONS[cameraQuarter]);
      animatingRef.current = true;
    }
  }, [cameraQuarter]);

  // Recompute wall visibility immediately when room shape/walls change
  useEffect(() => {
    lastVisKeyRef.current = '';
  }, [room.shape, room.width, room.depth]);

  useFrame((_, delta) => {
    if (animatingRef.current) {
      const lerpAlpha = Math.min(1, delta * 7.5);
      camera.position.lerp(targetPosRef.current, lerpAlpha);
      if (controlsRef.current) {
        controlsRef.current.target.lerp(new THREE.Vector3(0, 0.4, 0), lerpAlpha);
        controlsRef.current.update();
      }
      if (camera.position.distanceTo(targetPosRef.current) < 0.08) {
        camera.position.copy(targetPosRef.current);
        animatingRef.current = false;
      }
    }

    const nextVis = computeWallVisibility(camera.position.x, camera.position.z, room);
    const key = Object.entries(nextVis)
      .map(([k, v]) => `${k}:${v ? 1 : 0}`)
      .join('|');
    if (key !== lastVisKeyRef.current) {
      lastVisKeyRef.current = key;
      onWallVisibilityChange(nextVis);
    }
  });

  return (
    <>
      <OrthographicCamera
        makeDefault
        position={QUARTER_POSITIONS[cameraQuarter]}
        zoom={initialZoom}
        near={-50}
        far={120}
      />
      <OrbitControls
        ref={controlsRef}
        makeDefault
        target={[0, 0.4, 0]}
        enableDamping
        dampingFactor={0.08}
        minZoom={28}
        maxZoom={150}
        minPolarAngle={Math.PI / 6}
        maxPolarAngle={Math.PI / 2.25}
        onStart={() => {
          animatingRef.current = false;
        }}
      />
    </>
  );
};

const FirstPersonCameraRig: React.FC<{
  playerPosition: [number, number];
  playerPose: PlayerPose;
  mode: AppMode;
}> = ({ playerPosition, playerPose, mode }) => {
  const { camera, gl } = useThree();

  // Default yaw looks straight from playerPosition toward room center (0, 0)
  const initialYaw = useMemo(() => {
    const [px, pz] = playerPosition;
    if (Math.hypot(px, pz) < 0.15) return 0;
    return Math.atan2(px, pz);
  }, [playerPosition]);

  const yawRef = useRef<number>(initialYaw);
  const pitchRef = useRef<number>(0.04);
  const currentEyeYRef = useRef<number>(
    mode !== 'DESIGN' || playerPose === 'drop_cover_hold' ? 0.65 : 1.48
  );
  const draggingRef = useRef(false);
  const lastPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const keysRef = useRef<{ left: boolean; right: boolean; up: boolean; down: boolean }>({
    left: false,
    right: false,
    up: false,
    down: false,
  });

  useEffect(() => {
    yawRef.current = initialYaw;
    pitchRef.current = 0.04;
  }, [initialYaw]);

  useEffect(() => {
    const dom = gl.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      draggingRef.current = true;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      dom.style.cursor = 'grabbing';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      const dx = e.clientX - lastPointerRef.current.x;
      const dy = e.clientY - lastPointerRef.current.y;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };

      yawRef.current -= dx * 0.0055;
      pitchRef.current = Math.max(-0.78, Math.min(0.95, pitchRef.current - dy * 0.0045));
    };

    const onPointerUp = () => {
      draggingRef.current = false;
      dom.style.cursor = 'grab';
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') keysRef.current.left = true;
      if (e.key === 'ArrowRight') keysRef.current.right = true;
      if (e.key === 'ArrowUp') keysRef.current.up = true;
      if (e.key === 'ArrowDown') keysRef.current.down = true;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') keysRef.current.left = false;
      if (e.key === 'ArrowRight') keysRef.current.right = false;
      if (e.key === 'ArrowUp') keysRef.current.up = false;
      if (e.key === 'ArrowDown') keysRef.current.down = false;
    };

    dom.style.cursor = 'grab';
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      dom.style.cursor = 'auto';
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [gl]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const turnSpeed = 1.8;
    if (keysRef.current.left) yawRef.current += turnSpeed * dt;
    if (keysRef.current.right) yawRef.current -= turnSpeed * dt;
    if (keysRef.current.up) pitchRef.current = Math.min(0.95, pitchRef.current + turnSpeed * 0.7 * dt);
    if (keysRef.current.down) pitchRef.current = Math.max(-0.78, pitchRef.current - turnSpeed * 0.7 * dt);

    const targetY = mode !== 'DESIGN' || playerPose === 'drop_cover_hold' ? 0.65 : 1.48;
    currentEyeYRef.current = THREE.MathUtils.lerp(currentEyeYRef.current, targetY, Math.min(1, dt * 8));

    let camX = playerPosition[0];
    let camY = currentEyeYRef.current;
    let camZ = playerPosition[1];
    let pitchJolt = 0;
    let yawJolt = 0;
    let rollJolt = 0;

    if (mode === 'SIMULATION' && liveQuakeState.active) {
      camX += liveQuakeState.shakeX * 1.15;
      camY += liveQuakeState.shakeY * 1.45;
      camZ += liveQuakeState.shakeZ * 1.15;
      pitchJolt = liveQuakeState.shakeY * 0.22;
      yawJolt = liveQuakeState.shakeZ * 0.08;
      rollJolt = -liveQuakeState.shakeX * 0.18;
    }

    camera.position.set(camX, camY, camZ);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(pitchRef.current + pitchJolt, yawRef.current + yawJolt, rollJolt);
  });

  return (
    <PerspectiveCamera
      makeDefault
      fov={74}
      near={0.08}
      far={60}
      position={[playerPosition[0], currentEyeYRef.current, playerPosition[1]]}
    />
  );
};

interface SceneContentProps {
  safetyAnalysis: RoomSafetyAnalysis;
}

const SceneContent: React.FC<SceneContentProps> = ({ safetyAnalysis }) => {
  const mode = useSimulationStore((s) => s.mode);
  const cameraMode = useSimulationStore((s) => s.cameraMode);
  const roomConfig = useSimulationStore((s) => s.roomConfig);
  const furniture = useSimulationStore((s) => s.furniture);
  const playerPosition = useSimulationStore((s) => s.playerPosition);
  const playerPose = useSimulationStore((s) => s.playerPose);
  const selectedInstanceId = useSimulationStore((s) => s.selectedInstanceId);
  const placingCatalogId = useSimulationStore((s) => s.placingCatalogId);
  const movingInstanceId = useSimulationStore((s) => s.movingInstanceId);
  const previewRotation = useSimulationStore((s) => s.previewRotation);
  const isPlacingPlayer = useSimulationStore((s) => s.isPlacingPlayer);
  const showHeatmap = useSimulationStore((s) => s.showHeatmap);
  const showStatusBadges = useSimulationStore((s) => s.showStatusBadges);
  const cameraQuarter = useSimulationStore((s) => s.cameraQuarter);

  const simulationPlan = useSimulationStore((s) => s.simulationPlan);
  const simDisplayTime = useSimulationStore((s) => s.simDisplayTime);
  const windowsCrackedNow = useSimulationStore((s) => s.windowsCrackedNow);
  const windowsShatteredNow = useSimulationStore((s) => s.windowsShatteredNow);
  const playerHitNow = useSimulationStore((s) => s.playerHitNow);
  const exitBlockedNow = useSimulationStore((s) => s.exitBlockedNow);

  const selectFurniture = useSimulationStore((s) => s.selectFurniture);
  const commitPlacementAt = useSimulationStore((s) => s.commitPlacementAt);
  const setPlayerPosition = useSimulationStore((s) => s.setPlayerPosition);
  const setPlacingPlayerMode = useSimulationStore((s) => s.setPlacingPlayerMode);
  const advanceSimulation = useSimulationStore((s) => s.advanceSimulation);

  const quakeGroupRef = useRef<THREE.Group>(null);
  const isFirstPerson = cameraMode === 'first_person';

  useFrame((_, delta) => {
    if (mode === 'SIMULATION') {
      advanceSimulation(delta);
    }
    if (quakeGroupRef.current) {
      if (mode === 'SIMULATION' && liveQuakeState.active) {
        quakeGroupRef.current.position.set(
          liveQuakeState.shakeX,
          liveQuakeState.shakeY,
          liveQuakeState.shakeZ
        );
        quakeGroupRef.current.rotation.set(
          liveQuakeState.shakeZ * 0.04,
          0,
          -liveQuakeState.shakeX * 0.04
        );
      } else {
        quakeGroupRef.current.position.set(0, 0, 0);
        quakeGroupRef.current.rotation.set(0, 0, 0);
      }
    }
  });

  const [wallVisibility, setWallVisibility] = useState<WallVisibilityMap>(() =>
    computeWallVisibility(10, 10, roomConfig)
  );

  const [hoverPoint, setHoverPoint] = useState<[number, number] | null>(null);

  const activeCatalogId = useMemo(() => {
    if (placingCatalogId) return placingCatalogId;
    if (movingInstanceId) {
      return furniture.find((f) => f.instanceId === movingInstanceId)?.catalogId ?? null;
    }
    return null;
  }, [placingCatalogId, movingInstanceId, furniture]);

  const ghostCheck = useMemo(() => {
    if (!activeCatalogId || !hoverPoint) return null;
    return computeSnappedPlacement(
      activeCatalogId,
      hoverPoint[0],
      hoverPoint[1],
      previewRotation,
      roomConfig,
      furniture,
      movingInstanceId
    );
  }, [activeCatalogId, hoverPoint, previewRotation, roomConfig, furniture, movingInstanceId]);

  const ghostPlayerAnalysis = useMemo(() => {
    if (!isPlacingPlayer || !hoverPoint) return null;
    const clampedX = Math.max(
      -roomConfig.width / 2 + 0.35,
      Math.min(roomConfig.width / 2 - 0.35, Math.round(hoverPoint[0] * 4) / 4)
    );
    const clampedZ = Math.max(
      -roomConfig.depth / 2 + 0.35,
      Math.min(roomConfig.depth / 2 - 0.35, Math.round(hoverPoint[1] * 4) / 4)
    );
    const tempAnalysis = analyzeRoomSafety(roomConfig, furniture, [clampedX, clampedZ]);
    return {
      pos: [clampedX, clampedZ] as [number, number],
      status: tempAnalysis.playerStatus,
    };
  }, [isPlacingPlayer, hoverPoint, roomConfig, furniture]);

  const interactiveFloor =
    mode === 'DESIGN' && !isFirstPerson && Boolean(activeCatalogId || isPlacingPlayer);

  const handleFloorClick = (x: number, z: number) => {
    if (mode !== 'DESIGN' || isFirstPerson) return;
    if (isPlacingPlayer) {
      setPlayerPosition(x, z);
      setHoverPoint(null);
      return;
    }
    if (activeCatalogId) {
      const ok = commitPlacementAt(x, z);
      if (ok) setHoverPoint(null);
      return;
    }
    selectFurniture(null);
  };

  const effectiveExitStatus =
    mode === 'DESIGN'
      ? safetyAnalysis.exitStatus
      : {
          isBlocked: exitBlockedNow,
          blockingItems: simulationPlan?.report.exitBlockingItems ?? [],
        };

  return (
    <>
      <color attach="background" args={[isFirstPerson ? '#1e293b' : '#0f172a']} />

      {/* Camera Rig: Isometric OR 1st-Person POV */}
      {cameraMode === 'isometric' ? (
        <IsometricCameraRig
          room={roomConfig}
          cameraQuarter={cameraQuarter}
          onWallVisibilityChange={setWallVisibility}
        />
      ) : (
        <FirstPersonCameraRig
          playerPosition={playerPosition}
          playerPose={playerPose}
          mode={mode}
        />
      )}

      {/* Warm Architectural Lighting */}
      <ambientLight intensity={isFirstPerson ? 0.72 : 0.62} />
      <hemisphereLight args={['#e0f2fe', '#334155', 0.45]} />
      <directionalLight
        position={[7.5, 13, 6.5]}
        intensity={1.15}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-6, 7, -5]} intensity={0.35} color="#bae6fd" />

      {/* Warm interior ceiling light for 1st-Person immersion */}
      {isFirstPerson && (
        <pointLight
          position={[0, roomConfig.wallHeight - 0.35, 0]}
          intensity={1.4}
          distance={12}
          decay={1.6}
          color="#fff7ed"
        />
      )}

      {/* Seismic Shaking Room Group */}
      <group ref={quakeGroupRef}>
        <RoomStructure
          room={roomConfig}
          cameraMode={cameraMode}
          wallVisibility={wallVisibility}
          exitStatus={effectiveExitStatus}
          interactiveFloor={interactiveFloor}
          windowsCracked={mode !== 'DESIGN' && windowsCrackedNow}
          windowsShattered={mode !== 'DESIGN' && windowsShatteredNow}
          isSimMode={mode !== 'DESIGN'}
          onFloorPointerMove={(x, z) => setHoverPoint([x, z])}
          onFloorClick={handleFloorClick}
          onFloorPointerOut={() => setHoverPoint(null)}
        />

        {/* Phase 3: Safety Heatmap Floor Overlay */}
        <SafetyHeatmap3D
          cells={safetyAnalysis.cells}
          visible={mode === 'DESIGN' && showHeatmap}
        />

        {/* Placed Furniture Items */}
        {furniture.map((item) => {
          const isBeingMoved = mode === 'DESIGN' && item.instanceId === movingInstanceId;
          const simOutcome = simulationPlan?.outcomesById[item.instanceId];
          return (
            <FurnitureItem3D
              key={item.instanceId}
              item={item}
              isSelected={mode === 'DESIGN' && !isFirstPerson && item.instanceId === selectedInstanceId}
              showBadge={showStatusBadges && !isBeingMoved && !isFirstPerson}
              isDimmed={isBeingMoved}
              mode={mode}
              simOutcome={simOutcome}
              simDisplayTime={simDisplayTime}
              onSelect={(id) => {
                if (mode === 'DESIGN' && !interactiveFloor && !isFirstPerson) {
                  selectFurniture(id);
                }
              }}
            />
          );
        })}

        {/* Ghost Preview for Placing or Moving Furniture */}
        {mode === 'DESIGN' && !isFirstPerson && activeCatalogId && ghostCheck && (
          <GhostFurniture3D
            catalogId={activeCatalogId}
            position={ghostCheck.snappedPosition}
            rotation={ghostCheck.snappedRotation}
            valid={ghostCheck.valid}
          />
        )}

        {/* 3D Player Character (hidden in 1st-Person POV since camera IS the player's eyes) */}
        {!isFirstPerson && (
          <PlayerCharacter3D
            position={playerPosition}
            pose={playerPose}
            safetyStatus={safetyAnalysis.playerStatus}
            mode={mode}
            isHitNow={playerHitNow}
            onClick={() => {
              if (mode === 'DESIGN' && !interactiveFloor) {
                setPlacingPlayerMode(true);
              }
            }}
          />
        )}

        {/* Ghost Player Preview while choosing safe spot */}
        {mode === 'DESIGN' && !isFirstPerson && isPlacingPlayer && ghostPlayerAnalysis && (
          <PlayerCharacter3D
            position={ghostPlayerAnalysis.pos}
            pose="drop_cover_hold"
            safetyStatus={ghostPlayerAnalysis.status}
            isGhost
          />
        )}
      </group>

      {!isFirstPerson && (
        <ContactShadows position={[0, 0.002, 0]} opacity={0.32} scale={14} blur={2.1} far={4} />
      )}
    </>
  );
};

interface IsometricSceneProps {
  safetyAnalysis: RoomSafetyAnalysis;
}

export const IsometricScene: React.FC<IsometricSceneProps> = ({ safetyAnalysis }) => {
  return (
    <div className="w-full h-full relative">
      <Canvas shadows dpr={[1, 2]} gl={{ antialias: true }}>
        <SceneContent safetyAnalysis={safetyAnalysis} />
      </Canvas>
    </div>
  );
};
