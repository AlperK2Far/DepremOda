import { QuakePhase } from '../types/simulation';

/**
 * Ses motoru: deprem, devrilme ve cam sesleri için gerçek ses kayıtları kullanılır.
 * Dosyalar projenin içindedir (public/sounds), internet bağlantısı gerekmez.
 *
 * Kaynak: OpenGameArt.org — tümü CC0 (kamu malı) lisanslıdır (ayrıntı: public/sounds/KAYNAKLAR.txt).
 * Hiçbir ses sentezlenmez (osilatör yok); her şey kayıttan çalınır.
 */

const SOUND_FILES = {
  rumble: 'quake_rumble.mp3',
  crash1: 'crash_1.mp3',
  crash2: 'crash_2.mp3',
  crash3: 'crash_3.mp3',
  creak1: 'creak_1.mp3',
  creak2: 'creak_2.mp3',
  glassWindow: 'glass_window.mp3',
  glassItem: 'glass_item.mp3',
  uiAnchor: 'ui_anchor.mp3',
} as const;

type SoundKey = keyof typeof SOUND_FILES;

const CRASHES: SoundKey[] = ['crash1', 'crash2', 'crash3'];
const CREAKS: SoundKey[] = ['creak1', 'creak2'];

const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
const rand = (min: number, max: number) => min + Math.random() * (max - min);

const soundUrl = (file: string) => `${import.meta.env.BASE_URL}sounds/${file}`;

// Dosyaları sayfa açılır açılmaz indirmeye başla (çözümleme ilk tıklamada yapılır)
const rawFiles: Partial<Record<SoundKey, Promise<ArrayBuffer | null>>> = {};
if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
  (Object.keys(SOUND_FILES) as SoundKey[]).forEach((key) => {
    rawFiles[key] = fetch(soundUrl(SOUND_FILES[key]))
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .catch(() => null);
  });
}

class SoundEffectsEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private master: GainNode | null = null;

  private buffers: Partial<Record<SoundKey, AudioBuffer>> = {};
  private decoding: Promise<void> | null = null;

  // Deprem gürlemesi
  private rumbleSrc: AudioBufferSourceNode | null = null;
  private rumbleGain: GainNode | null = null;
  private rumbleFilter: BiquadFilterNode | null = null;
  private rumbleWanted = false;

  // ---------------------------------------------------------------------------
  // Altyapı
  // ---------------------------------------------------------------------------

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.loadBuffers(this.ctx);
    return this.ctx;
  }

  private loadBuffers(ctx: AudioContext): Promise<void> {
    if (!this.decoding) {
      this.decoding = Promise.all(
        (Object.keys(SOUND_FILES) as SoundKey[]).map(async (key) => {
          try {
            const data = await rawFiles[key];
            if (!data) return;
            // decodeAudioData tamponu tükettiği için kopyası çözülür
            this.buffers[key] = await ctx.decodeAudioData(data.slice(0));
          } catch {
            // Bozuk/eksik dosya: o ses çalınmaz, uygulama çalışmaya devam eder
          }
        })
      ).then(() => undefined);
    }
    return this.decoding;
  }

  /** Ana çıkış: rahat bir genel seviye + yalnızca ani tepeleri yumuşatan sınırlayıcı. */
  private bus(ctx: AudioContext): AudioNode {
    if (!this.master) {
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.knee.value = 6;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.25;
      const g = ctx.createGain();
      g.gain.value = 0.7;
      g.connect(limiter);
      limiter.connect(ctx.destination);
      this.master = g;
    }
    return this.master;
  }

  /** Bir kaydı tek seferlik çalar. */
  private play(key: SoundKey, opts: { gain?: number; rate?: number; delay?: number } = {}) {
    const ctx = this.ensureContext();
    const buffer = this.buffers[key];
    if (!ctx || !buffer) return;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = opts.rate ?? 1;
    const g = ctx.createGain();
    g.gain.value = opts.gain ?? 1;
    src.connect(g);
    g.connect(this.bus(ctx));
    src.start(ctx.currentTime + (opts.delay ?? 0));
    src.onended = () => {
      src.disconnect();
      g.disconnect();
    };
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopEarthquakeRumble();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  // ---------------------------------------------------------------------------
  // Deprem gürlemesi
  // ---------------------------------------------------------------------------

  public startEarthquakeRumble() {
    this.stopEarthquakeRumble(true);
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.rumbleWanted = true;

    const begin = () => {
      const buffer = this.buffers.rumble;
      if (!this.rumbleWanted || !buffer || this.rumbleSrc || this.muted) return;

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      // P dalgasında daha tiz ve hafif, S dalgasında tam ve derin ses için filtre
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 4000;
      filter.Q.value = 0.3;

      const gain = ctx.createGain();
      gain.gain.value = 0;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.bus(ctx));
      // Her depremde kaydın farklı bir yerinden başla → tekrar tekrar aynı duyulmaz
      src.start(ctx.currentTime, rand(0, Math.max(0, buffer.duration - 16)));

      this.rumbleSrc = src;
      this.rumbleGain = gain;
      this.rumbleFilter = filter;
    };

    if (this.buffers.rumble) {
      begin();
    } else {
      this.loadBuffers(ctx).then(begin);
    }
  }

  public updateEarthquakeRumble(intensity: number, phase: QuakePhase) {
    const ctx = this.ctx;
    if (this.muted || !ctx || !this.rumbleGain || !this.rumbleFilter || !this.rumbleSrc) return;

    const now = ctx.currentTime;
    const k = Math.max(0, Math.min(1, intensity));

    // Kayıt hiçbir zaman yavaşlatılmaz (yavaşlatmak gereksiz bas üretir)
    let level: number;
    let cutoff: number;
    let rate: number;
    if (phase === 'p_wave') {
      level = 0.6 * k;
      cutoff = 3500;
      rate = 1.08; // P dalgası: biraz daha hızlı ve keskin
    } else if (phase === 's_wave') {
      level = 1.0 * k;
      cutoff = 7000;
      rate = 1.0;
    } else {
      level = 0.75 * k;
      cutoff = 2500;
      rate = 1.0;
    }

    this.rumbleGain.gain.setTargetAtTime(level, now, 0.25);
    this.rumbleFilter.frequency.setTargetAtTime(cutoff, now, 0.5);
    this.rumbleSrc.playbackRate.setTargetAtTime(rate, now, 0.6);
  }

  /** Kod yeniden yüklendiğinde (geliştirme sırasında) eski ses motorunu tamamen kapatır. */
  public dispose() {
    this.stopEarthquakeRumble(true);
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.master = null;
  }

  public stopEarthquakeRumble(immediate = false) {
    this.rumbleWanted = false;
    const ctx = this.ctx;
    const src = this.rumbleSrc;
    const gain = this.rumbleGain;
    const filter = this.rumbleFilter;
    this.rumbleSrc = null;
    this.rumbleGain = null;
    this.rumbleFilter = null;
    if (!ctx || !src || !gain) return;

    // Deprem bir anda kesilmez, yavaşça söner
    const fade = immediate ? 0.05 : 1.2;
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + fade);
    try {
      src.stop(ctx.currentTime + fade + 0.05);
    } catch {
      // zaten durmuş
    }
    src.onended = () => {
      src.disconnect();
      filter?.disconnect();
      gain.disconnect();
    };
  }

  // ---------------------------------------------------------------------------
  // Eşya devrilmesi ve cam
  // ---------------------------------------------------------------------------

  /** Eşya devrilmeye başlarken ahşap gıcırtısı. */
  public playToppleStart() {
    this.play(pick(CREAKS), { gain: 0.6, rate: rand(0.96, 1.04) });
  }

  /** Mobilyanın yere çarpması: ağır ahşap çarpma + takırdayarak düşme (camlıysa cam da kırılır). */
  public playToppleCrash(hasGlass = false) {
    this.play(pick(CRASHES), { gain: 1.1, rate: rand(0.97, 1.03) });
    if (hasGlass) {
      this.play('glassItem', { gain: 0.7, rate: rand(0.97, 1.03), delay: 0.05 });
    }
  }

  /** Pencere camının kırılması. */
  public playGlassShatter() {
    this.play('glassWindow', { gain: 0.9 });
  }

  // ---------------------------------------------------------------------------
  // Arayüz sesleri (sentez yok, yalnızca kayıt)
  // ---------------------------------------------------------------------------

  public playAnchorClick(anchored: boolean) {
    // Sabitlerken biraz daha tiz, sökerken biraz daha pes ahşap tık
    this.play('uiAnchor', { gain: 0.45, rate: anchored ? 1.15 : 0.95 });
  }

  /** Rapor açılırken ayrı bir ses çalınmaz; deprem sesinin sönmesi yeterli geri bildirimdir. */
  public playReportChime(_goodScore: boolean) {
    // Bilinçli olarak boş: sentezlenmiş melodi kaldırıldı.
  }
}

export const soundEffects = new SoundEffectsEngine();

// Geliştirme sırasında bu dosya değişince eski motor kapanır; arka planda "hayalet" ses kalmaz.
if (import.meta.hot) {
  import.meta.hot.dispose(() => soundEffects.dispose());
}
