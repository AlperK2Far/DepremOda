import React from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  DoorClosed,
  DoorOpen,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useSimulationStore } from '../../store/useSimulationStore';
import { BadgeTier } from '../../types/simulation';

const BADGE_STYLES: Record<
  BadgeTier,
  { ring: string; bg: string; text: string; label: string; emoji: string }
> = {
  gold: {
    ring: 'stroke-emerald-400',
    bg: 'bg-emerald-500/15 border-emerald-400/40',
    text: 'text-emerald-300',
    label: 'ALTIN ROZET',
    emoji: '🏆',
  },
  silver: {
    ring: 'stroke-sky-400',
    bg: 'bg-sky-500/15 border-sky-400/40',
    text: 'text-sky-300',
    label: 'GÜMÜŞ ROZET',
    emoji: '🥈',
  },
  bronze: {
    ring: 'stroke-amber-400',
    bg: 'bg-amber-500/15 border-amber-400/40',
    text: 'text-amber-300',
    label: 'BRONZ ROZET',
    emoji: '🥉',
  },
  risk: {
    ring: 'stroke-red-500',
    bg: 'bg-red-500/15 border-red-400/40',
    text: 'text-red-300',
    label: 'ACİL ÖNLEM',
    emoji: '⚠️',
  },
};

export const ReportModal: React.FC = () => {
  const mode = useSimulationStore((s) => s.mode);
  const simulationPlan = useSimulationStore((s) => s.simulationPlan);
  const returnToDesign = useSimulationStore((s) => s.returnToDesign);
  const startSimulation = useSimulationStore((s) => s.startSimulation);
  const setGuideModalOpen = useSimulationStore((s) => s.setGuideModalOpen);

  if (mode !== 'REPORT' || !simulationPlan) return null;

  const report = simulationPlan.report;
  const badgeStyle = BADGE_STYLES[report.badgeTier];
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (report.totalScore / 100) * circumference;

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl max-h-[90vh] bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top Score & Badge Header */}
        <div className="p-6 bg-gradient-to-r from-slate-900 via-slate-800/90 to-slate-900 border-b border-slate-800 flex flex-col sm:flex-row items-center gap-6">
          {/* Score Donut */}
          <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
            <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="rgba(51, 65, 85, 0.7)"
                strokeWidth="9"
              />
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                className={`${badgeStyle.ring} transition-all duration-700`}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-black text-white leading-none">
                {report.totalScore}
              </span>
              <span className="text-[10px] font-bold text-slate-400 mt-0.5">/ 100 PUAN</span>
            </div>
          </div>

          {/* Title & Badge */}
          <div className="flex-1 text-center sm:text-left space-y-1.5">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border inline-flex items-center gap-1 ${badgeStyle.bg} ${badgeStyle.text}`}
              >
                <Award className="w-3.5 h-3.5" />
                <span>
                  {badgeStyle.emoji} {badgeStyle.label}
                </span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-800 border border-slate-700 text-slate-300">
                {report.presetName} · {report.magnitude.toFixed(1)} Mw Deprem
              </span>
            </div>
            <h2 className="text-2xl font-black text-white tracking-tight">
              Deprem Güvenlik Karnesi: {report.badgeTitle}
            </h2>
            <p className="text-sm text-slate-300">{report.badgeSubtitle}</p>
          </div>
        </div>

        {/* Scrollable Report Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* 3 Key Outcomes */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {/* Character Safety */}
            <div
              className={`rounded-2xl border p-4 space-y-2 ${
                report.playerInjured
                  ? 'bg-red-500/10 border-red-500/40'
                  : report.playerInSafeZone
                    ? 'bg-emerald-500/10 border-emerald-500/40'
                    : 'bg-amber-500/10 border-amber-500/40'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                {report.playerInjured ? (
                  <ShieldAlert className="w-4 h-4 text-red-400" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                )}
                <span>Karakter (Çök-Kapan-Tutun)</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{report.playerSummary}</p>
              {report.playerInjuryReasons.length > 0 && (
                <ul className="space-y-1 pt-1">
                  {report.playerInjuryReasons.map((r, i) => (
                    <li key={i} className="text-[11px] text-red-300 flex items-start gap-1.5">
                      <span>•</span>
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Exit Door */}
            <div
              className={`rounded-2xl border p-4 space-y-2 ${
                report.exitBlocked
                  ? 'bg-red-500/10 border-red-500/40'
                  : 'bg-emerald-500/10 border-emerald-500/40'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                {report.exitBlocked ? (
                  <DoorClosed className="w-4 h-4 text-red-400" />
                ) : (
                  <DoorOpen className="w-4 h-4 text-emerald-400" />
                )}
                <span>Tahliye Yolu Güvenliği</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                {report.exitBlocked
                  ? 'Tahliye kapısı önü deprem sırasında engellendi! Çıkış koridoru mutlaka açık kalmalıdır.'
                  : 'Tebrikler! Tahliye kapısı deprem boyunca açık kaldı ve güvenli çıkış sağlanabilir.'}
              </p>
              {report.exitBlockingItems.length > 0 && (
                <p className="text-[11px] text-red-300 font-semibold">
                  Engel: {report.exitBlockingItems.join(', ')}
                </p>
              )}
            </div>

            {/* Structural & Glass Summary */}
            <div className="rounded-2xl border border-slate-700 bg-slate-800/60 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                <Sparkles className="w-4 h-4 text-sky-400" />
                <span>Eşya &amp; Cam Özeti</span>
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Devrilen / Düşen Eşya:</span>
                  <span
                    className={`font-extrabold ${
                      report.toppledItems.length > 0 ? 'text-red-400' : 'text-emerald-400'
                    }`}
                  >
                    {report.toppledItems.length} adet
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">L-Demiri ile Korunan:</span>
                  <span className="font-extrabold text-emerald-400">
                    {report.savedByAnchorItems.length} adet
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Pencere Camları:</span>
                  <span
                    className={`font-bold ${
                      report.windowsShattered ? 'text-amber-300' : 'text-slate-300'
                    }`}
                  >
                    {report.windowsShattered ? 'Kırıldı (Cam Saçıldı)' : 'Sağlam Kaldı'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Detailed Toppled vs Anchored Comparison */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Toppled Items */}
            <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-red-400 flex items-center gap-1.5">
                  <XCircle className="w-4 h-4" />
                  <span>Devrilen / Düşen Eşyalar ({report.toppledItems.length})</span>
                </h3>
              </div>

              {report.toppledItems.length === 0 ? (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Hiçbir eşya devrilmedi! Mükemmel sabitleme.</span>
                </div>
              ) : (
                <div className="space-y-2">
                  {report.toppledItems.map((item) => (
                    <div
                      key={item.instanceId}
                      className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-red-200">{item.name}</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-500/20 text-red-300">
                          Sabitlenmemişti
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug">
                        {item.educationalTip}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Saved by Anchoring */}
            <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <Lock className="w-4 h-4" />
                <span>Sabitlendiği İçin Devrilmeyenler ({report.savedByAnchorItems.length})</span>
              </h3>

              {report.savedByAnchorItems.length === 0 ? (
                <div className="p-3 rounded-xl bg-slate-800/70 border border-slate-700 text-xs text-slate-400">
                  Bu simülasyonda duvara sabitlenerek korunan eşya bulunmadı. Eşyalara tıklayıp{' '}
                  <strong className="text-amber-300">Duvara Sabitle (L-Demiri Tak)</strong>{' '}
                  seçeneğini kullanabilirsiniz.
                </div>
              ) : (
                <div className="space-y-2">
                  {report.savedByAnchorItems.map((item) => (
                    <div
                      key={item.instanceId}
                      className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-start gap-2.5"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs font-bold text-emerald-200">{item.name}</div>
                        <p className="text-[11px] text-slate-300 mt-0.5">
                          L-demiri sabitlemesi sayesinde {report.magnitude.toFixed(1)} Mw
                          sarsıntısında devrilmeden yerinde kaldı.
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Actionable AFAD Recommendations */}
          <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4 space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              <span>AFAD İyileştirme Önerileri</span>
            </h3>
            <ul className="space-y-1.5">
              {report.recommendations.map((rec, idx) => (
                <li key={idx} className="text-xs text-slate-100 flex items-start gap-2 leading-relaxed">
                  <span className="w-5 h-5 rounded-full bg-sky-500/25 text-sky-300 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Footer CTA Buttons */}
        <div className="p-4 bg-slate-950/90 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => setGuideModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <BookOpen className="w-4 h-4 text-sky-400" />
            <span>AFAD Deprem Rehberi</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              onClick={startSimulation}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 text-orange-400" />
              <span>Tekrar Simüle Et</span>
            </button>
            <button
              onClick={returnToDesign}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white text-xs font-extrabold shadow-lg shadow-sky-500/25 flex items-center gap-1.5 transition-all"
            >
              <Wrench className="w-4 h-4" />
              <span>Odayı Düzenle &amp; Tekrar Test Et</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
