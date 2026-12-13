import React, { useMemo, useRef } from 'react';
import { Html, RoundedBox } from '@react-three/drei';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { FURNITURE_BY_ID } from '../../data/furnitureCatalog';
import { liveQuakeState } from '../../store/useSimulationStore';
import {
  AppMode,
  FurnitureCatalogItem,
  FurnitureSimOutcome,
  PlacedFurniture,
  RotationDegrees,
} from '../../types/simulation';

interface FurnitureItem3DProps {
  item: PlacedFurniture;
  isSelected: boolean;
  showBadge: boolean;
  isDimmed?: boolean;
  mode?: AppMode;
  simOutcome?: FurnitureSimOutcome;
  simDisplayTime?: number;
  onSelect?: (instanceId: string) => void;
}

interface GhostFurnitureProps {
  catalogId: string;
  position: [number, number, number];
  rotation: RotationDegrees;
  valid: boolean;
}

const AnchorBrackets3D: React.FC<{
  dimensions: [number, number, number];
  mountType: FurnitureCatalogItem['mountType'];
}> = ({ dimensions, mountType }) => {
  const [w, h, d] = dimensions;
  const xOffsets = w > 0.8 ? [-w * 0.34, w * 0.34] : [0];

  if (mountType === 'wall') {
    return (
      <group>
        {xOffsets.map((xo, i) => (
          <group key={i} position={[xo, h * 0.38, -d / 2 - 0.01]}>
            <mesh>
              <boxGeometry args={[0.07, 0.07, 0.04]} />
              <meshStandardMaterial color="#10b981" metalness={0.6} roughness={0.25} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  // L-shaped metallic brackets on top-back edge of floor furniture
  return (
    <group>
      {xOffsets.map((xo, i) => (
        <group key={i} position={[xo, h + 0.01, -d / 2 + 0.05]}>
          {/* Horizontal flange on furniture top */}
          <mesh position={[0, 0, 0.04]}>
            <boxGeometry args={[0.06, 0.022, 0.12]} />
            <meshStandardMaterial color="#10b981" metalness={0.75} roughness={0.2} />
          </mesh>
          {/* Vertical flange into wall */}
          <mesh position={[0, 0.055, -0.02]}>
            <boxGeometry args={[0.06, 0.13, 0.022]} />
            <meshStandardMaterial color="#10b981" metalness={0.75} roughness={0.2} />
          </mesh>
          {/* Bolt dot */}
          <mesh position={[0, 0.07, -0.004]}>
            <boxGeometry args={[0.025, 0.025, 0.02]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

const ProceduralFurnitureMesh: React.FC<{
  catalog: FurnitureCatalogItem;
  ghostMode?: 'valid' | 'invalid';
}> = ({ catalog, ghostMode }) => {
  const [w, h, d] = catalog.dimensions;
  const ghostColor = ghostMode === 'valid' ? '#22c55e' : '#ef4444';
  const matProps = ghostMode
    ? { color: ghostColor, transparent: true, opacity: 0.45 }
    : {};

  const primary = ghostMode ? ghostColor : catalog.primaryColor;
  const accent = ghostMode ? ghostColor : catalog.accentColor;

  switch (catalog.id) {
    case 'bookshelf': {
      const shelfCount = 5;
      const bookColors = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#06b6d4'];
      return (
        <group>
          {/* Back panel */}
          <mesh position={[0, h / 2, -d / 2 + 0.02]} castShadow receiveShadow>
            <boxGeometry args={[w, h, 0.04]} />
            <meshStandardMaterial color={primary} roughness={0.7} {...matProps} />
          </mesh>
          {/* Left & Right side walls */}
          <mesh position={[-w / 2 + 0.03, h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.06, h, d]} />
            <meshStandardMaterial color={primary} roughness={0.7} {...matProps} />
          </mesh>
          <mesh position={[w / 2 - 0.03, h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.06, h, d]} />
            <meshStandardMaterial color={primary} roughness={0.7} {...matProps} />
          </mesh>
          {/* Horizontal shelves + colorful books */}
          {Array.from({ length: shelfCount + 1 }).map((_, idx) => {
            const sy = 0.04 + (idx * (h - 0.08)) / shelfCount;
            return (
              <group key={idx}>
                <mesh position={[0, sy, 0]} castShadow receiveShadow>
                  <boxGeometry args={[w - 0.06, 0.04, d - 0.02]} />
                  <meshStandardMaterial color={primary} roughness={0.65} {...matProps} />
                </mesh>
                {!ghostMode && idx < shelfCount && (
                  <group position={[0, sy + 0.02, 0.02]}>
                    {Array.from({ length: 6 }).map((__, bIdx) => {
                      const bw = 0.09 + ((idx + bIdx) % 3) * 0.025;
                      const bh = 0.2 + ((idx * 2 + bIdx) % 4) * 0.03;
                      const bx = -w / 2 + 0.16 + bIdx * 0.165;
                      return (
                        <mesh key={bIdx} position={[bx, bh / 2, 0]} castShadow>
                          <boxGeometry args={[bw, bh, d * 0.62]} />
                          <meshStandardMaterial
                            color={bookColors[(idx * 3 + bIdx) % bookColors.length]}
                            roughness={0.6}
                          />
                        </mesh>
                      );
                    })}
                  </group>
                )}
              </group>
            );
          })}
        </group>
      );
    }

    case 'wardrobe':
      return (
        <group>
          <RoundedBox args={[w, h, d]} radius={0.03} position={[0, h / 2, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={primary} roughness={0.6} {...matProps} />
          </RoundedBox>
          {/* Door seam */}
          {!ghostMode && (
            <>
              <mesh position={[0, h / 2, d / 2 + 0.006]}>
                <boxGeometry args={[0.02, h - 0.12, 0.01]} />
                <meshStandardMaterial color="#78716c" />
              </mesh>
              {/* Left & Right handles */}
              <mesh position={[-0.08, h * 0.52, d / 2 + 0.025]} castShadow>
                <boxGeometry args={[0.03, 0.24, 0.03]} />
                <meshStandardMaterial color={accent} metalness={0.6} roughness={0.3} />
              </mesh>
              <mesh position={[0.08, h * 0.52, d / 2 + 0.025]} castShadow>
                <boxGeometry args={[0.03, 0.24, 0.03]} />
                <meshStandardMaterial color={accent} metalness={0.6} roughness={0.3} />
              </mesh>
              {/* Decorative top cornice */}
              <mesh position={[0, h + 0.025, 0.01]} castShadow>
                <boxGeometry args={[w + 0.05, 0.05, d + 0.04]} />
                <meshStandardMaterial color="#bfb09c" roughness={0.6} />
              </mesh>
            </>
          )}
        </group>
      );

    case 'dresser':
      return (
        <group>
          <RoundedBox args={[w, h, d]} radius={0.025} position={[0, h / 2, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={primary} roughness={0.65} {...matProps} />
          </RoundedBox>
          {!ghostMode &&
            [0.2, 0.45, 0.7, 0.95].map((ratio, idx) => (
              <group key={idx} position={[0, h * ratio - 0.06, d / 2 + 0.012]}>
                <mesh castShadow>
                  <boxGeometry args={[w - 0.12, h * 0.19, 0.02]} />
                  <meshStandardMaterial color="#b47510" roughness={0.55} />
                </mesh>
                <mesh position={[0, 0, 0.022]}>
                  <boxGeometry args={[0.16, 0.025, 0.025]} />
                  <meshStandardMaterial color={accent} metalness={0.5} roughness={0.3} />
                </mesh>
              </group>
            ))}
        </group>
      );

    case 'display_cabinet':
      return (
        <group>
          {/* Lower wooden base */}
          <mesh position={[0, h * 0.18, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h * 0.36, d]} />
            <meshStandardMaterial color={primary} roughness={0.6} {...matProps} />
          </mesh>
          {/* Upper frame */}
          <mesh position={[0, h * 0.68, -d / 2 + 0.03]} castShadow>
            <boxGeometry args={[w, h * 0.64, 0.05]} />
            <meshStandardMaterial color={primary} roughness={0.6} {...matProps} />
          </mesh>
          <mesh position={[-w / 2 + 0.035, h * 0.68, 0]} castShadow>
            <boxGeometry args={[0.07, h * 0.64, d]} />
            <meshStandardMaterial color={primary} roughness={0.6} {...matProps} />
          </mesh>
          <mesh position={[w / 2 - 0.035, h * 0.68, 0]} castShadow>
            <boxGeometry args={[0.07, h * 0.64, d]} />
            <meshStandardMaterial color={primary} roughness={0.6} {...matProps} />
          </mesh>
          <mesh position={[0, h - 0.035, 0]} castShadow>
            <boxGeometry args={[w, 0.07, d]} />
            <meshStandardMaterial color={primary} roughness={0.6} {...matProps} />
          </mesh>
          {/* Glass front doors */}
          {!ghostMode && (
            <>
              <mesh position={[0, h * 0.68, d / 2 - 0.02]}>
                <boxGeometry args={[w - 0.14, h * 0.58, 0.02]} />
                <meshPhysicalMaterial color={accent} transparent opacity={0.38} roughness={0.1} />
              </mesh>
              {/* Porcelain plates/vases inside */}
              {[0.52, 0.72, 0.88].map((r, i) => (
                <group key={i} position={[0, h * r, 0]}>
                  <mesh>
                    <boxGeometry args={[w - 0.14, 0.025, d - 0.08]} />
                    <meshStandardMaterial color="#cbd5e1" transparent opacity={0.6} />
                  </mesh>
                  <mesh position={[-0.22, 0.08, 0]}>
                    <cylinderGeometry args={[0.05, 0.06, 0.14, 10]} />
                    <meshStandardMaterial color="#f8fafc" roughness={0.2} />
                  </mesh>
                  <mesh position={[0.18, 0.07, 0]}>
                    <cylinderGeometry args={[0.07, 0.05, 0.12, 10]} />
                    <meshStandardMaterial color="#38bdf8" roughness={0.25} />
                  </mesh>
                </group>
              ))}
            </>
          )}
        </group>
      );

    case 'toy_cabinet': {
      const binColors = ['#facc15', '#f43f5e', '#34d399', '#a78bfa'];
      return (
        <group>
          <RoundedBox args={[w, h, d]} radius={0.03} position={[0, h / 2, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={primary} roughness={0.55} {...matProps} />
          </RoundedBox>
          {!ghostMode &&
            binColors.map((col, idx) => {
              const row = Math.floor(idx / 2);
              const colIdx = idx % 2;
              return (
                <mesh
                  key={idx}
                  position={[colIdx === 0 ? -w * 0.24 : w * 0.24, 0.35 + row * 0.55, d / 2 + 0.015]}
                  castShadow
                >
                  <boxGeometry args={[w * 0.4, 0.38, 0.06]} />
                  <meshStandardMaterial color={col} roughness={0.45} />
                </mesh>
              );
            })}
        </group>
      );
    }

    case 'bunk_bed': {
      const postPositions: [number, number][] = [
        [-w / 2 + 0.05, -d / 2 + 0.05],
        [w / 2 - 0.05, -d / 2 + 0.05],
        [-w / 2 + 0.05, d / 2 - 0.05],
        [w / 2 - 0.05, d / 2 - 0.05],
      ];
      return (
        <group>
          {postPositions.map(([px, pz], idx) => (
            <mesh key={idx} position={[px, h / 2, pz]} castShadow>
              <boxGeometry args={[0.08, h, 0.08]} />
              <meshStandardMaterial color={primary} roughness={0.5} {...matProps} />
            </mesh>
          ))}
          {/* Lower mattress */}
          <RoundedBox args={[w - 0.06, 0.22, d - 0.08]} radius={0.04} position={[0, 0.38, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={accent} roughness={0.8} {...matProps} />
          </RoundedBox>
          {/* Upper mattress */}
          <RoundedBox args={[w - 0.06, 0.22, d - 0.08]} radius={0.04} position={[0, 1.32, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={accent} roughness={0.8} {...matProps} />
          </RoundedBox>
          {/* Upper safety rail + ladder */}
          {!ghostMode && (
            <>
              <mesh position={[w / 2 - 0.04, 1.56, 0]} castShadow>
                <boxGeometry args={[0.04, 0.14, d - 0.1]} />
                <meshStandardMaterial color={primary} />
              </mesh>
              <mesh position={[-w / 2 + 0.04, 1.56, 0]} castShadow>
                <boxGeometry args={[0.04, 0.14, d - 0.1]} />
                <meshStandardMaterial color={primary} />
              </mesh>
              {/* Pillows */}
              <RoundedBox args={[0.55, 0.12, 0.32]} radius={0.04} position={[0, 0.54, -d / 2 + 0.28]}>
                <meshStandardMaterial color="#f8fafc" />
              </RoundedBox>
              <RoundedBox args={[0.55, 0.12, 0.32]} radius={0.04} position={[0, 1.48, -d / 2 + 0.28]}>
                <meshStandardMaterial color="#f8fafc" />
              </RoundedBox>
            </>
          )}
        </group>
      );
    }

    case 'sturdy_desk':
    case 'dining_table': {
      const legOffsets: [number, number][] = [
        [-w / 2 + 0.07, -d / 2 + 0.07],
        [w / 2 - 0.07, -d / 2 + 0.07],
        [-w / 2 + 0.07, d / 2 - 0.07],
        [w / 2 - 0.07, d / 2 - 0.07],
      ];
      return (
        <group>
          {/* Thick sturdy tabletop */}
          <RoundedBox args={[w, 0.08, d]} radius={0.02} position={[0, h - 0.04, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={primary} roughness={0.55} {...matProps} />
          </RoundedBox>
          {/* Reinforced sturdy legs */}
          {legOffsets.map(([lx, lz], idx) => (
            <mesh key={idx} position={[lx, (h - 0.08) / 2, lz]} castShadow receiveShadow>
              <boxGeometry args={[0.09, h - 0.08, 0.09]} />
              <meshStandardMaterial color={accent} roughness={0.5} {...matProps} />
            </mesh>
          ))}
          {/* Under-desk apron beam */}
          <mesh position={[0, h - 0.12, 0]}>
            <boxGeometry args={[w - 0.18, 0.07, d - 0.18]} />
            <meshStandardMaterial color={primary} roughness={0.6} {...matProps} />
          </mesh>
          {/* Desk accessories for sturdy_desk */}
          {!ghostMode && catalog.id === 'sturdy_desk' && (
            <group position={[0, h, -0.1]}>
              {/* Laptop / Monitor */}
              <mesh position={[0, 0.2, -0.05]} castShadow>
                <boxGeometry args={[0.48, 0.3, 0.03]} />
                <meshStandardMaterial color="#1e293b" roughness={0.3} />
              </mesh>
              <mesh position={[0, 0.2, -0.032]}>
                <boxGeometry args={[0.44, 0.25, 0.005]} />
                <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.3} />
              </mesh>
              <mesh position={[0, 0.03, -0.05]}>
                <boxGeometry args={[0.14, 0.06, 0.12]} />
                <meshStandardMaterial color="#475569" />
              </mesh>
            </group>
          )}
        </group>
      );
    }

    case 'bed':
      return (
        <group>
          {/* Solid base (baza) */}
          <RoundedBox args={[w, 0.32, d]} radius={0.03} position={[0, 0.16, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#475569" roughness={0.7} {...matProps} />
          </RoundedBox>
          {/* Headboard at back (-Z) */}
          <RoundedBox args={[w, 0.95, 0.12]} radius={0.03} position={[0, 0.475, -d / 2 + 0.06]} castShadow receiveShadow>
            <meshStandardMaterial color="#334155" roughness={0.65} {...matProps} />
          </RoundedBox>
          {/* Mattress */}
          <RoundedBox args={[w - 0.06, 0.24, d - 0.14]} radius={0.05} position={[0, 0.42, 0.05]} castShadow receiveShadow>
            <meshStandardMaterial color="#f8fafc" roughness={0.85} {...matProps} />
          </RoundedBox>
          {/* Duvet / Blanket */}
          <RoundedBox args={[w - 0.04, 0.26, d * 0.65]} radius={0.06} position={[0, 0.43, d * 0.17]} castShadow receiveShadow>
            <meshStandardMaterial color={primary} roughness={0.85} {...matProps} />
          </RoundedBox>
          {/* Pillow */}
          {!ghostMode && (
            <RoundedBox args={[w * 0.62, 0.14, 0.36]} radius={0.05} position={[0, 0.58, -d / 2 + 0.36]} castShadow>
              <meshStandardMaterial color={accent} roughness={0.85} />
            </RoundedBox>
          )}
        </group>
      );

    case 'sofa':
      return (
        <group>
          {/* Seat base */}
          <RoundedBox args={[w, 0.38, d]} radius={0.06} position={[0, 0.22, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={primary} roughness={0.8} {...matProps} />
          </RoundedBox>
          {/* Backrest */}
          <RoundedBox args={[w, 0.55, 0.22]} radius={0.06} position={[0, 0.58, -d / 2 + 0.11]} castShadow receiveShadow>
            <meshStandardMaterial color={primary} roughness={0.8} {...matProps} />
          </RoundedBox>
          {/* Left & Right armrests */}
          <RoundedBox args={[0.2, 0.44, d]} radius={0.05} position={[-w / 2 + 0.1, 0.42, 0]} castShadow>
            <meshStandardMaterial color={primary} roughness={0.8} {...matProps} />
          </RoundedBox>
          <RoundedBox args={[0.2, 0.44, d]} radius={0.05} position={[w / 2 - 0.1, 0.42, 0]} castShadow>
            <meshStandardMaterial color={primary} roughness={0.8} {...matProps} />
          </RoundedBox>
          {/* Accent pillows */}
          {!ghostMode && (
            <>
              <RoundedBox args={[0.32, 0.28, 0.14]} radius={0.04} position={[-w * 0.3, 0.54, -d / 2 + 0.26]} rotation={[0.15, 0.2, 0]}>
                <meshStandardMaterial color={accent} roughness={0.85} />
              </RoundedBox>
              <RoundedBox args={[0.32, 0.28, 0.14]} radius={0.04} position={[w * 0.3, 0.54, -d / 2 + 0.26]} rotation={[0.15, -0.2, 0]}>
                <meshStandardMaterial color={accent} roughness={0.85} />
              </RoundedBox>
            </>
          )}
        </group>
      );

    case 'tv_unit':
      return (
        <group>
          {/* Media console */}
          <RoundedBox args={[w, 0.5, d]} radius={0.025} position={[0, 0.25, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#475569" roughness={0.6} {...matProps} />
          </RoundedBox>
          {/* TV stand */}
          <mesh position={[0, 0.56, -0.02]} castShadow>
            <boxGeometry args={[0.34, 0.12, 0.16]} />
            <meshStandardMaterial color={primary} roughness={0.4} {...matProps} />
          </mesh>
          {/* Flat-screen TV */}
          <RoundedBox args={[w * 0.84, 0.72, 0.06]} radius={0.015} position={[0, 0.96, -0.02]} castShadow>
            <meshStandardMaterial color={primary} roughness={0.3} {...matProps} />
          </RoundedBox>
          {!ghostMode && (
            <mesh position={[0, 0.96, 0.014]}>
              <boxGeometry args={[w * 0.78, 0.65, 0.008]} />
              <meshStandardMaterial color="#0f172a" emissive={accent} emissiveIntensity={0.22} roughness={0.15} />
            </mesh>
          )}
        </group>
      );

    case 'heavy_frame':
      return (
        <group>
          {/* Heavy wooden frame */}
          <mesh castShadow>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial color={primary} roughness={0.55} {...matProps} />
          </mesh>
          {!ghostMode && (
            <>
              <mesh position={[0, 0, d / 2 + 0.005]}>
                <boxGeometry args={[w - 0.14, h - 0.14, 0.01]} />
                <meshStandardMaterial color="#fef3c7" roughness={0.7} />
              </mesh>
              <mesh position={[0, 0.04, d / 2 + 0.012]}>
                <boxGeometry args={[w * 0.5, h * 0.42, 0.008]} />
                <meshStandardMaterial color={accent} roughness={0.6} />
              </mesh>
            </>
          )}
        </group>
      );

    case 'chandelier':
      return (
        <group>
          {/* Ceiling rod */}
          <mesh position={[0, 0.35, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.55, 8]} />
            <meshStandardMaterial color="#b45309" metalness={0.75} roughness={0.25} {...matProps} />
          </mesh>
          {/* Main golden ring */}
          <mesh position={[0, 0.04, 0]} castShadow>
            <cylinderGeometry args={[w * 0.42, w * 0.32, 0.12, 16]} />
            <meshStandardMaterial color={primary} metalness={0.7} roughness={0.25} {...matProps} />
          </mesh>
          {/* Hanging warm light bulbs */}
          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const angle = (idx / 6) * Math.PI * 2;
            const r = w * 0.36;
            return (
              <mesh key={idx} position={[Math.cos(angle) * r, -0.06, Math.sin(angle) * r]}>
                <sphereGeometry args={[0.065, 10, 10]} />
                <meshStandardMaterial
                  color={accent}
                  emissive={ghostMode ? ghostColor : '#fde047'}
                  emissiveIntensity={ghostMode ? 0.3 : 0.9}
                  {...matProps}
                />
              </mesh>
            );
          })}
        </group>
      );

    case 'tall_lamp':
      return (
        <group>
          {/* Weighted base */}
          <mesh position={[0, 0.04, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.2, 0.08, 12]} />
            <meshStandardMaterial color={accent} metalness={0.5} roughness={0.4} {...matProps} />
          </mesh>
          {/* Slender pole */}
          <mesh position={[0, h * 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.028, 0.032, h * 0.85, 8]} />
            <meshStandardMaterial color={accent} metalness={0.6} roughness={0.3} {...matProps} />
          </mesh>
          {/* Lamp shade */}
          <mesh position={[0, h - 0.2, 0]} castShadow>
            <cylinderGeometry args={[0.13, 0.22, 0.34, 14]} />
            <meshStandardMaterial
              color={primary}
              emissive={ghostMode ? ghostColor : '#fef08a'}
              emissiveIntensity={ghostMode ? 0.2 : 0.35}
              roughness={0.6}
              {...matProps}
            />
          </mesh>
        </group>
      );

    default:
      return (
        <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color={primary} {...matProps} />
        </mesh>
      );
  }
};

export const FurnitureItem3D: React.FC<FurnitureItem3DProps> = ({
  item,
  isSelected,
  showBadge,
  isDimmed = false,
  mode = 'DESIGN',
  simOutcome,
  simDisplayTime = 0,
  onSelect,
}) => {
  const catalog = FURNITURE_BY_ID[item.catalogId];
  const rotRad = useMemo(() => (item.rotation * Math.PI) / 180, [item.rotation]);
  const pivotRef = useRef<THREE.Group>(null);

  // Deterministic phase seed per instance so items don't wobble identically in lockstep
  const phaseSeed = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < item.instanceId.length; i++) {
      hash = (hash * 31 + item.instanceId.charCodeAt(i)) % 997;
    }
    return (hash / 997) * Math.PI * 2;
  }, [item.instanceId]);

  const dims = catalog?.dimensions ?? [1, 1, 1];
  const [w, h, d] = dims;

  // Pivot offset: floor items pivot around front bottom edge (+d/2) so +X rotation tips forward cleanly
  const pivotOffset: [number, number, number] = useMemo(() => {
    if (!catalog) return [0, 0, 0];
    if (catalog.mountType === 'ceiling') return [0, 0.62, 0];
    if (catalog.mountType === 'floor') return [0, 0, d / 2];
    return [0, 0, 0];
  }, [catalog, d]);

  const innerOffset: [number, number, number] = useMemo(
    () => [-pivotOffset[0], -pivotOffset[1], -pivotOffset[2]],
    [pivotOffset]
  );

  useFrame(() => {
    const pivot = pivotRef.current;
    if (!pivot || !catalog) return;

    if (mode === 'DESIGN') {
      pivot.position.set(pivotOffset[0], pivotOffset[1], pivotOffset[2]);
      pivot.rotation.set(0, 0, 0);
      return;
    }

    const elapsed = liveQuakeState.elapsed;
    const intensity = liveQuakeState.intensity;

    // 1. Ceiling-mounted chandelier: dramatic pendulum swing
    if (catalog.mountType === 'ceiling') {
      const swayX = Math.sin(elapsed * 4.8 + phaseSeed) * intensity * 0.56;
      const swayZ = Math.cos(elapsed * 4.1 + phaseSeed) * intensity * 0.48;
      pivot.position.set(pivotOffset[0], pivotOffset[1], pivotOffset[2]);
      pivot.rotation.set(swayX, 0, swayZ);
      return;
    }

    // 2. Wall-mounted heavy frame: rattle then drop onto bed/floor below
    if (catalog.mountType === 'wall') {
      if (simOutcome?.didTopple && simOutcome.toppleStartTime !== null) {
        const start = simOutcome.toppleStartTime;
        if (elapsed < start) {
          const rattle = Math.sin(elapsed * 30 + phaseSeed) * intensity * 0.14;
          pivot.position.set(pivotOffset[0], pivotOffset[1], pivotOffset[2]);
          pivot.rotation.set(0, 0, rattle);
        } else {
          const fallDur = 0.65;
          const p = Math.min(1, (elapsed - start) / fallDur);
          const eased = p * p;
          const dropDist = Math.max(0.95, item.position[1] - 0.58);
          const bounce =
            p >= 1
              ? Math.abs(Math.sin((elapsed - start - fallDur) * 20)) *
                Math.exp(-(elapsed - start - fallDur) * 7) *
                0.08
              : 0;
          pivot.position.set(
            pivotOffset[0],
            pivotOffset[1] - eased * dropDist + bounce,
            pivotOffset[2] + eased * 0.48
          );
          pivot.rotation.set(eased * 1.18, 0, eased * 0.25);
        }
      } else {
        // Anchored frame stays firm on wall with minimal vibration
        const micro = Math.sin(elapsed * 36 + phaseSeed) * intensity * 0.015;
        pivot.position.set(pivotOffset[0], pivotOffset[1], pivotOffset[2]);
        pivot.rotation.set(0, 0, micro);
      }
      return;
    }

    // 3. Floor-mounted toppling furniture (unanchored)
    if (simOutcome?.didTopple && simOutcome.toppleStartTime !== null) {
      const start = simOutcome.toppleStartTime;
      pivot.position.set(pivotOffset[0], pivotOffset[1], pivotOffset[2]);
      if (elapsed < start) {
        // Escalating rocking/wobble before tipping over
        const approach = Math.max(0, Math.min(1, elapsed / start));
        const wobbleX = Math.sin(elapsed * 18 + phaseSeed) * intensity * (0.06 + approach * 0.12);
        const wobbleZ = Math.cos(elapsed * 22 + phaseSeed) * intensity * 0.035;
        pivot.rotation.set(wobbleX, 0, wobbleZ);
      } else {
        const fallDur = 0.68;
        const p = Math.min(1, (elapsed - start) / fallDur);
        // Gravity acceleration curve up to ~86 deg forward crash + damped impact bounce
        const targetAngle = 1.49;
        let angle = p * p * targetAngle;
        if (p >= 1) {
          const after = elapsed - start - fallDur;
          const bounce = Math.abs(Math.sin(after * 22)) * Math.exp(-after * 6.5) * 0.1;
          angle = targetAngle - bounce;
        }
        pivot.rotation.set(angle, 0, 0);
      }
      return;
    }

    // 4. Anchored heavy furniture or sturdy safe furniture: stays upright with subtle seismic vibration
    pivot.position.set(pivotOffset[0], pivotOffset[1], pivotOffset[2]);
    const amp = item.isAnchored ? 0.016 : 0.01;
    pivot.rotation.set(
      Math.sin(elapsed * 28 + phaseSeed) * intensity * amp,
      0,
      Math.cos(elapsed * 25 + phaseSeed) * intensity * amp
    );
  });

  if (!catalog) return null;

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!onSelect || mode !== 'DESIGN') return;
    e.stopPropagation();
    onSelect(item.instanceId);
  };

  const badgeHeight =
    catalog.mountType === 'wall'
      ? h / 2 + 0.24
      : catalog.mountType === 'ceiling'
        ? -0.28
        : h + 0.26;

  const hasToppledNow =
    mode !== 'DESIGN' &&
    Boolean(simOutcome?.didTopple) &&
    simOutcome?.toppleStartTime !== null &&
    simOutcome?.toppleStartTime !== undefined &&
    simDisplayTime >= simOutcome.toppleStartTime + 0.68;

  const survivedWithAnchorNow =
    mode !== 'DESIGN' && Boolean(simOutcome?.wasSavedByAnchor) && simDisplayTime >= 5.2;

  return (
    <group
      position={item.position}
      rotation={[0, rotRad, 0]}
      onClick={handleClick}
      scale={isDimmed ? 0.96 : 1}
    >
      <group ref={pivotRef} position={pivotOffset}>
        <group position={innerOffset}>
          <ProceduralFurnitureMesh catalog={catalog} />

          {/* Metallic L-Brackets when anchored */}
          {catalog.canBeAnchored && item.isAnchored && (
            <AnchorBrackets3D dimensions={catalog.dimensions} mountType={catalog.mountType} />
          )}
        </group>
      </group>

      {/* Selection ring on floor (Design mode only) */}
      {mode === 'DESIGN' && isSelected && (
        <mesh
          position={[0, catalog.mountType === 'floor' ? 0.025 : -item.position[1] + 0.025, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[Math.max(w, d) * 0.56, Math.max(w, d) * 0.64, 32]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.9} depthWrite={false} />
        </mesh>
      )}

      {/* Design Mode Status Badge */}
      {mode === 'DESIGN' &&
        showBadge &&
        (catalog.canBeAnchored || isSelected || catalog.dangerZone.type === 'sway_drop') && (
          <Html position={[0, badgeHeight, 0]} center zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
            {catalog.canBeAnchored ? (
              item.isAnchored ? (
                <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600/95 text-white text-[10px] font-bold shadow-md border border-emerald-300 whitespace-nowrap">
                  <span>🔒</span>
                  <span>Sabit</span>
                </div>
              ) : (
                <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/95 text-slate-950 text-[10px] font-extrabold shadow-md border border-amber-200 whitespace-nowrap">
                  <span>⚠</span>
                  <span>Sabitlenmedi</span>
                </div>
              )
            ) : catalog.dangerZone.type === 'sway_drop' ? (
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-600/90 text-white text-[10px] font-bold shadow-md border border-red-300 whitespace-nowrap">
                <span>⚠</span>
                <span>Avize Altı Risk</span>
              </div>
            ) : (
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-600/95 text-white text-[10px] font-bold shadow-md border border-sky-300 whitespace-nowrap">
                <span>✓</span>
                <span>{catalog.shortName}</span>
              </div>
            )}
          </Html>
        )}

      {/* Simulation/Report Mode Impact Badges */}
      {hasToppledNow && (
        <Html
          position={[0, catalog.mountType === 'wall' ? 0.15 : 0.72, catalog.mountType === 'floor' ? d / 2 + 0.45 : 0.3]}
          center
          zIndexRange={[8, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-600/95 text-white text-[10px] font-extrabold shadow-lg border border-red-300 whitespace-nowrap">
            <span>💥</span>
            <span>{catalog.mountType === 'wall' ? 'Düştü!' : 'Devrildi!'}</span>
          </div>
        </Html>
      )}

      {survivedWithAnchorNow && (
        <Html position={[0, badgeHeight, 0]} center zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
          <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600/95 text-white text-[10px] font-bold shadow-lg border border-emerald-300 whitespace-nowrap">
            <span>🔒</span>
            <span>Sabit Kaldı!</span>
          </div>
        </Html>
      )}
    </group>
  );
};

export const GhostFurniture3D: React.FC<GhostFurnitureProps> = ({
  catalogId,
  position,
  rotation,
  valid,
}) => {
  const catalog = FURNITURE_BY_ID[catalogId];
  if (!catalog) return null;

  const rotRad = (rotation * Math.PI) / 180;
  const [w, , d] = catalog.dimensions;

  return (
    <group position={position} rotation={[0, rotRad, 0]}>
      <ProceduralFurnitureMesh catalog={catalog} ghostMode={valid ? 'valid' : 'invalid'} />
      {/* Footprint indicator on floor */}
      <mesh
        position={[0, catalog.mountType === 'floor' ? 0.02 : -position[1] + 0.02, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[w + 0.08, d + 0.08]} />
        <meshBasicMaterial
          color={valid ? '#22c55e' : '#ef4444'}
          transparent
          opacity={0.35}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
};
