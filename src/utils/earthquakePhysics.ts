import { FURNITURE_BY_ID } from '../data/furnitureCatalog';
import {
  BadgeTier,
  EarthquakeMagnitude,
  FurnitureSimOutcome,
  PlacedFurniture,
  QuakePhase,
  RoomConfig,
  SimulationEvent,
  SimulationPlan,
  SimulationReport,
} from '../types/simulation';
import {
  getFurnitureFootprint,
  getOpeningZoneRect,
  getSafeZoneRect,
  getToppleDangerRect,
  pointInRect,
  rectsOverlap,
} from './safetyAnalyzer';

export const SIMULATION_DURATION = 14.0;
const P_WAVE_END = 3.0;
const S_WAVE_END = 10.6;

export interface QuakeWaveSample {
  phase: QuakePhase;
  phaseLabel: string;
  intensity: number; // 0..1
  shakeX: number;
  shakeY: number;
  shakeZ: number;
  seismographValue: number; // -1..1
}

export function getMagnitudeScale(magnitude: EarthquakeMagnitude): number {
  switch (magnitude) {
    case 4.5:
      return 0.42;
    case 6.0:
      return 0.75;
    case 7.4:
      return 1.0;
  }
}

export function evaluateQuakeWave(
  elapsed: number,
  magnitude: EarthquakeMagnitude
): QuakeWaveSample {
  if (elapsed <= 0) {
    return {
      phase: 'idle',
      phaseLabel: 'Hazır',
      intensity: 0,
      shakeX: 0,
      shakeY: 0,
      shakeZ: 0,
      seismographValue: 0,
    };
  }

  if (elapsed >= SIMULATION_DURATION) {
    return {
      phase: 'finished',
      phaseLabel: 'Deprem Sona Erdi',
      intensity: 0,
      shakeX: 0,
      shakeY: 0,
      shakeZ: 0,
      seismographValue: 0,
    };
  }

  const magScale = getMagnitudeScale(magnitude);

  if (elapsed < P_WAVE_END) {
    // P-Wave: fast vertical compressive tremor
    const pProgress = elapsed / P_WAVE_END;
    const envelope = Math.sin(pProgress * Math.PI * 0.85) * 0.48 * magScale;
    const verticalOsc = Math.sin(elapsed * 42) * 0.65 + Math.sin(elapsed * 67) * 0.35;
    const horizOsc = Math.sin(elapsed * 29) * 0.4;

    return {
      phase: 'p_wave',
      phaseLabel: 'P Dalgası (Başlangıç Sarsıntısı)',
      intensity: Math.min(1, Math.abs(envelope)),
      shakeX: horizOsc * envelope * 0.08,
      shakeY: verticalOsc * envelope * 0.14,
      shakeZ: Math.cos(elapsed * 33) * envelope * 0.08,
      seismographValue: Math.max(-1, Math.min(1, verticalOsc * envelope * 1.4)),
    };
  }

  if (elapsed < S_WAVE_END) {
    // S-Wave: destructive horizontal shear waves
    const sDuration = S_WAVE_END - P_WAVE_END;
    const sProgress = (elapsed - P_WAVE_END) / sDuration;
    // Double-peak realistic mainshock envelope
    const baseEnv = Math.sin(sProgress * Math.PI);
    const surge = 0.72 + 0.28 * Math.sin(sProgress * Math.PI * 3.0);
    const envelope = Math.min(1, baseEnv * surge * 1.18) * magScale;

    const shearX =
      Math.sin(elapsed * 16.5) * 0.55 +
      Math.sin(elapsed * 27.3 + 0.9) * 0.3 +
      Math.cos(elapsed * 41.0) * 0.15;
    const shearZ =
      Math.cos(elapsed * 14.2 + 0.4) * 0.55 +
      Math.sin(elapsed * 24.8) * 0.3 +
      Math.sin(elapsed * 38.5) * 0.15;
    const verticalJolt = Math.sin(elapsed * 34.0) * 0.45;

    return {
      phase: 's_wave',
      phaseLabel: 'S Dalgası (Yıkıcı Ana Sarsıntı)',
      intensity: Math.min(1, envelope),
      shakeX: shearX * envelope * 0.28,
      shakeY: verticalJolt * envelope * 0.09,
      shakeZ: shearZ * envelope * 0.26,
      seismographValue: Math.max(-1, Math.min(1, shearX * envelope * 1.25)),
    };
  }

  // Damping / After-sway
  const dDuration = SIMULATION_DURATION - S_WAVE_END;
  const dProgress = (elapsed - S_WAVE_END) / dDuration;
  const envelope = Math.pow(1 - dProgress, 2.1) * 0.52 * magScale;
  const swayX = Math.sin(elapsed * 11.5) * 0.7 + Math.sin(elapsed * 19.0) * 0.3;
  const swayZ = Math.cos(elapsed * 10.2) * 0.7;

  return {
    phase: 'damping',
    phaseLabel: 'Sönümlenme (Sarsıntı Azalıyor)',
    intensity: envelope,
    shakeX: swayX * envelope * 0.18,
    shakeY: Math.sin(elapsed * 20) * envelope * 0.03,
    shakeZ: swayZ * envelope * 0.18,
    seismographValue: Math.max(-1, Math.min(1, swayX * envelope * 1.1)),
  };
}

