import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SafetyCell } from '../../types/simulation';

interface SafetyHeatmap3DProps {
  cells: SafetyCell[];
  visible: boolean;
}

const TileGroup: React.FC<{
  cells: SafetyCell[];
  color: string;
  baseOpacity: number;
  pulse?: boolean;
  yOffset: number;
}> = ({ cells, color, baseOpacity, pulse = false, yOffset }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    cells.forEach((cell, idx) => {
      dummy.position.set(cell.x, yOffset, cell.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(cell.size * 0.92, cell.size * 0.92, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [cells, dummy, yOffset]);

  useFrame(({ clock }) => {
    if (!pulse || !matRef.current) return;
    matRef.current.opacity = baseOpacity + Math.sin(clock.getElapsedTime() * 3.0) * 0.06;
  });

  if (cells.length === 0) return null;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, cells.length]} raycast={() => null}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        ref={matRef}
        color={color}
        transparent
        opacity={baseOpacity}
        depthWrite={false}
      />
    </instancedMesh>
  );
};

export const SafetyHeatmap3D: React.FC<SafetyHeatmap3DProps> = ({ cells, visible }) => {
  const grouped = useMemo(() => {
    const danger: SafetyCell[] = [];
    const caution: SafetyCell[] = [];
    const safe: SafetyCell[] = [];

    for (const c of cells) {
      if (c.level === 'danger') danger.push(c);
      else if (c.level === 'safe') safe.push(c);
      else caution.push(c);
    }

    return { danger, caution, safe };
  }, [cells]);

  if (!visible) return null;

  return (
    <group>
      <TileGroup cells={grouped.danger} color="#ef4444" baseOpacity={0.36} pulse yOffset={0.014} />
      <TileGroup cells={grouped.safe} color="#22c55e" baseOpacity={0.34} yOffset={0.015} />
      <TileGroup cells={grouped.caution} color="#f59e0b" baseOpacity={0.14} yOffset={0.012} />
    </group>
  );
};
