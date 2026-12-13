import React, { useEffect, useRef } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Box,
  CheckCircle2,
  ClipboardCheck,
  DoorClosed,
  Info,
  ShieldAlert,
  Square,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { liveQuakeState, useSimulationStore } from '../../store/useSimulationStore';
import { QuakePhase } from '../../types/simulation';

const PHASE_META: Record<QuakePhase, { label: string; colorClass: string; stroke: string }> = {
  idle: {
    label: 'Hazır',
    colorClass: 'bg-slate-700 text-slate-200 border-slate-600',
    stroke: '#94a3b8',
  },
  p_wave: {
    label: 'P Dalgası · Başlangıç Sarsıntısı',
    colorClass: 'bg-amber-500/20 text-amber-300 border-amber-400/50',
    stroke: '#f59e0b',
  },
  s_wave: {
    label: 'S Dalgası · Yıkıcı Ana Sarsıntı',
    colorClass: 'bg-red-500/25 text-red-300 border-red-400/60 animate-pulse',
    stroke: '#ef4444',
  },
  damping: {
    label: 'Sönümlenme · Sarsıntı Azalıyor',
    colorClass: 'bg-sky-500/20 text-sky-300 border-sky-400/50',
    stroke: '#38bdf8',
  },
  finished: {
    label: 'Deprem Sona Erdi',
    colorClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50',
    stroke: '#22c55e',
  },
};

