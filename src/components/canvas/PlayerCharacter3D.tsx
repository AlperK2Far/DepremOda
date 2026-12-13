import React, { useRef } from 'react';
import { Html } from '@react-three/drei';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AppMode, PlayerPose, PlayerSafetyStatus } from '../../types/simulation';

interface PlayerCharacter3DProps {
  position: [number, number];
  pose: PlayerPose;
  safetyStatus: PlayerSafetyStatus;
  mode?: AppMode;
  isHitNow?: boolean;
  isGhost?: boolean;
  onClick?: () => void;
}

const STATUS_COLORS = {
  safe: '#22c55e',
  caution: '#f59e0b',
  danger: '#ef4444',
} as const;

export const PlayerCharacter3D: React.FC<PlayerCharacter3DProps> = ({
  position,
  pose,
  safetyStatus,
  mode = 'DESIGN',
  isHitNow = false,
  isGhost = false,
  onClick,
}) => {
  const bodyRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const effectiveLevel =
    mode !== 'DESIGN' ? (isHitNow ? 'danger' : safetyStatus.level === 'safe' ? 'safe' : 'caution') : safetyStatus.level;
  const ringColor = STATUS_COLORS[effectiveLevel];
  const isCrouched = mode !== 'DESIGN' ? true : pose === 'drop_cover_hold';

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (bodyRef.current) {
      if (isCrouched) {
        bodyRef.current.position.y = Math.sin(t * 2.4) * 0.012;
      } else {
        bodyRef.current.position.y = Math.sin(t * 2.0) * 0.02;
      }
    }
    if (ringRef.current) {
      const s = 1 + Math.sin(t * 3.2) * 0.06;
      ringRef.current.scale.set(s, s, 1);
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!onClick || isGhost) return;
    e.stopPropagation();
    onClick();
  };

  const opacityProps = isGhost ? { transparent: true, opacity: 0.55 } : {};

  return (
    <group position={[position[0], 0, position[1]]} onClick={handleClick}>
      {/* Ground safety halo */}
      <mesh ref={ringRef} position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <ringGeometry args={[0.32, 0.44, 32]} />
        <meshBasicMaterial color={ringColor} transparent opacity={0.85} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <circleGeometry args={[0.32, 32]} />
        <meshBasicMaterial color={ringColor} transparent opacity={0.22} depthWrite={false} />
      </mesh>

      {/* Stylized 3D Character */}
      <group ref={bodyRef}>
        {isCrouched ? (
          /* ÇÖK - KAPAN - TUTUN (Drop - Cover - Hold) Pose */
          <group position={[0, 0, 0]}>
            {/* Bent knees / lower legs on floor */}
            <mesh position={[-0.12, 0.1, 0.08]} rotation={[Math.PI / 2.2, 0, 0]} castShadow>
              <capsuleGeometry args={[0.065, 0.24, 6, 10]} />
              <meshStandardMaterial color="#1e3a8a" roughness={0.7} {...opacityProps} />
            </mesh>
            <mesh position={[0.12, 0.1, 0.08]} rotation={[Math.PI / 2.2, 0, 0]} castShadow>
              <capsuleGeometry args={[0.065, 0.24, 6, 10]} />
              <meshStandardMaterial color="#1e3a8a" roughness={0.7} {...opacityProps} />
            </mesh>

            {/* Crouched torso tilted forward protecting vitals */}
            <group position={[0, 0.32, -0.02]} rotation={[1.05, 0, 0]}>
              <mesh castShadow>
                <capsuleGeometry args={[0.15, 0.28, 8, 12]} />
                <meshStandardMaterial color="#2563eb" roughness={0.6} {...opacityProps} />
              </mesh>

              {/* Head tucked down */}
              <mesh position={[0, 0.28, 0.04]} castShadow>
                <sphereGeometry args={[0.145, 16, 16]} />
                <meshStandardMaterial color="#fdba74" roughness={0.65} {...opacityProps} />
              </mesh>
              {/* Hair cap */}
              <mesh position={[0, 0.33, 0.0]} castShadow>
                <sphereGeometry args={[0.148, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
                <meshStandardMaterial color="#292524" roughness={0.8} {...opacityProps} />
              </mesh>

              {/* Left & Right arms wrapped protectively over head & neck */}
              <mesh position={[-0.16, 0.24, -0.02]} rotation={[0.4, 0, -0.55]} castShadow>
                <capsuleGeometry args={[0.05, 0.24, 6, 10]} />
                <meshStandardMaterial color="#3b82f6" roughness={0.6} {...opacityProps} />
              </mesh>
              <mesh position={[0.16, 0.24, -0.02]} rotation={[0.4, 0, 0.55]} castShadow>
                <capsuleGeometry args={[0.05, 0.24, 6, 10]} />
                <meshStandardMaterial color="#3b82f6" roughness={0.6} {...opacityProps} />
              </mesh>
              {/* Hands clasped on back of neck */}
              <mesh position={[0, 0.36, -0.08]} castShadow>
                <boxGeometry args={[0.18, 0.07, 0.08]} />
                <meshStandardMaterial color="#fdba74" roughness={0.65} {...opacityProps} />
              </mesh>
            </group>
          </group>
        ) : (
          /* Standing Idle Pose */
          <group>
            {/* Legs */}
            <mesh position={[-0.1, 0.3, 0]} castShadow>
              <capsuleGeometry args={[0.068, 0.42, 6, 10]} />
              <meshStandardMaterial color="#1e3a8a" roughness={0.7} {...opacityProps} />
            </mesh>
            <mesh position={[0.1, 0.3, 0]} castShadow>
              <capsuleGeometry args={[0.068, 0.42, 6, 10]} />
              <meshStandardMaterial color="#1e3a8a" roughness={0.7} {...opacityProps} />
            </mesh>
            {/* Torso */}
            <mesh position={[0, 0.82, 0]} castShadow>
              <capsuleGeometry args={[0.16, 0.34, 8, 12]} />
              <meshStandardMaterial color="#2563eb" roughness={0.6} {...opacityProps} />
            </mesh>
            {/* Arms */}
            <mesh position={[-0.22, 0.78, 0]} rotation={[0, 0, 0.14]} castShadow>
              <capsuleGeometry args={[0.052, 0.34, 6, 10]} />
              <meshStandardMaterial color="#3b82f6" roughness={0.6} {...opacityProps} />
            </mesh>
            <mesh position={[0.22, 0.78, 0]} rotation={[0, 0, -0.14]} castShadow>
              <capsuleGeometry args={[0.052, 0.34, 6, 10]} />
              <meshStandardMaterial color="#3b82f6" roughness={0.6} {...opacityProps} />
            </mesh>
            {/* Head */}
            <mesh position={[0, 1.24, 0]} castShadow>
              <sphereGeometry args={[0.15, 16, 16]} />
              <meshStandardMaterial color="#fdba74" roughness={0.65} {...opacityProps} />
            </mesh>
            {/* Hair */}
            <mesh position={[0, 1.28, -0.02]} castShadow>
              <sphereGeometry args={[0.154, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
              <meshStandardMaterial color="#292524" roughness={0.8} {...opacityProps} />
            </mesh>
          </group>
        )}
      </group>

      {/* Floating Character Safety Label */}
      {!isGhost && (
        <Html
          position={[0, isCrouched ? 0.92 : 1.65, 0]}
          center
          zIndexRange={[9, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shadow-lg border whitespace-nowrap flex items-center gap-1.5 ${
              effectiveLevel === 'safe'
                ? 'bg-emerald-600/95 text-white border-emerald-300'
                : effectiveLevel === 'caution'
                  ? 'bg-amber-500/95 text-slate-950 border-amber-200'
                  : 'bg-red-600/95 text-white border-red-300 animate-pulse'
            }`}
          >
            <span>
              {mode !== 'DESIGN'
                ? isHitNow
                  ? '💥'
                  : '🛡️'
                : safetyStatus.level === 'safe'
                  ? '🛡️'
                  : safetyStatus.level === 'caution'
                    ? '⚠'
                    : '⛔'}
            </span>
            <span>
              {mode !== 'DESIGN'
                ? isHitNow
                  ? 'Tehlike: İsabet Aldı!'
                  : 'Çök-Kapan-Tutun (Güvende)'
                : safetyStatus.level === 'safe'
                  ? 'Güvenli: Çök-Kapan-Tutun'
                  : safetyStatus.level === 'caution'
                    ? 'Orta Risk (Açık Alan)'
                    : 'Tehlikeli Bölge!'}
            </span>
          </div>
        </Html>
      )}
    </group>
  );
};
