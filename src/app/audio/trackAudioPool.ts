export type AudioConnection = {
  saveData?: boolean;
  effectiveType?: string;
};

/** Speculative downloads are optional; user-initiated playback is never blocked. */
export function canPreloadAudio(connection?: AudioConnection): boolean {
  return !connection?.saveData
    && !['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '');
}

export function getBufferedAhead(audio: HTMLAudioElement): number {
  for (let index = 0; index < audio.buffered.length; index += 1) {
    if (audio.buffered.start(index) <= audio.currentTime
      && audio.buffered.end(index) >= audio.currentTime) {
      return audio.buffered.end(index) - audio.currentTime;
    }
  }
  return 0;
}

export function getBufferedPercent(audio: HTMLAudioElement): number {
  if (!Number.isFinite(audio.duration) || audio.duration <= 0) return 0;
  // The bar represents the contiguous range containing the playhead, not a
  // distant cached range after a seek (which would incorrectly suggest 100%).
  for (let index = 0; index < audio.buffered.length; index += 1) {
    if (audio.buffered.start(index) <= audio.currentTime
      && audio.buffered.end(index) >= audio.currentTime) {
      return Math.min((audio.buffered.end(index) / audio.duration) * 100, 100);
    }
  }
  return 0;
}

type AudioSlot = {
  index: number;
  audio: HTMLAudioElement;
  disconnect: () => void;
};

type AudioPoolOptions = {
  createAudio?: () => HTMLAudioElement;
  connect?: (audio: HTMLAudioElement) => () => void;
};

/**
 * Retains at most two native streaming elements: the current track and one
 * likely next track. Promoting a prepared element preserves its decoded data
 * and buffered ranges; copying its URL into another element would not.
 */
export class TrackAudioPool {
  private active: AudioSlot | null = null;
  private prepared: AudioSlot | null = null;
  private readonly createAudio: () => HTMLAudioElement;
  private readonly connect: (audio: HTMLAudioElement) => () => void;

  constructor(private readonly sources: readonly string[], options: AudioPoolOptions = {}) {
    this.createAudio = options.createAudio ?? (() => new Audio());
    this.connect = options.connect ?? (() => () => {});
  }

  get currentAudio(): HTMLAudioElement | null {
    return this.active?.audio ?? null;
  }

  get currentIndex(): number {
    return this.active?.index ?? -1;
  }

  activate(index: number, preload: HTMLMediaElement['preload'] = 'auto'): HTMLAudioElement | null {
    if (!this.isValidIndex(index)) return null;
    if (this.active?.index === index) {
      this.active.audio.preload = preload;
      return this.active.audio;
    }

    const previous = this.active;
    let next: AudioSlot;
    if (this.prepared?.index === index && !this.prepared.audio.error) {
      next = this.prepared;
      this.prepared = null;
      next.audio.preload = preload;
      this.active = next;
      if (previous) this.release(previous);
      // Do not assign src or call load(): both would discard the warm buffer.
    } else {
      this.clearPrepared();
      // Stop the old request before starting a new, user-selected track.
      this.active = null;
      if (previous) this.release(previous);
      next = this.createSlot(index, preload);
      this.active = next;
    }
    return next.audio;
  }

  prepare(index: number): void {
    if (!this.isValidIndex(index) || this.active?.index === index) return;
    // An unsuccessful speculative request is retried only on explicit play.
    if (this.prepared?.index === index) return;
    this.clearPrepared();
    this.prepared = this.createSlot(index, 'auto');
  }

  clearPrepared(): void {
    const prepared = this.prepared;
    this.prepared = null;
    if (prepared) this.release(prepared);
  }

  dispose(): void {
    const active = this.active;
    this.active = null;
    this.clearPrepared();
    if (active) this.release(active);
  }

  private isValidIndex(index: number): boolean {
    return Number.isInteger(index) && index >= 0 && index < this.sources.length
      && Boolean(this.sources[index]);
  }

  private createSlot(index: number, preload: HTMLMediaElement['preload']): AudioSlot {
    const audio = this.createAudio();
    const disconnect = this.connect(audio);
    audio.preload = preload;
    audio.src = this.sources[index];
    audio.load();
    return { index, audio, disconnect };
  }

  private release(slot: AudioSlot): void {
    // Detach first so abort/pause/emptied events cannot affect the new track.
    slot.disconnect();
    slot.audio.pause();
    slot.audio.removeAttribute('src');
    slot.audio.load();
  }
}