export function computeSimulationPlan(
  room: RoomConfig,
  furniture: PlacedFurniture[],
  playerPosition: [number, number],
  magnitude: EarthquakeMagnitude,
  presetName: string
): SimulationPlan {
  const outcomesById: Record<string, FurnitureSimOutcome> = {};
  const scheduledEvents: SimulationEvent[] = [];

  scheduledEvents.push({
    id: 'evt-p-wave',
    time: 0.2,
    severity: 'info',
    message: `${magnitude.toFixed(1)} Mw depremi başladı! Önce dikey P Dalgası hissediliyor.`,
  });

  scheduledEvents.push({
    id: 'evt-s-wave',
    time: P_WAVE_END + 0.1,
    severity: 'warning',
    message: 'S Dalgası ulaştı! Yatay sarsıntı şiddetleniyor — Çök-Kapan-Tutun pozisyonunu koruyun.',
  });

  // 1. Evaluate every furniture item
  const candidatesToTopple: { item: PlacedFurniture; threshold: number }[] = [];
  const savedByAnchorItems: FurnitureSimOutcome[] = [];
  let untoppledUnanchoredCount = 0;

  for (const item of furniture) {
    const catalog = FURNITURE_BY_ID[item.catalogId];
    if (!catalog) continue;

    const wouldToppleIfUnanchored =
      catalog.canBeAnchored && magnitude >= catalog.toppleThreshold - 0.05;
    const hasGlass = catalog.id === 'display_cabinet' || catalog.id === 'tv_unit';

    if (catalog.canBeAnchored && item.isAnchored) {
      const outcome: FurnitureSimOutcome = {
        instanceId: item.instanceId,
        catalogId: item.catalogId,
        name: catalog.name,
        shortName: catalog.shortName,
        didTopple: false,
        wasAnchored: true,
        wasSavedByAnchor: wouldToppleIfUnanchored,
        toppleStartTime: null,
        hasGlass,
        educationalTip: catalog.educationalTip,
        dangerDescription: catalog.dangerZone.description,
      };
      outcomesById[item.instanceId] = outcome;
      if (wouldToppleIfUnanchored) {
        savedByAnchorItems.push(outcome);
      }
    } else if (wouldToppleIfUnanchored) {
      candidatesToTopple.push({ item, threshold: catalog.toppleThreshold });
    } else {
      if (catalog.canBeAnchored && !item.isAnchored) {
        untoppledUnanchoredCount++;
      }
      outcomesById[item.instanceId] = {
        instanceId: item.instanceId,
        catalogId: item.catalogId,
        name: catalog.name,
        shortName: catalog.shortName,
        didTopple: false,
        wasAnchored: item.isAnchored,
        wasSavedByAnchor: false,
        toppleStartTime: null,
        hasGlass,
        educationalTip: catalog.educationalTip,
        dangerDescription: catalog.dangerZone.description,
      };
    }
  }

  // Sort toppling candidates so more fragile items topple earlier in S-wave
  candidatesToTopple.sort((a, b) => a.threshold - b.threshold);

  const toppledItems: FurnitureSimOutcome[] = [];
  candidatesToTopple.forEach((entry, idx) => {
    const catalog = FURNITURE_BY_ID[entry.item.catalogId];
    const startTime = Number((3.65 + idx * 0.72).toFixed(2));
    const impactTime = Number((startTime + 0.68).toFixed(2));
    const hasGlass = catalog.id === 'display_cabinet' || catalog.id === 'tv_unit';

    const outcome: FurnitureSimOutcome = {
      instanceId: entry.item.instanceId,
      catalogId: entry.item.catalogId,
      name: catalog.name,
      shortName: catalog.shortName,
      didTopple: true,
      wasAnchored: false,
      wasSavedByAnchor: false,
      toppleStartTime: startTime,
      hasGlass,
      educationalTip: catalog.educationalTip,
      dangerDescription: catalog.dangerZone.description,
    };

    outcomesById[entry.item.instanceId] = outcome;
    toppledItems.push(outcome);

    scheduledEvents.push({
      id: `evt-topple-${entry.item.instanceId}`,
      time: impactTime,
      severity: 'danger',
      message:
        catalog.mountType === 'wall'
          ? `Sabitlenmemiş ${catalog.shortName} duvardan koparak düştü!`
          : `Sabitlenmemiş ${catalog.shortName} şiddetli sarsıntıyla devrildi!`,
    });
  });

  // Positive feedback event when anchored items survive main shock
  if (savedByAnchorItems.length > 0) {
    const names = savedByAnchorItems
      .slice(0, 2)
      .map((i) => i.shortName)
      .join(', ');
    const extra = savedByAnchorItems.length > 2 ? ` ve ${savedByAnchorItems.length - 2} eşya daha` : '';
    scheduledEvents.push({
      id: 'evt-anchor-saved',
      time: 6.4,
      severity: 'success',
      message: `L-demiri sabitlemesi sayesinde ${names}${extra} devrilmeden kaldı!`,
    });
  }

  // 2. Window cracking & shattering
  const windows = room.openings.filter((o) => o.type === 'window');
  const hasWindows = windows.length > 0;
  const windowsCracked = hasWindows && magnitude >= 6.0;
  const windowsShattered = hasWindows && magnitude >= 6.0;
  const windowCrackTime = windowsCracked ? (magnitude >= 7.4 ? 3.5 : 4.4) : null;
  const windowShatterTime = windowsShattered ? (magnitude >= 7.4 ? 4.35 : 5.7) : null;

  if (windowShatterTime !== null) {
    scheduledEvents.push({
      id: 'evt-window-shatter',
      time: windowShatterTime,
      severity: 'danger',
      message: 'Pencere camları kırıldı! Pencere önü tehlike bölgesine cam parçaları saçıldı.',
    });
  }

  // 3. Exit Door Blocked Check (from actually toppled items OR physically blocking furniture)
  const doors = room.openings.filter((o) => o.type === 'door');
  const exitBlockingSet = new Set<string>();
  let exitBlockTime: number | null = null;

  for (const door of doors) {
    const doorClearance = getOpeningZoneRect(door, room, 1.25, 0.15);
    for (const item of furniture) {
      const catalog = FURNITURE_BY_ID[item.catalogId];
      if (!catalog || catalog.mountType !== 'floor') continue;

      const fp = getFurnitureFootprint(item);
      if (rectsOverlap(fp, doorClearance, 0.05)) {
        exitBlockingSet.add(`${catalog.shortName} (kapının doğrudan önünde)`);
        exitBlockTime = exitBlockTime === null ? 1.0 : Math.min(exitBlockTime, 1.0);
      }

      const outcome = outcomesById[item.instanceId];
      if (outcome?.didTopple) {
        const dangerRect = getToppleDangerRect(item);
        if (dangerRect && rectsOverlap(dangerRect, doorClearance, 0.05)) {
          exitBlockingSet.add(`Devrildi: ${catalog.shortName}`);
          const t = (outcome.toppleStartTime ?? 4.5) + 0.72;
          exitBlockTime = exitBlockTime === null ? t : Math.min(exitBlockTime, t);
        }
      }
    }
  }

  const exitBlockingItems = Array.from(exitBlockingSet);
  const exitBlocked = exitBlockingItems.length > 0;

  if (exitBlocked && exitBlockTime !== null) {
    scheduledEvents.push({
      id: 'evt-exit-blocked',
      time: Number((exitBlockTime + 0.15).toFixed(2)),
      severity: 'danger',
      message: `Çıkış Yolu Kapandı! (${exitBlockingItems[0]})`,
    });
  }

  // 4. Player Character Safety & Real-Time Impact Check
  const [px, pz] = playerPosition;
  const playerInjuryReasons: string[] = [];
  let playerHitTime: number | null = null;

  // Check hit by toppled items
  for (const item of furniture) {
    const outcome = outcomesById[item.instanceId];
    if (!outcome?.didTopple) continue;
    const dangerRect = getToppleDangerRect(item);
    if (dangerRect && pointInRect(px, pz, dangerRect)) {
      playerInjuryReasons.push(`Üzerinize sabitlenmemiş ${outcome.shortName} devrildi/düştü.`);
      const hitAt = (outcome.toppleStartTime ?? 4.2) + 0.7;
      playerHitTime = playerHitTime === null ? hitAt : Math.min(playerHitTime, hitAt);
    }
  }

  // Check hit by shattered window glass
  if (windowsShattered && windowShatterTime !== null) {
    for (const win of windows) {
      const winZone = getOpeningZoneRect(win, room, 1.15, 0.2);
      if (pointInRect(px, pz, winZone)) {
        playerInjuryReasons.push('Kırılan pencere camları karakterin bulunduğu alana saçıldı.');
        playerHitTime =
          playerHitTime === null ? windowShatterTime : Math.min(playerHitTime, windowShatterTime);
        break;
      }
    }
  }

  // Check hit by swaying chandelier debris at moderate/severe quake
  if (magnitude >= 6.0) {
    for (const item of furniture) {
      const catalog = FURNITURE_BY_ID[item.catalogId];
      if (catalog?.dangerZone.type !== 'sway_drop') continue;
      const dist = Math.hypot(px - item.position[0], pz - item.position[2]);
      if (dist <= catalog.dangerZone.reach) {
        playerInjuryReasons.push('Büyük sarkıt avizenin altında kalındı (kopma/cam dökülme riski).');
        const hitAt = magnitude >= 7.4 ? 5.1 : 6.2;
        playerHitTime = playerHitTime === null ? hitAt : Math.min(playerHitTime, hitAt);
      }
    }
  }

  const playerInjured = playerInjuryReasons.length > 0;

  if (playerInjured && playerHitTime !== null) {
    scheduledEvents.push({
      id: 'evt-player-hit',
      time: Number((playerHitTime + 0.08).toFixed(2)),
      severity: 'danger',
      message: `TEHLİKE: Karakter yaralanma riski yaşadı! ${playerInjuryReasons[0]}`,
    });
  }

  // Check whether player was in a proper Drop-Cover-Hold safe furniture zone
  let playerInSafeZone = false;
  let playerNearSafeFurniture: string | undefined;
  if (!playerInjured) {
    for (const item of furniture) {
      const catalog = FURNITURE_BY_ID[item.catalogId];
      if (!catalog?.safeZone.enabled) continue;
      const safeRect = getSafeZoneRect(item);
      if (safeRect && pointInRect(px, pz, safeRect)) {
        playerInSafeZone = true;
        playerNearSafeFurniture = catalog.shortName;
        break;
      }
    }
  }

  if (!playerInjured) {
    scheduledEvents.push({
      id: 'evt-player-safe',
      time: 8.6,
      severity: playerInSafeZone ? 'success' : 'info',
      message: playerInSafeZone
        ? `Harika! Karakter ${playerNearSafeFurniture} yanında Çök-Kapan-Tutun ile güvende.`
        : 'Karakter doğrudan isabet almadı ancak sağlam bir masa/baza yanı daha yüksek koruma sağlar.',
    });
  }

  scheduledEvents.push({
    id: 'evt-damping',
    time: S_WAVE_END + 0.2,
    severity: 'info',
    message: 'Ana sarsıntı sona eriyor. Sarsıntı tamamen durana kadar pozisyonunuzu bozmayın.',
  });

  scheduledEvents.sort((a, b) => a.time - b.time);

  // 5. Calculate Final Safety Report Score (0 - 100)
  const totalRiskyEligible = toppledItems.length + savedByAnchorItems.length;
  let furnitureScore = 45;
  if (totalRiskyEligible > 0) {
    furnitureScore = Math.round(45 * (savedByAnchorItems.length / totalRiskyEligible));
  }
  // Small extra caution deduction if there were unanchored items that survived only because magnitude was low
  if (magnitude === 4.5 && untoppledUnanchoredCount > 0) {
    furnitureScore = Math.max(0, furnitureScore - Math.min(10, untoppledUnanchoredCount * 3));
  }

  const playerScore = playerInjured ? 0 : playerInSafeZone ? 35 : 20;
  const exitScore = exitBlocked ? 0 : 20;
  const totalScore = Math.max(0, Math.min(100, furnitureScore + playerScore + exitScore));

  let badgeTier: BadgeTier = 'risk';
  let badgeTitle = 'Yüksek Riskli Oda';
  let badgeSubtitle = 'Deprem anında ciddi yapısal olmayan tehlikeler oluştu.';

  if (totalScore >= 90) {
    badgeTier = 'gold';
    badgeTitle = 'Deprem Kahramanı';
    badgeSubtitle = 'Tebrikler! Odanız AFAD güvenlik ilkelerine tam uyumlu.';
  } else if (totalScore >= 75) {
    badgeTier = 'silver';
    badgeTitle = 'Hazırlıklı Tasarımcı';
    badgeSubtitle = 'Çok güçlü bir güvenlik düzeni kurdunuz; ufak dokunuşlarla tam puana ulaşabilirsiniz.';
  } else if (totalScore >= 50) {
    badgeTier = 'bronze';
    badgeTitle = 'Geliştirilebilir Plan';
    badgeSubtitle = 'Bazı önlemler işe yaradı ancak kalan riskleri mutlaka giderin.';
  }

  // Build personalized AFAD recommendations
  const recommendations: string[] = [];
  if (toppledItems.length > 0) {
    const names = toppledItems.map((i) => i.shortName).join(', ');
    recommendations.push(
      `Devrildi/Düştü (${names}): Tüm yüksek ve ağır mobilyaları L-demiri ile taşıyıcı duvara sabitleyin.`
    );
  }
  if (playerInjured) {
    recommendations.push(
      'Karakterinizi pencere önünden, sarkıt avize altından ve devrilebilir eşyalardan uzaklaştırıp sağlam bir masa/baza/kanepe yanına yerleştirin.'
    );
  } else if (!playerInSafeZone) {
    recommendations.push(
      'Deprem anında açık alanda kalmak yerine sağlam bir çalışma/yemek masası altı veya dolgun baza/kanepe yanında Çök-Kapan-Tutun yapın.'
    );
  }
  if (exitBlocked) {
    recommendations.push(
      'Tahliye kapısının hemen yanına yüksek dolap veya kitaplık koymayın; koymanız gerekiyorsa mutlaka duvara sabitleyin.'
    );
  }
  if (magnitude === 4.5 && untoppledUnanchoredCount > 0) {
    recommendations.push(
      `4.5 Mw hafif depremde ${untoppledUnanchoredCount} sabitlenmemiş eşya ayakta kaldı ancak 6.0 veya 7.4 Mw depremde devrilecektir — şimdiden sabitleyin.`
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(
      'Harika iş çıkardınız! Şimdi 7.4 Mw şiddetinde veya farklı hazır odalarda (Salon, Çocuk Odası) bilginizi test edebilirsiniz.'
    );
  }

  const playerSummary = playerInjured
    ? `Karakter ${magnitude.toFixed(1)} Mw depreminde tehlikeli bölgede kaldığı için zarar gördü.`
    : playerInSafeZone
      ? `Karakter ${playerNearSafeFurniture} yanında doğru Çök-Kapan-Tutun pozisyonuyla tamamen güvende kaldı.`
      : 'Karakter doğrudan isabet almadı, ancak sağlam bir mobilya yanında koruma alması daha güvenlidir.';

  const report: SimulationReport = {
    magnitude,
    presetName,
    totalScore,
    badgeTitle,
    badgeSubtitle,
    badgeTier,
    toppledItems,
    savedByAnchorItems,
    untoppledUnanchoredCount,
    playerInjured,
    playerInSafeZone,
    playerNearSafeFurniture,
    playerSummary,
    playerInjuryReasons,
    exitBlocked,
    exitBlockingItems,
    windowsCracked,
    windowsShattered,
    recommendations,
  };

  return {
    duration: SIMULATION_DURATION,
    magnitude,
    outcomesById,
    windowCrackTime,
    windowShatterTime,
    playerHitTime,
    exitBlockTime,
    scheduledEvents,
    report,
  };
}
