import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents, SoundName } from '../../core/events/casino-events';

/**
 * Moteur audio — 100 % synthétisé en WebAudio.
 *
 * Aucun fichier de son : tout est généré (bruit filtré + oscillateurs). Avantages : zéro asset à
 * charger, zéro requête réseau, et un poids de quelques kilo-octets. L'`AudioContext` n'est créé
 * qu'au premier clic, pour respecter la politique d'autoplay des navigateurs.
 */
export class SoundEngine {
  private context: AudioContext | undefined;
  private enabled = true;

  constructor(events: EventBus<CasinoEvents>) {
    events.on('ui:sound', (name) => this.play(name));
  }

  setEnabled(value: boolean): void {
    this.enabled = value;
    if (!value) this.context?.suspend().catch(() => undefined);
    else this.context?.resume().catch(() => undefined);
  }

  /** Le premier clic de l'utilisateur débloque l'audio. */
  unlock(): void {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (ctx?.state === 'suspended') ctx.resume().catch(() => undefined);
  }

  private ensure(): AudioContext | undefined {
    if (this.context !== undefined) return this.context;
    const Ctor = window.AudioContext ?? webkitAudioContextOrNull();
    if (Ctor === undefined) return undefined;
    try {
      this.context = new Ctor();
    } catch {
      return undefined;
    }
    return this.context;
  }

  play(name: SoundName): void {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (ctx === undefined) return;
    if (ctx.state === 'suspended') return; // on attend le prochain geste

    const now = ctx.currentTime;
    switch (name) {
      case 'chip':
        this.blip(ctx, now, 1_180, 0.045, 'square', 0.05);
        this.blip(ctx, now + 0.03, 780, 0.05, 'triangle', 0.04);
        break;
      case 'deal':
        this.swish(ctx, now, 0.13, 2_400);
        break;
      case 'spin':
        this.blip(ctx, now, 180, 0.28, 'sawtooth', 0.025, 260);
        break;
      case 'reel-stop':
        this.blip(ctx, now, 340, 0.07, 'triangle', 0.06);
        break;
      case 'win':
        this.arpeggio(ctx, now, [523.25, 659.25, 783.99], 0.075, 0.06);
        break;
      case 'big-win':
        this.arpeggio(ctx, now, [523.25, 659.25, 783.99, 1_046.5, 1_318.5], 0.09, 0.07);
        this.swish(ctx, now + 0.4, 0.5, 6_000);
        break;
      case 'lose':
        this.blip(ctx, now, 190, 0.22, 'sine', 0.05, 110);
        break;
      case 'level':
        this.arpeggio(ctx, now, [659.25, 880, 1_046.5], 0.11, 0.05);
        break;
    }
  }

  private blip(
    ctx: AudioContext,
    at: number,
    freq: number,
    duration: number,
    type: OscillatorType,
    gain: number,
    slideTo?: number,
  ): void {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slideTo !== undefined)
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), at + duration);

    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(gain, at + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + duration);

    osc.connect(amp).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + duration + 0.02);
  }

  /** Balayage de bruit : jetons, cartes qu'on pose, paillettes de gros gain. */
  private swish(ctx: AudioContext, at: number, duration: number, cutoff: number): void {
    const frames = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(200, cutoff / 4), at + duration);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.05, at);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + duration);

    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start(at);
  }

  private arpeggio(
    ctx: AudioContext,
    at: number,
    freqs: readonly number[],
    step: number,
    gain: number,
  ): void {
    freqs.forEach((freq, index) => {
      this.blip(ctx, at + index * step, freq, step * 1.6, 'triangle', gain);
    });
  }

  destroy(): void {
    this.context?.close().catch(() => undefined);
    this.context = undefined;
  }
}

/** Safari garde l'API préfixée. */
function webkitAudioContextOrNull(): typeof AudioContext | undefined {
  const candidate = (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return candidate;
}