export const SimulationHUD: React.FC = () => {
  const mode = useSimulationStore((s) => s.mode);
  const cameraMode = useSimulationStore((s) => s.cameraMode);
  const earthquakeMagnitude = useSimulationStore((s) => s.earthquakeMagnitude);
  const simulationPlan = useSimulationStore((s) => s.simulationPlan);
  const simDisplayTime = useSimulationStore((s) => s.simDisplayTime);
  const simPhase = useSimulationStore((s) => s.simPhase);
  const simEvents = useSimulationStore((s) => s.simEvents);
  const exitBlockedNow = useSimulationStore((s) => s.exitBlockedNow);
  const playerHitNow = useSimulationStore((s) => s.playerHitNow);
  const isSoundMuted = useSimulationStore((s) => s.isSoundMuted);

  const toggleCameraMode = useSimulationStore((s) => s.toggleCameraMode);
  const toggleMute = useSimulationStore((s) => s.toggleMute);
  const finishSimulationEarly = useSimulationStore((s) => s.finishSimulationEarly);
  const returnToDesign = useSimulationStore((s) => s.returnToDesign);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const samplesRef = useRef<number[]>(new Array(180).fill(0));

  // Real-time 60 FPS scrolling seismograph renderer
  useEffect(() => {
    if (mode !== 'SIMULATION') return;
    samplesRef.current = new Array(180).fill(0);

    let rafId = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const samples = samplesRef.current;

          samples.push(liveQuakeState.seismographValue);
          if (samples.length > 180) samples.shift();

          ctx.clearRect(0, 0, w, h);

          // Subtle seismograph grid
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, h / 2);
          ctx.lineTo(w, h / 2);
          ctx.moveTo(0, h * 0.25);
          ctx.lineTo(w, h * 0.25);
          ctx.moveTo(0, h * 0.75);
          ctx.lineTo(w, h * 0.75);
          for (let gx = 40; gx < w; gx += 40) {
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, h);
          }
          ctx.stroke();

          // Seismic wave trace
          const strokeColor = PHASE_META[liveQuakeState.phase]?.stroke ?? '#38bdf8';
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 2.2;
          ctx.shadowColor = strokeColor;
          ctx.shadowBlur = 8;
          ctx.beginPath();

          const stepX = w / (samples.length - 1);
          for (let i = 0; i < samples.length; i++) {
            const x = i * stepX;
            const y = h / 2 - samples[i] * (h * 0.42);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.shadowBlur = 0;

          // Glowing trace pen tip
          const lastY = h / 2 - samples[samples.length - 1] * (h * 0.42);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(w - 2, lastY, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [mode]);

  if (mode !== 'SIMULATION' || !simulationPlan) return null;

  const progressPct = Math.min(100, (simDisplayTime / simulationPlan.duration) * 100);
  const phaseInfo = PHASE_META[simPhase];

  return (
    <>
      {/* 1st-Person Impact Vignette when player is hit */}
      {cameraMode === 'first_person' && playerHitNow && (
        <div
          className="absolute inset-0 pointer-events-none z-10 animate-pulse"
          style={{
            boxShadow: 'inset 0 0 110px 28px rgba(239, 68, 68, 0.55)',
          }}
        />
      )}

      {/* Top-Center Live Seismograph & Wave Telemetry */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 w-[min(92vw,580px)] bg-slate-950/90 backdrop-blur-md border border-slate-700/80 rounded-2xl shadow-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-red-500/20 border border-red-500/40 flex items-center justify-center">
              <Activity className="w-4 h-4 text-red-400 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-white">
                  CANLI DEPREM SİMÜLASYONU · {earthquakeMagnitude.toFixed(1)} Mw
                </span>
              </div>
              <div className="text-[11px] font-semibold text-slate-400">
                Geçen Süre: <span className="text-slate-100 font-mono">{simDisplayTime.toFixed(1)}s</span> /{' '}
                {simulationPlan.duration.toFixed(0)}s
              </div>
            </div>
          </div>

          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${phaseInfo.colorClass}`}
          >
            {phaseInfo.label}
          </span>
        </div>

        {/* Real-time Seismograph Canvas */}
        <div className="rounded-xl bg-slate-900/95 border border-slate-800 p-1.5 relative overflow-hidden">
          <canvas ref={canvasRef} width={540} height={66} className="w-full h-16 block" />
          <span className="absolute top-1.5 left-2.5 text-[9px] font-mono uppercase tracking-widest text-slate-500">
            SİSMOGRAF · İVME (g)
          </span>
        </div>

        {/* Progress Bar & Controls */}
        <div className="flex items-center gap-3">
          <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-400 via-red-500 to-sky-400 transition-all duration-100"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={toggleCameraMode}
              title="Bakış Açısını Değiştir (V)"
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition-colors ${
                cameraMode === 'first_person'
                  ? 'bg-violet-600 border-violet-300 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-violet-300'
              }`}
            >
              {cameraMode === 'first_person' ? (
                <>
                  <Box className="w-3.5 h-3.5" />
                  <span>İzometrik</span>
                </>
              ) : (
                <>
                  <Video className="w-3.5 h-3.5" />
                  <span>1. Şahıs</span>
                </>
              )}
            </button>
            <button
              onClick={toggleMute}
              title={isSoundMuted ? 'Sesi Aç' : 'Sesi Kapat'}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition-colors"
            >
              {isSoundMuted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-sky-400" />}
            </button>
            <button
              onClick={finishSimulationEarly}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 transition-colors"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Raporu Gör</span>
            </button>
            <button
              onClick={returnToDesign}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 transition-colors"
            >
              <Square className="w-3 h-3" />
              <span>Durdur</span>
            </button>
          </div>
        </div>
      </div>

      {/* 1st-Person POV Look-Around Indicator */}
      {cameraMode === 'first_person' && (
        <div className="absolute bottom-4 left-4 z-20 px-3 py-1.5 rounded-xl bg-violet-950/85 border border-violet-400/50 text-violet-100 text-[11px] font-semibold backdrop-blur-md shadow-lg flex items-center gap-2">
          <Video className="w-3.5 h-3.5 text-violet-300 shrink-0" />
          <span>1. Şahıs (Çök-Kapan-Tutun) · Etrafa bakmak için fareyle sürükleyin</span>
        </div>
      )}

      {/* Critical Real-Time Alert Pills (Player Hit / Exit Blocked) */}
      {(playerHitNow || exitBlockedNow) && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2">
          {playerHitNow && (
            <div className="px-4 py-2 rounded-xl bg-red-600/95 border border-red-300 text-white text-xs font-extrabold shadow-2xl flex items-center gap-2 animate-bounce">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>TEHLİKE: Karakter tehlikeli alanda isabet aldı!</span>
            </div>
          )}
          {exitBlockedNow && (
            <div className="px-4 py-2 rounded-xl bg-orange-600/95 border border-orange-300 text-white text-xs font-extrabold shadow-2xl flex items-center gap-2">
              <DoorClosed className="w-4 h-4 shrink-0" />
              <span>ÇIKIŞ YOLU KAPANDI! Tahliye kapısı engellendi!</span>
            </div>
          )}
        </div>
      )}

      {/* Right Live Event Feed */}
      <div className="absolute top-4 right-4 z-20 w-80 max-h-[68vh] bg-slate-950/88 backdrop-blur-md border border-slate-700/80 rounded-2xl shadow-2xl p-3 flex flex-col overflow-hidden hidden lg:flex">
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
            Anlık Olay Akışı
          </span>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-sky-400">
            Çök-Kapan-Tutun Aktif
          </span>
        </div>

        <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
          {simEvents.length === 0 ? (
            <p className="text-[11px] text-slate-500 italic py-2">Sarsıntı algılanıyor...</p>
          ) : (
            simEvents.map((evt) => {
              const style =
                evt.severity === 'danger'
                  ? 'bg-red-500/15 border-red-500/40 text-red-200'
                  : evt.severity === 'warning'
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                    : evt.severity === 'success'
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                      : 'bg-sky-500/15 border-sky-500/35 text-sky-200';
              const Icon =
                evt.severity === 'danger'
                  ? AlertOctagon
                  : evt.severity === 'warning'
                    ? AlertTriangle
                    : evt.severity === 'success'
                      ? CheckCircle2
                      : Info;

              return (
                <div
                  key={evt.id}
                  className={`p-2 rounded-xl border text-[11px] leading-snug flex items-start gap-2 ${style}`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <span className="font-mono text-[10px] opacity-75 mr-1.5">
                      [{evt.time.toFixed(1)}s]
                    </span>
                    <span>{evt.message}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </>
  );
};
